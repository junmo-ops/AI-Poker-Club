"""Run against pip/out using a disposable Chromium context and loopback only."""
import os
import json
import re
import subprocess
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from urllib.parse import urlparse

from playwright.sync_api import sync_playwright, expect


class Static(SimpleHTTPRequestHandler):
    def translate_path(self, path):
        target = super().translate_path(path)
        return target + '.html' if Path(target + '.html').is_file() else target

    def log_message(self, *args):
        pass


out = Path(os.environ.get('POKER_OUT', Path(__file__).resolve().parents[1] / 'pip/out'))
server = ThreadingHTTPServer(('127.0.0.1', 0), partial(Static, directory=str(out)))
Thread(target=server.serve_forever, daemon=True).start()
origin = f'http://127.0.0.1:{server.server_port}'
with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH'), args=['--no-sandbox'])
    context = browser.new_context(service_workers='block')
    def route(r):
        if not r.request.url.startswith(origin + '/'):
            return r.abort()
        if '/api/' in urlparse(r.request.url).path:
            return r.fulfill(json={'models': []})
        return r.continue_()
    if os.environ.get('IDB_LOCK'):
        context.add_init_script("Object.defineProperty(navigator,'locks',{value:undefined})")
    context.route('**/*', route)
    page = context.new_page()
    page.set_default_timeout(10000)
    page.on('dialog', lambda d: d.accept())
    def button(p, name):
        return p.get_by_role('button', name=name, exact=True)
    def slot(p):
        return p.evaluate("localStorage.getItem('pip.free.v1')")
    def counts(p):
        return p.evaluate("Object.keys(localStorage).filter(k=>k.startsWith('club.results.v1.')).length")
    page.goto(origin + '/game/free')
    button(page, '2 人').click()
    page.get_by_role('button', name=re.compile('开始游戏|使用本地对手开始')).click()
    fold = button(page, '弃牌')
    expect(fold).to_be_enabled(timeout=30000)
    raw = slot(page)
    page.evaluate("""() => {
      const write = Storage.prototype.setItem
      Storage.prototype.setItem = function(k,v) {
        if (k === window.blockWrite) throw new DOMException('mock','QuotaExceededError')
        return write.call(this,k,v)
      }
      window.blockWrite = 'pip.free.v1'
    }""")
    fold.click()
    if os.environ.get('BASELINE'):
        button(page,'暂停').click()
        button(page,'保存离桌').click()
        page.wait_for_url('**/game')
        assert slot(page) == raw and counts(page) == 1
        print('REPRO F01 拒写后离桌，旧桌档仍在而战绩已记一手', flush=True)
        page.goto(origin + '/play/free')
        expect(fold).to_be_enabled()
        second = context.new_page()
        second.on('dialog', lambda d: d.accept())
        second.goto(origin + '/game/free')
        button(second,'4 人').click()
        second.get_by_role('button',name=re.compile('重新开桌|使用本地对手开始')).click()
        second.wait_for_url('**/play/free')
        # Remove only this synthetic result so a second write is observable.
        page.evaluate("Object.keys(localStorage).filter(k=>k.startsWith('club.results.v1.')).forEach(k=>localStorage.removeItem(k))")
        fold.click()
        page.wait_for_function("Object.keys(localStorage).some(k=>k.startsWith('club.results.v1.'))")
        assert json.loads(slot(page))['spec']['seats'] == 4
        print('REPRO F02 被替换的旧页仍写入战绩', flush=True)
        browser.close()
        server.shutdown()
        raise SystemExit
    expect(button(page, '重试保存')).to_be_visible()
    assert slot(page) == raw and counts(page) == 0
    button(page, '暂停').click()
    button(page, '保存离桌').click()
    expect(button(page, '重试保存')).to_be_visible()
    assert page.url.endswith('/play/free') and slot(page) == raw
    page.evaluate("window.blockWrite = ''")
    button(page, '重试保存').click()
    page.wait_for_function("Object.keys(localStorage).some(k=>k.startsWith('club.results.v1.'))")
    assert counts(page) == 1 and slot(page) != raw
    first_keys = page.evaluate("Object.keys(localStorage).filter(k=>k.startsWith('club.results.v1.'))")
    page.reload()
    page.wait_for_function("document.querySelector('[aria-label=暂停]') || document.body.innerText.includes('底池')")
    assert page.evaluate("keys=>keys.every(k=>localStorage.getItem(k)!==null)",first_keys)

    print('PASS 拒写、保存离桌、重试结算与刷新', flush=True)
    other = context.new_page()
    other.on('dialog', lambda d: d.accept())
    other.goto(origin + '/game/free')
    button(other,'4 人').click()
    other.get_by_role('button', name=re.compile('重新开桌|使用本地对手开始')).click()
    expect(button(page, '返回查看最新桌')).to_be_visible()
    before = counts(page)
    if fold.is_visible() and fold.is_enabled():
        fold.click()
    assert counts(page) == before and json.loads(slot(page))['spec']['seats'] == 4
    print('PASS 双标签替换', flush=True)
    page.goto(origin + '/game/me')
    page.get_by_text('数据管理',exact=True).click()
    button(page,'清除牌桌存档').click()
    expect(button(other, '返回查看最新桌')).to_be_visible()
    assert slot(other) is None and counts(other) == before
    print('PASS 跨页清桌', flush=True)
    page.evaluate("""() => {localStorage.setItem('club.results.v1.bad','{'); localStorage.setItem('pip.freeMemory.v1.doris','{')}""")
    page.goto(origin + '/stats')
    expect(page.get_by_text(re.compile('战绩不完整'))).to_be_visible()
    expect(page.get_by_text('完成手数')).to_be_visible()
    page.get_by_text('查看异常记录',exact=True).click()
    with page.expect_download() as bad_result:
        button(page,'导出异常记录 1').click()
    assert Path(bad_result.value.path()).read_text() == '{'
    page.goto(origin + '/game/players')
    expect(page.get_by_text('记忆异常', exact=True)).to_be_visible()
    page.get_by_text('记忆异常', exact=True).click()
    expect(page.get_by_text(re.compile('此角色记忆无法读取'))).to_be_visible()
    print('PASS 坏战绩和角色记忆单独显示', flush=True)
    page.goto(origin + '/game/me')
    page.evaluate("v=>localStorage.setItem('pip.free.v1',v)",raw)
    page.evaluate("localStorage.setItem('club.profile.v1','{')")
    page.reload()
    expect(page.get_by_text('身份资料格式损坏。')).to_be_visible()
    with page.expect_download() as download:
        button(page,'导出身份原文').click()
    assert Path(download.value.path()).read_text() == '{'
    button(page,'仅修复身份').click()
    expect(button(page,'更换头像')).to_be_visible()
    assert counts(page) == before + 1 and slot(page) == raw
    assert page.evaluate("Object.keys(localStorage).some(k=>k.startsWith('club.profile.backup.') && localStorage[k]==='{') && localStorage.getItem('pip.freeMemory.v1.doris')==='{'")
    prior = page.evaluate("localStorage.getItem('club.profile.v1')")
    page.evaluate("""() => {const write=Storage.prototype.setItem; Storage.prototype.setItem=function(k,v){if(k==='club.profile.v1' && !window.recovered) throw Error('mock'); return write.call(this,k,v)}}""")
    button(page,'更换头像').click()
    choice = page.locator('button[aria-pressed="false"]').first
    label = choice.get_attribute('aria-label')
    choice.click()
    expect(page.get_by_text('未保存，请检查本机存储后重试')).to_be_visible()
    assert page.evaluate("localStorage.getItem('club.profile.v1')") == prior
    page.evaluate('window.recovered=true')
    button(page,'更换头像').click()
    expect(button(page,label)).to_have_attribute('aria-pressed','false')
    button(page,label).click()
    expect(page.get_by_text('头像已保存')).to_be_visible()
    assert page.evaluate("localStorage.getItem('club.profile.v1')") != prior
    print('PASS 仅修复身份、备份及头像拒写重试', flush=True)
    portrait = button(page,'更换头像').locator('img').get_attribute('src')
    page.goto(origin+'/game')
    expect(page.locator('.profile-line img')).to_have_attribute('src',portrait)
    page.goto(origin+'/play/free')
    expect(page.locator(f'img[src="{portrait}"]').first).to_be_visible()
    print('PASS 已保存头像在主页及续桌同步',flush=True)
    page.goto(origin+'/game/me')
    interrupted=json.loads(raw)
    interrupted['snapshot']['memoryHand']='fixture-interrupted'
    page.evaluate("v=>localStorage.setItem('pip.free.v1',JSON.stringify(v))",interrupted)
    page.goto(origin+'/play/free')
    page.evaluate('''() => {const write=Storage.prototype.setItem;Storage.prototype.setItem=function(k,v){
        if(k==='club.results.v1.fixture-interrupted') throw Error('mock');return write.call(this,k,v)}}''')
    fold.click()
    expect(button(page,'重试保存')).to_be_visible()
    assert json.loads(slot(page))['snapshot']['live']['hand']['result']
    assert not page.evaluate("localStorage.getItem('club.results.v1.fixture-interrupted')")
    page.reload()
    page.wait_for_function("localStorage.getItem('club.results.v1.fixture-interrupted')!==null")
    assert not json.loads(slot(page))['snapshot'].get('live')
    print('PASS 战绩拒写后从已落盘终局刷新补结算',flush=True)
    # Restore isolated snapshots at a known decision, driving actions through the table UI.
    fixture = json.loads(raw)
    losing = subprocess.check_output(['node','--import','tsx','--input-type=module','-e', """
      import {startHand,applyAction} from './src/lib/poker/engine.ts'
      import {mulberry32} from './src/lib/poker/cards.ts'
      const seats=[{id:'hero',name:'fixture',stack:12},{id:'ai0',name:'fixture',stack:20}]
      for(let i=1;i<=100;i++){
        const hand=startHand({seats,buttonIndex:0,smallBlind:10,bigBlind:20,rng:mulberry32(i)})
        if(applyAction(hand,{type:'call'}).players[0].stack===0){console.log(JSON.stringify(hand));break}
      }"""],cwd=out.parent,text=True)
    hand = json.loads(losing)
    snap = fixture['snapshot']
    snap['memoryHand'] = 'fixture-bust'
    snap['buttonSeatId'] = 'hero'
    for seat in snap['seats']:
        seat['stack'] = 12 if seat['isHuman'] else 20
    snap['live']['hand'] = hand
    page.evaluate("v=>localStorage.setItem('pip.free.v1',JSON.stringify(v))", fixture)
    page.goto(origin + '/play/free')
    page.evaluate("""() => {const write=Storage.prototype.setItem; Storage.prototype.setItem=function(k,v){
        if(k==='pip.free.v1' && !JSON.parse(v).snapshot && !window.ok) {window.bustRejects=(window.bustRejects||0)+1; throw Error('mock bust')}
        return write.call(this,k,v)}}""")
    page.get_by_role('button',name=re.compile('跟注')).click()
    expect(button(page,'重试保存')).to_be_visible()
    assert json.loads(slot(page))['snapshot']['live']['hand']['result']
    before_retry = counts(page)
    button(page,'重试保存').click()
    page.wait_for_function('window.bustRejects >= 2')
    assert counts(page) == before_retry and slot(page)
    page.evaluate('window.ok=true')
    button(page,'重试保存').click()
    expect(page.get_by_text('筹码用完了',exact=True)).to_be_visible()
    assert 'snapshot' not in json.loads(slot(page)) and counts(page) == before_retry
    print('PASS 输光终态拒写、连续重试、结算一次',flush=True)
    # Two views can read the same snapshot. Only the winning action may settle it.
    fixture=json.loads(raw)
    fixture['snapshot']['memoryHand']='fixture-duel'
    page.evaluate("v=>localStorage.setItem('pip.free.v1',JSON.stringify(v))", fixture)
    page.reload()
    other.goto(origin+'/play/free')
    expect(button(other,'弃牌')).to_be_enabled()
    expect(fold).to_be_enabled()
    before_duel=counts(page)
    fold.click()
    expect(button(other,'返回查看最新桌')).to_be_visible()
    assert counts(page)==before_duel+1
    assert not button(other,'弃牌').is_visible()
    assert counts(page)==before_duel+1
    print('PASS 同手双页只能结算一次',flush=True)
    # A held mock response resolves after another page clears the slot.
    fixture=json.loads(raw)
    fixture['spec']['profiles']=['A']
    fixture['spec']['mode']='all'
    h=fixture['snapshot']['live']['hand']
    h['toActIndex']=next(i for i,player in enumerate(h['players']) if player['id']=='ai0')
    page.goto(origin+'/game/me')
    page.evaluate("v=>localStorage.setItem('pip.free.v1',JSON.stringify(v))",fixture)
    page.add_init_script("""const originalFetch=window.fetch;window.fetch=(url,opts)=>{
      if(String(url).includes('/api/decision')) return new Promise(resolve=>{
        window.finishMock=()=>resolve(new Response(JSON.stringify({choice:'call'})))})
      return originalFetch(url,opts)}""")
    page.goto(origin+'/play/free')
    page.wait_for_function("typeof window.finishMock==='function'")
    other.goto(origin+'/game/me')
    other.get_by_text('数据管理',exact=True).click()
    before_late=counts(other)
    button(other,'清除牌桌存档').click()
    expect(button(page,'返回查看最新桌')).to_be_visible()
    page.evaluate('window.finishMock()')
    page.wait_for_timeout(500)
    assert slot(page) is None and counts(page)==before_late
    print('PASS 清桌后迟到模拟决策无效',flush=True)
    page.goto(origin+'/game/me')
    page.evaluate("localStorage.setItem('club.profile.v1',JSON.stringify({state:{},version:9999}))")
    page.reload()
    expect(page.get_by_text('身份资料由较新版本创建。')).to_be_visible()
    page.evaluate('''() => {const write=Storage.prototype.setItem; Storage.prototype.setItem=function(k,v){if(k.startsWith('club.profile.backup.')) throw Error('quota'); return write.call(this,k,v)}}''')
    button(page,'仅修复身份').click()
    expect(page.get_by_text(re.compile('修复未完成'))).to_be_visible()
    assert json.loads(page.evaluate("localStorage.getItem('club.profile.v1')"))['version']==9999
    page.add_init_script('''const read=Storage.prototype.getItem;Storage.prototype.getItem=function(k){if(k==='club.profile.v1') throw Error('denied');return read.call(this,k)}''')
    page.reload()
    expect(page.get_by_text('浏览器拒绝读取本机身份。')).to_be_visible()
    assert not button(page,'仅修复身份').is_visible()
    print('PASS 较新身份、备份拒写与拒读分流',flush=True)
    browser.close()
server.shutdown()
