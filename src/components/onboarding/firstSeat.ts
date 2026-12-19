import { randomAvatar } from '@/lib/avatar'
import { DEFAULT_PLAYER_NAME } from '@/lib/newPlayer'
import { useProfile } from '@/store/profile'
/** Preserve the local identity. A fresh club visit can supply a suggested name. */
export function ensurePlayer(name = DEFAULT_PLAYER_NAME): void {
  const profile = useProfile.getState()
  if (profile.created && profile.avatar) return
  if (!profile.created) profile.createProfile(name, randomAvatar())
  else profile.setAvatar(randomAvatar())
}
