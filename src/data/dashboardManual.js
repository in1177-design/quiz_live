// The numbers the dashboard cannot read from Git. Edit here by hand (or ask Claude to update them).
// Everything else on #/dashboard comes from public/dashboard-metrics.json (node scripts/dashboard-metrics.mjs).
// The dashboard shows live data from this computer, so on the hosted site it only links to the local dev server.
export const DASH_PORT = 5331;
export const DASH_LOCAL_URL = `http://localhost:${DASH_PORT}/#/dashboard`;
export const isLocalHost = () => ['localhost', '127.0.0.1', '[::1]'].includes(window.location.hostname);

// Branch -> the Claude thread working on it. Unknown branches show a dash on the dashboard. Fill in by hand.
export const THREADS = {
  dashboard: 'לוח בקרה',
  profile: 'שדות פרופיל ושאלון',
  'claude/combined-1213': 'ענף מאוחד',
  'claude/project-thread-den4j6': 'אירועים',
  'claude/challenge-editor': 'עורך אתגרים',
  'quest-share-live': 'שיתוף חי',
  'quest-share': 'שיתוף',
  appshell: 'מעטפת האפליקציה',
  login: 'כניסה',
  mygames: 'המשחקים שלי',
  'style-fullscreen': 'מדריך סגנון',
};

export const MANUAL = {
  updated: '2026-12-14',
  lastDeploy: '2026-12-11',      // last upload to the live site (share page)
  liveVersion: 'main הישן מ-11.12',  // live site runs old main from 2026-12-11
  budgetUsd: 100,
  spentUsd: null,                // fill in monthly from the account page; null shows "לא הוזן"
  stages: [
    ['1', 'מבנה האפליקציה', 100], ['2', 'שירותים משותפים', 80], ['3', 'סוגי אתגרים', 55], ['4', 'שחקן', 40],
    ['5', 'מארח ומסך גדול', 40], ['6', 'סטודיו ושפות', 50], ['7', 'מנוע ומודל נתונים', 90],
    ['8', 'זהות וחשבונות', 70], ['9', 'מדיה, גלריה ואדמין', 25], ['10', 'בדיקה עם אמא אמיתית', 0],
  ],
  reuse: { shared: 45, partial: 25, duplicate: 30 }, // estimate, to be computed from hub tab 6
  decisions: [
    'אישור העלאה לאתר אחרי בדיקת טלפונים',
    'מחיקת המסמך הישן אחרי העברה לטאבים',
    'שפה ויזואלית וגופן לכל המערכת',
    'שם למוצר',
  ],
  todo: [
    { id: 't1', text: 'לאחד את אירועים 4–6 לענף המאוחד', tag: 'דחוף' },
    { id: 't2', text: 'בדיקת טלפונים, ואז העלאה לאתר', tag: 'דחוף' },
    { id: 't3', text: 'מיזוג ל-main ועדכון יומן גרסאות', tag: 'אחרי הבדיקה' },
    { id: 't4', text: 'נתוני אתגרים מאוחדים, שחקן ומסך גדול', tag: 'הבא' },
    { id: 't5', text: 'ייצוא אקסל ומספר משתתפים באירוע', tag: 'בקלוג' },
    { id: 't6', text: 'דו-לשוניות לאתגרים אחרי האיחוד', tag: 'בקלוג' },
    { id: 't7', text: 'תבניות שאלות אישיות אחרי ה-MVP', tag: 'בקלוג' },
  ],
};
