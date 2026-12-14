import { useState } from 'react';
import { errorText } from '../../auth/validate.js';

// Runs one async auth call and tracks loading and a form-level error.
// force: 'loading' | 'error' | undefined lets the demo page pin a state without calling anything.
export function useAuthAction(force, forcedErrorText) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  async function run(fn) {
    setLoading(true); setError('');
    try { return await fn(); }
    catch (e) { setError(errorText(e)); }
    finally { setLoading(false); }
  }
  return {
    run,
    loading: force === 'loading' ? true : loading,
    error: force === 'error' ? forcedErrorText : error,
    clearError: () => setError(''),
  };
}
