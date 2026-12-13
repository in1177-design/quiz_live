// Where each kind of data lives. A user's games are private to them: games/{ownerUid}/quizzes/{id}
// and games/{ownerUid}/quests/{id}. `ownerUid` defaults to the signed-in user (the admin screen
// passes someone else's uid to look at their games). Live runs are keyed by join code (pin) and
// pins/{pin} says which game a code belongs to, so guests never need to browse games/.
import { currentUid } from './owner.js';

const gamesRoot = (uid) => `games/${uid || currentUid()}`;
export const quizzesPath = (uid) => `${gamesRoot(uid)}/quizzes`;
export const quizPath = (id, uid) => `${quizzesPath(uid)}/${id}`;
export const questsPath = (uid) => `${gamesRoot(uid)}/quests`;
export const questPath = (id, uid) => `${questsPath(uid)}/${id}`;
export const sessionPath = (pin) => `sessions/${pin}`;     // a live quiz
export const runPath = (pin) => `questRuns/${pin}`;        // a live quest
export const pinPath = (pin) => `pins/${pin}`;             // { ownerUid, kind: 'quiz'|'quest', gameId, title }
export const gamePath = (kind, id, uid) => (kind === 'quest' ? questPath(id, uid) : quizPath(id, uid));

// Storage folders/files. Creator content is kept per user: users/{ownerUid}/... (so each user's
// photos are separate and storage rules can limit writes to the owner). Guest content (selfies,
// run photos by join code) stays outside users/ because guests are not owners.
const userFiles = (uid) => `users/${uid || currentUid()}`;
export const userFilePath = (rel, uid) => `${userFiles(uid)}/${rel}`;
export const selfiePath = (id) => `selfies/${id}.jpg`;
export const questionImagePath = (quizId, name, uid) => `${userFiles(uid)}/questions/${quizId}/${name}.jpg`;
export const quizCoverPath = (quizId, uid) => `${userFiles(uid)}/covers/${quizId}.jpg`;
export const questCoverPath = (questId, uid) => `${userFiles(uid)}/covers/quest-${questId}.jpg`;
export const questTaskImagePath = (questId, name, uid) => `${userFiles(uid)}/quest-tasks/${questId}/${name}_${Date.now()}.jpg`;
export const runUploadsFolder = (pin) => `quest-uploads/${pin}`;
export const stageUploadFolder = (pin, groupId, taskId, stageId) => `quest-uploads/${pin}/${groupId}/${taskId}/${stageId}`;
