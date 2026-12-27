// The two bays are photographed together. Further cars can be opened
// independently from the catalogue. Coordinates use a 960 × 540 plane.
const Fleet = (() => {
  const bays = ['m5', 'gt3'];
  const garage = {
    m5: {
      name: 'BMW M5',
      short: 'M5',
      switchLabel: 'BMW M5',
      series: 'G90',
      rearAction: 'trunk',
      yaw: -16,
      side: -1,
      clickRate: 0.94,
      loops: [3.8, 7.88604167],
      type: '4.4 V8 Hybrid',
      hp: 727,
      sprint: '3,5',
      torque: 1000,
      version: 'bmw-m5-g90-sedan',
    },
    gt3: {
      name: 'Porsche 911 GT3',
      short: 'GT3',
      switchLabel: '911 GT3',
      series: '992.1',
      rearAction: 'engine',
      yaw: -23,
      side: 1,
      clickRate: 1.09,
      loops: [4.35, 5.32939583],
      gearbox: 'PDK',
      type: '4.0 Flat-6',
      hp: 510,
      sprint: '3,4',
      torque: 470,
      version: 'porsche-911-992-1-gt3',
    },
  };
  // The comparison accepts a sound before the full photographic set exists.
  // A garage entry with the same key takes precedence when the photos are ready.
  const samples = {
    r35: { version: 'nissan-gtr-r35', name: 'Nissan GT-R', short: 'GT-R', loops: [3.186, 5.61625] },
    f458: { version: 'ferrari-458', name: 'Ferrari 458', short: '458 Italia', loops: [4.940875, 7.98297917] },
  };
  const views = ['front', 'open', 'light', 'rear', 'cabin', 'panorama'];
  const shortcuts = {
    m5: {
      front: [
        [664, 270, 'open', 'Открыть дверь'],
        [289, 272, 'hood', 'Поднять капот'],
      ],
      open: [
        [303, 259, 'cabin', 'В салон'],
        [157, 278, 'front', 'Закрыть дверь'],
      ],
      hood: [[386, 147, 'front', 'Закрыть капот']],
      rear: [[337, 297, 'trunk', 'Открыть багажник']],
      trunk: [[382, 147, 'rear', 'Закрыть багажник']],
    },
    gt3: {
      front: [
        [703, 269, 'open', 'Открыть дверь'],
        [413, 262, 'light', 'Рассмотреть фару'],
      ],
      open: [
        [632, 273, 'cabin', 'В салон'],
        [776, 281, 'front', 'Закрыть дверь'],
      ],
      rear: [[644, 296, 'engine', 'Моторный отсек']],
      engine: [[540, 254, 'rear', 'Закрыть крышку']],
    },
  };
  const lamps = {
    hall: [
      [156, 324, 20],
      [307, 325, 31],
      [657, 325, 33],
      [798, 321, 24],
    ],
    'hall-closer': [
      [215, 333, 34],
      [417, 326, 23],
      [554, 326, 26],
      [740, 336, 39],
    ],
    'hall-open': [
      [165, 341, 26],
      [332, 344, 30],
      [630, 343, 34],
      [797, 341, 29],
    ],
    'm5-front': [
      [186, 305, 16],
      [399, 311, 42],
    ],
    'gt3-front': [
      [221, 273, 32],
      [456, 281, 55],
    ],
    'm5-light': [
      [177, 263, 83],
      [361, 275, 79],
    ],
    'gt3-light': [[246, 198, 116]],
    'm5-hood': [
      [199, 314, 16],
      [432, 334, 47],
    ],
  };
  const tails = {
    'm5-rear': [
      [256, 277, 55],
      [442, 275, 116],
    ],
    'm5-trunk': [
      [237, 277, 18],
      [471, 275, 62],
    ],
    'm5-open': [
      [654, 273, 146],
      [835, 267, 40],
    ],
    'gt3-open': [[274, 287, 245]],
    'gt3-rear': [[656, 319, 222]],
  };
  const m5pipes = [
    [239, 383],
    [252, 385],
    [407, 393],
    [430, 393],
  ];
  const pipes = {
    'm5-rear': m5pipes,
    'm5-trunk': m5pipes,
    'gt3-rear': [
      [715, 421],
      [732, 419],
    ],
    'm5-open': [
      [676, 416],
      [701, 414],
      [841, 393],
      [851, 390],
    ],
    'gt3-open': [
      [187, 404],
      [207, 406],
    ],
  };

  function has(id, v) {
    return Object.hasOwn(garage, id) && (views.includes(v) || Object.hasOwn(shortcuts[id], v));
  }
  return { garage, samples, bays, views, shortcuts, lamps, tails, pipes, has };
})();
