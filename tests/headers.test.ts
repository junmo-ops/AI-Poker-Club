import test from 'ava'
import { readFileSync } from 'node:fs'

const SOURCE = readFileSync(new URL('../public/_headers', import.meta.url), 'utf-8')

/** One rule: the URL pattern it matches, and the headers it sets. */
interface Rule {
  pattern: string
  headers: string[]
}

/**
 * Parse `_headers`: comments start with `#`, an unindented line is a pattern,
 * and the indented lines under it are that pattern's headers.
 */
function rules(source: string): Rule[] {
  const out: Rule[] = []
  for (const line of source.split('\n')) {
    if (line.trim() === '' || line.trimStart().startsWith('#')) continue
    if (/^\s/.test(line)) out.at(-1)?.headers.push(line.trim())
    else out.push({ pattern: line.trim(), headers: [] })
  }
  return out
}

const PARSED = rules(SOURCE)

test('every rule has a pattern Cloudflare will match and at least one header', (t) => {
  t.true(PARSED.length > 0, 'the file parsed to nothing, so the parser or the file is wrong')
  for (const rule of PARSED) {
    t.true(
      rule.pattern.startsWith('/') || rule.pattern.startsWith('https://'),
      `"${rule.pattern}" is neither a path nor an absolute URL`,
    )
    t.true(rule.headers.length > 0, `"${rule.pattern}" sets no headers`)
  }
})
