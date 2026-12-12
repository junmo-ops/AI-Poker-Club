// A device-local sub-switch; the existing profile's tableTalk remains the master.
const key = 'pip.modelTalk'
const listeners = new Set<() => void>()
let fallback = true
export function modelTalkEnabled() {
  try {
    return localStorage.getItem(key) !== 'off'
  } catch {
    return fallback
  }
}
export function setModelTalk(enabled: boolean) {
  fallback = enabled
  try {
    localStorage.setItem(key, enabled ? 'on' : 'off')
  } catch {
    /* In-memory preference for this tab. */
  }
  for (const notify of listeners) notify()
}
export function subscribeTalk(notify: () => void) {
  listeners.add(notify)
  window.addEventListener('storage', notify)
  return () => {
    listeners.delete(notify)
    window.removeEventListener('storage', notify)
  }
}
