// ScheduleView — port of renderSchedule() from wendler-tracker.html lines 1506-1563
import { useState } from 'react'
import { useStore } from '../store/useStore'
import { LIFTS, LIFT_LABEL, WEEK_SCHEMES, getNextDay, getNextWeekAndCycle, progressTrainingMaxes, type DayId } from '../lib/wendler'

const DAY_LABELS: Record<DayId, string> = {
  A: 'A · Squat + Bench',
  B: 'B · Deadlift + OHP',
  C: 'C · Squat + Bench'
}

export function ScheduleView() {
  const store = useStore()
  const { currentCycle, currentWeek, currentDay, trainingMaxes, units } = store

  const [jumpCycle, setJumpCycle] = useState(currentCycle)
  const [jumpWeek, setJumpWeek] = useState(currentWeek)
  const [jumpDay, setJumpDay] = useState<DayId>(currentDay)
  const [status, setStatus] = useState<string | null>(null)

  function flash(msg: string) {
    setStatus(msg)
    setTimeout(() => setStatus(null), 2500)
  }

  function handleJump() {
    if (jumpWeek < 1 || jumpWeek > 4) {
      flash('Week must be 1–4')
      return
    }
    if (!window.confirm(`Set position to C${jumpCycle} W${jumpWeek} Day ${jumpDay}?`)) return
    store.setPosition(jumpCycle, jumpWeek, jumpDay)
    flash(`Position set: C${jumpCycle} W${jumpWeek} Day ${jumpDay}`)
  }

  function handleSkipDay() {
    const nextDay = getNextDay(currentDay)
    const { week, cycle } = getNextWeekAndCycle(currentWeek, currentCycle, currentDay)
    const wasWeek4End = currentWeek === 4 && currentDay === 'C'
    const tmNote = wasWeek4End ? ' TMs will be bumped.' : ''
    if (!window.confirm(`C${currentCycle} W${currentWeek} Day ${currentDay} → C${cycle} W${week} Day ${nextDay}.${tmNote} Continue?`)) return
    if (wasWeek4End) {
      const newTMs = progressTrainingMaxes(trainingMaxes, store.tmIncrement)
      store.updateSettings({ trainingMaxes: newTMs, currentDay: nextDay, currentWeek: week, currentCycle: cycle })
    } else {
      store.setPosition(cycle, week, nextDay)
    }
    flash(`Skipped to C${cycle} W${week} Day ${nextDay}`)
  }

  function handleForceCycle() {
    if (!window.confirm(`C${currentCycle} W${currentWeek} Day ${currentDay} → C${currentCycle + 1} W1 Day A. All TMs will be bumped. Continue?`)) return
    const newTMs = progressTrainingMaxes(trainingMaxes, store.tmIncrement)
    store.updateSettings({
      trainingMaxes: newTMs,
      currentCycle: currentCycle + 1,
      currentWeek: 1,
      currentDay: 'A'
    })
    flash(`Advanced to Cycle ${currentCycle + 1}`)
  }

  return (
    <div style={{ paddingBottom: '4rem' }}>

      {/* Overview */}
      <div className="card">
        <div className="card-header">
          <div className="card-title">Current Cycle</div>
          <div className="card-sub">5/3/1 for Beginners</div>
        </div>
        <p style={{ color: 'var(--ink-dim)', fontSize: '0.9rem', lineHeight: 1.5 }}>
          3 days/week. Each lift trained 1.5×/week through A→B→C rotation.
        </p>
      </div>

      {/* Training Maxes */}
      <div className="section-header">Current Training Maxes</div>
      <div className="tm-grid">
        {LIFTS.map(lift => (
          <div className="tm-item" key={lift}>
            <div className="lift-name">{LIFT_LABEL[lift]}</div>
            <div className="tm-value">
              {trainingMaxes[lift]}
              <span className="unit">{units}</span>
            </div>
          </div>
        ))}
      </div>

      {/* 4-Week Wave */}
      <div className="section-header">Cycle {currentCycle} · 4-Week Wave</div>
      {([1, 2, 3, 4] as const).map(week => {
        const scheme = WEEK_SCHEMES[week]
        const isCurrent = week === currentWeek
        return (
          <div
            className="card"
            key={week}
            style={isCurrent ? { borderColor: 'var(--accent)' } : undefined}
          >
            <div className="card-header">
              <div className="card-title">{scheme.name}</div>
              <div className="card-sub">{isCurrent ? '◆ Current' : `Week ${week}`}</div>
            </div>
            <div style={{ fontFamily: 'var(--mono)', fontSize: '0.85rem', color: 'var(--ink-dim)', lineHeight: 1.6 }}>
              {scheme.sets.map((s, i) => (
                <span key={i}>
                  {i > 0 && <span style={{ color: 'var(--ink-faint)' }}> · </span>}
                  {Math.round(s.pct * 100)}% × {s.reps}{s.amrap ? '+' : ''}
                </span>
              ))}
            </div>
          </div>
        )
      })}

      {/* Jump to Session */}
      <div className="card">
        <div className="card-header">
          <div className="card-title">Jump to Session</div>
          <div className="card-sub">Manual position</div>
        </div>
        <p style={{ color: 'var(--ink-dim)', fontSize: '0.85rem', marginBottom: '0.75rem', lineHeight: 1.5 }}>
          Set your current position directly. Useful if you went off-schedule.
        </p>

        <div className="form-grid-2">
          <div className="form-row">
            <label>Cycle</label>
            <input
              type="number"
              min={1}
              value={jumpCycle}
              onChange={e => setJumpCycle(parseInt(e.target.value) || 1)}
            />
          </div>
          <div className="form-row">
            <label>Week (1–4)</label>
            <input
              type="number"
              min={1}
              max={4}
              value={jumpWeek}
              onChange={e => setJumpWeek(parseInt(e.target.value) || 1)}
            />
          </div>
        </div>

        <div className="form-row">
          <label>Day</label>
          <div className="tag-row">
            {(['A', 'B', 'C'] as DayId[]).map(d => (
              <div
                key={d}
                className={`tag${jumpDay === d ? ' selected' : ''}`}
                onClick={() => setJumpDay(d)}
                style={{ cursor: 'pointer' }}
              >
                {DAY_LABELS[d]}
              </div>
            ))}
          </div>
        </div>

        <div className="btn-row">
          <button className="primary" onClick={handleJump}>Set Position</button>
        </div>
      </div>

      {/* Skip / Force controls */}
      <div className="btn-row">
        <button className="secondary" onClick={handleSkipDay}>Skip to Next Day</button>
        <button className="secondary" onClick={handleForceCycle}>Force Next Cycle</button>
      </div>

      {/* Status flash */}
      {status && (
        <div style={{ textAlign: 'center', padding: '0.5rem', fontSize: '0.85rem', color: 'var(--ink-accent)' }}>
          ✓ {status}
        </div>
      )}

    </div>
  )
}
