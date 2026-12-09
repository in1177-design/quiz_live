import { ref as sRef, uploadBytes, getDownloadURL } from 'firebase/storage';
import { storage } from '../firebase.js';
import { compressImage } from './compressImage.js';

// Uploads a team's photo for one stage and returns its URLs. Every run's photos live under their
// own folder (quest-uploads/{pin}/...) so they can be deleted together later. The photo is uploaded
// at 50% of its width/height (long edge capped at 3000px for 48MP phones); a small preview goes next
// to it for the gallery grid and host table. Used by the task screen and by "replace" in the gallery.
export async function uploadQuestPhoto({ pin, groupId, taskId, stageId, file }) {
  const folder = `quest-uploads/${pin}/${groupId}/${taskId}/${stageId}`;
  const stamp = Date.now();
  const originalRef = sRef(storage, `${folder}/${stamp}.jpg`);
  const previewRef = sRef(storage, `${folder}/${stamp}_preview.jpg`);
  const [fullBlob, previewBlob] = await Promise.all([
    compressImage(file, { scale: 0.5, maxDim: 3000, quality: 0.85 }),
    compressImage(file, { maxDim: 800, quality: 0.8 }),
  ]);
  await Promise.all([
    uploadBytes(originalRef, fullBlob, { contentType: 'image/jpeg' }),
    uploadBytes(previewRef, previewBlob, { contentType: 'image/jpeg' }),
  ]);
  const [photoURL, previewURL] = await Promise.all([getDownloadURL(originalRef), getDownloadURL(previewRef)]);
  return { photoURL, previewURL };
}
