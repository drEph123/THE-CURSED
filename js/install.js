/*
 * THE CURSED — "Install the app" popup and offline support.
 * Chrome / Edge / Samsung Internet (Android, Windows, Mac, ChromeOS): a real Install button.
 * iPhone / iPad (Safari): explains Share → Add to Home Screen (Apple allows no install button).
 * Other browsers: explains how to install from the browser menu.
 * The popup appears about 5 seconds after the game opens; Settings → "Install the app" works any time.
 */
(() => {
  'use strict';
  const DELAY = 5000;
  const banner = document.getElementById('install');
  const text = banner && banner.querySelector('.itext'), yes = banner && banner.querySelector('.iyes'), no = banner && banner.querySelector('.ino');
  let deferred = null, timerDone = false;

  const standalone = () => (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) || (window.matchMedia && window.matchMedia('(display-mode: fullscreen)').matches) || window.navigator.standalone === true;
  const ua = navigator.userAgent;
  const ios = /iphone|ipad|ipod/i.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const android = /android/i.test(ua);
  const mobile = ios || android || (window.matchMedia && window.matchMedia('(pointer: coarse)').matches);
  const inFrame = (() => { try { return window.self !== window.top; } catch (e) { return true; } })();
  function dismissedRecently() { try { return Date.now() - +(localStorage.getItem('cursed_install_no') || 0) < 24 * 3600 * 1000; } catch (e) { return false; } }

  // offline support (also required by browsers before they offer "Install")
  if ('serviceWorker' in navigator && location.protocol === 'https:' && !inFrame) {
    window.addEventListener('load', () => { navigator.serviceWorker.register('sw.js').catch(() => {}); });
  }

  function help() {
    if (standalone()) return 'The Cursed is already installed on this device.';
    if (deferred) return '';
    if (ios) return 'On iPhone or iPad: tap Share (the square with an arrow), then "Add to Home Screen".';
    if (android) return 'Open your browser menu (⋮) and choose "Install app" or "Add to Home screen".';
    return 'In Chrome or Edge, click the install icon at the right of the address bar.';
  }

  function show(force) {
    if (!banner || standalone() || inFrame) return;
    if (!force && (dismissedRecently() || !timerDone)) return;
    if (deferred) {
      text.innerHTML = '<b>Install The Cursed</b><span>Play full screen, like a real app. It works offline too.</span>';
      yes.textContent = 'Install'; yes.hidden = false;
    } else if (mobile || force) {
      text.innerHTML = '<b>Install The Cursed</b><span></span>';
      text.querySelector('span').textContent = help();
      yes.hidden = true;
    } else return;
    banner.hidden = false;
    requestAnimationFrame(() => banner.classList.add('on'));
  }
  function hide() { if (!banner) return; banner.classList.remove('on'); setTimeout(() => { banner.hidden = true; }, 300); }

  window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); deferred = e; show(false); });
  window.addEventListener('appinstalled', () => { deferred = null; hide(); });
  setTimeout(() => { timerDone = true; show(false); }, DELAY);

  async function prompt() {
    if (!deferred) { show(true); return false; }
    deferred.prompt();
    let ok = false;
    try { ok = (await deferred.userChoice).outcome === 'accepted'; } catch (e) { /* */ }
    deferred = null; hide();
    return ok;
  }
  if (yes) yes.addEventListener('click', prompt);
  if (no) no.addEventListener('click', () => { try { localStorage.setItem('cursed_install_no', String(Date.now())); } catch (e) { /* */ } hide(); });

  window.CursedInstall = { prompt, help, canPrompt: () => !!deferred, installed: standalone };
})();
