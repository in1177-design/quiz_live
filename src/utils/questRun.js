import { ref, get, set, update } from 'firebase/database';
import { ref as sRef, listAll, deleteObject } from 'firebase/storage';
import { db, storage } from '../firebase.js';
import { generatePin } from './ids.js';

// A launched quest ("פעילות משימות וצילום") lives at questRuns/{pin}:
//   { questId, quest: {title, settings, groups, tasks}, status: 'lobby'|'running'|'ended',
//     hostIndex, galleryRevealed, createdAt, players: {id: {name, groupId, joinedAt, avatar: {type:'emoji'|'photo', value}}},
//     progress: {groupId: {taskId: {s: {stageId: ...}}}} } (see Progress below)

export const QUEST_DEFAULT_SETTINGS = {
  groupAssignment: 'pick',
  pacing: 'self',
  scoring: false,
  galleryReveal: 'end',
};

export function questSettings(quest) {
  return { ...QUEST_DEFAULT_SETTINGS, ...(quest?.settings || {}) };
}

export async function generateUniqueQuestPin() {
  let code = generatePin();
  for (let i = 0; i < 5; i++) {
    const snap = await get(ref(db, `questRuns/${code}`));
    if (!snap.exists()) break;
    code = generatePin();
  }
  return code;
}

const base = () => `${window.location.origin}${window.location.pathname}`;
export const questJoinUrl = (pin) => `${base()}#/quest?pin=${pin}`;
export const questGalleryUrl = (pin) => `${base()}#/gallery?pin=${pin}`;

// ---- Tasks ----------------------------------------------------------------------------------
// A task is an ordered list of stages, built in any order; a type may repeat, and one stage is
// enough (a plain question is a task with one ❓ stage):
//   { id, kind: 'stages', adminTitle, hint, stages: [stage, ...] }   adminTitle: a name for the admin only
//   riddle:   { id, type: 'riddle', text, imageURL, imageHidden, prompt } — leads to a place; the team
//             presses "📍 הגענו". imageHidden: the image is only for the host (shows the place).
//   photo:    { id, type: 'photo', text, description, imageURL } — a mission at the place; the
//             team uploads a photo with a caption.
//   question: { id, type: 'question', text, imageURL, options, correctIndex, answerImageURL,
//             explanation, timed, questionKind: 'choice' (old open questions: 'open') }.
// hint: a fact shown when the whole task is done.
// Older tasks are read into this shape, nothing dropped: a question task becomes one ❓ stage
// (id 'q'); a two-part task becomes 🧩 (id 'riddle', if it had one) → 📷 (id 'photo') → ❓ (id 'q3',
// its optional stage 3). Their progress keeps being read where it was (see stageEntry).
// The line above "הגענו!" in a riddle stage. Each stage can change it; empty = no line.
export const RIDDLE_PROMPT_DEFAULT = 'פתרו את החידה ולכו למקום. כשאתם שם, לחצו:';

export const STAGE_TYPES = {
  riddle: { label: 'חידה' },
  photo: { label: 'משימת צילום' },
  question: { label: 'שאלה' },
};

function legacyParts(t) {
  if (t.photo === undefined && t.type) {
    const isPhoto = t.type === 'photo';
    return { questionKind: isPhoto ? 'none' : (t.questionKind || 'choice'), photo: isPhoto };
  }
  return { questionKind: t.questionKind || 'none', photo: !!t.photo };
}

function normalizeStage(s) {
  const base = { id: s.id, type: s.type, text: s.text || '', imageURL: s.imageURL || '' };
  if (s.type === 'riddle') return { ...base, imageHidden: !!s.imageHidden, prompt: typeof s.prompt === 'string' ? s.prompt : RIDDLE_PROMPT_DEFAULT };
  if (s.type === 'photo') return { ...base, description: s.description || '' };
  return {
    ...base, type: 'question', options: s.options || ['', '', '', ''], correctIndex: s.correctIndex ?? 0,
    answerImageURL: s.answerImageURL || '', explanation: s.explanation || '', timed: !!s.timed,
    questionKind: s.questionKind === 'open' ? 'open' : 'choice',
  };
}

