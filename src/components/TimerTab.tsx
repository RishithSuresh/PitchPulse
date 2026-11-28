import { useEffect, useMemo, useRef, useState } from 'react'
import type { GeneratedResult, MatchEvent, Team } from '../types'
import { getKitPalette } from '../utils/kits'
import { playWhistle } from '../utils/sound'

interface TimerTabProps {
  minutes: number
  soundEnabled: boolean
  result: GeneratedResult | null
  matchName: string
  onSetMinutes: (min: number) => void
  onSetSoundEnabled: (enabled: boolean) => void
  onSaveMatchResult: (scores: Record<string, number>, events: MatchEvent[]) => void
}

const PRESETS = [
  { label: '2 × 25 min', total: 50, halves: true },
  { label: '2 × 45 min', total: 90, halves: true },
  { label: '30 min', total: 30, halves: false },
  { label: '60 min', total: 60, halves: false },
  { label: '90 min', total: 90, halves: false },
]

export function TimerTab({
  minutes,
  soundEnabled,
  result,
  matchName,
  onSetMinutes,
  onSetSoundEnabled,
  onSaveMatchResult,
}: TimerTabProps) {
  const [clockMode, setClockMode] = useState<'countdown' | 'stopwatch'>('countdown')
  const [halvesEnabled, setHalvesEnabled] = useState(false)
  const [left, setLeft] = useState(minutes * 60)
  const [elapsed, setElapsed] = useState(0)
  const [running, setRunning] = useState(false)
  const [halfTimePaused, setHalfTimePaused] = useState(false)
  const [scores, setScores] = useState<Record<string, number>>({})
  const [events, setEvents] = useState<MatchEvent[]>([])
  const [scorerPickerTeam, setScorerPickerTeam] = useState<string | null>(null)
  const [savedNotice, setSavedNotice] = useState(false)

  const halfNotifiedRef = useRef(false)

  const teams: Team[] = useMemo(() => {
    if (result?.teams && result.teams.length >= 2) return result.teams
    return [
      { id: 'team-1', name: 'Team 1', players: [] },
      { id: 'team-2', name: 'Team 2', players: [] },
    ]
  }, [result])

  useEffect(() => {
    if (!running) return
    const timer = window.setInterval(() => {
      if (clockMode === 'stopwatch') {
        setElapsed((v) => v + 1)
        return
      }
      setLeft((value) => {
        const totalSeconds = minutes * 60
        const halfMark = Math.floor(totalSeconds / 2)
        if (
          halvesEnabled &&
          !halfNotifiedRef.current &&
          value - 1 === halfMark &&
          halfMark > 0
        ) {
          halfNotifiedRef.current = true
          setRunning(false)
          setHalfTimePaused(true)
          if (soundEnabled) playWhistle('half')
          return halfMark
        }
        if (value <= 1) {
          setRunning(false)
          if (soundEnabled) playWhistle('full')
          return 0
        }
        return value - 1
      })
    }, 1000)
    return () => window.clearInterval(timer)
  }, [running, clockMode, minutes, halvesEnabled, soundEnabled])

  const format = (seconds: number) => {
    const m = Math.floor(seconds / 60)
    const s = seconds % 60
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
  }

  const currentMinute = useMemo(() => {
    if (clockMode === 'stopwatch') return Math.max(1, Math.ceil(elapsed / 60))
    const done = minutes * 60 - left
    return Math.max(1, Math.ceil(done / 60))
  }, [clockMode, elapsed, left, minutes])

  const selectPreset = (total: number, halves: boolean) => {
    onSetMinutes(total)
    setHalvesEnabled(halves)
    setLeft(total * 60)
    setElapsed(0)
    setRunning(false)
    setHalfTimePaused(false)
    halfNotifiedRef.current = false
  }

  const resetClock = () => {
    setRunning(false)
    setHalfTimePaused(false)
    halfNotifiedRef.current = false
    setLeft(minutes * 60)
    setElapsed(0)
  }

  const addGoal = (team: Team, playerId?: string, playerName?: string) => {
    setScores((prev) => ({ ...prev, [team.id]: (prev[team.id] ?? 0) + 1 }))
    setEvents((prev) => [
      {
        id: crypto.randomUUID(),
        minute: currentMinute,
        type: 'goal',
        teamId: team.id,
        teamName: team.name,
        playerId,
        playerName,
      },
      ...prev,
    ])
    setScorerPickerTeam(null)
    if (soundEnabled) playWhistle('goal')
  }

  const removeGoal = (team: Team) => {
    const currentScore = scores[team.id] ?? 0
    if (currentScore <= 0) return
    setScores((prev) => ({ ...prev, [team.id]: currentScore - 1 }))
    const idx = events.findIndex((ev) => ev.teamId === team.id && ev.type === 'goal')
    if (idx >= 0) {
      setEvents((prev) => prev.filter((_, i) => i !== idx))
    }
  }

  const handleSaveScore = () => {
    onSaveMatchResult(scores, events)
    setSavedNotice(true)
    window.setTimeout(() => setSavedNotice(false), 2000)
  }

  const shownSeconds = clockMode === 'stopwatch' ? elapsed : left
  const isFinished = clockMode === 'countdown' && left === 0

  return (
    <section className="timer-view">
      <div className="timer-top-row">
        <div>
          <div className="eyebrow">MATCH DAY / LIVE CONSOLE</div>
          <h1>
            Keep the game
            <br />
            <em>moving.</em>
          </h1>
          <p className="timer-intro">
            Run the match clock, track goals &amp; scorers, and save the final score to history.
          </p>
        </div>
        <div className="timer-mode-controls">
          <button
            type="button"
            className={`pill-toggle ${clockMode === 'countdown' ? 'active' : ''}`}
            onClick={() => {
              setClockMode('countdown')
              setRunning(false)
            }}
          >
            Countdown
          </button>
          <button
            type="button"
            className={`pill-toggle ${clockMode === 'stopwatch' ? 'active' : ''}`}
            onClick={() => {
              setClockMode('stopwatch')
              setRunning(false)
            }}
          >
            Stopwatch
          </button>
          <button
            type="button"
            className={`pill-toggle ${soundEnabled ? 'active' : ''}`}
            onClick={() => onSetSoundEnabled(!soundEnabled)}
            title="Toggle referee whistle & goal audio"
          >
            {soundEnabled ? '🔔 Whistle on' : '🔕 Muted'}
          </button>
        </div>
      </div>

      <div
        className={`timer-display ${isFinished ? 'finished' : ''} ${
          halfTimePaused ? 'halftime' : ''
        }`}
      >
        <span>{format(shownSeconds)}</span>
        <small>
          {isFinished
            ? 'Full time'
            : halfTimePaused
              ? 'Half time — resume for 2nd half'
              : running
                ? clockMode === 'stopwatch'
                  ? 'Stopwatch running'
                  : 'Match in progress'
                : 'Ready to start'}
        </small>
      </div>

      {clockMode === 'countdown' && (
        <div className="timer-presets">
          <span>Format &amp; Duration</span>
          <div>
            {PRESETS.map((preset) => {
              const selected = minutes === preset.total && halvesEnabled === preset.halves
              return (
                <button
                  type="button"
                  className={selected ? 'selected' : ''}
                  key={preset.label}
                  onClick={() => selectPreset(preset.total, preset.halves)}
                >
                  {preset.label}
                </button>
              )
            })}
            <label className="custom-timer">
              <input
                type="number"
                min="1"
                max="240"
                value={minutes}
                aria-label="Custom duration in minutes"
                onChange={(event) => {
                  const value = Math.max(1, Math.min(240, Number(event.target.value) || 1))
                  selectPreset(value, halvesEnabled)
                }}
              />{' '}
              min
            </label>
            <label className="halves-toggle">
              <input
                type="checkbox"
                checked={halvesEnabled}
                onChange={(e) => {
                  setHalvesEnabled(e.target.checked)
                  halfNotifiedRef.current = false
                }}
              />
              Pause at half-time
            </label>
          </div>
        </div>
      )}

      <div className="timer-actions">
        <button
          type="button"
          className="primary-cta"
          onClick={() => {
            setHalfTimePaused(false)
            setRunning((value) => !value)
          }}
        >
          {running ? 'Pause timer' : halfTimePaused ? 'Start 2nd half' : 'Start timer'}{' '}
          <span>{running ? 'Ⅱ' : '▶'}</span>
        </button>
        <button type="button" className="timer-reset" onClick={resetClock}>
          Reset clock
        </button>
      </div>

      <div className="scoreboard-panel">
        <div className="scoreboard-header">
          <div>
            <span className="step">LIVE SCOREBOARD</span>
            <h2>{matchName || 'Match Score'}</h2>
          </div>
          <div className="scoreboard-header-actions">
            <button
              type="button"
              className="secondary-button"
              onClick={() => {
                setScores({})
                setEvents([])
                setScorerPickerTeam(null)
              }}
            >
              Reset score
            </button>
            <button type="button" className="primary-small" onClick={handleSaveScore}>
              {savedNotice ? 'Saved ✓' : 'Save score to history'}
            </button>
          </div>
        </div>

        <div className="scoreboard-grid">
          {teams.map((team, idx) => {
            const kit = getKitPalette(team.color, idx)
            return (
              <div
                className="score-card"
                key={team.id}
                style={{ borderTopColor: kit.hex }}
              >
                <span className="score-team-name">
                  <span className="kit-dot" style={{ background: kit.hex }} />
                  {team.name}
                </span>
                <strong className="score-value">{scores[team.id] ?? 0}</strong>
              <div className="score-buttons">
                <button
                  type="button"
                  aria-label={`Remove goal from ${team.name}`}
                  onClick={() => removeGoal(team)}
                >
                  −
                </button>
                <button
                  type="button"
                  className="goal-btn"
                  onClick={() => {
                    if (team.players.length > 0) {
                      setScorerPickerTeam((cur) => (cur === team.id ? null : team.id))
                    } else {
                      addGoal(team)
                    }
                  }}
                >
                  + Goal
                </button>
              </div>
              {scorerPickerTeam === team.id && team.players.length > 0 && (
                <div className="scorer-picker">
                  <span>Who scored?</span>
                  <div className="scorer-chips">
                    {team.players.map((p) => (
                      <button
                        type="button"
                        key={p.id}
                        onClick={() => addGoal(team, p.id, p.name)}
                      >
                        {p.name}
                      </button>
                    ))}
                    <button type="button" onClick={() => addGoal(team)}>
                      Team / Own goal
                    </button>
                  </div>
                </div>
              )}
            </div>
            )
          })}
        </div>

        {events.length > 0 && (
          <div className="match-events">
            <span className="step">MATCH TIMELINE</span>
            <ul>
              {events.map((ev) => (
                <li key={ev.id}>
                  <span className="event-minute">{ev.minute}&apos;</span>
                  <span>
                    ⚽ <strong>{ev.playerName || ev.teamName}</strong>
                    {ev.playerName ? ` (${ev.teamName})` : ''}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </section>
  )
}
