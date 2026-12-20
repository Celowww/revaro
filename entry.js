(() => {
  const logo = document.querySelector('.topbar .brand');
  if (!logo) return;
  let last = 0, taps = 0;
  logo.addEventListener('click', event => {
    const now = performance.now();
    taps = now - last < 950 ? taps + 1 : 1;
    last = now;
    if (taps === 5) {
      event.preventDefault();
      location.assign(new URL('account/', location.href));
    }
  });
})();
