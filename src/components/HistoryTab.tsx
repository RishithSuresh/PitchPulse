import { useMemo, useRef, useState } from 'react'
import type { ChangeEvent } from 'react'
import type { MatchHistory } from '../utils/storage'
import { exportBackupJson, importBackupJson } from '../utils/storage'

interface HistoryTabProps {
  history: MatchHistory[]
  onRestore: (entry: MatchHistory, rematch?: boolean) => void
  onRemove: (id: string) => void
  onClear: () => void
  onReloadBackup: () => void
}

export function HistoryTab({
  history,
  onRestore,
  onRemove,
  onClear,
  onReloadBackup,
}: HistoryTabProps) {
  const [search, setSearch] = useState('')
  const [expandedId, setExpandedId] = useState<string | null>(null)
  const [backupMsg, setBackupMsg] = useState('')
  const fileInputRef = useRef<HTMLInputElement | null>(null)

  const filtered = useMemo(
    () =>
      history.filter((entry) =>
        entry.name.toLowerCase().includes(search.toLowerCase()),
      ),
    [history, search],
  )

  const stats = useMemo(() => {
    const appearances = new Map<string, number>()
    const goals = new Map<string, number>()
    let totalGoals = 0

    history.forEach((match) => {
      match.players.forEach((p) => {
        const key = p.name.trim()
        appearances.set(key, (appearances.get(key) ?? 0) + 1)
      })
      match.events?.forEach((ev) => {
        if (ev.type === 'goal') {
          totalGoals += 1
          if (ev.playerName) {
            goals.set(ev.playerName, (goals.get(ev.playerName) ?? 0) + 1)
          }
        }
      })
    })

    const topAppearances = [...appearances.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5)
    const topScorers = [...goals.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5)

    return {
      matchesCount: history.length,
      totalGoals,
      topAppearances,
      topScorers,
    }
  }, [history])

  const handleExport = () => {
    const json = exportBackupJson()
    const blob = new Blob([json], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `kicksplit-backup-${new Date().toISOString().slice(0, 10)}.json`
    a.click()
    URL.revokeObjectURL(url)
    setBackupMsg('Backup JSON downloaded.')
  }

  const handleImport = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    try {
      const text = await file.text()
      importBackupJson(text)
      onReloadBackup()
      setBackupMsg('Backup restored successfully.')
    } catch {
      setBackupMsg('Could not read that backup file.')
    } finally {
      e.target.value = ''
    }
  }

  return (
    <section className="history-view">
      <div className="history-heading">
        <div>
          <div className="eyebrow">MATCH DAY / ARCHIVE &amp; STATS</div>
          <h1>Your recent draws.</h1>
          <p>Revisit team sheets, track season scorers, or run back a rematch.</p>
        </div>
        <div className="history-top-actions">
          <button type="button" className="secondary-button" onClick={handleExport}>
            Export backup
          </button>
          <button
            type="button"
            className="secondary-button"
            onClick={() => fileInputRef.current?.click()}
          >
            Import backup
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="application/json"
            className="sr-only"
            onChange={handleImport}
          />
          {history.length > 0 && (
            <button
              type="button"
              className="clear-button"
              onClick={() => {
                if (window.confirm('Clear all match history?')) onClear()
              }}
            >
              Clear history
            </button>
          )}
        </div>
      </div>

      {backupMsg && <p className="status">{backupMsg}</p>}

      {history.length > 0 && (
        <div className="stats-banner">
          <div className="stat-box">
            <span className="step">MATCHES</span>
            <strong>{stats.matchesCount}</strong>
          </div>
          <div className="stat-box">
            <span className="step">GOALS LOGGED</span>
            <strong>{stats.totalGoals}</strong>
          </div>
          {stats.topAppearances.length > 0 && (
            <div className="stat-box stat-wide">
              <span className="step">MOST APPEARANCES</span>
              <p>
                {stats.topAppearances
                  .map(([playerName, count]) => `${playerName} (${count})`)
                  .join(' · ')}
              </p>
            </div>
          )}
          {stats.topScorers.length > 0 && (
            <div className="stat-box stat-wide">
              <span className="step">TOP SCORERS</span>
              <p>
                {stats.topScorers
                  .map(([playerName, count]) => `${playerName} (${count}⚽)`)
                  .join(' · ')}
              </p>
            </div>
          )}
        </div>
      )}

      {history.length > 2 && (
        <div className="history-search">
          <input
            aria-label="Search match history"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search saved matches..."
          />
        </div>
      )}

      {history.length === 0 ? (
        <div className="history-empty">
          <span>◷</span>
          <strong>No saved matches yet</strong>
          <p>Generate teams and they will appear here automatically.</p>
        </div>
      ) : (
        <div className="history-list">
          {filtered.map((entry) => {
            const isExpanded = expandedId === entry.id
            const scoreSummary = entry.scores
              ? entry.result.teams
                  .map((t) => `${t.name} ${entry.scores?.[t.id] ?? 0}`)
                  .join(' — ')
              : ''
            return (
              <article className="history-card-wrap" key={entry.id}>
                <div className="history-card">
                  <div>
                    <span className="history-date">
                      {entry.matchDate || new Date(entry.date).toLocaleDateString()}
                    </span>
                    <h2>{entry.name}</h2>
                    <p>
                      {entry.playerCount} players · {entry.teamCount} teams
                      {scoreSummary ? ` · Final: ${scoreSummary}` : ''}
                    </p>
                  </div>
                  <div className="history-actions">
                    <button
                      type="button"
                      onClick={() => setExpandedId(isExpanded ? null : entry.id)}
                    >
                      {isExpanded ? 'Hide' : 'View'}
                    </button>
                    <button type="button" onClick={() => onRestore(entry, false)}>
                      Restore
                    </button>
                    <button type="button" onClick={() => onRestore(entry, true)}>
                      Rematch
                    </button>
                    <button
                      type="button"
                      aria-label={`Delete ${entry.name}`}
                      onClick={() => onRemove(entry.id)}
                    >
                      ×
                    </button>
                  </div>
                </div>
                {isExpanded && (
                  <div className="history-details">
                    <div className="history-teams-grid">
                      {entry.result.teams.map((team) => (
                        <div key={team.id} className="history-team-mini">
                          <strong>
                            {team.name}
                            {entry.scores ? ` (${entry.scores[team.id] ?? 0})` : ''}
                          </strong>
                          <span>{team.players.map((p) => p.name).join(', ')}</span>
                        </div>
                      ))}
                    </div>
                    {entry.events && entry.events.length > 0 && (
                      <div className="history-events-line">
                        Goals:{' '}
                        {entry.events
                          .map(
                            (ev) =>
                              `${ev.minute}' ${ev.playerName || ev.teamName}`,
                          )
                          .join(' · ')}
                      </div>
                    )}
                  </div>
                )}
              </article>
            )
          })}
        </div>
      )}
    </section>
  )
}
