import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { VOTE_CATEGORIES, photoKey, rankPhotos } from '../utils/questRun.js';
import { Icon, Medal } from './QuestIcons.jsx';
import Podium from './Podium.jsx';

// The host's winners announcement, full screen, one step at a time: the winner of each vote
// category (big) with places 2–3, then the winner of each task, then the votes each team got.
// photos: as runPhotos() returns them; counts: voteCounts(run).
// scoreRows: scoreRanking(run) when the game has scoring — adds the final team leaderboard step.

const inl = { display: 'inline-flex', alignItems: 'center', gap: 6 };
const Votes = ({ cat, n, size = 18 }) => <span style={{ ...inl, gap: 4 }}><Icon name={cat} size={size} color="#FFD84D" />{n}</span>;

function GroupChip({ group, size = 14 }) {
  return <span style={{ fontWeight: 800, fontSize: size, padding: '3px 12px', borderRadius: 999, background: group?.color || 'var(--accent)', whiteSpace: 'nowrap' }}>{group?.name}</span>;
}

function CategoryStep({ cat, ranked }) {
  if (!ranked.length) return <div className="dim" style={{ textAlign: 'center', fontSize: 18 }}>עוד אין הצבעות בקטגוריה הזו</div>;
  const [first, ...rest] = ranked;
  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 16, width: '100%' }}>
      <div className="pop-in" style={{ position: 'relative', width: '100%', maxWidth: 560 }}>
        <img src={first.photoURL} alt="" style={{ width: '100%', maxHeight: '48vh', objectFit: 'cover', borderRadius: 20, display: 'block', border: `4px solid ${first.group?.color || 'var(--accent)'}` }} />
        <div style={{ position: 'absolute', top: -18, insetInlineStart: -14 }}><Medal place={1} size={56} /></div>
      </div>
      {first.caption && <div style={{ fontWeight: 900, fontSize: 26, textAlign: 'center' }}>“{first.caption}”</div>}
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap', justifyContent: 'center' }}>
        <GroupChip group={first.group} size={16} />
        <span style={{ fontWeight: 800, fontSize: 18 }}><Votes cat={cat.id} n={first.votes} /></span>
      </div>
      {rest.length > 0 && (
        <div style={{ display: 'flex', gap: 12, justifyContent: 'center', flexWrap: 'wrap', marginTop: 6 }}>
          {rest.slice(0, 2).map((p, i) => (
            <div key={photoKey(p)} style={{ width: 150, display: 'flex', flexDirection: 'column', gap: 6, alignItems: 'center', textAlign: 'center' }}>
              <div style={{ position: 'relative', width: '100%' }}>
                <img src={p.previewURL || p.photoURL} alt="" style={{ width: '100%', aspectRatio: '1', objectFit: 'cover', borderRadius: 14, display: 'block' }} />
                <span style={{ position: 'absolute', top: -10, insetInlineStart: -8 }}><Medal place={i + 2} size={34} /></span>
              </div>
              {p.caption && <div style={{ fontWeight: 700, fontSize: 14 }}>“{p.caption}”</div>}
              <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}><GroupChip group={p.group} size={12} /><span style={{ fontSize: 13, fontWeight: 700 }}><Votes cat={cat.id} n={p.votes} size={14} /></span></div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function TasksStep({ photos, counts }) {
  // Per photo stage, the photo with the most votes in both categories together.
  const byStage = [];
  photos.forEach((p) => {
    const key = `${p.taskId}-${p.stageId}`;
    let s = byStage.find((x) => x.key === key);
    if (!s) { s = { key, title: p.stage?.text, photos: [] }; byStage.push(s); }
    s.photos.push(p);
  });
  const total = (p) => VOTE_CATEGORIES.reduce((n, c) => n + (counts[photoKey(p)]?.[c.id] || 0), 0);
  return (
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 14, width: '100%', maxWidth: 900 }}>
      {byStage.map((s) => {
        const best = [...s.photos].sort((a, b) => total(b) - total(a))[0];
        const votes = best ? total(best) : 0;
        return (
          <div key={s.key} style={{ background: 'var(--surface)', borderRadius: 16, overflow: 'hidden', display: 'flex', flexDirection: 'column' }}>
            {votes > 0 && <img src={best.previewURL || best.photoURL} alt="" style={{ width: '100%', aspectRatio: '4 / 3', objectFit: 'cover', display: 'block' }} />}
            <div style={{ padding: 12, display: 'flex', flexDirection: 'column', gap: 6, textAlign: 'right' }}>
              <div className="dim" style={{ fontSize: 13 }}>{s.title}</div>
              {votes > 0 ? (
                <>
                  {best.caption && <div style={{ fontWeight: 800, fontSize: 16 }}>“{best.caption}”</div>}
                  <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}><GroupChip group={best.group} size={13} /><span style={{ fontWeight: 700, fontSize: 14 }}>{votes} קולות</span></div>
                </>
              ) : <div className="dim">אין הצבעות</div>}
            </div>
          </div>
        );
      })}
    </div>
  );
}

function TeamsStep({ photos, counts, groups }) {
  const rows = groups.map((g) => {
    const mine = photos.filter((p) => p.groupId === g.id);
    const per = Object.fromEntries(VOTE_CATEGORIES.map((c) => [c.id, mine.reduce((n, p) => n + (counts[photoKey(p)]?.[c.id] || 0), 0)]));
    return { g, per, total: Object.values(per).reduce((a, b) => a + b, 0) };
  }).sort((a, b) => b.total - a.total);
  const max = Math.max(1, ...rows.map((r) => r.total));
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12, width: '100%', maxWidth: 640 }}>
      {rows.map((r, i) => (
        <div key={r.g.id} style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <span style={{ width: 40, display: 'flex', justifyContent: 'center' }}><Medal place={i + 1} size={32} /></span>
          <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 6 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
              <span style={{ fontWeight: 800, fontSize: 18 }}>{r.g.name}</span>
              <span style={{ fontSize: 14, fontWeight: 700, ...inl, gap: 12 }}>{VOTE_CATEGORIES.map((c) => <Votes key={c.id} cat={c.id} n={r.per[c.id]} size={15} />)}</span>
            </div>
            <div style={{ height: 12, borderRadius: 999, background: 'var(--surface-strong)', overflow: 'hidden' }}>
              <div style={{ width: `${(r.total / max) * 100}%`, height: '100%', background: r.g.color, borderRadius: 999 }} />
            </div>
          </div>
          <span style={{ fontWeight: 900, fontSize: 22, minWidth: 36, textAlign: 'center' }}>{r.total}</span>
        </div>
      ))}
    </div>
  );
}

