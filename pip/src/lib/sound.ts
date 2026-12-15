'use client'

import { ClubAudio, type Preview, type Timing } from './clubAudio'

export type Cue =
  | 'deal'
  | 'check'
  | 'call'
  | 'bet'
  | 'raise'
  | 'fold'
  | 'allin'
  | 'win'
  | 'lose'
  | 'tap'
  | 'turn'
  | 'draw'
  | 'flip'

interface Voice {
  freq: number
  type: OscillatorType
  duration: number
  gain: number
  /** Optional pitch glide target. */
  sweepTo?: number
}

const VOICES: Record<Cue, Voice> = {
  deal: { freq: 320, type: 'triangle', duration: 0.07, gain: 0.12, sweepTo: 200 },
  check: { freq: 440, type: 'sine', duration: 0.06, gain: 0.14 },
  call: { freq: 523, type: 'sine', duration: 0.08, gain: 0.16 },
  bet: { freq: 620, type: 'triangle', duration: 0.1, gain: 0.18, sweepTo: 740 },
  raise: { freq: 660, type: 'triangle', duration: 0.12, gain: 0.2, sweepTo: 880 },
  fold: { freq: 240, type: 'sine', duration: 0.12, gain: 0.14, sweepTo: 160 },
  allin: { freq: 300, type: 'sawtooth', duration: 0.28, gain: 0.2, sweepTo: 900 },
  win: { freq: 660, type: 'sine', duration: 0.35, gain: 0.22, sweepTo: 990 },
  lose: { freq: 300, type: 'sine', duration: 0.3, gain: 0.16, sweepTo: 180 },
  tap: { freq: 520, type: 'sine', duration: 0.035, gain: 0.1 },
  turn: { freq: 720, type: 'sine', duration: 0.09, gain: 0.14, sweepTo: 760 },
  // Cards going away and coming back: `deal`'s shape, a touch shorter, so a
  // draw round of five players does not turn into a drum solo.
  draw: { freq: 340, type: 'triangle', duration: 0.06, gain: 0.11, sweepTo: 240 },
  // Mystery Card turning over on the river: `deal` played upwards and held a
  // little longer, so it reads as a card being lifted rather than landing.
  flip: { freq: 380, type: 'triangle', duration: 0.22, gain: 0.16, sweepTo: 780 },
}

/**
 * A sound pack, as a transform of the voices above rather than a second
 * copy of them.
 *
 * **The cues were tuned against each other** — `fold` sits under `check`, `win`
 * answers `lose`, `draw` is `deal` shortened so a five-player draw round is not
 * a drum solo — and a pack that re-authored every one would let one of those
 * relationships drift on an afternoon nobody was listening carefully. Scaling
 * the whole set preserves the shape by construction, and it means a pack is
 * four numbers, which is the reason there can be six of them.
 *
 * Structural rather than imported from config/cosmetics: this file is the
 * lowest thing in the stack and does not need to know that packs are something
 * you buy.
 */
export interface SoundShape {
  /** Multiplies every cue's frequency, and its glide target with it. */
  pitch: number
  /** Multiplies every cue's peak gain. */
  gain: number
  /** Multiplies every cue's duration. */
  length: number
  /** Replaces every cue's oscillator. Absent keeps each cue's own. */
  timbre?: OscillatorType
}

const HOUSE: SoundShape = { pitch: 1, gain: 1, length: 1 }

class SoundEngine {
  private ctx: AudioContext | null = null
  private muted = false
  private volume = 0.7
  private pack: SoundShape = HOUSE
  private lastPlayed: Partial<Record<Cue, number>> = {}
  private listener: ((cue: Cue) => void) | null = null
  private watching = false

  private club?: ClubAudio
  private free = false
  private paused = false
  private real = true
  private roomLevel = 0.18
  private hidden = false

  boot() {
    try {
      const value = JSON.parse(localStorage.getItem('pip.tableAudio') ?? '{}')
      this.muted = value.muted === true
      this.real = value.real !== false
      if (typeof value.volume === 'number') this.volume = Math.min(1, Math.max(0, value.volume))
      if (typeof value.room === 'number') this.roomLevel = Math.min(1, Math.max(0, value.room))
    } catch {}
    this.watch()
  }
  settings() {
    return { muted: this.muted, real: this.real, volume: this.volume, room: this.roomLevel }
  }
  private save() {
    try {
      localStorage.setItem('pip.tableAudio', JSON.stringify(this.settings()))
    } catch {}
    this.sync()
  }
  setReal(value: boolean) {
    this.real = value
    this.club?.clear()
    this.save()
  }
  setRoom(value: number) {
    this.roomLevel = Math.min(1, Math.max(0, value))
    this.save()
  }
  table(enabled: boolean) {
    if (this.free === enabled && !this.paused) return
    this.free = enabled
    this.paused = false
    this.club?.clear()
    this.sync()
  }
  pause(value: boolean) {
    this.paused = value
    if (value) this.club?.clear()
    this.sync()
  }
  private samples() {
    const ctx = this.context()
    if (!ctx) return
    if (!this.club) {
      this.club = new ClubAudio(ctx)
      this.club.levels(this.volume, this.roomLevel)
      this.club.preload()
    }
    return this.club
  }
  private sync() {
    try {
      const on = this.free && this.real && !this.muted && !this.paused && !this.hidden
      if (on) this.samples()
      this.club?.levels(this.muted ? 0 : this.volume, this.roomLevel)
      this.club?.room(on && this.roomLevel > 0)
    } catch {}
  }
  board(from: number, to: number, tempo: number) {
    if (!this.free || !this.real || this.hidden || this.muted || this.paused || to <= from) return
    try {
      this.samples()?.board(from, to, tempo)
    } catch {}
  }
  fidget() {
    if (!this.free || !this.real || this.hidden || this.muted || this.paused || !this.volume) return
    try {
      this.samples()?.fidget()
    } catch {}
  }
  stopFidget() {
    this.club?.stopFidget()
  }
  preview(cue: Preview) {
    if (this.muted || this.hidden) return
    try {
      const samples = this.samples()
      samples?.clear()
      samples?.play(cue, { bb: cue === 'settle' ? 24 : 0 }, true)
    } catch {}
  }
  setMuted(muted: boolean) {
    this.muted = muted
    if (muted) this.club?.clear()
    this.save()
  }
  isMuted() {
    return this.muted
  }
  setVolume(v: number) {
    this.volume = Math.max(0, Math.min(1, v))
    this.save()
  }
  /**
   * Swap the pack. Takes effect on the next cue and never on a playing one:
   * every `play` builds its own oscillator and reads this as it goes, so
   * changing packs mid-hand cannot cut a sound off halfway.
   */
  setPack(pack: SoundShape) {
    this.pack = pack
  }

