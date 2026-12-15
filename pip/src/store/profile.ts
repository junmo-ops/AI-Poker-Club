import { create } from 'zustand'
import { persist, createJSONStorage } from 'zustand/middleware'
import { DEFAULT_CARD_BACK, nearestCardBack } from '@/config/cardBacks'
import { DEFAULT_SOUND_PACK, DEALER_BUTTONS } from '@/config/cosmetics'
import type { AvatarSpec } from '@/lib/avatar'
import { DEFAULT_PLAYER_NAME } from '@/lib/newPlayer'

const defaults = {
  created: false,
  name: '',
  avatar: null as AvatarSpec | null,
  cardBack: DEFAULT_CARD_BACK.id,
  deckFace: 'classic',
  tableFinish: null as string | null,
  avatarRing: null as string | null,
  dealerButton: DEALER_BUTTONS[0].id,
  soundPack: DEFAULT_SOUND_PACK.id,
  tableTalk: true,
  showOdds: true,
  haptics: false,
}
type Profile = typeof defaults
type Actions = {
  createProfile: (name: string, avatar: AvatarSpec) => void
  setName: (name: string) => void
  setAvatar: (avatar: AvatarSpec) => void
  setCardBack: (id: string) => void
  setDeckFace: (id: string) => void
  setTableFinish: (id: string | null) => void
  setAvatarRing: (id: string | null) => void
  setDealerButton: (id: string) => void
  setSoundPack: (id: string) => void
  setTableTalk: (value: boolean) => void
  setShowOdds: (value: boolean) => void
  setHaptics: (value: boolean) => void
}

export const PERSIST_VERSION = 36
// Project only identity and preferences. Never merge old actions or career fields.
export function migrateProfile(value: unknown, fromVersion: number): Profile {
  if (!value || typeof value !== 'object' || Array.isArray(value) || fromVersion > PERSIST_VERSION)
    throw Error('无法读取本机资料')
  const old = value as Record<string, unknown>
  const s = { ...defaults }
  for (const key of Object.keys(defaults) as (keyof Profile)[]) {
    const v = old[key]
    if (v === undefined) continue
    if (key === 'cardBack' && v && typeof v === 'object') {
      s.cardBack = nearestCardBack((v as { color?: string }).color).id
    } else if (key === 'avatar') {
      if (v !== null && (typeof v !== 'object' || typeof (v as AvatarSpec).seed !== 'string'))
        throw Error('头像数据损坏')
      s.avatar = v as AvatarSpec | null
    } else if (
      defaults[key] === null
        ? v === null || typeof v === 'string'
        : typeof v === typeof defaults[key]
    ) {
      Object.assign(s, { [key]: v })
    } else throw Error('本机偏好损坏')
  }
  if (fromVersion < 14) s.haptics = false
  if (fromVersion < 26) s.showOdds = true
  return s
}

function profileStore(publish: (patch: Partial<Profile>) => void) {
  return persist<Profile & Actions, [], [], Profile>(
    (_, get) => {
      // Zustand persist publishes its wrapped setter before writing to storage.
      // For user edits, publish the patch only after its synchronous write succeeds.
      const set = (patch: Partial<Profile>) => {
        const state = migrateProfile({ ...get(), ...patch }, PERSIST_VERSION)
        localStorage.setItem('club.profile.v1', JSON.stringify({ state, version: PERSIST_VERSION }))
        publish(patch)
      }
      return {
        ...defaults,
        createProfile: (name, avatar) =>
          set({ created: true, name: name.trim() || DEFAULT_PLAYER_NAME, avatar }),
        setName: (name) => set({ name: name.trim() || DEFAULT_PLAYER_NAME }),
        setAvatar: (avatar) => set({ avatar }),
        setCardBack: (cardBack) => set({ cardBack }),
        setDeckFace: (deckFace) => set({ deckFace }),
        setTableFinish: (tableFinish) => set({ tableFinish }),
        setAvatarRing: (avatarRing) => set({ avatarRing }),
        setDealerButton: (dealerButton) => set({ dealerButton }),
        setSoundPack: (soundPack) => set({ soundPack }),
        setTableTalk: (tableTalk) => set({ tableTalk }),
        setShowOdds: (showOdds) => set({ showOdds }),
        setHaptics: (haptics) => set({ haptics }),
      }
    },
    {
      name: 'club.profile.v1',
      version: PERSIST_VERSION,
      // The original blob stays intact for a rollback. Only fall back on absence.
      storage: createJSONStorage<Profile>(() => ({
        getItem(key) {
          const raw = localStorage.getItem(key) ?? localStorage.getItem('pip.profile')
          if (raw === null) return null
          const saved = JSON.parse(raw)
          if (!saved?.state || !Number.isInteger(saved.version ?? 0)) throw Error('本机资料损坏')
          return JSON.stringify({ version: saved.version ?? 0, state: saved.state })
        },
        setItem: (k, v) => localStorage.setItem(k, v),
        removeItem: (k) => localStorage.removeItem(k),
      })),
      partialize: (state) => migrateProfile(state, PERSIST_VERSION),
      migrate: migrateProfile,
      merge: (stored, current) =>
        stored === undefined ? current : { ...current, ...migrateProfile(stored, PERSIST_VERSION) },
    },
  )
}
export const useProfile = create<Profile & Actions>()<[['zustand/persist', Profile]]>(
  (set, get, api) => profileStore(set)(set, get, api),
)
