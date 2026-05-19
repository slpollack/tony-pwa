// TodayView — ported from renderToday() + completeWorkout() + Tony debrief
// HTML lines: 1448-1504, 2038-2094
import { useState, useCallback } from 'react'
import { createPortal } from 'react-dom'
import { useStore } from '../store/useStore'
import {
  generateWorkout, getDayConfig, WEEK_SCHEMES, LIFT_LABEL,
  type Workout, type LiftData, type SetData, type SupplementalSet
} from '../lib/wendler'
import { formatPlateBreakdown } from '../lib/plateMath'
import {
  generateTonyDebrief, pickRandom,
  TONY_GREETINGS, TONY_SIGNOFFS
} from '../lib/tonyDebrief'
import { getNextDay, getNextWeekAndCycle } from '../lib/wendler'

// ------- Sub-components -------

interface SetRowProps {
  set: SetData | SupplementalSet
  onRepsChange: (reps: number | null) => void
  onDone: () => void
}

function SetRow({ set, onRepsChange, onDone }: SetRowProps) {
  const prescribed = set.prescribedWeight ? Math.round(set.prescribedWeight) : null
  const showDiff = prescribed && Math.abs(prescribed - set.weight) >= 1
  const isAmrap = 'amrap' in set && set.amrap
  const pct = 'pct' in set && set.pct ? set.pct : null

  return (
    <div className={`set-row${isAmrap ? ' amrap-highlight' : ''}`}>
      <div className="set-num">S{set.setNum}</div>
      <div className="set-prescription">
        <span className="loadable">{set.weight}</span>
        {pct
          ? <span className="pct"> · {Math.round(pct * 100)}% × {set.prescribedReps}{isAmrap ? '+' : ''}</span>
          : <span className="pct"> · × {set.prescribedReps}</span>
        }
        {isAmrap && <span className="amrap-tag">AMRAP</span>}
        {showDiff && <span className="prescribed">prescribed: {prescribed}</span>}
        <span className="plate-breakdown">{formatPlateBreakdown(set.plateBreakdown)}</span>
      </div>
      <input
        className="reps-input"
        type="number"
        placeholder={`${set.prescribedReps}${isAmrap ? '+' : ''}`}
        value={set.reps ?? ''}
        onChange={e => onRepsChange(e.target.value === '' ? null : parseInt(e.target.value))}
      />
      <button
        className={`set-check${set.done ? ' done' : ''}`}
        onClick={onDone}
      />
    </div>
  )
}

// ------- Tony Debrief Modal -------

interface TonyDebriefModalProps {
  workout: Workout
  wasCycleEnd: boolean
  allWorkouts: Workout[]
  nextDay: ReturnType<typeof getNextDay>
  nextWeek: number
  nextCycle: number
  onDismiss: () => void
  onEditNotes: () => void
}

function TonyDebriefModal({
  workout, wasCycleEnd, allWorkouts, nextDay, nextWeek, nextCycle, onDismiss, onEditNotes
}: TonyDebriefModalProps) {
  const { messages, calloutHTML } = generateTonyDebrief(
    workout, wasCycleEnd, allWorkouts, nextDay, nextWeek, nextCycle
  )
  const greeting = pickRandom(TONY_GREETINGS)
  const signoff = pickRandom(TONY_SIGNOFFS)

  const portal = document.getElementById('tonyRoot')
  if (!portal) return null

  return createPortal(
    <div className="tony-modal" onClick={e => { if ((e.target as HTMLElement).classList.contains('tony-modal')) onDismiss() }}>
      <div className="tony-card">
        <div className="tony-header">
          <div className="tony-greeting">
            <div className="tony-avatar">T</div>
            <div>
              <div className="tony-name">Coach Tony</div>
              <div className="tony-tag">{greeting}</div>
            </div>
          </div>
        </div>
        <div className="tony-body">
          {/* calloutHTML contains AMRAP stat grid — safe inner HTML, no user content */}
          {calloutHTML && <div dangerouslySetInnerHTML={{ __html: calloutHTML }} />}
          {messages.map((m, i) => (
            <div key={i} className="tony-message" dangerouslySetInnerHTML={{ __html: m }} />
          ))}
          <div className="tony-signoff">{signoff}</div>
        </div>
        <div className="tony-footer">
          <button className="secondary" onClick={onEditNotes}>Edit Notes</button>
          <button className="primary" onClick={onDismiss}>Got it, Coach</button>
        </div>
      </div>
    </div>,
    portal
  )
}

// ------- TodayView -------

