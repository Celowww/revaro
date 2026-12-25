'use strict';
(() => {
  const host = location.hostname;
  if (!host || host === 'localhost' || host === '127.0.0.1' || location.protocol === 'file:' || navigator.webdriver) {
    window.revaroTrack = () => {};
    return;
  }
  const script = document.currentScript;
  const site = script?.dataset.site || 'revaro';
  const endpoint = 'https://yzmmgttnmxmwmgezhmwl.supabase.co/rest/v1/site_events';
  const apikey = 'sb_publishable_r7W_TTnkfHTghoEUozq3Bw_uHYTqUry';
  const params = new URLSearchParams(location.search);
  const clean = (v, n) => (v || '').trim().slice(0, n) || null;
  const refHost = (() => {
    try {
      const r = document.referrer ? new URL(document.referrer).hostname.replace(/^www\./, '') : '';
      return r && r !== host ? r.slice(0, 120) : null;
    } catch { return null; }
  })();
  const device = innerWidth <= 820 ? 'mobile' : 'desktop';
  const pagePath = (location.pathname || '/').slice(0, 200);

  function send(event, target) {
    const payload = {
      site,
      event,
      path: pagePath,
      target: clean(target, 120),
      ref_host: refHost,
      utm_source: clean(params.get('utm_source'), 64),
      utm_medium: clean(params.get('utm_medium'), 64),
      utm_campaign: clean(params.get('utm_campaign'), 64),
      device
    };
    try {
      fetch(endpoint, {
        method: 'POST',
        headers: { apikey, 'Content-Type': 'application/json', Prefer: 'return=minimal' },
        body: JSON.stringify(payload),
        keepalive: true,
        credentials: 'omit',
        referrerPolicy: 'no-referrer'
      }).catch(() => {});
    } catch {}
  }

  window.revaroTrack = send;
  send('pageview', params.get('car') || params.get('prompt') || (params.get('battle') ? params.get('battle').slice(0, 80) : null));

  document.addEventListener('click', (e) => {
    const link = e.target.closest?.('a[href]');
    if (!link) return;
    const href = link.getAttribute('href') || '';
    if (/\.pdf(\?|$)/i.test(href)) {
      send('pdf_download', href.split('/').pop()?.split('?')[0] || 'pdf');
    } else if (/^https:\/\/t\.me\//i.test(href)) {
      const target = href.replace(/^https:\/\/t\.me\//i, '').split('?')[0] || 'telegram';
      send('cta_click', 'tg:' + target);
    }
  }, { passive: true });
})();