function legacyStages(t) {
  const isStage = t.kind === 'stage' || (t.kind !== 'question' && legacyParts(t).photo);
  if (!isStage) {
    return [normalizeStage({
      id: 'q', type: 'question', text: t.title, imageURL: t.imageURL, options: t.options, correctIndex: t.correctIndex,
      answerImageURL: t.answerImageURL, explanation: t.hint, timed: t.timed, questionKind: t.questionKind,
    })];
  }
  const out = [];
  if (t.riddle?.trim() || t.riddleImageURL) out.push(normalizeStage({ id: 'riddle', type: 'riddle', text: t.riddle, imageURL: t.riddleImageURL, imageHidden: t.riddleImageHidden }));
  out.push(normalizeStage({ id: 'photo', type: 'photo', text: t.title, description: t.description, imageURL: t.imageURL }));
  if (t.stage3) {
    const s = t.stage3;
    out.push(normalizeStage({ id: 'q3', type: 'question', text: s.text, imageURL: s.imageURL, options: s.options, correctIndex: s.correctIndex, answerImageURL: s.answerImageURL, explanation: s.answerExplanation, timed: s.timed }));
  }
  return out;
}

export function normalizeTask(t) {
  if (!t) return t;
  if (Array.isArray(t.stages) && t.stages.length) {
    return { id: t.id, kind: 'stages', adminTitle: t.adminTitle || '', hint: t.hint || '', stages: t.stages.map(normalizeStage) };
  }
  const isQuestion = !(t.kind === 'stage' || (t.kind !== 'question' && legacyParts(t).photo));
  // A question task's fact was its answer explanation; it now lives on the ❓ stage.
  return { id: t.id, kind: 'stages', adminTitle: t.adminTitle || '', hint: isQuestion ? '' : (t.hint || ''), stages: legacyStages(t) };
}

export const taskStages = (t) => (t ? normalizeTask(t).stages : []);
export const questionStages = (t) => taskStages(t).filter((s) => s.type === 'question');
export const photoStages = (t) => taskStages(t).filter((s) => s.type === 'photo');
export const taskHasQuestion = (t) => questionStages(t).length > 0;
export const taskHasPhoto = (t) => photoStages(t).length > 0;
export const taskTimed = (t) => questionStages(t).some((s) => s.timed);
// The text that names a task in lists: its first stage's text.
export const taskTitle = (t) => taskStages(t).map((s) => s.text?.trim()).find(Boolean) || '';
// The name the admin gave the task (never shown to players), else its first stage's text.
export const taskAdminTitle = (t) => (t && normalizeTask(t).adminTitle.trim()) || taskTitle(t);

// The riddle image as players see it: none when the host marked it host-only.
export const playerRiddleImage = (s) => (s?.imageHidden ? '' : (s?.imageURL || ''));

export function runTasks(run) {
  return (run?.quest?.tasks || []).map(normalizeTask);
}

// ---- Progress -------------------------------------------------------------------------------
// progress/{groupId}/{taskId}/s/{stageId} = { arrived (riddle) | photo | answer, shown? }:
//   arrived: {playerId, playerName, at}
//   photo:   {photoURL, previewURL, caption, photoDeleted, points, playerId, playerName, at}
//   answer:  {answerIndex|answerText, correct, points, serverAt, playerId, playerName, at}
//   shown:   {at, playerId} — server time a timed question was first on screen.
// Older runs kept one part of each kind directly on the task entry (or flat fields, older still);
// those are read for the stages that came from older tasks.
export function entryParts(p) {
  if (!p) return { answer: null, photo: null, arrived: null };
  if (p.answer || p.photo || p.arrived) return { answer: p.answer || null, photo: p.photo || null, arrived: p.arrived || null };
  const hasAnswer = p.answerIndex != null || p.answerText != null;
  const hasPhoto = !!(p.photoURL || p.photoDeleted);
  return {
    answer: hasAnswer ? { answerIndex: p.answerIndex, answerText: p.answerText, correct: p.correct, points: p.points, playerId: p.playerId, playerName: p.playerName, at: p.at } : null,
    photo: hasPhoto ? { photoURL: p.photoURL, previewURL: p.previewURL, photoDeleted: p.photoDeleted, points: hasAnswer ? 0 : p.points, playerId: p.playerId, playerName: p.playerName, at: p.at } : null,
    arrived: null,
  };
}

const LEGACY_STAGE_IDS = { q: 'answer', q3: 'answer', riddle: 'arrived', photo: 'photo' };

