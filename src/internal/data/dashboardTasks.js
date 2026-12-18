// Work items shown on the dashboard board. A task is independent of sessions: when a thread ends or another one continues
// the same work, the card stays and the thread is added to its `sessions` list. Edit by hand (or ask Claude).
// id: short stable slug. sessions: [{ title, note? }] the threads that worked on it, oldest first.
// state: working | waiting (waiting for inna) | review (ready for review) | done
// branch: the git branch the task works on, or '' for planning-only tasks. Live numbers are joined by branch name.
// what: one plain sentence on what the task is for. docTab/docTabId: the hub tab that describes it (name shown, id used for the link).
import snapshot from './notionSnapshot.json';

export const HUB_URL = 'https://claude.ai/artifact/SB2GVQJH1hLWFaW1mrdVwz';
export const TABS = {
  plan: ['0. תוכנית עבודה', 'cd33773f-b0f2'],
  vision: ['1. חזון', 'efa3f1be-5762'],
  hierarchy: ['6. היררכיה ומודולים', 'c92f49bd-b073'],
  events: ['7א. אירועים: איפיון', '05430508-005e'],
};

// track: product = the product itself; build = how we build it (internal tools, work process); strategy = everything around the product (site, name, customers, competitors, selling it).
// Every label shown with its English term, in one place: [hebrew, english]. Edit here.
export const LABELS = {
  tracks: { all: ['הכול', 'All'], product: ['מוצר', 'Product'], build: ['תשתית עבודה', 'Workflow & Tooling'], strategy: ['אסטרטגיה', 'Go-to-market'] },
  states: { todo: ['ממתין לתחילה', 'Not started'], waiting: ['מחכה לך', 'Blocked on me'], working: ['עובדת', 'In progress'], review: ['מוכנה לבדיקה', 'In review'], done: ['הושלמה', 'Done'] },
  sections: { tasks: ['משימות פתוחות', 'Work items'], board: ['לוח כרטיסים', 'Kanban board'], alerts: ['כרטיסי התראה', 'Alert cards'], cleanup: ['ענפים וניקיון', 'Branches and cleanup'] },
};
// Track colours live in ui.css (--track-product / --track-build / --track-strategy); green, yellow and red are reserved for state.
export const TRACK_COLORS = { product: 'var(--track-product)', build: 'var(--track-build)', strategy: 'var(--track-strategy)' };
// Priority: now = the one thing in progress, next = the queue, later = ideas parked as cards. One active code thread at a time.
// A card may hold subtasks: [[text, done]] (shown as 3/7). epic: optional name that groups cards (not shown yet).
LABELS.priority = { now: ['עכשיו', 'Now'], next: ['הבא', 'Next'], later: ['אחר כך', 'Later'] };
export const PRIORITIES = Object.entries(LABELS.priority);
export const PRIORITY_ORDER = ['now', 'next', 'later'];
export const prioOf = (t) => t.priority || (t.state === 'done' ? 'later' : t.state === 'waiting' || t.state === 'working' ? 'now' : 'next');
export const progressOf = (t) => (t.subtasks?.length ? [t.subtasks.filter((s) => s[1]).length, t.subtasks.length] : null);
export const TRACKS = Object.entries(LABELS.tracks);

export const TASK_STATES = {
  todo: { label: 'ממתין לתחילה', tone: 'neutral' },
  working: { label: 'עובדת', tone: 'success' },
  waiting: { label: 'מחכה לך', tone: 'warning' },
  review: { label: 'מוכנה לבדיקה', tone: 'primary' },
  done: { label: 'הושלמה', tone: 'neutral' },
};

