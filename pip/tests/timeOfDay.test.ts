import test from 'ava'
import { greetingFor, kitchenHintFor } from '@/lib/timeOfDay'

test('greetings cover the whole clock', (t) => {
  t.is(greetingFor(1), '夜深了')
  t.is(greetingFor(4), '夜深了')
  t.is(greetingFor(5), '早上好')
  t.is(greetingFor(11), '早上好')
  t.is(greetingFor(12), '下午好')
  t.is(greetingFor(17), '下午好')
  t.is(greetingFor(18), '晚上好')
  t.is(greetingFor(23), '晚上好')
})

test('the kitchen hint shifts after midnight', (t) => {
  t.is(kitchenHintFor(2), '筹码没了？厨房小桌彻夜开放。')
  t.is(kitchenHintFor(14), '筹码没了？去厨房小桌赢回来。')
})
