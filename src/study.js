import { labels, taskOK, isDate } from '../shared/policy.mjs';
const tidy = (s, n = 96) =>
  String(s ?? '')
    .replace(/\s+/g, ' ')
    .slice(0, n);
const order = (a, b) => (a.date || '9999').localeCompare(b.date || '9999');
const control = (x) => /рк|кр|контроль|рубеж|зач[её]т/i.test(x.type + ' ' + x.subject);
const round = (n) => Math.round(n * 1e6) / 1e6;
export function snapshot(app, p, text, material) {
  const now = app.clock(),
    day = app.dateISO(now),
    clock = [now.getHours(), now.getMinutes()].map((n) => String(n).padStart(2, '0')).join(':'),
    S = app.subjects;
  const ctx = {},
    has = (k) => p.study && p.grants.includes(k);
  const goal = Number(
    text
      .match(/(?:до|цель|набрать|нужно|получить)\s+(\d{1,3}(?:[.,]\d+)?)(?!\d)/i)?.[1]
      .replace(',', '.') || p.goal,
  );
  if (has('week')) ctx.week = [app.parity(now) ? 'ЗН · знаменатель' : 'ЧС · числитель'];
  if (has('schedule')) {
    ctx.schedule = [];
    for (let i = 0; i < 7; i++) {
      const date = app.add(now, i),
        ls = app.lessons(date);
      if (!ls.length) ctx.schedule.push(app.dateISO(date) + ' · пар нет');
      for (const l of ls) {
        const status = i ? '' : clock < l.start ? 'предстоит' : clock >= l.end ? 'прошла' : 'идёт';
        ctx.schedule.push(
          [app.dateISO(date), l.start + '–' + l.end, S[l.sub], tidy(l.kind, 32), tidy(l.room, 32), status]
            .filter(Boolean)
            .join(' · '),
        );
      }
    }
  }
  if (has('tasks') || has('deadlines')) {
    const tasks = app.tasks().sort(order);
    const list = tasks
      .filter((x) => x.date >= day)
      .concat(
        tasks.filter((x) => !x.date),
        tasks.filter((x) => x.date && x.date < day).reverse(),
      )
      .slice(0, 15);
    if (has('tasks'))
      ctx.tasks = list.map((x, i) => [i + 1, S[x.sub], tidy(x.title), tidy(x.status, 24)].join(' · '));
    if (has('deadlines'))
      ctx.deadlines = list.map((x, i) =>
        [i + 1, S[x.sub], x.date || 'без даты', x.date && x.date < day ? 'срок прошёл' : '']
          .filter(Boolean)
          .join(' · '),
      );
  }
  for (const k of ['exams', 'controls'])
    if (has(k))
      ctx[k] = app
        .exams()
        .filter((x) => control(x) === (k === 'controls') && (!x.date || x.date >= day))
        .sort(order)
        .slice(0, 14)
        .map((x) =>
          [
            tidy(x.subject),
            tidy(x.type, 40),
            x.date || 'дата неизвестна',
            tidy(x.time, 5),
            tidy(x.status, 40),
          ]
            .filter(Boolean)
            .join(' · '),
        );
  if (has('subjects')) ctx.subjects = Object.values(S);
  if (has('scores') || has('modules')) {
    const scores = app.scores();
    if (has('scores'))
      ctx.scores = Object.keys(S)
        .filter((k) => scores.some((x) => x.sub === k))
        .map((k) => {
          const sum = round(app.total(k));
          return S[k] + ' · ' + sum + ' балл. · до ' + goal + ' осталось ' + Math.max(0, round(goal - sum));
        });
    if (has('modules'))
      ctx.modules = scores.slice(0, 40).map((x) => [S[x.sub], tidy(x.name), Number(x.value)].join(' · '));
  }
  if (material) ctx.material = [material];
  return ctx;
}
export const isTask = (t) =>
  /^(?:пожалуйста[,]?\s*)?(?:добавь|запиши|создай|поставь|запланируй|напомни|добавить|создать)\s/i.test(t);
