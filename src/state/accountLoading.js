// Nur Sitzung und Profil entscheiden über den Zugang. Feature-Fehler bleiben lokal.
export function accountMode(auth, localUserId) {
  if (auth.loading) return 'loading';
  if (auth.sessionError) return 'error';
  if (!auth.user) return 'guest';
  if (auth.profileLoading || localUserId !== auth.user.id) return 'loading';
  return auth.profileError || !auth.profile ? 'error' : 'account';
}

// Nur Lesezugriffe. Nach Timeout, Kontowechsel oder Unmount keine späten Ergebnisse übernehmen.
function startRead(load, accept, timeoutMs = 30000) {
  let active = true;
  function cancel() {
    active = false;
    clearTimeout(timer);
  }
  function finish(data, error = null) {
    if (!active) return;
    cancel();
    accept(data, error);
  }
  const timer = setTimeout(() => finish(null, new Error('Request timed out')), timeoutMs);
  Promise.resolve()
    .then(() => active && load())
    .then(
      (data) => finish(data),
      (error) => finish(null, error ?? new Error('Request failed')),
    );
  return cancel;
}

export function startAccountLoad(userId, load, setResult, timeoutMs) {
  return startRead(
    () => load(userId),
    (data, error) => setResult({ userId, ...data, error }),
    timeoutMs,
  );
}

// Ein Auth-Ereignis hat Vorrang vor einer noch ausstehenden Startabfrage.
export function watchSession(auth, accept) {
  const cancel = startRead(async () => {
    const { data, error } = await auth.getSession();
    if (error) throw error;
    return data.session;
  }, accept);

  let active = true;
  let changed = false;
  const { data } = auth.onAuthStateChange((event, session) => {
    // INITIAL_SESSION ohne Sitzung kann auch auf einen Lesefehler folgen.
    if (!active || (event === 'INITIAL_SESSION' && (!session || changed))) return;
    changed = true;
    cancel();
    accept(session, null);
  });
  return () => {
    active = false;
    cancel();
    data.subscription.unsubscribe();
  };
}

export function loadStatus(userId, result) {
  if (!userId) return 'idle';
  if (result.userId !== userId) return 'loading';
  return result.error ? 'error' : 'ready';
}
