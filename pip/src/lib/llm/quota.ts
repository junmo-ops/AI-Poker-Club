import type { Env } from './serverProfiles'

// Reserve before sending. A single conditional upsert prevents read/modify/write
// races across isolates. Failed, cancelled and timed-out provider calls count.
const reserve = `INSERT INTO model_budget (id,minute,day,calls_min,calls_day)
VALUES(1,unixepoch()/60,unixepoch()/86400,1,1)
ON CONFLICT(id) DO UPDATE SET
 minute=excluded.minute, day=excluded.day,
 calls_min=CASE WHEN minute=excluded.minute THEN calls_min+1 ELSE 1 END,
 calls_day=CASE WHEN day=excluded.day THEN calls_day+1 ELSE 1 END
WHERE (minute<>excluded.minute OR calls_min<?)
 AND (day<>excluded.day OR calls_day<?)
RETURNING calls_min, calls_day`
export async function takeQuota(env: Env) {
  const minute = Number(env.MODEL_PER_MINUTE ?? 60)
  const daily = Number(env.MODEL_PER_DAY ?? 1500)
  if (!env.MODEL_BUDGET || ![minute, daily].every((v) => Number.isSafeInteger(v) && v > 0))
    return 'unconfigured'
  try {
    return (await env.MODEL_BUDGET.prepare(reserve).bind(minute, daily).first()) ? 'ok' : 'quota'
  } catch {
    return 'unconfigured'
  }
}
