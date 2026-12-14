import { useEffect, useState } from 'react';
import { dbWatch, runPath, sessionPath } from '../data/index.js';

// Status and start time of each game's last run, keyed `kind:joinCode` (a run is stored under the
// game's join code: questRuns/{code} for a journey, sessions/{code} for trivia).
// games: [{ kind: 'quest' | 'quiz', joinCode }]. Returns { 'quest:123456': { status, createdAt } }.
export function useGameRuns(games) {
  const key = games.filter((g) => g.joinCode).map((g) => `${g.kind}:${g.joinCode}`).join(',');
  const [runs, setRuns] = useState({});
  useEffect(() => {
    const stops = key.split(',').filter(Boolean).flatMap((k) => {
      const [kind, code] = k.split(':');
      const base = kind === 'quest' ? runPath(code) : sessionPath(code);
      const put = (field) => (snap) => setRuns((r) => ({ ...r, [k]: { ...r[k], [field]: snap.val() } }));
      return [dbWatch(`${base}/status`, put('status')), dbWatch(`${base}/createdAt`, put('createdAt'))];
    });
    return () => stops.forEach((stop) => stop());
  }, [key]);
  return runs;
}

// Is this run going on right now (not finished)?
export const RUN_LIVE = { quest: ['lobby', 'running'], quiz: ['lobby', 'slide', 'question', 'reveal', 'closing'] };
export const isRunLive = (kind, run) => !!run && RUN_LIVE[kind].includes(run.status);
