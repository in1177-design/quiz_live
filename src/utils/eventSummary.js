import { questSettings, scoreRanking, runPhotos } from './questRun.js';

// What an event keeps about one game once it ends (events/{uid}/{eventId}/summary/{slotId}), built
// from its live run: how many played, and the top three. A quiz ranks players by score; a quest
// ranks teams (only when it keeps score). Rows fit the shared Leaderboard: { id, name, avatar|color, score }.
export function runSummary(kind, run) {
  if (!run) return {};
  const players = Object.keys(run.players || {}).length;
  if (kind === 'quest') {
    const rows = questSettings(run.quest).scoring ? scoreRanking(run, { includeVotes: true }) : [];
    return {
      players,
      photos: runPhotos(run).length,
      winners: rows.slice(0, 3).map((r) => ({ id: r.group.id, name: r.group.name || '', color: r.group.color || null, score: r.total })),
    };
  }
  const ranked = Object.entries(run.players || {}).map(([id, p]) => ({ id, ...p })).sort((a, b) => (b.score || 0) - (a.score || 0));
  return {
    players,
    winners: ranked.slice(0, 3).map((p) => ({ id: p.id, name: p.name || '', avatar: p.avatar || null, score: p.score || 0 })),
  };
}
