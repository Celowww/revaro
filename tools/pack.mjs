// Standard Node can assemble the release. A local esbuild installation also minifies it.
// No package download, external service, or platform-specific paths are required.
import { readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { createRequire } from 'node:module';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { plan } from './images.mjs';

const url = (file) => new URL('../' + file, import.meta.url);
const read = (file) => readFileSync(url(file), 'utf8');
const digest = (body, format = 'hex') => createHash('sha256').update(body).digest(format);
const tags = {
  css: ['atelier', 'collection', 'extras', 'vault'],
  js: ['models', 'icons', 'power', 'panorama', 'studio', 'collection', 'atelier'],
};
const source = (kind) =>
  tags[kind].map((id) => read('atelier/' + id + '.' + kind)).join(kind === 'js' ? '\n;\n' : '\n');
const code = /<script id="photos">([\s\S]*?)<\/script>/;
const inline = (html) =>
  [...html.matchAll(/<script(?: id="photos")?>([\s\S]*?)<\/script>/g)].map((s) => s[1]);
const sign = (html) =>
  inline(html)
    .map((text) => "'sha256-" + digest(text, 'base64') + "'")
    .join(' ');
const stamp = (s) => digest(s).slice(0, 16);

export function release(build = false) {
  let index = read('index.html');
  let esbuild;
  if (build && !process.argv.includes('--plain')) {
    try {
      esbuild = createRequire(import.meta.url)('esbuild');
    } catch (e) {
      if (e.code !== 'MODULE_NOT_FOUND') throw e;
    }
  }
  const compile = (raw, loader) =>
    esbuild
      ? esbuild.transformSync(raw, {
          loader,
          minify: true,
          charset: 'utf8',
          target: ['safari16', 'chrome110', 'firefox115'],
        }).code
      : raw;
  const fleet = vm.runInNewContext(read('atelier/models.js') + '\nFleet');
  const photos = 'const GaragePlan = ' + JSON.stringify(plan(fleet)) + ';\n' + read('atelier/frames.js');
  const js = source('js'),
    css = source('css');
  const compiled = {};
  for (const [kind, original] of Object.entries({ css, js })) {
    const file = 'atelier/live.' + kind;
    const body = build ? compile(original, kind) : read(file);
    const version = stamp(original + '\n' + body);
    compiled[file] = body;
    if (build) {
      index = index.replace(new RegExp('atelier/live[.]' + kind + '[?]v=[a-z0-9]+'), file + '?v=' + version);
    }
    assert(index.includes(file + '?v=' + version), file + ' is stale. Run node tools/garage.mjs --build');
    assert(
      index.includes('data-files="' + tags[kind].join(' ') + '"'),
      'Invalid backup file list for ' + kind,
    );
  }
  if (build) {
    const inlined = compile(photos, 'js');
    assert(!/<\/script/i.test(inlined));
    index = index.replace(code, () => '<script id="photos">' + inlined + '</script>');
    index = index.replace(/data-photos="[a-z0-9]+"/, 'data-photos="' + stamp(photos + '\n' + inlined) + '"');
    index = index.replace(/script-src 'self'(?: 'sha256-[^']+')+;/, "script-src 'self' " + sign(index) + ';');
  }
  assert.equal(inline(index).length, 2, 'Unexpected inline script');
  assert(
    index.includes("script-src 'self' " + sign(index) + ';'),
    'Inline JS and its CSP differ. Run node tools/garage.mjs --build',
  );
  const expected = stamp(photos + '\n' + index.match(code)[1]);
  assert(
    index.includes('data-photos="' + expected + '"'),
    'Stale photo selection code. Run node tools/garage.mjs --build',
  );
  if (build) {
    for (const [file, body] of Object.entries(compiled)) writeFileSync(url(file), body);
    writeFileSync(url('index.html'), index);
    console.log(
      'Prepared the homepage with ' + (esbuild ? 'esbuild ' + esbuild.version : 'Node.js (unminified)'),
    );
  }
  return index;
}
