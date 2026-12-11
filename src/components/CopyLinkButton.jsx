import { useState } from 'react';
import { ShareIcon } from './icons.jsx';

// "העתק קישור" button: copies `url` and shows "הועתק" for 2 seconds. Shared by the activity
// editor card and the host screen, so both look and behave the same.
export default function CopyLinkButton({ url, style, label = 'העתק קישור' }) {
  const [copied, setCopied] = useState(false);

  async function copy() {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (err) {
      console.error(err);
    }
  }

  return (
    <button
      type="button"
      className="btn btn-secondary"
      disabled={!url}
      onClick={copy}
      style={{ fontSize: 12, padding: '6px 12px', display: 'inline-flex', alignItems: 'center', gap: 5, ...style }}
    >
      <ShareIcon size={14} /> {copied ? 'הועתק' : label}
    </button>
  );
}
