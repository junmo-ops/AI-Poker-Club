import test from 'ava'
import { readFileSync } from 'node:fs'
import { ClubAudio } from '@/lib/clubAudio'
import clips from '@/lib/clubClips.json'

test('club clip offsets fit their bank and contain natural variations', (t) => {
  for (const [cue, variants] of Object.entries(clips)) {
    const card = ['deal', 'flip', 'shuffle', 'fold'].includes(cue)
    const data = readFileSync(`public/audio/club/${card ? 'cards' : 'chips'}.wav`)
    t.is(data.readUInt32LE(24), 24000)
    t.true(variants.length >= 3)
    const unique = new Set()
    for (const [offset, count] of variants) {
      t.true(44 + (offset + count) * 2 <= data.length)
      const pcm = data.subarray(44 + offset * 2, 44 + (offset + count) * 2)
      t.true(pcm.some((v) => v !== 0))
      unique.add(pcm.toString('base64'))
    }
    t.is(unique.size, variants.length)
  }
})

test.serial(
  'club playback bounds bursts, keeps fast deals, and uses physical payouts only',
  async (t) => {
    const calls: number[] = []
    let stops = 0
    const param = { setValueAtTime() {}, linearRampToValueAtTime() {} }
    const node = {
      connect() {
        return node
      },
      gain: param,
      start(at: number) {
        calls.push(at)
      },
      stop() {
        stops++
      },
    }
    const ctx = {
      currentTime: 1,
      createDynamicsCompressor: () => ({
        ...node,
        threshold: {},
        knee: {},
        attack: {},
        release: {},
        ratio: {},
      }),
      createGain: () => node,
      createBufferSource: () => ({ ...node }),
      decodeAudioData: async () => ({ duration: 16 }),
    }
    const original = globalThis.fetch
    globalThis.fetch = async () => new Response('test')
    try {
      const club = new ClubAudio(ctx as unknown as AudioContext)
      club.preload()
      await new Promise((resolve) => setImmediate(resolve))
      for (const cue of ['check', 'fold', 'call', 'raise'] as const) club.play(cue, { fast: true })
      t.deepEqual(calls, [1])
      club.play('deal', { fast: true })
      t.deepEqual(calls, [1, 1])
      club.clear()
      t.is(stops, 2)
      calls.length = 0
      club.play('win')
      club.play('lose')
      club.play('lose', { settle: true })
      t.deepEqual(calls, [1.09, 1.51])
      club.clear()
      calls.length = 0
      club.board(0, 3, 1)
      t.deepEqual(calls, [1.08, 1.21, 1.34])
      for (let i = 0; i < 10; i++) club.play('call')
      t.is(stops, 10)
      club.clear()
      t.is(stops, 17)
    } finally {
      globalThis.fetch = original
    }
  },
)