export const TASKS = [
  { id: 'dashboard', title: 'דשבורד מנהלת מוצר', track: 'build', state: 'working', what: 'מקום אחד שמראה מה נבנה עכשיו ומה נשאר.', details: 'מראה באיזה ענף עובדים, כמה עבודה לא נשמרה, ואילו משימות מחכות לך.', doing: 'בונה לוח משימות ועבודה חיה', branch: 'dashboard', model: 'Sonnet 5.5', updated: '2026-12-14T12:00:00+02:00', sessions: [{title:'דשבורד מנהלת מוצר'}], tab: null },
  { id: 'style-guide', title: 'מדריך סגנון', track: 'build', state: 'working', what: 'קיים, ויתעדכן עם השפה החזותית ואזורי המעטפת.', doing: '', branch: 'style-fullscreen', model: '', updated: '2026-12-13T13:30:00+02:00', sessions: [{title:'מדריך סגנון'}], tab: null },
  { id: 'events-phone-test', title: 'בדיקת אירועים בטלפונים לפני העלאה', track: 'product', state: 'waiting', what: 'אירועים: כמה משחקים באירוע אחד. ממתין לבדיקת טלפונים.', details: 'אירועים: משחק אחד או כמה משחקים באירוע אחד עם תאריך. כולל סיכום תוצאות וגלריה לכל אירוע, העברת הפעלות ישנות לאירועים, וכללי מסד הנתונים למשחקי אירוע.', doing: 'ממתין שתבדקי בטלפונים את מסכי האירועים החדשים', branch: 'claude/project-thread-den4j6', model: '', updated: '2026-12-14T11:00:00+02:00', sessions: [{title:'אירועים'}], tab: TABS.events },
  { id: 'doc-scan', title: 'סריקת כל טאבי מסמך המוצר', track: 'product', state: 'waiting', what: 'לוודא שכל טאבי המסמך מעודכנים ולא סותרים.', details: 'לעבור על כל הטאבים במסמך ולוודא שהם מעודכנים ולא סותרים זה את זה.', doing: '', branch: '', model: '', updated: '2026-12-14T11:00:00+02:00', sessions: [], tab: TABS.plan },
  { id: 'unified-plan', title: 'גיבוש מטרה ותוכנית: מערכת מאוחדת לפני עיצוב', track: 'product', state: 'waiting', what: 'להחליט איך כל חלקי המערכת פועלים כאחד לפני עיצוב.', details: 'להחליט איך כל חלקי המערכת עובדים כמערכת אחת לפני שבוחרים עיצוב.', doing: '', branch: '', model: '', updated: '2026-12-14T11:00:00+02:00', sessions: [], tab: TABS.hierarchy },
  { id: 'visual-language', title: 'שפה חזותית ועיצוב', track: 'product', state: 'waiting', what: 'לבחור מראה, צבעים וגופן לכל המערכת.', doing: '', branch: '', model: '', updated: '2026-12-14T11:00:00+02:00', sessions: [], tab: null },
  { id: 'digital-strategy', title: 'אסטרטגיה: האם למכור כמוצר דיגיטלי', track: 'strategy', state: 'review', what: 'להחליט אם למכור את המשחק כמוצר דיגיטלי.', details: 'להחליט אם ואיך להפוך את המשחק למוצר שמוכרים.', doing: '', branch: '', model: '', updated: '2026-12-14T11:00:00+02:00', sessions: [], tab: TABS.vision },
  { id: 'product-name', title: 'מציאת שם למוצר', track: 'strategy', state: 'waiting', what: 'לבחור שם למוצר.', doing: '', branch: '', model: '', updated: '2026-12-14T11:00:00+02:00', sessions: [], tab: null },
  { id: 'competitor-analysis', title: 'ניתוח מעמיק של מתחרים', track: 'strategy', state: 'todo', what: 'מתחרים ידועים: Spotix, עגור ניווט O-Trail, Trivo. התוצאה: טבלה קצרה בלבד.', doing: '', branch: '', model: '', updated: '2026-12-15T09:50:00+02:00', tab: null, sessions: [] },
  { id: 'product-company-research', title: 'חקר תהליכי עבודה בחברת מוצר', track: 'build', state: 'todo', what: 'לחקור איך חברות מוצר מנהלות את העבודה. תפקיד: Engineering manager.', doing: '', branch: '', model: '', updated: '2026-12-15T09:55:00+02:00', tab: null, sessions: [] },
  { id: 'daily-doc-update', title: 'עדכון יומי של המסמך', track: 'build', state: 'working', what: 'משימה מתוזמנת שמעדכנת את מסמך המוצר כל יום, בהקמה עכשיו.', doing: '', branch: '', model: '', updated: '2026-12-14T14:00:00+02:00', tab: TABS.plan, sessions: [] },
  { id: 'auto-tests', title: 'בניית מערכת בדיקות אוטומטיות', track: 'build', state: 'todo', what: 'בניית הכלי: בדיקות Playwright שרצות לבד על אתר הבדיקה. התוצאות שלהן מוצגות במוצר, באיכות המוצר.', doing: '', branch: '', model: '', updated: '2026-12-14T14:00:00+02:00', tab: TABS.plan, sessions: [] },
  { id: 'bug-tracking', title: 'מעקב באגים', track: 'product', state: 'waiting', what: 'רשימת באגים ב-GitHub Issues ושרשור קבוע לתיקונם.', doing: '', branch: '', model: '', updated: '2026-12-14T14:00:00+02:00', tab: TABS.plan, sessions: [] },
  { id: 'release-log', title: 'יומן גרסאות ומספר גרסה', track: 'build', state: 'working', what: 'כל העלאה מקבלת מספר גרסה ורישום ביומן, כדי לדעת מה עלה ומתי.', doing: '', branch: '', model: '', updated: '2026-12-14T14:00:00+02:00', tab: TABS.plan, sessions: [] },
  { id: 'backup-procedure', title: 'נוהל גיבוי, אתר בדיקה ואתר חי', track: 'build', state: 'working', what: 'סדר קבוע: גיבוי, בדיקה באתר הבדיקה, ורק אז אתר חי.', doing: '', branch: '', model: '', updated: '2026-12-14T14:00:00+02:00', tab: TABS.plan, sessions: [] },
  { id: 'branch-cleanup', title: 'ניקוי ענפים שאוחדו', track: 'build', state: 'waiting', what: 'לסגור ענפים שכבר נמצאים בענף המאוחד. לא נמחק דבר בלי אישור שלך.', doing: '', branch: '', model: '', updated: '2026-12-14T14:00:00+02:00', tab: null, sessions: [] },
  { id: 'budget-tracking', title: 'מעקב עלות מול תקציב', track: 'build', state: 'todo', what: 'מעקב חודשי אחרי הוצאות מול תקציב של 100 דולר.', doing: '', branch: '', model: '', updated: '2026-12-14T14:00:00+02:00', tab: null, sessions: [] },
  { id: 'host-reveal-hint', title: 'מארח: רמז שצריך לחשוף תשובה לפני "שאלה הבאה"', track: 'product', state: 'todo', what: 'מי שמנהל לא מקבל שום רמז שצריך לחשוף את התשובה לפני המעבר לשאלה הבאה. נמצא בבדיקת טלפון.', doing: '', branch: '', model: '', updated: '2026-12-14T17:30:00+02:00', tab: null, sessions: [] },
  { id: 'player-final-buttons', title: 'מסך סיום לשחקן: אין כפתורים', track: 'product', state: 'todo', what: 'במסך האחרון של השחקן אין כפתורים (שחק שוב / יציאה). נמצא בבדיקת טלפון.', doing: '', branch: '', model: '', updated: '2026-12-14T17:30:00+02:00', tab: null, sessions: [] },
  { id: 'new-run-without-cancel', title: 'באג בינוני: משחק חדש בלי לבטל את הקודם', track: 'product', state: 'todo', what: 'התחלת משחק חדש בלי לבטל את ההפעלה הקודמת מתנהגת לא נכון. לטפל באיחוד האתגרים.', doing: '', branch: '', model: '', updated: '2026-12-14T17:30:00+02:00', tab: null, sessions: [] },
  { id: 'emoji-icons-editor', title: 'אייקוני אימוג\'י ב"תצוגה בנייד" ו"אפס לינק"', track: 'product', state: 'todo', what: 'יש אימוג\'י ליד "תצוגה בנייד" ו"אפס לינק", בניגוד לכלל שאין אימוג\'י כאייקונים. להחליף בסט אייקונים.', doing: '', branch: '', model: '', updated: '2026-12-14T17:30:00+02:00', tab: null, sessions: [] },
  { id: 'groups-split', title: 'חלוקה לקבוצות', track: 'product', state: 'todo', priority: 'next', what: 'חלוקה אקראית מאוזנת אוטומטית, ושיבוץ ידני על ידי המנחה. בחירה עצמית כבר קיימת.', doing: '', branch: '', model: '', updated: '2026-12-15T02:30:00+02:00', tab: null, sessions: [], source: 'backlog', subtasks: [['בחירת קבוצה ושינוי שם בידי השחקן', true], ['חלוקה אקראית מאוזנת אוטומטית', false], ['שיבוץ ידני על ידי המנחה', false], ['תצוגת החלוקה במסך המנחה', false], ['בדיקה בטלפונים', false]] },
  { id: 'task-order-modes', title: 'מצבי סדר משימות לכל קבוצה', track: 'product', state: 'waiting', priority: 'next', what: 'אותו סדר לכולן, רוטציה או אקראי מאוזן. בתכנון, ממתין לתשובות שלך.', doing: '', branch: '', model: '', updated: '2026-12-15T02:30:00+02:00', tab: null, sessions: [], source: 'backlog', subtasks: [['החלטה: אילו מצבים נכנסים ומה ברירת המחדל', false], ['מצב: אותו סדר לכולן', false], ['מצב: רוטציה בין קבוצות', false], ['מצב: אקראי מאוזן', false], ['בדיקה בטלפונים', false]] },
  { id: 'show-name-before-start', title: 'הצגת שם הפעילות לפני שהמנחה לוחץ התחל', track: 'product', state: 'todo', priority: 'next', what: 'דורש שינוי בכללי Firebase.', doing: '', branch: '', model: '', updated: '2026-12-15T02:30:00+02:00', tab: null, sessions: [], source: 'backlog', subtasks: [['עדכון כללי Firebase', false], ['הצגת השם במסך ההצטרפות', false], ['בדיקה', false]] },
  { id: 'firebase-index', title: 'פריסת אינדקס כללי Firebase לחיפוש לפי PIN', track: 'product', state: 'waiting', priority: 'next', what: 'משימה קטנה, רק בהוראתך.', doing: '', branch: '', model: '', updated: '2026-12-15T02:30:00+02:00', tab: null, sessions: [], source: 'backlog', subtasks: [['פריסת האינדקס (joinCode)', false], ['בדיקה שההצטרפות עובדת', false]] },
  { id: 'host-redesign', title: 'עיצוב מחדש של מסך המנחה במשחק', track: 'product', state: 'todo', priority: 'later', what: 'עיצוב חדש למסך המנחה בזמן משחק.', doing: '', branch: '', model: '', updated: '2026-12-15T02:30:00+02:00', tab: null, sessions: [], source: 'backlog', subtasks: [['הגדרת מטרת המסך', false], ['עיצוב', false], ['בנייה', false], ['בדיקה בטלפונים', false]] },
  { id: 'colors-per-quiz', title: 'צבעים לפי חידון', track: 'product', state: 'todo', priority: 'later', what: 'ערכת צבעים נפרדת לכל חידון, אחרי מדריך הסגנון. עיצוב השחקן נפרד מעיצוב הניהול.', doing: '', branch: '', model: '', updated: '2026-12-15T02:30:00+02:00', tab: null, sessions: [], source: 'backlog', subtasks: [['החלטה על ערכות הצבעים', false], ['בחירת צבעים בעורך', false], ['הצגה אצל השחקן ובמסך הגדול', false]] },
  { id: 'english-version', title: 'גרסה באנגלית לכל המערכת', track: 'product', state: 'todo', priority: 'later', what: 'תמיכה בעברית ובאנגלית בכל הממשק, כולל מעבר בין RTL ל-LTR. נוגע בהרבה קבצים.', doing: '', branch: '', model: '', updated: '2026-12-15T02:30:00+02:00', tab: null, sessions: [], source: 'backlog', subtasks: [['תשתית תרגום (i18n)', false], ['העברת כל הטקסטים', false], ['מעבר RTL ל-LTR', false], ['בדיקה בשתי השפות', false]] },
  { id: 'multi-users', title: 'משתמשים מרובים וניהול משתמשים', track: 'product', state: 'todo', priority: 'later', what: 'חידונים לכל משתמש ומסך ניהול למנהלת. כרגע רק את משתמשת.', doing: '', branch: '', model: '', updated: '2026-12-15T02:30:00+02:00', tab: null, sessions: [], source: 'backlog', subtasks: [['כניסה עם Firebase Auth', true], ['חידונים לכל משתמש', true], ['מסך ניהול משתמשים למנהלת', true], ['פתיחה למשתמשים נוספים', false]] },
  { id: 'style-guide-2', title: 'מדריך סגנון שלב 2', track: 'build', state: 'todo', priority: 'later', what: 'מעבר כל המסכים לטוקנים ולרכיבי src/ui המשותפים, הסרת רכיבים שלא בשימוש ואיחוד ערכות האייקונים.', doing: '', branch: '', model: '', updated: '2026-12-15T02:30:00+02:00', tab: null, sessions: [], source: 'backlog', subtasks: [['מעבר המסכים לטוקנים', false], ['הסרת AnswerTiles ו-Timer שלא בשימוש', false], ['איחוד ערכות האייקונים', false]] },
  { id: 'style-playground', title: 'מגרש משחקים של מדריך הסגנון', track: 'build', state: 'todo', priority: 'later', what: 'דף שמראה את הרכיבים בפעולה.', doing: '', branch: '', model: '', updated: '2026-12-15T02:30:00+02:00', tab: null, sessions: [], source: 'backlog', subtasks: [['הגדרת מה מוצג', false], ['בנייה', false]] },
  { id: 'join-back-button', title: 'כפתור חזרה במסך ההצטרפות של משתתף', track: 'product', state: 'todo', priority: 'later', what: 'אופציונלי.', doing: '', branch: '', model: '', updated: '2026-12-15T02:30:00+02:00', tab: null, sessions: [], source: 'backlog', subtasks: [['הוספת הכפתור', false], ['בדיקה בטלפון', false]] },
  { id: 'done-scoring', title: 'ניקוד', track: 'product', state: 'done', priority: 'later', what: 'בוצע ואוחד.', doing: '', branch: '', model: '', updated: '2026-12-15T02:30:00+02:00', tab: null, sessions: [], source: 'backlog', subtasks: [] },
  { id: 'done-group-pick', title: 'בחירת קבוצה ושינוי שם', track: 'product', state: 'done', priority: 'later', what: 'בוצע ואוחד.', doing: '', branch: '', model: '', updated: '2026-12-15T02:30:00+02:00', tab: null, sessions: [], source: 'backlog', subtasks: [] },
  { id: 'done-selfie-join', title: 'סלפי ואווטר בהצטרפות', track: 'product', state: 'done', priority: 'later', what: 'בוצע ואוחד.', doing: '', branch: '', model: '', updated: '2026-12-15T02:30:00+02:00', tab: null, sessions: [], source: 'backlog', subtasks: [] },
  { id: 'done-friday-merge', title: 'מיזוג ענפי יום שישי ל-main', track: 'product', state: 'done', priority: 'later', what: 'בוצע, גרסה 0.3.19 ב-main.', doing: '', branch: '', model: '', updated: '2026-12-15T02:30:00+02:00', tab: null, sessions: [], source: 'backlog', subtasks: [] },
];

