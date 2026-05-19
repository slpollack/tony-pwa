// HistoryView — port of renderHistory() from wendler-tracker.html lines 1565-1609
import { useMemo } from 'react'
import { useStore } from '../store/useStore'
import { LIFTS, LIFT_LABEL, calculateE1RM, getDayConfig, formatDate } from '../lib/wendler'

export function HistoryView() {
  const { workouts, currentCycle } = useStore()

  // AMRAP PRs per lift (best score = weight × reps, deloads excluded)
  const amrapPRs = useMemo(() => {
    const prs: Record<string, { weight: number; reps: number; score: number; date: string; e1RM: number | null }> = {}
    for (const w of workouts) {
      if (w.week === 4) continue // skip deloads
      for (const l of (w.lifts || [])) {
        const amrapSet = l.sets.find(s => s.amrap && s.reps)
        if (!amrapSet) continue
        const score = amrapSet.weight * amrapSet.reps!
        const e1RM = calculateE1RM(amrapSet.weight, amrapSet.reps!)
        if (!prs[l.lift] || score > prs[l.lift].score) {
          prs[l.lift] = { weight: amrapSet.weight, reps: amrapSet.reps!, score, date: w.date, e1RM }
        }
      }
    }
    return prs
  }, [workouts])

  const recent = useMemo(() => [...workouts].reverse().slice(0, 15), [workouts])

  if (workouts.length === 0) {
    return (
      <div className="empty">
        No workouts logged yet. Complete a session or Pull From Airtable in Settings.
      </div>
    )
  }

  return (
    <div style={{ paddingBottom: '4rem' }}>

      {/* Summary stats */}
      <div className="stat-grid" style={{ margin: '0 0 1rem 0' }}>
        <div className="stat">
          <div className="label">Workouts</div>
          <div className="value">{workouts.length}</div>
        </div>
        <div className="stat">
          <div className="label">Current Cycle</div>
          <div className="value">{currentCycle}</div>
        </div>
      </div>

      {/* AMRAP PRs */}
      <div className="section-header">AMRAP Best · Estimated 1RM</div>
      <div className="card">
        {LIFTS.map(lift => {
          const pr = amrapPRs[lift]
          if (!pr) {
            return (
              <div className="set-row" key={lift}>
                <div />
                <div>{LIFT_LABEL[lift]}</div>
                <div className="set-prescription" style={{ color: 'var(--ink-faint)' }}>—</div>
                <div />
              </div>
            )
          }
          return (
            <div className="set-row" key={lift}>
              <div />
              <div>
                {LIFT_LABEL[lift]}
                <span className="plate-breakdown">e1RM ≈ {pr.e1RM}</span>
              </div>
              <div className="set-prescription">
                <span className="amrap-result">{pr.weight} × {pr.reps}</span>
              </div>
              <div className="card-sub">{formatDate(pr.date)}</div>
            </div>
          )
        })}
      </div>

      {/* Recent Sessions */}
      <div className="section-header">Recent Sessions</div>
      {recent.map((w, i) => {
        const dayConfig = getDayConfig(w.day)
        const isDeload = w.week === 4
        const isImported = w.source && (w.source.includes('imported') || w.source === 'iron-ledger')

        const liftSummaries = (w.lifts || []).map(l => {
          const amrapSet = l.sets.find(s => s.amrap && s.reps)
          return (
            <span key={l.lift}>
              {LIFT_LABEL[l.lift]}
              {amrapSet && (
                <span className="amrap-result"> → {amrapSet.weight}×{amrapSet.reps}</span>
              )}
            </span>
          )
        })

        // Sessions with no lift detail (old imported records without JSON blob)
        const hasLifts = (w.lifts || []).length > 0

        return (
          <div className="card" key={`${w.date}-${w.day}-${i}`} style={{ padding: '0.75rem 1rem' }}>
            <div className="history-date">
              {formatDate(w.date)} · C{w.cycle} W{w.week} · {dayConfig ? dayConfig.name : `Day ${w.day}`}
              {isDeload && <span style={{ color: 'var(--ink-faint)', marginLeft: '0.4rem' }}>· Deload</span>}
              {isImported && <span style={{ color: 'var(--gold)', marginLeft: '0.4rem' }}>· imported</span>}
            </div>
            {hasLifts ? (
              <div className="history-detail" style={{ marginTop: '0.3rem' }}>
                {liftSummaries.reduce<React.ReactNode[]>((acc, el, idx) => {
                  if (idx > 0) acc.push(<span key={`sep-${idx}`} style={{ color: 'var(--ink-faint)' }}> · </span>)
                  acc.push(el)
                  return acc
                }, [])}
              </div>
            ) : (
              <div className="history-detail" style={{ marginTop: '0.3rem', color: 'var(--ink-faint)', fontStyle: 'italic' }}>
                no set detail (pre-migration record)
              </div>
            )}
            {w.notes ? (
              <div className="history-detail" style={{ color: 'var(--ink-faint)', marginTop: '0.3rem', fontStyle: 'italic' }}>
                "{w.notes}"
              </div>
            ) : null}
          </div>
        )
      })}

    </div>
  )
}
