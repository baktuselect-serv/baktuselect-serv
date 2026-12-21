/* BAKTUS ÉLECT - client Supabase léger, compatible avec l'application CLIENT.
   Utilise uniquement la clé publique anon/publishable du projet. */
(function () {
  const STORAGE = 'baktus-supabase-session-v2';
  const cfg = window.SUPABASE_CONFIG || window.BAKTUS_SUPABASE || {};
  function base() { return String(cfg.url || '').replace(/\/$/, ''); }
  function headers(access) {
    const h = { apikey: cfg.anonKey, 'Content-Type': 'application/json', Accept: 'application/json' };
    if (access) h.Authorization = 'Bearer ' + access;
    return h;
  }
  async function request(url, options = {}) {
    let response;
    try { response = await fetch(url, options); }
    catch (_) { throw new Error('Connexion réseau impossible. Vérifiez Internet puis réessayez.'); }
    const raw = await response.text();
    let data = null;
    try { data = raw ? JSON.parse(raw) : null; } catch (_) { data = raw; }
    if (!response.ok) {
      const err = new Error(data?.msg || data?.message || data?.error_description || data?.error || ('HTTP ' + response.status));
      err.status = response.status;
      err.code = data?.code || data?.error_code;
      throw err;
    }
    return data;
  }
  function saveSession(session, storageKey = STORAGE) {
    try { localStorage.setItem(storageKey, JSON.stringify(session)); } catch (_) {}
    return session;
  }
  function readSession(storageKey = STORAGE) {
    try { return JSON.parse(localStorage.getItem(storageKey) || 'null'); } catch (_) { return null; }
  }
  function clearSession(storageKey = STORAGE) { try { localStorage.removeItem(storageKey); } catch (_) {} }
  function auth(storageKey = STORAGE) {
    return {
      async signUp({ email, password, options = {} }) {
        try {
          const data = await request(base() + '/auth/v1/signup', {
            method: 'POST', headers: headers(),
            body: JSON.stringify({ email, password, data: options.data || {} })
          });
          if (data?.access_token) saveSession(data, storageKey);
          return { data: { user: data?.user || data, session: data?.access_token ? data : null }, error: null };
        } catch (error) { return { data: { user: null, session: null }, error }; }
      },
      async signInWithPassword({ email, password }) {
        try {
          const data = await request(base() + '/auth/v1/token?grant_type=password', {
            method: 'POST', headers: headers(), body: JSON.stringify({ email, password })
          });
          if (data?.access_token) saveSession(data, storageKey);
          return { data: { user: data?.user || null, session: data || null }, error: null };
        } catch (error) { return { data: { user: null, session: null }, error }; }
      },
      async getSession() { return { data: { session: readSession(storageKey) }, error: null }; },
      async setSession(session) {
        try {
          if (!session?.access_token || !session?.refresh_token) throw new Error('Le lien de récupération est incomplet ou expiré.');
          const user = session.user || await request(base() + '/auth/v1/user', {
            method: 'GET', headers: headers(session.access_token)
          });
          const saved = saveSession({ ...session, user }, storageKey);
          return { data: { session: saved, user }, error: null };
        } catch (error) { return { data: { session: null, user: null }, error }; }
      },
      async exchangeCodeForSession() {
        return { data: { session: null, user: null }, error: new Error('Ce lien utilise un format de connexion non pris en charge. Demandez un nouveau lien de récupération.') };
      },
      async updateUser(attributes) {
        try {
          const session = readSession(storageKey);
          if (!session?.access_token) throw new Error('Votre session a expiré. Connectez-vous à nouveau.');
          const user = await request(base() + '/auth/v1/user', {
            method: 'PUT', headers: headers(session.access_token), body: JSON.stringify(attributes)
          });
          const updated = { ...session, user };
          saveSession(updated, storageKey);
          return { data: { user }, error: null };
        } catch (error) { return { data: { user: null }, error }; }
      },
      async signOut() {
        const session = readSession(storageKey);
        try {
          if (session?.access_token) await request(base() + '/auth/v1/logout', { method: 'POST', headers: headers(session.access_token) });
        } catch (_) {}
        clearSession(storageKey);
        return { error: null };
      },
      async resetPasswordForEmail(email, { redirectTo } = {}) {
        try {
          // Supabase attend redirect_to dans l'URL de /recover, pas dans le JSON.
          const url = new URL(base() + '/auth/v1/recover');
          if (redirectTo) url.searchParams.set('redirect_to', redirectTo);
          await request(url.toString(), {
            method: 'POST', headers: headers(), body: JSON.stringify({ email })
          });
          return { error: null };
        } catch (error) { return { error }; }
      }
    };
  }
  function builder(table, storageKey = STORAGE) {
    let op = 'select', body = null, filters = [], orderSpec = null, limitN = null, selectSpec = '*';
    const b = {
      select(s = '*') { op = 'select'; selectSpec = s; return b; },
      insert(v) { op = 'insert'; body = v; return b; },
      update(v) { op = 'update'; body = v; return b; },
      eq(col, val) { filters.push([col, val]); return b; },
      order(col, { ascending = true } = {}) { orderSpec = { col, ascending }; return b; },
      limit(n) { limitN = n; return b; },
      then(resolve, reject) { return b.exec().then(resolve, reject); },
      catch(reject) { return b.exec().catch(reject); },
      async exec() {
        try {
          const session = readSession(storageKey);
          const access = session?.access_token;
          let url = base() + '/rest/v1/' + encodeURIComponent(table);
          const qs = [];
          if (op === 'select') {
            qs.push('select=' + encodeURIComponent(selectSpec));
            filters.forEach(([c, v]) => qs.push(encodeURIComponent(c) + '=eq.' + encodeURIComponent(String(v))));
            if (orderSpec) qs.push('order=' + encodeURIComponent(orderSpec.col) + '.' + (orderSpec.ascending ? 'asc' : 'desc'));
            if (limitN != null) qs.push('limit=' + encodeURIComponent(limitN));
            if (qs.length) url += '?' + qs.join('&');
            const data = await request(url, { method: 'GET', headers: headers(access) });
            return { data: Array.isArray(data) ? data : (data == null ? [] : [data]), error: null };
          }
          filters.forEach(([c, v]) => qs.push(encodeURIComponent(c) + '=eq.' + encodeURIComponent(String(v))));
          if (qs.length) url += '?' + qs.join('&');
          const data = await request(url, { method: op === 'insert' ? 'POST' : 'PATCH', headers: { ...headers(access), Prefer: 'return=representation' }, body: JSON.stringify(body) });
          return { data, error: null };
        } catch (error) { return { data: null, error }; }
      }
    };
    return b;
  }
  function createClient(_url, _anonKey, options = {}) {
    const storageKey = options?.auth?.storageKey || STORAGE;
    return {
      auth: auth(storageKey),
      from: table => builder(table, storageKey),
      async rpc(name, args = {}) {
        try {
          const session = readSession(storageKey);
          const data = await request(base() + '/rest/v1/rpc/' + encodeURIComponent(name), {
            method: 'POST', headers: headers(session?.access_token), body: JSON.stringify(args || {})
          });
          return { data, error: null };
        } catch (error) { return { data: null, error }; }
      }
    };
  }
  window.supabase = { createClient };
})();
