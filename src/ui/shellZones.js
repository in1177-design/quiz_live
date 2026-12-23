// The zones of the app shell: ONE list, shared by the code, the style guide (/#/style, "מעטפת") and the
// sketch (https://claude.ai/artifact/NgasPPGGVwLbfziE6zM3Us, "מפת אזורים"). Same names everywhere.
// Each zone is a fixed shared component with rules. To change a zone, change its component or its
// tokens, never a single screen. A new zone = a new row here + a component in AppShell.jsx / ShellParts.jsx.
export const SHELL_ZONES = [
  { id: 'logo', n: 1, name: 'לוגו', component: 'BrandMark', where: 'תפריט צד (גדול) או סרגל עליון (מובייל)', rule: 'תמיד אותו מקום. השם והסמל מוחלפים במקום אחד בלבד.' },
  { id: 'side', n: 2, name: 'תפריט צד', component: 'SideNav', where: 'מסך גדול, בצד ימין', rule: 'שלושה יעדים ראשיים לכל היותר. הנוכחי מסומן בצהוב. אין תפריט צד במובייל ובעולם המשחק.' },
  { id: 'sub', n: 3, name: 'תפריט משני', component: 'SubTabs / nav.children', where: 'מסך גדול: מקונן בתפריט הצד. מובייל: פס מתחת לסרגל העליון', rule: 'אופציונלי, עד ארבעה פריטים, רק תחת "המשחקים שלי". אין רמה שלישית.' },
  { id: 'users', n: 4, name: 'אזור מנהלת', component: 'SideNav footer', where: 'תחתית תפריט הצד', rule: 'מנהלת בלבד (admins/{uid}): ניהול משתמשים ומדריך סגנון. לא מופיע בתפריט התחתון.' },
  { id: 'top', n: 5, name: 'סרגל עליון', component: 'TopBar', where: 'ראש המסך', rule: 'תמיד קיים. בעולם הניהול: מיקום וכלים. בעולם המשחק: חזרה, שם האירוע וכלים.' },
  { id: 'crumbs', n: 6, name: 'מיקום', component: 'Breadcrumbs', where: 'סרגל עליון, מסך גדול', rule: 'פירורי לחם. האחרון הוא המיקום הנוכחי. מופיע רק כשיש יותר מרמה אחת.' },
  { id: 'tools', n: 7, name: 'כלים', component: 'TopBar tools', where: 'קצה הסרגל העליון', rule: 'שפה, חשבון, התנתקות. כפתורים קטנים בלבד, בלי פעולה ראשית.' },
  { id: 'content', n: 8, name: 'אזור תוכן', component: 'ContentArea', where: 'מרכז המסך', rule: 'היחיד שגולל. ממורכז, רוחב מקסימלי 960 (ניהול) או 560 (משחק). בלי כרטיס בתוך כרטיס.' },
  { id: 'actions', n: 9, name: 'סרגל פעולה', component: 'ActionBar', where: 'תחתית התוכן', rule: 'קבוע, לא גולל. בלי פעולות אין סרגל.' },
  { id: 'primary', n: 10, name: 'כפתור ראשי', component: 'ActionBar, הילד הראשון', where: 'תחילת סרגל הפעולה', rule: 'אחד בכל מסך, צהוב. במובייל ברוחב מלא. פעולה משנית אחריו.' },
  { id: 'bottom', n: 11, name: 'תפריט תחתון', component: 'BottomTabs', where: 'מובייל, תחתית המסך', rule: 'אותם יעדים כמו תפריט הצד, בלי ניהול משתמשים.' },
  { id: 'progress', n: 12, name: 'פס התקדמות', component: 'SegmentedProgress', where: 'עולם המשחק, מתחת לסרגל העליון', rule: 'השלב הנוכחי זוהר. רק בעולם המשחק.' },
];
// How the frame behaves at every width (container width of .sh-frame, so it also holds in a narrow preview).
export const SHELL_BREAKPOINTS = [
  { from: 0, to: 359, name: 'מובייל צר', rule: 'תפריט תחתון, ריווח מצומצם, תוכן ברוחב מלא.' },
  { from: 360, to: 719, name: 'מובייל', rule: 'תפריט תחתון, תפריט משני כפס מתחת לסרגל העליון, כפתור ראשי ברוחב מלא.' },
  { from: 720, to: 959, name: 'טאבלט', rule: 'תפריט צד מכווץ לאייקונים בלבד (76), תפריט משני כפס מתחת לסרגל העליון, מיקום מוצג.' },
  { from: 960, to: 1279, name: 'מסך גדול', rule: 'תפריט צד מלא (232), תפריט משני מקונן בו, התוכן ממורכז עד 960.' },
  { from: 1280, to: null, name: 'מסך רחב', rule: 'תפריט צד רחב יותר (264). התוכן נשאר ברוחב מקסימלי, לא נמתח.' },
];
// The grid inside the content area (zone 8). Columns/gutter follow the same container width as the breakpoints above.
// Margin = the content area's side padding. Content max width 960 (creator) / 560-880 (game); extra width becomes empty margin.
export const SHELL_GRID = [
  { range: '0-359', cols: 4, gutter: 12, margin: 12 },
  { range: '360-719', cols: 4, gutter: 16, margin: 16 },
  { range: '720-959', cols: 8, gutter: 20, margin: 20 },
  { range: '960-1279', cols: 12, gutter: 24, margin: 24 },
  { range: '1280+', cols: 12, gutter: 24, margin: 24 },
];
export const SHELL_GRID_RULES = [
  'כל פריסה בתוך אזור התוכן נבנית מהרכיבים Grid ו-Col. לא כותבים grid או flex ידני במסך.',
  'Col מקבל כמה עמודות הוא תופס בכל רוחב: sm (מתוך 4), md (מתוך 8), lg (מתוך 12). בלי ערך הוא תופס שורה שלמה.',
  'ריווח בין עמודות הוא הגודל המצוין בטבלה (gutter), ובין שורות אותו גודל. אין ריווח קשיח במסך.',
  'במובייל הכול נערם בעמודה אחת. עמודות צד-ליד-צד רק מ-720 ומעלה, אלא אם אלה שני פריטים קטנים (למשל שתי אריחי תשובה).',
  'הסדר בקוד הוא סדר הקריאה. לא משנים סדר חזותי עם CSS, כך שהקריאה והמקלדת נשארות נכונות ב-RTL.',
  'הרשת משרתת את אזור התוכן בלבד. תפריטים וסרגלים קבועים לא יושבים עליה.',
];
const BY_ID = Object.fromEntries(SHELL_ZONES.map((z) => [z.id, z]));
// Spread on a zone's root element. The label feeds the zones overlay (class sh-map on .sh-frame).
export const zone = (id) => ({ 'data-zone': `${BY_ID[id].n} · ${BY_ID[id].name}` });

// The live site (not the test site, not localhost). Test and live are both production builds, so the
// difference is read from the host name at run time. Display only: it hides side-nav rows, it does not protect routes.
export const LIVE_HOSTS = ['quiz-live-9f18c.web.app', 'quiz.inithings.net'];
export const isLiveSite = (hostname) => LIVE_HOSTS.includes(hostname);
