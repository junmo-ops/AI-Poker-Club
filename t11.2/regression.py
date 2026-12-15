"""Production-export regression with disposable Chromium, mock models and virtual chips."""
import json
import os
import re
import subprocess
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from urllib.parse import urlparse

from playwright.sync_api import expect, sync_playwright

ROOT = Path(__file__).resolve().parents[1]
OUT = Path(os.getenv('POKER_OUT', ROOT / 'pip/out'))
SLOT = 'pip.free.v1'


class Static(SimpleHTTPRequestHandler):
    def translate_path(self, path):
        target = super().translate_path(path)
        return target + '.html' if Path(target + '.html').is_file() else target

    def log_message(self, *args):
        pass


fixture_source = """
import { startHand, applyAction } from './src/lib/poker/engine.ts'
import { mulberry32 } from './src/lib/poker/cards.ts'
import { emptySeatStats } from './src/lib/reads.ts'
const seats = ['hero', 'ai0', 'ai1', 'ai2'].map(id => ({
 id, name: id, stack: 2000, isHuman: id === 'hero', avatar: { seed: id, backgroundColor:'#242a23' },
}))
const hand = (buttonIndex) => startHand({ seats, buttonIndex, smallBlind: 10,
 bigBlind: 20, rng: mulberry32(44) })
const save = (hand) => ({
 spec: { atmosphere: 'legacy', seats: 4, bb: 20, depth: 100,
   mode: 'custom', profiles: ['A', null, null] },
 snapshot: {
   memoryHand: 'test-t11.2', venueId: 'free', seats, buttonSeatId: seats[hand.buttonIndex].id,
   handIndex: 1, heroLow: 2000,
   live: { hand, events: [], vpip: [], stats: {}, handIndex: 1, blindLevel: 0, aiDraws: 0,
     heroFlushed: emptySeatStats(), castFlushed: {} },
 },
})
console.log(JSON.stringify({ ai: save(hand(2)), hero: save(hand(1)),
 folded: save(applyAction(hand(1), {type:'fold'})) }))
"""
FIXTURES = json.loads(subprocess.check_output(
    ['node', '--import=tsx', '--input-type=module', '-e', fixture_source],
    cwd=ROOT / 'pip', text=True,
))

server = ThreadingHTTPServer(('127.0.0.1', 0), partial(Static, directory=str(OUT)))
Thread(target=server.serve_forever, daemon=True).start()
origin = f'http://127.0.0.1:{server.server_port}'

MOCK = r"""
([config, fixture, mute]) => {
  if (fixture && !localStorage.getItem('pip.free.v1') && location.pathname.startsWith('/play')) {
    localStorage.setItem('pip.free.v1', JSON.stringify(fixture));
  }
  localStorage.setItem('pip.modelTalk', 'off');
  localStorage.setItem('pip.tableAudio', JSON.stringify({muted: mute, room: 0}));
  window.req = []; window.fidgets = []; window.replies = []; window.catalogMode = config.catalogMode;
  window.moveLogs = [];
  const info = console.info;
  console.info = (...args) => {
    if (args[0] === '[pip-ai]') window.moveLogs.push(JSON.parse(args[1]));
    info(...args);
  };
  const oldStart = AudioBufferSourceNode.prototype.start;
  AudioBufferSourceNode.prototype.start = function(at, offset, duration) {
    if (duration === 0.21) window.fidgets.push(performance.now());
    return oldStart.apply(this, arguments);
  };
  const real = fetch;
  window.fetch = (input, init) => {
    const path = new URL(typeof input === 'string' ? input : input.url, location.href).pathname;
    if (path === '/api/models') {
      window.req.push({id:'catalog', at:performance.now()});
      return new Promise(resolve => setTimeout(() => {
        if (window.catalogMode === 'offline') resolve(new Response(null,{status:503}));
        else resolve(Response.json({models:(config.models || ['A']).map(id => ({id,name:id}))}));
      }, config.directoryDelay || 0));
    }
    if (path !== '/api/decision') return real(input, init);
    const id = new Headers(init?.headers).get('X-Pip-Profile');
    const i = window.req.filter(r => r.id !== 'catalog').length;
    const mock = config.attempts?.[i] || {delay:50};
    const body = JSON.parse(init.body);
    const row = {id, at:performance.now(), aborted:false, actor:body.actor};
    window.req.push(row);
    init.signal?.addEventListener('abort', () => { row.aborted = true; }, {once:true});
    // Deliberately resolve even after abort: exercises the app's late-response check.
    return new Promise(resolve => {
      const finish = () => {
        window.replies.push(i);
        if (mock.status) resolve(Response.json({error:'http_'+mock.status},{status:mock.status}));
        else resolve(Response.json({choice:body.options.find(x=>x==='check'||x==='call') || body.options[0]}));
      };
      if (mock.delay !== -1) setTimeout(finish,mock.delay || 0);
    });
  };
}
"""


