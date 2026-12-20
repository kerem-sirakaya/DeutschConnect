import { useCallback, useEffect, useState } from 'react';
import { loadStatus, startAccountLoad } from './accountLoading.js';

const EMPTY = { userId: null, error: null };

// load muss eine stabile Funktion sein. Jeder Aufruf besitzt seinen eigenen Retry-Zähler.
export function useAccountLoad(userId, load) {
  const [result, setResult] = useState(EMPTY);
  const [attempt, setAttempt] = useState(0);
  const reload = useCallback(() => {
    setResult(EMPTY);
    setAttempt((n) => n + 1);
  }, []);

  useEffect(() => {
    if (!userId) {
      setResult(EMPTY);
      return;
    }
    return startAccountLoad(userId, load, setResult);
  }, [userId, load, attempt]);

  return { result, setResult, status: loadStatus(userId, result), reload };
}