// One stage's progress for a team: {arrived, photo, answer, shown} (missing parts null).
export function stageEntry(p, stage) {
  const own = p?.s?.[stage.id] || {};
  const part = LEGACY_STAGE_IDS[stage.id];
  const old = part && p ? entryParts(p) : {};
  return {
    arrived: own.arrived || (part === 'arrived' ? old.arrived : null) || null,
    photo: own.photo || (part === 'photo' ? old.photo : null) || null,
    answer: own.answer || (part === 'answer' ? old.answer : null) || null,
    shown: own.shown || (part === 'answer' ? p?.shown : null) || null,
  };
}

// Database path of a stage's progress (relative to the run).
export const stagePath = (groupId, taskId, stageId) => `progress/${groupId}/${taskId}/s/${stageId}`;

export function stageDone(stage, e) {
  if (stage.type === 'riddle') return !!e.arrived;
  if (stage.type === 'photo') return !!e.photo;
  return !!e.answer;
}

// A task is done once every stage is.
export function taskDone(task, p) {
  return taskStages(task).every((s) => stageDone(s, stageEntry(p, s)));
}

export async function launchQuestRun(quest, pin) {
  await set(ref(db, `questRuns/${pin}`), {
    questId: quest.id,
    quest: {
      title: quest.title,
      coverImageURL: quest.coverImageURL || null,
      settings: questSettings(quest),
      groups: quest.groups || [],
      tasks: (quest.tasks || []).map(normalizeTask),
    },
    status: 'lobby',
    hostIndex: 0,
    galleryRevealed: false,
    createdAt: Date.now(),
  });
}

// Which task a group is on. Self-paced: the first task it hasn't completed (all its stages).
// Host-paced: whatever the host is showing. Returns tasks.length when there's nothing left.
export function currentTaskIndex(run, groupId) {
  const tasks = runTasks(run);
  if (questSettings(run?.quest).pacing === 'host') return Math.min(run.hostIndex || 0, tasks.length);
  const done = run?.progress?.[groupId] || {};
  const idx = tasks.findIndex((t) => !taskDone(t, done[t.id]));
  return idx === -1 ? tasks.length : idx;
}

export function completedCount(run, groupId) {
  const done = run?.progress?.[groupId] || {};
  return runTasks(run).filter((t) => taskDone(t, done[t.id])).length;
}

// ---- Question timing (per question stage: stage.timed) ---------------------------------------
// From when the team first saw the question (shown.at) to when the answer was sent
// (answer.serverAt). Both are server timestamps, so phone clocks don't matter. ms, or null.
export function questionMs(e) {
  const shownAt = e?.shown?.at;
  const answerAt = e?.answer?.serverAt;
  return typeof shownAt === 'number' && typeof answerAt === 'number' ? Math.max(0, answerAt - shownAt) : null;
}

export const formatSeconds = (ms) => (ms == null ? '' : (ms / 1000).toFixed(1) + ' ש׳');

// Ranking for the winners, over every question stage: most correct answers, then least total
// time on the correct timed ones.
export function questionRanking(run) {
  const tasks = runTasks(run);
  const total = tasks.reduce((n, t) => n + questionStages(t).length, 0);
  return (run?.quest?.groups || []).map((g) => {
    let correct = 0; let answered = 0; let correctMs = 0; let totalMs = 0;
    tasks.forEach((t) => {
      const p = run?.progress?.[g.id]?.[t.id];
      questionStages(t).forEach((s) => {
        const e = stageEntry(p, s);
        if (!e.answer) return;
        answered += 1;
        const ms = s.timed ? (questionMs(e) || 0) : 0;
        totalMs += ms;
        if (e.answer.correct) { correct += 1; correctMs += ms; }
      });
    });
    return { group: g, correct, answered, correctMs, totalMs, questions: total };
  }).sort((a, b) => b.correct - a.correct || a.correctMs - b.correctMs);
}

export function groupScore(run, groupId) {
  return runTasks(run).reduce((sum, t) => {
    const p = run?.progress?.[groupId]?.[t.id];
    return sum + taskStages(t).reduce((n, s) => {
      const e = stageEntry(p, s);
      return n + (e.answer?.points || 0) + (e.photo?.points || 0);
    }, 0);
  }, 0);
}

