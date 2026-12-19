interface Design {
  id: string
  name: string
}
export interface AvatarRing extends Design {
  ring: string
}
export const AVATAR_RINGS: readonly AvatarRing[] = [
  { id: 'ring-hairline', name: '细线', ring: 'rgba(120,120,130,0.55)' },
  { id: 'ring-brass', name: '黄铜', ring: '#B08D57' },
  {
    id: 'ring-ember',
    name: '余烬',
    ring: 'conic-gradient(from 200deg, #FFB347, #E8552F, #B3261E, #E8552F, #FFB347)',
  },
  { id: 'ring-enamel', name: '珐琅', ring: '#3F7FA8' },
  {
    id: 'ring-rope',
    name: '缆绳',
    ring: 'repeating-conic-gradient(#C9873D 0deg 9deg, #8E5C25 9deg 18deg)',
  },
  { id: 'ring-ivory', name: '象牙白', ring: '#E8DFC8' },
  {
    id: 'ring-gilt',
    name: '鎏金',
    ring: 'conic-gradient(from 210deg, #8A6A22, #E4C76B 25%, #F6EAB4 40%, #C8A33F 62%, #8A6A22)',
  },
  {
    id: 'ring-mop',
    name: '珍珠母贝',
    ring: 'conic-gradient(from 40deg, #BFD8E8, #EBD9EC 22%, #CFE9D9 45%, #F2E6C8 68%, #C9D6EE 85%, #BFD8E8)',
  },
]
export interface DealerButton extends Design {
  face: string
  ink: string
  edge?: string
}
export const DEALER_BUTTONS: readonly DealerButton[] = [
  {
    id: 'button-house',
    name: '经典',
    face: 'var(--color-primary)',
    ink: 'var(--color-primary-foreground)',
  },
  { id: 'button-bone', name: '骨白', face: '#EDE6D6', ink: '#3A342A' },
  {
    id: 'button-lacquer',
    name: '黑漆',
    face: '#16161B',
    ink: '#E7E2D4',
    edge: 'rgba(231,226,212,0.35)',
  },
  {
    id: 'button-perspex',
    name: '透明树脂',
    face: 'rgba(255,255,255,0.16)',
    ink: 'var(--color-foreground)',
    edge: 'rgba(255,255,255,0.45)',
  },
  { id: 'button-oak', name: '橡木', face: '#6B4A36', ink: '#F0E4D4' },
  {
    id: 'button-hearth',
    name: '炉火',
    face: 'radial-gradient(circle at 35% 30%, #FFC56E, #E8692F 55%, #9E2F18)',
    ink: '#2B0F06',
  },
  {
    id: 'button-engraved',
    name: '铭刻',
    face: 'linear-gradient(145deg, #C8A33F, #8A6A22 55%, #E4C76B)',
    ink: '#2A2110',
  },
  {
    id: 'button-pip',
    name: '点数',
    face: 'var(--color-pip)',
    ink: 'var(--color-background)',
    edge: 'rgba(255,255,255,0.5)',
  },
]
export interface SoundPack extends Design {
  pitch: number
  gain: number
  length: number
  timbre?: OscillatorType
}
export const SOUND_PACKS: readonly SoundPack[] = [
  { id: 'sound-house', name: '经典', pitch: 1, gain: 1, length: 1 },
  { id: 'sound-hush', name: '轻声', pitch: 0.94, gain: 0.45, length: 0.9 },
  { id: 'sound-felt', name: '绒面', pitch: 0.8, gain: 0.9, length: 1.15, timbre: 'sine' },
  { id: 'sound-crackle', name: '柴火', pitch: 0.88, gain: 0.85, length: 0.8, timbre: 'sawtooth' },
  { id: 'sound-brass', name: '黄铜', pitch: 1.18, gain: 0.95, length: 0.95, timbre: 'triangle' },
  { id: 'sound-velvet', name: '天鹅绒', pitch: 0.72, gain: 0.85, length: 1.3, timbre: 'sine' },
  { id: 'sound-afterhours', name: '夜深人静', pitch: 0.6, gain: 0.8, length: 1.5, timbre: 'sine' },
]
export const DEFAULT_SOUND_PACK = SOUND_PACKS[0]
export function avatarRingById(id: string | null): AvatarRing | undefined {
  return id ? AVATAR_RINGS.find((r) => r.id === id) : undefined
}

/** The equipped dealer button — always one, falling back to the house's. */
export function dealerButtonById(id: string | null | undefined): DealerButton {
  return DEALER_BUTTONS.find((b) => b.id === id) ?? DEALER_BUTTONS[0]
}

/** The equipped sound pack — always one, falling back to the house's. */
export function soundPackById(id: string | null | undefined): SoundPack {
  return SOUND_PACKS.find((p) => p.id === id) ?? DEFAULT_SOUND_PACK
}
export const DECK_FACES = [
  { id: 'face-bigindex', name: '大字牌' },
  { id: 'face-contrast', name: '高对比度牌' },
  { id: 'face-fourcolor', name: '四色牌' },
  { id: 'face-minimal', name: '极简牌' },
]
export const TABLE_FINISHES = [
  { id: 'finish-baize', name: '绿呢', swatch: '#2F6B4F' },
  { id: 'finish-clay', name: '陶土', swatch: '#8A5A46' },
  { id: 'finish-slate', name: '石板灰', swatch: '#5C6672' },
  { id: 'finish-lagoon', name: '潟湖', swatch: '#2E6F74' },
  { id: 'finish-plum', name: '梅紫', swatch: '#5A3C63' },
  { id: 'finish-walnut', name: '胡桃木', swatch: '#6B4A36' },
  { id: 'finish-dune', name: '沙丘', swatch: '#9A8562' },
  { id: 'finish-navy', name: '藏青', swatch: '#263A5E' },
  { id: 'finish-midnight', name: '午夜蓝', swatch: '#232936' },
  { id: 'finish-rosewood', name: '红木', swatch: '#7A4250' },
  { id: 'finish-forest', name: '森林', swatch: '#33584A' },
  { id: 'finish-oxblood', name: '暗红', swatch: '#5E3138' },
  { id: 'finish-embers', name: '炭火', swatch: '#7A3322' },
  { id: 'finish-smoke', name: '烟雾', swatch: '#5A5566' },
  { id: 'finish-marble', name: '大理石', swatch: '#8E9AA6' },
]
export function tableFinishById(id: string | null) {
  return TABLE_FINISHES.find((f) => f.id === id)
}