def button(page, text):
    return page.get_by_role('button', name=text, exact=True)


def vals(page, expression):
    return page.evaluate(expression)


def slot(page):
    return vals(page, f"JSON.parse(localStorage.getItem('{SLOT}'))")


def moves(page):
    return vals(page, "window.req.filter(r=>r.id!=='catalog')")


def assert_phone(control):
    box = control.bounding_box()
    assert box and box['height'] >= 44 and box['x'] >= 0 and box['x'] + box['width'] <= 360
    assert box['y'] >= 0 and box['y'] + box['height'] <= 780, box


def expect_first(page, source, min_ms, max_ms, actor='ai0'):
    page.wait_for_function('window.moveLogs.some(r=>r.action)',timeout=3000)
    first = next(r for r in vals(page,'window.moveLogs') if r['action'])
    assert first['seat'] == actor and first['source'] == source, first
    clocked = first['ms'] if source == 'fallback' else first['totalMs']
    assert min_ms <= clocked <= max_ms, first
    return first


def launch(pw, browser, config, fixture='ai', mute=True, clock=True):
    context = browser.new_context(viewport={'width':360, 'height':780}, is_mobile=True,
                                  has_touch=True, service_workers='block')
    settings = json.dumps([config, FIXTURES[fixture] if fixture else None, mute])
    context.add_init_script(script=f'({MOCK})({settings})')
    def route(r):
        parsed = urlparse(r.request.url)
        if not r.request.url.startswith(origin + '/') or parsed.path.startswith('/api/'):
            return r.abort()
        return r.continue_()
    context.route('**/*', route)
    page = context.new_page()
    page.set_default_timeout(7000)
    rows = []
    def console(message):
        if message.text.startswith('[pip-ai] '):
            rows.append(json.loads(message.text[len('[pip-ai] '):]))
    page.on('console', console)
    if clock:
        page.clock.install()
    page.goto(origin + '/game/free')
    expect(button(page, '4 人')).to_be_visible()
    if fixture:
        page.goto(origin + '/play/free')
        if clock:
            page.clock.run_for(100)
        page.wait_for_function("window.req.some(r=>r.id==='A') || !!document.querySelector('[aria-label=暂停]')")
    return context, page, rows


