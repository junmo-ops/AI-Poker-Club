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

// Device preferences stay outside the profile and the live hand snapshot.
function preference<const T extends readonly string[]>(
  name: string,
  choices: T,
  initial: T[number],
) {
  const storageKey = `pip.${name}`
  let memory: T[number] = initial
  function read(): T[number] {
    try {
      const raw = localStorage.getItem(storageKey)
      return choices.find((v) => v === raw) ?? initial
    } catch {
      return memory
    }
  }
  function pick(index: number) {
    if (!choices[index]) return
    memory = choices[index]
    try {
      localStorage.setItem(storageKey, memory)
    } catch {
      /* Session only. */
    }
    for (const notify of listeners) notify()
  }
  return { read, pick, choices, server: (): T[number] => initial }
}
export const pace = preference('pace', ['quick', 'standard', 'immersive'], 'standard')
export const afterFold = preference('afterFold', ['watch', 'fast', 'classic'], 'fast')
export const talkRate = preference('talkRate', ['rare', 'normal', 'often'], 'normal')
export function turnTiming(folded: boolean) {
  const mode = folded ? afterFold.read() : 'watch'
  return {
    accelerated: mode === 'classic',
    delay:
      mode === 'classic'
        ? 100
        : mode === 'fast'
          ? 160
          : { quick: 420, standard: 1050, immersive: 1650 }[pace.read()],
  }
}
