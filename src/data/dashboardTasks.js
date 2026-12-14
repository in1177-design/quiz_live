// Work items shown on the dashboard board. A task is independent of sessions: when a thread ends or another one continues
// the same work, the card stays and the thread is added to its `sessions` list. Edit by hand (or ask Claude).
// id: short stable slug. sessions: [{ title, note? }] the threads that worked on it, oldest first.
// state: working | waiting (waiting for inna) | review (ready for review) | done
// branch: the git branch the task works on, or '' for planning-only tasks. Live numbers are joined by branch name.
// what: one plain sentence on what the task is for. docTab/docTabId: the hub tab that describes it (name shown, id used for the link).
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
];
