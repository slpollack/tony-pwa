// Ported from wendler-tracker.html lines 398-1018
import { getLoadableWeight } from './plateMath'
import type { PlateCount } from './plateMath'

export const LIFTS = ['squat', 'bench', 'deadlift', 'press'] as const
export type Lift = typeof LIFTS[number]

export const LIFT_LABEL: Record<Lift, string> = {
  squat: 'Squat', bench: 'Bench', deadlift: 'Deadlift', press: 'OHP'
}

export const WEEK_SCHEMES: Record<number, { name: string; sets: { pct: number; reps: number; amrap?: boolean }[] }> = {
  1: { name: '5s Week',    sets: [{ pct: 0.65, reps: 5 }, { pct: 0.75, reps: 5 }, { pct: 0.85, reps: 5, amrap: true }]},
  2: { name: '3s Week',    sets: [{ pct: 0.70, reps: 3 }, { pct: 0.80, reps: 3 }, { pct: 0.90, reps: 3, amrap: true }]},
  3: { name: '5/3/1 Week', sets: [{ pct: 0.75, reps: 5 }, { pct: 0.85, reps: 3 }, { pct: 0.95, reps: 1, amrap: true }]},
  4: { name: 'Deload',     sets: [{ pct: 0.40, reps: 5 }, { pct: 0.50, reps: 5 }, { pct: 0.60, reps: 5 }]}
}

export const BEGINNERS_DAYS = [
  { id: 'A', name: 'Day A', lifts: ['squat', 'bench'] as Lift[] },
  { id: 'B', name: 'Day B', lifts: ['deadlift', 'press'] as Lift[] },
  { id: 'C', name: 'Day C', lifts: ['squat', 'bench'] as Lift[] },
]
export type DayId = 'A' | 'B' | 'C'

export interface SetData {
  setNum: number
  pct: number
  prescribedReps: number
  amrap: boolean
  prescribedWeight: number
  weight: number
  plateBreakdown: PlateCount[]
  reps: number | null
  done: boolean
}

export interface SupplementalSet {
  type: string
  setNum: number
  prescribedWeight: number
  weight: number
  plateBreakdown: PlateCount[]
  prescribedReps: number
  reps: number | null
  done: boolean
  pct?: number
}

export interface AccessoryItem {
  name: string
  prescribedSets: number
  prescribedReps: number
  completedSets: number[]
}

export interface LiftData {
  lift: Lift
  sets: SetData[]
  supplemental: SupplementalSet[]
  accessories: AccessoryItem[]
}

export interface Workout {
  date: string
  week: number
  cycle: number
  day: DayId
  lifts: LiftData[]
  notes: string
  rpe: number | null
  source?: string
}

export interface TrainingMaxes {
  squat: number
  bench: number
  deadlift: number
  press: number
}

export interface SupplementalConfig {
  FSL: { sets: number; reps: number }
  BBB: { sets: number; reps: number; pctOfTM: number }
}

export function calculateE1RM(weight: number, reps: number): number | null {
  if (!weight || !reps) return null
  return Math.round(weight * (1 + reps / 30))
}

export function todayISO(): string {
  return new Date().toISOString().split('T')[0]
}

export function formatDate(iso: string): string {
  const d = new Date(iso + 'T12:00:00')
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
}

export function getDayConfig(dayId: DayId) {
  return BEGINNERS_DAYS.find(d => d.id === dayId)!
}

export function getNextDay(currentDayId: DayId): DayId {
  const idx = BEGINNERS_DAYS.findIndex(d => d.id === currentDayId)
  return BEGINNERS_DAYS[(idx + 1) % BEGINNERS_DAYS.length].id as DayId
}

export function getNextWeekAndCycle(currentWeek: number, currentCycle: number, currentDayId: DayId) {
  if (currentDayId !== 'C') return { week: currentWeek, cycle: currentCycle }
  const nextWeek = currentWeek === 4 ? 1 : currentWeek + 1
  const nextCycle = currentWeek === 4 ? currentCycle + 1 : currentCycle
  return { week: nextWeek, cycle: nextCycle }
}

export function isUpperLift(lift: Lift): boolean {
  return lift === 'bench' || lift === 'press'
}

export function progressTrainingMaxes(
  tms: TrainingMaxes,
  increment: { upper: number; lower: number }
): TrainingMaxes {
  const newTMs = { ...tms }
  for (const lift of LIFTS) {
    const inc = isUpperLift(lift) ? increment.upper : increment.lower
    newTMs[lift] += inc
  }
  return newTMs
}

export function generateWorkout(
  week: number,
  day: DayId,
  cycle: number,
  trainingMaxes: TrainingMaxes,
  plates: number[],
  barWeight: number,
  supplemental: string,
  supplementalConfig: SupplementalConfig,
  defaultAccessories: { name: string; sets: number; reps: number }[]
): Workout {
  const dayConfig = getDayConfig(day)
  const scheme = WEEK_SCHEMES[week]
  const workout: Workout = { date: todayISO(), week, cycle, day, lifts: [], notes: '', rpe: null }

  for (const lift of dayConfig.lifts) {
    const tm = trainingMaxes[lift]
    const sets: SetData[] = scheme.sets.map((s, i) => {
      const targetWeight = tm * s.pct
      const loadable = getLoadableWeight(targetWeight, plates, barWeight)
      return {
        setNum: i + 1, pct: s.pct, prescribedReps: s.reps, amrap: !!s.amrap,
        prescribedWeight: Math.round(targetWeight * 10) / 10,
        weight: loadable.weight, plateBreakdown: loadable.perSide,
        reps: null, done: false
      }
    })

    let supSets: SupplementalSet[] = []
    if (supplemental === 'FSL' && week !== 4) {
      const cfg = supplementalConfig.FSL
      const fslPct = scheme.sets[0].pct
      const targetWeight = tm * fslPct
      const loadable = getLoadableWeight(targetWeight, plates, barWeight)
      for (let i = 0; i < cfg.sets; i++) {
        supSets.push({
          type: 'FSL', setNum: i + 1,
          prescribedWeight: Math.round(targetWeight * 10) / 10,
          weight: loadable.weight, plateBreakdown: loadable.perSide,
          prescribedReps: cfg.reps, reps: null, done: false
        })
      }
    } else if (supplemental === 'BBB' && week !== 4) {
      const cfg = supplementalConfig.BBB
      const targetWeight = tm * cfg.pctOfTM
      const loadable = getLoadableWeight(targetWeight, plates, barWeight)
      for (let i = 0; i < cfg.sets; i++) {
        supSets.push({
          type: 'BBB', setNum: i + 1,
          prescribedWeight: Math.round(targetWeight * 10) / 10,
          weight: loadable.weight, plateBreakdown: loadable.perSide,
          prescribedReps: cfg.reps, reps: null, done: false
        })
      }
    }

    workout.lifts.push({
      lift,
      sets: sets,
      supplemental: supSets,
      accessories: defaultAccessories.map(a => ({
        name: a.name, prescribedSets: a.sets, prescribedReps: a.reps, completedSets: []
      }))
    })
  }
  return workout
}
