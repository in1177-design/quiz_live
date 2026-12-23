import { generatePin } from './ids.js';
// Imports the data files it needs one by one (not data/index.js) so the data layer's game reader can use challenge.js without an import loop.
import { dbGet, dbUpdate, deleteStorageFolder } from '../data/core.js';
import { runPath, parseRunRef } from '../data/paths.js';
import { runPhotoFolder, legacyRunPhotoFolder } from '../data/uploads.js';

// A launched quest ("פעילות משימות וצילום") lives at questRuns/{pin}:
//   { questId, quest: {title, settings, groups, tasks}, status: 'lobby'|'running'|'ended',
//     hostIndex, galleryRevealed, createdAt, players: {id: {name, groupId, joinedAt, avatar: {type:'emoji'|'photo', value}}},
//     progress: {groupId: {taskId: {s: {stageId: ...}}}} } (see Progress below)

// groupAssignment: 'pick' (players choose from the host's groups) | 'auto' (balanced random).
// A host-assigns mode can be added here later; groups are always defined by the host.
// groupRename: a team may rename its group after joining (renameGroup below).
export const QUEST_DEFAULT_SETTINGS = {
  groupAssignment: 'pick',
  groupRename: true,
  pacing: 'self',
  scoring: false,
  galleryReveal: 'end',
  taskOrder: 'same',
  showScore: true,
  secondChance: false, // a wrong multiple-choice answer gets one more try (costs points.retryPenalty)
  points: null, // see QUEST_DEFAULT_POINTS
};

// Scoring values (used when settings.scoring is on). The score is always computed from these and
// the progress, never stored, so changing a value later recomputes every team's score.
//   correct: a correct answer · speedMax/speedSec: a correct answer on a timed question earns up to
//   speedMax more, falling evenly to 0 at speedSec seconds · photo: an uploaded photo · vote: each
//   vote a team's photos get in the gallery (counted live, with every vote) ·
//   retryPenalty: taken off a correct answer given on the second chance.
export const QUEST_DEFAULT_POINTS = { correct: 100, speedMax: 50, speedSec: 60, photo: 20, vote: 10, retryPenalty: 10 };

export function questSettings(quest) {
  const s = { ...QUEST_DEFAULT_SETTINGS, ...(quest?.settings || {}) };
  return { ...s, points: { ...QUEST_DEFAULT_POINTS, ...(s.points || {}) } };
}

export async function generateUniqueQuestPin() {
  let code = generatePin();
  for (let i = 0; i < 5; i++) {
    const snap = await dbGet(runPath(code));
    if (!snap.exists()) break;
    code = generatePin();
  }
  return code;
}

const base = () => `${window.location.origin}${window.location.pathname}`;
export const questJoinUrl = (pin) => `${base()}#/quest?pin=${pin}`;
// The clean, read-only share page (no game): pin + a secret token that the host can switch off.
export const questShareUrl = (pin, token) => `${base()}#/share?p=${pin}&t=${token}`;
export const newShareToken = () => Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, '0')).join('');
export const questGalleryUrl = (pin) => `${base()}#/gallery?pin=${pin}`;

