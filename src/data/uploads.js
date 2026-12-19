// Where a guest's photos are stored. Photos of a live game or event go under
// events/{organizerUid}/..., so storage rules can let that organizer (and the admin) delete them.
// The organizer is read from the game's public index: play/{eventId}/ownerUid for a game inside an
// event, pins/{code}/ownerUid for a standalone game. When it cannot be found we fall back to the
// old shared folders, so nothing breaks.
import { dbValue } from './core.js';
import { parseRunRef, eventUploadsFolder, runUploadsFolder, playPath, pinPath } from './paths.js';

const LEGACY_PREFIX = 'pin-';

// The folder for everything uploaded during one run (an event slot or a standalone game code).
export async function runPhotoFolder(pin) {
  const code = String(pin || '').trim();
  if (!code) return null;
  const ref = parseRunRef(code);
  try {
    if (ref) {
      const owner = await dbValue(`${playPath(ref.eventId)}/ownerUid`);
      if (owner) return eventUploadsFolder(owner, ref.eventId, ref.slotId);
    } else {
      const owner = await dbValue(`${pinPath(code)}/ownerUid`);
      if (owner) return eventUploadsFolder(owner, `${LEGACY_PREFIX}${code}`);
    }
  } catch (err) {
    console.error('photo folder lookup failed', err);
  }
  return runUploadsFolder(code);
}

// Old folder used before photos were stored per organizer. Still read, and cleaned on delete.
export const legacyRunPhotoFolder = (pin) => runUploadsFolder(String(pin || '').trim());

// Folder for selfies taken while joining with a code: inside the run's folder, else the shared one.
export async function selfieFolder(pin) {
  const base = await runPhotoFolder(pin);
  return base && !base.startsWith('quest-uploads/') ? `${base}/selfies` : 'selfies';
}