export function TodayView() {
  const store = useStore()
  const {
    currentCycle, currentWeek, currentDay,
    trainingMaxes, plates, barWeight,
    supplemental, supplementalConfig, defaultAccessories,
    workouts, units
  } = store

  const [workout, setWorkout] = useState<Workout>(() =>
    generateWorkout(currentWeek, currentDay, currentCycle,
      trainingMaxes, plates, barWeight,
      supplemental, supplementalConfig, defaultAccessories)
  )
  const [showDebrief, setShowDebrief] = useState(false)
  const [completedWorkout, setCompletedWorkout] = useState<Workout | null>(null)
  const [wasCycleEnd, setWasCycleEnd] = useState(false)
  const [postNextDay, setPostNextDay] = useState(currentDay)
  const [postNextWeek, setPostNextWeek] = useState(currentWeek)
  const [postNextCycle, setPostNextCycle] = useState(currentCycle)

  const dayConfig = getDayConfig(currentDay)
  const scheme = WEEK_SCHEMES[currentWeek]

  const resetWorkout = useCallback(() => {
    setWorkout(
      generateWorkout(currentWeek, currentDay, currentCycle,
        trainingMaxes, plates, barWeight,
        supplemental, supplementalConfig, defaultAccessories)
    )
  }, [currentWeek, currentDay, currentCycle, trainingMaxes, plates, barWeight, supplemental, supplementalConfig, defaultAccessories])

  function updateMainSet(liftIdx: number, setIdx: number, patch: Partial<SetData>) {
    setWorkout(w => {
      const lifts = w.lifts.map((l, li) => li !== liftIdx ? l : {
        ...l,
        sets: l.sets.map((s, si) => si !== setIdx ? s : { ...s, ...patch })
      })
      return { ...w, lifts }
    })
  }

  function updateSupSet(liftIdx: number, setIdx: number, patch: Partial<SupplementalSet>) {
    setWorkout(w => {
      const lifts = w.lifts.map((l, li) => li !== liftIdx ? l : {
        ...l,
        supplemental: l.supplemental.map((s, si) => si !== setIdx ? s : { ...s, ...patch })
      })
      return { ...w, lifts }
    })
  }

  async function completeWorkout() {
    const wasEnd = currentWeek === 4 && currentDay === 'C'
    const nextD = getNextDay(currentDay)
    const { week: nextW, cycle: nextC } = getNextWeekAndCycle(currentWeek, currentCycle, currentDay)

    setWasCycleEnd(wasEnd)
    setPostNextDay(nextD)
    setPostNextWeek(nextW)
    setPostNextCycle(nextC)
    setCompletedWorkout({ ...workout })
    await store.completeWorkout(workout)
    setShowDebrief(true)
  }

  function handleEditNotes() {
    const newNotes = window.prompt('Edit your notes for this session:', completedWorkout?.notes || '')
    if (newNotes !== null && completedWorkout) {
      const updated = { ...completedWorkout, notes: newNotes }
      setCompletedWorkout(updated)
      // Update in store
      const all = useStore.getState().workouts
      const idx = all.length - 1
      if (idx >= 0) {
        const newWorkouts = [...all]
        newWorkouts[idx] = { ...newWorkouts[idx], notes: newNotes }
        store.setWorkouts(newWorkouts)
      }
    }
  }

  return (
    <>
      <div className="today-hero">
        <div className="day-label">Cycle {currentCycle} · Week {currentWeek} · {dayConfig.name}</div>
        <h2>{dayConfig.lifts.map(l => LIFT_LABEL[l]).join(' + ')}</h2>
        <div className="scheme">{scheme.name}</div>
      </div>

      {workout.lifts.map((liftData: LiftData, liftIdx: number) => (
        <div key={liftData.lift} className="card">
          <div className="card-header">
            <div className="card-title">{LIFT_LABEL[liftData.lift]}</div>
            <div className="card-sub">TM {trainingMaxes[liftData.lift]}{units}</div>
          </div>

          <div className="section-header" style={{ marginTop: 0, borderBottom: 'none' }}>Main Sets</div>
          {liftData.sets.map((s: SetData, setIdx: number) => (
            <SetRow
              key={s.setNum}
              set={s}
              onRepsChange={reps => updateMainSet(liftIdx, setIdx, { reps })}
              onDone={() => updateMainSet(liftIdx, setIdx, { done: !s.done })}
            />
          ))}

          {liftData.supplemental.length > 0 && (
            <>
              <div className="section-header">{liftData.supplemental[0].type} Supplemental</div>
              {liftData.supplemental.map((s: SupplementalSet, setIdx: number) => (
                <SetRow
                  key={s.setNum}
                  set={s}
                  onRepsChange={reps => updateSupSet(liftIdx, setIdx, { reps })}
                  onDone={() => updateSupSet(liftIdx, setIdx, { done: !s.done })}
                />
              ))}
            </>
          )}
        </div>
      ))}

      <div className="card">
        <div className="card-header">
          <div className="card-title">Accessories</div>
          <div className="card-sub">Optional</div>
        </div>
        {(workout.lifts[0]?.accessories || []).map((a, i) => (
          <div key={i} className="accessory-row">
            <input type="text" className="name-input" readOnly value={a.name} />
            <input type="number" className="num-input" readOnly value={a.prescribedSets} />
            <input type="number" className="num-input" readOnly value={a.prescribedReps} />
            <span style={{ color: 'var(--ink-faint)', fontSize: '0.75rem', padding: '0.4rem' }}>×</span>
          </div>
        ))}
      </div>

      <div className="card">
        <div className="card-header"><div className="card-title">Notes</div></div>
        <div className="form-row">
          <label>How did it feel?</label>
          <textarea
            rows={2}
            placeholder="DOMS, recovery, bar speed, mood…"
            value={workout.notes}
            onChange={e => setWorkout(w => ({ ...w, notes: e.target.value }))}
          />
        </div>
        <div className="form-row">
          <label>Session RPE (1-10, optional)</label>
          <input
            type="number" min={1} max={10}
            placeholder="e.g. 7"
            value={workout.rpe ?? ''}
            onChange={e => setWorkout(w => ({ ...w, rpe: e.target.value === '' ? null : parseInt(e.target.value) }))}
          />
        </div>
      </div>

      <div className="btn-row">
        <button className="primary" onClick={completeWorkout}>Complete Workout →</button>
        <button className="secondary" onClick={resetWorkout}>Reset</button>
      </div>

      {showDebrief && completedWorkout && (
        <TonyDebriefModal
          workout={completedWorkout}
          wasCycleEnd={wasCycleEnd}
          allWorkouts={workouts}
          nextDay={postNextDay}
          nextWeek={postNextWeek}
          nextCycle={postNextCycle}
          onDismiss={() => setShowDebrief(false)}
          onEditNotes={handleEditNotes}
        />
      )}
    </>
  )
}