export function parseTask(text, app) {
  const norm = text.toLowerCase(),
    now = app.clock(),
    day = app.dateISO(now);
  const aliases = {
    math: /матан|математическ|математи[кч]/,
    ang: /ангем|аналитическ|геометрии(?!.*начерт)/,
    draw: /начерт/,
    aip: /аип|программир|c\+\+/,
    theory: /теоринф|теоретическ/,
    eng: /англ|иностранн/,
    pe: /физкульт/,
    hist: /истори/,
    intro: /введен/,
    utt: /утп/,
  };
  const sub = norm.includes('начерт')
    ? 'draw'
    : Object.keys(aliases).find((k) => aliases[k].test(norm)) || '';
  let date = '';
  const wd = ['воскресень', 'понедельник', 'вторник', 'сред[ау]', 'четверг', 'пятниц', 'суббот'].findIndex(
    (k) => new RegExp(k).test(norm),
  );
  const abs = norm.match(/\b(20\d\d-\d\d-\d\d)\b|(\d{1,2})[./](\d{1,2})(?:[./](20\d\d))?/);
  if (abs) {
    date =
      abs[1] || [abs[4] || day.slice(0, 4), abs[3].padStart(2, '0'), abs[2].padStart(2, '0')].join('-');
    if (!abs[1] && !abs[4] && date < day) date = now.getFullYear() + 1 + date.slice(4);
    if (!isDate(date)) date = '';
  } else if (/сегодня|завтра/.test(norm))
    date = app.dateISO(app.add(now, norm.includes('послезавтра') ? 2 : norm.includes('завтра') ? 1 : 0));
  else if (wd >= 0) date = app.dateISO(app.add(now, (wd - now.getDay() + 7) % 7 || 7));
  const body = (
    text.includes(':') ? text.slice(text.indexOf(':') + 1) : text.replace(/^\S+\s+/, '')
  ).trim();
  const title = body.split(/ и |, |; |\n/)[0].slice(0, 140);
  const note = body
    .slice(title.length)
    .replace(/^(?: и |[,;]\s*)/, '')
    .slice(0, 800);
  const category = /лаб[уыо]/.test(norm)
    ? 'Лабораторная'
    : /подготов/.test(norm)
      ? 'Подготовка'
      : /проект/.test(norm)
        ? 'Проект'
        : 'ДЗ';
  return { sub, title, note, date, category };
}
export function localReply(text, ctx, app) {
  if (isTask(text))
    return {
      text: 'Проверь предмет, дату и формулировку. Пока это только черновик.',
      task: parseTask(text, app),
    };
  const show = (k, n = 10) =>
    ctx[k]
      ? '**' +
        labels[k] +
        '**\n\n' +
        (ctx[k]
          .slice(0, n)
          .map((s) => '• ' + s.replace(/[\\*_<>$|~\x60]/g, '\\$&'))
          .join('\n\n') || 'Записей нет.')
      : '';
  const ask =
    'Открой «Контекст» над полем ввода и выбери нужные разделы. В демо сводка собирается на этом устройстве.';
  let answer;
  if (/балл|успеваем|оценк/i.test(text))
    answer = [show('scores'), show('modules', 40)].filter(Boolean).join('\n\n');
  else if (/подготов|экзамен|рубежн|опрос/i.test(text))
    answer = [
      show('controls'),
      show('exams'),
      '**План на один вечер**\n\n1. За 10 минут выпиши слабые темы.\n2. Разбери один пример с конспектом за 20 минут.\n3. Реши похожую задачу без подсказок и проверь решение.\n\nДля персонального плана подключи модель.',
    ]
      .filter(Boolean)
      .join('\n\n');
  else if (/мой день|расписани|пары|дела|задани|дедлайн/i.test(text)) {
    const schedule = ctx.schedule?.filter((s) => s.startsWith(app.dateISO(app.clock())));
    answer = [show('week'), schedule?.join('\n\n'), show('tasks', 5), show('deadlines', 5)]
      .filter(Boolean)
      .join('\n\n');
  } else if (/тейлор|производн/i.test(text))
    answer =
      '**Демо · Формула Тейлора**\n\nРядом с нулём функцию $e^x$ удобно заменить многочленом. Все её производные в нуле равны 1.\n\n$$e^x=1+x+\\frac{x^2}{2!}+\\frac{x^3}{3!}+O(x^4)$$\n\nПри $x=0{,}1$ получаем $1{,}1051667$ с округлением. Попробуй аналогично разложить $\\sin x$.';
  else if (/c\+\+|код|программ/i.test(text))
    answer =
      '**Пример из демо · C++**\n\n\x60\x60\x60cpp\nint square(int x) {\n  return x * x;\n}\n\x60\x60\x60\n\n| Вход | Результат |\n| --- | --- |\n| 3 | 9 |\n| -4 | 16 |\n\nКакие значения могут привести к переполнению int?';
  else
    answer =
      'Сейчас работает локальное демо. Могу собрать сводку «Мой день», посчитать баллы, оформить ДЗ или показать пример про Тейлора и C++. Для свободного диалога и разбора файлов подключи модель в настройках.';
  return { text: answer || ask };
}