// Everyone sees every photo: 'live' mode, or 'end' mode after the host revealed the gallery.
export function galleryVisible(run) {
  return questSettings(run?.quest).galleryReveal === 'live' || !!run?.galleryRevealed;
}

// What a viewer may see in the gallery: 'all' photos, only their team's ('own') — so teams can't
// copy each other before the reveal — or 'none' (a viewer who isn't on any team).
export function galleryScope(run, { isHost, groupId }) {
  if (isHost || galleryVisible(run)) return 'all';
  return groupId ? 'own' : 'none';
}

// Every uploaded photo in the run (all photo stages), newest first.
export function runPhotos(run) {
  const groups = run?.quest?.groups || [];
  const tasks = runTasks(run);
  const out = [];
  Object.entries(run?.progress || {}).forEach(([groupId, byTask]) => {
    tasks.forEach((task) => {
      const p = byTask?.[task.id];
      if (!p) return;
      photoStages(task).forEach((stage) => {
        const { photo } = stageEntry(p, stage);
        if (!photo?.photoURL) return;
        out.push({
          ...photo,
          groupId,
          taskId: task.id,
          stageId: stage.id,
          group: groups.find((g) => g.id === groupId),
          task,
          stage,
        });
      });
    });
  });
  return out.sort((a, b) => (b.at || 0) - (a.at || 0));
}

async function deleteFolder(folderRef) {
  const { items, prefixes } = await listAll(folderRef);
  await Promise.all(items.map((item) => deleteObject(item)));
  await Promise.all(prefixes.map((p) => deleteFolder(p)));
  return items.length;
}

// Deletes every file in this run's upload folder (quest-uploads/{pin}) and clears the photo links,
// keeping the progress entries so the host table still shows which tasks were done.
export async function deleteRunPhotos(pin, run) {
  await deleteFolder(sRef(storage, `quest-uploads/${pin}`));
  const patch = {};
  const clear = (path) => {
    patch[`${path}/photoURL`] = null;
    patch[`${path}/previewURL`] = null;
    patch[`${path}/photoDeleted`] = true;
  };
  Object.entries(run?.progress || {}).forEach(([groupId, byTask]) => {
    Object.entries(byTask || {}).forEach(([taskId, p]) => {
      const base = `progress/${groupId}/${taskId}`;
      if (p?.photo?.photoURL) clear(`${base}/photo`);
      else if (p?.photoURL) clear(base);
      Object.entries(p?.s || {}).forEach(([stageId, e]) => {
        if (e?.photo?.photoURL) clear(`${base}/s/${stageId}/photo`);
      });
    });
  });
  if (Object.keys(patch).length) await update(ref(db, `questRuns/${pin}`), patch);
}

// ---- Photo voting (a contest between the teams' photos) ---------------------------------------
// votes/{playerId}/{category}/{photoKey} = true. Two categories; each player has VOTES_PER_CATEGORY
// votes in each, one per photo at most, and can't vote for their own team's photos. Voting opens
// with the gallery reveal (the host can close it: votingOpen false). The counts stay hidden from
// players until the host announces the winners (votesRevealed).
export const VOTE_CATEGORIES = [
  { id: 'funny', label: 'הכי מצחיקה' },
  { id: 'best', label: 'הכי טובה' },
];
export const VOTES_PER_CATEGORY = 3;
export const photoKey = (p) => `${p.groupId}__${p.taskId}__${p.stageId}`;
export const votingOpen = (run) => galleryVisible(run) && run?.votingOpen !== false;

// {photoKey: {funny: n, best: n}}
export function voteCounts(run) {
  const out = {};
  Object.values(run?.votes || {}).forEach((byCat) => {
    Object.entries(byCat || {}).forEach(([cat, byPhoto]) => {
      Object.keys(byPhoto || {}).forEach((key) => {
        out[key] = out[key] || {};
        out[key][cat] = (out[key][cat] || 0) + 1;
      });
    });
  });
  return out;
}

// The photos ranked in one category (most votes first; ties: the earlier photo), only those with votes.
export function rankPhotos(photos, counts, cat) {
  return photos
    .map((p) => ({ ...p, votes: counts[photoKey(p)]?.[cat] || 0 }))
    .filter((p) => p.votes > 0)
    .sort((a, b) => b.votes - a.votes || (a.at || 0) - (b.at || 0));
}