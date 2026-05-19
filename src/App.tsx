import { useState } from 'react'
import { useStore } from './store/useStore'
import { WEEK_SCHEMES } from './lib/wendler'
import { TodayView } from './components/TodayView'
import { TonyView } from './components/TonyView'
import { HistoryView } from './components/HistoryView'
import { ScheduleView } from './components/ScheduleView'
import { SettingsView } from './components/SettingsView'

type View = 'today' | 'coach' | 'schedule' | 'history' | 'other' | 'settings'

export default function App() {
  const [view, setView] = useState<View>('today')
  const { currentCycle, currentWeek } = useStore()

  return (
    <>
      <header>
        <div className="brand">
          <h1>Tony</h1>
          <div className="cycle-tag">C{currentCycle} · W{currentWeek} · {WEEK_SCHEMES[currentWeek].name}</div>
        </div>
        <nav>
          {(['today', 'coach', 'schedule', 'history', 'other', 'settings'] as View[]).map(v => (
            <button
              key={v}
              className={`nav-btn${view === v ? ' active' : ''}`}
              onClick={() => setView(v)}
            >
              {v === 'coach' ? 'Tony' : v.charAt(0).toUpperCase() + v.slice(1)}
            </button>
          ))}
        </nav>
      </header>
      <main>
        {view === 'today' && <TodayView />}
        {view === 'coach' && <TonyView />}
        {view === 'history' && <HistoryView />}
        {view === 'schedule' && <ScheduleView />}
        {view === 'settings' && <SettingsView />}
        {view !== 'today' && view !== 'coach' && view !== 'history' && view !== 'schedule' && view !== 'settings' && (
          <div className="empty">{view.charAt(0).toUpperCase() + view.slice(1)} — coming soon</div>
        )}
      </main>
      <div id="tonyRoot" />
    </>
  )
}