// Epics group cards by topic. A card's epic is set here (EPIC_OF) so each card stays one simple line above.
export const EPICS = [
  { id: 'groups', title: 'קבוצות', en: 'Groups', track: 'product' },
  { id: 'design', title: 'מדריך סגנון ועיצוב', en: 'Style and design', track: 'product' },
  { id: 'quality', title: 'איכות המוצר', en: 'Product quality', track: 'product' },
  { id: 'game-screens', title: 'מסכי המשחק', en: 'Game screens', track: 'product' },
];
const EPIC_OF = {
  'groups-split': 'groups', 'task-order-modes': 'groups', 'done-group-pick': 'groups',
  'style-guide': 'design', 'style-guide-2': 'design', 'style-playground': 'design', 'visual-language': 'design', 'colors-per-quiz': 'design',
  'bug-tracking': 'quality', 'auto-tests': 'quality', 'host-reveal-hint': 'quality', 'player-final-buttons': 'quality', 'new-run-without-cancel': 'quality', 'emoji-icons-editor': 'quality',
  'host-redesign': 'game-screens', 'join-back-button': 'game-screens',
};
TASKS.forEach((t) => { if (EPIC_OF[t.id]) t.epic = EPIC_OF[t.id]; });

// Notion snapshot: read-only copy of the Notion backlog (src/internal/data/notionSnapshot.json, refreshed on request).
// Merged by card id: the snapshot wins for name, status, priority, track and epic; subtasks, branch info and the rest stay from TASKS above.
const SNAP_TRACK = { 'מוצר': 'product', 'תשתית עבודה': 'build', 'שיווק': 'strategy' };
const SNAP_PRIO = { 'גבוהה': 'now', 'רגילה': 'next', 'נמוכה': 'later' };
const SNAP_STATE = { 'לביצוע': 'todo', 'בעבודה': 'working', 'הושלם': 'done' };
export const SNAPSHOT_DATE = snapshot.generatedAt;
export const SNAPSHOT_COUNT = snapshot.cards.filter((c) => !c.id.startsWith('epic-')).length;
snapshot.cards.forEach((c) => {
  const track = SNAP_TRACK[c.track] || 'product';
  if (c.id.startsWith('epic-')) {
    const id = c.id.slice(5);
    const title = c.name.replace(/^אפיק:\s*/, '');
    const e = EPICS.find((x) => x.id === id);
    if (e) Object.assign(e, { title, track }); else EPICS.push({ id, title, en: '', track });
    return;
  }
  const state = c.status === 'הושלם' ? 'done' : c.waiting ? 'waiting' : SNAP_STATE[c.status] || 'todo';
  const next = { title: c.name, track, state, priority: SNAP_PRIO[c.priority] || 'next', epic: c.parent ? c.parent.slice(5) : undefined };
  const t = TASKS.find((x) => x.id === c.id);
  if (t) Object.assign(t, next);
  else TASKS.push({ id: c.id, what: '', doing: '', branch: '', model: '', updated: snapshot.generatedAt, tab: null, sessions: [], ...next });
});
TASKS.forEach((t) => { if (!t.epic) delete t.epic; });

