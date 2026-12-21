// One protocol for the app, Worker and tests. No arbitrary tool calls or URLs.
export const labels = {
  schedule: 'Расписание',
  week: 'Чётность недели',
  tasks: 'Задания',
  deadlines: 'Сроки заданий',
  exams: 'Экзамены',
  controls: 'РК и зачёты',
  scores: 'Итоги и цель',
  modules: 'Баллы по модулям',
  subjects: 'Дисциплины',
  material: 'Текст материала',
};
export const categories = ['ДЗ', 'Лабораторная', 'Подготовка', 'Проект', 'Другое'];
export const subjects = ['aip', 'ang', 'eng', 'hist', 'math', 'draw', 'theory', 'intro', 'pe', 'utt'];
export const models = {
  qwen: { title: 'Qwen 3.8 · 27B', host: 'Cloudflare Workers AI', id: '@cf/qwen/qwen3.8-27b' },
  coder: {
    title: 'Qwen 2.5 Coder · 32B',
    host: 'Cloudflare Workers AI',
    id: '@cf/qwen/qwen2.5-coder-32b-instruct',
  },
  own: { title: 'Qwen 3 · 8B', host: 'Свой сервер Ollama', id: 'qwen3:8b' },
};
export function sensitive(s) {
  return /(?:\b[a-f0-9]{64}\b|data:\s*(?:image|application)|(?:gsk_|sk-|gh[pousr]_|github_pat_|AIza|Bearer\s+|eyJ)[\w./+=_-]{10,}|(?:парол[ья]|password|passcode|secret|токен|token|api[ _-]?key)\s*(?:[:=]|—|\s)\s*\S{3,}|-----BEGIN|(?:qr[ -]?код|пропуск)\s*[:=]|[a-z0-9+/_=-]{90,}|[\w.+-]+@[\w-]+\.[\w.-]+|(?:\d[ -]?){13,19}|\+7[ (.-]*\d{3}[\d )-]{7,})/i.test(
    s,
  );
}
export const isDate = (s) =>
  typeof s === 'string' &&
  /^20\d\d-\d\d-\d\d$/.test(s) &&
  Number.isFinite(Date.parse(s)) &&
  new Date(s).toISOString().slice(0, 10) === s;
const exact = (x, keys) =>
  x &&
  typeof x === 'object' &&
  !Array.isArray(x) &&
  Object.keys(x).sort().join('|') === keys.split(' ').sort().join('|');
const str = (s, max) =>
  typeof s === 'string' && s.length <= max && !/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/.test(s);
export function taskOK(x) {
  return (
    exact(x, 'sub title note date category') &&
    subjects.includes(x.sub) &&
    str(x.title, 140) &&
    !!x.title.trim() &&
    str(x.note, 800) &&
    (x.date === '' || isDate(x.date)) &&
    categories.includes(x.category) &&
    !sensitive(JSON.stringify(x))
  );
}
export function valid(x) {
  return !!(
    exact(
      x,
      'model mode text context history receiver day intent' + (x?.model === 'own' ? ' destination' : ''),
    ) &&
    (x.model !== 'own' || str(x.destination, 250)) &&
    Object.hasOwn(models, x.model) &&
    x.receiver === models[x.model].host &&
    ['chat', 'study'].includes(x.mode) &&
    ['answer', 'draft'].includes(x.intent) &&
    isDate(x.day) &&
    str(x.text, 3200) &&
    x.text.trim() &&
    x.context &&
    typeof x.context === 'object' &&
    !Array.isArray(x.context) &&
    Object.entries(x.context).every(
      ([k, v]) =>
        Object.hasOwn(labels, k) &&
        (x.mode === 'study' || k === 'material') &&
        Array.isArray(v) &&
        v.length <= 60 &&
        v.every((s) => str(s, k === 'material' ? 5000 : 350)),
    ) &&
    Array.isArray(x.history) &&
    x.history.length <= 6 &&
    x.history.every(
      (h) => exact(h, 'role content') && ['user', 'assistant'].includes(h.role) && str(h.content, 1800),
    ) &&
    (x.intent !== 'draft' || (!x.history.length && !Object.keys(x.context).length)) &&
    JSON.stringify(x).length <= 14000 &&
    !sensitive(JSON.stringify(x))
  );
}
export async function readSSE(body, emit) {
  if (!body) throw Error('stream');
  const reader = body.getReader(),
    dec = new TextDecoder();
  let buf = '',
    size = 0,
    chars = 0,
    finished = false;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      if ((size += value.length) > 512000) throw Error('stream');
      buf += dec.decode(value, { stream: true });
      let end;
      while ((end = buf.indexOf('\n')) >= 0) {
        const l = buf.slice(0, end).trim();
        buf = buf.slice(end + 1);
        if (!l.startsWith('data:')) continue;
        const raw = l.slice(5).trim();
        if (raw === '[DONE]') {
          if (!chars) throw Error('stream');
          return;
        }
        const data = JSON.parse(raw);
        if (data.error) throw Error('stream');
        const choice = data.choices?.[0];
        const part = choice?.delta?.content ?? data.response;
        if (part != null) {
          if (typeof part !== 'string' || (chars += part.length) > 22000) throw Error('stream');
          if (part) emit(part);
        }
        if (choice?.finish_reason === 'length') throw Error('length');
        if (choice?.finish_reason === 'stop') finished = true;
      }
    }
    if (!finished || !chars) throw Error('stream');
  } finally {
    reader.cancel().catch(() => {});
  }
}
