// The account profile: who the user is and what she wants to build. Stored at users/{uid} next to
// name and email (admin.js), field by field, so saving one never erases another. Every field is
// optional. The phone is stored only together with its own consent; marketing consent has its own
// switch and a consentAt time that is written only at the moment it turns on.
import { dbValue, dbUpdate, serverTimestamp } from './core.js';
import { currentUid } from './owner.js';

// [key, Hebrew label]. The keys are what the database stores (the rules list the same keys).
export const PROFILE_ROLES = [['committee', 'ועד הורים'], ['parent', 'אירוע לילד או לילדה'], ['hr', 'גיבוש צוות בעבודה'], ['guide', 'הדרכת טיולים'], ['other', 'אחר']];
export const PROFILE_BUILDS = [['barBat', 'בר או בת מצווה'], ['birthday', 'יום הולדת'], ['team', 'גיבוש צוות'], ['trip', 'טיול'], ['other', 'משהו אחר']];
export const PROFILE_HEARD = [['friend', 'חברים'], ['whatsapp', 'קבוצת וואטסאפ'], ['social', 'רשתות חברתיות'], ['search', 'גוגל'], ['other', 'אחר']];
export const PROFILE_NOTE_MAX = 200;

export const profileLabel = (list, key) => (list.find(([k]) => k === key) || [])[1] || '';

// What the screens work with: plain values, never undefined.
export function normalizeProfile(v) {
  const p = v || {};
  return {
    role: p.role || '',
    wantsToBuild: Object.keys(p.wantsToBuild || {}).filter((k) => p.wantsToBuild[k] === true),
    note: p.wantsToBuildNote || '',
    heardFrom: p.heardFrom || '',
    phone: p.phone || '',
    phoneConsent: p.phoneConsent === true,
    marketingConsent: p.marketingConsent === true,
    consentAt: typeof p.consentAt === 'number' ? p.consentAt : null,
  };
}

export async function readMyProfile() {
  return normalizeProfile(await dbValue(`users/${currentUid()}`));
}

// Why the form can't be saved yet, or '' when it can.
export function profileError(form) {
  const digits = (form.phone || '').replace(/\D/g, '');
  if (form.phone.trim() && (digits.length < 9 || digits.length > 13)) return 'מספר הטלפון נראה קצר מדי. אפשר גם להשאיר ריק.';
  if (form.phone.trim() && !form.phoneConsent) return 'כדי לשמור את המספר צריך לאשר יצירת קשר, או למחוק אותו.';
  return '';
}

// Saves the profile fields only (never name/email). `prev` is what was loaded, to know when marketing consent turns on.
export async function saveProfile(form, prev) {
  const phone = form.phone.trim();
  const keep = phone && form.phoneConsent;
  const fields = {
    role: form.role || null,
    wantsToBuild: form.wantsToBuild.length ? Object.fromEntries(form.wantsToBuild.map((k) => [k, true])) : null,
    wantsToBuildNote: form.note.trim().slice(0, PROFILE_NOTE_MAX) || null,
    heardFrom: form.heardFrom || null,
    phone: keep ? phone.slice(0, 20) : null,
    phoneConsent: keep ? true : null,
    marketingConsent: !!form.marketingConsent,
  };
  if (form.marketingConsent && !prev?.marketingConsent) fields.consentAt = serverTimestamp();
  await dbUpdate(`users/${currentUid()}`, fields);
}