// Her own arrangement, kept in this browser: which track a card or epic sits in, manual order, manual mode.
// { cards: { id: { track } }, epics: { id: { track } }, order: [ids], manual: bool }
const OV_KEY = 'dash-overrides';
const BASE_TRACK = new Map(TASKS.map((t) => [t.id, t.track]));
export function loadOv() { try { return JSON.parse(localStorage.getItem(OV_KEY)) || {}; } catch { return {}; } }
export function saveOv(ov) { try { localStorage.setItem(OV_KEY, JSON.stringify(ov)); } catch { /* private mode */ } window.dispatchEvent(new Event('dash-ov')); }
export function applyOv() {
  const ov = loadOv();
  for (const t of TASKS) t.track = ov.cards?.[t.id]?.track || (t.epic && ov.epics?.[t.epic]?.track) || BASE_TRACK.get(t.id);
}
export const epicTrack = (e) => loadOv().epics?.[e.id]?.track || e.track;
export function moveCard(id, track) { const ov = loadOv(); ov.cards = { ...ov.cards, [id]: { track } }; saveOv(ov); }
export function moveEpic(epic, track) {
  const ov = loadOv();
  ov.epics = { ...ov.epics, [epic]: { track } };
  ov.cards = Object.fromEntries(Object.entries(ov.cards || {}).filter(([id]) => TASKS.find((t) => t.id === id)?.epic !== epic)); // the epic decides again
  saveOv(ov);
}
export function setManual(v) { const ov = loadOv(); ov.manual = v; saveOv(ov); }
export function setOrder(ids) { const ov = loadOv(); ov.order = [...ids, ...(ov.order || []).filter((x) => !ids.includes(x))]; saveOv(ov); }
if (typeof window !== 'undefined') applyOv();
