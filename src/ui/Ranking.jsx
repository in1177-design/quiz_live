// Rankings, shared by every game type. One component per concept: change it here and the quiz,
// the quest and every future game change with it. Live reference: /#/style
//
// A "competitor" is whoever is ranked: a player in the quiz, a team in a quest.
//   { id, name, score, avatar?, color?, detail?, stats? }
//   avatar: { type: 'photo' | 'emoji', value } (players). color: the team colour (teams).
//   detail: a small line under the name (text or nodes). stats: [{ value, label, icon? }] shown
//   at the end of a Leaderboard row instead of the score.
import { Icon } from './Icon.jsx';
import AvatarBadge from '../components/AvatarBadge.jsx';

const MEDAL = ['var(--medal-gold)', 'var(--medal-silver)', 'var(--medal-bronze)'];
const fade = (c, pct) => `color-mix(in srgb, ${c} ${pct}%, transparent)`;

// A place number in a disc: gold, silver, bronze for 1-3, plain after that.
export function Medal({ place, size = 28 }) {
  return (
    <span style={{
      width: size, height: size, borderRadius: '50%', flexShrink: 0,
      background: MEDAL[place - 1] || 'var(--color-surface-strong)',
      color: place <= 3 ? 'var(--color-on-primary)' : 'var(--color-text)',
      fontWeight: 'var(--fw-black)', fontSize: size * 0.5,
      display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
    }}>
      {place}
    </span>
  );
}

// Places 1-3 on steps: second, first, third. Sizes shrink with the screen, so it fits a phone.
const STEPS = [
  { order: 2, height: 'clamp(120px, 26vh, 250px)', avatar: 'clamp(72px, 14vw, 128px)' },
  { order: 1, height: 'clamp(90px, 19vh, 185px)', avatar: 'clamp(60px, 11vw, 104px)' },
  { order: 3, height: 'clamp(70px, 15vh, 145px)', avatar: 'clamp(60px, 11vw, 104px)' },
];

export function Podium({ top3 }) {
  return (
    <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'center', gap: 'clamp(8px, 2.5vw, 24px)', width: '100%', maxWidth: 920, paddingTop: 'var(--space-10)' }}>
      {STEPS.map((step, idx) => {
        const c = top3[idx];
        if (!c) return <div key={idx} style={{ flex: 1, order: step.order }} />;
        const medal = MEDAL[idx];
        return (
          <div key={c.id || idx} className="pop-in" style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', order: step.order, animationDelay: `${idx * 0.15}s` }}>
            <div style={{ position: 'relative', marginBottom: 'var(--space-3)' }}>
              {idx === 0 && (
                <span style={{ position: 'absolute', bottom: '100%', left: '50%', transform: 'translate(-50%, -6px)', display: 'flex' }}>
                  <Icon name="trophy" size={40} color="var(--color-primary)" />
                </span>
              )}
              <AvatarBadge avatar={c.avatar} color={c.color} name={c.name} size={step.avatar} borderColor={medal} borderWidth={4} glow />
            </div>
            <div style={{ fontWeight: 'var(--fw-black)', fontSize: 'clamp(15px, 2.4vw, 22px)', textAlign: 'center', marginBottom: 'var(--space-1)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', maxWidth: '100%' }}>{c.name}</div>
            <div style={{ background: 'var(--color-surface-strong)', borderRadius: 'var(--radius-pill)', padding: '4px 14px', fontWeight: 'var(--fw-bold)', fontSize: 'clamp(13px, 1.8vw, 17px)', marginBottom: 'var(--space-3)', whiteSpace: 'nowrap' }}>{c.score} נק'</div>
            <div style={{
              width: '100%', height: step.height, borderRadius: 'var(--radius-lg) var(--radius-lg) 0 0',
              background: `linear-gradient(180deg, ${medal}, ${fade(medal, 73)})`,
              display: 'flex', alignItems: 'center', justifyContent: 'center',
            }}>
              <span style={{ fontSize: 'clamp(40px, 8vw, 96px)', fontWeight: 'var(--fw-black)', color: 'var(--color-on-primary)', opacity: 0.45, lineHeight: 1 }}>{idx + 1}</span>
            </div>
          </div>
        );
      })}
    </div>
  );
}

// Every competitor in a row: place, face, name (+ detail line), a bar for their share of the
// leader's score, and the score, or a few stats instead.
// from: the place of the first row (4 when the podium already shows 1-3). bar: show the bars.
export function Leaderboard({ rows, from = 1, bar = true, unit }) {
  const max = Math.max(1, ...rows.map((r) => r.score || 0));
  const faces = rows.some((r) => r.avatar || r.color);
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-3)', width: '100%', maxWidth: 640 }}>
      {rows.map((r, i) => (
        <div key={r.id || i} style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-3)' }}>
          <span style={{ width: 36, display: 'flex', justifyContent: 'center', flexShrink: 0 }}><Medal place={from + i} size={32} /></span>
          {faces && <AvatarBadge avatar={r.avatar} color={r.color} name={r.name} size={36} borderColor="var(--color-border)" />}
          <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 'var(--space-1)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 'var(--space-2)', flexWrap: 'wrap' }}>
              <span style={{ fontWeight: 'var(--fw-black)', fontSize: 'var(--fs-lg)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{r.name}</span>
              {r.detail && <span style={{ color: 'var(--color-text-dim)', fontSize: 'var(--fs-sm)', display: 'inline-flex', alignItems: 'center', gap: 'var(--space-3)' }}>{r.detail}</span>}
            </div>
            {bar && (
              <div style={{ height: 10, borderRadius: 'var(--radius-pill)', background: 'var(--color-surface-strong)', overflow: 'hidden' }}>
                <div style={{ width: `${((r.score || 0) / max) * 100}%`, height: '100%', background: r.color || 'var(--color-primary)', borderRadius: 'inherit' }} />
              </div>
            )}
          </div>
          {r.stats ? r.stats.map((s) => (
            <span key={s.label} style={{ textAlign: 'center', minWidth: 56, flexShrink: 0 }}>
              <span style={{ display: 'block', fontSize: 'var(--fs-xl)', fontWeight: 'var(--fw-black)' }}>{s.value}</span>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, color: 'var(--color-text-dim)', fontSize: 'var(--fs-xs)' }}>{s.icon && <Icon name={s.icon} size={12} />}{s.label}</span>
            </span>
          )) : (
            <span style={{ fontWeight: 'var(--fw-black)', fontSize: 'var(--fs-xl)', minWidth: 44, textAlign: 'center', flexShrink: 0 }}>
              {r.score}{unit && <span style={{ display: 'block', fontSize: 'var(--fs-xs)', color: 'var(--color-text-dim)', fontWeight: 'var(--fw-regular)' }}>{unit}</span>}
            </span>
          )}
        </div>
      ))}
    </div>
  );
}

// The final results: podium for places 1-3, then the leaderboard. Competitors must be sorted.
// listFrom: 4 shows only the places under the podium (quiz); 1 lists everyone again, for rows
// with a score breakdown (quest). max: how many places to list at most.
export function FinalResults({ competitors, listFrom = 4, max = 10 }) {
  const list = competitors.slice(listFrom - 1, max);
  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 'var(--space-8)', width: '100%' }}>
      <Podium top3={competitors.slice(0, 3)} />
      {list.length > 0 && <Leaderboard rows={list} from={listFrom} />}
    </div>
  );
}
