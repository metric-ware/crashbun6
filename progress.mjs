import { validate, count } from './model.mjs'
import { ENDLESS } from './routes.mjs'

// Retain the original key so returning players keep all existing records seamlessly.
export const progressKey = 'crashbun.progress.v1'

const MEDAL_RANK = { '': 0, bronze: 1, silver: 2, gold: 3 }
function normalizeMedal(m) {
  if (m === 'ace' || m === 'gold') return 'gold'
  if (m === 'silver' || m === 'bronze') return m
  return ''
}
export function betterMedal(a = '', b = '') {
  const na = normalizeMedal(a)
  const nb = normalizeMedal(b)
  return (MEDAL_RANK[nb] || 0) > (MEDAL_RANK[na] || 0) ? nb : na
}

export function restoreProgress(eng) {
  const progress = {
    resume: 0,
    records: [],
    pit: null,
    endlessBest: { stage: 0, score: 0 },
    lastBuild: null,
  }
  try {
    const saved = JSON.parse(localStorage.getItem(progressKey))
    if (!saved || typeof saved !== 'object') return progress
    if (Number.isInteger(saved.resume) && saved.resume >= 1 && saved.resume <= ENDLESS)
      progress.resume = saved.resume === 21 && !saved.version ? ENDLESS : saved.resume
    for (let i = 1; i < ENDLESS; i++) {
      const time = saved.times?.[i]
      const meta = saved.meta?.[i]
      if (Number.isFinite(time) && time > 0) {
        progress.records[i] = {
          time,
          medal: normalizeMedal(meta?.medal) || 'bronze',
          score: Number.isFinite(meta?.score) ? meta.score : 0,
        }
      }
    }
    const pit = saved.endless
    if (
      pit &&
      Number.isSafeInteger(pit.stage) &&
      pit.stage >= 0 &&
      pit.stage < Number.MAX_SAFE_INTEGER / 1000
    ) {
      const build = Array.isArray(pit.build) && pit.build.length === 7 ? [...pit.build, 0, 0] : pit.build
      const valid = validate(ENDLESS, build, eng) && count(build[1]) === 2
      progress.pit = {
        stage: pit.stage,
        build: valid ? build : null,
        score: Number.isFinite(pit.score) ? pit.score : 0,
      }
    }
    if (saved.endlessBest && typeof saved.endlessBest === 'object') {
      progress.endlessBest = {
        stage: Number.isSafeInteger(saved.endlessBest.stage) ? Math.max(0, saved.endlessBest.stage) : 0,
        score: Number.isFinite(saved.endlessBest.score) ? Math.max(0, saved.endlessBest.score) : 0,
      }
    }
    if (Array.isArray(saved.lastBuild) && saved.lastBuild.length === 9 && validate(ENDLESS, saved.lastBuild, eng)) {
      progress.lastBuild = saved.lastBuild.slice()
    }
  } catch {
    // A blocked store or corrupt entry must never lock the player out.
  }
  return progress
}

export function saveProgress({ resume, records, pit, endlessBest, lastBuild }) {
  try {
    const times = {},
      meta = {}
    for (let i = 1; i < ENDLESS; i++) {
      if (records[i]) {
        times[i] = records[i].time
        meta[i] = {
          medal: normalizeMedal(records[i].medal) || 'bronze',
          score: records[i].score || 0,
        }
      }
    }
    const payload = {
      version: 4,
      resume,
      times,
      meta,
      endless: pit,
      endlessBest,
      lastBuild,
    }
    localStorage.setItem(progressKey, JSON.stringify(payload))
    return true
  } catch {
    return false
  }
}
