// Zustand store — ported from wendler-tracker.html DEFAULT_STATE (lines 417-576)
// Storage key: 'tony-tracker-v1' (old HTML used 'iron-ledger-state-v2')
// First launch starts fresh — use Pull From Airtable or JSON import to restore Cycle 1 history
import { create } from 'zustand'
import { persist, createJSONStorage } from 'zustand/middleware'
import {
  getNextDay, getNextWeekAndCycle, progressTrainingMaxes, type Workout, type DayId, type TrainingMaxes
} from '../lib/wendler'
import { syncWorkoutToAirtable, syncOtherSessionToAirtable, type AirtableConfig, type OtherSession } from '../lib/airtable'

export interface StoreState {
  template: string
  units: string
  barWeight: number
  plates: number[]
  tmIncrement: { upper: number; lower: number }
  trainingMaxes: TrainingMaxes
  currentCycle: number
  currentWeek: number
  currentDay: DayId
  supplemental: string
  supplementalConfig: {
    FSL: { sets: number; reps: number }
    BBB: { sets: number; reps: number; pctOfTM: number }
  }
  defaultAccessories: { name: string; sets: number; reps: number }[]
  workouts: Workout[]
  otherSessions: OtherSession[]
  initialized: boolean
  airtable: AirtableConfig

  // Actions
  completeWorkout: (workout: Workout) => Promise<void>
  updateTM: (lift: keyof TrainingMaxes, newTM: number) => void
  logOtherSession: (session: OtherSession) => Promise<void>
  setPosition: (cycle: number, week: number, day: DayId) => void
  updateSettings: (patch: Partial<StoreState>) => void
  setWorkouts: (workouts: Workout[]) => void
  setOtherSessions: (sessions: OtherSession[]) => void
  resetAll: () => void
}

// NOTE: DEFAULT_STATE has current state from Cycle 1 (all imported workouts)
// Current position is Cycle 2, Week 1, Day A — set by user profile memory
const DEFAULT_STATE: Omit<StoreState, 'completeWorkout' | 'updateTM' | 'logOtherSession' | 'setPosition' | 'updateSettings' | 'setWorkouts' | 'setOtherSessions' | 'resetAll'> = {
  template: 'beginners',
  units: 'lbs',
  barWeight: 45,
  plates: [45, 25, 10, 5, 2.5],
  tmIncrement: { upper: 5, lower: 10 },
  trainingMaxes: { squat: 215, bench: 165, deadlift: 275, press: 105 },
  currentCycle: 2,
  currentWeek: 1,
  currentDay: 'A',
  supplemental: 'FSL',
  supplementalConfig: {
    FSL: { sets: 3, reps: 5 },
    BBB: { sets: 5, reps: 10, pctOfTM: 0.50 }
  },
  defaultAccessories: [
    { name: 'Reverse Hyper', sets: 3, reps: 12 },
    { name: 'Lat Pulldown', sets: 3, reps: 10 },
    { name: 'Back Extension', sets: 3, reps: 12 },
    { name: 'Nordic Curl', sets: 2, reps: 6 }
  ],
  workouts: [],
  otherSessions: [],
  initialized: true,
  airtable: {
    baseId: 'appPhgoMA37G7JlJq',
    pat: '',
    autoSync: true,
    lastSync: null,
    tables: {
      workouts: 'tblQHRYn2pE4MUVfU',
      otherSessions: 'tblhh7yva1OjxdKS5',
      tmHistory: 'tblaAmF5zricsRddG',
      accessories: 'tblO3HPKJM6eW7MVC',
      settings: 'tblnm6TinGYfDjMw4'
    }
  }
}

export const useStore = create<StoreState>()(
  persist(
    (set, get) => ({
      ...DEFAULT_STATE,

      completeWorkout: async (workout: Workout) => {
        const s = get()
        const wasCycleEnd = s.currentWeek === 4 && s.currentDay === 'C'
        const nextDay = getNextDay(s.currentDay)
        const { week, cycle } = getNextWeekAndCycle(s.currentWeek, s.currentCycle, s.currentDay)
        const newTMs = wasCycleEnd ? progressTrainingMaxes(s.trainingMaxes, s.tmIncrement) : s.trainingMaxes
        set({
          workouts: [...s.workouts, workout],
          currentDay: nextDay,
          currentWeek: week,
          currentCycle: cycle,
          trainingMaxes: newTMs
        })
        if (s.airtable?.pat && s.airtable?.autoSync !== false) {
          syncWorkoutToAirtable(workout, s.airtable).catch(console.error)
        }
      },

      updateTM: (lift: keyof TrainingMaxes, newTM: number) => set(s => ({
        trainingMaxes: { ...s.trainingMaxes, [lift]: newTM }
      })),

      logOtherSession: async (session: OtherSession) => {
        const s = get()
        set(prev => ({ otherSessions: [...prev.otherSessions, session] }))
        if (s.airtable?.pat) syncOtherSessionToAirtable(session, s.airtable).catch(console.error)
      },

      setPosition: (cycle: number, week: number, day: DayId) =>
        set({ currentCycle: cycle, currentWeek: week, currentDay: day }),

      updateSettings: (patch: Partial<StoreState>) => set(patch),

      setWorkouts: (workouts: Workout[]) => set({ workouts }),

      setOtherSessions: (sessions: OtherSession[]) => set({ otherSessions: sessions }),

      resetAll: () => set({ ...DEFAULT_STATE })
    }),
    {
      name: 'tony-tracker-v1',
      storage: createJSONStorage(() => localStorage)
    }
  )
)
