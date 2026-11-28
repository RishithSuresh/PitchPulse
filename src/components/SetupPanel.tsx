import { useState } from 'react'
import type { CaptainMode, DistributionMode, PairRule, Player } from '../types'

const PRESET_TEAM_NAMES: Record<number, string[]> = {
  2: ['Bibs', 'No Bibs'],
  3: ['Greens', 'Ambers', 'Blues'],
  4: ['Greens', 'Ambers', 'Blues', 'Plums'],
}

interface SetupPanelProps {
  players: Player[]
  teams: number
  mode: DistributionMode
  size: number
  teamNames: string[]
  captainMode: CaptainMode
  captainId: string
  constraints: PairRule[]
  onSetTeams: (count: number) => void
  onSetMode: (mode: DistributionMode) => void
  onSetSize: (size: number) => void
  onSetTeamNames: (names: string[]) => void
  onSetCaptainMode: (mode: CaptainMode) => void
  onSetCaptainId: (id: string) => void
  onSetConstraints: (rules: PairRule[]) => void
}

export function SetupPanel({
  players,
  teams,
  mode,
  size,
  teamNames,
  captainMode,
  captainId,
  constraints,
  onSetTeams,
  onSetMode,
  onSetSize,
  onSetTeamNames,
  onSetCaptainMode,
  onSetCaptainId,
  onSetConstraints,
}: SetupPanelProps) {
  const [playerA, setPlayerA] = useState('')
  const [playerB, setPlayerB] = useState('')
  const [ruleType, setRuleType] = useState<'apart' | 'together'>('apart')

  const totalCapacity = mode === 'custom' ? teams * size : players.length
  const unassignedCount = Math.max(0, players.length - totalCapacity)
  const shortageCount = Math.max(0, totalCapacity - players.length)

  const addConstraint = () => {
    if (!playerA || !playerB || playerA === playerB) return
    const exists = constraints.some(
      (r) =>
        (r.playerIds[0] === playerA && r.playerIds[1] === playerB) ||
        (r.playerIds[0] === playerB && r.playerIds[1] === playerA),
    )
    if (exists) return
    onSetConstraints([
      ...constraints,
      { id: crypto.randomUUID(), type: ruleType, playerIds: [playerA, playerB] },
    ])
    setPlayerA('')
    setPlayerB('')
  }

  const applyPresetNames = () => {
    const preset = PRESET_TEAM_NAMES[teams]
    if (preset) {
      onSetTeamNames(preset)
      return
    }
    onSetTeamNames(Array.from({ length: teams }, (_, i) => `Squad ${i + 1}`))
  }

  const playerMap = new Map(players.map((p) => [p.id, p.name]))

  return (
    <section className="panel setup-panel">
      <div className="panel-heading">
        <div>
          <span className="step">02</span>
          <h2>Team setup</h2>
        </div>
      </div>

      <div className="field">
        <label htmlFor="team-count-input">Number of teams</label>
        <div className="stepper">
          <button
            type="button"
            aria-label="Decrease teams"
            onClick={() => onSetTeams(Math.max(2, teams - 1))}
          >
            −
          </button>
          <input
            id="team-count-input"
            type="number"
            min="2"
            max="12"
            value={teams}
            onChange={(event) =>
              onSetTeams(Math.max(2, Math.min(12, Number(event.target.value) || 2)))
            }
          />
          <button
            type="button"
            aria-label="Increase teams"
            onClick={() => onSetTeams(Math.min(12, teams + 1))}
          >
            +
          </button>
        </div>
      </div>

      <fieldset className="mode-field">
        <legend>Distribution</legend>
        <label className={`radio-card ${mode === 'auto' ? 'selected' : ''}`}>
          <input
            type="radio"
            name="distribution"
            checked={mode === 'auto'}
            onChange={() => onSetMode('auto')}
          />
          <span>
            <strong>Auto balance</strong>
            <small>Split all {players.length} players as evenly as possible</small>
          </span>
          <i>✓</i>
        </label>
        <label className={`radio-card ${mode === 'custom' ? 'selected' : ''}`}>
          <input
            type="radio"
            name="distribution"
            checked={mode === 'custom'}
            onChange={() => onSetMode('custom')}
          />
          <span>
            <strong>Custom team size</strong>
            <small>Set exact players per side, extras become subs</small>
          </span>
          <i>✓</i>
        </label>
      </fieldset>

      {mode === 'custom' && (
        <div className="field custom-size">
          <label htmlFor="players-per-team">Players per team</label>
          <input
            id="players-per-team"
            type="number"
            min="1"
            max="30"
            value={size}
            onChange={(event) => onSetSize(Math.max(1, Number(event.target.value) || 1))}
          />
          {unassignedCount > 0 && (
            <p>{unassignedCount} player{unassignedCount === 1 ? '' : 's'} will be on the subs bench.</p>
          )}
          {shortageCount > 0 && players.length > 0 && (
            <p>
              Roster is {shortageCount} short of {totalCapacity} slots — teams will fill up to{' '}
              {players.length}.
            </p>
          )}
        </div>
      )}

      <div className="field team-names-wrap">
        <div className="team-names-header">
          <label>
            Team names <small>(optional)</small>
          </label>
          <button type="button" className="text-link-btn" onClick={applyPresetNames}>
            Fill presets
          </button>
        </div>
        <div className="team-names">
          {Array.from({ length: teams }, (_, idx) => (
            <input
              key={idx}
              aria-label={`Team ${idx + 1} name`}
              placeholder={`Team ${idx + 1}`}
              value={teamNames[idx] ?? ''}
              onChange={(event) => {
                const next = [...teamNames]
                next[idx] = event.target.value
                onSetTeamNames(next)
              }}
            />
          ))}
        </div>
      </div>

      <fieldset className="captain-field">
        <legend>Captain</legend>
        <div className="captain-grid">
          {(
            [
              { value: 'none', label: 'No captain' },
              { value: 'before', label: 'Choose before' },
              { value: 'after', label: 'Choose after' },
              { value: 'random', label: 'Random captain' },
              { value: 'per-team', label: 'One per team' },
            ] as const
          ).map((item) => (
            <label
              className={`radio-card ${captainMode === item.value ? 'selected' : ''}`}
              key={item.value}
            >
              <input
                type="radio"
                name="captain-mode"
                checked={captainMode === item.value}
                onChange={() => onSetCaptainMode(item.value)}
              />
              <span>{item.label}</span>
            </label>
          ))}
        </div>
        {captainMode === 'before' && (
          <select
            className="captain-select"
            aria-label="Choose captain before draw"
            value={captainId}
            onChange={(event) => onSetCaptainId(event.target.value)}
          >
            <option value="">Choose a captain</option>
            {players.map((item) => (
              <option key={item.id} value={item.id}>
                {item.name}
              </option>
            ))}
          </select>
        )}
      </fieldset>

      {players.length >= 2 && (
        <div className="pair-rules-box">
          <div className="team-names-header">
            <label>
              Pair rules <small>(keep apart or together)</small>
            </label>
          </div>
          <div className="pair-builder">
            <select
              aria-label="First player for pair rule"
              value={playerA}
              onChange={(e) => setPlayerA(e.target.value)}
            >
              <option value="">Player A</option>
              {players.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
            <select
              aria-label="Rule type"
              value={ruleType}
              onChange={(e) => setRuleType(e.target.value as 'apart' | 'together')}
            >
              <option value="apart">Keep apart</option>
              <option value="together">Play together</option>
            </select>
            <select
              aria-label="Second player for pair rule"
              value={playerB}
              onChange={(e) => setPlayerB(e.target.value)}
            >
              <option value="">Player B</option>
              {players
                .filter((p) => p.id !== playerA)
                .map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
            </select>
            <button
              type="button"
              className="secondary-button"
              disabled={!playerA || !playerB || playerA === playerB}
              onClick={addConstraint}
            >
              Add
            </button>
          </div>
          {constraints.length > 0 && (
            <div className="pair-pills">
              {constraints.map((rule) => (
                <span key={rule.id} className={`pair-pill ${rule.type}`}>
                  {playerMap.get(rule.playerIds[0]) ?? '?'} &amp;{' '}
                  {playerMap.get(rule.playerIds[1]) ?? '?'} (
                  {rule.type === 'apart' ? 'apart' : 'together'})
                  <button
                    type="button"
                    aria-label="Remove rule"
                    onClick={() =>
                      onSetConstraints(constraints.filter((c) => c.id !== rule.id))
                    }
                  >
                    ×
                  </button>
                </span>
              ))}
            </div>
          )}
        </div>
      )}
    </section>
  )
}
