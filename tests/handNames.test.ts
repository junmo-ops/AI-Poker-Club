import test from 'ava'
import { cardFromString } from '@/lib/poker/cards'
import { holeKey, nicknameFor } from '@/config/handNames'

const hole = (a: string, b: string) => [cardFromString(a), cardFromString(b)]

test('holeKey canonicalises rank order, pairs and suitedness', (t) => {
  t.is(holeKey(hole('Ah', 'Kh')), 'AKs')
  t.is(holeKey(hole('Kh', 'Ad')), 'AKo') // low card first in, high rank out
  t.is(holeKey(hole('8c', '8d')), '88')
  t.is(holeKey(hole('2s', '7d')), '72o')
  t.is(holeKey([cardFromString('Ah')]), null)
})

test('named hands resolve regardless of order or suits', (t) => {
  t.is(nicknameFor(hole('8h', '8s')), '雪人')
  t.is(nicknameFor(hole('Kd', 'Ac')), '大滑头')
  t.is(nicknameFor(hole('Ac', 'Ad')), '口袋火箭')
  t.is(nicknameFor(hole('5c', 'Jh')), '摩城')
  t.is(nicknameFor(hole('7d', 'Qs')), '电脑牌')
  // non-pair names whose ranks read low-first still resolve (keys are high-first)
  t.is(nicknameFor(hole('5c', '7h')), '亨氏')
  t.is(nicknameFor(hole('3d', '9s')), '杰克·本尼')
  t.is(nicknameFor(hole('8h', '9s')), '奥兹莫比尔')
  t.is(nicknameFor(hole('6d', '9c')), '大舔勺')
  t.is(nicknameFor(hole('Qh', 'As')), '安东尼与艳后')
  t.is(nicknameFor(hole('Tc', 'Kd')), '凯蒂')
})

test('pocket nines resolve as Wayne Gretzky in either card order', (t) => {
  t.is(nicknameFor(hole('9c', '9d')), '格雷茨基')
  t.is(nicknameFor(hole('9d', '9c')), '格雷茨基')
})

test('queen-ten resolves as Q-Tip regardless of order or suits', (t) => {
  t.is(nicknameFor(hole('Qc', 'Tc')), '棉签')
  t.is(nicknameFor(hole('Tc', 'Qc')), '棉签')
  t.is(nicknameFor(hole('Qc', 'Td')), '棉签')
  t.is(nicknameFor(hole('Td', 'Qc')), '棉签')
})

test('five-four resolves as Moneymaker regardless of order or suits', (t) => {
  t.is(nicknameFor(hole('5c', '4c')), '钱庄')
  t.is(nicknameFor(hole('4c', '5c')), '钱庄')
  t.is(nicknameFor(hole('5c', '4d')), '钱庄')
  t.is(nicknameFor(hole('4d', '5c')), '钱庄')
})

test('three-two resolves as Michael Jordan regardless of order or suits', (t) => {
  t.is(nicknameFor(hole('3c', '2c')), '乔丹')
  t.is(nicknameFor(hole('2c', '3c')), '乔丹')
  t.is(nicknameFor(hole('3c', '2d')), '乔丹')
  t.is(nicknameFor(hole('2d', '3c')), '乔丹')
})

test('suffixed names apply to only that variant', (t) => {
  t.is(nicknameFor(hole('7c', '2d')), '铁锤') // offsuit — the classic
  t.is(nicknameFor(hole('7c', '2c')), null) // suited 7-2 has no folk name
})

test('most hands have no name', (t) => {
  t.is(nicknameFor(hole('9c', '4d')), null)
  t.is(nicknameFor(hole('Ac', '3d')), null)
})
