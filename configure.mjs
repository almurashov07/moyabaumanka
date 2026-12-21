import { readFileSync as read, writeFileSync as write, readdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
process.chdir(fileURLToPath(new URL('./docs/', import.meta.url)));
const base = process.argv[2];
if (base !== undefined) {
  const url = base === 'demo' ? '' : base;
  if (url && (!/^https:\/\/[a-z\d.-]+$/.test(url) || new URL(url).origin !== url))
    throw Error('Use HTTPS origin only');
  write('config.js', 'window.AURA_ENDPOINT=' + JSON.stringify(url) + ';\n');
  let html = read('index.html', 'utf8').replace(
    /https:\/\/gfznqvbfexwzdbwyorsk.supabase.co[^;]*/,
    'https://gfznqvbfexwzdbwyorsk.supabase.co' + (url ? ' ' + url : ''),
  );
  write('index.html', html);
}
const html = read('index.html', 'utf8');
write('preview.html', html);
const hash = (v) => createHash('sha256').update(v).digest('hex');
const paths = readdirSync('.').filter(
  (f) => !f.startsWith('.') && !['sw.js', 'fonts'].includes(f) && !f.endsWith('.txt'),
);
paths.push(...readdirSync('fonts').map((f) => 'fonts/' + f));
const files = {};
for (const path of paths.sort()) {
  if (
    !/^[a-zA-Z0-9._/-]+$/.test(path) ||
    !/[.](js|css|html|mjs|png|jpg|webp|jpeg|woff2|webmanifest)$/.test(path)
  )
    throw Error('Unexpected public file ' + path);
  const revision = html.match(new RegExp('["\\x27]' + path.replace(/[.*+?^$${}()|[\]\\]/g, '\\$&') + '\\?v=(\\d+)["\\x27]'));
  files[revision ? path + '?v=' + revision[1] : path] = hash(read(path));
}
const sw = read('sw.js', 'utf8')
  .split('const PREFIX=')[1]
  .replace(/CACHE=PREFIX\+'[^']+'/, "CACHE=PREFIX+'8.1-" + hash(JSON.stringify(files)).slice(0, 16) + "'");
write('sw.js', 'const FILES=' + JSON.stringify(files, null, 2) + ';\nconst PREFIX=' + sw);
console.log(Object.keys(files).length, 'offline resources');
