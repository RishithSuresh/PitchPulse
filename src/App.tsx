import { useEffect, useMemo, useState } from 'react'
import './App.css'
import { HistoryTab } from './components/HistoryTab'
import { ResultsSection } from './components/ResultsSection'
import { RosterPanel } from './components/RosterPanel'
import { SetupPanel } from './components/SetupPanel'
import { TimerTab } from './components/TimerTab'
import type {
  CaptainMode,
  DistributionMode,
  GeneratedResult,
  MatchEvent,
  PairRule,
  Player,
  SavedSquad,
  TeamBalanceMode,
} from './types'
import { generateTeams } from './utils/randomize'
import {
  clearHistory,
  clearState,
  decodeSharePayload,
  loadHistory,
  loadSquads,
  loadState,
  removeHistory,
  removeSquad,
  saveHistory,
  saveSquad,
  saveState,
  updateHistoryEntry,
  type MatchHistory,
  type SharedDrawPayload,
} from './utils/storage'

const saved = loadState()

function getSharedDrawFromHash(): SharedDrawPayload | null {
  if (typeof window === 'undefined') return null
  const hash = window.location.hash
  if (!hash.startsWith('#draw=')) return null
  return decodeSharePayload(hash.slice('#draw='.length))
}

function hydratePlayers(raw?: Player[]): Player[] {
  if (!raw) return []
  return raw.map((item) => ({
    ...item,
    rating:
      item.rating == null
        ? (item.quality ?? 3) * 2
        : item.rating > 10
          ? item.rating / 10
          : item.rating,
  }))
}