// ---- Tasks ----------------------------------------------------------------------------------
// A task is an ordered list of stages, built in any order; a type may repeat, and one stage is
// enough (a plain question is a task with one ❓ stage):
//   { id, kind: 'stages', adminTitle, adminImageURL, hint, stages: [stage, ...] }
//   adminTitle / adminImageURL: a name and a picture for the admin only (players never see them).
//   Every stage may have timed: true (the host sees how long each team took on it).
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
  const base = { id: s.id, type: s.type, text: s.text || '', imageURL: s.imageURL || '', timed: !!s.timed };
  if (s.type === 'riddle') return { ...base, imageHidden: !!s.imageHidden, prompt: typeof s.prompt === 'string' ? s.prompt : RIDDLE_PROMPT_DEFAULT };
  if (s.type === 'photo') return { ...base, description: s.description || '' };
  return {
    ...base, type: 'question', options: s.options || ['', '', '', ''], correctIndex: s.correctIndex ?? 0,
    answerImageURL: s.answerImageURL || '', explanation: s.explanation || '',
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
  let stages;
  let hint = t.hint || '';
  if (Array.isArray(t.stages) && t.stages.length) {
    stages = t.stages.map(normalizeStage);
  } else {
    const isQuestion = !(t.kind === 'stage' || (t.kind !== 'question' && legacyParts(t).photo));
    // A question task's fact was its answer explanation; it now lives on the ❓ stage.
    if (isQuestion) hint = '';
    stages = legacyStages(t);
  }
  // The admin-only picture used to be a riddle image marked host-only; it is now the task's own.
  let adminImageURL = t.adminImageURL || '';
  if (!adminImageURL) {
    const hidden = stages.find((s) => s.type === 'riddle' && s.imageHidden && s.imageURL);
    if (hidden) {
      adminImageURL = hidden.imageURL;
      stages = stages.map((s) => (s === hidden ? { ...s, imageURL: '', imageHidden: false } : s));
    }
  }
  return { id: t.id, kind: 'stages', adminTitle: t.adminTitle || '', adminImageURL, hint, placement: taskPlacement(t), stages };
}

export const taskStages = (t) => (t ? normalizeTask(t).stages : []);
export const questionStages = (t) => taskStages(t).filter((s) => s.type === 'question');
export const photoStages = (t) => taskStages(t).filter((s) => s.type === 'photo');
export const taskHasQuestion = (t) => questionStages(t).length > 0;
export const taskHasPhoto = (t) => photoStages(t).length > 0;
export const taskTimed = (t) => taskStages(t).some((s) => s.timed);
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
//   firstTry: {answerIndex, playerId, playerName, at} — a wrong first answer when settings.secondChance.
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
    firstTry: own.firstTry || null,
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

// The live record a quest starts from (questRuns/{pin}, or inside an event slot).
export function questRunRecord(quest) {
  return {
    questId: quest.id || null,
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
  };
}

// A team renames its group. The new name lives in the run (quest/groups/i/name), so the host
// screen, gallery and ranking all show it; hostName keeps the name the host gave, so later
// joiners still recognise their group in the list.
export async function renameGroup(pin, run, groupId, name) {
  const groups = run?.quest?.groups || [];
  const i = groups.findIndex((g) => g.id === groupId);
  const clean = (name || '').trim().slice(0, 30);
  if (i === -1 || !clean) return;
  const g = groups[i];
  await dbUpdate(`${runPath(pin)}/quest/groups/${i}`, { name: clean, hostName: g.hostName || g.name });
}

// The host's original name when the team changed it, else null.
export const groupHostName = (g) => (g?.hostName && g.hostName !== g.name ? g.hostName : null);

// ---- Task order (route per group) -------------------------------------------------------------
// settings.taskOrder: 'same' (every group 1,2,3,4) | 'rotation' (fixed cycle: 1234 / 2341 / ...)
// | 'random' (balanced random: shuffled, no two groups on the same task in a step while there are
// at least as many tasks as groups; otherwise spread as evenly as possible).
// Each task has a placement: 'free' (takes part in the order) | 'first' | 'last' | 'bonus' (after
// the free tasks, before the last ones; a team may skip it). The route of every group is stored at
// routes/{groupId} = [taskId, ...] when the host starts the run, and stays fixed from then on.
export const TASK_ORDER_MODES = [
  ['same', 'זהה לכולם'],
  ['rotation', 'סיבוב'],
  ['random', 'אקראי מאוזן'],
];
export const TASK_PLACEMENTS = [
  ['free', 'חופשי'],
  ['first', 'ראשונה'],
  ['last', 'אחרונה'],
  ['bonus', 'בונוס'],
];
export function taskPlacement(t) {
  return ['first', 'last', 'bonus'].includes(t?.placement) ? t.placement : 'free';
}

