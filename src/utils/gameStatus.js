// Where a game stands in its life: draft, ready, archived. One place, so a rule can change without
// touching the list screen. Today nothing sets a state yet, so every game is a draft.
// Proposed (not approved) rule for "ready": a name, at least one stage, every question has a text and
// a correct answer, every station has a task. Or a manual "mark ready" button instead.
export const GAME_STATUS = { draft: 'draft', ready: 'ready', archived: 'archived' };

export function gameStatus(/* game */) {
  return GAME_STATUS.draft;
}

export const STATUS_LABEL = { draft: 'טיוטה', ready: 'מוכן', archived: 'בארכיון' };
export const STATUS_TONE = { draft: 'neutral', ready: 'success', archived: 'neutral' };
