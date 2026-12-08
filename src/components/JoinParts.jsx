import { useEffect, useState } from 'react';
import { ref, get, query, orderByChild, equalTo } from 'firebase/database';
import { db } from '../firebase.js';

// Shared pieces of the join screens (quiz and activity), so both look the same and a design
// change here shows up everywhere: the quiz/activity name up top, the join code small at the bottom.

// The title of the saved quiz/activity (quizzes / quests) whose permanent join code is `code`, or
// null. The invite link exists before the host presses "הפעל", so this is how the join screen knows
// the name before there is a live run. Uses the joinCode index when the deployed rules have it,
// else reads the list and filters here.
export async function findTitleByJoinCode(sourceRoot, code) {
  if (!sourceRoot || !code) return null;
  let found;
  try {
    found = (await get(query(ref(db, sourceRoot), orderByChild('joinCode'), equalTo(code)))).val();
  } catch {
    const all = (await get(ref(db, sourceRoot))).val() || {};
    found = Object.fromEntries(Object.entries(all).filter(([, v]) => v?.joinCode === code));
  }
  const first = found && Object.values(found)[0];
  return first?.title || null;
}

// The title stored at `${root}/${pin}/${titlePath}` (e.g. sessions/1234/quiz/title); when there is
// no live run yet, the title of the saved quiz/activity with that join code (sourceRoot).
// undefined = not loaded yet / no code, null = no such code, string = the title.
export function useJoinTitle(root, titlePath, pin, sourceRoot) {
  const [title, setTitle] = useState(undefined);
  useEffect(() => {
    const code = (pin || '').trim();
    if (!code) { setTitle(undefined); return undefined; }
    let cancelled = false;
    const t = setTimeout(async () => {
      try {
        const snap = await get(ref(db, `${root}/${code}/${titlePath}`));
        const live = snap.exists() ? snap.val() : null;
        const result = live || await findTitleByJoinCode(sourceRoot, code);
        if (!cancelled) setTitle(result || null);
      } catch {
        if (!cancelled) setTitle(undefined);
      }
    }, 300);
    return () => { cancelled = true; clearTimeout(t); };
  }, [root, titlePath, pin, sourceRoot]);
  return title;
}

// Small label ("הצטרפות לחידון") above the big name of the quiz/activity; just the label until
// the name is known.
export function JoinHeading({ label, title }) {
  return (
    <div style={{ textAlign: 'center' }}>
      {title && <div className="dim" style={{ fontSize: 15, marginBottom: 4 }}>{label}</div>}
      <div className="title" style={{ fontSize: 26, lineHeight: 1.25 }}>{title || label}</div>
    </div>
  );
}

// The join code, kept small at the bottom. When it came in the invite link and it is valid it is
// just shown as text; otherwise it is a small field to type it in.
export function JoinPinField({ pin, setPin, fromLink, title }) {
  if (fromLink && title) {
    return <div className="dim" style={{ fontSize: 13, textAlign: 'center' }}>קוד הצטרפות: {pin}</div>;
  }
  return (
    <input
      className="input"
      placeholder="קוד הצטרפות"
      value={pin}
      onChange={(e) => setPin(e.target.value.replace(/\D/g, ''))}
      inputMode="numeric"
      maxLength={6}
      style={{ textAlign: 'center', fontSize: 15, padding: '8px 12px', letterSpacing: 2 }}
    />
  );
}
