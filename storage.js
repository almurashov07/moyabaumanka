/* Storage boundary shared by local reads, v1 imports and Supabase. */
window.BMStore = (() => {
  const obj = (x) => x !== null && typeof x === 'object' && !Array.isArray(x);
  const text = (x) => typeof x === 'string';
  const id = (v) =>
    (text(v) || Number.isFinite(v)) &&
    /^[a-zA-Z0-9._-]{1,150}$/.test(v) &&
    !Object.hasOwn(Object.prototype, v);
  const image = (x) =>
    text(x) && /^data:image\/(?:png|jpe?g|webp|gif|avif);base64,[a-z0-9+/=\s]+$/i.test(x);
  const clock = (t) => /^([01]\d|2[0-3]):[0-5]\d$/.test(t);
  const lesson = (l) => obj(l) && id(l.sub) && clock(l.start) && clock(l.end) && l.end > l.start;
  const rows = (fn) => (xs) => Array.isArray(xs) && xs.every((x) => obj(x) && fn(x));
  const records = (fn) => (xs) =>
    rows((x) => id(x.id) && fn(x))(xs) && new Set(xs.map((x) => String(x.id))).size === xs.length;
  const dict = (fn) => (x) => obj(x) && Object.values(x).every(fn);
  const dated = (x) => x.date == null || text(x.date);
  const rules = rows(
    (x) =>
      id(x.id) &&
      ['add', 'edit', 'move', 'delete', 'finish', 'holiday'].includes(x.kind) &&
      text(x.from) &&
      (!['add', 'edit', 'move'].includes(x.kind) || lesson(x.lesson)),
  );
  const checks = {
    btasks: records(
      (x) =>
        text(x.title) &&
        id(x.sub) &&
        dated(x) &&
        (x.photos == null || (Array.isArray(x.photos) && x.photos.every(image))),
    ),
    bscores: records((x) => text(x.name) && id(x.sub) && Number.isFinite(+x.value)),
    bpe: obj,
    bauman_exams_v4: records((x) => text(x.subject) && dated(x) && (!x.time || text(x.time))),
    bauman_profile_name_v1: text,
    bauman_avatar_v1: (x) => x == null || image(x),
    baumanka_v11_changes: rows((x) => text(x.date)),
    baumanka_v11_prep: dict(rows(() => true)),
    baumanka_v11_dashboard: obj,
    baumanka_exam_questions_v33: records((x) => text(x.text) && (!x.answer || text(x.answer)) && id(x.sub)),
    baumanka_notes_v19: records((x) => text(x.title)),
    baumanka_custom_lessons_v2052: rows(lesson),
    baumanka_focus_v19: (x) =>
      obj(x) && rows((v) => Number.isFinite(+v.minutes))(x.sessions) && Number(x.duration) > 0,
    baumanka_widgets_hidden_v33: Array.isArray,
    baumanka_subject_colors_v33: dict((x) => /^#[a-f0-9]{6}$/i.test(x)),
    nova_custom_theme_v18: (x) => obj(x) && (!x.wallpaper || image(x.wallpaper)),
    bm34_ui: obj,
    bm34_sizes: obj,
    bm34_collapsed: Array.isArray,
    bm34_snow_density: (x) => Number.isFinite(x) && x >= 0 && x <= 2,
    bm41_folders: dict(dict(Array.isArray)),
    bm52_rules: rules,
    bm52_status: obj,
    bm52_notices: rows(() => true),
    bm52_schedule_reset_backup: (x) =>
      obj(x) && rules(x.rules) && rows(lesson)(x.customLessons) && rows(() => true)(x.changes),
    bm60_horo: obj,
    baumanka_bento_layout_v223: Array.isArray,
  };
  const raw = new Set([
    'bauman_exam_draw_migrated',
    'baumanka_fun_hamster_taps',
    'baumanka_fun_sign',
    'nova_theme',
    'baumanka_hamster_skin_v181',
    'baumanka_auto_season_v32',
    'baumanka_exam_mode_v33',
    'baumanka_notify_v33',
  ]);
  function decode(k, v) {
    if (!text(v)) throw Error('Неверное значение ' + k);
    const x = raw.has(k)
      ? v
      : JSON.parse(v, (key, val) => {
          if (['__proto__', 'constructor', 'prototype', 'toString', 'valueOf'].includes(key))
            throw Error('Недопустимый ключ');
          return val;
        });
    if ((checks[k] && !checks[k](x)) || (k === 'baumanka_fun_hamster_taps' && !/^\d{1,16}$/.test(v)))
      throw Error('Проверь данные раздела ' + k);
    return x;
  }
  function validate(snapshot, allowed) {
    if (!obj(snapshot)) throw Error('Ожидался объект данных');
    for (const [k, v] of Object.entries(snapshot)) {
      if (!allowed.includes(k)) throw Error('Неизвестный раздел ' + k);
      decode(k, v);
    }
    return snapshot;
  }
  function checkpoint(storage, key = 'beforeImport') {
    return new Promise((resolve, reject) => {
      const open = indexedDB.open('bm70_recovery', 1);
      open.onupgradeneeded = () => open.result.createObjectStore('snapshots');
      open.onerror = () => reject(open.error);
      open.onsuccess = () => {
        const db = open.result,
          tx = db.transaction('snapshots', storage ? 'readwrite' : 'readonly'),
          store = tx.objectStore('snapshots');
        const req = storage
          ? store.put(
              { format: 'moya-baumanka-backup', version: 1, created: new Date().toISOString(), storage },
              key,
            )
          : store.get(key);
        tx.oncomplete = () => {
          db.close();
          resolve(req.result);
        };
        tx.onabort = () => {
          db.close();
          reject(tx.error);
        };
      };
    });
  }
  function create(allowed) {
    const corrupt = new Set(),
      cache = new Map();
    const snapshot = () =>
      Object.fromEntries(allowed.map((k) => [k, localStorage.getItem(k)]).filter(([, v]) => v !== null));
    const baseline = snapshot();
    function read(k, d) {
      const v = localStorage.getItem(k);
      if (v === null) return d;
      try {
        if (cache.get(k)?.v === v) return cache.get(k).x;
        const x = decode(k, v);
        if (k === 'bm52_rules' || k === 'nova_custom_theme_v18') cache.set(k, { v, x });
        return x ?? d;
      } catch {
        corrupt.add(k);
        return d;
      }
    }
    for (const k of Object.keys(baseline)) read(k, null);
    function commit(changes, replace = false) {
      const old = {},
        touched = [];
      for (const [k, v] of Object.entries(changes)) {
        const prev = (old[k] = localStorage.getItem(k));
        if (v === prev) continue;
        if (allowed.includes(k) && ((baseline[k] ?? null) !== prev || (!replace && corrupt.has(k))))
          throw Error('Запись остановлена. Проверь копию или изменения в другой вкладке.');
        if (v !== null) decode(k, v);
        touched.push(k);
      }
      function write(k, v) {
        if (v === null) localStorage.removeItem(k);
        else localStorage.setItem(k, v);
      }
      const order = (source) =>
        touched.slice().sort((a, b) => (source[a]?.length || 0) - (source[b]?.length || 0));
      try {
        for (const k of touched
          .slice()
          .sort(
            (a, b) =>
              (changes[a]?.length || 0) -
              (old[a]?.length || 0) -
              ((changes[b]?.length || 0) - (old[b]?.length || 0)),
          ))
          write(k, changes[k]);
        if (touched.some((k) => localStorage.getItem(k) !== changes[k]))
          throw Error('Проверка записи не прошла');
      } catch (err) {
        for (const k of order(old)) if (localStorage.getItem(k) === changes[k]) write(k, old[k]);
        throw err;
      }
      for (const k of touched)
        if (allowed.includes(k)) {
          baseline[k] = changes[k];
          corrupt.delete(k);
        }
    }
    function apply(next, list) {
      validate(next, allowed);
      commit(Object.fromEntries(list.map((k) => [k, next[k] ?? null])), true);
    }
    return {
      read,
      commit,
      snapshot,
      apply,
      corrupt,
      validate: (x) => validate(x, allowed),
      put: (k, v) => commit({ [k]: JSON.stringify(v) }),
      raw: (k, v) => commit({ [k]: v }),
    };
  }
  return { create, checkpoint };
})();
