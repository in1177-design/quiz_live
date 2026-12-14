import { useEffect, useMemo, useState } from 'react';
import { dbWatch, questsPath, quizzesPath } from '../data/index.js';

// The signed-in user's games (trivia + journeys) as one list: [{ id, kind, title, ... }].
const asList = (val) => Object.entries(val || {}).map(([id, v]) => ({ id, ...v }));

export function useMyGames() {
  const [quizzes, setQuizzes] = useState([]);
  const [quests, setQuests] = useState([]);
  useEffect(() => dbWatch(quizzesPath(), (s) => setQuizzes(asList(s.val())), () => setQuizzes([])), []);
  useEffect(() => dbWatch(questsPath(), (s) => setQuests(asList(s.val())), () => setQuests([])), []);
  return useMemo(() => [
    ...quests.map((q) => ({ ...q, kind: 'quest' })),
    ...quizzes.map((q) => ({ ...q, kind: 'quiz' })),
  ].sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0)), [quizzes, quests]);
}

export const gameKey = (g) => `${g.kind}:${g.gameId || g.id}`;
export const kindLabel = (kind) => (kind === 'quest' ? 'מסע' : 'טריוויה');
export const kindIcon = (kind) => (kind === 'quest' ? 'riddle' : 'question');
