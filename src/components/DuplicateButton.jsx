import { useState } from 'react';
import { Icon } from './QuestIcons.jsx';

// Duplicate button for a list card: runs `onDuplicate` (async) and shows a short status.
export default function DuplicateButton({ onDuplicate }) {
  const [state, setState] = useState('idle'); // idle | busy | done
  async function run() {
    setState('busy');
    try {
      await onDuplicate();
      setState('done');
      setTimeout(() => setState('idle'), 2000);
    } catch (err) {
      console.error(err);
      alert('השכפול נכשל');
      setState('idle');
    }
  }
  return (
    <button type="button" className="btn btn-secondary" disabled={state === 'busy'} onClick={run} style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
      <Icon name={state === 'done' ? 'check' : 'copy'} size={18} /> {state === 'busy' ? 'משכפל...' : state === 'done' ? 'שוכפל' : 'שכפול'}
    </button>
  );
}
