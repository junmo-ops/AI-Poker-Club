// One key per settled hand. Distinct tabs cannot lose unrelated hands to a
// read/modify/write race. No cards, names, model data or memory are stored.
const prefix = 'club.results.v1.'
type Result = { day: string; bb: number; delta: number }
const localDay = (d: Date) =>
  [d.getFullYear(), d.getMonth() + 1, d.getDate()].map((n) => String(n).padStart(2, '0')).join('-')

export function recordFreeHand(id: string, bb: number, delta: number | undefined) {
  if (!id || delta === undefined || !Number.isSafeInteger(delta)) return false
  try {
    if (localStorage.getItem(prefix + id) === null)
      localStorage.setItem(prefix + id, JSON.stringify({ day: localDay(new Date()), bb, delta }))
    return true
  } catch {
    return false
  }
}

function keys() {
  return Object.keys(localStorage).filter((k) => k.startsWith(prefix))
}

export function results() {
  try {
    return keys().map((key) => {
      const r: Result = JSON.parse(localStorage.getItem(key) ?? 'null')
      if (
        !Number.isSafeInteger(r.delta) ||
        !Number.isSafeInteger(r.bb) ||
        r.bb <= 0 ||
        !/^\d{4}-\d{2}-\d{2}$/.test(r.day)
      )
        throw Error()
      return r
    })
  } catch {
    return null
  }
}

export function clearResults() {
  try {
    for (const key of keys()) localStorage.removeItem(key)
    return true
  } catch {
    return false
  }
}