function shuffled(arr) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// {groupId: [taskId, ...]} for the given tasks (in editor order) and groups.
export function buildRoutes(tasks, groups, mode) {
  const by = (p) => tasks.filter((t) => taskPlacement(t) === p).map((t) => t.id);
  const free = by('free');
  const n = free.length;
  const head = by('first');
  const tail = [...by('bonus'), ...by('last')];
  // Balanced random: a random Latin square (rows = groups, columns = steps). Group i at step k does
  // labels[(offsets[i] + cols[k]) % n]; distinct offsets keep the groups apart in every step.
  const labels = mode === 'random' ? shuffled(free) : free;
  const cols = mode === 'random' ? shuffled([...Array(n).keys()]) : [...Array(n).keys()];
  let offsets = [];
  if (mode === 'random') {
    while (offsets.length < groups.length) offsets.push(...shuffled([...Array(Math.max(n, 1)).keys()]));
  }
  const out = {};
  groups.forEach((g, i) => {
    const off = mode === 'same' || !n ? 0 : mode === 'random' ? offsets[i] : i % n;
    out[g.id] = [...head, ...cols.map((c) => labels[(off + c) % n]), ...tail];
  });
  return out;
}

export const runRoutesFor = (run) => buildRoutes(runTasks(run), run?.quest?.groups || [], questSettings(run?.quest).taskOrder);

// A group's route as task indexes. Runs started before routes existed: editor order. Tasks
// missing from a stored route (shouldn't happen) go at the end, so nothing is lost.
export function groupRoute(run, groupId) {
  const tasks = runTasks(run);
  const stored = run?.routes?.[groupId];
  if (!Array.isArray(stored)) return tasks.map((_, i) => i);
  const idx = stored.map((id) => tasks.findIndex((t) => t.id === id)).filter((i) => i !== -1);
  tasks.forEach((_, i) => { if (!idx.includes(i)) idx.push(i); });
  return idx;
}

// A step number (0-based) of a task in the group's route.
export const routeStep = (run, groupId, taskIdx) => groupRoute(run, groupId).indexOf(taskIdx);

// A bonus task the team chose to skip: progress/{groupId}/{taskId}/skipped = true.
export const taskSkipped = (p) => !!p?.skipped;

// Which task a group is on. Self-paced: the first task it hasn't completed (all its stages).
// Host-paced: whatever the host is showing. Returns tasks.length when there's nothing left.
// Both follow the group's route; hostIndex is a step, so each group may be on another task.
export function currentTaskIndex(run, groupId) {
  const tasks = runTasks(run);
  const route = groupRoute(run, groupId);
  if (questSettings(run?.quest).pacing === 'host') {
    const step = run.hostIndex || 0;
    return step < route.length ? route[step] : tasks.length;
  }
  const done = run?.progress?.[groupId] || {};
  const idx = route.find((i) => !taskDone(tasks[i], done[tasks[i].id]) && !taskSkipped(done[tasks[i].id]));
  return idx === undefined ? tasks.length : idx;
}

export function completedCount(run, groupId) {
  const done = run?.progress?.[groupId] || {};
  return runTasks(run).filter((t) => taskDone(t, done[t.id])).length;
}

// ---- Stage timing (any stage: stage.timed) ---------------------------------------------------
// From when the team first saw the stage (shown.at) to when they finished it: the answer was
// sent, "הגענו!" was pressed or the photo was sent (each part's serverAt). Both are server
// timestamps, so phone clocks don't matter. ms, or null.
export function stageMs(e) {
  const shownAt = e?.shown?.at;
  const doneAt = e?.answer?.serverAt ?? e?.arrived?.serverAt ?? e?.photo?.serverAt;
  return typeof shownAt === 'number' && typeof doneAt === 'number' ? Math.max(0, doneAt - shownAt) : null;
}
export const questionMs = stageMs;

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

// The speed bonus for a correct answer on a timed question that took ms.
export function speedBonus(points, ms) {
  if (ms == null || !(points.speedMax > 0) || !(points.speedSec > 0)) return 0;
  return Math.round(points.speedMax * Math.max(0, 1 - ms / (points.speedSec * 1000)));
}

