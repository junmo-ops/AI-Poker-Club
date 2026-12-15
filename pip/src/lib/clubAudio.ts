import clips from './clubClips.json'
import type { Cue } from './sound'

const files = { cards: 'cards.wav', chips: 'chips.wav', room: 'room.mp3' }
type Bank = keyof typeof files
type Clip = keyof typeof clips
export type Preview =
  | 'check'
  | 'call'
  | 'bet'
  | 'raise'
  | 'allin'
  | 'deal'
  | 'flip'
  | 'fold'
  | 'shuffle'
  | 'settle'
export type Timing = { bb?: number; settle?: boolean; fast?: boolean; allInCall?: boolean }
const buffers = new Map<Bank, AudioBuffer>()
const loading = new Map<Bank, Promise<void>>()
const retry = new Map<Bank, number>()
const banks = Object.keys(files) as Bank[]

function load(ctx: AudioContext, bank: Bank) {
  if (buffers.has(bank) || Date.now() < (retry.get(bank) ?? 0)) return
  const pending = loading.get(bank)
  if (pending) return pending
  const stop = new AbortController()
  const timer = setTimeout(() => stop.abort(), 8000)
  const work = fetch(`/audio/club/${files[bank]}`, { signal: stop.signal })
    .then(async (response) => {
      if (!response.ok) throw Error('sample')
      const data = await ctx.decodeAudioData(await response.arrayBuffer())
      if (data.duration < 1) throw Error('short sample')
      buffers.set(bank, data)
    })
    .catch(() => {
      retry.set(bank, Date.now() + 15000)
    })
    .finally(() => {
      clearTimeout(timer)
      loading.delete(bank)
    })
  loading.set(bank, work)
  return work
}

