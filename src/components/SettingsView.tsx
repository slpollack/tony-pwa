// SettingsView — full port of renderSettings() from wendler-tracker.html lines 1636-1721
import { useState } from 'react'
import { useStore } from '../store/useStore'
import { pullFromAirtable, testAirtableConnection } from '../lib/airtable'
import type { TrainingMaxes } from '../lib/wendler'
import type { DayId } from '../lib/wendler'

type StatusMsg = { ok: boolean; text: string } | null

const ALL_PLATES = [45, 35, 25, 15, 10, 5, 2.5, 1.25]

export function SettingsView() {
  const store = useStore()
  const {
    airtable, trainingMaxes, currentCycle, currentWeek, currentDay,
    units, barWeight, plates, supplemental, supplementalConfig,
    tmIncrement, defaultAccessories, workouts, otherSessions
  } = store

  // --- Airtable fields ---
  const [pat, setPat] = useState(airtable.pat || '')
  const [baseId, setBaseId] = useState(airtable.baseId || 'appPhgoMA37G7JlJq')
  const [autoSync, setAutoSync] = useState(airtable.autoSync !== false)

  // --- TM fields ---
  const [tms, setTms] = useState<TrainingMaxes>({ ...trainingMaxes })

  // --- Plates & Bar ---
  const [localBarWeight, setLocalBarWeight] = useState(barWeight)
  const [localPlates, setLocalPlates] = useState<number[]>([...plates])

  // --- Supplemental ---
  const [localSupplemental, setLocalSupplemental] = useState(supplemental)
  const [fslSets, setFslSets] = useState(supplementalConfig.FSL.sets)
  const [fslReps, setFslReps] = useState(supplementalConfig.FSL.reps)
  const [bbbSets, setBbbSets] = useState(supplementalConfig.BBB.sets)
  const [bbbReps, setBbbReps] = useState(supplementalConfig.BBB.reps)
  const [bbbPct, setBbbPct] = useState(Math.round(supplementalConfig.BBB.pctOfTM * 100))

  // --- TM Progression ---
  const [incUpper, setIncUpper] = useState(tmIncrement.upper)
  const [incLower, setIncLower] = useState(tmIncrement.lower)

  // --- Default Accessories ---
  const [accessories, setAccessories] = useState([...defaultAccessories])

  // --- Position fields ---
  const [cycle, setCycle] = useState(currentCycle)
  const [week, setWeek] = useState(currentWeek)
  const [day, setDay] = useState<DayId>(currentDay)

  // --- Import/Export ---
  const [importJson, setImportJson] = useState('')
  const [importStatus, setImportStatus] = useState<StatusMsg>(null)

  // --- Status ---
  const [connStatus, setConnStatus] = useState<StatusMsg>(null)
  const [pullStatus, setPullStatus] = useState<StatusMsg>(null)
  const [saveStatus, setSaveStatus] = useState<StatusMsg>(null)
  const [testing, setTesting] = useState(false)
  const [pulling, setPulling] = useState(false)

  // ---- Handlers ----

  async function handleTestConnection() {
    setTesting(true)
    setConnStatus(null)
    const cfg = { ...airtable, pat, baseId, autoSync }
    const result = await testAirtableConnection(cfg)
    setConnStatus({ ok: result.ok, text: result.message })
    setTesting(false)
  }

  async function handlePullFromAirtable() {
    if (!pat || !baseId) {
      setPullStatus({ ok: false, text: 'Enter PAT and Base ID first' })
      return
    }
    setPulling(true)
    setPullStatus(null)
    try {
      const cfg = { ...airtable, pat, baseId, autoSync }
      const { workouts: pulled, otherSessions: pulledOther } = await pullFromAirtable(cfg)
      store.setWorkouts(pulled)
      store.setOtherSessions(pulledOther)
      store.updateSettings({ airtable: { ...cfg, lastSync: new Date().toISOString() } })
      setPullStatus({ ok: true, text: `Pulled ${pulled.length} workouts + ${pulledOther.length} other sessions` })
    } catch (e: any) {
      setPullStatus({ ok: false, text: e.message })
    }
    setPulling(false)
  }

  function handleSaveAirtable() {
    store.updateSettings({ airtable: { ...airtable, pat, baseId, autoSync } })
    setConnStatus({ ok: true, text: 'Saved!' })
    setTimeout(() => setConnStatus(null), 2500)
  }

  function handleSaveTMs() {
    for (const [lift, val] of Object.entries(tms)) {
      store.updateTM(lift as keyof TrainingMaxes, val)
    }
    flash(setSaveStatus, { ok: true, text: 'Training maxes saved' })
  }

  function handleSavePlates() {
    store.updateSettings({ barWeight: localBarWeight, plates: localPlates })
    flash(setSaveStatus, { ok: true, text: 'Plates & bar saved' })
  }

  function handleSaveSupplemental() {
    store.updateSettings({
      supplemental: localSupplemental,
      supplementalConfig: {
        FSL: { sets: fslSets, reps: fslReps },
        BBB: { sets: bbbSets, reps: bbbReps, pctOfTM: bbbPct / 100 }
      }
    })
    flash(setSaveStatus, { ok: true, text: 'Supplemental config saved' })
  }

  function handleSaveProgression() {
    store.updateSettings({ tmIncrement: { upper: incUpper, lower: incLower } })
    flash(setSaveStatus, { ok: true, text: 'TM progression saved' })
  }

  function handleSaveAccessories() {
    store.updateSettings({ defaultAccessories: accessories })
    flash(setSaveStatus, { ok: true, text: 'Default accessories saved' })
  }

  function handleSavePosition() {
    store.setPosition(cycle, week, day)
    flash(setSaveStatus, { ok: true, text: `Position set to C${cycle} W${week} Day ${day}` })
  }

  function handleResetAll() {
    if (window.confirm('Reset ALL local data? This cannot be undone. Pull from Airtable to restore.')) {
      store.resetAll()
      setSaveStatus({ ok: false, text: 'All data reset.' })
    }
  }

  function handleExport() {
    const data = JSON.stringify({ workouts, otherSessions }, null, 2)
    const blob = new Blob([data], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `tony-export-${new Date().toISOString().slice(0, 10)}.json`
    a.click()
    URL.revokeObjectURL(url)
  }

  function handleImport() {
    try {
      const parsed = JSON.parse(importJson)
      if (parsed.workouts) store.setWorkouts(parsed.workouts)
      if (parsed.otherSessions) store.setOtherSessions(parsed.otherSessions)
      // Support bare array of workouts too
      if (Array.isArray(parsed)) store.setWorkouts(parsed)
      setImportJson('')
      flash(setImportStatus, { ok: true, text: 'Imported successfully' })
    } catch (e: any) {
      setImportStatus({ ok: false, text: `Parse error: ${e.message}` })
    }
  }

  function togglePlate(p: number) {
    setLocalPlates(prev =>
      prev.includes(p) ? prev.filter(x => x !== p) : [...prev, p].sort((a, b) => b - a)
    )
  }

  function flash(setter: (v: StatusMsg) => void, msg: StatusMsg) {
    setter(msg)
    setTimeout(() => setter(null), 2500)
  }

  const lastSync = airtable.lastSync
    ? new Date(airtable.lastSync).toLocaleString()
    : 'Never'

  return (
    <div style={{ paddingBottom: '4rem' }}>

      {/* ---- Training Maxes ---- */}
      <div className="card">
        <div className="card-header">
          <div className="card-title">Training Maxes</div>
          <div className="card-sub">{units}</div>
        </div>
        <p style={{ color: 'var(--ink-dim)', fontSize: '0.85rem', marginBottom: '1rem', lineHeight: 1.5 }}>
          Honest TMs calculated from your May 3 AMRAP. Adjust to be more conservative if desired.
        </p>
        <div className="form-grid-2">
          {(['squat', 'bench', 'deadlift', 'press'] as (keyof TrainingMaxes)[]).map(lift => (
            <div className="form-row" key={lift}>
              <label>{lift === 'press' ? 'OHP' : lift.charAt(0).toUpperCase() + lift.slice(1)}</label>
              <input
                type="number"
                value={tms[lift]}
                onChange={e => setTms(t => ({ ...t, [lift]: parseFloat(e.target.value) || 0 }))}
                step={2.5}
                min={0}
              />
            </div>
          ))}
        </div>
        <div className="btn-row">
          <button className="primary" onClick={handleSaveTMs}>Save TMs</button>
        </div>
      </div>

      {/* ---- Plates & Bar ---- */}
      <div className="card">
        <div className="card-header">
          <div className="card-title">Plates & Bar</div>
          <div className="card-sub">Loadable Math</div>
        </div>
        <div className="form-row">
          <label>Bar Weight ({units})</label>
          <input
            type="number"
            value={localBarWeight}
            onChange={e => setLocalBarWeight(parseFloat(e.target.value) || 45)}
            step={1}
            min={0}
          />
        </div>
        <div className="form-row">
          <label>Available plates (each side)</label>
          <div className="plate-grid">
            {ALL_PLATES.map(p => (
              <div
                key={p}
                className={`plate-toggle${localPlates.includes(p) ? ' active' : ''}`}
                onClick={() => togglePlate(p)}
                style={{ cursor: 'pointer' }}
              >
                {p} lb
              </div>
            ))}
          </div>
        </div>
        <div className="btn-row">
          <button className="primary" onClick={handleSavePlates}>Save Plates</button>
        </div>
      </div>

      {/* ---- Supplemental Work ---- */}
      <div className="card">
        <div className="card-header">
          <div className="card-title">Supplemental Work</div>
          <div className="card-sub">After main sets</div>
        </div>
        <div className="tag-row">
          {(['FSL', 'BBB', 'none'] as const).map(s => (
            <div
              key={s}
              className={`tag${localSupplemental === s ? ' selected' : ''}`}
              onClick={() => setLocalSupplemental(s)}
              style={{ cursor: 'pointer' }}
            >
              {s}
            </div>
          ))}
        </div>
        {localSupplemental === 'FSL' && (
          <div className="form-grid-2" style={{ marginTop: '1rem' }}>
            <div className="form-row">
              <label>FSL Sets</label>
              <input type="number" value={fslSets} min={1} onChange={e => setFslSets(parseInt(e.target.value) || 1)} />
            </div>
            <div className="form-row">
              <label>FSL Reps</label>
              <input type="number" value={fslReps} min={1} onChange={e => setFslReps(parseInt(e.target.value) || 1)} />
            </div>
          </div>
        )}
        {localSupplemental === 'BBB' && (
          <div className="form-grid-2" style={{ marginTop: '1rem' }}>
            <div className="form-row">
              <label>BBB Sets</label>
              <input type="number" value={bbbSets} min={1} onChange={e => setBbbSets(parseInt(e.target.value) || 1)} />
            </div>
            <div className="form-row">
              <label>BBB Reps</label>
              <input type="number" value={bbbReps} min={1} onChange={e => setBbbReps(parseInt(e.target.value) || 1)} />
            </div>
            <div className="form-row">
              <label>BBB % of TM</label>
              <input type="number" value={bbbPct} step={5} min={10} max={100} onChange={e => setBbbPct(parseInt(e.target.value) || 50)} />
            </div>
          </div>
        )}
        <div className="btn-row">
          <button className="primary" onClick={handleSaveSupplemental}>Save Supplemental</button>
        </div>
      </div>

      {/* ---- TM Progression ---- */}
      <div className="card">
        <div className="card-header">
          <div className="card-title">TM Progression</div>
        </div>
        <div className="form-grid-2">
          <div className="form-row">
            <label>Upper (Bench/OHP)</label>
            <input type="number" value={incUpper} step={2.5} min={0} onChange={e => setIncUpper(parseFloat(e.target.value) || 0)} />
          </div>
          <div className="form-row">
            <label>Lower (SQ/DL)</label>
            <input type="number" value={incLower} step={5} min={0} onChange={e => setIncLower(parseFloat(e.target.value) || 0)} />
          </div>
        </div>
        <p style={{ color: 'var(--ink-faint)', fontSize: '0.8rem', lineHeight: 1.5 }}>
          Auto-applied after Week 4 deload completes.
        </p>
        <div className="btn-row">
          <button className="primary" onClick={handleSaveProgression}>Save Progression</button>
        </div>
      </div>

      {/* ---- Default Accessories ---- */}
      <div className="card">
        <div className="card-header">
          <div className="card-title">Default Accessories</div>
        </div>
        <div id="defaultAccessoryList">
          {accessories.map((a, i) => (
            <div key={i} className="accessory-row" style={{ display: 'flex', gap: '0.5rem', alignItems: 'center', marginBottom: '0.5rem' }}>
              <input
                type="text"
                className="name-input"
                value={a.name}
                style={{ flex: 2 }}
                onChange={e => setAccessories(prev => prev.map((x, j) => j === i ? { ...x, name: e.target.value } : x))}
              />
              <input
                type="number"
                className="num-input"
                value={a.sets}
                min={1}
                style={{ width: '4rem' }}
                onChange={e => setAccessories(prev => prev.map((x, j) => j === i ? { ...x, sets: parseInt(e.target.value) || 1 } : x))}
              />
              <span style={{ color: 'var(--ink-faint)', fontSize: '0.8rem' }}>×</span>
              <input
                type="number"
                className="num-input"
                value={a.reps}
                min={1}
                style={{ width: '4rem' }}
                onChange={e => setAccessories(prev => prev.map((x, j) => j === i ? { ...x, reps: parseInt(e.target.value) || 1 } : x))}
              />
              <button
                className="icon-btn"
                onClick={() => setAccessories(prev => prev.filter((_, j) => j !== i))}
                style={{ background: 'transparent', border: 'none', color: 'var(--ink-faint)', cursor: 'pointer', fontSize: '1.1rem', padding: '0 0.25rem' }}
              >×</button>
            </div>
          ))}
        </div>
        <div className="btn-row">
          <button
            className="secondary"
            onClick={() => setAccessories(prev => [...prev, { name: '', sets: 3, reps: 10 }])}
          >
            + Add Default
          </button>
          <button className="primary" onClick={handleSaveAccessories}>Save Accessories</button>
        </div>
      </div>

      {/* ---- Position Override ---- */}
      <div className="card">
        <div className="card-header">
          <div className="card-title">Current Position</div>
          <div className="card-sub">C{currentCycle} W{currentWeek} Day {currentDay}</div>
        </div>
        <div className="form-row">
          <label>Cycle</label>
          <input type="number" min={1} value={cycle} onChange={e => setCycle(parseInt(e.target.value) || 1)} />
        </div>
        <div className="form-row">
          <label>Week (1–4)</label>
          <input type="number" min={1} max={4} value={week} onChange={e => setWeek(parseInt(e.target.value) || 1)} />
        </div>
        <div className="form-row">
          <label>Day</label>
          <select
            value={day}
            onChange={e => setDay(e.target.value as DayId)}
            style={{ background: 'var(--surface-2)', color: 'var(--ink)', border: '1px solid var(--border)', borderRadius: '0.5rem', padding: '0.6rem 0.75rem', fontSize: '1rem', width: '100%' }}
          >
            <option value="A">A</option>
            <option value="B">B</option>
            <option value="C">C</option>
          </select>
        </div>
        <div className="btn-row">
          <button className="primary" onClick={handleSavePosition}>Set Position</button>
        </div>
      </div>

      {/* ---- Airtable Sync ---- */}
      <div className="card">
        <div className="card-header">
          <div className="card-title">Airtable Sync</div>
          <div className="card-sub">{airtable.pat ? 'Connected' : 'Not configured'}</div>
        </div>
        <p style={{ color: 'var(--ink-dim)', fontSize: '0.85rem', marginBottom: '1rem', lineHeight: 1.5 }}>
          Sync your workouts to Airtable as the source of truth. Get a Personal Access Token at{' '}
          <span style={{ color: 'var(--accent)' }}>airtable.com/create/tokens</span> with{' '}
          <strong>data.records:read</strong>, <strong>data.records:write</strong>, and{' '}
          <strong>schema.bases:read</strong> scopes for your base.
        </p>

        <div className="form-row">
          <label>Airtable Base ID (starts with "app")</label>
          <input
            type="text"
            placeholder="appPhgoMA37G7JlJq"
            value={baseId}
            onChange={e => setBaseId(e.target.value)}
          />
        </div>

        <div className="form-row">
          <label>Personal Access Token</label>
          <input
            type="password"
            placeholder="patXXXX..."
            value={pat}
            onChange={e => setPat(e.target.value)}
            autoComplete="off"
          />
        </div>

        <div className="form-row">
          <label>Auto-sync on workout completion</label>
          <div className="tag-row">
            <div
              className={`tag${autoSync ? ' selected' : ''}`}
              onClick={() => setAutoSync(true)}
              style={{ cursor: 'pointer' }}
            >On</div>
            <div
              className={`tag${!autoSync ? ' selected' : ''}`}
              onClick={() => setAutoSync(false)}
              style={{ cursor: 'pointer' }}
            >Off</div>
          </div>
        </div>

        {connStatus && (
          <div className="form-row">
            <span style={{ color: connStatus.ok ? 'var(--ink-accent)' : 'var(--red)', fontSize: '0.85rem' }}>
              {connStatus.ok ? '✓' : '✗'} {connStatus.text}
            </span>
          </div>
        )}

        <div className="btn-row" style={{ marginTop: '0.5rem' }}>
          <button className="primary" onClick={handleTestConnection} disabled={testing}>
            {testing ? 'Testing…' : 'Test Connection'}
          </button>
          <button className="secondary" onClick={handleSaveAirtable}>Save</button>
        </div>

        <p style={{ color: 'var(--ink-faint)', fontSize: '0.75rem', marginTop: '0.75rem', lineHeight: 1.4 }}>
          ⚠️ Your PAT is stored in browser storage. Use a token scoped to a single base with limited permissions.<br />
          Last sync: {lastSync}
        </p>
      </div>

      {/* ---- Pull from Airtable ---- */}
      <div className="card">
        <div className="card-header">
          <div className="card-title">Pull From Airtable</div>
          <div className="card-sub">Restore history</div>
        </div>
        <p style={{ fontSize: '0.85rem', color: 'var(--ink-faint)', margin: '0 0 1rem 0' }}>
          Fetch all workouts and other sessions from Airtable into local storage.
          Use this on first setup or to restore after a reset.
        </p>
        {pullStatus && (
          <div className="form-row">
            <span style={{ color: pullStatus.ok ? 'var(--ink-accent)' : 'var(--red)', fontSize: '0.85rem' }}>
              {pullStatus.ok ? '✓' : '✗'} {pullStatus.text}
            </span>
          </div>
        )}
        <div className="btn-row">
          <button className="primary" onClick={handlePullFromAirtable} disabled={pulling}>
            {pulling ? 'Pulling…' : 'Pull From Airtable'}
          </button>
        </div>
      </div>

      {/* ---- Import / Export ---- */}
      <div className="card">
        <div className="card-header">
          <div className="card-title">Import / Export</div>
          <div className="card-sub">Data</div>
        </div>
        <div className="form-row">
          <label>Paste JSON to import sessions</label>
          <textarea
            id="importJson"
            rows={4}
            value={importJson}
            onChange={e => setImportJson(e.target.value)}
            placeholder={'[{"date":"2026-04-30","week":1,"day":"A","lifts":[...]}]'}
            style={{ width: '100%', background: 'var(--surface-2)', color: 'var(--ink)', border: '1px solid var(--border)', borderRadius: '0.5rem', padding: '0.6rem 0.75rem', fontSize: '0.85rem', fontFamily: 'var(--mono)', resize: 'vertical' }}
          />
        </div>
        {importStatus && (
          <div className="form-row">
            <span style={{ color: importStatus.ok ? 'var(--ink-accent)' : 'var(--red)', fontSize: '0.85rem' }}>
              {importStatus.ok ? '✓' : '✗'} {importStatus.text}
            </span>
          </div>
        )}
        <div className="btn-row">
          <button className="secondary" onClick={handleImport}>Import</button>
          <button className="secondary" onClick={handleExport}>Export All</button>
        </div>
      </div>

      {/* ---- Global save status ---- */}
      {saveStatus && (
        <div style={{ textAlign: 'center', padding: '0.5rem', fontSize: '0.85rem',
          color: saveStatus.ok ? 'var(--ink-accent)' : 'var(--red)' }}>
          {saveStatus.ok ? '✓' : '✗'} {saveStatus.text}
        </div>
      )}

      {/* ---- Danger Zone ---- */}
      <div className="card" style={{ borderColor: 'var(--red)', opacity: 0.85 }}>
        <div className="card-header">
          <div className="card-title" style={{ color: 'var(--red)' }}>Danger Zone</div>
        </div>
        <p style={{ fontSize: '0.85rem', color: 'var(--ink-faint)', margin: '0 0 1rem 0' }}>
          Wipes all local data including workout history. Pull From Airtable to restore.
        </p>
        <div className="btn-row">
          <button
            onClick={handleResetAll}
            style={{ background: 'transparent', border: '1px solid var(--red)', color: 'var(--red)',
              borderRadius: '0.5rem', padding: '0.6rem 1.25rem', cursor: 'pointer', fontSize: '0.9rem' }}
          >
            Reset All Data
          </button>
        </div>
      </div>

    </div>
  )
}
