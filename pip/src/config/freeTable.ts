import {
  CAST,
  characterById,
  formFor,
  profileFor,
  type Form,
  type Experience,
  type Character,
} from './cast'
import { styleFor } from './opponents'
export type FreeVenue = ReturnType<typeof freeVenue>

export const FREE_ID = 'free'
export const sizes = [2, 3, 4, 6]
export const blinds = [10, 20, 50]
export const depths = [50, 100, 200]
export type PublicModel = { id: string; name: string }
export const tables = {
  friends: '朋友聚会',
  club: '休闲俱乐部',
  competitive: '竞技牌桌',
  masters: '高手对决',
  legacy: '原有策略',
}
export type Atmosphere = keyof typeof tables
export const levels = { new: '新手', casual: '休闲', regular: '普通', expert: '资深' }
export const motives = {
  fun: '找乐子',
  company: '交朋友',
  curious: '好奇尝试',
  compete: '切磋牌技',
}
const skills = { new: 0.2, casual: 0.4, regular: 0.68, expert: 0.96 }
const mixes: Record<Exclude<Atmosphere, 'legacy'>, Experience[]> = {
  friends: ['new', 'casual', 'new', 'casual', 'new'],
  club: ['casual', 'new', 'regular', 'casual', 'casual'],
  competitive: ['regular', 'expert', 'regular', 'casual', 'expert'],
  masters: ['expert', 'expert', 'expert', 'expert', 'expert'],
}
type Guest = { id: string; form: Form }
export type FreeSpec = {
  atmosphere?: Atmosphere
  lineup?: Guest[]
  seats: number
  bb: number
  depth: number
  mode: 'all' | 'classic' | 'custom'
  // ai0, ai1, ... in stable seat ID order. null explicitly opts out of T01.
  profiles: (string | null)[]
}
export function defaultSpec(models: PublicModel[]): FreeSpec {
  const first = models[0]?.id ?? null
  return {
    atmosphere: 'club',
    seats: 6,
    bb: 20,
    depth: 100,
    mode: first ? 'all' : 'classic',
    profiles: Array(5).fill(first),
  }
}
export function validSpec(s: FreeSpec): boolean {
  return (
    !!s &&
    sizes.includes(s.seats) &&
    (s.atmosphere === undefined ||
      (typeof s.atmosphere === 'string' && Object.hasOwn(tables, s.atmosphere))) &&
    (s.lineup === undefined ||
      (Array.isArray(s.lineup) &&
        s.lineup.length === s.seats - 1 &&
        s.lineup.every((g, i) => {
          const ch = g && characterById(g.id)
          return (
            ch &&
            !ch.archiveOnly &&
            ['usual', 'loud', 'quiet'].includes(g.form) &&
            (!s.atmosphere ||
              s.atmosphere === 'legacy' ||
              ch.leisure?.level === mixes[s.atmosphere][i])
          )
        }) &&
        new Set(s.lineup.map((g) => g.id)).size === s.lineup.length)) &&
    blinds.includes(s.bb) &&
    depths.includes(s.depth) &&
    Array.isArray(s.profiles) &&
    s.profiles.length === s.seats - 1 &&
    s.profiles.every(
      (p) => p === null || (typeof p === 'string' && /^[A-Z][A-Z0-9_]{0,31}$/.test(p)),
    ) &&
    (s.mode === 'custom' ||
      (s.mode === 'classic' && s.profiles.every((p) => p === null)) ||
      (s.mode === 'all' && s.profiles.every((p) => p && p === s.profiles[0])))
  )
}
export function freeVenue(spec: FreeSpec) {
  if (!validSpec(spec)) throw new Error('自由牌桌配置无效')
  return {
    cash: true,
    prize: 0,
    escalation: false,
    accent: '#7C8CF0',
    ai: { tightness: 0.16, aggression: 0.2, bluff: 0.04, iterations: 350, skill: 0.24 },
    id: FREE_ID,
    name: '自由牌桌',
    tagline: '无限注德州扑克',
    free: spec,
    seats: spec.seats,
    smallBlind: spec.bb / 2,
    bigBlind: spec.bb,
    startingStack: spec.bb * spec.depth,
    buyIn: 0,
  }
}

// Preserve the legacy pool and both shuffles, including random draw order.
function legacyGuests(count: number, rng: () => number) {
  const draw = (pool: Character[], n: number): Character[] => {
    const copy = [...pool]
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1))
      ;[copy[i], copy[j]] = [copy[j], copy[i]]
    }
    return copy.slice(0, n)
  }
  return draw(
    draw(
      CAST.filter((ch) => !ch.archiveOnly && ch.legacyPool),
      count,
    ),
    count,
  )
}
export function drawGuests(
  atmosphere: Atmosphere,
  n: number,
  rng: () => number = Math.random,
): Guest[] {
  const picked: Character[] = []
  if (atmosphere === 'legacy') picked.push(...legacyGuests(n, rng))
  else
    for (const level of mixes[atmosphere].slice(0, n)) {
      const pool = CAST.filter(
        (c) => !c.archiveOnly && c.leisure?.level === level && !picked.includes(c),
      )
      picked.push(pool[Math.floor(rng() * pool.length)])
    }
  return picked.map((ch) => ({ id: ch.id, form: formFor(rng) }))
}
export function freeOpponents(venue: FreeVenue) {
  const spec = venue.free
  const atmosphere = spec.atmosphere ?? 'legacy'
  return (spec.lineup ?? drawGuests(atmosphere, spec.seats - 1)).map(({ id, form }) => {
    const ch = characterById(id)!
    const social = atmosphere !== 'legacy' && !!ch.leisure
    const base = social
      ? {
          ...venue,
          ai: {
            ...venue.ai,
            tightness: 0.33,
            aggression: 0.44,
            bluff: 0.09,
            skill: skills[ch.leisure!.level],
          },
        }
      : venue
    const ai = profileFor(base, ch, form)
    const style =
      social && styleFor(ai) === '均衡型'
        ? ai.tightness >= 0.42
          ? '谨慎挑牌'
          : ai.tightness <= 0.28
            ? '宽松入池'
            : ai.aggression >= 0.55
              ? '主动施压'
              : ai.aggression <= 0.35
                ? '偏爱跟注'
                : '均衡型'
        : styleFor(ai)
    return { ch, form, ai, style, social }
  })
}
