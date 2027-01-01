'use strict';
(() => {
  const menu = document.getElementById('menuToggle');
  const nav = document.getElementById('mainNav');
  function setMenu(open) {
    if (!menu || !nav) return;
    nav.classList.toggle('active', open);
    menu.setAttribute('aria-expanded', String(open));
    menu.setAttribute('aria-label', open ? 'Close navigation' : 'Open navigation');
  }
  if (menu && nav) {
    menu.addEventListener('click', () => setMenu(menu.getAttribute('aria-expanded') !== 'true'));
    nav.querySelectorAll('a').forEach(link => link.addEventListener('click', () => setMenu(false)));
    document.addEventListener('keydown', event => {
      if (event.key === 'Escape' && menu.getAttribute('aria-expanded') === 'true') {
        setMenu(false); menu.focus();
      }
    });
    if (typeof window.matchMedia === 'function') {
      const mobile = window.matchMedia('(max-width: 768px)');
      if (typeof mobile.addEventListener === 'function') mobile.addEventListener('change', () => setMenu(false));
    }
  }

  // Keep native fragment navigation and the browser's Back button working.
  // All content stays visible when JavaScript, animations or observers are unavailable.
  let pendingInstall = null;
  let dismissed = false;
  const banner = document.getElementById('pwaBanner');
  const install = document.getElementById('installPWA');
  const close = document.getElementById('closePWABanner');
  function hideBanner() { banner?.classList.remove('show'); }
  window.addEventListener('beforeinstallprompt', event => {
    if (!banner || !install || !close || dismissed) return;
    event.preventDefault();
    pendingInstall = event;
    banner.classList.add('show');
  });
  close?.addEventListener('click', () => { dismissed = true; pendingInstall = null; hideBanner(); });
  install?.addEventListener('click', async () => {
    const prompt = pendingInstall;
    if (!prompt) return;
    pendingInstall = null;
    install.disabled = true;
    try { await prompt.prompt(); await prompt.userChoice; }
    catch { /* The browser may revoke or cancel the prompt. */ }
    finally { hideBanner(); install.disabled = false; }
  });
  window.addEventListener('appinstalled', () => { pendingInstall = null; dismissed = true; hideBanner(); });
  if ('serviceWorker' in navigator && window.isSecureContext) {
    navigator.serviceWorker.register('/sw.js').catch(() => {});
  }
})();
