// From pip: node_modules/.bin/tsx ../t04/compare.ts
import { writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { startHand, applyAction } from '../pip/src/lib/poker/engine'
import { mulberry32 } from '../pip/src/lib/poker/cards'
import { view, menu } from '../pip/src/lib/llm/bridge'
import { personaFor, rolePrompt } from '../pip/src/lib/llm/persona'
import { characterById, profileFor } from '../pip/src/config/cast'
import { defaultSpec, freeVenue } from '../pip/src/config/freeTable'

const origin = process.env.PIP_ORIGIN || 'http://127.0.0.1:8788'
const venue = freeVenue(defaultSpec([]))
const profile = process.env.PROFILE || 'A'
const actors = ['T03', 'marge', 'doris', 'frank']
const cases = ['J9s', 'A8o', '76s']
const trials = 3
function fixture(label: string) {
  for (let seed = 1; seed < 10000; seed++) {
    const h = applyAction(
      startHand({
        seats: Array.from({ length: 6 }, (_, i) => ({ id: String(i), name: 'test', stack: 2000 })),
        buttonIndex: 0,
        smallBlind: 10,
        bigBlind: 20,
        rng: mulberry32(seed),
      }),
      { type: 'raise', amount: 60 },
    )
    const [a, b] = h.players[h.toActIndex].hole
    if (
      [a.rank, b.rank].includes(label[0]) &&
      [a.rank, b.rank].includes(label[1]) &&
      (a.suit === b.suit) === (label[2] === 's')
    )
      return { seed, h }
  }
  throw Error('fixture')
}
async function main() {
  const rows = []
  for (const label of cases) {
    const { seed, h } = fixture(label)
    const v = view(h)
    for (let j = 0; j < trials; j++)
      for (let k = 0; k < actors.length; k++) {
        const id = actors[(k + j) % actors.length]
        const ch = characterById(id)
        const persona = ch
          ? personaFor({ characterId: id, ai: profileFor(venue, ch), form: 'usual' }, j === 2)
          : undefined
        const t = performance.now()
        const response = await fetch(origin + '/api/decision', {
          method: 'POST',
          headers: { origin, 'content-type': 'application/json', 'X-Pip-Profile': profile },
          body: JSON.stringify({ ...v, persona }),
        })
        const reply = await response.json()
        const ms = Math.round(performance.now() - t)
        const action = menu(h).get(reply.choice)
        if (action) applyAction(h, action)
        const row = {
          label,
          seed,
          trial: j + 1,
          id,
          speak: !!persona?.speak,
          ms,
          choice: action ? reply.choice : null,
          say: reply.say ?? null,
          error: reply.error ?? null,
          prompt: response.headers.get('x-pip-prompt-tokens'),
          completion: response.headers.get('x-pip-completion-tokens'),
        }
        console.log(label, id, row.choice, row.say, row.error, row.ms, row.prompt, row.completion)
        if (!rows.length && !action) throw Error('决策接口不可用')
        rows.push(row)
        writeFileSync(
          resolve(process.env.PIP_OUTPUT || '../t04', 'comparison.json'),
          JSON.stringify(
            {
              profile,
              trials,
              roles: actors
                .slice(1)
                .map((id) =>
                  rolePrompt(
                    personaFor(
                      { characterId: id, ai: profileFor(venue, characterById(id)!) },
                      false,
                    )!,
                  ),
                ),
              rows,
            },
            null,
            2,
          ) + '\n',
        )
      }
  }
}
main().catch((e) => {
  console.error(e)
  process.exitCode = 1
})
