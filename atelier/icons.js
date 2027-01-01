// One set of instrument symbols, all drawn on a 24-unit grid.
const icon = (() => {
  const paths = {
    locked: 'M6 10h12q2 0 2 2v8q0 1-2 1H6q-2 0-2-1v-8q0-2 2-2ZM7 10V7a5 5 0 0 1 10 0v3M12 14v3',
    unlocked: 'M6 10h12q2 0 2 2v8q0 1-2 1H6q-2 0-2-1v-8q0-2 2-2ZM7 10V7a5 5 0 0 1 10 0M12 14v3',
    tune: 'M3 7h3m5 0h10M3 17h10m5 0h3M11 7a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0ZM18 17a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0Z',
    check: 'M4 12l5 5 11-11',
    stop: 'M6 6h12v12H6z',
    save: 'M4 3h13l4 4v14H3V3h1ZM7 3v6h9V3M7 21v-8h10v8',
    calculator: 'M5 2h14v20H5zM8 6h8v3H8zM9 13h.1m3 0h.1m3 0h.1M9 17h.1m3 0h.1m3 0h.1',
    paper: 'M5 2h9l5 5v15H5zM14 2v6h5M8 13h8m-8 4h6',
    layers: 'm2 8 10-5 10 5-10 5ZM2 12l10 5 10-5M2 16l10 5 10-5',
    history: 'M3 9a9 9 0 1 1 0 6M3 4v5h5m4-2v5l3 2',
    menu: 'M2 8h20M2 16h20',
    close: 'M5 5l14 14M19 5 5 19',
    plus: 'M5 12h14M12 5v14',
    minus: 'M5 12h14',
    full: 'M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6',
    exit: 'M9 3v6H3m18 0h-6V3m0 18v-6h6M3 15h6v6',
    sun: 'M12 2v2m0 16v2M2 12h2m16 0h2M4.93 4.93l1.42 1.42m11.3 11.3 1.42 1.42m0-14.14-1.42 1.42M6.35 17.65l-1.42 1.42M17 12a5 5 0 1 1-10 0 5 5 0 0 1 10 0',
    moon: 'M21 14A9.1 9.1 0 0 1 10 3a9.1 9.1 0 1 0 11 11Z',
    play: 'M7 4.9a.8.8 0 0 1 1.2-.7l11 7.1a.8.8 0 0 1 0 1.4l-11 7.1a.8.8 0 0 1-1.2-.7Z',
    pause: 'M6 4h3v16H6zM15 4h3v16h-3z',
    toggle: 'M8 5h8a7 7 0 0 1 0 14H8A7 7 0 0 1 8 5Zm11 7a3 3 0 1 1-6 0 3 3 0 1 1 6 0Z',
    light: 'M10.8 5.2Q22 5.2 22 12t-11.2 6.8Q8.2 12 10.8 5.2ZM2 9l4.8-1.5M2 13l4.8-1.5M2 17l4.8-1.5',
    door: 'M3 20v-8l6.6-7.1Q10.4 4 12 4h8.5v16ZM3 12h17.5m-6 3.2h3',
    garage: 'M2 21V7l10-4 10 4v14M6 21V9h12v12M6 13h12M6 17h12',
    car: 'M3 19v-7l2-2 2-5h10l2 5 2 2v7h-3v-2H6v2ZM5 10h14m-13 3.4h2.5m7 0H18M3 9h1m16 0h1',
    rear: 'M3 19v-8l2-2 2-4h10l2 4 2 2v8h-3v-2H6v2ZM5 9h14M3 12h5m8 0h5m-11 2h4',
    cabin:
      'M21.5 12a9.5 9.5 0 1 1-19 0 9.5 9.5 0 1 1 19 0ZM2.6 11Q12 8.5 21.4 11m-18.6 2Q10 13.5 10.8 21m10.4-8Q14 13.5 13.2 21M13.2 13a1.2 1.2 0 1 1-2.4 0 1.2 1.2 0 1 1 2.4 0Z',
    hood: 'M3 8v9m0-4h3V9h3V7h7v3h2v3l3-2v7h-3v-2h-2v3H9l-3-3v-3m4-9h5m-2.5 0v3',
    trunk:
      'M2 16v-4l4-1 2-4h5l4 4h4l1 5h-3m-4 0H9m-4 0H2m15-8 4-4M9 16a2 2 0 1 1-4 0 2 2 0 1 1 4 0m10 0a2 2 0 1 1-4 0 2 2 0 1 1 4 0',
    power: 'M12 2v9M7 5.2a8.6 8.6 0 1 0 10 0',
    zoom: 'M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0Zm-2 5 6 6M7 10h6m-3-3v6',
    out: 'M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0Zm-2 5 6 6M7 10h6',
    photo: 'M3 7h4l2-3h6l2 3h4q1 0 1 1v11H2V8q0-1 1-1ZM16 13a4 4 0 1 1-8 0 4 4 0 1 1 8 0Z',
    heart: 'M12 21S2 15 2 8.7C2 3.5 8 1 12 6.3 16 1 22 3.5 22 8.7 22 15 12 21 12 21Z',
    compare: 'M2 6h8v12H2zM14 6h8v12h-8z',
    info: 'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0ZM12 11v5m0-8v.4',
    floor: 'm2 8 10-5 10 5-10 5ZM2 12l10 5 10-5M2 16l10 5 10-5',
    share: 'M10 14l4-4m-3-3 3-3a4.25 4.25 0 0 1 6 6l-3 3m-4 4-3 3a4.25 4.25 0 0 1-6-6l3-3',
    rotate: 'M2 12a10 5 0 1 1 20 0c0 2.2-3.1 4.3-7.5 4.9M2 12c0 2.2 3.1 4.3 7.5 4.9M12 3v5m0 8v5',
    reset: 'M12 2v5m0 10v5M2 12h5m10 0h5m-2 0a8 8 0 1 1-16 0 8 8 0 1 1 16 0Z',
    sound: 'M3 9h4l5-4v14l-5-4H3ZM16 9a4 4 0 0 1 0 6m3-9a8 8 0 0 1 0 12',
    mute: 'M3 9h4l5-4v14l-5-4H3ZM17 10l5 5m0-5-5 5',
    grid: 'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
  };
  return (key, fill = false) =>
    '<svg class="icon" aria-hidden="true" viewBox="0 0 24 24" fill="' +
    (fill ? 'currentColor' : 'none') +
    '" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="' +
    paths[key] +
    '"/></svg>';
})();
