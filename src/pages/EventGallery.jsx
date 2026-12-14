import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button, ChipGroup, Notice, PageHeader, Section } from '../ui';
import { watchEvent, watchPlay, sortedSlots, eventRunRef } from '../data/index.js';
import { runPhotos, photoKey } from '../utils/questRun.js';
import { PhotoCard, Viewer } from './QuestGallery.jsx';
import { errText } from './EventForm.jsx';

// All the photos of one event, by game, for the host (/quest-host?event=<id>&gallery=1). A chip per
// game filters to it. Voting, the winners and the share link stay in each game's own gallery
// (/gallery?pin=<run ref>), opened from here.
export default function EventGallery({ eventId }) {
  const nav = useNavigate();
  const [event, setEvent] = useState(undefined);
  const [play, setPlay] = useState(null);
  const [error, setError] = useState('');
  const [filter, setFilter] = useState('');
  const [view, setView] = useState(null);

  useEffect(() => watchEvent(eventId, setEvent, (e) => { setError(errText(e)); setEvent(null); }), [eventId]);
  useEffect(() => watchPlay(eventId, setPlay, () => setPlay(null)), [eventId]);

  // Quest games that ran, each with its photos (a game attached from before events counts too).
  const games = useMemo(() => sortedSlots(event)
    .filter((s) => s.kind === 'quest' && play?.slots?.[s.slotId]?.run)
    .map((s) => {
      const slot = play.slots[s.slotId];
      // An attached old run keeps its photos under its old code; a game of the event under its run ref.
      const pin = slot.legacy?.pin || eventRunRef(eventId, s.slotId);
      return { ...s, pin, photos: runPhotos(slot.run) };
    }), [event, play, eventId]);

  if (event === undefined) return <Notice>טוען…</Notice>;
  if (!event) return <Notice tone="warning">{error || 'האירוע לא נמצא'}</Notice>;

  const shown = games.filter((g) => !filter || g.slotId === filter);
  const flat = shown.flatMap((g) => g.photos);
  const total = games.reduce((n, g) => n + g.photos.length, 0);

  return (
    <>
      <PageHeader title={`גלריה: ${event.name || 'אירוע'}`} subtitle={total === 1 ? 'תמונה אחת' : `${total} תמונות`}>
        <Button variant="ghost" icon="chevronRight" onClick={() => nav(`/quest-host?event=${eventId}`)}>לאירוע</Button>
      </PageHeader>
      {games.length > 1 && (
        <ChipGroup label="משחק" options={games.map((g) => [g.slotId, g.title || 'בלי שם'])} value={filter} onChange={setFilter} />
      )}
      {!games.length && <Notice>עוד אין משחקי צילום שהופעלו באירוע הזה.</Notice>}
      {shown.map((g) => (
        <Section key={g.slotId} title={`${g.title || 'בלי שם'} · ${g.photos.length === 1 ? 'תמונה אחת' : `${g.photos.length} תמונות`}`}>
          {g.photos.length ? (
            <div className="ev-gallery">
              {g.photos.map((p) => <PhotoCard key={photoKey(p)} aspect="16 / 10" hideVotes p={p} vote={null} onOpen={() => setView(flat.indexOf(p))} />)}
            </div>
          ) : <Notice>אין תמונות במשחק הזה.</Notice>}
          <div style={{ marginTop: 'var(--space-3)' }}>
            <Button size="sm" variant="secondary" icon="image" onClick={() => nav(`/gallery?pin=${g.pin}`)}>הגלריה של המשחק: הצבעות ושיתוף</Button>
          </div>
        </Section>
      ))}
      {view !== null && <Viewer photos={flat} startIndex={view} vote={null} onClose={() => setView(null)} />}
    </>
  );
}