with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH', '/usr/bin/chromium'),
                                args=['--no-sandbox', '--autoplay-policy=no-user-gesture-required'])
    # Quick response: preserves normal short pacing instead of a fixed artificial delay.
    c, p, rows = launch(pw,browser,{'attempts':[{'delay':40}]})
    p.clock.run_for(3600)
    row = expect_first(p, 'llm', 40, 3400)
    assert not button(p,'本次用本地 AI').is_visible()
    print(f'PASS 快返回：LLM 响应 {row["ms"]}ms，实际动作 {row["totalMs"]}ms', flush=True)
    c.close()

    # Real wall time, not the test clock, proves we still accept a slow legal answer.
    if not os.getenv('NO_WALL'):
        c, p, rows = launch(pw,browser,{'attempts':[{'delay':20_000}]},mute=False,clock=False)
        action = button(p,'本次用本地 AI')
        expect(action).to_be_visible(timeout=19_000)
        assert_phone(action)
        assert p.locator('[data-long-thinking]').count() >= 1
        p.screenshot(path=os.getenv('WAIT_SCREENSHOT', '/tmp/t11.2-wait.png'))
        expect(action).not_to_be_visible(timeout=9000)
        row = expect_first(p, 'llm', 19_980, 22_000)
        assert row['totalMs'] - row['ms'] < 300 and len(vals(p,'window.fidgets')) >= 1
        print(f'PASS 真实墙钟：{row["totalMs"]}ms 后仍采用联网结果，无重复停顿；可见接替和轻声',flush=True)
        c.close()

    if os.getenv('WALL_DEADLINE'):
        c,p,rows=launch(pw,browser,{'attempts':[{'delay':35_000}]},clock=False)
        p.wait_for_function("window.moveLogs.some(r=>r.action)",timeout=35_000)
        row=expect_first(p,'fallback',29_950,30_120)
        assert row['totalMs'] <= 30_350 and moves(p)[0]['aborted'], row
        print(f'PASS 真实墙钟 30 秒截止：取消等待 {row["ms"]}ms，实际落子 {row["totalMs"]}ms',flush=True)
        c.close()

    # No response, manually resolve the closed-over original transport after local acts.
    c, p, rows = launch(pw,browser,{'attempts':[{'delay':35_000}]})
    p.clock.run_for(14_000)
    assert not rows and not button(p,'本次用本地 AI').is_visible()
    p.clock.run_for(2000)
    expect(button(p,'本次用本地 AI')).to_be_visible()
    assert not vals(p,'window.fidgets')  # muted from the actual settings boot path
    p.clock.run_for(15_600)
    row = expect_first(p, 'fallback', 29_995, 30_050)
    assert row['reason'] in ('deadline', 'timeout') and moves(p)[0]['aborted']
    p.clock.run_for(12_000)
    assert sum(r['action'] is not None and r['seat']=='ai0' for r in vals(p,'window.moveLogs'))==1
    assert vals(p,'window.replies') == [0]
    print(f'PASS 无响应：{row["ms"]}ms 结束联网（动作 {row["totalMs"]}ms）；迟到结果未重复行动；静音无筹码声',flush=True)
    c.close()

    cfg={'models':['A','B','C'],'directoryDelay':3000,
         'attempts':[{'delay':12_000,'status':503},{'delay':10_000,'status':503},{'delay':12_000}]}
    c, p, rows = launch(pw,browser,cfg)
    p.clock.run_for(31_000)
    row=expect_first(p,'fallback',29_995,30_050)
    assert [r['id'] for r in vals(p,'window.req')]==['A','catalog','B','C']
    assert moves(p)[2]['aborted'] and len(moves(p))==3
    print(f'PASS 主请求、3 秒目录、两次备用共享 {row["ms"]}ms',flush=True)
    c.close()

    # Same provider is skipped on adjacent seats after a known 503, and retried later.
    profiles=FIXTURES['ai']['spec']['profiles']
    FIXTURES['ai']['spec']['profiles']=['A','A','A']
    c, p, rows=launch(pw,browser,{'models':['A','B'],'attempts':[{'delay':100,'status':503},{'delay':100,'status':503},{'delay':50}]})
    FIXTURES['ai']['spec']['profiles']=profiles
    p.clock.run_for(13_000)
    row=expect_first(p,'fallback',95,4500)
    assert [r['id'] for r in moves(p)]==['A','B'] and any(r['source']=='fallback' and r['seat']!='ai0' for r in rows)
    active=slot(p)['snapshot'].get('live')
    if active:
        to_act=active['hand']
        assert to_act['players'][to_act['toActIndex']]['id']=='hero', to_act['actions']
    p.clock.run_for(10_000)
    for _ in range(6):
        if any(r['source']=='llm' and r['action'] for r in vals(p,'window.moveLogs')):
            break
        for label in ('过牌','跟注','下一手'):
            match=p.get_by_role('button',name=re.compile('^'+label))
            if match.count() and match.first.is_visible():
                saved=slot(p)
                match.first.click()
                p.wait_for_function(
                    "old=>localStorage.getItem('pip.free.v1') !== old",
                    arg=json.dumps(saved,ensure_ascii=False,separators=(',',':')),
                    timeout=3000,
                )
                break
        p.clock.run_for(2200)
    assert len(moves(p))>=3 and moves(p)[2]['id']=='A' and any(
        r['source']=='llm' and r['action'] for r in vals(p,'window.moveLogs')), rows
    print(f'PASS 首次 503 在 {row["totalMs"]}ms 接替；相邻座位不重打，冷却后重新使用联网',flush=True)
    c.close()

    # Manual take-over while spectating, retaining a different control for speed.
    folded_profiles=FIXTURES['folded']['spec']['profiles']
    FIXTURES['folded']['spec']['profiles']=['A','A','A']
    c,p,rows=launch(pw,browser,{'attempts':[{'delay':17_600},{'delay':-1}]},fixture='folded')
    FIXTURES['folded']['spec']['profiles']=folded_profiles
    p.clock.run_for(15_400)
    action=button(p,'本次用本地 AI')
    assert_phone(action)
    assert_phone(button(p,'快进本手'))
    button(p,'快进本手').click()
    expect(button(p,'恢复原速')).to_be_visible()
    button(p,'恢复原速').click()
    p.screenshot(path=os.getenv('FOLD_SCREENSHOT','/tmp/t11.2-watch.png'))
    action.click()
    p.clock.run_for(100)
    row=expect_first(p,'fallback',15_000,17_400)
    assert row['reason']=='manual' and moves(p)[0]['aborted']
    expect(action).not_to_be_visible()
    p.clock.run_for(10_000)
    assert sum(r['action'] is not None and r['seat']=='ai0' for r in vals(p,'window.moveLogs'))==1
    assert vals(p,'window.replies') == [0]
    print(f'PASS 窄屏观战快进 / 恢复原速；{row["totalMs"]}ms 手动接替，无迟到重复行动',flush=True)
    c.close()

    c,p,rows=launch(pw,browser,{'attempts':[{'delay':23_000}]})
    p.clock.run_for(15_500)
    expect(button(p,'本次用本地 AI')).to_be_visible()
    button(p,'暂停').click()
    expect(button(p,'本次用本地 AI')).not_to_be_visible()
    saved=slot(p)
    p.clock.run_for(17_000)
    assert slot(p)==saved and not any(r['action'] for r in rows) and moves(p)[0]['aborted']
    back=p.get_by_role('button',name=re.compile('继续游戏|返回牌桌'))
    back.click()
    p.clock.run_for(100)
    row=expect_first(p,'fallback',32_000,35_000)
    assert len(moves(p))==1 and row['reason']=='deadline'
    print('PASS 暂停不推进；恢复用原行动期限，过期不重发',flush=True)
    c.close()

    # Different tab replaces the actual storage slot before a held decision completes.
    c,p,rows=launch(pw,browser,{'attempts':[{'delay':18_000}]})
    p.clock.run_for(15_500)
    expect(button(p,'本次用本地 AI')).to_be_visible()
    other=c.new_page()
    other.goto(origin+'/game/free')
    other.locator('summary').filter(has_text='高级设置').click()
    button(other,'本地').click()
    other.on('dialog',lambda dialog:dialog.accept())
    other.get_by_role('button',name=re.compile('使用本地对手开始')).click()
    other.wait_for_url('**/play/free')
    expect(button(p,'返回查看最新桌')).to_be_visible()
    p.clock.run_for(5000)
    assert all(not r['action'] for r in rows) and moves(p)[0]['aborted']
    assert slot(p)['spec']['mode']=='classic'
    print('PASS 双标签换桌让旧页失效；迟到结果不推进或覆盖新桌',flush=True)
    c.close()

    c,p,_=launch(pw,browser,{'catalogMode':'offline'},fixture=None,clock=False)
    local=p.get_by_role('button',name=re.compile('使用本地对手开始'))
    expect(local).to_be_enabled()
    details=p.locator('summary').filter(has_text='高级设置')
    expect(details).to_contain_text('本地对手')
    details.click()
    expect(button(p,'联网')).not_to_be_visible()
    expect(button(p,'本地')).to_have_attribute('aria-pressed','true')
    p.screenshot(path=os.getenv('OFFLINE_SCREENSHOT','/tmp/t11.2-offline.png'),full_page=True)
    details.click()
    vals(p,"window.catalogMode='online'")
    button(p,'刷新联网对手').click()
    details.click()
    button(p,'联网').click()
    expect(details).to_contain_text('含联网对手')
    button(p,'本地').click()
    local.click()
    p.wait_for_url('**/play/free')
    expect(button(p, '暂停')).to_be_visible()
    assert slot(p)['spec']['mode']=='classic' and not moves(p)
    # Offline creation still prompts and keeps the original bytes on cancel.
    p.goto(origin+'/game/free')
    expect(local).to_be_visible()
    saved=slot(p)
    dialogs=[]
    def dismiss(dialog):
        dialogs.append(dialog.message)
        dialog.dismiss()
    p.on('dialog',dismiss)
    with p.expect_event('dialog'):
        local.click()
    assert len(dialogs)==1 and slot(p)==saved and p.url.rstrip('/').endswith('/game/free'), (dialogs, p.url, slot(p)==saved)
    p.remove_listener('dialog',dismiss)
    p.on('dialog',lambda dialog:dialog.accept())
    local.click()
    p.wait_for_url('**/play/free')
    expect(button(p,'暂停')).to_be_visible()
    assert slot(p)['spec']['mode']=='classic' and moves(p)==[]
    print('PASS 离线开桌文案 / 摘要 / 实际模式一致；联网恢复可重选；取消覆盖保留存档',flush=True)
    c.close()
    browser.close()
server.shutdown()
