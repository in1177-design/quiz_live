import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import JSZip from 'jszip';
import { dbWatch, runPath } from '../data/index.js';
import { ensureGuestId } from '../auth/index.js';
import { Icon } from '../components/QuestIcons.jsx';
import AvatarBadge from '../components/AvatarBadge.jsx';
import { PhotoCard, Viewer } from './QuestGallery.jsx';
import { runPhotos, runTasks, photoStages, photoKey, voteCounts, rankPhotos, VOTE_CATEGORIES } from '../utils/questRun.js';

const inl = { display: 'inline-flex', alignItems: 'center', gap: 6 };
const safe = (s) => String(s || '').replace(/[\\/:*?"<>|]+/g, ' ').trim();

// The clean share page of an activity (/#/share?p=PIN&t=TOKEN): read-only, only the photos grouped
// by task, a filter by team, download one photo or all as a zip. No game, no voting, no players'
// names. Works only while the host's token matches run.shareToken.
export default function QuestShare() {
  const [sp] = useSearchParams();
  const pin = sp.get('p') || '';
  const token = sp.get('t') || '';
  const [run, setRun] = useState(undefined);
  const [filter, setFilter] = useState('all');
  const [view, setView] = useState(null);
  const [zipping, setZipping] = useState(null);

  useEffect(() => {
    if (!pin) { setRun(null); return undefined; }
    // A game inside an event (play/...) is readable only when signed in, so a visitor gets the same
    // anonymous guest sign-in the players use; old runs (questRuns/) are public either way.
    let unsub = null;
    let alive = true;
    ensureGuestId().finally(() => {
      if (alive) unsub = dbWatch(runPath(pin), (s) => setRun(s.val()), () => setRun(null));
    });
    return () => { alive = false; if (unsub) unsub(); };
  }, [pin]);

  const ok = run && token && run.shareToken === token;
  if (run === undefined) return <div className="screen"><div className="dim">טוען...</div></div>;
  if (!ok) return <div className="screen"><div className="card" style={{ textAlign: 'center' }}><Icon name="lock" size={28} /><div style={{ fontWeight: 800, marginTop: 8 }}>הקישור לא תקף</div><div className="dim">ייתכן שהוא כובה או הוחלף. אפשר לבקש קישור חדש מהמנחה.</div></div></div>;

  const groups = run.quest?.groups || [];
  const order = (id) => groups.findIndex((g) => g.id === id);
  const all = runPhotos(run).filter((p) => filter === 'all' || p.groupId === filter);
  const sections = [];
  runTasks(run).forEach((task, ti) => photoStages(task).forEach((stage) => {
    const photos = all.filter((p) => p.taskId === task.id && p.stageId === stage.id).sort((a, b) => order(a.groupId) - order(b.groupId));
    if (photos.length) sections.push({ key: `${task.id}-${stage.id}`, n: ti + 1, title: stage.text, photos });
  }));
  const selected = groups.find((g) => g.id === filter);
  const members = Object.entries(run.players || {}).filter(([, p]) => p.groupId === filter).sort(([, a], [, b]) => (a.joinedAt || 0) - (b.joinedAt || 0));
  const flat = sections.flatMap((s) => s.photos);
  // Winners (the top photo of each vote category), only once the host announced them.
  const badges = {};
  if (run.votesRevealed) {
    const counts = voteCounts(run);
    VOTE_CATEGORIES.forEach((c) => {
      const top = rankPhotos(runPhotos(run), counts, c.id)[0];
      if (top) badges[photoKey(top)] = [...(badges[photoKey(top)] || []), c.id];
    });
  }

  async function downloadAll() {
    setZipping(0);
    try {
      const zip = new JSZip();
      for (let i = 0; i < flat.length; i++) {
        const p = flat[i];
        const blob = await (await fetch(p.photoURL)).blob();
        const sec = sections.find((s) => s.photos.includes(p));
        zip.file(`${safe(p.group?.name)}_משימה${sec?.n}_${i + 1}.jpg`, blob);
        setZipping(i + 1);
      }
      const out = await zip.generateAsync({ type: 'blob' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(out);
      a.download = `${safe(run.quest?.title) || 'photos'}.zip`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 5000);
    } catch (err) {
      console.error(err);
      alert('ההורדה נכשלה, נסו שוב');
    } finally {
      setZipping(null);
    }
  }

  const chip = (active, color) => ({ flexShrink: 0, border: `1px solid ${color || 'var(--border)'}`, borderRadius: 999, padding: '7px 14px', fontWeight: 600, fontSize: 14, cursor: 'pointer', background: active ? (color || 'var(--accent)') : 'var(--surface)', color: 'var(--text)', whiteSpace: 'nowrap' });

  return (
    <div className="screen" style={{ padding: '16px 12px 40px' }}>
      <div style={{ width: '100%', maxWidth: 1100, display: 'flex', flexDirection: 'column', gap: 14 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
          <div className="title" style={{ fontSize: 24, flex: 1, minWidth: 180, textAlign: 'right', ...inl, gap: 10 }}><Icon name="image" size={24} /> {run.quest?.title}</div>
          {flat.length > 0 && (
            <button className="btn" style={{ ...inl, padding: '9px 16px', fontSize: 15 }} disabled={zipping !== null} onClick={downloadAll}>
              <Icon name="download" size={16} /> {zipping === null ? 'הורדת כל התמונות' : `מכין... ${zipping}/${flat.length}`}
            </button>
          )}
        </div>
        {groups.length > 1 && (
          <div style={{ display: 'flex', gap: 8, overflowX: 'auto', scrollbarWidth: 'none', marginInline: -12, paddingInline: 12 }}>
            <button type="button" style={chip(filter === 'all')} onClick={() => setFilter('all')}>כל הקבוצות</button>
            {groups.map((g) => <button key={g.id} type="button" style={chip(filter === g.id, g.color)} onClick={() => setFilter(g.id)}>{g.name}</button>)}
          </div>
        )}
        {filter !== 'all' && selected && (
          <div style={{ borderRadius: 14, background: 'var(--surface-strong)', borderRight: `8px solid ${selected.color}`, padding: '10px 14px', display: 'flex', flexDirection: 'column', gap: 8, textAlign: 'right' }}>
            <div style={{ fontWeight: 800, fontSize: 16 }}>{selected.name}</div>
            <div style={{ display: 'flex', gap: '8px 16px', flexWrap: 'wrap' }}>
              {members.map(([id, m]) => (
                <div key={id} style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <AvatarBadge avatar={m.avatar} size={28} borderColor={selected.color} />
                  <span style={{ fontSize: 15 }}>{m.name}</span>
                </div>
              ))}
            </div>
          </div>
        )}
        {!sections.length ? <div className="dim" style={{ textAlign: 'center', padding: 30 }}>עדיין אין תמונות.</div> : sections.map((s) => (
          <section key={s.key} style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <div style={{ display: 'flex', alignItems: 'baseline', gap: 10, textAlign: 'right' }}>
              <span style={{ fontWeight: 900, fontSize: 22, color: 'var(--accent)', flexShrink: 0 }}>{s.n}</span>
              <span style={{ fontWeight: 700, fontSize: 17, flex: 1 }}>{s.title}</span>
              <span className="dim" style={{ fontSize: 13, flexShrink: 0 }}>{s.photos.length} תמונות</span>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))', gap: 10 }}>
              {s.photos.map((p) => <PhotoCard key={photoKey(p)} aspect="16 / 10" hideVotes badges={badges[photoKey(p)]} p={p} vote={null} onOpen={() => setView(flat.indexOf(p))} />)}
            </div>
          </section>
        ))}
      </div>
      {view !== null && <Viewer photos={flat} startIndex={view} vote={null} badges={badges} onClose={() => setView(null)} />}
    </div>
  );
}
