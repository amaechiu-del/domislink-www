'use strict';
(() => {
  const button = document.getElementById('enable');
  const stop = document.getElementById('stop');
  const area = document.getElementById('search-area');
  const status = document.getElementById('status');
  let started = false;
  let timer;
  function unavailable() {
    clearTimeout(timer);
    status.textContent = 'Partner search is unavailable right now. Stop and retry, or use the enquiry planner.';
  }
  button.addEventListener('click', () => {
    if (started) return;
    if (!navigator.onLine) {
      status.textContent = 'You are offline. Reconnect before loading the partner search.';
      return;
    }
    started = true;
    button.disabled = true;
    stop.hidden = false;
    area.hidden = false;
    status.textContent = 'Loading the partner search…';
    const script = document.createElement('script');
    script.async = true;
    script.type = 'module';
    script.src = 'https://tpwdgt.com/wl_web/main.js?wl_id=26828';
    script.addEventListener('load', () => {
      clearTimeout(timer);
      status.textContent = 'Partner script loaded. Use the search form if it appears; if not, try the enquiry planner.';
    }, { once: true });
    script.addEventListener('error', unavailable, { once: true });
    timer = setTimeout(unavailable, 20000);
    document.head.appendChild(script);
  });
  stop.addEventListener('click', () => {
    // A fresh document stops all pending partner script activity; consent never persists.
    location.replace(location.pathname);
  });
})();
