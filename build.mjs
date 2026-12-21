import { build } from 'esbuild';
import { mkdirSync, writeFileSync, readFileSync, readdirSync, copyFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, resolve } from 'node:path';
const node = resolve(dirname(createRequire(import.meta.url).resolve('esbuild')), '../..');
const common = { bundle: true, target: 'safari16', legalComments: 'inline', minify: true };
await build({
  ...common,
  entryPoints: ['src/main.js'],
  format: 'iife',
  outfile: 'docs/intelligence.js',
  external: ['./format.js', './pdf.min.mjs'],
});
await build({ ...common, entryPoints: ['src/format.js'], format: 'esm', outfile: 'docs/format.js' });
mkdirSync('docs/fonts', { recursive: true });
const katex = node + '/katex/dist/';
for (const file of readdirSync(katex + 'fonts'))
  if (file.endsWith('woff2')) copyFileSync(katex + 'fonts/' + file, 'docs/fonts/' + file);
writeFileSync(
  'docs/katex.css',
  readFileSync(katex + 'katex.min.css', 'utf8').replace(/,url\(fonts\/[^;]+?format\("truetype"\)/g, ''),
);
for (const f of ['pdf.min.mjs', 'pdf.worker.min.mjs'])
  copyFileSync(node + '/pdfjs-dist/legacy/build/' + f, 'docs/' + f);
let notices = '';
for (const pkg of [
  'katex',
  'markdown-it',
  'dompurify',
  'highlight.js',
  'pdfjs-dist',
  'linkify-it',
  'entities',
  'mdurl',
  'punycode.js',
  'uc.micro',
  'argparse',
]) {
  const path = node + '/' + pkg;
  try {
    const name = readdirSync(path).find((n) => /^license(-mit)?(\.md|\.txt)?$/i.test(n));
    notices += '\n' + pkg + '\n' + readFileSync(path + '/' + name, 'utf8');
  } catch {
    console.log('check license', pkg);
  }
}
writeFileSync('docs/NOTICES.txt', notices);
await import('./configure.mjs');
