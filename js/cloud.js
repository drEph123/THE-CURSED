/*
 * THE CURSED — Google sign-in and cloud save.
 * Saves one small file (cursed-save.json) in the player's private Google Drive "app data" area.
 * Only this game can see that file; it does not appear in the player's normal Drive.
 */
(() => {
  'use strict';
  const CLIENT_ID = (window.CURSED_CONFIG && window.CURSED_CONFIG.googleClientId) || '';
  const SCOPE = 'https://www.googleapis.com/auth/drive.appdata openid email profile';
  const FILE = 'cursed-save.json';
  let token = null, tokenExpiry = 0, tokenClient = null, fileId = null, loading = null;
  const listeners = [];

  const cloud = {
    enabled: !!CLIENT_ID,
    signedIn: false,
    user: null,             // { name, email, picture }
    status: CLIENT_ID ? 'Not signed in' : 'Google sign-in is not set up yet',
    onChange(fn) { listeners.push(fn); },
    signIn, signOut, save, load,
  };
  window.CursedCloud = cloud;

  function emit() { listeners.forEach(fn => { try { fn(cloud); } catch (e) { /* */ } }); }
  function setStatus(s) { cloud.status = s; emit(); }
  function remembered() { try { return localStorage.getItem('cursed_google') === '1'; } catch (e) { return false; } }
  function remember(v) { try { localStorage.setItem('cursed_google', v ? '1' : '0'); } catch (e) { /* */ } }

  function loadLibrary() {
    if (loading) return loading;
    loading = new Promise((resolve, reject) => {
      if (window.google && window.google.accounts) { resolve(); return; }
      const s = document.createElement('script');
      s.src = 'https://accounts.google.com/gsi/client'; s.async = true;
      s.onload = () => resolve(); s.onerror = () => reject(new Error('Could not reach Google'));
      document.head.appendChild(s);
    });
    return loading;
  }

  async function signIn(silent) {
    if (!CLIENT_ID) { setStatus('Google sign-in is not set up yet'); return false; }
    try {
      await loadLibrary();
    } catch (e) { setStatus('Could not reach Google. Check your internet.'); return false; }
    return new Promise(resolve => {
      tokenClient = window.google.accounts.oauth2.initTokenClient({
        client_id: CLIENT_ID,
        scope: SCOPE,
        callback: async resp => {
          if (!resp || resp.error) { setStatus(silent ? 'Not signed in' : 'Sign-in was cancelled'); resolve(false); return; }
          token = resp.access_token; tokenExpiry = Date.now() + (resp.expires_in || 3600) * 1000 - 60000;
          cloud.signedIn = true; remember(true);
          try {
            const u = await api('https://www.googleapis.com/oauth2/v3/userinfo');
            cloud.user = { name: u.name || u.given_name || '', email: u.email || '', picture: u.picture || '' };
          } catch (e) { cloud.user = { name: '', email: '', picture: '' }; }
          setStatus('Signed in' + (cloud.user.email ? ' as ' + cloud.user.email : ''));
          resolve(true);
        },
        error_callback: () => { setStatus('Sign-in was cancelled'); resolve(false); },
      });
      tokenClient.requestAccessToken({ prompt: silent ? '' : 'consent' });
    });
  }

  function signOut() {
    if (token && window.google && window.google.accounts) { try { window.google.accounts.oauth2.revoke(token, () => {}); } catch (e) { /* */ } }
    token = null; fileId = null; cloud.signedIn = false; cloud.user = null; remember(false);
    setStatus('Not signed in');
  }

  async function api(url, opts = {}) {
    if (!token || Date.now() > tokenExpiry) { cloud.signedIn = false; setStatus('Session expired. Sign in again to save.'); throw new Error('expired'); }
    const res = await fetch(url, { ...opts, headers: { Authorization: 'Bearer ' + token, ...(opts.headers || {}) } });
    if (res.status === 401) { cloud.signedIn = false; token = null; setStatus('Session expired. Sign in again to save.'); throw new Error('401'); }
    if (!res.ok) throw new Error('HTTP ' + res.status);
    const type = res.headers.get('content-type') || '';
    return type.includes('json') ? res.json() : res.text();
  }

  async function findFile() {
    if (fileId) return fileId;
    const q = encodeURIComponent(`name='${FILE}'`);
    const r = await api(`https://www.googleapis.com/drive/v3/files?spaces=appDataFolder&q=${q}&fields=files(id,modifiedTime)`);
    fileId = r.files && r.files.length ? r.files[0].id : null;
    return fileId;
  }

  async function load() {
    if (!cloud.signedIn) return null;
    try {
      const id = await findFile();
      if (!id) return null;
      const data = await api(`https://www.googleapis.com/drive/v3/files/${id}?alt=media`);
      return typeof data === 'string' ? JSON.parse(data) : data;
    } catch (e) { return null; }
  }

  async function save(obj) {
    if (!cloud.signedIn) return false;
    const body = JSON.stringify(obj);
    try {
      const id = await findFile();
      if (id) {
        await api(`https://www.googleapis.com/upload/drive/v3/files/${id}?uploadType=media`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body });
      } else {
        const boundary = 'cursed' + Date.now();
        const meta = JSON.stringify({ name: FILE, parents: ['appDataFolder'] });
        const multipart = `--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${meta}\r\n--${boundary}\r\nContent-Type: application/json\r\n\r\n${body}\r\n--${boundary}--`;
        const r = await api('https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id', { method: 'POST', headers: { 'Content-Type': 'multipart/related; boundary=' + boundary }, body: multipart });
        fileId = r.id;
      }
      setStatus('Progress saved to Google' + (cloud.user && cloud.user.email ? ' (' + cloud.user.email + ')' : ''));
      return true;
    } catch (e) { return false; }
  }

  // players who signed in before are signed in again on their first tap (Google needs a tap to open its window)
  cloud.wantsAutoSignIn = () => !!CLIENT_ID && remembered() && !cloud.signedIn;
})();
