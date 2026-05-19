// Airtable sync — ported from wendler-tracker.html lines 636-936
// Functions adapted to take config as args instead of reading global state
import { LIFT_LABEL, getDayConfig, calculateE1RM, todayISO, type Workout } from './wendler'

export interface AirtableConfig {
  baseId: string
  pat: string
  autoSync?: boolean
  lastSync?: string | null
  tables: {
    workouts: string
    otherSessions: string
    tmHistory: string
    accessories: string
    settings: string
  }
}

export interface OtherSession {
  date: string
  type: string
  duration?: number
  intensity?: string
  notes: string
}

export function isAirtableConfigured(cfg: AirtableConfig): boolean {
  return !!(cfg?.baseId && cfg?.pat)
}

export async function airtableRequest(method: string, path: string, cfg: AirtableConfig, body: unknown = null) {
  if (!isAirtableConfigured(cfg)) throw new Error('Airtable not configured')
  const url = `https://api.airtable.com/v0/${cfg.baseId}${path}`
  const opts: RequestInit = {
    method,
    headers: {
      'Authorization': `Bearer ${cfg.pat}`,
      'Content-Type': 'application/json'
    }
  }
  if (body) opts.body = JSON.stringify(body)
  const res = await fetch(url, opts)
  if (!res.ok) {
    const text = await res.text()
    throw new Error(`Airtable ${res.status}: ${text.slice(0, 200)}`)
  }
  return await res.json()
}

export function workoutToAirtableRecord(workout: Workout) {
  const amrapData: Record<string, { weight: number; reps: number; e1RM: number | null }> = {}
  let totalVolume = 0

  for (const liftData of (workout.lifts || [])) {
    const lift = liftData.lift
    const amrapSet = liftData.sets.find(s => s.amrap && s.reps)
    if (amrapSet) {
      amrapData[lift] = {
        weight: amrapSet.weight,
        reps: amrapSet.reps!,
        e1RM: calculateE1RM(amrapSet.weight, amrapSet.reps!)
      }
    }
    for (const s of (liftData.sets || [])) {
      if (s.reps && s.weight) totalVolume += s.reps * s.weight
    }
    for (const s of (liftData.supplemental || [])) {
      if (s.reps && s.weight) totalVolume += s.reps * s.weight
    }
  }

  const dayConfig = getDayConfig(workout.day)
  const dayLifts = dayConfig ? dayConfig.lifts.map(l => LIFT_LABEL[l]).join(', ') : ''

  // Field IDs preserved exactly as in source
  const fields: Record<string, unknown> = {
    'fld4mc23LeYQewfHL': `C${workout.cycle} W${workout.week} Day ${workout.day} — ${dayLifts}`,
    'fldpAkXuUJ1cgOB70': workout.date,
    'fld5iXQGJXZi4H8xa': workout.cycle,
    'fldkirsZ8629JhZkc': workout.week,
    'fldhWEtjlcgjmoEdC': workout.day,
    'fldA1RM3HLbE8b13H': dayLifts,
    'fldhpe8bTi9bBYwSV': Math.round(totalVolume),
    'fld8t37sIYAgLqCyq': workout.notes || '',
    'fldf0bVKvZJ4lI3aX': workout.source || 'tony-pwa',
    'fldnMTR65GR9bVbaY': JSON.stringify(workout),
    'fldWAwUv36ApbLrlV': new Date().toISOString()
  }

  if (workout.rpe) fields['fldn0GqTpxQabmhRx'] = workout.rpe

  if (amrapData.squat) {
    fields['fldx29ECcqaW46N2c'] = amrapData.squat.weight
    fields['fldUIu6V2lWduCiFD'] = amrapData.squat.reps
    fields['fldKTTu4PUFc58UIC'] = amrapData.squat.e1RM
  }
  if (amrapData.bench) {
    fields['fldV9XG6Gs8KQRJB1'] = amrapData.bench.weight
    fields['fldFI5QGC0Acho8Tn'] = amrapData.bench.reps
    fields['fldHqQ9RHXEE6agAs'] = amrapData.bench.e1RM
  }
  if (amrapData.deadlift) {
    fields['fldVLx6VxnKf8uog3'] = amrapData.deadlift.weight
    fields['fldpFH3az6qImdwRB'] = amrapData.deadlift.reps
    fields['fldmyHau0FJT7e42m'] = amrapData.deadlift.e1RM
  }
  if (amrapData.press) {
    fields['fldKGooRSafsBfWfd'] = amrapData.press.weight
    fields['fldio75swSt9uC6jw'] = amrapData.press.reps
    fields['fldzpaDBWfRTN47Hd'] = amrapData.press.e1RM
  }

  return { fields }
}

