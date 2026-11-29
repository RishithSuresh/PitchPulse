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
import { KIT_PALETTES } from './utils/kits'
import { generateTeams } from './utils/randomize'
import {
  clearHistory,
  clearState,
  decodeSharePayload,
  loadHistory,
  loadSquads,
  loadState,
  loadTheme,
  removeHistory,
  removeSquad,
  saveHistory,
  saveSquad,
  saveState,
  saveTheme,
  updateHistoryEntry,
  type MatchHistory,
  type SharedDrawPayload,
  type ThemeMode,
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
    active: item.active !== false,
    rating:
      item.rating == null
        ? (item.quality ?? 3) * 2
        : item.rating > 10
          ? item.rating / 10
          : item.rating,
  }))
}

const QUICK_FORMATS = [
  { label: '5v5', teams: 2, mode: 'custom' as const, size: 5 },
  { label: '6v6', teams: 2, mode: 'custom' as const, size: 6 },
  { label: '7v7', teams: 2, mode: 'custom' as const, size: 7 },
  { label: '3-Team Rotator', teams: 3, mode: 'auto' as const, size: 5 },
  { label: 'Auto Split', teams: 2, mode: 'auto' as const, size: 5 },
]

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
  const [teamColors, setTeamColors] = useState<string[]>(
    saved?.teamColors ?? ['emerald', 'orange'],
  )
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
  const [theme, setTheme] = useState<ThemeMode>(loadTheme)

  useEffect(() => {
    document.documentElement.dataset.theme = theme
    saveTheme(theme)
    const meta = document.querySelector('meta[name="theme-color"]')
    if (meta) {
      meta.setAttribute('content', theme === 'dark' ? '#0b1117' : '#093d28')
    }
  }, [theme])

  useEffect(() => {
    saveState({
      players,
      teamCount: teams,
      mode,
      playersPerTeam: size,
      teamNames,
      teamColors,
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
    teamColors,
    balance,
    matchName,
    matchDate,
    captainMode,
    captainId,
    minutes,
    constraints,
    soundEnabled,
  ])

  const activePlayers = useMemo(
    () => players.filter((p) => p.active !== false),
    [players],
  )

  const handleSetTeams = (count: number) => {
    setTeams(count)
    setTeamNames((prev) =>
      Array.from({ length: count }, (_, idx) => prev[idx] ?? ''),
    )
    setTeamColors((prev) =>
      Array.from(
        { length: count },
        (_, idx) => prev[idx] ?? KIT_PALETTES[idx % KIT_PALETTES.length].id,
      ),
    )
  }

  const runDraw = (
    roster: Player[],
    overrideName?: string,
    overrideTeams?: number,
  ) => {
    const pool = roster.filter((p) => p.active !== false)
    const teamCount = overrideTeams ?? teams
    if (pool.length < teamCount) {
      setMessage(`You need at least ${teamCount} active players.`)
      return
    }
    if (captainMode === 'before' && !pool.some((p) => p.id === captainId)) {
      setMessage('Choose an active captain before randomizing.')
      return
    }

    const generated = generateTeams(
      pool,
      teamCount,
      mode,
      size,
      teamNames,
      Math.random,
      balance,
      constraints,
    )

    generated.teams.forEach((team, idx) => {
      team.color = teamColors[idx] ?? KIT_PALETTES[idx % KIT_PALETTES.length].id
    })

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
      playerCount: pool.length,
      teamCount,
      balanceMode: balance,
      captainId: nextCaptainId || undefined,
      result: generated,
      players: pool,
    }
    saveHistory(entry)
    setActiveHistoryId(entry.id)
    setHistory(loadHistory())
    setMessage('Teams generated and saved to history.')

    window.requestAnimationFrame(() => {
      document
        .getElementById('match-results')
        ?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    })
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
      const cloned = squad.players.map((p) => ({
        ...p,
        active: p.active !== false,
        id: crypto.randomUUID(),
      }))
      setPlayers(cloned)
      setMessage(`Loaded squad "${squad.name}" (${cloned.length} players).`)
      return
    }
    const existing = new Set(players.map((p) => p.name.toLowerCase()))
    const additions = squad.players
      .filter((p) => !existing.has(p.name.toLowerCase()))
      .map((p) => ({ ...p, active: true, id: crypto.randomUUID() }))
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
        playerCount:
          activePlayers.length ||
          result.teams.reduce((s, t) => s + t.players.length, 0),
        teamCount: result.teams.length,
        balanceMode: balance,
        captainId: captainId || undefined,
        scores,
        events,
        result,
        players: activePlayers,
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
    handleSetTeams(entry.teamCount)
    setTeamNames(entry.result.teams.map((t) => t.name))
    setTeamColors(
      entry.result.teams.map(
        (t, idx) => t.color ?? KIT_PALETTES[idx % KIT_PALETTES.length].id,
      ),
    )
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
    setTeamColors(['emerald', 'orange'])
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
      .map((p) => ({ ...p, active: true }))
    setPlayers(importedPlayers)
    handleSetTeams(sharedBanner.result.teams.length)
    setTeamNames(sharedBanner.result.teams.map((t) => t.name))
    setResult(sharedBanner.result)
    setMatchName(sharedBanner.matchName)
    setMatchDate(sharedBanner.matchDate)
    setCaptainId(sharedBanner.captainId)
    window.history.replaceState(null, '', window.location.pathname)
    setSharedBanner(null)
    setMessage('Shared draw imported to your roster.')
  }

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="topbar-inner">
          <a className="brand" href="/">
            <span className="brand-mark">⚽</span>
            <span>
              <strong>KickSplit</strong>
              <small>Match-Day Team Organizer</small>
            </span>
          </a>

          <nav className="app-tabs" aria-label="App sections">
            <button
              type="button"
              className={tab === 'match' ? 'active' : ''}
              onClick={() => setTab('match')}
            >
              Team Builder
            </button>
            <button
              type="button"
              className={tab === 'timer' ? 'active' : ''}
              onClick={() => setTab('timer')}
            >
              Live Match
            </button>
            <button
              type="button"
              className={tab === 'history' ? 'active' : ''}
              onClick={() => setTab('history')}
            >
              History{' '}
              {history.length > 0 && <span className="tab-count">{history.length}</span>}
            </button>
          </nav>

          <div className="topbar-controls">
            <button
              type="button"
              className="theme-toggle"
              aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`}
              onClick={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
              title={`Switch to ${theme === 'dark' ? 'Daylight Light' : 'Floodlight Dark'} mode`}
            >
              {theme === 'dark' ? '☀️ Light' : '🌙 Dark'}
            </button>
            <button type="button" className="text-button" onClick={reset}>
              New match
            </button>
          </div>
        </div>
      </header>

      <main>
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
            <section className="hero-command">
              <div className="hero-copy">
                <span className="hero-badge">⚡ PICKUP &amp; LEAGUE ORGANIZER</span>
                <h1>
                  Build fair teams in <em>seconds.</em>
                </h1>
                <p>
                  Toggle who showed up, balance by skill &amp; positions, visualize on the pitch,
                  and share straight to WhatsApp.
                </p>
              </div>
              <div className="hero-session-card">
                <div className="session-inputs">
                  <input
                    aria-label="Match name"
                    value={matchName}
                    onChange={(event) => setMatchName(event.target.value)}
                    placeholder="Match title (e.g. Thursday 7v7)"
                  />
                  <input
                    aria-label="Match date"
                    type="date"
                    value={matchDate}
                    onChange={(event) => setMatchDate(event.target.value)}
                  />
                </div>
                <div className="format-chips">
                  <span>Quick format:</span>
                  {QUICK_FORMATS.map((fmt) => {
                    const active =
                      teams === fmt.teams &&
                      mode === fmt.mode &&
                      (fmt.mode === 'auto' || size === fmt.size)
                    return (
                      <button
                        type="button"
                        key={fmt.label}
                        className={`format-chip ${active ? 'active' : ''}`}
                        onClick={() => {
                          handleSetTeams(fmt.teams)
                          setMode(fmt.mode)
                          setSize(fmt.size)
                        }}
                      >
                        {fmt.label}
                      </button>
                    )
                  })}
                </div>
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
                activeCount={activePlayers.length}
                teams={teams}
                mode={mode}
                size={size}
                teamNames={teamNames}
                teamColors={teamColors}
                balance={balance}
                captainMode={captainMode}
                captainId={captainId}
                constraints={constraints}
                onSetTeams={handleSetTeams}
                onSetMode={setMode}
                onSetSize={setSize}
                onSetTeamNames={setTeamNames}
                onSetTeamColors={setTeamColors}
                onSetBalance={setBalance}
                onSetCaptainMode={setCaptainMode}
                onSetCaptainId={setCaptainId}
                onSetConstraints={setConstraints}
                onGenerate={() => runDraw(players)}
              />
            </div>

            {result && (
              <ResultsSection
                result={result}
                players={activePlayers}
                matchName={matchName}
                matchDate={matchDate}
                captainMode={captainMode}
                captainId={captainId}
                theme={theme}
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
        <span>Built for match day · Works offline in your browser</span>
      </footer>
    </div>
  )
}

export default App
