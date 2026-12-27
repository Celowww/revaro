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
  const sources = {yt:'youtube',ig:'instagram',th:'threads',tt:'tiktok',tg:'telegram'};
  const invites = {
  "yt": "https://t.me/+DhpWZeKY3K8xZTli",
  "ig": "https://t.me/+KlgKYy-fwD82MTEy",
  "tt": "https://t.me/+4FZrnWLWai0wNWE6",
  "th": "https://t.me/+FRzr_lRxqiwwYTM6",
  "site": "https://t.me/+hYXlFIIfkVs4ZWEy",
  "web-yt": "https://t.me/+dRvMeY3xgL9kODZi",
  "web-ig": "https://t.me/+friokbUzMuc4MzMy",
  "web-tt": "https://t.me/+m6mQ1CguIn5mNDM6",
  "web-th": "https://t.me/+xqwPf95wif4xNjky",
  "web-tg": "https://t.me/+HzfmDkEjBE1hZDUy"
};
  const route = document.currentScript?.dataset.route;
  if (route && Object.hasOwn(sources,route) && !document.currentScript.dataset.invite) {
    const url = new URL('/',location.origin);
    url.searchParams.set('utm_source',sources[route]);
    url.searchParams.set('utm_medium',route==='tg'?'channel':'profile');
    url.searchParams.set('utm_campaign',site+'_'+route);
    if(site==='revaro-ai') url.hash='prompts';
    location.replace(url.href);
    return;
  }
  if (route) {
    params.set('utm_source',sources[route]);
    params.set('utm_medium','profile');
    params.set('utm_campaign',site+'_'+route);
  }
  const clean = (v, n) => (v || '').trim().slice(0, n) || null;
  const refHost = (() => {
    try {
      const r = document.referrer ? new URL(document.referrer).hostname.replace(/^www\./, '') : '';
      return r && r !== host ? r.slice(0, 120) : null;
    } catch { return null; }
  })();
  const inferred = Object.values(sources).find(name =>
    (refHost||'').split('.').includes(name)) || (refHost==='t.me'?'telegram':null);
  const source = params.get('utm_source') || inferred;
  const code = Object.keys(sources).find(k=>sources[k]===source);
  const device = innerWidth <= 820 ? 'mobile' : 'desktop';
  const pagePath = (location.pathname || '/').slice(0, 200);

  function send(event, target) {
    const payload = {
      site,
      event,
      path: pagePath,
      target: clean(target, 120),
      ref_host: refHost,
      utm_source: clean(source, 64),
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
  if(route && Object.hasOwn(invites,route)){
    send('cta_click','channel:profile');
    location.replace(invites[route]);
    return;
  }
  if(params.get('utm_campaign')===site+'_'+code){
    const url=new URL(location.href);
    for(const k of ['utm_source','utm_medium','utm_campaign'])url.searchParams.delete(k);
    history.replaceState(history.state,'',url);
  }
  send('pageview', params.get('car') || params.get('prompt') || (params.get('battle') ? params.get('battle').slice(0, 80) : null));

  document.addEventListener('click', (e) => {
    const link = e.target.closest?.('a[href]');
    if (!link) return;
    const href = link.getAttribute('href') || '';
    if (/\.pdf(\?|$)/i.test(href)) {
      send('pdf_download', href.split('/').pop()?.split('?')[0] || 'pdf');
    } else if (/^https:\/\/t\.me\//i.test(href)) {
      const url = new URL(href);
      if (url.pathname.toLowerCase().replace(/\/$/,'') === '/revarocars') {
        send('cta_click','channel:site');
        link.href = invites['web-'+code] || invites.site;
        setTimeout(()=>link.setAttribute('href',href),0);
      } else if (url.pathname.toLowerCase()==='/celowwww') {
        send('cta_click','contact');
      } else {
        send('cta_click','other');
      }
    }
  }, {capture:true, passive:true});
})();
