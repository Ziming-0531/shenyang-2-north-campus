// Build a single offline page from the same files used for local development.
import { readFile, writeFile } from 'node:fs/promises';
import assert from 'node:assert/strict';
import { Script } from 'node:vm';

const file = name => new URL(name, import.meta.url);
const read = name => readFile(file('src/' + name), 'utf8');
async function inlineAsset(source, name, mime) {
  const path = './assets/' + name;
  const bytes = await readFile(file('src/assets/' + name));
  assert.ok(source.includes(path), 'Missing reference to ' + path);
  return source.replaceAll(path, 'data:' + mime + ';base64,' + bytes.toString('base64'));
}

let html = await inlineAsset(await read('index.html'), 'gate.svg', 'image/svg+xml');
let campus = await read('campus.js');
for (const name of ['sky.webp', 'leaf.webp']) {
  campus = await inlineAsset(campus, name, 'image/webp');
}
for (const [name, source] of [['vendor/three.min.js', await read('vendor/three.min.js')], ['campus.js', campus]]) {
  const tag = '<script defer src="' + name + '"></script>';
  assert.ok(html.includes(tag), 'Missing script tag for ' + name);
  assert.ok(!/<\/script/i.test(source), 'Embedded script would end early in ' + name);
  new Script(source, {filename: name});
  html = html.replace(tag, () => '<script>\n' + source + '\n</script>');
}
assert.ok(!/<(?:script|link|img)[^>]* (?:src|href)="(?!data:)/i.test(html), 'Page still requires external files');
if (process.argv.includes('--check')) {
  const built = await readFile(file('index.html'), 'utf8');
  assert.ok(built === html, 'Run node build.mjs to refresh index.html');
  console.log('OK: index.html matches the source and all embedded assets.');
} else {
  await writeFile(file('index.html'), html);
  console.log('Built index.html (' + Buffer.byteLength(html) + ' bytes)');
}
