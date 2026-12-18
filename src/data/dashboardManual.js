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

  // Where the product runs. Checked 2026-12-14 by reading the deployed site bundles. The live site shows no version number (older than the stamp).
  testVersion: '0.3.19',
  testUrl: 'https://ini-test.web.app',
  liveUrl: 'https://quiz.inithings.net',
  // [version, where it is: live | test | git, what it added]. Newest first. From the release log; verify against hub tab 0א.
  versions: [
    ['0.3.21', 'git', 'לוח בקרה: מפת ענפים במקום אחד'],
    ['0.3.20', 'test', 'לוח בקרה באתר: צילום מצב של הבקלוג מנושן'],
    ['0.3.19', 'test', 'אירועים: המשך, כולל סיכום ושיתוף'],
    ['0.3.17', 'test', 'שדות פרופיל'],
    ['0.3.15', 'test', 'תיקון שיתוף'],
    ['0.3.14', 'test', 'אירועים: כמה משחקים באירוע אחד'],
    ['0.3.13', 'test', 'איחוד רכיבים: שאלה היא רכיב אחד'],
    ['0.2.0', 'test', 'מעטפת אפליקציה ושכבת נתונים'],
    ['0.1.0', 'live', 'הגרסה החיה: חידון ופעילות צילום'],
  ],
  // [number, what is done, what is missing]. Draft written from the stage names, percentages and the commit log. Edit by hand.
  stageNotes: {
    1: ['מעטפת עם תפריט, סרגל עליון וניווט תחתון בכל המסכים', 'אין מה שחסר'],
    2: ['רכיבים משותפים: כרטיסים, כפתורים, שדות וצ׳יפים', 'חלק מהמסכים הישנים עדיין לא משתמשים בהם'],
    3: ['חידון ופעילות צילום עובדים', 'איחוד לרכיב אחד ועוד סוגי אתגרים'],
    4: ['מסך הצטרפות משותף עם דמות ושם', 'חוויית משחק מלאה ובדיקה על טלפונים אמיתיים'],
    5: ['מסך גדול עם תוצאות והסתרת הצבעות עד חשיפה', 'שליטה מלאה למארח ומסך גדול לפעילות'],
    6: ['יצירה ועריכה של חידונים ופעילויות, כולל שכפול', 'דו-לשוניות ועורך אתגרים מאוחד'],
    7: ['שכבת נתונים אחת למשחקים, קבוצות וניקוד', 'נתוני אתגרים מאוחדים'],
    8: ['כניסה, פרופיל ושדות פרופיל', 'שאלון פתיחה והרשאות'],
    9: ['גלריה, תחרות תמונות ומסך נתונים למנהלת', 'ייצוא, ניהול מדיה ואדמין מלא'],
    10: ['עדיין כלום', 'בדיקה עם משתמשת אמיתית בכיתה אמיתית'],
  },
  // Product quality, filled by hand until the bug tracker and automated tests exist. null = not set up yet.
  quality: {
    bugs: { high: null, medium: null, low: null },          // open bugs by severity
    tests: { auto: null, manual: 'בדיקת טלפונים של אירועים ממתינה' }, // what is tested and passing
    liveHealth: null,                                       // is the live site working
    privacy: { stored: null, whoSees: null, rules: null },  // product data privacy
  },
  // Go-to-market facts. null = not decided yet.
  gtm: { name: null, marketingSite: null, firstCustomers: null, competitors: null },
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
