# KickSplit

A fast, mobile-first football team randomizer and match-day companion for creating fair teams from the players who showed up.

## Features

- **Smart Roster Management**: Add, edit, search, sort, and bulk-paste player lists (supports numbered lists plus inline ratings & positions like `1. Alex 8.5 GK`), or load a sample 10-player squad.
- **Saved Squads**: Save regular player groups (e.g., Thursday 5-a-side) and load or merge them in one tap.
- **Positions & 0.0–10.0 Ratings**: Tag `GK`, `DEF`, `MID`, `FWD` positions alongside decimal skill ratings with automatic tier insights.
- **3 Balancing Engines + Pair Rules**:
  - **Balance points & positions**: Distributes goalkeepers and outfield positions evenly while optimizing team rating spread.
  - **Balance by points**: Greedy + local-swap optimization to minimize rating spread.
  - **Pure random**: Fisher-Yates shuffle.
  - **Keep apart / Play together** rules for specific player pairs.
- **Post-Draw Control**: Fairness score & spread indicator, interactive tap-to-swap players across teams and subs bench, custom team names, and 5 captain modes (including one per team or pick after draw).
- **Share & Export**: Copy WhatsApp-ready lineups, generate shareable `#draw=...` URL links, download high-DPI PNG team sheets, use native share, or print.
- **Match Timer & Live Scoreboard**: Countdown (with half-time pause option) or stopwatch, Web Audio referee whistle & goal chimes, live team scoreboard with goal scorer tagging, and saving final scores to history.
- **Match History & Season Stats**: Searchable archive with expandable team sheets, rematch button, top scorers & appearance leaderboards, and JSON backup export/import.

## Tech stack

React, TypeScript, Vite, and plain CSS. No backend, account, or environment variables are required. All squads, settings, and match history are stored locally in the browser.

## Local setup

```bash
npm install
npm run dev
```

Verification & production build:

```bash
npm run lint
npm test
npm run build
```

## Structure

- `src/App.tsx` - top-level workflow, state coordination, and shared link hydration
- `src/components/RosterPanel.tsx` - roster input, saved squads, sorting, and player editing
- `src/components/SetupPanel.tsx` - team counts, distribution mode, custom names, captains, and pair rules
- `src/components/ResultsSection.tsx` - fairness stats, tap-to-swap, subs bench, and export/share actions
- `src/components/TimerTab.tsx` - match clock, audio whistle, live scoreboard, and match timeline
- `src/components/HistoryTab.tsx` - match archive, season leaderboards, and JSON backup import/export
- `src/utils/randomize.ts` - Fisher-Yates shuffle, position & rating swap optimizer, and smart bulk parser
- `src/utils/share.ts` - formatted text & Canvas PNG team sheet generator
- `src/utils/storage.ts` - localStorage persistence, backup JSON, and URL hash sharing
- `src/utils/sound.ts` - Web Audio API referee whistle & goal chimes
- `src/types.ts` - player, team, squad, constraint, and match event models
