// OtherView — port of renderOther() from wendler-tracker.html lines 1611-1634
import { useState, useMemo } from 'react'
import { useStore } from '../store/useStore'
import { todayISO, formatDate } from '../lib/wendler'

const SESSION_TYPES = ['TKD', 'Conditioning', 'Mobility', 'Cardio', 'Other'] as const

export function OtherView() {
  const { otherSessions, logOtherSession } = useStore()

  const [type, setType] = useState<string>('TKD')
  const [duration, setDuration] = useState<string>('')
  const [intensity, setIntensity] = useState<string>('')
  const [date, setDate] = useState(todayISO())
  const [notes, setNotes] = useState('')
  const [saved, setSaved] = useState(false)

  const recent = useMemo(() => [...otherSessions].reverse().slice(0, 20), [otherSessions])

  async function handleLog() {
    await logOtherSession({
      date,
      type,
      duration: duration ? parseInt(duration) : undefined,
      intensity: intensity || undefined,
      notes
    })
    // Reset form
    setDuration('')
    setIntensity('')
    setNotes('')
    setDate(todayISO())
    setSaved(true)
    setTimeout(() => setSaved(false), 2500)
  }

  return (
    <div style={{ paddingBottom: '4rem' }}>

      {/* Log form */}
      <div className="card">
        <div className="card-header">
          <div className="card-title">Log Non-Lifting Session</div>
          <div className="card-sub">TKD, conditioning, mobility</div>
        </div>

        <div className="form-row">
          <label>Type</label>
          <select
            value={type}
            onChange={e => setType(e.target.value)}
            style={{ background: 'var(--surface-2)', color: 'var(--ink)', border: '1px solid var(--border)', borderRadius: '0.5rem', padding: '0.6rem 0.75rem', fontSize: '1rem', width: '100%' }}
          >
            {SESSION_TYPES.map(t => (
              <option key={t} value={t}>{t === 'TKD' ? 'Taekwondo' : t}</option>
            ))}
          </select>
        </div>

        <div className="form-grid-2">
          <div className="form-row">
            <label>Duration (min)</label>
            <input
              type="number"
              placeholder="60"
              value={duration}
              min={1}
              onChange={e => setDuration(e.target.value)}
            />
          </div>
          <div className="form-row">
            <label>Intensity (1–10)</label>
            <input
              type="number"
              placeholder="7"
              value={intensity}
              min={1}
              max={10}
              onChange={e => setIntensity(e.target.value)}
            />
          </div>
        </div>

        <div className="form-row">
          <label>Date</label>
          <input
            type="date"
            value={date}
            onChange={e => setDate(e.target.value)}
          />
        </div>

        <div className="form-row">
          <label>Notes</label>
          <textarea
            rows={2}
            placeholder="What did you work on?"
            value={notes}
            onChange={e => setNotes(e.target.value)}
            style={{ width: '100%', background: 'var(--surface-2)', color: 'var(--ink)', border: '1px solid var(--border)', borderRadius: '0.5rem', padding: '0.6rem 0.75rem', fontSize: '1rem', resize: 'vertical' }}
          />
        </div>

        <div className="btn-row">
          <button className="primary" onClick={handleLog}>Log Session</button>
        </div>

        {saved && (
          <div style={{ textAlign: 'center', padding: '0.5rem', fontSize: '0.85rem', color: 'var(--ink-accent)' }}>
            ✓ Session logged
          </div>
        )}
      </div>

      {/* Recent sessions */}
      <div className="section-header">Recent Sessions</div>
      {recent.length === 0 ? (
        <div className="empty">No sessions logged yet.</div>
      ) : (
        recent.map((s, i) => (
          <div className="card" key={`${s.date}-${s.type}-${i}`} style={{ padding: '0.75rem 1rem' }}>
            <div className="history-date">{formatDate(s.date)} · {s.type}</div>
            <div className="history-detail">
              {s.duration ? `${s.duration} min` : '? min'}
              {' · '}
              Intensity {s.intensity ?? '—'}/10
            </div>
            {s.notes ? (
              <div className="history-detail" style={{ color: 'var(--ink-faint)', fontStyle: 'italic' }}>
                "{s.notes}"
              </div>
            ) : null}
          </div>
        ))
      )}

    </div>
  )
}