  private context(): AudioContext | null {
    if (typeof window === 'undefined') return null
    if (!this.ctx) {
      const Ctor =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
      if (!Ctor) return null
      this.ctx = new Ctor()
      this.watch()
    }
    // Not only 'suspended': iOS also leaves a context 'interrupted' after the
    // app has been in the background or the mic has been on, and one left
    // there plays every later cue into silence.
    if (this.ctx.state !== 'running') void this.ctx.resume().catch(() => {})
    return this.ctx
  }

  /**
   * Get the sound back after the app has been away. iOS only lets a context
   * start again inside a tap, and one that has been interrupted sometimes will
   * not resume at all, so the first tap after it stops replaces it with a new
   * one, which always starts. Cues build their own nodes each time, so nothing
   * is lost with the old context.
   */
  private watch() {
    if (this.watching) return
    this.watching = true
    const revive = () => {
      const ctx = this.ctx
      if (this.hidden || this.muted) return
      if (!ctx) {
        try {
          this.samples()
          this.sync()
        } catch {}
        return
      }
      if (ctx.state === 'running') return
      this.club?.clear()
      this.club?.room(false)
      this.club = undefined
      void ctx.close().catch(() => {})
      this.ctx = null
      this.lastPlayed = {}
      // Created inside the tap, so iOS lets it run.
      try {
        this.samples()
        this.sync()
      } catch {}
    }
    for (const type of ['pointerdown', 'touchend', 'keydown'] as const) {
      window.addEventListener(type, revive, { capture: true, passive: true })
    }
    const visibility = () => {
      this.hidden = document.visibilityState === 'hidden'
      if (this.hidden) this.club?.clear()
      else if (this.ctx?.state !== 'running') void this.ctx?.resume().catch(() => {})
      this.sync()
    }
    document.addEventListener('visibilitychange', visibility)
    window.addEventListener('pagehide', () => {
      this.hidden = true
      this.club?.clear()
      this.sync()
    })
    window.addEventListener('pageshow', visibility)
  }

  /**
   * Called with every cue, before mute or a missing AudioContext can stop it.
   * This is how haptics follow sound (AppBoot joins the two): every sound gets
   * its matching vibration, and muting the sound doesn't take the feel away.
   */
  onPlay(listener: ((cue: Cue) => void) | null) {
    this.listener = listener
  }

  play(cue: Cue, timing: Timing = {}) {
    this.listener?.(cue)
    if (this.muted || this.hidden) return
    try {
      if (this.free && this.real) {
        if (!this.paused) this.samples()?.play(cue, timing)
        return
      }
      this.synth(cue)
    } catch {}
  }
  private synth(cue: Cue) {
    if (!this.volume) return
    const ctx = this.context()
    if (!ctx) return

    // Debounce identical cues fired in the same animation frame.
    const now = ctx.currentTime
    if (this.lastPlayed[cue] && now - this.lastPlayed[cue]! < 0.03) return
    this.lastPlayed[cue] = now

    const v = VOICES[cue]
    const pack = this.pack
    // The pack's three multipliers, applied once here so that every cue and
    // every future cue gets them without remembering to.
    const duration = v.duration * pack.length
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()

    osc.type = pack.timbre ?? v.type
    osc.frequency.setValueAtTime(v.freq * pack.pitch, now)
    if (v.sweepTo)
      osc.frequency.exponentialRampToValueAtTime(v.sweepTo * pack.pitch, now + duration)

    const peak = v.gain * pack.gain * this.volume
    gain.gain.setValueAtTime(0.0001, now)
    gain.gain.exponentialRampToValueAtTime(Math.max(peak, 0.0002), now + 0.008)
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration)

    osc.connect(gain).connect(ctx.destination)
    osc.start(now)
    osc.stop(now + duration + 0.02)
  }
}

export const sound = new SoundEngine()