function App() {
  const [sharedBanner, setSharedBanner] = useState<SharedDrawPayload | null>(
    getSharedDrawFromHash,
  )
  const [players, setPlayers] = useState<Player[]>(() => hydratePlayers(saved?.players))
  const [message, setMessage] = useState('')
  const [teams, setTeams] = useState(saved?.teamCount ?? 2)
  const [mode, setMode] = useState<DistributionMode>(saved?.mode ?? 'auto')
  const [size, setSize] = useState(saved?.playersPerTeam ?? 5)
  const [teamNames, setTeamNames] = useState<string[]>(saved?.teamNames ?? ['', ''])
  const [balance, setBalance] = useState<TeamBalanceMode>(
    saved?.balanceMode ?? 'balanced',
  )
  const [matchName, setMatchName] = useState(
    () => sharedBanner?.matchName ?? saved?.matchName ?? '',
  )
  const [matchDate, setMatchDate] = useState(
    () => sharedBanner?.matchDate ?? saved?.matchDate ?? '',
  )
  const [captainMode, setCaptainMode] = useState<CaptainMode>(
    saved?.captainMode ?? 'none',
  )
  const [captainId, setCaptainId] = useState(
    () => sharedBanner?.captainId ?? saved?.captainId ?? '',
  )
  const [constraints, setConstraints] = useState<PairRule[]>(saved?.constraints ?? [])
  const [result, setResult] = useState<GeneratedResult | null>(
    () => sharedBanner?.result ?? null,
  )
  const [activeHistoryId, setActiveHistoryId] = useState<string | null>(null)
  const [tab, setTab] = useState<'match' | 'timer' | 'history'>('match')
  const [history, setHistory] = useState<MatchHistory[]>(loadHistory)
  const [squads, setSquads] = useState<SavedSquad[]>(loadSquads)
  const [minutes, setMinutes] = useState(saved?.timerMinutes ?? 90)
  const [soundEnabled, setSoundEnabled] = useState(saved?.soundEnabled ?? true)

  useEffect(() => {
    saveState({
      players,
      teamCount: teams,
      mode,
      playersPerTeam: size,
      teamNames,
      balanceMode: balance,
      matchName,
      matchDate,
      captainMode,
      captainId,
      timerMinutes: minutes,
      constraints,
      soundEnabled,
    })
  }, [
    players,
    teams,
    mode,
    size,
    teamNames,
    balance,
    matchName,
    matchDate,
    captainMode,
    captainId,
    minutes,
    constraints,
    soundEnabled,
  ])

  const handleSetTeams = (count: number) => {
    setTeams(count)
    setTeamNames((prev) =>
      Array.from({ length: count }, (_, idx) => prev[idx] ?? ''),
    )
  }

  const runDraw = (
    roster: Player[],
    overrideName?: string,
    overrideTeams?: number,
  ) => {
    const teamCount = overrideTeams ?? teams
    if (roster.length < teamCount) {
      setMessage(`You need at least ${teamCount} players.`)
      return
    }
    if (captainMode === 'before' && !captainId) {
      setMessage('Choose a captain before randomizing.')
      return
    }

    const generated = generateTeams(
      roster,
      teamCount,
      mode,
      size,
      teamNames,
      Math.random,
      balance,
      constraints,
    )

    let nextCaptainId = captainId
    if (captainMode === 'none') {
      nextCaptainId = ''
      setCaptainId('')
    } else if (captainMode === 'after') {
      nextCaptainId = ''
      setCaptainId('')
    } else if (captainMode === 'random') {
      const assigned = generated.teams.flatMap((t) => t.players)
      const pick = assigned[Math.floor(Math.random() * assigned.length)]
      nextCaptainId = pick?.id ?? ''
      setCaptainId(nextCaptainId)
    } else if (captainMode === 'per-team') {
      nextCaptainId = ''
      setCaptainId('')
      generated.teams.forEach((team) => {
        if (team.players.length > 0) {
          team.captainId =
            team.players[Math.floor(Math.random() * team.players.length)].id
        }
      })
    }

    setResult(generated)
    const entry: MatchHistory = {
      id: crypto.randomUUID(),
      name:
        (overrideName ?? matchName).trim() ||
        `Match ${new Date().toLocaleDateString()}`,
      matchDate: matchDate || undefined,
      date: new Date().toISOString(),
      playerCount: roster.length,
      teamCount,
      balanceMode: balance,
      captainId: nextCaptainId || undefined,
      result: generated,
      players: roster,
    }
    saveHistory(entry)
    setActiveHistoryId(entry.id)
    setHistory(loadHistory())
    setMessage('Teams generated and saved to history.')
  }

  const handleSaveSquad = (name: string) => {
    const next = saveSquad({
      id: crypto.randomUUID(),
      name,
      updatedAt: new Date().toISOString(),
      players,
    })
    setSquads(next)
    setMessage(`Saved squad "${name}".`)
  }

  const handleLoadSquad = (squad: SavedSquad, loadMode: 'replace' | 'merge') => {
    if (loadMode === 'replace') {
      const cloned = squad.players.map((p) => ({ ...p, id: crypto.randomUUID() }))
      setPlayers(cloned)
      setMessage(`Loaded squad "${squad.name}" (${cloned.length} players).`)
      return
    }
    const existing = new Set(players.map((p) => p.name.toLowerCase()))
    const additions = squad.players
      .filter((p) => !existing.has(p.name.toLowerCase()))
      .map((p) => ({ ...p, id: crypto.randomUUID() }))
    setPlayers((cur) => [...cur, ...additions])
    setMessage(`Merged ${additions.length} players from "${squad.name}".`)
  }

  const handleSaveMatchResult = (
    scores: Record<string, number>,
    events: MatchEvent[],
  ) => {
    if (activeHistoryId) {
      const target = history.find((h) => h.id === activeHistoryId)
      if (target) {
        const updated = updateHistoryEntry({ ...target, scores, events })
        setHistory(updated)
        return
      }
    }
    if (result) {
      const entry: MatchHistory = {
        id: crypto.randomUUID(),
        name: matchName.trim() || `Match ${new Date().toLocaleDateString()}`,
        matchDate: matchDate || undefined,
        date: new Date().toISOString(),
        playerCount: players.length || result.teams.reduce((s, t) => s + t.players.length, 0),
        teamCount: result.teams.length,
        balanceMode: balance,
        captainId: captainId || undefined,
        scores,
        events,
        result,
        players,
      }
      saveHistory(entry)
      setActiveHistoryId(entry.id)
      setHistory(loadHistory())
    }
  }

  const handleRestore = (entry: MatchHistory, rematch = false) => {
    const restoredPlayers = hydratePlayers(entry.players)
    setPlayers(restoredPlayers)
    setMatchName(entry.name)
    setMatchDate(entry.matchDate ?? '')
    setTeams(entry.teamCount)
    setTeamNames(entry.result.teams.map((t) => t.name))
    setTab('match')
    if (rematch) {
      runDraw(restoredPlayers, entry.name, entry.teamCount)
      setMessage(`Rematch generated for ${entry.name}!`)
    } else {
      setResult(entry.result)
      setActiveHistoryId(entry.id)
      if (entry.captainId) setCaptainId(entry.captainId)
      setMessage(`${entry.name} restored.`)
    }
  }

  const reset = () => {
    if (!window.confirm('Start a new match and clear this roster?')) return
    clearState()
    setPlayers([])
    setTeamNames(['', ''])
    setConstraints([])
    setCaptainId('')
    setResult(null)
    setActiveHistoryId(null)
    setMessage('New match started.')
  }

  const importSharedDraw = () => {
    if (!sharedBanner) return
    const importedPlayers = sharedBanner.result.teams
      .flatMap((t) => t.players)
      .concat(sharedBanner.result.unassigned)
    setPlayers(importedPlayers)
    setTeams(sharedBanner.result.teams.length)
    setTeamNames(sharedBanner.result.teams.map((t) => t.name))
    setResult(sharedBanner.result)
    setMatchName(sharedBanner.matchName)
    setMatchDate(sharedBanner.matchDate)
    setCaptainId(sharedBanner.captainId)
    window.history.replaceState(null, '', window.location.pathname)
    setSharedBanner(null)
    setMessage('Shared draw imported to your roster.')
  }

  const distribution = useMemo(
    () =>
      mode === 'custom'
        ? `${size} per team`
        : players.length
          ? `${Math.ceil(players.length / teams)} vs ${Math.floor(players.length / teams)}`
          : `${teams} balanced sides`,
    [mode, players.length, size, teams],
  )

  return (
    <div className="app-shell">
      <header className="topbar">
        <a className="brand" href="/">
          <span className="brand-mark">⚽</span>
          <span>
            <strong>KickSplit</strong>
            <small>Football team randomizer</small>
          </span>
        </a>
        <div className="topbar-actions">
          <button type="button" className="text-button" onClick={reset}>
            Start new match
          </button>
        </div>
      </header>

      <main>
        <nav className="app-tabs" aria-label="App sections">
          <button
            type="button"
            className={tab === 'match' ? 'active' : ''}
            onClick={() => setTab('match')}
          >
            Team builder
          </button>
          <button
            type="button"
            className={tab === 'timer' ? 'active' : ''}
            onClick={() => setTab('timer')}
          >
            Match timer &amp; score
          </button>
          <button
            type="button"
            className={tab === 'history' ? 'active' : ''}
            onClick={() => setTab('history')}
          >
            Match history{' '}
            {history.length > 0 && <span className="tab-count">{history.length}</span>}
          </button>
        </nav>

        {sharedBanner && (
          <div className="shared-banner">
            <div>
              <strong>Viewing shared match draw: {sharedBanner.matchName}</strong>
              <p>Import these teams into your active roster or dismiss.</p>
            </div>
            <div className="shared-banner-actions">
              <button type="button" className="primary-small" onClick={importSharedDraw}>
                Import to roster
              </button>
              <button
                type="button"
                className="secondary-button"
                onClick={() => {
                  window.history.replaceState(null, '', window.location.pathname)
                  setSharedBanner(null)
                }}
              >
                Dismiss
              </button>
            </div>
          </div>
        )}

        {tab === 'timer' && (
          <TimerTab
            minutes={minutes}
            soundEnabled={soundEnabled}
            result={result}
            matchName={matchName}
            onSetMinutes={setMinutes}
            onSetSoundEnabled={setSoundEnabled}
            onSaveMatchResult={handleSaveMatchResult}
          />
        )}

        {tab === 'history' && (
          <HistoryTab
            history={history}
            onRestore={handleRestore}
            onRemove={(id) => {
              removeHistory(id)
              setHistory(loadHistory())
            }}
            onClear={() => {
              clearHistory()
              setHistory([])
            }}
            onReloadBackup={() => {
              setHistory(loadHistory())
              setSquads(loadSquads())
              const reloaded = loadState()
              if (reloaded) {
                setPlayers(hydratePlayers(reloaded.players))
                setTeams(reloaded.teamCount)
                setMode(reloaded.mode)
                setSize(reloaded.playersPerTeam)
                setTeamNames(reloaded.teamNames)
                setMatchName(reloaded.matchName ?? '')
                setMatchDate(reloaded.matchDate ?? '')
              }
            }}
          />
        )}

        {tab === 'match' && (
          <>
            <section className="intro">
              <div className="eyebrow">MATCH DAY / QUICK SETUP</div>
              <h1>
                Fair teams.
                <br />
                <em>Fast setup.</em>
              </h1>
              <p>
                Add who showed up, tag positions or points, and generate balanced match-day
                squads in seconds.
              </p>
            </section>

            <section className="session-bar">
              <div className="session-label">
                <span className="step">SESSION</span>
                <strong>{matchName || 'Untitled match'}</strong>
                <small>{matchDate || 'Add a name and date'}</small>
              </div>
              <div className="session-fields">
                <input
                  aria-label="Match name"
                  value={matchName}
                  onChange={(event) => setMatchName(event.target.value)}
                  placeholder="Match name"
                />
                <input
                  aria-label="Match date"
                  type="date"
                  value={matchDate}
                  onChange={(event) => setMatchDate(event.target.value)}
                />
              </div>
            </section>

            <div className="workspace">
              <RosterPanel
                players={players}
                squads={squads}
                message={message}
                onSetPlayers={setPlayers}
                onSetMessage={setMessage}
                onSaveSquad={handleSaveSquad}
                onLoadSquad={handleLoadSquad}
                onDeleteSquad={(id) => setSquads(removeSquad(id))}
              />
              <SetupPanel
                players={players}
                teams={teams}
                mode={mode}
                size={size}
                teamNames={teamNames}
                captainMode={captainMode}
                captainId={captainId}
                constraints={constraints}
                onSetTeams={handleSetTeams}
                onSetMode={setMode}
                onSetSize={setSize}
                onSetTeamNames={setTeamNames}
                onSetCaptainMode={setCaptainMode}
                onSetCaptainId={setCaptainId}
                onSetConstraints={setConstraints}
              />
            </div>

            <section className="cta-section">
              <div>
                <span className="step">03</span>
                <h2>Ready to play?</h2>
                <p>
                  {players.length} players · {teams} teams · {distribution}
                </p>
              </div>
              <div className="cta-controls">
                <select
                  value={balance}
                  onChange={(event) => setBalance(event.target.value as TeamBalanceMode)}
                  aria-label="Team randomizer mode"
                >
                  <option value="balanced">Balance points &amp; positions</option>
                  <option value="quality">Balance by points</option>
                  <option value="random">Pure random</option>
                </select>
                <button
                  type="button"
                  className="primary-cta"
                  disabled={players.length < teams}
                  onClick={() => runDraw(players)}
                >
                  Randomize teams <span>↗</span>
                </button>
              </div>
            </section>

            {result && (
              <ResultsSection
                result={result}
                players={players}
                matchName={matchName}
                matchDate={matchDate}
                captainMode={captainMode}
                captainId={captainId}
                onSetCaptainId={setCaptainId}
                onUpdateResult={(next) => setResult(next)}
                onReroll={() => runDraw(players)}
                onStartTimer={() => setTab('timer')}
              />
            )}
          </>
        )}
      </main>

      <footer>
        <span>KickSplit</span>
        <span>Made for the players who showed up.</span>
      </footer>
    </div>
  )
}

export default App
