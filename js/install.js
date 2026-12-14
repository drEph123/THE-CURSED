/*
 * THE CURSED — "Install the app" popup and offline support.
 * Android / Chrome / Edge: shows an Install button a few seconds after the game opens.
 * iPhone / iPad: shows how to add the game to the Home Screen (Apple does not allow an install button).
 */
(() => {
  'use strict';
  const DELAY = 5000;
  const banner = document.getElementById('install');
  if (!banner) return;
  const text = banner.querySelector('.itext'), yes = banner.querySelector('.iyes'), no = banner.querySelector('.ino');
  let deferred = null, timerDone = false;

  const standalone = (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) || window.navigator.standalone === true;
  const ios = /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  function dismissedRecently() { try { return Date.now() - +(localStorage.getItem('cursed_install_no') || 0) < 3 * 24 * 3600 * 1000; } catch (e) { return false; } }

  // offline support + required for installing
  if ('serviceWorker' in navigator && location.protocol === 'https:') {
    window.addEventListener('load', () => { navigator.serviceWorker.register('sw.js').catch(() => {}); });
  }

  function show() {
    if (standalone || dismissedRecently() || !timerDone) return;
    if (deferred) {
      text.innerHTML = '<b>Install The Cursed</b><span>Play full screen, like a real app.</span>';
      yes.textContent = 'Install'; yes.hidden = false;
    } else if (ios) {
      text.innerHTML = '<b>Install The Cursed</b><span>Tap <b>Share</b> <span class="share">⬆</span>, then <b>Add to Home Screen</b>.</span>';
      yes.hidden = true;
    } else return;
    banner.hidden = false;
    requestAnimationFrame(() => banner.classList.add('on'));
  }
  function hide() { banner.classList.remove('on'); setTimeout(() => { banner.hidden = true; }, 300); }

  window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); deferred = e; show(); });
  window.addEventListener('appinstalled', () => { deferred = null; hide(); });
  setTimeout(() => { timerDone = true; show(); }, DELAY);

  yes.addEventListener('click', async () => {
    if (!deferred) return;
    deferred.prompt();
    try { await deferred.userChoice; } catch (e) { /* */ }
    deferred = null; hide();
  });
  no.addEventListener('click', () => { try { localStorage.setItem('cursed_install_no', String(Date.now())); } catch (e) { /* */ } hide(); });
})();
