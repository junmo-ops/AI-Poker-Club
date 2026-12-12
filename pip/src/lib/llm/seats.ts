// Public seat IDs survive eliminations, unlike the index in hand.players.
// An ambiguous assignment disables that seat rather than choosing a provider.
export function seatProfiles(mapping?: string, legacy?: string) {
  const assignments = new Map<string, string>()
  const seen = new Set<string>()
  for (const entry of (mapping?.trim() || '').split(',')) {
    const [seat, profile, ...extra] = entry
      .trim()
      .split('=')
      .map((s) => s.trim())
    if (!/^ai\d+$/.test(seat)) continue
    if (seen.has(seat)) {
      assignments.delete(seat)
      continue
    }
    seen.add(seat)
    if (!extra.length && profile && /^[A-Z][A-Z0-9_]{0,31}$/.test(profile))
      assignments.set(seat, profile)
  }
  if (!mapping?.trim() && legacy && /^ai\d+$/.test(legacy)) assignments.set(legacy, 'DEFAULT')
  return assignments
}
