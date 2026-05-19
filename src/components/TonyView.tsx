// TonyView — Coach tab. Port of renderCoach() from wendler-tracker.html lines 1251-1398
import { useMemo } from 'react'
import { useStore } from '../store/useStore'
import { LIFTS, LIFT_LABEL } from '../lib/wendler'
import { getAmrapHistory, generateInsights, WENDLER_PRINCIPLES } from '../lib/coaching'

export function TonyView() {
  const { workouts, otherSessions, trainingMaxes, updateTM } = useStore()

  // Pick a random principle once per mount
  const principle = useMemo(
    () => WENDLER_PRINCIPLES[Math.floor(Math.random() * WENDLER_PRINCIPLES.length)],
    []
  )

  const insights = useMemo(
    () => generateInsights(workouts, otherSessions, trainingMaxes),
    [workouts, otherSessions, trainingMaxes]
  )

  // e1RM progression per lift (non-deload AMRAPs only — week !== 4)
  const allE1RMs = useMemo(() => {
    const result: Record<string, { first: number; latest: number; best: number }> = {}
    for (const lift of LIFTS) {
      const history = getAmrapHistory(lift, workouts).filter(h => h.week !== 4)
      if (history.length === 0) continue
      result[lift] = {
        first: history[0].e1RM ?? 0,
        latest: history[history.length - 1].e1RM ?? 0,
        best: Math.max(...history.map(h => h.e1RM ?? 0))
      }
    }
    return result
  }, [workouts])

  // 7-day load
  const weekAgoISO = useMemo(() => {
    const d = new Date()
    d.setDate(d.getDate() - 7)
    return d.toISOString().split('T')[0]
  }, [])
  const recentLifting = workouts.filter(w => w.date >= weekAgoISO)
  const recentOther = otherSessions.filter(s => s.date >= weekAgoISO)
  const recentTKD = recentOther.filter(s => s.type === 'TKD')

  return (
    <div style={{ paddingBottom: '4rem' }}>

      {/* Hero */}
      <div className="today-hero">
        <div className="day-label">Coach Tony</div>
        <h2 style={{ fontSize: '1.4rem' }}>Your Training, Analyzed</h2>
        <div className="scheme">"Do your best, forget the rest." Here's the read on your numbers.</div>
      </div>

      {/* Wendler principle */}
      <div className="principle-card">
        {principle.text}
        <span className="attribution"> — {principle.attribution}</span>
      </div>

      {/* Lift Trends */}
      <div className="section-header">Lift Trends · Last 3 Cycles</div>
      <div className="card">
        {LIFTS.map(lift => {
          const history = getAmrapHistory(lift, workouts).filter(h => h.week !== 4)
          const week3s = history.filter(h => h.week === 3).slice(-3)

          let trendDisplay: React.ReactNode = <span style={{ color: 'var(--ink-faint)' }}>no data</span>
          let arrow = ''
          let arrowClass = 'flat'

          if (week3s.length > 0) {
            trendDisplay = (
              <>
                {week3s.map((h, i) => (
                  <span key={i}>
                    {i > 0 && <span style={{ color: 'var(--ink-faint)' }}> → </span>}
                    <span style={{ color: 'var(--gold)' }}>{h.weight}×{h.reps}</span>
                  </span>
                ))}
              </>
            )
            if (week3s.length >= 2) {
              const first = week3s[0]
              const last = week3s[week3s.length - 1]
              if ((last.e1RM ?? 0) > (first.e1RM ?? 0) + 5) { arrow = '↑'; arrowClass = 'up' }
              else if ((last.e1RM ?? 0) < (first.e1RM ?? 0) - 5) { arrow = '↓'; arrowClass = 'down' }
              else { arrow = '→'; arrowClass = 'flat' }
            }
          }

          return (
            <div className="trend-row" key={lift}>
              <div>
                <strong>{LIFT_LABEL[lift]}</strong>{' '}
                <span className="card-sub">TM {trainingMaxes[lift]}</span>
              </div>
              <div>{trendDisplay}</div>
              <div className={`trend-arrow ${arrowClass}`}>{arrow}</div>
            </div>
          )
        })}
      </div>

      {/* e1RM Progression */}
      {Object.keys(allE1RMs).length > 0 && (
        <>
          <div className="section-header">Estimated 1RM Progression</div>
          <div className="card">
            {LIFTS.filter(l => allE1RMs[l]).map(lift => {
              const data = allE1RMs[lift]
              const change = data.latest - data.first
              const changeStr = change > 0 ? `+${change}` : `${change}`
              const changeColor = change > 0 ? 'var(--good)' : change < 0 ? 'var(--bad)' : 'var(--ink-faint)'
              return (
                <div className="trend-row" key={lift}>
                  <div><strong>{LIFT_LABEL[lift]}</strong></div>
                  <div>
                    <span className="card-sub">
                      first {data.first} · best {data.best} · latest {data.latest}
                    </span>
                  </div>
                  <div style={{ color: changeColor, fontFamily: 'var(--mono)', fontWeight: 700 }}>
                    {changeStr}
                  </div>
                </div>
              )
            })}
          </div>
        </>
      )}

      {/* Insights */}
      <div className="section-header">Insights</div>
      {insights.map((insight, i) => (
        <InsightCard
          key={i}
          insight={insight}
          onAction={insight.action ? (lift, newTM) => {
            if (window.confirm(`Update ${LIFT_LABEL[lift]} TM to ${newTM}?`)) {
              updateTM(lift, newTM)
            }
          } : undefined}
        />
      ))}

      {/* 7-Day Training Load */}
      <div className="section-header">7-Day Training Load</div>
      <div className="card">
        <div className="stat-grid">
          <div className="stat">
            <div className="label">Lifting</div>
            <div className="value">{recentLifting.length}</div>
          </div>
          <div className="stat">
            <div className="label">TKD</div>
            <div className="value">{recentTKD.length}</div>
          </div>
          <div className="stat">
            <div className="label">Other</div>
            <div className="value">{recentOther.length - recentTKD.length}</div>
          </div>
          <div className="stat">
            <div className="label">Total Days</div>
            <div className="value">{recentLifting.length + recentOther.length}</div>
          </div>
        </div>
      </div>

    </div>
  )
}

// ---- InsightCard ----

type Insight = {
  severity: string
  title: string
  body: string
  action?: { label: string; lift: any; newTM: number }
}

function InsightCard({ insight, onAction }: {
  insight: Insight
  onAction?: (lift: any, newTM: number) => void
}) {
  const sevLabel: Record<string, string> = {
    good: 'Good', watch: 'Watch', action: 'Act', info: 'Info'
  }

  return (
    <div className={`insight-card severity-${insight.severity}`}>
      <div className="insight-header">
        <span className={`insight-icon ${insight.severity}`}>
          {sevLabel[insight.severity] ?? insight.severity}
        </span>
        <div className="insight-title">{insight.title}</div>
      </div>
      <div
        className="insight-body"
        dangerouslySetInnerHTML={{ __html: insight.body }}
      />
      {insight.action && onAction && (
        <div className="insight-action">
          <button onClick={() => onAction(insight.action!.lift, insight.action!.newTM)}>
            {insight.action.label}
          </button>
        </div>
      )}
    </div>
  )
}
