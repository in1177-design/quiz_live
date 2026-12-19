import { useRef, useState } from 'react';
import { AVATAR_EMOJIS, AVATAR_COLORS } from '../utils/avatars.js';
import { compressImage } from '../utils/compressImage.js';
import { generateId } from '../utils/ids.js';
import { Icon } from './QuestIcons.jsx';
import { uploadImage, selfiePath, selfieFolder } from '../data/index.js';
import { ensureGuestId } from '../auth/index.js';

// `pin`: the join code (or run ref) the guest is joining, so the selfie is stored under that game's
// organizer. `folder` (an event lobby already knows its folder) wins over `pin`. With neither, the
// selfie goes to the shared folder.
export default function AvatarPicker({ value, onChange, pin, folder }) {
  const fileRef = useRef(null);
  const galleryRef = useRef(null);
  const [uploading, setUploading] = useState(false);

  async function handleSelfie(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      // Sign in first: on a direct join (/play, /quest) the guest has no session yet, and uploads need one.
      await ensureGuestId();
      const blob = await compressImage(file, { maxDim: 400, quality: 0.75 });
      const path = selfiePath(generateId(), folder || await selfieFolder(pin));
      const url = await uploadImage(path, blob);
      onChange({ type: 'photo', value: url });
    } catch (err) {
      console.error(err);
      alert('העלאת התמונה נכשלה, נסו שוב או בחרו אבטר');
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  }

  return (
    <div style={{ width: '100%', minWidth: 0 }}>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(38px, 1fr))', gap: 8, marginBottom: 14, width: '100%' }}>
        {AVATAR_EMOJIS.map((emoji, i) => {
          const selected = value?.type === 'emoji' && value.value === emoji;
          return (
            <button
              type="button"
              key={emoji}
              onClick={() => onChange({ type: 'emoji', value: emoji })}
              style={{
                aspectRatio: '1', minWidth: 0, borderRadius: 12, fontSize: 20, border: selected ? '2px solid var(--accent)' : '1px solid var(--border)',
                background: selected ? AVATAR_COLORS[i % AVATAR_COLORS.length] + '33' : 'rgba(255,255,255,0.06)',
                cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 0,
              }}
            >
              {emoji}
            </button>
          );
        })}
      </div>
      {/* Two ways to use your own picture: take a selfie now, or pick one already on the phone. */}
      <input type="file" accept="image/*" capture="user" ref={fileRef} onChange={handleSelfie} style={{ display: 'none' }} />
      <input type="file" accept="image/*" ref={galleryRef} onChange={handleSelfie} style={{ display: 'none' }} />
      {uploading ? (
        <button type="button" className="btn-secondary btn" style={{ width: '100%' }} disabled>מעלה...</button>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
          <button type="button" className="btn-secondary btn" style={{ minWidth: 0, padding: '12px 6px', fontSize: 15, whiteSpace: 'nowrap' }} onClick={() => fileRef.current?.click()}>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}><Icon name="photo" /> צלמו סלפי</span>
          </button>
          <button type="button" className="btn-secondary btn" style={{ minWidth: 0, padding: '12px 6px', fontSize: 15, whiteSpace: 'nowrap' }} onClick={() => galleryRef.current?.click()}>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}><Icon name="image" /> תמונה מהטלפון</span>
          </button>
        </div>
      )}
      {value?.type === 'photo' && (
        <img src={value.value} alt="selfie" style={{ width: 60, height: 60, borderRadius: 12, objectFit: 'cover', marginTop: 10 }} />
      )}
    </div>
  );
}