export function otherSessionToAirtableRecord(session: OtherSession) {
  const fields: Record<string, unknown> = {
    'fldeQ0b5hKtFDeg2p': `${session.date} — ${session.type}`,
    'fld6smkv755hSAYFU': session.date,
    'fldYK3kbjPgJCa08J': session.type,
    'fldBZYpDlJg4sUj7A': session.notes || '',
    'fldt8zdTpZD4LkYcX': new Date().toISOString()
  }
  if (session.duration) fields['fldGWIQIcsAQgP1eb'] = session.duration
  if (session.intensity) fields['fldW4d4BVELqf5yfh'] = session.intensity
  return { fields }
}

export async function syncWorkoutToAirtable(workout: Workout, cfg: AirtableConfig): Promise<boolean> {
  if (!isAirtableConfigured(cfg)) return false
  try {
    const record = workoutToAirtableRecord(workout)
    await airtableRequest('POST', `/${cfg.tables.workouts}`, cfg, { records: [record] })
    return true
  } catch (e) {
    console.error('Airtable sync failed:', e)
    return false
  }
}

export async function syncOtherSessionToAirtable(session: OtherSession, cfg: AirtableConfig): Promise<boolean> {
  if (!isAirtableConfigured(cfg)) return false
  try {
    const record = otherSessionToAirtableRecord(session)
    await airtableRequest('POST', `/${cfg.tables.otherSessions}`, cfg, { records: [record] })
    return true
  } catch (e) {
    console.error('Airtable sync failed:', e)
    return false
  }
}

export async function syncTMChangeToAirtable(lift: string, oldTM: number, newTM: number, reason: string, currentCycle: number, cfg: AirtableConfig): Promise<boolean> {
  if (!isAirtableConfigured(cfg)) return false
  try {
    const fields = {
      'fldKNH7pyC8FUjrxz': `${LIFT_LABEL[lift as keyof typeof LIFT_LABEL]}: ${oldTM} → ${newTM} (${reason})`,
      'fldjz5Y0FKszqaRrv': todayISO(),
      'fldBksZRVZOC5gnwc': LIFT_LABEL[lift as keyof typeof LIFT_LABEL],
      'fldJF1HKagGWxIB1v': oldTM,
      'fldhhTBzTAdFDDb7L': newTM,
      'fldn3RX5MuPehVxMu': reason,
      'fldn6oOEPclTHVcNS': currentCycle
    }
    await airtableRequest('POST', `/${cfg.tables.tmHistory}`, cfg, { records: [{ fields }] })
    return true
  } catch (e) {
    console.error('TM History sync failed:', e)
    return false
  }
}

export async function syncAllToAirtable(workouts: Workout[], otherSessions: OtherSession[], cfg: AirtableConfig) {
  if (!isAirtableConfigured(cfg)) return { synced: 0, failed: 0 }
  let synced = 0; let failed = 0

  for (let i = 0; i < workouts.length; i += 10) {
    try {
      const records = workouts.slice(i, i + 10).map(workoutToAirtableRecord)
      await airtableRequest('POST', `/${cfg.tables.workouts}`, cfg, { records })
      synced += records.length
    } catch (e) { failed += Math.min(10, workouts.length - i) }
  }
  for (let i = 0; i < otherSessions.length; i += 10) {
    try {
      const records = otherSessions.slice(i, i + 10).map(otherSessionToAirtableRecord)
      await airtableRequest('POST', `/${cfg.tables.otherSessions}`, cfg, { records })
      synced += records.length
    } catch (e) { failed += Math.min(10, otherSessions.length - i) }
  }
  return { synced, failed }
}

