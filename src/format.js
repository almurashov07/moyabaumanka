import MarkdownIt from 'markdown-it';
import DOMPurify from 'dompurify';
import katex from 'katex';
import hl from 'highlight.js/lib/core';
import cpp from 'highlight.js/lib/languages/cpp';
import py from 'highlight.js/lib/languages/python';
import js from 'highlight.js/lib/languages/javascript';
import sql from 'highlight.js/lib/languages/sql';
import json from 'highlight.js/lib/languages/json';
import bash from 'highlight.js/lib/languages/bash';
for (const [id, lang] of Object.entries({ cpp, python: py, javascript: js, sql, json, bash }))
  hl.registerLanguage(id, lang);
hl.registerAliases(['c', 'h'], { languageName: 'cpp' });
const md = new MarkdownIt({
  html: false,
  linkify: false,
  breaks: true,
  highlight: (src, id) => {
    if (src.length > 9000 || !hl.getLanguage(id)) return '';
    return hl.highlight(src, { language: id, ignoreIllegals: true }).value;
  },
}).disable(['image', 'link', 'autolink', 'html_inline', 'html_block']);
md.inline.ruler.before('escape', 'formula', (state, silent) => {
  const src = state.src,
    pos = state.pos;
  const pair = [
    ['$$', '$$'],
    ['\\[', '\\]'],
    ['\\(', '\\)'],
    ['$', '$'],
  ].find(([a]) => src.startsWith(a, pos));
  if (!pair) return false;
  const [a, b] = pair,
    end = src.indexOf(b, pos + a.length);
  if (end <= pos + a.length || end - pos > 900) return false;
  if (!silent) {
    const tok = state.push('math', 'span', 0);
    tok.content = src.slice(pos + a.length, end);
    tok.blockMath = a === '$$' || a === '\\[';
  }
  state.pos = end + b.length;
  return true;
});
md.renderer.rules.math = (tokens, i) =>
  '<span class="' +
  (tokens[i].blockMath ? 'a-display' : 'a-inline') +
  '">' +
  md.utils.escapeHtml(tokens[i].content) +
  '</span>';
export function format(el, text) {
  const tree = DOMPurify.sanitize(md.render(text), {
    RETURN_DOM_FRAGMENT: true,
    ALLOWED_TAGS: [
      'p',
      'span',
      'strong',
      'em',
      's',
      'code',
      'pre',
      'blockquote',
      'ul',
      'ol',
      'li',
      'table',
      'thead',
      'tbody',
      'th',
      'td',
      'tr',
      'h1',
      'h2',
      'h3',
      'h4',
      'h5',
      'h6',
      'br',
      'hr',
    ],
    ALLOWED_ATTR: ['class', 'start'],
    ALLOW_DATA_ATTR: false,
  });
  for (const node of [...tree.querySelectorAll('.a-inline,.a-display')].slice(0, 60)) {
    const tex = node.textContent;
    try {
      katex.render(tex, node, {
        displayMode: node.className === 'a-display',
        trust: false,
        maxExpand: 150,
        maxSize: 10,
        strict: 'error',
        throwOnError: true,
        output: 'htmlAndMathml',
      });
    } catch {
      node.textContent = tex;
    }
  }
  for (const pre of tree.querySelectorAll('pre')) {
    const b = document.createElement('button');
    b.textContent = 'Копировать код';
    b.dataset.ai = 'copycode';
    pre.prepend(b);
  }
  el.replaceChildren(tree);
}
