import { useEffect, useState } from 'react';
import { auth } from '../../auth/index.js';

// The signed-in user: undefined = still checking, null = nobody, else { uid, email, name, ... }.
// If Firebase never answers (offline, blocked) it gives up after 4s and says null, so the sign-in
// form shows instead of a blank page.
export function useAuthUser() {
  const [user, setUser] = useState(undefined);
  useEffect(() => {
    const t = setTimeout(() => setUser((u) => (u === undefined ? null : u)), 4000);
    const off = auth.onAuthChange((u) => { clearTimeout(t); setUser(u); });
    return () => { clearTimeout(t); off(); };
  }, []);
  return [user, setUser];
}