export async function pullFromAirtable(cfg: AirtableConfig): Promise<{ workouts: Workout[]; otherSessions: OtherSession[] }> {
  let allRecords: any[] = []
  let offset: string | undefined

  do {
    const path = `/${cfg.tables.workouts}?pageSize=100${offset ? `&offset=${offset}` : ''}`
    const res = await airtableRequest('GET', path, cfg)
    allRecords = allRecords.concat(res.records)
    offset = res.offset
  } while (offset)

  const workouts: Workout[] = []
  for (const rec of allRecords) {
    const f = rec.fields
    const jsonStr = f['Full Data JSON'] || f['fldnMTR65GR9bVbaY']
    if (jsonStr) {
      try { workouts.push(JSON.parse(jsonStr)); continue } catch (e) { /* fall through */ }
    }
    // Reconstruct minimal lift array from per-lift AMRAP fields stored by the old iron-ledger app
    // Field IDs: Squat AMRAP Weight/Reps, Bench AMRAP Weight/Reps, Deadlift AMRAP Weight/Reps, OHP AMRAP Weight/Reps
    const amrapFields: Record<string, { weightId: string; repsId: string; nameKey: string }> = {
      squat:    { weightId: 'fldx29ECcqaW46N2c', repsId: 'fldUIu6V2lWduCiFD', nameKey: 'Squat AMRAP Weight' },
      bench:    { weightId: 'fldV9XG6Gs8KQRJB1', repsId: 'fldFI5QGC0Acho8Tn', nameKey: 'Bench AMRAP Weight' },
      deadlift: { weightId: 'fldVLx6VxnKf8uog3', repsId: 'fldpFH3az6qImdwRB', nameKey: 'Deadlift AMRAP Weight' },
      press:    { weightId: 'fldKGooRSafsBfWfd', repsId: 'fldio75swSt9uC6jw', nameKey: 'OHP AMRAP Weight' },
    }
    const week = f.Week || f['fldkirsZ8629JhZkc']
    const reconstructedLifts: any[] = []
    for (const [lift, flds] of Object.entries(amrapFields)) {
      const weight = f[flds.nameKey] || f[flds.weightId]
      const reps = f[flds.nameKey.replace('Weight', 'Reps')] || f[flds.repsId]
      if (!weight || !reps) continue
      reconstructedLifts.push({
        lift,
        sets: [{
          setNum: 3, pct: week === 3 ? 0.95 : week === 2 ? 0.90 : 0.85,
          prescribedReps: week === 3 ? 1 : week === 2 ? 3 : 5,
          amrap: true,
          prescribedWeight: weight,
          weight,
          plateBreakdown: [],
          reps,
          done: true
        }],
        supplemental: [],
        accessories: []
      })
    }
    workouts.push({
      date: f.Date || f['fldpAkXuUJ1cgOB70'],
      cycle: f.Cycle || f['fld5iXQGJXZi4H8xa'],
      week,
      day: f.Day || f['fldhWEtjlcgjmoEdC'],
      source: f.Source || f['fldf0bVKvZJ4lI3aX'] || 'imported',
      notes: f.Notes || f['fld8t37sIYAgLqCyq'] || '',
      rpe: f.RPE || f['fldn0GqTpxQabmhRx'],
      lifts: reconstructedLifts
    })
  }
  workouts.sort((a, b) => a.date.localeCompare(b.date))

  let otherRecords: any[] = []
  offset = undefined
  do {
    const path = `/${cfg.tables.otherSessions}?pageSize=100${offset ? `&offset=${offset}` : ''}`
    const res = await airtableRequest('GET', path, cfg)
    otherRecords = otherRecords.concat(res.records)
    offset = res.offset
  } while (offset)

  const otherSessions: OtherSession[] = otherRecords.map(rec => {
    const f = rec.fields
    return {
      date: f.Date || f['fld6smkv755hSAYFU'],
      type: f.Type || f['fldYK3kbjPgJCa08J'],
      duration: f['Duration (min)'] || f['fldGWIQIcsAQgP1eb'],
      intensity: f.Intensity || f['fldW4d4BVELqf5yfh'],
      notes: f.Notes || f['fldBZYpDlJg4sUj7A'] || ''
    }
  })
  otherSessions.sort((a, b) => a.date.localeCompare(b.date))

  return { workouts, otherSessions }
}

export async function testAirtableConnection(cfg: AirtableConfig) {
  if (!isAirtableConfigured(cfg)) return { ok: false, message: 'Enter Base ID and PAT first' }
  try {
    const res = await airtableRequest('GET', `/${cfg.tables.workouts}?maxRecords=1`, cfg)
    return { ok: true, message: `Connected · ${res.records.length} existing record${res.records.length !== 1 ? 's' : ''} visible` }
  } catch (e: any) {
    return { ok: false, message: e.message }
  }
}
