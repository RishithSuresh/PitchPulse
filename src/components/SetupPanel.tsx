import { useState } from 'react'
import type {
  CaptainMode,
  DistributionMode,
  PairRule,
  Player,
  TeamBalanceMode,
} from '../types'
import { getKitPalette, KIT_PALETTES } from '../utils/kits'

const PRESET_TEAM_NAMES: Record<number, string[]> = {
  2: ['Bibs', 'No Bibs'],
  3: ['Greens', 'Ambers', 'Blues'],
  4: ['Greens', 'Ambers', 'Blues', 'Plums'],
}

interface SetupPanelProps {
  players: Player[]
  activeCount: number
  teams: number
  mode: DistributionMode
  size: number
  teamNames: string[]
  teamColors: string[]
  balance: TeamBalanceMode
  captainMode: CaptainMode
  captainId: string
  constraints: PairRule[]
  onSetTeams: (count: number) => void
  onSetMode: (mode: DistributionMode) => void
  onSetSize: (size: number) => void
  onSetTeamNames: (names: string[]) => void
  onSetTeamColors: (colors: string[]) => void
  onSetBalance: (mode: TeamBalanceMode) => void
  onSetCaptainMode: (mode: CaptainMode) => void
  onSetCaptainId: (id: string) => void
  onSetConstraints: (rules: PairRule[]) => void
  onGenerate: () => void
}

export function SetupPanel({
  players,
  activeCount,
  teams,
  mode,
  size,
  teamNames,
  teamColors,
  balance,
  captainMode,
  captainId,
  constraints,
  onSetTeams,
  onSetMode,
  onSetSize,
  onSetTeamNames,
  onSetTeamColors,
  onSetBalance,
  onSetCaptainMode,
  onSetCaptainId,
  onSetConstraints,
  onGenerate,
}: SetupPanelProps) {
  const [playerA, setPlayerA] = useState('')
  const [playerB, setPlayerB] = useState('')
  const [ruleType, setRuleType] = useState<'apart' | 'together'>('apart')

  const totalCapacity = mode === 'custom' ? teams * size : activeCount
  const unassignedCount = Math.max(0, activeCount - totalCapacity)
  const shortageCount = Math.max(0, totalCapacity - activeCount)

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

  const cycleTeamColor = (idx: number) => {
    const current = getKitPalette(teamColors[idx], idx)
    const curIndex = KIT_PALETTES.findIndex((k) => k.id === current.id)
    const nextKit = KIT_PALETTES[(curIndex + 1) % KIT_PALETTES.length]
    const next = Array.from({ length: teams }, (_, i) =>
      i === idx ? nextKit.id : teamColors[i] ?? KIT_PALETTES[i % KIT_PALETTES.length].id,
    )
    onSetTeamColors(next)
  }

  const activePlayers = players.filter((p) => p.active !== false)
  const playerMap = new Map(players.map((p) => [p.id, p.name]))

  return (
    <section className="panel setup-panel">
      <div className="panel-heading">
        <div>
          <span className="step">02 · MATCH CONFIG</span>
          <h2>Team setup</h2>
        </div>
      </div>

      <div className="setup-row-two">
        <div className="field">
          <label htmlFor="team-count-input">Teams</label>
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

        <div className="field">
          <label htmlFor="balance-mode-select">Balance engine</label>
          <select
            id="balance-mode-select"
            className="setup-select"
            value={balance}
            onChange={(e) => onSetBalance(e.target.value as TeamBalanceMode)}
          >
            <option value="balanced">Skill + Positions</option>
            <option value="quality">Skill points only</option>
            <option value="random">Pure random</option>
          </select>
        </div>
      </div>

      <fieldset className="mode-field">
        <legend>Distribution</legend>
        <div className="mode-grid">
          <label className={`radio-card ${mode === 'auto' ? 'selected' : ''}`}>
            <input
              type="radio"
              name="distribution"
              checked={mode === 'auto'}
              onChange={() => onSetMode('auto')}
            />
            <span>
              <strong>Auto split</strong>
              <small>All {activeCount} active players</small>
            </span>
          </label>
          <label className={`radio-card ${mode === 'custom' ? 'selected' : ''}`}>
            <input
              type="radio"
              name="distribution"
              checked={mode === 'custom'}
              onChange={() => onSetMode('custom')}
            />
            <span>
              <strong>Fixed size</strong>
              <small>Extras go to subs bench</small>
            </span>
          </label>
        </div>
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
            <p>
              {unassignedCount} active player{unassignedCount === 1 ? '' : 's'} will start on the
              subs bench.
            </p>
          )}
          {shortageCount > 0 && activeCount > 0 && (
            <p>
              {shortageCount} slot{shortageCount === 1 ? '' : 's'} short of {totalCapacity} —
              teams will split {activeCount} players.
            </p>
          )}
        </div>
      )}

      <div className="field team-names-wrap">
        <div className="team-names-header">
          <label>
            Team names &amp; kits <small>(tap color dot)</small>
          </label>
          <button type="button" className="text-link-btn" onClick={applyPresetNames}>
            Fill presets
          </button>
        </div>
        <div className="team-names">
          {Array.from({ length: teams }, (_, idx) => {
            const kit = getKitPalette(teamColors[idx], idx)
            return (
              <div className="team-name-chip" key={idx}>
                <button
                  type="button"
                  className="kit-color-btn"
                  style={{ backgroundColor: kit.hex }}
                  title={`Kit color: ${kit.label} (tap to change)`}
                  aria-label={`Change Team ${idx + 1} kit color`}
                  onClick={() => cycleTeamColor(idx)}
                />
                <input
                  aria-label={`Team ${idx + 1} name`}
                  placeholder={`Team ${idx + 1}`}
                  value={teamNames[idx] ?? ''}
                  onChange={(event) => {
                    const next = [...teamNames]
                    next[idx] = event.target.value
                    onSetTeamNames(next)
                  }}
                />
              </div>
            )
          })}
        </div>
      </div>

      <fieldset className="captain-field">
        <legend>Captain</legend>
        <div className="captain-grid">
          {(
            [
              { value: 'none', label: 'No captain' },
              { value: 'before', label: 'Pick before' },
              { value: 'after', label: 'Pick after' },
              { value: 'random', label: 'Random' },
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
            {activePlayers.map((item) => (
              <option key={item.id} value={item.id}>
                {item.name}
              </option>
            ))}
          </select>
        )}
      </fieldset>

      {activePlayers.length >= 2 && (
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
              {activePlayers.map((p) => (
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
              <option value="apart">Apart</option>
              <option value="together">Together</option>
            </select>
            <select
              aria-label="Second player for pair rule"
              value={playerB}
              onChange={(e) => setPlayerB(e.target.value)}
            >
              <option value="">Player B</option>
              {activePlayers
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

      <div className="setup-generate-bar">
        <button
          type="button"
          className="primary-cta full-cta"
          disabled={activeCount < teams}
          onClick={onGenerate}
        >
          {activeCount < teams
            ? `Need ${teams - activeCount} more active player${teams - activeCount === 1 ? '' : 's'}`
            : `Generate ${teams} Fair Teams (${activeCount} players)`}{' '}
          <span>⚡</span>
        </button>
      </div>
    </section>
  )
}