// One team's score, by source. Open answers count once the host marked them (correct true).
// includeVotes: add the vote points (live for the host; players only after the announcement).
export function scoreBreakdown(run, groupId, { includeVotes = true } = {}) {
  const pts = questSettings(run?.quest).points;
  const out = { answers: 0, speed: 0, photos: 0, votes: 0, voteCount: 0, correct: 0, ms: 0, total: 0 };
  runTasks(run).forEach((t) => {
    const p = run?.progress?.[groupId]?.[t.id];
    taskStages(t).forEach((s) => {
      const e = stageEntry(p, s);
      if (s.type === 'photo' && e.photo) out.photos += pts.photo;
      if (s.type === 'question' && e.answer?.correct === true) {
        out.correct += 1;
        out.answers += e.firstTry ? Math.max(0, pts.correct - pts.retryPenalty) : pts.correct;
        if (s.timed) {
          const ms = questionMs(e);
          out.speed += speedBonus(pts, ms);
          out.ms += ms || 0;
        }
      }
    });
  });
  if (includeVotes) {
    const counts = voteCounts(run);
    runPhotos(run).filter((ph) => ph.groupId === groupId).forEach((ph) => {
      Object.values(counts[photoKey(ph)] || {}).forEach((n) => { out.voteCount += n; });
    });
    out.votes = out.voteCount * pts.vote;
  }
  out.total = out.answers + out.speed + out.photos + out.votes;
  return out;
}

export const groupScore = (run, groupId, opts) => scoreBreakdown(run, groupId, opts).total;

// Every team, best first: highest total; ties: less time on the correct timed answers.
export function scoreRanking(run, opts) {
  return (run?.quest?.groups || [])
    .map((g) => ({ group: g, ...scoreBreakdown(run, g.id, opts) }))
    .sort((a, b) => b.total - a.total || a.ms - b.ms);
}

// What the winners announcement (QuestWinners) shows, the same for the host and every player.
export function winnersProps(run) {
  return {
    photos: galleryVisible(run) ? runPhotos(run) : [],
    counts: voteCounts(run),
    groups: run?.quest?.groups || [],
    scoreRows: questSettings(run?.quest).scoring ? scoreRanking(run, { includeVotes: true }) : null,
  };
}

// The announcement: votes close, every player sees the winners and the whole gallery.
export const ANNOUNCE_FIELDS = { votesRevealed: true, votingOpen: false, galleryRevealed: true };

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

// Deletes every file in this run's upload folder (events/{organizer}/...) and clears the photo links,
// keeping the progress entries so the host table still shows which tasks were done. Photos from
// before the per-organizer folders sit in quest-uploads/{pin}; only the admin may delete those, so a
// refusal there is not an error.
// Call this BEFORE the join code is replaced or removed: the folder is found through the code.
export async function deleteRunPhotos(pin, run) {
  const folder = await runPhotoFolder(pin);
  const ref = parseRunRef(pin);
  const folders = [folder];
  // Selfies from the event lobby sit beside the slot folders, in the event's own folder.
  if (ref && folder) folders.push(`${folder.slice(0, folder.lastIndexOf('/'))}/selfies`);
  for (const f of folders) {
    if (!f) continue;
    try { await deleteStorageFolder(f); } catch (err) { console.warn('photo folder not deleted', f, err?.code || err); }
  }
  const legacy = legacyRunPhotoFolder(pin);
  if (legacy !== folder) {
    try { await deleteStorageFolder(legacy); } catch (err) { console.warn('old shared photo folder not deleted', err?.code || err); }
  }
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
  if (Object.keys(patch).length) await dbUpdate(runPath(pin), patch);
}

// ---- Photo voting (a contest between the teams' photos) ---------------------------------------
// votes/{playerId}/{category}/{photoKey} = true. Two categories; each player has VOTES_PER_CATEGORY
// votes in each, one per photo at most, and can't vote for their own team's photos. Voting opens
// with the gallery reveal (the host can close it: votingOpen false). The counts stay hidden from
// players until the host announces the winners (votesRevealed).
export const VOTE_CATEGORIES = [
  { id: 'funny', label: 'הכי מצחיקה', short: 'מצחיקה' },
  { id: 'best', label: 'הכי טובה', short: 'אהבתי' },
];
export const VOTES_PER_CATEGORY = 2;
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