// The final team leaderboard: the podium (shared with the quiz) and every team's points by source.
function ScoreStep({ rows }) {
  const parts = [['answers', 'תשובות'], ['speed', 'מהירות'], ['photos', 'תמונות'], ['votes', 'קולות']];
  const used = parts.filter(([k]) => rows.some((r) => r[k] > 0));
  const max = Math.max(1, ...rows.map((r) => r.total));
  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 28, width: '100%', paddingTop: 44 }}>
      <Podium
        crown={<Icon name="trophy" size={44} color="#FFD84D" />}
        top3={rows.slice(0, 3).map((r) => ({ name: r.group.name, score: r.total, color: r.group.color }))}
      />
      <div style={{ display: 'flex', flexDirection: 'column', gap: 12, width: '100%', maxWidth: 640 }}>
        {rows.map((r, i) => (
          <div key={r.group.id} style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <span style={{ width: 40, display: 'flex', justifyContent: 'center' }}><Medal place={i + 1} size={32} /></span>
            <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 6 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                <span style={{ fontWeight: 800, fontSize: 18 }}>{r.group.name}</span>
                <span className="dim" style={{ fontSize: 14 }}>{used.map(([k, label]) => `${label} ${r[k]}`).join(' · ')}</span>
              </div>
              <div style={{ height: 12, borderRadius: 999, background: 'var(--surface-strong)', overflow: 'hidden' }}>
                <div style={{ width: `${(r.total / max) * 100}%`, height: '100%', background: r.group.color, borderRadius: 999 }} />
              </div>
            </div>
            <span style={{ fontWeight: 900, fontSize: 22, minWidth: 48, textAlign: 'center' }}>{r.total}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

export default function QuestWinners({ photos, counts, groups, scoreRows, onClose }) {
  const steps = [
    ...(photos.length ? [
      ...VOTE_CATEGORIES.map((cat) => ({ icon: cat.id, title: `התמונה ${cat.label}`, body: <CategoryStep cat={cat} ranked={rankPhotos(photos, counts, cat.id)} /> })),
      { icon: 'trophy', title: 'המנצחת בכל משימה', body: <TasksStep photos={photos} counts={counts} /> },
      { icon: 'users', title: 'הקולות של כל קבוצה', body: <TeamsStep photos={photos} counts={counts} groups={groups} /> },
    ] : []),
    ...(scoreRows?.length ? [{ icon: 'trophy', title: `הקבוצה המנצחת: ${scoreRows[0].group.name}`, body: <ScoreStep rows={scoreRows} /> }] : []),
  ];
  const [i, setI] = useState(0);
  const go = (d) => setI((x) => Math.min(Math.max(x + d, 0), steps.length - 1));

  useEffect(() => {
    function onKey(e) {
      if (e.key === 'Escape') onClose();
      if (e.key === 'ArrowLeft' || e.key === ' ') go(1);
      if (e.key === 'ArrowRight') go(-1);
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [steps.length]);

  return createPortal(
    <div style={{ position: 'fixed', inset: 0, zIndex: 1100, background: 'linear-gradient(160deg, var(--bg-1), var(--bg-2))', display: 'flex', flexDirection: 'column', color: 'var(--text)' }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '12px 16px' }}>
        <span className="dim" dir="ltr" style={{ fontSize: 14 }}>{i + 1} / {steps.length}</span>
        <button type="button" onClick={onClose} title="סגירה" style={{ background: 'rgba(255,255,255,0.12)', border: 'none', color: 'white', width: 40, height: 40, borderRadius: '50%', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}><Icon name="x" /></button>
      </div>
      <div key={i} className="pop-in" style={{ flex: 1, overflowY: 'auto', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 20, padding: '0 16px 20px' }}>
        <div className="title" style={{ fontSize: 30, textAlign: 'center', ...inl, gap: 10 }}><Icon name={steps[i].icon} size={32} color="#FFD84D" />{steps[i].title}</div>
        {steps[i].body}
      </div>
      <div style={{ display: 'flex', gap: 12, justifyContent: 'center', padding: '12px 16px 20px' }}>
        <button type="button" className="btn btn-secondary" style={inl} disabled={i === 0} onClick={() => go(-1)}><Icon name="chevronRight" /> הקודם</button>
        <button type="button" className="btn" style={inl} disabled={i === steps.length - 1} onClick={() => go(1)}>הבא <Icon name="chevronLeft" /></button>
      </div>
    </div>,
    document.body,
  );
}
