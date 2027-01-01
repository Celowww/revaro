// Run from any directory. No browser, canvas or remote data source required.
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { screen, sizeOf, variants } from './images.mjs';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';
import vm from 'node:vm';
import { release } from './pack.mjs';
import { cost } from '../atelier/insights.js';

const root = fileURLToPath(new URL('../', import.meta.url));
const file = (path) => resolve(root, path);
const source = (path) => readFileSync(file(path), 'utf8');
const readData = (path) => vm.runInNewContext(source(path) + '\nwindow.REVARO_DATA', { window: {} });
const fleet = vm.runInNewContext(source('atelier/models.js') + '\nFleet');
const data = readData('data/fast.js');
const full = readData('data/cars.js');
const prepare = process.argv.includes('--prepare');
const selected = process.argv.find((arg) => arg.startsWith('--model='))?.split('=')[1];
if (selected) assert(Object.hasOwn(fleet.garage, selected), 'Unknown --model');
const index = release(process.argv.includes('--build'));
// The secret floor is loaded on demand, so the document's own src/href
// checks cannot catch a missing scene, portrait, wallpaper or motor clip.
assert(index.includes('id="vault"'), 'Missing secret floor dialog');
assert(existsSync(file('atelier/vault.js')));
assert(existsSync(file('atelier/assets/sounds/v12.mp3')));
assert(existsSync(file('atelier/assets/vault/wallpaper.jpg')));
for (const pose of ['veil', 'front', 'rear', 'doors', 'cockpit', 'engine']) {
  const suffixes = ['.webp', '-phone.webp'];
  if (pose !== 'veil') suffixes.push('.jpg');
  for (const suffix of suffixes) {
    const frame = 'atelier/assets/vault/' + pose + suffix;
    assert(existsSync(file(frame)), frame);
  }
}
for (const [, url] of index.matchAll(/(?:src|href)="([^"]+\.(?:css|js)\?v=[^"]+)"/g))
  assert(existsSync(file(url.split('?')[0])), url);
assert.equal(data.updated, full.updated);
assert.equal(
  JSON.stringify(data.cars),
  JSON.stringify(full.cars),
  'Rebuild data/fast.js for the current catalogue',
);
assert.equal(new Set(data.cars.map((c) => c.id)).size, data.cars.length);
const assigned = new Set();
const levels = new Set();
for (const {id,bays} of fleet.levels) {
  assert(/^hall\d*$/.test(id) && !levels.has(id), 'Duplicate or invalid floor ' + id);
  levels.add(id);
  assert.equal(bays.length, 2, id);
  for(const key of bays) {
    assert(Object.hasOwn(fleet.garage,key) && !assigned.has(key), 'Invalid parking position '+key);
    assigned.add(key);
  }
}
assert.equal(assigned.size, Object.keys(fleet.garage).length, 'Each vehicle needs one parking position');
const versions = new Set();
let images = 0,
  renditions = 0,
  known = 0;
for (const key of variants(fleet)) {
  if(selected && !key.startsWith(selected+'-'))continue;
  renditions += await screen(key,prepare);
  images++;
}
for (const [id, car] of Object.entries(fleet.garage)) {
  if (selected && id !== selected) continue;
  assert(/^[a-z0-9]+$/.test(id), 'Use a short key without hyphens');
  assert(!versions.has(car.version), 'Duplicate version ' + car.version);
  versions.add(car.version);
  const c = data.cars.find((c) => c.id === car.version);
  assert(c, 'Catalogue entry ' + car.version + ' is missing');
  if (car.year) {
    const range = c.engine.match(/(\d+)–(\d+) л\.с\./);
    assert(range && +range[1]===c.hp && +range[2]===car.hp, car.name+' engine range');
    assert(car.series.includes(String(car.year)), 'Identify the displayed year');
  } else if (c.hp) assert.equal(c.hp, car.hp, car.name + ' power');
  assert(['engine', 'trunk'].includes(car.rearAction), car.name + ' rear action');
  const points = fleet.shortcuts[id];
  assert(points, car.name + ' points');
  for (const [pose, actions] of Object.entries(points)) {
    assert(fleet.has(id,pose), 'Invalid pose '+pose);
    for (const [x, y, target, label] of actions) {
      assert(x > 0 && x < 960 && y > 0 && y < 540 && label, car.name + ' hotspot bounds');
      assert(fleet.has(id, target), car.name + ' missing target ' + target);
    }
  }
  const [width,height]=sizeOf(id+'-360-eq');
  assert(width>=1600 && width===height*2, car.name+' equirectangular panorama');
  images++;
  assert(fleet.pipes[id + '-rear']?.length, 'Missing tailpipe positions');
  for (const key of ['front', 'light']) assert(fleet.lamps[id + '-' + key]?.length, car.name + ' headlamps');
  checkSound(id, car);
}
for (const [id, sample] of Object.entries(fleet.samples)) {
  assert(/^[a-z0-9]+$/.test(id), 'Invalid sample key');
  assert(
    data.cars.some((c) => c.id === sample.version),
    'Unknown audio version ' + sample.version,
  );
  if (fleet.garage[id]) assert.equal(fleet.garage[id].version, sample.version);
  checkSound(id, sample);
}
function checkSound(id, car) {
  const wav = readFileSync(file('atelier/assets/sounds/' + id + '.wav'));
  assert.equal(wav.toString('ascii', 8, 12), 'WAVE');
  const offset = wav.indexOf('data', 12);
  assert(offset > 0);
  const duration = wav.readUInt32LE(offset + 4) / wav.readUInt32LE(28);
  assert(
    car.loops[0] > 0 && car.loops[1] > car.loops[0] && car.loops[1] <= duration + 0.00001,
    car.name + ' idle loop',
  );
}
for (const map of [fleet.lamps, fleet.pipes, fleet.tails]) {
  for (const [key, points] of Object.entries(map)) {
    assert(existsSync(file('atelier/assets/frames/' + key + '.jpg')), key);
    for (const [x, y] of points) assert(x >= 0 && x <= 960 && y >= 0 && y <= 540, key + ' position');
  }
}
for (const car of data.cars) {
  assert(existsSync(file('cars/' + car.groupId + '.html')), car.groupId);
  for (const f of [car.retina, car.cover, ...car.images]) assert(existsSync(file(f)), f);
  const args = { mode: 'credit', rate: 0, years: 5, price: car.priceNum, km: 15000, kasko: false, down: 20 };
  const v = cost(car, args);
  assert.equal(v.interest, 0);
  assert.equal(v.payment, v.debt / 60);
  const cash = cost(car, { ...args, mode: 'cash' });
  assert.equal(cash.payment, 0);
  if (car.ownership.unavailable) {
    assert.equal(v.monthly, null);
    assert.equal(v.three, null);
  } else {
    known++;
    const own = car.ownership,
      expected = 150 * own.consumption * own.fuelPrice + own.serviceYear + own.taxYear + own.osago;
    assert(Math.abs(cash.monthly * 12 - expected) < 0.01, car.id);
    const credit = cost(car, { ...args, rate: 20 });
    const monthly = (credit.debt * (0.2 / 12)) / (1 - Math.pow(1 + 0.2 / 12, -60));
    assert(Math.abs(credit.payment - monthly) < 0.01, car.id);
    assert(credit.interest36 < credit.interest && credit.interest36 > 0);
  }
}
console.log(
  'Verified ' + versions.size + ' interactive cars, ' + images + ' masters, ' + renditions + ' AVIF/WebP images.',
);
console.log(
  data.modelCount +
    ' catalogue models / ' +
    data.cars.length +
    ' versions / ' +
    known +
    ' full cost records.',
);
