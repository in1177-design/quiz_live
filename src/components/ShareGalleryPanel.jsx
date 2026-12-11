import { useEffect, useState } from 'react';
import { ref, update } from 'firebase/database';
import { db } from '../firebase.js';
import JoinLinkPanel from './JoinLinkPanel.jsx';
import CopyLinkButton from './CopyLinkButton.jsx';
import { Icon } from './QuestIcons.jsx';
import { questShareUrl, newShareToken } from '../utils/questRun.js';

const inl = { display: 'inline-flex', alignItems: 'center', gap: 6 };
export const DEFAULT_SHARE_MESSAGE = 'היי! הנה הגלריה עם התמונות מהמפגש. תיהנו!';

// Host: a secret link to a clean, read-only gallery of the run's photos (/#/share), to send to the
// participants (WhatsApp). Off until the host creates it; can be switched off or replaced.
export default function ShareGalleryPanel({ pin, run, style }) {
  const token = run.shareToken;
  const runRef = ref(db, `questRuns/${pin}`);
  const url = token ? questShareUrl(pin, token) : '';
  const saved = run.shareMessage ?? DEFAULT_SHARE_MESSAGE;
  const [message, setMessage] = useState(saved);
  useEffect(() => { setMessage(saved); }, [saved]);
  const waText = `${message}\n${url}`;

  if (!token) {
    return (
      <div className="card" style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap', ...style }}>
        <div style={{ flex: 1, minWidth: 200, textAlign: 'right' }}>
          <div style={{ fontWeight: 800, fontSize: 18 }}>שיתוף הגלריה עם המשתתפים</div>
          <div className="dim" style={{ fontSize: 14 }}>קישור לגלריה נקייה עם כל התמונות, בלי המשחק. אפשר לכבות אותו בכל רגע.</div>
        </div>
        <button className="btn" style={inl} onClick={() => update(runRef, { shareToken: newShareToken() })}><Icon name="image" /> יצירת קישור שיתוף</button>
      </div>
    );
  }
  return (
    <JoinLinkPanel url={url} qrSize={110} label="קישור לגלריה לשיתוף. כל מי שיש לו את הקישור רואה את כל התמונות (שמות קבוצות בלבד)" style={style}>
      <textarea className="input" rows={3} dir="rtl" value={message} onChange={(e) => setMessage(e.target.value)}
        onBlur={() => { if (message !== saved) update(runRef, { shareMessage: message }); }}
        style={{ width: '100%', fontSize: 15, textAlign: 'right', resize: 'vertical' }} aria-label="הודעה לשליחה" />
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
        <a className="btn" style={{ ...inl, textDecoration: 'none', fontSize: 13, padding: '6px 12px' }} href={`https://wa.me/?text=${encodeURIComponent(waText)}`} target="_blank" rel="noreferrer">שליחה בווטסאפ</a>
        <CopyLinkButton url={waText} label="העתקת ההודעה עם הקישור" style={{ fontSize: 13 }} />
        <button type="button" className="btn btn-secondary" style={{ ...inl, fontSize: 13, padding: '6px 12px' }} onClick={() => { if (confirm('ליצור קישור חדש? הקישור הישן יפסיק לעבוד.')) update(runRef, { shareToken: newShareToken() }); }}><Icon name="refresh" size={14} /> קישור חדש</button>
        <button type="button" className="btn btn-secondary" style={{ ...inl, fontSize: 13, padding: '6px 12px' }} onClick={() => { if (confirm('לכבות את הקישור? מי שיש לו אותו כבר לא יראה את התמונות.')) update(runRef, { shareToken: null }); }}><Icon name="eyeOff" size={14} /> כיבוי הקישור</button>
      </div>
    </JoinLinkPanel>
  );
}