// All slices are indexed in the source's 24 kHz timebase. Safari may decode
// into a different sample rate. Only seconds go to AudioBufferSourceNode.
export class ClubAudio {
  private fx: GainNode
  private bed: GainNode
  private voices = new Set<AudioBufferSourceNode>()
  private loop?: AudioBufferSourceNode
  private fidgetVoice?: AudioBufferSourceNode
  private previous = new Map<Clip, number>()
  private generation = 0
  private lastFast = -Infinity
  private roomOn = false
  constructor(private ctx: AudioContext) {
    const limiter = ctx.createDynamicsCompressor()
    limiter.threshold.value = -11
    limiter.knee.value = 6
    limiter.ratio.value = 10
    limiter.attack.value = 0.003
    limiter.release.value = 0.11
    limiter.connect(ctx.destination)
    this.fx = ctx.createGain()
    this.bed = ctx.createGain()
    this.fx.connect(limiter)
    this.bed.connect(limiter)
  }
  levels(volume: number, room: number) {
    this.fx.gain.setTargetAtTime(volume * 0.78, this.ctx.currentTime, 0.012)
    this.bed.gain.setTargetAtTime(room * 0.34, this.ctx.currentTime, 0.05)
  }
  preload() {
    for (const bank of banks) void load(this.ctx, bank)
  }
  room(on: boolean) {
    this.roomOn = on
    if (!on) {
      this.loop?.stop()
      this.loop = undefined
      return
    }
    if (this.loop) return
    const buffer = buffers.get('room')
    if (!buffer) {
      void load(this.ctx, 'room')
        ?.then(() => {
          if (this.roomOn && buffers.has('room')) this.room(true)
        })
        .catch(() => {})
      return
    }
    const node = this.ctx.createBufferSource()
    node.buffer = buffer
    node.loop = true
    node.connect(this.bed)
    node.start()
    this.loop = node
  }
  clear() {
    this.generation++
    for (const node of this.voices) node.stop()
    this.voices.clear()
    this.fidgetVoice = undefined
    this.lastFast = -Infinity
  }
  private slice(key: Clip, delay = 0, gain = 1, max = 2, preview = false) {
    const bank =
      key === 'deal' || key === 'fold' || key === 'flip' || key === 'shuffle' ? 'cards' : 'chips'
    const buffer = buffers.get(bank)
    if (!buffer) {
      const generation = this.generation
      const at = this.ctx.currentTime
      void load(this.ctx, bank)
        ?.then(() => {
          if (!buffers.has(bank) || generation !== this.generation) return
          const remaining = delay + at - this.ctx.currentTime
          if (preview || remaining > -0.12)
            this.slice(key, Math.max(0, remaining), gain, max, preview)
        })
        .catch(() => {})
      return
    }
    const variants = clips[key]
    const last = this.previous.get(key)
    // Audio randomness must not consume the game RNG.
    const n = crypto.getRandomValues(new Uint32Array(1))[0]
    const i =
      last === undefined
        ? n % variants.length
        : (last + 1 + (n % (variants.length - 1))) % variants.length
    this.previous.set(key, i)
    const [offset, count] = variants[i]
    const node = this.ctx.createBufferSource()
    const level = this.ctx.createGain()
    const at = this.ctx.currentTime + delay
    const length = Math.min(count / 24000, max)
    level.gain.setValueAtTime(gain, at)
    level.gain.setValueAtTime(gain, at + length - 0.025)
    level.gain.linearRampToValueAtTime(0, at + length)
    node.buffer = buffer
    node.connect(level).connect(this.fx)
    if (this.voices.size >= 7) {
      const oldest = this.voices.values().next().value
      if (oldest) {
        this.voices.delete(oldest)
        oldest.stop()
      }
    }
    this.voices.add(node)
    node.onended = () => {
      this.voices.delete(node)
      if (this.fidgetVoice === node) this.fidgetVoice = undefined
      node.disconnect()
      level.disconnect()
    }
    node.start(at, offset / 24000, length)
    return node
  }
  fidget() {
    // A brief quiet chip shuffle, never queue it behind a late sample load.
    if (buffers.has('chips')) this.fidgetVoice = this.slice('sweep', 0, 0.13, 0.21)
  }
  stopFidget() {
    this.fidgetVoice?.stop()
    this.fidgetVoice = undefined
  }
  play(cue: Cue | Preview, timing: Timing = {}, preview = false) {
    const fast = timing.fast
    const bb = timing.bb ?? 0
    if (timing.settle || cue === 'settle') {
      if (!fast) this.slice('sweep', 0.09, 0.66, 0.5, preview)
      this.slice(bb >= 18 ? 'allin' : 'sweep', fast ? 0 : 0.51, 0.88, fast ? 0.32 : 0.79, preview)
      return
    }
    if (cue === 'tap' || cue === 'turn' || cue === 'win' || cue === 'lose') return
    if (cue === 'deal' && !preview) this.clear()
    if (fast) {
      if (this.ctx.currentTime - this.lastFast < 0.34 || cue === 'fold' || cue === 'check') return
      this.lastFast = this.ctx.currentTime
    }
    if (cue === 'deal' && !preview) {
      if (!fast) this.slice('shuffle', 0, 0.49, 0.31)
      this.slice('deal', fast ? 0 : 0.12, 0.86, 0.26)
      if (!fast) this.slice('deal', 0.245, 0.8, 0.26)
      return
    }
    const clip = timing.allInCall
      ? 'allin'
      : cue === 'raise'
        ? 'raiseBet'
        : cue === 'draw'
          ? 'deal'
          : cue
    const heavy = bb >= 10 && (clip === 'bet' || clip === 'raiseBet' || clip === 'call')
    if (heavy && !fast) this.slice('call', 0.19, 0.55)
    this.slice(
      clip,
      clip === 'call' && !fast ? 0.065 : 0,
      fast ? 0.58 : clip === 'check' ? 1.12 : 1,
      fast ? 0.19 : 2,
      preview,
    )
  }
  board(from: number, to: number, tempo: number) {
    if (!tempo) {
      this.slice('flip', 0, 0.65, 0.23)
      return
    }
    // In an instant runout, turn and river share a single landing.
    const end = from < 3 ? Math.min(to, 3) : from + 1
    for (let i = from; i < end; i++)
      this.slice(
        'flip',
        ((i < 3 ? i * 0.13 : 0.05) + 0.08) * tempo,
        to - from > 1 ? 0.61 : 0.88,
        0.31,
      )
  }
}
