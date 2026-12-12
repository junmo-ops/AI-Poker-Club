import test from 'ava'
import { actionText, pokerTerm, resultText } from '@/lib/pokerText'
import { narrate } from '@/components/replay/useReplay'
import type { HandActionEvent } from '@/lib/handRecord'
test('Chinese action history uses a call cost and a raise-to total without changing the event', (t) => {
  const event: HandActionEvent = {
    kind: 'action',
    type: 'raise',
    playerId: 'ai0',
    playerName: '小满',
    amount: 240,
  }
  t.is(actionText(event, String), '加注至 240')
  t.is(narrate(event, String), '小满加注至 240')
  t.is(event.type, 'raise')
  t.is(actionText({ ...event, type: 'call' }, String), '跟注 240')
  t.is(actionText({ ...event, type: 'check' }, String), '过牌')
  t.is(actionText({ ...event, type: 'draw' }, String), '换牌')
  t.is(actionText({ ...event, type: 'bet' }, String), '下注 240')
  t.is(actionText({ ...event, type: 'fold' }, String), '弃牌')
})
test('English saved summaries render as Chinese and preserve player names', (t) => {
  t.is(resultText('Alice wins 1,200 with Full House'), 'Alice以葫芦赢得 1,200')
  t.is(resultText('小满 & 海豹 wins 240 with Two Pair'), '小满、海豹以两对平分底池 240')
  t.is(resultText('海豹 wins 36'), '海豹赢得 36')
  t.is(resultText('无人跟注'), '无人跟注')
  t.is(pokerTerm('Runout'), '发完公共牌')
  t.is(pokerTerm('River'), '河牌圈')
  t.is(pokerTerm('All in'), '全下')
  t.is(pokerTerm('constructor'), 'constructor')
})
