// Where each kind of data lives. A user's games are private to them: games/{ownerUid}/{id} (the
// unified shape) or, until a game is copied there, games/{ownerUid}/quizzes/{id} and
// games/{ownerUid}/quests/{id} (the old folders). `ownerUid` defaults to the signed-in user (the admin screen
// passes someone else's uid to look at their games). Live runs are keyed by join code (pin) and
// pins/{pin} says which game a code belongs to, so guests never need to browse games/.
import { currentUid } from './owner.js';
import { dbExists } from './core.js';

export const gamesPath = (uid) => `games/${uid || currentUid()}`;
export const gameNewPath = (id, uid) => `${gamesPath(uid)}/${id}`;
export const OLD_GAME_FOLDERS = { quiz: 'quizzes', quest: 'quests' };
// "Deleted" markers (tombstones): games/{uid}/deletedGames/{id} = { kind, at }. Written when a game that was
// copied to the new place is deleted. The old copy is kept for the two-week review (step 7); the marker
// tells the readers not to fall back to it. The game owner may write it (games/$uid rule).
export const DELETED_GAMES = 'deletedGames';
export const tombstonePath = (id, uid) => `${gamesPath(uid)}/${DELETED_GAMES}/${id}`;
const quizzesPath = (uid) => `${gamesPath(uid)}/quizzes`;
export const quizPath = (id, uid) => `${quizzesPath(uid)}/${id}`;
const questsPath = (uid) => `${gamesPath(uid)}/quests`;
export const questPath = (id, uid) => `${questsPath(uid)}/${id}`;
// A live game is addressed by a "run ref": an old join code (sessions/{code}, questRuns/{code}), or
// a game inside an event, "{eventId}~{slotId}", which lives at play/{eventId}/slots/{slotId}/run.
// Every game screen (host, player, remote, gallery) takes a run ref where it used to take a pin.
export const RUN_REF_SEP = '~';
export const eventRunRef = (eventId, slotId) => `${eventId}${RUN_REF_SEP}${slotId}`;
export function parseRunRef(ref) {
  const s = String(ref || '');
  const i = s.indexOf(RUN_REF_SEP);
  return i > 0 ? { eventId: s.slice(0, i), slotId: s.slice(i + 1) } : null;
}
const eventRunPath = (e) => `play/${e.eventId}/slots/${e.slotId}/run`;
export const sessionPath = (pin) => { const e = parseRunRef(pin); return e ? eventRunPath(e) : `sessions/${pin}`; };   // a live quiz
export const runPath = (pin) => { const e = parseRunRef(pin); return e ? eventRunPath(e) : `questRuns/${pin}`; };     // a live quest
export const pinPath = (pin) => `pins/${pin}`;             // { ownerUid, kind: 'quiz'|'quest', gameId, title }
// Where a game is saved right now: the new place if it is already there, else the old folder.
export async function gamePath(kind, id, uid) {
  if (await dbExists(`${gameNewPath(id, uid)}/schema`)) return gameNewPath(id, uid);
  return kind === 'quest' ? questPath(id, uid) : quizPath(id, uid);
}

// Events (spec tab 7א). events/{ownerUid}/{eventId} is the private definition (name, date, games,
// summary). play/{eventId} is the live part guests read and write with the code. pins/{code} with
// kind 'event' leads a code to an event. gameUsage/{ownerUid}/{gameId}/{eventId} = where a game ran.
export const eventsPath = (uid) => `events/${uid || currentUid()}`;
export const eventPath = (eventId, uid) => `${eventsPath(uid)}/${eventId}`;
export const eventSlotPath = (eventId, slotId, uid) => `${eventPath(eventId, uid)}/games/${slotId}`;
export const eventSummaryPath = (eventId, slotId, uid) => `${eventPath(eventId, uid)}/summary/${slotId}`;
export const playPath = (eventId) => `play/${eventId}`;
export const playSlotPath = (eventId, slotId) => `play/${eventId}/slots/${slotId}`;
export const participantPath = (eventId, uid) => `play/${eventId}/participants/${uid}`;
export const gameUsagePath = (gameId, uid) => `gameUsage/${uid || currentUid()}/${gameId}`;

// Storage folders/files. Creator content is kept per user: users/{ownerUid}/... (so each user's
// photos are separate and storage rules can limit writes to the owner). Guest content (selfies,
// run photos by join code) stays outside users/ because guests are not owners.
const userFiles = (uid) => `users/${uid || currentUid()}`;
export const userFilePath = (rel, uid) => `${userFiles(uid)}/${rel}`;
export const selfiePath = (id, folder = 'selfies') => `${folder}/${id}.jpg`;
export const questionImagePath = (quizId, name, uid) => `${userFiles(uid)}/questions/${quizId}/${name}.jpg`;
export const quizCoverPath = (quizId, uid) => `${userFiles(uid)}/covers/${quizId}.jpg`;
export const questCoverPath = (questId, uid) => `${userFiles(uid)}/covers/quest-${questId}.jpg`;
export const questTaskImagePath = (questId, name, uid) => `${userFiles(uid)}/quest-tasks/${questId}/${name}_${Date.now()}.jpg`;
export const runUploadsFolder = (pin) => `quest-uploads/${pin}`;
// Participant photos: events/{ownerUid}/{eventId}/{slotId}/... (the organizer's uid is in the path so
// storage rules let her delete them; a standalone game uses eventId 'pin-{code}'). Auto-deleted after 30 days.
export const eventUploadsFolder = (ownerUid, eventId, slotId) => `events/${ownerUid}/${eventId}${slotId ? `/${slotId}` : ''}`;
export const stageUploadFolder = (runFolder, groupId, taskId, stageId) => `${runFolder}/${groupId}/${taskId}/${stageId}`;
