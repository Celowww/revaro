// Each level has a landscape photograph and two individual portrait views.
// Positions for the light, exhaust and hit targets use a 960 × 540 plane.
const Fleet = (() => {
  const levels = [
    { id: 'hall', label: '−02', bays: ['m5', 'gt3'], opened: 'hall-doors' },
    { id: 'hall2', label: '−03', bays: ['r35', 'f458'] },
  ];
  const bays = levels[0].bays;
  const levelOf = (id) => Math.max(0,levels.findIndex(level => level.bays.includes(id)));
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
    r35: {
      name: 'Nissan GT-R',
      short: 'GT-R',
      switchLabel: 'GT-R',
      series: 'R35 · 2017',
      rearAction: 'trunk',
      year: 2017,
      yaw: -22,
      side: 1,
      openSide: 1,
      clickRate: 1.03,
      loops: [3.186, 5.61625],
      type: '3.8 V6 Biturbo',
      hp: 570,
      sprint: '2,8',
      torque: 637,
      version: 'nissan-gtr-r35',
      exhaust: 'Fi Exhaust',
    },
    f458: {
      name: 'Ferrari 458 Italia',
      short: '458',
      switchLabel: '458 Italia',
      series: 'F142',
      rearAction: 'engine',
      yaw: -17,
      side: 1,
      openSide: 1,
      clickRate: 1.08,
      loops: [4.940875, 7.98297917],
      type: '4.5 V8',
      hp: 570,
      sprint: '<3,4',
      torque: 540,
      version: 'ferrari-458',
      exhaust: 'Fi Exhaust',
    },
  };
  // Keep the Fi Exhaust comparison available from details and comparison.
  const samples = { r35: garage.r35, f458: garage.f458 };
  const views = ['front', 'door', 'open', 'light', 'rear', 'cabin', 'panorama'];
  const shortcuts = {
    m5: {
      front: [
        [664, 270, 'door', 'Открыть дверь'],
        [289, 272, 'hood', 'Поднять капот'],
      ],
      door: [[690,284,'open','К двери']],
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
        [703, 269, 'door', 'Открыть дверь'],
        [413, 262, 'light', 'Рассмотреть фару'],
      ],
      door: [[746,270,'open','К двери']],
      open: [
        [632, 273, 'cabin', 'В салон'],
        [776, 281, 'front', 'Закрыть дверь'],
      ],
      rear: [[644, 296, 'engine', 'Моторный отсек']],
      engine: [[540, 254, 'rear', 'Закрыть крышку']],
    },
    r35: {
      front: [[687,276,'door', 'Открыть дверь'],[334,277,'hood','Поднять капот']],
      door: [[728,279,'open','К двери']],
      open: [[354,278,'cabin','В салон'],[190,286,'rear','Закрыть дверь']],
      hood: [[357,175,'front','Закрыть капот']],
      rear: [[674,277,'trunk','Открыть багажник'],[390,267,'open', 'Открыть дверь']],
      trunk: [[667,156,'rear','Закрыть багажник']],
    },
    f458: {
      front: [[691,278,'door', 'Открыть дверь'],[412,314,'light','Рассмотреть фару']],
      door: [[721,279,'open','К двери']],
      open: [[342,276,'cabin','В салон'],[183,286,'rear','Закрыть дверь']],
      rear: [[647,246,'engine','Моторный отсек'],[366,278,'open', 'Открыть дверь']],
      engine: [[493,151,'rear','Закрыть крышку']],
    },
  };
  const lamps = {
    'hall-doors': [[157,325,20],[307,326,31],[657,325,33],[798,321,24]],
    hall2: [[163,328,19],[313,331,30],[663,337,29],[804,333,17]],
    'hall2-open': [[163,328,19],[313,331,30],[663,337,29],[804,333,17]],
    'hall2-closer': [[103,276,40],[403,276,41],[577,288,34],[861,286,34]],
    'r35-front': [[201,312,17],[411,319,35],[181,358,10],[411,366,14]],
    'r35-hood': [[201,312,17],[411,319,35],[181,358,10],[411,366,14]],
    'r35-light': [[349,332,105]],
    'f458-front': [[197,312,18],[409,322,35]],
    'f458-light': [[345,319,111]],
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
  const gtrTails = [[589,268,40],[629,271,31],[747,271,20],[763,266,16]];
  const ferrariTails = [[561,268,45],[769,262,34]];
  for (const id of Object.keys(garage)) lamps[id+'-door'] = lamps[id+'-front'];
  const tails = {
    'r35-rear': gtrTails,
    'r35-open': gtrTails,
    'r35-trunk': [[585,268,39],[620,272,28],[749,271,19],[763,266,16]],
    'f458-rear': ferrariTails,
    'f458-open': ferrariTails,
    'f458-engine': [[115,469,92],[913,424,79]],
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
  const r35pipes = [[597,382],[623,381],[767,371],[780,369]];
  const italiaPipes = [[681,364],[695,363],[709,362]];
  const pipes = {
    'r35-rear': r35pipes,
    'r35-trunk': r35pipes,
    'r35-open': r35pipes,
    'f458-rear': italiaPipes,
    'f458-open': italiaPipes,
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
  return { garage, samples, levels, levelOf, bays, views, shortcuts, lamps, tails, pipes, has };
})();
