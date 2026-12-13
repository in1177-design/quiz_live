import { QRCodeSVG } from 'qrcode.react';
import CopyLinkButton from './CopyLinkButton.jsx';
import { Icon } from './QuestIcons.jsx';

// The permanent join link box: QR, the link, "העתק קישור" and (in the editor) "אפס לינק".
// Shared by the activity card in admin and the host screen, so a design change shows up in both.
export default function JoinLinkPanel({ url, onReset, qrSize = 64, style, label = 'קישור קבוע להצטרפות — אותו קישור בכל הפעלה, אפשר לשתף מראש', children }) {
  return (
    <div style={{ display: 'flex', alignItems: 'stretch', gap: 16, flexWrap: 'wrap', background: 'var(--surface-strong)', borderRadius: 14, padding: 14, ...style }}>
      <div style={{ background: 'white', borderRadius: 10, flexShrink: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 6 }}>
        <QRCodeSVG value={url} size={qrSize} />
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 8, flex: 1, minWidth: 220, justifyContent: 'center' }}>
        <span className="dim" style={{ fontSize: 13, fontWeight: 600 }}>{label}</span>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          <code style={{ fontSize: 13, background: 'var(--bg-1)', padding: '5px 10px', borderRadius: 6, direction: 'ltr', flex: 1, minWidth: 160 }}>{url}</code>
          <CopyLinkButton url={url} />
          {onReset && (
            <button type="button" className="btn btn-secondary" style={{ fontSize: 12, padding: '6px 12px', display: 'flex', alignItems: 'center', gap: 5 }} onClick={onReset}>
              <Icon name="refresh" size={14} /> אפס לינק
            </button>
          )}
        </div>
        {children}
      </div>
    </div>
  );
}
