// Run from any directory. No browser, canvas or remote data source required.
import assert from 'node:assert/strict';
import { readFileSync, existsSync, mkdirSync, statSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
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
const mediaSrc = source('atelier/frames.js');
const sizes = JSON.parse(mediaSrc.match(/const sizes\s*=\s*(\[[0-9,\s]+\])/)[1]);
const data = readData('data/fast.js');
const full = readData('data/cars.js');
const prepare = process.argv.includes('--prepare');
const selected = process.argv.find((arg) => arg.startsWith('--model='))?.split('=')[1];
if (selected) assert(Object.hasOwn(fleet.garage, selected), 'Unknown --model');
const index = release(process.argv.includes('--build'));
for (const [, url] of index.matchAll(/(?:src|href)="([^"]+\.(?:css|js)\?v=[^"]+)"/g))
  assert(existsSync(file(url.split('?')[0])), url);
assert.equal(data.updated, full.updated);
assert.equal(
  JSON.stringify(data.cars),
  JSON.stringify(full.cars),
  'Rebuild data/fast.js for the current catalogue',
);
assert.equal(new Set(data.cars.map((c) => c.id)).size, data.cars.length);
assert.equal(fleet.bays.length, 2);
assert.notEqual(fleet.bays[0], fleet.bays[1]);
for (const id of fleet.bays) assert(fleet.garage[id], id);
const versions = new Set();
let images = 0,
  renditions = 0,
  known = 0;
function jpegSize(buf) {
  assert.equal(buf.readUInt16BE(0), 0xffd8);
  let i = 2;
  while (i < buf.length - 8) {
    const type = buf[i + 1];
    if ([0xc0, 0xc1, 0xc2, 0xc3].includes(type)) return [buf.readUInt16BE(i + 7), buf.readUInt16BE(i + 5)];
    if (type === 0xda || type === 0xd9) break;
    i += 2 + buf.readUInt16BE(i + 2);
  }
  throw Error('Invalid JPEG size');
}
function webpSize(buf) {
  assert.equal(buf.toString('ascii', 8, 12), 'WEBP');
  switch (buf.toString('ascii', 12, 16)) {
    case 'VP8 ':
      return [buf.readUInt16LE(26) & 16383, buf.readUInt16LE(28) & 16383];
    case 'VP8X':
      return [buf.readUIntLE(24, 3) + 1, buf.readUIntLE(27, 3) + 1];
    default:
      throw Error('Use cwebp to create screen images');
  }
}
function frame(key, panorama = false) {
  const filename = file('atelier/assets/frames/' + key + '.jpg');
  const bytes = readFileSync(filename);
  assert.deepEqual(jpegSize(bytes), panorama ? [4096, 2048] : [3840, 2160], filename);
  images++;
  if (panorama) return;
  for (const size of sizes) {
    const dir = file('atelier/assets/screen/' + size);
    const target = resolve(dir, key + '.webp');
    if (prepare && !existsSync(target)) {
      mkdirSync(dir, { recursive: true });
      execFileSync('cwebp', [
        '-quiet',
        '-resize',
        String(size),
        '0',
        '-sharp_yuv',
        '-q',
        '92',
        '-m',
        '5',
        filename,
        '-o',
        target,
      ]);
    }
    assert.deepEqual(webpSize(readFileSync(target)), [size, (size * 9) / 16], target);
    assert(statSync(target).size < bytes.length, target + ' is larger than its master');
    renditions++;
  }
}
if (!selected)
  for (const key of ['hall', 'hall-off', 'hall-open', 'hall-closer', 'hall-closer-off']) frame(key);
for (const [id, car] of Object.entries(fleet.garage)) {
  if (selected && id !== selected) continue;
  assert(/^[a-z0-9]+$/.test(id), 'Use a short key without hyphens');
  assert(!versions.has(car.version), 'Duplicate version ' + car.version);
  versions.add(car.version);
  const c = data.cars.find((c) => c.id === car.version);
  assert(c, 'Catalogue entry ' + car.version + ' is missing');
  if (c.hp) assert.equal(c.hp, car.hp, car.name + ' power');
  assert(['engine', 'trunk'].includes(car.rearAction), car.name + ' rear action');
  const frames = new Set(['front', 'front-off', 'light', 'light-off', 'rear', 'open', 'int', car.rearAction]);
  const points = fleet.shortcuts[id];
  assert(points, car.name + ' points');
  for (const [pose, actions] of Object.entries(points)) {
    if (!['panorama', 'cabin'].includes(pose)) frames.add(pose);
    for (const [x, y, target, label] of actions) {
      assert(x > 0 && x < 960 && y > 0 && y < 540 && label, car.name + ' hotspot bounds');
      assert(fleet.has(id, target), car.name + ' missing target ' + target);
    }
  }
  for (const pose of frames) frame(id + '-' + pose);
  frame(id + '-360-eq', true);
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
  'Verified ' + versions.size + ' interactive cars, ' + images + ' masters, ' + renditions + ' WebP images.',
);
console.log(
  data.modelCount +
    ' catalogue models / ' +
    data.cars.length +
    ' versions / ' +
    known +
    ' full cost records.',
);
