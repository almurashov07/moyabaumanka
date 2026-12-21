(() => {
  'use strict';
  function festiveDefault() {
    return !['mono-dark','mono-light'].includes(effectiveTheme());
  }
  function holidayEnabled() {
    return read('bm513_newyear', festiveDefault()) === true;
  }
  function holidayDays(now = new Date()) {
    const parts = new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Europe/Moscow',
      year: 'numeric',
      month: 'numeric',
      day: 'numeric',
    }).formatToParts(now);
    const get = (k) => Number(parts.find((p) => p.type === k).value),
      y = get('year'),
      m = get('month'),
      d = get('day');
    return Math.round((Date.UTC(y + 1, 0, 1) - Date.UTC(y, m - 1, d)) / 86400000);
  }
  function holidayBanner() {
    return holidayEnabled()
      ? `<div class="ny-banner"><span class="ny-tree" aria-hidden="true">🎄</span><span><strong>До Нового года</strong><small>Зимнее настроение</small></span><b id="ny-days">${holidayDays()} дн.</b></div>`
      : '';
  }
  function holidayGarland() {
    return holidayEnabled()
      ? `<div class="ny-garland" aria-hidden="true">${Array.from({ length: 12 }, (_, i) => `<i style="--n:${i}"></i>`).join('')}</div>`
      : '';
  }
  function snowEnabled() {
    return read('baumanka_snow_v331', festiveDefault()) === true;
  }
  function syncSnow() {
    let layer = document.getElementById('bm-snow');
    if (!snowEnabled() || matchMedia('(prefers-reduced-motion:reduce)').matches) {
      if (layer) layer.remove();
      return;
    }
    if (layer) return;
    layer = document.createElement('div');
    layer.id = 'bm-snow';
    layer.setAttribute('aria-hidden', 'true');
    const count = Math.round(
      (navigator.hardwareConcurrency <= 4 ? 10 : innerWidth < 700 ? 16 : 26) * read('bm34_snow_density', 1),
    );
    for (let i = 0; i < count; i++) {
      const f = document.createElement('span'),
        duration = 9 + Math.random() * 13;
      f.className = i % 3 === 0 ? 'bm-snow-crystal bm-snow-fine' : 'bm-snow-crystal';
      f.style.cssText = `--x:${Math.random() * 100}%;--size:${2 + Math.random() * 5}px;--fall:${duration}s;--delay:${-Math.random() * duration}s;--drift:${Math.random() * 70 - 35}px;--alpha:${0.35 + Math.random() * 0.45};--spin:${Math.random() < 0.5 ? -180 : 180}deg`;
      layer.appendChild(f);
    }
    document.body.appendChild(layer);
  }
  const APP_VERSION = '8.1';
  const seed = window.BAUMAN_SEED,
    S = seed.subjects,
    keys = [
      'btasks',
      'bscores',
      'bpe',
      'bauman_exams_v4',
      'bauman_avatar_v1',
      'bauman_profile_name_v1',
      'baumanka_v11_changes',
      'baumanka_v11_prep',
      'baumanka_v11_dashboard',
      'bauman_exam_draw_migrated',
      'baumanka_fun_hamster_taps',
      'baumanka_fun_sign',
      'nova_theme',
      'nova_custom_theme_v18',
      'baumanka_hamster_skin_v181',
      'baumanka_hamster_owned_v181',
      'baumanka_notes_v19',
      'baumanka_focus_v19',
      'baumanka_custom_lessons_v2052',
      'baumanka_auto_season_v32',
      'baumanka_subject_colors_v33',
      'baumanka_exam_mode_v33',
      'baumanka_exam_questions_v33',
      'baumanka_notify_v33',
      'baumanka_widgets_hidden_v33',
      'baumanka_snow_v331',
      'bm41_folders',
      'bm52_rules',
      'bm52_status',
      'bm52_notices',
      'bm52_schedule_reset_backup',
    ];
  const uiBackupKeys = [
    'bm_theme_background',
    'baumanka_bento_layout_v223',
    'bm34_ui',
    'bm34_snow_density',
    'bm34_sidebar',
    'bm34_collapsed',
    'bm34_sizes',
    'bm51_drop',
    'bm513_newyear',
  ];

  const allKeys = [...keys, ...uiBackupKeys, 'bm80_command_undo'],
    store = BMStore.create(allKeys);
  const { read, put } = store;
  const userSnapshot=()=>{const values=store.snapshot();delete values.bm80_command_undo;return values;};
  let stale = false;
  function guardWarning(msg) {
    const bar = document.getElementById('write-error') || document.createElement('div');
    bar.id = 'write-error';
    bar.className = 'release-alert';
    bar.setAttribute('role', 'alert');
    bar.textContent = msg;
    const button = document.createElement('button');
    button.textContent = 'Скачать данные';
    button.onclick = () => backup();
    bar.append(button);
    const reload = document.createElement('button');
    reload.textContent = 'Перечитать';
    reload.onclick = () => {
      if (confirm('Перечитать сохранённые данные? Незавершённый ввод будет потерян.')) location.reload();
    };
    bar.append(reload);
    document.body.append(bar);
  }
  window.addEventListener('storage', (ev) => {
    if (!ev.key || allKeys.includes(ev.key) || ev.key === 'bm521_auth') {
      stale = true;
      guardWarning('Данные изменились в другой вкладке. Перечитай их перед правкой.');
    }
  });
  window.addEventListener('error', (ev) => {
    if (
      ev.error?.name === 'QuotaExceededError' ||
      /Запись остановлена|Проверь данные раздела/.test(ev.message)
    ) {
      ev.preventDefault();
      guardWarning('Не сохранено. Проверь место на устройстве и другие вкладки.');
    }
  });
  if (store.corrupt.size)
    guardWarning(
      'Не удалось прочитать разделы ' +
        [...store.corrupt].join(', ') +
        '. Исходные данные сохранены. Обмен остановлен.',
    );
  const { today, daysBetween, smartEffective } = BMSchedule;
  const cloud = window.BMCloud.create({
    storage: localStorage,
    keys: [...keys, ...uiBackupKeys],
    confirm: (message) => window.confirm(message),
    canApply: () =>
      ui.page !== 'intelligence' && !stale &&
      !ui.sheet &&
      !document.querySelector('form[data-dirty]') &&
      !focusRunning &&
      !document.activeElement?.matches('input,textarea,select,[contenteditable]') &&
      (!document.querySelector('dialog[open]') || !!document.querySelector('#bm-cloud-info')),
    changed: (st) => {
      const el = document.getElementById('bm-cloud-status');
      if (el) el.textContent = st.status;
      document
        .querySelectorAll('[data-cloud-sync],[data-cloud-logout]')
        .forEach((x) => (x.disabled = st.busy));
      const d = document.getElementById('bm-cloud-info');
      if (d) d.textContent = st.status;
    },
    apply: store.apply,
    validateSnapshot: store.validate,
    blocked: () => stale || !!store.corrupt.size,
  });
  function cloudDialog() {
    const st = cloud.state();
    const d = smartDialog(
      'Облачная синхронизация',
      `<p id="bm-cloud-info" class="sub">${e(st.status)}</p>${st.connected ? `<p>${e(st.email)}</p><button class="btn primary" data-cloud-sync>Синхронизировать сейчас</button><button class="btn" data-cloud-logout>Отключить облако</button><button class="btn" data-cloud-backup>Скачать копию до загрузки из облака</button><button type="button" class="btn" data-action="remote-copy">Облачная копия до конфликта</button>` : `<form><label>Почта<input name="email" type="email" autocomplete="username" required></label><label>Пароль<input name="password" type="password" autocomplete="current-password" required></label><button class="btn primary" type="submit">Войти</button></form>`}<p class="sub">Пропуск и учебники остаются на устройстве. Фото заданий, аватар и фон входят в обмен. Перед загрузкой облачных данных сохраняется локальная копия. При конфликте автоматическая перезапись останавливается. Первый обмен требует подтверждения.</p>`,
      async (v, f, dialog) => {
        const b = f.querySelector('button');
        b.disabled = true;
        try {
          await cloud.login(v.email, v.password);
          dialog.close();
          cloudDialog();
          await cloud.sync(true);
        } catch (err) {
          dialog.querySelector('#bm-cloud-info').textContent = err.message;
        } finally {
          f.reset();
          b.disabled = false;
        }
      },
    );
    d.querySelector('[data-cloud-sync]')?.addEventListener('click', () => cloud.sync(true));
    d.querySelector('[data-cloud-backup]')?.addEventListener('click', () => {
      const raw = localStorage.getItem('bm521_before_pull');
      if (!raw) return toast('Копии пока нет');
      let o;
      try {
        o = JSON.parse(raw);
        store.validate(o.storage);
      } catch {
        return toast('Копия повреждена');
      }
      const url = URL.createObjectURL(
          new Blob([JSON.stringify({ format: 'moya-baumanka-backup', version: 1, ...o })], {
            type: 'application/json',
          }),
        ),
        a = document.createElement('a');
      a.href = url;
      a.download = 'baumanka-before-cloud.json';
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 5000);
    });
    d.querySelector('[data-cloud-logout]')?.addEventListener('click', () => {
      cloud.logout();
      d.close();
      renderPreservingPosition();
    });
  }
  setInterval(() => {
    if (
      !document.hidden &&
      navigator.onLine &&
      ui.page !== 'intelligence' && !document.querySelector('dialog[open]') &&
      !document.activeElement?.matches('input,textarea,select,[contenteditable]') &&
      !ui.sheet
    )
      cloud.sync();
  }, 60000);
  let data = {
    tasks: read('btasks', store.corrupt.has('btasks') ? [] : seed.initialTasks),
    scores: read('bscores', store.corrupt.has('bscores') ? [] : seed.initialScores),
    pe: read('bpe', { visits: 18, points: 38 }),
    exams: read('bauman_exams_v4', store.corrupt.has('bauman_exams_v4') ? [] : seed.initialExams),
    changes: read('baumanka_v11_changes', []),
    prep: read('baumanka_v11_prep', {}),
    dashboard: read('baumanka_v11_dashboard', {
      timer: true,
      deadlines: true,
      stats: true,
      exams: true,
      calendar: true,
    }),
    name: read('bauman_profile_name_v1', 'Александр'),
    avatar: read('bauman_avatar_v1', null),
  };
  let customLessons = read('baumanka_custom_lessons_v2052', []);
  if (!Array.isArray(customLessons)) customLessons = [];
  const defaultSubjectColors = {
    aip: '#4da3ff',
    ang: '#a78bfa',
    eng: '#34d399',
    hist: '#f59e0b',
    math: '#f472b6',
    draw: '#fb923c',
    theory: '#38bdf8',
    intro: '#818cf8',
    pe: '#4ade80',
    utt: '#facc15',
  };
  let subjectColors = read('baumanka_subject_colors_v33', {});
  if (!subjectColors || typeof subjectColors !== 'object') subjectColors = {};
  const subColor = (k) => subjectColors[k] || defaultSubjectColors[k] || '#4da3ff';
  let examQuestions = read('baumanka_exam_questions_v33', []);
  if (!Array.isArray(examQuestions)) examQuestions = [];
  let hiddenWidgets = read('baumanka_widgets_hidden_v33', []);
  if (!Array.isArray(hiddenWidgets)) hiddenWidgets = [];
  let qFilter = { sub: 'all', search: '' };
  let calFilter = 'all';
  let controlsCal = today(),
    controlsSelected = today();
  let tempTaskPhotos = null;
  let notifiedLessons = {};
  const isExamMode = () => localStorage.getItem('baumanka_exam_mode_v33') === '1';
  const isNotifyOn = () => localStorage.getItem('baumanka_notify_v33') === '1';
  function toggleExamMode() {
    const next = !isExamMode();
    store.raw('baumanka_exam_mode_v33', next ? '1' : '0');
    render();
    toast(next ? 'Экзаменационный режим включён' : 'Экзаменационный режим выключен');
  }
  async function toggleNotify() {
    if (isNotifyOn()) {
      store.raw('baumanka_notify_v33', '0');
      render();
      toast('Уведомления о парах отключены');
      return;
    }
    if ('Notification' in window && Notification.permission === 'default') {
      try {
        await Notification.requestPermission();
      } catch {}
    }
    store.raw('baumanka_notify_v33', '1');
    render();
    toast('Уведомления о начале пары включены (за 10 мин)');
  }
  function checkLessonNotifications() {
    if (!isNotifyOn() || store.corrupt.has('bm52_notices')) return;
    const d = today(),
      iso = dateISO(d),
      n = d.getHours() * 60 + d.getMinutes(),
      arr = lessons(d, parity(d));
    for (const l of arr) {
      const diff = minutes(l.start) - n,
        key = iso + '_' + l.start + '_' + l.sub;
      if (
        diff > 0 &&
        diff <= 10 &&
        !notifiedLessons[key] &&
        !read('bm52_notices', []).some((x) => x.key === key)
      ) {
        notifiedLessons[key] = true;
        const title = `Скоро пара: ${S[l.sub] || l.sub}`,
          body = `Начало в ${l.start}${l.room ? ' · ауд. ' + l.room : ''}`;
        put(
          'bm52_notices',
          [{ key, title, body, at: new Date().toISOString() }, ...read('bm52_notices', [])].slice(0, 200),
        );
        if ('Notification' in window && Notification.permission === 'granted') {
          try {
            new Notification(title, { body });
          } catch {
            toast(`${title} (${l.start})`);
          }
        } else {
          toast(`${title} (${l.start})`);
        }
      }
    }
  }
  function toggleWidgetHidden(id) {
    if (hiddenWidgets.includes(id)) hiddenWidgets = hiddenWidgets.filter((x) => x !== id);
    else hiddenWidgets.push(id);
    put('baumanka_widgets_hidden_v33', hiddenWidgets);
    renderPreservingPosition();
  }

  let lastSnapshot = 0;
  function snapshotLocal() {
    if (Date.now() - lastSnapshot < 300000 || store.corrupt.size) return;
    lastSnapshot = Date.now();
    BMStore.checkpoint(userSnapshot(), 'auto').catch(() => {
      lastSnapshot = 0;
    });
  }
  const sections = () => [
    ['btasks', data.tasks],
    ['bscores', data.scores],
    ['bpe', data.pe],
    ['bauman_exams_v4', data.exams],
    ['baumanka_v11_changes', data.changes],
    ['baumanka_v11_prep', data.prep],
    ['baumanka_v11_dashboard', data.dashboard],
    ['bauman_profile_name_v1', data.name],
    ['bauman_avatar_v1', data.avatar],
    ['baumanka_custom_lessons_v2052', customLessons],
  ];
  let saved = new Map(sections().map(([k, v]) => [k, JSON.stringify(v)]));
  function persist(extra = {}) {
    const changes = { ...extra };
    for (const [k, v] of sections()) {
      const raw = JSON.stringify(v);
      if (raw !== saved.get(k)) changes[k] = raw;
    }
    if (!Object.keys(changes).length) return;
    try {
      store.commit(changes);
    } catch (err) {
      const values = [...saved.values()].map((s) => JSON.parse(s));
      [
        data.tasks,
        data.scores,
        data.pe,
        data.exams,
        data.changes,
        data.prep,
        data.dashboard,
        data.name,
        data.avatar,
        customLessons,
      ] = values;
      guardWarning('Сохранить не удалось. Проверь свободное место и изменения в другой вкладке.');
      throw err;
    }
    for (const k in changes) if (saved.has(k)) saved.set(k, changes[k]);
    snapshotLocal();
  }

  const hamsterSkins = [
    { id: 'classic', name: 'Классический', price: 0 },
    { id: 'chibis', name: 'Чибис', price: 0, path: 'chibis.jpeg' },
    { id: 'siply', name: 'Сиплый', price: 0, path: 'siply.jpeg' },
    { id: 'basmach', name: 'Басмач', price: 0, path: 'basmach.jpeg' },
    { id: 'sych', name: 'Сыч', price: 0, path: 'sych.jpeg' },
    { id: 'shershavy', name: 'Шершавый', price: 0, path: 'shershavy.jpeg' },
  ];
  const hamsterSkinKey = 'baumanka_hamster_skin_v181';
  function hamsterOwned() {
    return hamsterSkins.map((s) => s.id);
  }
  function hamsterCurrent() {
    const id = localStorage.getItem(hamsterSkinKey) || 'classic';
    return hamsterOwned().includes(id)
      ? hamsterSkins.find((s) => s.id === id) || hamsterSkins[0]
      : hamsterSkins[0];
  }
  function hamsterFace() {
    const skin = hamsterCurrent();
    return skin.path
      ? `<img class="hamster-real-photo" src="${skin.path}" alt="${e(skin.name)}" draggable="false">`
      : `<span class="hamster-face"><span class="hamster-ear left"></span><span class="hamster-ear right"></span><span class="hamster-eye left"></span><span class="hamster-eye right"></span><span class="hamster-nose"></span><span class="hamster-cheek left"></span><span class="hamster-cheek right"></span><span class="hamster-mouth">ω</span></span>`;
  }
  function hamsterWardrobe() {
    const owned = hamsterOwned(),
      current = hamsterCurrent().id;
    return `<div class="hamster-wardrobe"><div class="between"><h3>Гардероб · Братва</h3><span class="pill">${owned.length} скинов</span></div><p class="sub">Сейчас выбран · ${e(hamsterCurrent().name)}</p><div class="hamster-skins">${hamsterSkins.map((s) => `<div class="hamster-skin-card ${s.id === current ? 'equipped' : ''}"><div class="hamster-skin-preview">${s.path ? `<img src="${s.path}" alt="${e(s.name)}" loading="lazy">` : '🐹'}</div><strong>${e(s.name)}</strong><small>Бесплатно</small><button type="button" class="btn" data-action="hamsterskin:${e(s.id)}" ${s.id === current ? 'disabled' : ''}>${s.id === current ? 'Выбран' : 'Выбрать'}</button></div>`).join('')}</div><p class="sub">Все скины бесплатны.</p></div>`;
  }
  let fun = {
    taps: Math.max(0, Number(read('baumanka_fun_hamster_taps', '0'))),
    sign: localStorage.getItem('baumanka_fun_sign') || 'Овен',
  };
  let taskView = { period: 'any', query: '', tools: false, tab: 'active', subject: 'all', sort: 'date' };
  let notes = read('baumanka_notes_v19', []);
  if (!Array.isArray(notes)) notes = [];
  let focus = read('baumanka_focus_v19', { sessions: [], duration: 25 });
  if (!focus || !Array.isArray(focus.sessions)) focus = { sessions: [], duration: 25 };
  let focusRunning = false,
    focusUntil = 0,
    focusLeft = 0;
  const backStack = [];
  const scrollPositions = {};
  let previousTask = null;
  const compactPrefs = () => read('bm34_ui', { density: 'compact', empty: true });
  const routeKey = () =>
    [ui.page, ui.page === 'study' ? ui.study : ui.page === 'subjectDetail' ? ui.subject : ''].join(':');
  let ui = {
    subject: null,
    page: 'home',
    study: 'hub',
    date: today(),
    calendar: today(),
    selected: today(),
    expanded: null,
    sheet: null,
    week: null,
    weather: 'Погода…',
    weatherCode: null,
  };
  const icons = {
    question:
      '<path d="M7 19H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v11a2 2 0 0 1-2 2h-7l-4 3v-3"/><path d="M9.8 9a2.3 2.3 0 1 1 3.5 2c-.9.5-1.3.8-1.3 1.7M12 15.6v.1"/>',
    notes: '<path d="M4 5a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v10l-6 6H6a2 2 0 0 1-2-2zM14 21v-6h6M8 8h8M8 12h5"/>',
    activity: '<path d="M2 12h5l3-9 4.5 18 2.8-9H22"/>',
    compass: '<path d="M12 3v2M5 21l6-15h2l6 15M4 11a11 11 0 0 0 16 0M12 15v2"/>',
    library: '<path d="M4 4v16M8 4v16M12 4v16M16 5l4 14M3 8h2M7 16h2M11 8h2"/>',
    upRight: '<path d="M5 19 19 5M6 5h13v13"/>',
    pin: '<path d="M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="2.6"/>',
    right: '<path d="m9 6 6 6-6 6"/>',
    rail: '<rect x="3" y="4" width="18" height="16" rx="3"/><path d="M9 4v16"/>',
    snow: '<path d="M12 2v20M3 7l18 10M3 17 21 7M9 4l3 3 3-3M9 20l3-3 3 3M3 11l4-1-1-4M18 18l-1-4 4-1M6 18l1-4-4-1M18 6l-1 4 4 1"/>',
    bell: '<path d="M4 17h16c-2-2-2-4-2-7a6 6 0 0 0-12 0c0 3 0 5-2 7ZM10 20a2 2 0 0 0 4 0"/>',
    search: '<circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 5 5"/>',
    home: '<path d="m3 10 9-7 9 7v10a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1z"/>',
    schedule:
      '<rect x="3" y="4" width="18" height="18" rx="2"/><path d="M8 2v4M16 2v4M3 10h18M8 14h.01M12 14h.01M16 14h.01"/>',
    tasks: '<rect x="3" y="3" width="18" height="18" rx="3"/><path d="m7 12 3 3 7-8"/>',
    study: '<path d="m2 10 10-6 10 6-10 6zM6 13v5c4 3 8 3 12 0v-5M22 10v7"/>',
    calendar:
      '<rect x="3" y="4" width="18" height="18" rx="2"/><path d="M8 2v4M16 2v4M3 10h18M7 15h4v4H7z"/>',
    back: '<path d="m15 18-6-6 6-6"/>',
    chevron: '<path d="m6 9 6 6 6-6"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l4 2"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4m11.4 11.4 1.4 1.4M2 12h2m16 0h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
    cloud: '<path d="M20 17a4 4 0 0 0-1-7.9A7 7 0 0 0 5 11a4 4 0 0 0 0 8h14"/>',
    settings:
      '<circle cx="12" cy="12" r="3"/><path d="M12 2v3m0 14v3M2 12h3m14 0h3M5 5l2 2m10 10 2 2M19 5l-2 2M7 17l-2 2"/>',
    download: '<path d="M12 3v12m-5-5 5 5 5-5M4 17v4h16v-4"/>',
    user: '<circle cx="12" cy="7" r="4"/><path d="M4.2 21v-2a7.8 7.8 0 0 1 15.6 0v2"/>',
    profile: '<circle cx="12" cy="7" r="4"/><path d="M4.2 21v-2a7.8 7.8 0 0 1 15.6 0v2"/>',
    check: '<path d="m4 12 5 5L20 6"/>',
    book: '<path d="M4 4h12a3 3 0 0 1 3 3v13H7a3 3 0 0 1-3-3zM7 4v16"/>',
    chart: '<path d="M4 20V4M4 20h17M8 15l4-4 4 2 4-7"/>',
    arrow: '<path d="M5 12h14m-6-6 6 6-6 6"/>',
    trash: '<path d="M4 7h16M9 7V4h6v3M7 7l1 14h8l1-14M10 11v7m4-7v7"/>',
  };
  Object.assign(icons, {
    softSchedule:
      '<rect x="3" y="4" width="18" height="17" rx="3"/><path d="M8 2v4m8-4v4M3 9h18M7 14h10m-10 3h6"/>',
    softTasks:
      '<rect x="5" y="5" width="14" height="16" rx="3"/><rect x="9" y="3" width="6" height="4" rx="1"/><path d="M9 11h6m-6 4h6m-6 3h4"/>',
    softProfile:
      '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="9" r="3"/><path d="M6 19v-1a6 6 0 0 1 12 0v1"/>',
    softStudy: '<path d="M4 20v-5m5 5V11m5 9V7m5 13V3"/>',
    game: '<rect x="3" y="7" width="18" height="12" rx="5"/><path d="M7 13h6m-3-3v6m6-4h.01m2 3h.01"/>',
    qr: '<path d="M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h3v3h-3zM21 14v7h-7m3-4h4"/>',
    pencil: '<path d="m4 16 12-12 4 4L8 20H4zM14 6l4 4"/>',
    shirt: '<path d="m8 3-5 3 2 6 3-1v10h8V11l3 1 2-6-5-3a4 4 0 0 1-8 0z"/>',
    intelligence: '<path d="M10 4C11 10 12 11 18 12C12 13 11 14 10 21C9 14 8 13 2 12C8 11 9 10 10 4Z M19 2V8M16 5H22M18 17V21M16 19H20"/>',
    orbit:
      '<circle cx="12" cy="12" r="6"/><ellipse cx="12" cy="12" rx="11" ry="4" transform="rotate(-35 12 12)"/>',
  });
  const I = (name, size) =>
    `<svg class="icon" ${size ? `style="width:${size}px;height:${size}px"` : ''} viewBox="0 0 24 24" aria-hidden="true">${icons[name] || icons.book}</svg>`;
  const e = (s) =>
    String(s ?? '').replace(
      /[&<>"']/g,
      (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
    );
  const dateISO = (d) =>
      `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`,
    add = (d, n) => {
      let v = new Date(d);
      v.setDate(v.getDate() + n);
      return v;
    },
    minutes = (t) => {
      let [h, m] = String(t || '0:0')
        .split(':')
        .map(Number);
      return h * 60 + m;
    };
  // Existing schedule uses parity 0 for numerator. Anchor: 2026-11-11 was numerator.
  const parity = (d) => ((Math.floor(daysBetween(dateISO(d), '2026-11-09') / 7) % 2) + 2) % 2;

  const baseLessons = (d, p = ui.week ?? parity(d)) => {
    const wd = d.getDay(),
      iso = dateISO(d);
    let arr = (seed.schedule[wd] || {})[p] || [];
    const extra = customLessons.filter((x) => x.day === wd && x.parity === p);
    return [...arr, ...extra]
      .map((x, i) => {
        let c = x.id ? null : data.changes.find((z) => z.date === iso && Number(z.index) === i);
        const slot = x.id ? 'custom:' + x.id : 'base:' + wd + ':' + p + ':' + i;
        const item = { ...x, _slot: slot };
        return c?.mode === 'cancel'
          ? null
          : c?.mode === 'move'
            ? {
                ...item,
                start: c.start || x.start,
                end: c.end || x.end,
                room: c.room || x.room,
                building: c.building || x.building,
              }
            : item;
      })
      .filter(Boolean)
      .sort((a, b) => minutes(a.start) - minutes(b.start));
  };

  // Smart Campus: append-only scheduling rules; original schedule and historical entries are preserved.
  const lessons = (d, p = parity(d), rules = read('bm52_rules', [])) =>
    smartEffective(baseLessons(d, p), rules, dateISO(d), d.getDay(), p);

  const activeLesson = () => {
    let d = today(),
      n = d.getHours() * 60 + d.getMinutes(),
      arr = lessons(d, parity(d)),
      current = arr.find((l) => minutes(l.start) <= n && n < minutes(l.end)),
      next = arr.find((l) => minutes(l.start) > n),
      prev = [...arr].reverse().find((l) => minutes(l.end) <= n),
      isBreak = !current && !!prev && !!next && n >= minutes(prev.end) && n < minutes(next.start),
      dayEnd = arr.length ? arr[arr.length - 1].end : null;
    return { current, next, prev, isBreak, dayEnd, lesson: current || next, n };
  };
  const done = (t) => ['Готово', 'Сдано', 'Принято'].includes(t.status),
    total = (k) => data.scores.filter((s) => s.sub === k).reduce((n, s) => n + (Number(s.value) || 0), 0);
  const weekday = (d) => d.toLocaleDateString('ru-RU', { weekday: 'long', day: 'numeric', month: 'long' }),
    dmy = (s) =>
      s
        ? new Date(s + 'T12:00:00').toLocaleDateString('ru-RU', { day: 'numeric', month: 'short' })
        : 'Дата уточняется';
  const btn = (label, act, cls = '') => `<button class="btn ${cls}" data-action="${act}">${label}</button>`;
  const section = (title, sub = '') =>
    `<div class="section-head"><h2>${title}</h2><span class="small muted">${sub}</span></div>`;
  function head() {
    if(ui.page==='intelligence') return '';
    return !['home', 'schedule', 'tasks', 'study', 'profile'].includes(ui.page)
      ? `<div class="native-back-row"><button class="context-back" data-action="back" aria-label="Назад">${I('back', 20)} Назад</button></div>`
      : '';
  }

  const monoTabs = Object.freeze(['home', 'schedule', 'intelligence', 'tasks', 'profile']);
  function dockPages() {
    return monoTabs;
  }
  let dockMode = read('bm61_mode', 'today') === 'study' ? 'study' : 'today';
  if (dockMode === 'study') ui.page = 'study';
  let settingsCategory = '';
  function dockIndex() {
    const direct = monoTabs.indexOf(ui.page);
    if (direct >= 0) return direct;
    if (['settings', 'fun', 'hamster', 'wardrobe', 'horoscope', 'pass'].includes(ui.page)) return 4;
    if (ui.page === 'calendar') return 1;
    return 0;
  }
  function dockRoute(p) {
    if (p === 'subjects' || p === 'questions') changeStudyTab(p);
    else changePage(p);
  }
  function nav() {
    const pages = dockPages(),
      idx = dockIndex();
    return `<nav class="nav" aria-label="Основные разделы"><div class="nav-indicator" style="transform:translateX(${idx * 100}%)"></div>${pages.map((p, i) => `<button data-action="dock:${p}" class="${idx === i ? 'active' : ''}" aria-label="${['Главная', 'Расписание', 'AURA Intelligence', 'Задания', 'Профиль'][i]}" aria-current="${idx === i ? 'page' : 'false'}">${I({ subjects: 'book', questions: 'softTasks', schedule: 'softSchedule', tasks: 'softTasks', profile: 'softProfile', study: 'softStudy' }[p] || p)}</button>`).join('')}</nav><button class="dock-plus" data-action="dockquick" aria-label="Быстрые действия">${I('plus')}</button><button class="dock-handle" tabindex="-1" data-action="dockexpand" aria-label="Развернуть панель"></button>`;
  }
  function desktopNav() {
    const mainItems = [
      ['home', 'Главная', 'page:home'],
      ['schedule', 'Расписание', 'page:schedule'],
      ['tasks', 'Задания', 'page:tasks'],
      ['calendar', 'Календарь', 'page:calendar'],
      ['intelligence', 'AURA Intelligence', 'page:intelligence'],
    ];
    const studyItems = [
      ['softStudy', 'Обзор', 'page:study'],
      ['chart', 'Успеваемость', 'study:scores'],
      ['study', 'Сессия', 'study:exams'],
      ['question', 'Вопросы к экзам.', 'study:questions'],
      ['tasks', 'Календарь РК/КР', 'page:controls'],
      ['library', 'Предметы', 'study:subjects'],
      ['notes', 'Заметки', 'study:notes'],
      ['clock', 'Фокус-таймер', 'study:focus'],
      ['activity', 'Физкультура', 'page:pe'],
      ['compass', 'Начерталка', 'nachert'],
    ];
    const extraItems = [
      ['game', 'Отдых', 'page:fun'],
      ['profile', 'Профиль', 'page:profile'],
    ];
    const renderItem = ([icon, label, act]) => {
      const sel =
        (act === 'page:' + ui.page && (ui.page !== 'study' || ui.study === 'hub')) ||
        (ui.page === 'study' && act === 'study:' + ui.study) ||
        (act === 'nachert' && ui.page === 'nachert') ||
        (act === 'page:profile' && ui.page === 'settings') ||
        (act === 'page:fun' && ['hamster', 'horoscope', 'wardrobe'].includes(ui.page)) ||
        (act === 'study:subjects' && ui.page === 'subjectDetail') ||
        (act === 'study:exams' && ui.page === 'study' && ui.study === 'prep');
      return `<button ${sel ? 'aria-current="page"' : ''} aria-label="${label}" title="${label}" class="${sel ? 'selected' : ''}" data-action="${act}">${I(icon, 19)}<span>${label}</span></button>`;
    };
    const curTheme = effectiveTheme();
    const isLight = ['light', 'sand', 'mono-light'].includes(curTheme);
    const autoOn = isAutoSeason();
    return `<aside id="bm-desktop"><div class="bm-brand">${I('study', 30)}<div><strong>Моя Бауманка</strong><small>МГТУ им. Н. Э. Баумана</small></div></div><div class="bm-nav-group">${mainItems.map(renderItem).join('')}</div><div class="bm-nav-label">Учёба</div><div class="bm-nav-group">${studyItems.map(renderItem).join('')}</div><div class="bm-nav-footer"><button class="${isExamMode() ? 'selected' : ''}" data-action="exammode">${I('study', 18)}<span>${isExamMode() ? 'Выйти из сессии' : 'Режим экзаменов'}</span></button>${extraItems.map(renderItem).join('')}<button class="bm-theme-quick" data-action="quicktheme" title="Переключить светлую/тёмную тему">${I(isLight ? 'sun' : 'settings', 18)}<span>${autoOn ? 'Сезон: ' + seasonLabels[getSeasonTheme()] : isLight ? 'Тёмная тема' : 'Светлая тема'}</span></button></div></aside>`;
  }
  function controlsPage() {
    const isCtrl = (x) =>
      /рк|кр|контроль|рубеж|зач[её]т/i.test(String(x.type || '') + ' ' + String(x.subject || ''));
    const ctrls = data.exams
      .filter(isCtrl)
      .sort((a, b) => (a.date || '9999').localeCompare(b.date || '9999'));
    const d = controlsCal,
      y = d.getFullYear(),
      m = d.getMonth(),
      first = (new Date(y, m, 1).getDay() + 6) % 7,
      last = new Date(y, m + 1, 0).getDate();
    const sel = dateISO(controlsSelected),
      dayItems = ctrls.filter((x) => x.date === sel);
    return `<div class="page v2-screen"><div class="v2-page-heading"><div><span class="v2-overline">КОНТРОЛЬНЫЕ ТОЧКИ</span><h2>Календарь РК, КР и зачётов</h2><p>${ctrls.length} мероприятий в списке</p></div><button class="v2-add" data-action="sheet:exam" aria-label="Добавить контрольную">${I('plus')}</button></div>
 <div class="panel"><div class="between" style="margin-bottom:14px">${btn('←', 'ctrlmonth:-1')}<strong>${d.toLocaleDateString('ru-RU', { month: 'long', year: 'numeric' })}</strong>${btn('→', 'ctrlmonth:1')}</div><div class="calendar">${['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'].map((x) => `<div class="weeklabel">${x}</div>`).join('')}${Array.from({ length: first }, () => '<button class="day" disabled></button>').join('')}${Array.from(
   { length: last },
   (_, i) => {
     let v = new Date(y, m, i + 1),
       s = dateISO(v),
       has = ctrls.some((x) => x.date === s);
     return `<button class="day ${s === sel ? 'active' : ''} ${has ? 'has has-ctrl' : ''}" data-action="ctrlselect:${s}">${i + 1}</button>`;
   },
 ).join('')}</div></div>
 ${section(weekday(controlsSelected), `${dayItems.length} событий`)}<div class="list">${dayItems.map((x) => `<div class="list-row"><span class="symbol">${I('tasks')}</span><div class="body"><strong>${e(x.subject)}</strong><small>${e(x.type || 'РК')} · ${e(x.time || 'Время уточняется')} ${x.room ? '· ' + e(x.room) : ''}</small></div><button class="btn" data-action="examedit:${e(x.id)}">${I('settings', 16)}</button></div>`).join('') || '<div class="empty">На эту дату РК, КР и зачётов нет</div>'}</div>
 ${section('Все ближайшие РК, КР и зачёты', `${ctrls.length} всего`)}<div class="list">${ctrls.map((x) => `<div class="list-row"><span class="symbol">${I('book')}</span><div class="body"><strong>${e(x.subject)}</strong><small>${e(x.type)} · ${dmy(x.date)} ${e(x.time || '')} ${x.room ? '· ' + e(x.room) : ''}</small></div><button class="btn" data-action="examedit:${e(x.id)}">${I('settings', 16)}</button></div>`).join('') || '<div class="empty">Пока нет отмеченных РК, КР или зачётов. Нажми «+», чтобы добавить.</div>'}</div></div>`;
  }
  function pePage() {
    return `<div class="page"><h2>Физкультура</h2><div class="panel form-grid"><label>Посещения<input class="input" type="number" min="0" data-pe="visits" value="${Number(data.pe.visits) || 0}"></label><label>Баллы<input class="input" type="number" min="0" data-pe="points" value="${Number(data.pe.points) || 0}"></label></div></div>`;
  }
  const bentoWidgetIds = ['live', 'stats', 'schedule', 'tasks', 'weather', 'shortcuts'];
  const bentoLayoutKey = 'baumanka_bento_layout_v223';
  let bentoEditMode = false;
  function bentoOrder() {
    const saved = read(bentoLayoutKey, []);
    return Array.isArray(saved) &&
      saved.length === bentoWidgetIds.length &&
      new Set(saved).size === bentoWidgetIds.length &&
      saved.every((x) => bentoWidgetIds.includes(x))
      ? saved
      : bentoWidgetIds.slice();
  }
  function bentoMove(from, to) {
    if (from === to || !bentoWidgetIds.includes(from) || !bentoWidgetIds.includes(to)) return;
    const a = bentoOrder(),
      old = a.indexOf(from),
      target = a.indexOf(to);
    a.splice(old, 1);
    a.splice(target, 0, from);
    const widgets = [...document.querySelectorAll('[data-bento-widget]')];
    const previous = widgets.map((w) => w.getBoundingClientRect());
    put(bentoLayoutKey, a);
    applyMonoOrder(document.querySelector('.bento-home'),a);
    if (!matchMedia('(prefers-reduced-motion:reduce)').matches) {
      const next = widgets.map((w) => w.getBoundingClientRect());
      widgets.forEach((w, i) => {
        w.getAnimations().forEach((animation) => animation.cancel());
        w.animate(
          [
            {
              transform:
                'translate(' + (previous[i].x - next[i].x) + 'px,' + (previous[i].y - next[i].y) + 'px)',
            },
            { transform: 'none' },
          ],
          { duration: 220, easing: 'ease-out' },
        );
      });
    }
  }
  function applyMonoOrder(root, order) {
    if (!root || root.classList.contains('session-home')) return;
    root.querySelectorAll('[data-bento-widget]').forEach((el)=>el.style.order=String((order.indexOf(el.dataset.bentoWidget)+1)*2));
    const aura=root.querySelector('.mono-aura-entry');
    if (aura) aura.style.order=String((order.indexOf('live')+1)*2+1);
  }
  function applyBentoLayout() {
    const root = document.querySelector('.bento-home');
    if (!root) return;
    root.classList.toggle('bento-editing', bentoEditMode);
    applyMonoOrder(root, bentoOrder());
    root.querySelectorAll('[data-bento-widget]').forEach((el) => {
      el.setAttribute('draggable', bentoEditMode ? 'true' : 'false');
      if (bentoEditMode) {
        const title = {
          stats: 'Показатели',
          live: 'Текущая пара',
          weather: 'Погода и календари',
          tasks: 'Задания',
          schedule: 'Расписание',
          shortcuts: 'Быстрый доступ',
        }[el.dataset.bentoWidget];
        let handle = document.createElement('div');
        handle.className = 'bento-drag-handle';
        handle.setAttribute('role', 'button');
        handle.setAttribute('tabindex', '0');
        handle.setAttribute('aria-label', 'Перетащить: ' + title);
        const isH = hiddenWidgets.includes(el.dataset.bentoWidget);
        handle.innerHTML = `<span>⠿ ${title}</span><button type="button" class="bento-eye-btn" data-action="widgettoggle:${el.dataset.bentoWidget}">${isH ? 'Показать' : 'Скрыть'}</button>`;
        el.prepend(handle);
      }
    });
  }
  function freeCaption(now) {
    for (let i = 1; i <= 21; i++) {
      const date = add(now, i),
        l = lessons(date)[0];
      if (l)
        return (
          'Следующая пара ' +
          (i === 1 ? 'завтра' : dmy(dateISO(date))) +
          ' в ' +
          l.start +
          ' · ' +
          (S[l.sub] || l.sub)
        );
    }
    return 'Открыть расписание';
  }
  function greeting(now) {
    if (!navigator.onLine) return 'Без сети';
    const hour = now.getHours();
    return hour < 5 ? 'Доброй ночи' : hour < 12 ? 'Доброе утро' : hour < 18 ? 'Добрый день' : 'Добрый вечер';
  }
  function refreshGreeting() {
    const node = document.getElementById('greeting');
    if (node) {
      const text = greeting(today());
      if (node.textContent !== text) node.textContent = text;
    }
  }
  window.addEventListener('offline', refreshGreeting);
  window.addEventListener('online', refreshGreeting);
  function monoModes(mode) {
    return `<div class="mono-modes" role="group" aria-label="Рабочая область"><button data-action="dockmode:today" aria-pressed="${mode === 'today'}">Сегодня</button><button data-action="dockmode:study" aria-pressed="${mode === 'study'}">Учёба</button></div>`;
  }
  function monoMast(now, session = false) {
    const stamp = now.toLocaleDateString('ru-RU', { weekday: 'short', day: 'numeric', month: 'long' });
    const week = parity(now) === 0 ? 'Числитель' : 'Знаменатель';
    return `<header class="native-mast panorama-head mono-mast">
      <div class="mono-brand"><h2>Моя Бауманка</h2><p><span>${e(stamp)}</span><button data-action="page:schedule">${week}</button><span class="mono-weather" title="${e(ui.weather)}">${I('cloud', 16)}<span id="nova-weather">${e(weatherShort())}</span></span></p></div>
      <div class="mast-actions"><button class="icon-btn" id="bm34-search-open" aria-label="Поиск">${I('search', 20)}</button><button class="icon-btn mono-mast-notify" data-action="togglenotify" aria-label="Уведомления о парах" aria-pressed="${isNotifyOn()}">${I('bell', 20)}</button><button class="native-profile" data-action="page:profile" aria-label="Профиль: ${e(data.name)}">${avatar()}</button></div>
      ${monoModes('today')}
      ${session ? '<button class="btn mono-session-exit" data-action="exammode">Выйти из режима сессии</button>' : ''}
    </header>`;
  }
  function monoAuraEntry() {
    return `<button class="mono-aura-entry" data-action="page:intelligence" aria-label="Открыть AURA Intelligence"><span class="mono-silver-orb" aria-hidden="true"></span><span><strong>AURA Intelligence</strong><small>Расписание, баллы и задания в одном чате</small></span>${I('right', 19)}</button>`;
  }
  function monoCountdown(seconds) {
    const s = Math.max(0, Math.round(seconds));
    const pad = (x) => String(x).padStart(2,'0');
    return (s >= 3600 ? Math.floor(s/3600) + ':' : '') + pad(Math.floor(s/60)%60) + ':' + pad(s%60);
  }
  function updateHomeClock(now) {
    if (ui.page !== 'home' || ui.sheet || bentoEditMode) return;
    const node = document.getElementById('nova-lesson-countdown');
    if (!node || !node.dataset.clockEnds) return;
    const clock = now.getHours()*3600 + now.getMinutes()*60 + now.getSeconds();
    const ends = Number(node.dataset.clockEnds), starts=Number(node.dataset.clockStarts);
    const value = monoCountdown(ends-clock);
    if (node.textContent !== value) node.textContent = value;
    const bar = document.getElementById('nova-lesson-progress');
    if (bar && starts>=0 && ends>starts) bar.style.width = Math.min(100,Math.max(0,100*(clock-starts)/(ends-starts)))+'%';
  }
  function sessionHero(x) {
    return `<section class="moment session-hero" data-exam="${e(x?.id ?? '')}">
        <div class="native-live-title"><span>Ближайший экзамен</span></div>
        <button class="moment-copy" data-action="${x ? 'examedit:' + e(x.id) : 'study:exams'}">
          <h3>${x ? e(x.subject) : 'Нет предстоящих экзаменов'}</h3>
          <p>${x ? [dmy(x.date), x.time, x.room].filter(Boolean).map(e).join(' · ') : 'Открыть список сессии'}</p>
        </button>
        ${x ? `<div class="moment-time"><strong data-exam-distance="${e(x.id)}">${examDistance(x)}</strong></div>` : ''}
      </section>`;
  }
  function nearestExam(exams, now) {
    return (
      exams.find((x) => examUpcoming(x, now) && /экзамен/i.test(x.type)) ||
      exams.find((x) => !x.date && x.status !== 'Сдан' && /экзамен/i.test(x.type))
    );
  }
  function sessionHome(now) {
    const exams = [...data.exams].sort(byDate);
    const learned = examQuestions.filter((q) => q.done).length;
    const topics = Object.values(data.prep)
      .flat()
      .filter((x) => x.done).length;
    return `<div class="page bento-home native-dashboard panorama session-home">
      ${holidayGarland()}
      ${monoMast(now, true)}
      ${sessionHero(nearestExam(exams, now))}
      ${monoAuraEntry()}
      <section class="duo">${tile('study:questions', 'Вопросы', learned, 'из ' + examQuestions.length + ' выучено', 2)}${tile('study:prep', 'Подготовка', topics, 'тем повторено', 3)}</section>
      <section class="agenda">
        <div class="native-card-head"><h3>График сессии</h3><button data-action="study:exams" aria-label="Все экзамены">${I('upRight', 20)}</button></div>
        <div class="native-schedule-list">${
          exams
            .map(
              (
                x,
              ) => `<button class="agenda-row" style="--course:var(--accent)" data-action="examedit:${e(x.id)}">
          <time>${x.date ? e(dmy(x.date)) : 'Без даты'}<small>${e(x.time || '—')}</small></time>
          <span><strong>${e(x.subject)}</strong><small>${[x.type, x.room, x.status].filter(Boolean).map(e).join(' · ')}</small></span>${I('right', 17)}
        </button>`,
            )
            .join('') || '<p class="quiet">Список пуст</p>'
        }</div>
      </section>
      <section class="agenda to-do">
        <div class="native-card-head"><h3>База вопросов</h3><button data-action="sheet:question" aria-label="Добавить вопрос">${I('plus', 18)}</button><button data-action="study:questions" aria-label="Все вопросы">${I('upRight', 18)}</button></div>
        <div class="native-task-list">${
          examQuestions
            .slice(0, 5)
            .map(
              (q) =>
                `<div class="todo-line"><button aria-label="Выучено" aria-pressed="${!!q.done}" class="tick-box" data-action="qtoggle:${e(q.id)}">${q.done ? '✓' : ''}</button><button data-action="qedit:${e(q.id)}"><strong>${e(q.text)}</strong><small>${e(S[q.sub] || q.sub)}</small></button></div>`,
            )
            .join('') || '<p class="quiet">Добавь первый вопрос к экзамену</p>'
        }</div>
        ${directory('page:controls', 'Контрольные мероприятия', 'Экзаменов и зачётов · ' + exams.length, 'calendar')}
      </section>
      ${holidayBanner()}
    </div>`;
  }

  function home() {
    const now = today();
    if (isExamMode()) return sessionHome(now);
    const a = activeLesson(),
      l = a.lesson,
      all = lessons(now, parity(now)),
      n = a.n;
    const tasks = data.tasks
      .filter((t) => !done(t))
      .sort((x, y) => (x.date || '9999').localeCompare(y.date || '9999'));
    const todayTasks = tasks.filter((t) => t.date === dateISO(now));
    const room = l ? e(l.room || 'Аудитория уточняется') : '';
    const liveAction = l ? `subjectpage:${e(l.sub)}` : 'page:schedule';
    const fmtDelta = (m) => monoCountdown(m*60-now.getSeconds());
    let stateText = 'Свободное время',
      countdownText = 'Свободно',
      countdownSub = 'на сегодня',
      progress = 0;
    if (a.current && l) {
      const d = Math.max(0, minutes(l.end) - n);
      stateText = 'Текущая пара';
      countdownText = fmtDelta(d);
      countdownSub = 'до окончания';
      progress = Math.max(
        0,
        Math.min(100, (100 * (n - minutes(l.start))) / Math.max(1, minutes(l.end) - minutes(l.start))),
      );
    } else if (a.isBreak && a.next && a.prev) {
      const d = Math.max(0, minutes(a.next.start) - n);
      stateText = 'Перемена';
      countdownText = fmtDelta(d);
      countdownSub = 'до конца перемены';
      progress = Math.max(
        0,
        Math.min(
          100,
          (100 * (n - minutes(a.prev.end))) / Math.max(1, minutes(a.next.start) - minutes(a.prev.end)),
        ),
      );
    } else if (a.next && l) {
      const d = Math.max(0, minutes(l.start) - n);
      stateText = 'Следующая пара';
      countdownText = fmtDelta(d);
      countdownSub = 'до начала';
    }
    const showW = (id) => !hiddenWidgets.includes(id) || bentoEditMode;
    const widget = (id, cls, html, attrs = '') =>
      showW(id)
        ? `<section class="${cls} ${hiddenWidgets.includes(id) ? 'is-widget-hidden' : ''}" data-bento-widget="${id}" ${attrs}>${html}</section>`
        : '';
    const ends = l ? minutes(a.current ? l.end : l.start)*60 : 0;
    const starts = a.current ? minutes(l.start)*60 : a.isBreak ? minutes(a.prev.end)*60 : -1;
    const live = widget(
      'live',
      'moment ' + (l ? '' : 'day-off'),
      `
      <div class="native-live-title" id="nova-lesson-state"><span>${stateText}</span></div>
      <button class="native-subject moment-copy" data-action="${liveAction}">
        <h3>${l ? e(S[l.sub] || l.sub) : all.length ? 'На сегодня всё' : 'Свободный день'}</h3>
        ${l ? `<span class="moment-meta"><span>${I('clock', 15)}${e(l.start)} – ${e(l.end)}</span><span>${I('pin', 15)}${room}</span></span>` : `<p>${e(freeCaption(now))}</p>`}
      </button>
      ${
        l
          ? `<div class="moment-time"><strong id="nova-lesson-countdown" data-clock-ends="${ends}" data-clock-starts="${starts}">${countdownText}</strong><small>${countdownSub}</small></div>
      <div class="moment-bar" ${!a.current && !a.isBreak ? 'hidden' : ''}><i id="nova-lesson-progress" style="width:${progress}%"></i></div>`
          : `<button class="moment-open" data-action="page:schedule">Расписание ${I('arrow', 17)}</button>`
      }
      ${todayTasks.length ? `<button class="moment-due" data-action="page:tasks">Сегодня сдать · ${todayTasks.length}</button>` : ''}`,
      `data-lesson="${l ? e(l.start + l.sub) : ''}"`,
    );
    const stats = widget(
      'stats',
      'duo',
      `
      ${tile('page:schedule', 'Расписание', all.length, all.length ? 'до ' + e(all.at(-1).end) : 'пар сегодня', 0)}
      ${tile('page:tasks', 'Задания', tasks.length, todayTasks.length ? 'на сегодня · ' + todayTasks.length : 'в работе', 1)}
    `,
    );
    const listHead = (label, target, aria, plus = false) =>
      `<div class="native-card-head"><h3>${label}</h3>${plus ? `<button data-action="sheet:task" aria-label="Добавить задание">${I('plus', 18)}</button>` : ''}<button aria-label="${aria}" data-action="${target}">${I('upRight', 17)}</button></div>`;
    const agenda =
      bentoEditMode || !compactPrefs().empty || !!all.length
        ? widget(
            'schedule',
            'agenda',
            `
      ${listHead('Расписание на сегодня', 'page:schedule', 'Полное расписание')}
      <div class="native-schedule-list">${
        all
          .map(
            (x) => `
        <button class="agenda-row ${minutes(x.end)<=n ? 'mono-class-past' : x.start===a.current?.start ? 'mono-class-live' : ''}" data-action="subjectpage:${e(x.sub)}" data-lp-type="lesson" data-lp-id="${e(x.sub)}" style="--course:${subColor(x.sub)}">
          <time>${e(x.start)}<small>${e(x.end)}</small></time>
          <span><strong>${e(S[x.sub] || x.sub)}</strong><small>${e([x.kind, x.room || 'Аудитория уточняется'].filter(Boolean).join(' · '))}</small></span>${I('right', 17)}
        </button>`,
          )
          .join('') || '<p class="quiet">Сегодня пар нет</p>'
      }</div>`,
          )
        : '';
    const todo = widget(
      'tasks',
      'agenda to-do',
      `
      ${listHead('Ближайшие задания', 'page:tasks', 'Все задания', true)}
      <div class="native-task-list">${
        tasks
          .slice(0, 4)
          .map(
            (t) => `<div class="todo-line" data-lp-type="task" data-lp-id="${e(t.id)}">
        <button class="tick-box" data-action="tasktoggle:${e(t.id)}" aria-label="Отметить выполненным"></button>
        <button data-action="taskedit:${e(t.id)}"><strong>${e(t.title)}${t.photos?.length ? ` · Фото ${t.photos.length}` : ''}</strong><small><i class="sub-dot-sm" style="background:${subColor(t.sub)}"></i>${e(S[t.sub] || t.sub)} · ${deadline(t)}</small></button>
        </div>`,
          )
          .join('') || '<p class="quiet">Все задания выполнены</p>'
      }</div>`,
    );
    const extras = widget(
      'weather',
      'atlas',
      `
      <div class="atlas-weather">${I('cloud', 24)}<span>Погода<strong id="bento-weather-text">${e(ui.weather)}</strong></span></div>
      ${directory('page:calendar', 'Календарь', tasks[0]?.title || 'Дедлайны', 'calendar')}
      ${directory('page:controls', 'Контрольные', 'РК, КР и зачёты', 'tasks')}
      ${directory('study:questions', 'Вопросы', 'В базе · ' + examQuestions.length, 'book')}`,
    );
    const links = widget(
      'shortcuts',
      'shelf',
      `<button data-action="page:study">${I('study', 20)}Учёба</button><button data-action="page:calendar">${I('calendar', 20)}Календарь</button><button data-action="page:fun">${I('game', 20)}Отдых</button>`,
    );
    return `<div class="page bento-home native-dashboard panorama" data-phase="${e((l?.start || '') + stateText)}">
      ${holidayGarland()}
      ${monoMast(now)}${live}${monoAuraEntry()}${stats}${agenda}${todo}${extras}${links}${holidayBanner()}
    </div>`;
  }
  function avatar() {
    return data.avatar
      ? `<img src="${e(data.avatar)}" alt="">`
      : `<span>${e(Array.from(String(data.name || 'М').trim())[0]?.toUpperCase() || 'М')}</span>`;
  }
  function tile(target, title, value, detail, color) {
    return `<button class="prism prism-${color}" data-action="${target}">
      <span class="tile-arrow">${I('upRight', 18)}</span><strong>${value}</strong><small>${detail}</small><b>${e(title)}</b></button>`;
  }
  function directory(target, title, detail, icon) {
    return `<button class="directory" data-action="${e(target)}"><i>${I(icon, 21)}</i><span><strong>${e(title)}</strong>${detail ? `<small>${e(detail)}</small>` : ''}</span>${I('right', 17)}</button>`;
  }
  let monthOpen = false,
    monthOffset = 0;
  function monthPicker(rules = read('bm52_rules', [])) {
    const anchor = new Date(ui.date.getFullYear(), ui.date.getMonth() + monthOffset, 1, 12);
    const count = new Date(anchor.getFullYear(), anchor.getMonth() + 1, 0).getDate();
    const active = dateISO(ui.date),
      now = dateISO(today());
    const month = anchor.toLocaleDateString('ru-RU', { month: 'long', year: 'numeric' });
    const cells = Array.from({ length: count }, (_, i) => {
      const date = add(anchor, i),
        iso = dateISO(date),
        size = lessons(date, parity(date), rules).length;
      return `<button data-action="pickday:${iso}" aria-pressed="${iso === active}" aria-label="${e(weekday(date))}, занятий ${size}" class="${iso === now ? 'is-now' : ''} ${size ? 'has-week' : ''}">${i + 1}</button>`;
    });
    return `<section class="month-picker" aria-label="Месяц"><div class="month-bar"><button data-action="flipmonth:-1" aria-label="Предыдущий месяц">${I('back')}</button><strong>${month}</strong><button data-action="flipmonth:1" aria-label="Следующий месяц">${I('right')}</button></div>
      <div class="month-cells">${['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'].map((d) => '<small>' + d + '</small>').join('')}${'<i></i>'.repeat((anchor.getDay() + 6) % 7)}${cells.join('')}</div></section>`;
  }
  let scheduleView = 'day';
  function schedulePage() {
    // Share one rules snapshot and computed day lists within this render only.
    const rules = read('bm52_rules', []),
      byDay = new Map();
    function onDay(day) {
      const key = dateISO(day);
      if (!byDay.has(key)) byDay.set(key, lessons(day, ui.week ?? parity(day), rules));
      return byDay.get(key);
    }
    const d = ui.date,
      arr = onDay(d),
      n = today(),
      selected = dateISO(d);
    const preview = ui.week !== null && ui.week !== parity(d);
    const holiday = rules.find(
      (r) => r.kind === 'holiday' && r.from <= selected && (!r.to || r.to >= selected),
    );

    const days = Array.from({ length: 7 }, (_, i) => add(d, i - ((d.getDay() + 6) % 7)));
    const range = new Intl.DateTimeFormat('ru-RU', {
      day: 'numeric',
      month: 'short',
      ...(days[0].getFullYear() !== days[6].getFullYear() || d.getFullYear() !== n.getFullYear()
        ? { year: 'numeric' }
        : {}),
    }).formatRange(days[0], days[6]);
    const modes = [
      ['day', 'День'],
      ['week', 'Неделя'],
      ['session', 'Сессия'],
    ];
    const summary = `<aside class="ws-summary"><h3>Учебный день</h3><p>${e(weekday(d))}</p><div class="ws-metrics"><div><small>Пары</small><strong>${arr.length}</strong></div><div><small>До</small><strong>${e(arr.at(-1)?.end || '—')}</strong></div></div><details class="ws-manage"><summary>Управление парами</summary><div class="ws-actions">${btn('Добавить пару', 'sheet:lesson')}${btn('Изменить пару', 'sheet:change')}${btn('Завершить дисциплину', 'smart:finish')}${btn('Неучебный день', 'smart:holiday')}${btn('История и восстановление', 'smart:history')}</div>${data.changes
      .filter((c) => c.date === selected)
      .map(
        (c) =>
          `<div class="v2-change">${c.mode === 'cancel' ? 'Отмена' : 'Перенос'} · пара №${Number(c.index) + 1} ${btn('Удалить', 'removechange:' + data.changes.indexOf(c))}</div>`,
      )
      .join('')}</details></aside>`;
    const timeline =
      scheduleView !== 'day'
        ? ''
        : `<div class="v2-timeline" data-schedule-date="${preview ? 'preview' : selected}">${
            arr
              .map((l, i) => {
                const active =
                  !preview &&
                  selected === dateISO(n) &&
                  minutes(l.start) <= n.getHours() * 60 + n.getMinutes() &&
                  n.getHours() * 60 + n.getMinutes() < minutes(l.end);
                return `<div class="v2-lesson ${active ? 'is-live' : selected < dateISO(n) || (selected === dateISO(n) && minutes(l.end) <= n.getHours() * 60 + n.getMinutes()) ? 'is-past' : ''}" data-start="${e(l.start)}" data-end="${e(l.end)}"><div class="v2-time"><strong>${e(l.start)}</strong><span>${e(l.end)}</span></div><div class="v2-timeline-marker"><i></i></div><div class="v2-lesson-info" style="--lesson-color:${subColor(l.sub)}" data-lp-type="lesson" data-lp-id="${e(l.sub)}" data-action="flowlesson:${i}"><button type="button" class="v2-lesson-subject" data-action="flowlesson:${i}" aria-label="Подробности занятия ${e(S[l.sub] || l.sub)}"><div class="v2-lesson-top"><span>${e(l.kind || 'Занятие')}</span>${active ? '<b>Сейчас</b>' : ''}</div><h4>${e(S[l.sub] || l.sub)} <span class="subject-chevron">›</span></h4></button><p>${e([l.room || 'Аудитория не указана', l.building, l.teacher].filter(Boolean).join(' · '))}</p><div class="tg-progress" hidden><i></i></div></div></div>${arr[i + 1] && minutes(arr[i + 1].start) > minutes(l.end) ? `<div class="tg-break" data-from="${e(l.end)}" data-until="${e(arr[i + 1].start)}"><span></span><small>Перерыв · ${minutes(arr[i + 1].start) - minutes(l.end)} мин</small></div>` : ''}`;
              })
              .join('') ||
            `<div class="v2-empty">${holiday ? e(holiday.reason || 'Неучебный день') : 'На этот день пар нет'}${holiday ? btn('История изменений', 'smart:history') : btn('Добавить пару', 'sheet:lesson')}</div>`
          }<div class="live-clock-line" id="live-clock-line" hidden aria-label="Текущее время"><span class="live-clock-time" id="live-clock-time"></span><span class="live-clock-dot"></span><span class="live-clock-ray"></span></div></div>`;
    const weekGrid =
      scheduleView !== 'week'
        ? ''
        : `<div class="ws-week-grid">${days
            .map((v) => {
              const ls = onDay(v);
              return `<section class="ws-week-column ${dateISO(v) === selected ? 'ws-selected' : ''}"><button class="ws-week-title" data-action="wsday:${dateISO(v)}">${e(v.toLocaleDateString('ru-RU', { weekday: 'short', day: 'numeric', month: 'numeric' }))}</button>${ls.map((l, i) => `<button class="ws-week-lesson" style="--discipline:${subColor(l.sub)}" data-action="flowweek:${dateISO(v)}:${i}"><small>${e(l.start)}–${e(l.end)}</small><strong>${e(S[l.sub] || l.sub)}</strong><small>${e(l.kind || '')} ${e(l.room || '')}</small></button>`).join('') || '<p class="ws-empty">Нет пар</p>'}</section>`;
            })
            .join('')}</div>`;
    return `<div class="page v2-screen v2-schedule ws-schedule"><div class="ws-heading"><div><h2>Расписание</h2><span class="quiet">${d.toLocaleDateString('ru-RU', { month: 'long', year: 'numeric' })}</span></div><div class="ws-controls">${scheduleView === 'day' ? `<button class="month-toggle" data-action="pickmonth" aria-expanded="${monthOpen}" aria-label="Выбрать день месяца">Месяц ${I('chevron', 15)}</button>` : ''}<button class="icon-btn" data-action="page:calendar" aria-label="Календарь">${I('calendar')}</button></div></div><div class="ws-segments" role="group" aria-label="Вид расписания">${modes.map(([k, label]) => `<button aria-pressed="${scheduleView === k}" class="${scheduleView === k ? 'ws-active' : ''}" data-action="wsmode:${k}">${label}</button>`).join('')}</div>${scheduleView === 'session' ? `<div class="ws-content">${examsPage()}</div>` : `<div class="ws-calendar"><div class="ws-datebar"><button class="v2-week-arrow" data-action="date:-7" aria-label="Предыдущая неделя">‹</button><strong>${e(range)}</strong><button class="v2-week-arrow" data-action="date:7" aria-label="Следующая неделя">›</button><button class="ws-chip" data-action="week">${(ui.week ?? parity(d)) === 0 ? 'ЧС' : 'ЗН'} ⇄</button><button class="ws-chip" data-action="date:today">Сегодня</button></div>${preview ? `<button class="preview-strip" data-action="week">Просмотр другой недели · Вернуть ${parity(d) ? 'ЗН' : 'ЧС'}</button>` : ''}<div class="v2-days">${days.map((v) => `<button aria-label="${e(weekday(v))}" class="v2-day ${dateISO(v) === selected ? 'is-current' : ''}" data-action="date:${dateISO(v)}" aria-pressed="${dateISO(v) === selected}"><span>${['Вс', 'Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб'][v.getDay()]}</span><strong>${v.getDate()}</strong><i class="${onDay(v).length ? 'has-classes' : ''} ${dateISO(v) === dateISO(n) ? 'ws-today' : ''}"></i></button>`).join('')}</div></div>${scheduleView === 'week' ? weekGrid : `<div class="ws-schedule-layout ${monthOpen ? 'month-open' : ''}">${monthOpen || matchMedia('(min-width:960px)').matches ? monthPicker(rules) : ''}<section class="ws-content"><div class="ws-section-head"><h3>${e(weekday(d))}</h3><small>${arr.length ? arr.length + ' · до ' + e(arr.at(-1).end) : 'Нет пар'}</small></div>${timeline}${arr.length ? `<div class="tg-end">${e(arr.at(-1).end)} · Конец учебного дня</div>` : ''}</section>${summary}</div>`}${scheduleView === 'week' ? summary : ''}`}</div>`;
  }
  function taskRow(t) {
    return `<div class="v2-task-row" style="--task-color:${subColor(t.sub)}" data-lp-type="task" data-lp-id="${e(t.id)}"><button class="v2-check ${done(t) ? 'is-done' : ''}" data-action="tasktoggle:${e(t.id)}" aria-label="${done(t) ? 'Вернуть в активные' : 'Отметить выполненным'}">${done(t) ? I('check') : ''}</button><div class="v2-task-copy"><span class="lg4-task-meta"><span>${e(S[t.sub] || t.sub)}</span>${deadline(t)}</span><button class="task-title" data-action="taskedit:${e(t.id)}">${t.pinned ? '★ ' : ''}${e(t.title)}</button>${t.photos?.length ? `<div class="task-thumbs">${t.photos.map((p, pi) => `<button type="button" class="task-thumb-btn" data-action="photoview:${e(t.id)}:${pi}"><img loading="lazy" decoding="async" src="${e(p)}" alt="Фото"></button>`).join('')}</div>` : ''}</div></div>`;
  }
  function taskListHTML() {
    const iso = dateISO(today());
    const query = taskView.query.trim().toLocaleLowerCase('ru');
    const items = data.tasks.filter((t) => {
      const inTab = done(t) === (taskView.tab === 'archive');
      return (
        inTab &&
        (taskView.tab === 'archive' ||
          taskView.period === 'any' ||
          (taskView.period === 'today' ? t.date === iso : t.date && t.date < iso)) &&
        (taskView.subject === 'all' || taskView.subject === t.sub) &&
        [t.title, S[t.sub], t.note].join(' ').toLocaleLowerCase('ru').includes(query)
      );
    });
    items.sort(
      (a, b) =>
        Number(!!b.pinned) - Number(!!a.pinned) ||
        (taskView.sort === 'subject'
          ? (S[a.sub] || a.sub || '').localeCompare(S[b.sub] || b.sub || '')
          : (a.date || '9999').localeCompare(b.date || '9999')),
    );
    const tomorrow = dateISO(add(today(), 1));
    const group = (x) =>
      x.pinned
        ? 'Закреплено'
        : taskView.sort === 'subject'
          ? S[x.sub] || x.sub || 'Другое'
          : !x.date
            ? 'Без срока'
            : x.date === iso
              ? 'Сегодня'
              : x.date === tomorrow
                ? 'Завтра'
                : x.date < iso
                  ? taskView.tab === 'archive'
                    ? 'Прошедшие даты'
                    : 'Просрочено'
                  : 'Впереди';
    return (
      items
        .slice(0, taskLimit)
        .map((t, i) => {
          const title = group(t);
          return (
            (i === 0 || title !== group(items[i - 1]) ? `<h3 class="task-group">${e(title)}</h3>` : '') +
            taskRow(t)
          );
        })
        .join('') +
        (items.length > taskLimit ? btn('Показать ещё · ' + (items.length - taskLimit), 'taskmore') : '') ||
      `<div class="v2-empty">${query || taskView.subject !== 'all' || (taskView.tab === 'active' && taskView.period !== 'any') ? 'Ничего не найдено' : taskView.tab === 'archive' ? 'Архив пока пуст' : 'Здесь пока нет заданий'}</div>`
    );
  }
  function taskTotals() {
    const iso = dateISO(today());
    let count = 0,
      due = 0,
      late = 0;
    for (const t of data.tasks) {
      if (done(t)) continue;
      count++;
      if (t.date === iso) due++;
      else if (t.date && t.date < iso) late++;
    }
    return { count, due, late };
  }
  function tasksPage() {
    const { count, due, late } = taskTotals();
    return `<div class="page v2-screen v2-tasks"><div class="v2-page-heading"><div><h2>Задания</h2></div><div class="mast-actions"><button class="icon-btn" data-action="tasktools" aria-label="Поиск и фильтры" aria-expanded="${taskView.tools}">${I('search')}</button><button class="icon-btn" data-action="sheet:task" aria-label="Добавить задание">${I('plus')}</button></div></div>
 <div class="task-workspace"><aside class="task-aside">
 <div class="v2-segments">${[
   ['active', 'Активные'],
   ['archive', 'Архив'],
 ]
   .map(
     ([k, name]) =>
       `<button class="${taskView.tab === k ? 'selected' : ''}" data-action="tasktab:${k}" aria-pressed="${taskView.tab === k}">${name}${k === 'active' ? ` <span class="count">${count}</span>` : ''}</button>`,
   )
   .join('')}</div>
 ${
   taskView.tab === 'active'
     ? `<div class="due-picks">${[
         ['any', 'Все', count],
         ['today', 'Сегодня', due],
         ['late', 'Просрочено', late],
       ]
         .map(
           ([k, label, n]) =>
             `<button data-action="due:${k}" aria-pressed="${taskView.period === k}"><strong>${n}</strong>${label}</button>`,
         )
         .join('')}</div>`
     : `<p class="archive-note">Выполнено · ${data.tasks.length - count}</p>`
 }
 <div class="task-filters" ${taskView.tools ? '' : 'hidden'}><input class="wide" id="task-search" type="search" aria-label="Поиск заданий" placeholder="Найти задание" value="${e(taskView.query)}"><label>Предмет<select id="task-subject" class="input"><option value="all">Все предметы</option>${Object.entries(
   S,
 )
   .map(([k, n]) => `<option value="${e(k)}" ${taskView.subject === k ? 'selected' : ''}>${e(n)}</option>`)
   .join(
     '',
   )}</select></label><label>Сортировка<select id="task-sort" class="input"><option value="date" ${taskView.sort === 'date' ? 'selected' : ''}>По дедлайну</option><option value="subject" ${taskView.sort === 'subject' ? 'selected' : ''}>По предмету</option></select></label>${btn('Сбросить фильтры', 'taskclear')}</div>
 </aside><div class="v2-task-list" id="task-results">${taskListHTML()}</div></div></div>`;
  }
  function studyPage() {
    const sections = {
      scores: scoresPage,
      exams: examsPage,
      questions: questionsPage,
      prep: prepPage,
      subjects: subjectsPage,
      notes: notesPage,
      focus: focusPage,
    };
    if (sections[ui.study])
      return `<div class="page study-detail" data-study="${ui.study}"><button class="context-back" data-action="page:study">${I('back', 16)} Учёба</button><div class="v2-study-body">${sections[ui.study]()}</div></div>`;
    const groups = [
      [
        'Семестр',
        [
          ['scores', 'Успеваемость', 'chart'],
          ['subjects', 'Предметы и учебники', 'book'],
          ['controls', 'Контрольные работы', 'calendar'],
          ['pe', 'Физкультура', 'clock'],
        ],
      ],
      [
        'Сессия',
        [
          ['exams', 'Экзамены', 'study'],
          ['questions', 'База вопросов', 'book'],
          ['prep', 'Подготовка', 'tasks'],
        ],
      ],
      [
        'Инструменты',
        [
          ['notes', 'Заметки', 'book'],
          ['focus', 'Фокус-таймер', 'clock'],
          ['nachert', 'Начертательная геометрия', 'study'],
        ],
      ],
    ];
    const upcoming = data.exams.filter((x) => examUpcoming(x) && /экзамен/i.test(x.type)).sort(byDate)[0];
    const count = examQuestions.length,
      ready = count ? Math.round((examQuestions.filter((q) => q.done).length / count) * 100) : 0;
    return `<div class="page study-hub"><header class="study-top"><div class="mast-brand"><h2>Учёба</h2></div><button class="icon-btn" id="bm34-search-open" aria-label="Поиск">${I('search')}</button>${monoModes('study')}</header>
    <div class="pure-study-summary"><button class="exam-link" data-action="study:exams"><small>До ближайшего экзамена</small><h2>${upcoming ? examDistance(upcoming) : 'Дата уточняется'}</h2><p>${upcoming ? e(upcoming.subject) : 'Экзамены'}</p></button><button data-action="smart:readiness" class="pure-ready" style="--ready:${ready}%">${count ? ready + '%' : '—'}<small>Готовность</small></button></div><details class="study-tools"><summary>Инструменты сессии</summary><div class="smart-tools">${btn('Готовность к сессии', 'smart:readiness')}${btn('Калькулятор баллов', 'smart:calculator')}${btn('Тренажёр билетов', 'smart:tickets')}${btn('Учебные долги', 'smart:debts')}${btn('Статусы дисциплин', 'smart:status')}${btn('Журнал уведомлений', 'smart:notices')}</div></details><div class="study-groups">${groups
      .map(
        ([title, items], group) =>
          `<section><h3>${title}</h3><div class="v2-study-menu">${items
            .map(([key, name, icon], i) => {
              const target = key === 'nachert' ? key : sections[key] ? 'study:' + key : 'page:' + key;
              if (group === 0) return tile(target, name, I(icon, 25), '', i);
              return directory(target, name, '', icon);
            })
            .join('')}</div></section>`,
      )
      .join('')}</div></div>`;
  }

  function questionsPage() {
    const filtered = examQuestions.filter(
      (q) =>
        (qFilter.sub === 'all' || q.sub === qFilter.sub) &&
        (!qFilter.search ||
          q.text.toLowerCase().includes(qFilter.search.toLowerCase()) ||
          (q.answer || '').toLowerCase().includes(qFilter.search.toLowerCase())),
    );
    const doneCount = filtered.filter((q) => q.done).length;
    return `${section('База экзаменационных вопросов', `${doneCount}/${filtered.length} выучено`)}
 <div class="between" style="margin-bottom:14px;flex-wrap:wrap;gap:10px"><div class="sub">Добавляй, редактируй и отмечай выученные билеты по каждому предмету</div>${btn('+ Добавить вопрос', 'sheet:question', 'primary')}</div>
 <div class="task-filters v2-task-filters"><label>Предмет<select id="q-subject" class="input"><option value="all">Все предметы</option>${Object.entries(
   S,
 )
   .map(([k, n]) => `<option value="${e(k)}" ${qFilter.sub === k ? 'selected' : ''}>${e(n)}</option>`)
   .join(
     '',
   )}</select></label><label>Поиск<input id="q-search" class="input" type="search" placeholder="Поиск по тексту вопроса…" value="${e(qFilter.search)}"></label></div>
 <div class="list">${filtered.map((q, idx) => `<div class="panel q-card ${q.done ? 'is-learned' : ''}"><div class="between" style="gap:10px;align-items:flex-start"><button type="button" class="v2-check ${q.done ? 'is-done' : ''}" data-action="qtoggle:${e(q.id)}" aria-label="Отметить выученным">${q.done ? I('check') : ''}</button><div class="body" style="flex:1;min-width:0"><small class="muted"><i class="sub-dot-sm" style="background:${subColor(q.sub)}"></i>${e(S[q.sub] || q.sub)} · №${idx + 1}</small><strong style="display:block;margin-top:4px;font-size:14px">${e(q.text)}</strong>${q.answer ? `<p class="sub" style="margin:6px 0 0;white-space:pre-wrap">${e(q.answer)}</p>` : ''}</div><div class="row-actions" style="flex:none"><button class="btn" data-action="qedit:${e(q.id)}" aria-label="Редактировать">${I('settings', 15)}</button><button class="btn danger" data-action="qdelete:${e(q.id)}" aria-label="Удалить">${I('trash', 15)}</button></div></div></div>`).join('') || '<div class="empty">Вопросов пока нет. Нажми «+ Добавить вопрос».</div>'}</div>`;
  }
  function notesPage() {
    return `${section('Заметки по предметам', `${notes.length} записей`)}<form id="note-editor" class="panel form-grid"><label>Предмет<select name="sub" class="input">${Object.entries(
      S,
    )
      .map(([k, n]) => `<option value="${e(k)}">${e(n)}</option>`)
      .join(
        '',
      )}</select></label><label>Заголовок<input name="title" class="input" required maxlength="100" placeholder="Например, формулы к РК"></label><label class="wide">Текст заметки<textarea name="body" class="input" required maxlength="15000" rows="4" placeholder="Конспект, формулы, напоминания…"></textarea></label><button class="btn primary" type="submit">Сохранить заметку</button></form><div class="list" style="margin-top:16px">${
      notes
        .slice()
        .reverse()
        .map(
          (n) =>
            `<div class="panel note-card"><div class="between"><strong>${e(n.title)}</strong><button class="btn" data-action="notedelete:${e(n.id)}" aria-label="Удалить заметку">${I('trash', 16)}</button></div><small>${e(S[n.sub] || n.sub)} · ${e(n.date || '')}</small><p class="note-body">${e(n.body)}</p></div>`,
        )
        .join('') || '<div class="empty">Заметок пока нет</div>'
    }</div>`;
  }
  function focusPage() {
    const left = focusRunning
      ? Math.max(0, Math.ceil((focusUntil - Date.now()) / 1000))
      : focusLeft || focus.duration * 60;
    return `${section('Фокус-режим', 'Учебные сессии')}<div class="panel focus-panel"><div class="sub">Таймер работает, пока открыто приложение. При закрытии вкладки сессия не записывается.</div><div class="focus-clock" id="focus-clock">${String(Math.floor(left / 60)).padStart(2, '0')}:${String(left % 60).padStart(2, '0')}</div><div class="row-actions">${btn(focusRunning ? 'Пауза' : 'Начать', focusRunning ? 'focuspause' : 'focusstart', 'primary')}${btn('Сбросить', 'focusreset')}</div><label class="focus-duration">Длительность <select id="focus-duration" class="input" ${focusRunning ? 'disabled' : ''}>${[15, 25, 40, 50].map((v) => `<option value="${v}" ${focus.duration === v ? 'selected' : ''}>${v} минут</option>`).join('')}</select></label></div>${section('Завершённые сессии', `${focus.sessions.length} всего`)}<div class="list">${
      focus.sessions
        .slice(-8)
        .reverse()
        .map(
          (x) =>
            `<div class="list-row"><span class="symbol">${I('clock')}</span><div class="body"><strong>${e(x.minutes)} минут</strong><small>${e(x.date)}</small></div></div>`,
        )
        .join('') || '<div class="empty">Пока нет завершённых сессий</div>'
    }</div>`;
  }
  function nachertPage() {
    return `<div class="page nachert-page"><div class="nachert-hero"><span class="kicker">УЧЁБА / ИНСТРУМЕНТЫ</span><h2>Начерталка</h2><p>Помощник по начертательной геометрии от nachert1830.ru. Сайт принадлежит его авторам и требует подключения к интернету.</p><a class="nachert-open" href="https://nachert1830.ru/" target="_blank" rel="noopener noreferrer">Открыть оригинальный сайт ↗</a></div><div class="nachert-note">Встроенный просмотр работает, только если сайт разрешает открывать себя в других приложениях. Если внутри пусто или появляется ошибка, используй кнопку выше.</div><div class="nachert-frame-wrap"><iframe title="Начертательная геометрия — nachert1830.ru" src="https://nachert1830.ru/" loading="lazy" referrerpolicy="strict-origin-when-cross-origin" allow="fullscreen" ></iframe></div><p class="nachert-footer">Встроенный сайт не получает доступ к заданиям, оценкам и заметкам «Моей Бауманки».</p></div>`;
  }
  function focusTick() {
    if (!focusRunning) return;
    const left = Math.max(0, Math.ceil((focusUntil - Date.now()) / 1000)),
      el = document.getElementById('focus-clock');
    if (el)
      el.textContent =
        String(Math.floor(left / 60)).padStart(2, '0') + ':' + String(left % 60).padStart(2, '0');
    if (!left) {
      focusRunning = false;
      delete document.documentElement.dataset.focusing;
      focusLeft = 0;
      focus.sessions.push({ minutes: focus.duration, date: new Date().toLocaleString('ru-RU') });
      put('baumanka_focus_v19', focus);
      if (ui.page === 'study' && ui.study === 'focus') renderPreservingPosition();
      toast('Фокус-сессия завершена');
    }
  }
  function scoresPage() {
    return `${section('Успеваемость', 'По дисциплинам')}<div class="metrics" style="margin-bottom:15px"><div class="metric"><small>Всего баллов</small><strong>${data.scores.reduce((n, s) => n + (Number(s.value) || 0), 0)}</strong></div><div class="metric"><small>Дисциплин</small><strong>${Object.keys(S).length}</strong></div></div><div class="pro-filters"><input type="search" id="score-search" aria-label="Поиск предметов" placeholder="Найти предмет" class="input" value="${e(scoreView.query)}"><select id="score-sort" class="input" aria-label="Сортировка"><option value="default">По порядку</option><option value="points" ${scoreView.sort === 'points' ? 'selected' : ''}>По баллам</option><option value="name" ${scoreView.sort === 'name' ? 'selected' : ''}>По названию</option></select></div><p id="score-empty" hidden>Предмет не найден</p><div id="score-list" class="list">${Object.entries(
      S,
    )
      .map(([k, name]) => {
        let sc = data.scores.filter((s) => s.sub === k),
          open = ui.expanded === k;
        return `<div class="panel subject" data-sub="${k}" style="--course:${subColor(k)}"><button aria-expanded="${open}" data-action="expand:${k}"><span class="symbol">${e(name[0])}</span><span class="name">${e(name)}</span><span class="pill">${sc.length ? total(k) + ' б.' : 'Нет баллов'}</span>${I('chevron', 17)}</button>${open ? `<div class="subject-detail">${sc.map((s, i) => `<div class="field"><label>${e(s.name)}</label><div class="row-actions"><input class="input" type="number" min="0" step="any" value="${Number(s.value) || 0}" data-score="${e(s.id)}" aria-label="Баллы"><button class="btn danger" data-action="scoredelete:${e(s.id)}" aria-label="Удалить">${I('trash', 16)}</button></div></div>`).join('') || '<div class="sub">Пока нет результатов</div>'}<div class="row-actions" style="margin-top:12px">${btn('+ Модуль 1', 'scoreadd:' + k + ':1')}${btn('+ Модуль 2', 'scoreadd:' + k + ':2')}${btn('К предмету', 'subjectpage:' + k)}</div></div>` : ''}</div>`;
      })
      .join(
        '',
      )}</div>${section('Физкультура')}<div class="panel"><div class="form-grid"><label>Посещения<input class="input" type="number" min="0" data-pe="visits" value="${Number(data.pe.visits) || 0}"></label><label>Баллы<input class="input" type="number" min="0" data-pe="points" value="${Number(data.pe.points) || 0}"></label></div></div>`;
  }
  const examView = { query: '', mode: 'all' };
  const scoreView = { query: '', sort: 'default' };
  let taskLimit = 50;
  const byDate = (a, b) =>
    ((a.date || '9999') + (a.time || '23:59')).localeCompare((b.date || '9999') + (b.time || '23:59'));
  function examUpcoming(x, now = today()) {
    return (
      x.status !== 'Сдан' &&
      x.date &&
      (x.date > dateISO(now) ||
        (x.date === dateISO(now) && (!x.time || minutes(x.time) >= now.getHours() * 60 + now.getMinutes())))
    );
  }
  function examDistance(x) {
    if (x.status === 'Сдан') return 'Сдан';
    if (!x.date) return 'Нет даты';
    const now = today(),
      d = daysBetween(x.date, dateISO(now));
    if (d < 0) return 'Прошёл';
    if (d > 0) return d === 1 ? 'Завтра' : d + ' дн.';
    if (!x.time) return 'Сегодня';
    const m = minutes(x.time) - now.getHours() * 60 - now.getMinutes();
    return m < 0
      ? 'Сегодня'
      : m === 0
        ? 'Сейчас'
        : m >= 60
          ? 'Через ' + Math.floor(m / 60) + ' ч ' + (m % 60) + ' мин'
          : 'Через ' + m + ' мин';
  }
  function deadline(t) {
    const delta = t.date ? daysBetween(t.date, dateISO(today())) : null,
      late = !done(t) && delta !== null && delta < 0;
    return (
      '<time class="' +
      (late ? 'deadline-late' : '') +
      '">' +
      (delta === null
        ? 'Без срока'
        : delta === 0
          ? 'Сегодня'
          : delta === 1
            ? 'Завтра'
            : (late ? 'Просрочено · ' : '') + dmy(t.date)) +
      '</time>'
    );
  }
  function examRows() {
    const list = data.exams
      .filter(
        (x) =>
          (examView.mode === 'all' ||
            (examView.mode === 'next'
              ? examUpcoming(x)
              : examView.mode === 'unknown'
                ? !x.date
                : !examUpcoming(x) && x.date)) &&
          [x.subject, x.room, x.type, x.status, x.date]
            .join(' ')
            .toLowerCase()
            .includes(examView.query.trim().toLowerCase()),
      )
      .sort(byDate);
    return (
      list
        .map(
          (x) =>
            `<button class="exam-row" data-action="examedit:${e(x.id)}"><span class="exam-stamp">${x.date ? e(dmy(x.date)) : '—'}<strong>${e(x.time || '—')}</strong></span><span><strong>${e(x.subject)}</strong><small>${e(x.type)} · ${e(x.room || 'Аудитория уточняется')}</small><small>${e(x.status)}${x.date ? ' · ' + e(x.date.slice(0, 4)) : ''}</small></span><b data-exam-distance="${e(x.id)}">${examDistance(x)}</b></button>`,
        )
        .join('') ||
      '<div class="v2-empty">' +
        (data.exams.length ? 'Нет совпадений' : 'Добавь первое мероприятие') +
        '</div>'
    );
  }
  function examsPage() {
    return `${section('Сессия', data.exams.length + ' мероприятий')}<div class="between"><span class="sub">Время московское</span>${btn('+ Экзамен', 'sheet:exam', 'primary')}</div>
 <div class="pro-filters"><input type="search" class="input" id="exam-search" placeholder="Предмет или аудитория" aria-label="Поиск по сессии" value="${e(examView.query)}"><select id="exam-mode" aria-label="Период" class="input">${[
   ['all', 'Все'],
   ['next', 'Предстоящие'],
   ['unknown', 'Без даты'],
   ['past', 'Прошедшие'],
 ]
   .map(([k, v]) => `<option value="${k}" ${k === examView.mode ? 'selected' : ''}>${v}</option>`)
   .join('')}</select></div><div id="exam-rows">${examRows()}</div>`;
  }
  function filterScores() {
    const cards = [...document.querySelectorAll('#score-list .subject')];
    const list = document.getElementById('score-list');
    if (!list) return;
    for (const el of cards)
      el.hidden = !el
        .querySelector('.name')
        .textContent.toLowerCase()
        .includes(scoreView.query.trim().toLowerCase());
    const sort = scoreView.sort;
    cards.sort((a, b) =>
      sort === 'points'
        ? total(b.dataset.sub) - total(a.dataset.sub)
        : sort === 'name'
          ? S[a.dataset.sub].localeCompare(S[b.dataset.sub], 'ru')
          : Object.keys(S).indexOf(a.dataset.sub) - Object.keys(S).indexOf(b.dataset.sub),
    );
    list.append(...cards);
    document.getElementById('score-empty').hidden = cards.some((c) => !c.hidden);
  }
  document.addEventListener('input', (ev) => {
    const t = ev.target;
    if (t.id === 'exam-search' || t.id === 'exam-mode') {
      examView[t.id === 'exam-search' ? 'query' : 'mode'] = t.value;
      document.getElementById('exam-rows').innerHTML = examRows();
    }
    if (t.id === 'score-search' || t.id === 'score-sort') {
      scoreView[t.id === 'score-search' ? 'query' : 'sort'] = t.value;
      filterScores();
    }
  });

  function prepPage() {
    return `${section('Подготовка к экзаменам')}<div class="list">${data.exams
      .map((x) => {
        let arr = data.prep[x.id] || [];
        return `<div class="panel"><div class="between"><h2>${e(x.subject)}</h2><span class="pill">${arr.filter((v) => v.done).length}/${arr.length}</span></div>${arr.map((v, i) => `<div class="field"><label><input type="checkbox" data-prep="${e(x.id)}:${i}" ${v.done ? 'checked' : ''}> ${e(v.title)}</label><button class="btn danger" aria-label="Удалить тему" data-action="prepdelete:${e(x.id)}:${i}">${I('trash', 15)}</button></div>`).join('')}<div class="row-actions" style="margin-top:10px"><input class="input" id="prep-${e(x.id)}" placeholder="Тема для повторения" style="flex:1">${btn('+', 'prepadd:' + e(x.id), 'primary')}</div></div>`;
      })
      .join('')}</div>`;
  }
  function subjectsPage() {
    return `${section('Дисциплины', Object.keys(S).length + ' предметов')}<div class="library-grid">${Object.entries(
      S,
    )
      .map(
        ([k, n]) => `
      <button class="course-card" style="--course:${subColor(k)}" data-action="subjectpage:${e(k)}">
       <i>${I('book', 20)}</i>${I('upRight', 19)}<strong>${e(n)}</strong><small>${data.tasks.filter((t) => t.sub === k).length} заданий · ${total(k)} баллов</small>
      </button>`,
      )
      .join('')}</div>`;
  }
  // Учебники хранятся отдельно от localStorage: в IndexedDB браузера.
  const bookDBName = 'baumanka_subject_books_v206',
    bookStore = 'books';
  let subjectBooks = [];
  function openBookDB() {
    return new Promise((resolve, reject) => {
      if (!('indexedDB' in window)) return reject(Error('Браузер не поддерживает хранение файлов'));
      const req = indexedDB.open(bookDBName, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(bookStore)) {
          const store = db.createObjectStore(bookStore, { keyPath: 'id' });
          store.createIndex('subject', 'subject', { unique: false });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }
  async function bookTransaction(mode, operation) {
    const db = await openBookDB();
    try {
      return await new Promise((resolve, reject) => {
        const tx = db.transaction(bookStore, mode),
          store = tx.objectStore(bookStore);
        let request;
        try {
          request = operation(store);
        } catch (err) {
          reject(err);
          return;
        }
        tx.oncomplete = () => resolve(request.result);
        tx.onabort = () => reject(tx.error);
        request.onerror = () => reject(request.error);
        tx.onerror = () => reject(tx.error);
      });
    } finally {
      db.close();
    }
  }
  async function refreshSubjectBooks() {
    if (ui.page !== 'subjectDetail' || !ui.subject) return;
    const key = ui.subject;
    try {
      const result = (await bookTransaction('readonly', (store) => store.index('subject').getAll(key))).sort(
        (a, b) => b.created - a.created,
      );
      if (ui.page === 'subjectDetail' && ui.subject === key) {
        subjectBooks = result;
        if (
          ['overview', 'files'].includes(subjectTab) &&
          !ui.sheet &&
          !document.querySelector('form[data-dirty]')
        )
          renderPreservingPosition();
      }
    } catch (err) {
      console.warn(err);
      toast('Не удалось загрузить учебники');
    }
  }
  async function addSubjectBooks(files) {
    if (!ui.subject || !files?.length) return;
    const subject = ui.subject;
    const allowed = [
      'application/pdf',
      'text/plain',
      'application/epub+zip',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      'application/msword',
    ];
    let ok = 0;
    for (const file of files) {
      const ext = file.name.split('.').pop().toLowerCase();
      if (
        (file.type && !allowed.includes(file.type) && file.type !== 'application/octet-stream') ||
        !['pdf', 'epub', 'doc', 'docx', 'txt'].includes(ext) ||
        file.size > 80 * 1024 * 1024
      ) {
        toast('Форматы: PDF, EPUB, DOC, DOCX, TXT; до 80 МБ на файл');
        continue;
      }
      try {
        await bookTransaction('readwrite', (store) =>
          store.put({
            id: crypto.randomUUID?.() || String(Date.now()) + Math.random(),
            subject,
            name: file.name,
            type: file.type || 'application/octet-stream',
            size: file.size,
            created: Date.now(),
            blob: file,
          }),
        );
        ok++;
      } catch (err) {
        console.warn(err);
        toast('Файл не сохранён. Проверь место и режим приватного просмотра.');
        break;
      }
    }
    if (ok) {
      toast('Добавлено файлов: ' + ok);
      await refreshSubjectBooks();
    }
  }
  async function openSubjectBook(id) {
    try {
      const book = await bookTransaction('readonly', (store) => store.get(id));
      if (!book) return toast('Файл не найден');
      const url = URL.createObjectURL(book.blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = book.name;
      document.body.append(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 60000);
    } catch (err) {
      console.warn(err);
      toast('Не удалось открыть файл');
    }
  }
  async function deleteSubjectBook(id) {
    if (!confirm('Удалить этот учебник с устройства?')) return;
    try {
      await bookTransaction('readwrite', (store) => store.delete(id));
      await refreshSubjectBooks();
      toast('Учебник удалён');
    } catch {
      toast('Не удалось удалить файл');
    }
  }
  let subjectTab = 'overview',
    subjectMetric = 0;
  function subjectDetailPage() {
    const k = ui.subject,
      name = S[k] || k;
    if (!k || !S[k]) return '<div class="page">Предмет не найден</div>';
    const scores = data.scores.filter((x) => x.sub === k),
      tasks = data.tasks.filter((x) => x.sub === k),
      active = tasks.filter((x) => !done(x)),
      finished = tasks.filter(done),
      normalize = (x) =>
        String(x || '')
          .toLocaleLowerCase('ru-RU')
          .replace(/ё/g, 'е')
          .replace(/[^a-zа-я0-9]/g, '');
    const matches = data.exams.filter((x) => {
      const a = normalize(x.subject),
        b = normalize(name);
      return (
        a === normalize(k) ||
        {
          math: ['матан', 'матанализ'],
          ang: ['ангем'],
          aip: ['аип'],
          draw: ['начерт', 'начерталка'],
          theory: ['теоринфа'],
          eng: ['английский', 'англ'],
          pe: ['физра', 'физкультура'],
          hist: ['история'],
        }[k]?.includes(a) ||
        a === b ||
        a.includes(b) ||
        (b.includes(a) && a.length > 5) ||
        (k === 'aip' && /алгоритмизац|программирован/.test(a)) ||
        (k === 'ang' && /аналитическ.*геометр/.test(a))
      );
    });
    matches.sort(byDate);
    const books = subjectBooks.filter((x) => x.subject === k);
    const upcoming = [];
    const now = today();
    for (let i = 0; i < 15; i++) {
      const date = add(now, i);
      for (const l of lessons(date, parity(date)))
        if (l.sub === k && (i > 0 || minutes(l.end) > now.getHours() * 60 + now.getMinutes()))
          upcoming.push({ date, l });
    }
    const next = upcoming[0];
    const teachers = [
      ...new Set(
        Array.from({ length: 14 }, (_, i) => lessons(add(now, i), parity(add(now, i))))
          .flat()
          .filter((l) => l.sub === k && l.teacher)
          .map((l) => l.teacher),
      ),
    ];
    const exam = [...matches]
      .filter((x) => examUpcoming(x, now) && /экзамен/i.test(x.type || ''))
      .sort((a, b) => a.date.localeCompare(b.date))[0];
    const qs = examQuestions.filter((q) => q.sub === k);
    const tabs = [
      ['overview', 'Обзор'],
      ['grades', 'Баллы'],
      ['tasks', 'Задания'],
      ['controls', 'Экзамены и контрольные'],
      ['files', 'Материалы'],
      ['notes', 'Заметки'],
      ['teachers', 'Преподаватели'],
      ['classes', 'Расписание'],
    ];
    const empty = (t) => `<p class="ws-empty">${t}</p>`;
    const heading = (title, action = '') => `<div class="ws-section-head"><h3>${title}</h3>${action}</div>`;
    const scoreRows =
      scores
        .map(
          (x) =>
            `<div class="ws-row"><span>${e(x.name)}</span><strong>${Number(x.value) || 0} б.</strong></div>`,
        )
        .join('') || empty('Баллов пока нет');
    const events =
      matches
        .map(
          (x) =>
            `<button class="ws-row ws-click" data-action="examedit:${e(x.id)}"><span><strong>${e(x.type || 'Экзамен')}</strong><small>${e(x.date ? dmy(x.date) : 'Дата уточняется')} · ${e(x.time || 'Время уточняется')} · ${e(x.room || 'Аудитория уточняется')}</small></span>›</button>`,
        )
        .join('') || empty('Мероприятий пока нет');
    const taskRows = (items) => items.map(taskRow).join('') || empty('Заданий нет');
    const fileRows =
      books
        .map(
          (b) =>
            `<div class="ws-row"><span><strong>${e(b.name)}</strong><small>${(b.size / 1048576).toFixed(1)} МБ</small></span><div class="ws-actions">${btn('Открыть', 'bookopen:' + e(b.id))}${btn('Удалить', 'bookdelete:' + e(b.id))}</div></div>`,
        )
        .join('') || empty('Материалов пока нет');
    const folders = read('bm41_folders', {}),
      folderNames = Object.keys(folders[k] || {});
    const folderContent = folderNames
      .map(
        (f) =>
          `<details class="ws-folder"><summary>${e(f)}</summary>${
            books
              .filter((b) => folders[k][f].includes(b.id))
              .map(
                (b) =>
                  `<div class="ws-row"><span>${e(b.name)}</span>${btn('Открыть', 'bookopen:' + e(b.id))}</div>`,
              )
              .join('') || empty('Папка пуста')
          }</details>`,
      )
      .join('');
    const nextRow = next
      ? `<button class="hub-next" data-action="hubnext:${dateISO(next.date)}"><span class="hub-date"><small>${e(next.date.toLocaleDateString('ru-RU', { month: 'short' }))}</small><strong>${next.date.getDate()}</strong></span><span><small>Ближайшая пара</small><strong>${e(next.l.kind || 'Занятие')} · ${e(next.l.start)}</strong><small>${e(weekday(next.date))} · ${e(next.l.room || 'Аудитория уточняется')}</small></span><span class="hub-chevron">›</span></button>`
      : empty('Нет пар в ближайшие 15 дней');
    const counts = [total(k), active.length, finished.length],
      labels = ['Баллы', 'Активные', 'Готово'],
      captions = ['Набрано баллов', 'Активных заданий', 'Выполненных заданий'];
    const hubIcons = ['study', 'tasks', 'schedule', 'book', 'edit', 'user', 'schedule'],
      hubIds = ['grades', 'tasks', 'controls', 'files', 'notes', 'teachers', 'classes'],
      hubLabels = [
        'Успеваемость',
        'Задания',
        'Экзамены и контрольные',
        'Материалы',
        'Заметки',
        'Преподаватели',
        'Расписание',
      ],
      hubCounts = [
        total(k) + ' б.',
        active.length + ' активных',
        matches.length + ' мероприятий',
        books.length + ' файлов',
        notes.filter((n) => n.sub === k).length + ' записей',
        teachers.length ? teachers.length + ' преподавателей' : 'Не указаны',
        upcoming.length + ' пар за 15 дней',
      ];
    const hubMenu = hubIds
      .map(
        (id, i) =>
          `<button class="hub-row" data-action="wstab:${id}"><span class="hub-icon">${I(hubIcons[i], 20) || '·'}</span><span><strong>${hubLabels[i]}</strong><small>${hubCounts[i]}</small></span><span class="hub-chevron">›</span></button>`,
      )
      .join('');
    const views = {
      classes:
        heading('Ближайшие 15 дней') +
        (upcoming
          .map(
            ({ date, l }) =>
              `<button class="ws-row ws-click" data-action="hubnext:${dateISO(date)}"><span><strong>${e(weekday(date))} · ${e(l.start)}–${e(l.end)}</strong><small>${e([l.kind, l.room, l.teacher].filter(Boolean).join(' · '))}</small></span>›</button>`,
          )
          .join('') || empty('Пар пока нет')),
      teachers:
        teachers.map((t) => `<div class="ws-row">${e(t)}</div>`).join('') ||
        empty('Преподаватели не указаны в расписании'),
      overview: `<div class="hub-summary"><small>${captions[subjectMetric]}</small><strong class="hub-number">${counts[subjectMetric]}</strong><div class="hub-segment" style="--hub-index:${subjectMetric}">${labels.map((v, i) => `<button data-action="hubmetric:${i}" aria-pressed="${subjectMetric === i}">${v}</button>`).join('')}</div></div>${nextRow}<div class="smart-tools">${btn('Статус дисциплины', 'smart:status:' + k)}${btn('Калькулятор баллов', 'smart:calculator:' + k)}</div><div class="hub-menu">${hubMenu}</div>`,
      grades: `${heading('Начисленные баллы', btn('Редактировать', 'gradesfor:' + k))}${scoreRows}<p class="ws-empty">История доступна по сохранённым записям. Максимальные баллы не указаны в исходных данных.</p>`,
      tasks: `${heading('Активные', btn('+ Задание', 'wstask'))}${taskRows(active)}${heading('Выполненные')}${taskRows(finished)}`,
      controls: `${heading('Контрольные', btn('Добавить', 'wsexam'))}${events}${heading('Экзаменационные вопросы', btn('+ Вопрос', 'wsquestion'))}${qs.map((q) => `<div class="ws-row"><button class="v2-check ${q.done ? 'is-done' : ''}" data-action="qtoggle:${e(q.id)}" aria-label="Отметить выученным">${q.done ? I('check') : ''}</button><span><strong>${e(q.text)}</strong><small>${e(q.answer || '')}</small></span>${btn('Изменить', 'qedit:' + e(q.id))}</div>`).join('') || empty('Вопросов пока нет')}`,
      files: `${heading('Материалы', btn('+ Загрузить', 'bookpick'))}<input type="file" id="subject-book-input" accept=".pdf,.epub,.doc,.docx,.txt" multiple hidden>${fileRows}${heading('Папки', btn('+ Папка', 'wsfolder'))}${folderContent}${folderNames.length && books.length ? `<form id="ws-folder-form" class="ws-folder-form"><label>Файл<select name="file">${books.map((b) => `<option value="${e(b.id)}">${e(b.name)}</option>`).join('')}</select></label><label>Папка<select name="folder">${folderNames.map((f) => `<option>${e(f)}</option>`).join('')}</select></label><button class="btn" type="submit">Добавить в папку</button></form>` : ''}<p class="ws-empty">PDF, EPUB, DOC, DOCX, TXT · до 80 МБ. Файлы хранятся на устройстве и не входят в резервную копию.</p>`,
      notes: `${heading('Заметки')}<form id="note-editor" class="form-grid"><input type="hidden" name="sub" value="${e(k)}"><label>Заголовок<input name="title" required maxlength="100"></label><label>Текст<textarea name="body" required maxlength="15000" rows="4"></textarea></label><button class="btn primary" type="submit">Сохранить заметку</button></form>${
        notes
          .filter((n) => n.sub === k)
          .slice()
          .reverse()
          .map(
            (n) =>
              `<div class="ws-note"><div class="ws-row"><strong>${e(n.title)}</strong>${btn('Удалить', 'notedelete:' + e(n.id))}</div><small>${e(n.date || '')}</small><p class="note-body">${e(n.body)}</p></div>`,
          )
          .join('') || empty('Заметок пока нет')
      }`,
    };
    return `<div class="page subject-detail-page ws-subject hub-subject ${subjectTab === 'overview' ? 'hub-overview' : 'hub-detail'}"><header class="ws-subject-header"><div><small>Дисциплина · 1 семестр · ${e(read('bm52_status', {})[k] || 'Изучается')}</small><h2>${e(name)}</h2>${exam ? `<small>Экзамен · через ${Math.round((new Date(exam.date + 'T12:00:00') - new Date(dateISO(now) + 'T12:00:00')) / 86400000)} дн.</small>` : ''}</div><details class="ws-color"><summary aria-label="Настройки цвета">${I('settings', 18)}</summary><label>Цвет <input type="color" data-subcolor="${e(k)}" value="${e(subColor(k))}"></label></details></header><div class="ws-subject-layout"><nav class="ws-subject-tabs hub-desktop-tabs" aria-label="Разделы предмета">${tabs.map(([id, label]) => `<button class="${subjectTab === id ? 'ws-active' : ''}" aria-pressed="${subjectTab === id}" data-action="wstab:${id}">${label}</button>`).join('')}</nav><section class="ws-content ws-subject-content">${subjectTab !== 'overview' ? `<div class="hub-detail-heading"><h3>${tabs.find((t) => t[0] === subjectTab)?.[1] || ''}</h3></div>` : ''}${views[subjectTab] || views.overview}</section></div></div>`;
  }
  function calendarPage() {
    let d = ui.calendar,
      y = d.getFullYear(),
      m = d.getMonth(),
      first = (new Date(y, m, 1).getDay() + 6) % 7,
      last = new Date(y, m + 1, 0).getDate();
    let selected = dateISO(ui.selected),
      ts = data.tasks.filter((t) => t.date === selected),
      ex = data.exams.filter((x) => x.date === selected),
      ls = calFilter === 'deadlines' ? [] : lessons(ui.selected);
    return `<div class="page v2-screen planner"><div class="v2-page-heading"><div><h2>Календарь</h2><p>Дедлайны, пары и контрольные</p></div>${btn('РК / КР', 'page:controls')}</div>
 <div class="v2-segments"><button class="${calFilter === 'all' ? 'selected' : ''}" data-action="calfilter:all">Все события</button><button class="${calFilter === 'deadlines' ? 'selected' : ''}" data-action="calfilter:deadlines">Только дедлайны</button></div>
 <div class="panel"><div class="between" style="margin-bottom:14px">${btn('←', 'month:-1')}<strong>${d.toLocaleDateString('ru-RU', { month: 'long', year: 'numeric' })}</strong>${btn('→', 'month:1')}</div><div class="calendar">${['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'].map((x) => `<div class="weeklabel">${x}</div>`).join('')}${Array.from({ length: first }, () => '<button class="day" disabled></button>').join('')}${Array.from(
   { length: last },
   (_, i) => {
     let v = new Date(y, m, i + 1),
       s = dateISO(v),
       hasT = data.tasks.some((t) => t.date === s && !done(t)),
       hasE = data.exams.some((x) => x.date === s),
       has = calFilter === 'deadlines' ? hasT : hasT || hasE;
     return `<button class="day ${s === selected ? 'active' : ''} ${has ? 'has' : ''} ${hasE && calFilter !== 'deadlines' ? 'has-ctrl' : ''}" data-action="select:${s}">${i + 1}</button>`;
   },
 ).join('')}</div></div>
 ${section(weekday(ui.selected))}<div class="list">${ls.map((l) => `<div class="list-row"><span class="symbol">${I('clock')}</span><div class="body"><strong><i class="sub-dot-sm" style="background:${subColor(l.sub)}"></i>${e(S[l.sub] || l.sub)}</strong><small>${e(l.start)}–${e(l.end)} · ${e(l.room)}</small></div></div>`).join('')}${ts.map((t) => `<div class="list-row"><span class="symbol">${I('check')}</span><div class="body"><strong>${e(t.title)}</strong><small><i class="sub-dot-sm" style="background:${subColor(t.sub)}"></i>${e(S[t.sub] || t.sub)} · ${e(t.status)}</small></div><button class="btn" data-action="taskedit:${e(t.id)}">${I('settings', 15)}</button></div>`).join('')}${calFilter === 'deadlines' ? '' : ex.map((x) => `<div class="list-row"><span class="symbol">${I('book')}</span><div class="body"><strong>${e(x.subject)}</strong><small>${e(x.type || 'Экзамен')} · ${e(x.time || 'Время уточняется')}</small></div></div>`).join('')}${!ls.length && !ts.length && (calFilter === 'deadlines' || !ex.length) ? '<div class="empty">На этот день событий нет</div>' : ''}</div></div>`;
  }
  function profilePage() {
    return `<div class="page bm342-profile"><header class="identity"><div class="portrait">${avatar()}</div><h2>${e(data.name || 'Александр')}</h2><p>МГТУ им. Н. Э. Баумана</p><p>ИУ5-14/4 · 1 курс</p><details class="tg-profile-edit"><summary aria-label="Редактировать профиль">${I('pencil')} Редактировать</summary><div class="row-actions">${btn('Изменить имя', 'sheet:name')}${btn('Выбрать фото', 'avatar')}${data.avatar ? btn('Удалить фото', 'avatarclear') : ''}</div></details><input type="file" id="avatar-file" accept="image/*" hidden></header>
    <div class="profile-actions">
      <button class="entry-ticket" data-action="passopen"><span>${I('qr', 28)}</span><strong>Пропуск</strong><small>Открыть QR-код</small>${I('upRight', 20)}</button>
      ${directory('page:settings', 'Настройки', 'Темы, виджеты и данные', 'settings')}
      ${directory('page:fun', 'Развлечения', 'Bauman After Hours', 'game')}
      ${directory('page:calendar', 'Календарь', 'Дедлайны и события', 'calendar')}
    </div></div>`;
  }
  function settingsPage() {
    return `<div class="page bm342-settings"><h2>Настройки</h2>${compactSettings()}<section class="panel"><h3>Облачная синхронизация</h3><p class="sub" id="bm-cloud-status">${e(cloud.state().status)}</p><button class="btn" data-action="cloudsettings">Настроить облако</button></section><section class="panel ny-settings"><div class="bm-season-box"><div><strong>Новогоднее оформление</strong><small>Гирлянда, снежные шапки и праздничные детали. Снегопад настраивается отдельно.</small></div><button class="bm-switch ${holidayEnabled() ? 'is-on' : ''}" role="switch" aria-checked="${holidayEnabled()}" aria-label="Новогоднее оформление" data-action="togglenewyear"><i></i></button></div></section>${section('Внешний вид · Темы и сезоны')}<div class="panel appearance-panel"><div class="bm-season-box"><div><strong>Фон темы</strong><small>Мягкий свет в цвет выбранной палитры</small></div><button class="bm-switch ${read('bm_theme_background', true) ? 'is-on' : ''}" role="switch" aria-checked="${read('bm_theme_background', true)}" aria-label="Фон темы" data-action="themebackground"><i></i></button></div><div class="bm-season-box"><div><strong>Авто-тема по времени года</strong><small>${isAutoSeason() ? `Включена · сейчас активна тема «${seasonLabels[getSeasonTheme()]}»` : `Выключена · сейчас сезон «${seasonLabels[getSeasonTheme()]}»`}</small></div><button type="button" class="bm-switch ${isAutoSeason() ? 'is-on' : ''}" data-action="autoseason" role="switch" aria-checked="${isAutoSeason()}" aria-label="Автоматическая тема по времени года"><i></i></button></div><div class="sub" style="margin:14px 0 12px">Сезонные и основные темы · выбор вручную отключает авто-сезон</div><div class="theme-grid">${[
      ['mono-dark', '', 'MONO Dark', 'Глубокий графит'],
      ['mono-light', '', 'MONO Light', 'Светлый минимализм'],
      ['aura-violet', '', 'AURA Violet', 'Сирень и роза'],
      ['aura-solar', '', 'AURA Solar', 'Закат и янтарь'],
      ['aura-ocean', '', 'AURA Ocean', 'Сапфир и лёд'],
      ['aura-lime', '', 'AURA Lime', 'Лайм и мята'],
      ['dark', '☾', 'BMSTU Dark', 'Тёмная синяя'],
      ['light', '☀', 'BMSTU Light', 'Светлая синяя'],
      ['winter', '❄', 'Зима', 'Ледяной синий'],
      ['spring', '❀', 'Весна', 'Свежая мята'],
      ['summer', '☀', 'Лето', 'Тёплое солнце'],
      ['autumn', '🍂', 'Осень', 'Уютный янтарь'],
      ['alt', '✦', 'Violet', 'Фиолетовая'],
      ['ocean', '≈', 'Ocean', 'Океан'],
      ['rose', '✿', 'Rose', 'Розовая'],
      ['forest', '♣', 'Forest', 'Лесная'],
      ['sand', '◌', 'Sand', 'Песочная'],
      ['ember', '◆', 'Ember', 'Огненная'],
      ['mono', '◧', 'Mono', 'Монохром'],
      ['system', '◐', 'Системная', 'Как на устройстве'],
      ['gta6', '✺', 'GTA 6', 'Неоновый закат'],
      ['custom', '◈', 'YOUR//STYLE', 'Своя'],
    ]
      .map(([id, icon, name, description]) => {
        const active = effectiveTheme() === id;
        return `<button type="button" class="theme-choice ${active ? 'selected' : ''}" data-action="theme:${id}" aria-pressed="${active}"><span class="theme-swatch swatch-${id}">${icon}</span><strong>${name}</strong><small>${description}</small></button>`;
      })
      .join(
        '',
      )}</div><div class="custom-controls"><div class="sub">Своя тема: цвет, фон и мягкость стекла. Фон входит в копию и синхронизируется при подключении облака.</div><label>Цвет акцентов <input id="custom-accent" type="color" value="${e(readCustomTheme().accent)}"></label><label>Прозрачность карточек <input id="custom-opacity" type="range" min="65" max="100" value="${readCustomTheme().opacity}"></label><div class="row-actions">${btn('Выбрать фон', 'wallpaper')}${btn('Убрать фон', 'wallpaperclear')}</div><input id="wallpaper-file" type="file" accept="image/*" hidden></div></div>${section('Режимы и уведомления')}<div class="panel" style="display:grid;gap:12px"><div class="bm-season-box"><div><strong>Падающий снег</strong><small>${snowEnabled() ? 'Включён · во всех разделах' : 'Выключен'}</small></div><button type="button" class="bm-switch ${snowEnabled() ? 'is-on' : ''}" data-action="togglesnow" role="switch" aria-checked="${snowEnabled()}" aria-label="Падающий снег"><i></i></button></div><div class="bm-season-box"><div><strong>Уведомления о начале пары</strong><small>${isNotifyOn() ? 'Включены · напоминание за 10 минут до пары' : 'Выключены · браузерные уведомления и тосты'}</small></div><button type="button" class="bm-switch ${isNotifyOn() ? 'is-on' : ''}" data-action="togglenotify" role="switch" aria-checked="${isNotifyOn()}" aria-label="Уведомления о начале пары"><i></i></button></div><div class="bm-season-box"><div><strong>Экзаменационный режим</strong><small>${isExamMode() ? 'Включён · главная показывает сессию и базу вопросов' : 'Выключен · обычный учебный день'}</small></div><button type="button" class="bm-switch ${isExamMode() ? 'is-on' : ''}" data-action="exammode" role="switch" aria-checked="${isExamMode()}" aria-label="Экзаменационный режим"><i></i></button></div></div>${section('Настройки главного экрана')}<div class="panel bento-profile-settings"><div class="between"><div><strong>Расположение виджетов</strong><p class="sub" style="margin:7px 0 0">Меняй порядок карточек на главной. Настройки сохраняются на этом устройстве.</p></div></div><div class="row-actions" style="margin-top:14px">${btn(bentoEditMode ? 'Завершить настройку' : 'Настроить виджеты', 'bentoedit', 'primary')}${btn('Сбросить порядок', 'bentoreset')}</div>${bentoEditMode ? '<p class="sub" style="margin-top:10px">Режим перестановки включён. Перетащи карточки на главной, затем вернись сюда и нажми «Завершить настройку».</p>' : ''}</div>${section('Резервное копирование')}<div class="panel"><p class="sub">Переносит данные старого сайта, задания, баллы, экзамены, аватарку и изменения расписания. Фон и фотографии заданий входят в копию. Пропуск и учебники остаются на устройстве.</p><div class="row-actions">${btn(I('download') + ' Скачать копию', 'backup', 'primary')}${btn('Восстановить', 'restore')}</div><div class="row-actions">${btn('Копия до импорта', 'recovery:beforeImport')}${btn('Автокопия', 'recovery:auto')}</div><input type="file" id="backup-file"  accept="application/json,.json" hidden></div>${section('Приложение')}<div class="panel"><div class="sub">Версия приложения: ${APP_VERSION} · MONO · ИУ5-14/4. Расписание и дедлайны по Москве. Синхронизация через Supabase включается отдельно.</div></div></div>`;
  }
  function photoThumbs(photos) {
    return photos
      .map(
        (p, pi) =>
          `<div class="task-thumb-edit"><img src="${e(p)}" alt=""><button type="button" data-action="taskphotodel:${pi}" aria-label="Удалить фото">×</button></div>`,
      )
      .join('');
  }
  function updatePhotoThumbs() {
    const thumbs = document.querySelector('#editor .task-thumbs');
    if (thumbs) thumbs.innerHTML = photoThumbs(tempTaskPhotos || []);
  }
  async function attachTaskPhotos(input) {
    const form = input.form,
      save = form.querySelector('[type=submit]');
    const files = Array.from(input.files || []);
    input.value = '';
    if (tempTaskPhotos === null) {
      const id = String(ui.sheet).split('|')[1];
      tempTaskPhotos = [...(data.tasks.find((x) => String(x.id) === id)?.photos || [])];
    }
    const draft = tempTaskPhotos;
    save.disabled = true;
    input.disabled = true;
    form.dataset.attaching = 'true';
    try {
      for (const file of files) {
        if (draft.length >= 3) break;
        if (!file.type.startsWith('image/') || file.size > 20000000) {
          toast('Выбери фото до 20 МБ');
          continue;
        }
        const url = URL.createObjectURL(file);
        try {
          const image = new Image();
          image.src = url;
          await image.decode();
          if (!form.isConnected || draft !== tempTaskPhotos) return;
          const canvas = document.createElement('canvas'),
            scale = Math.min(1, 800 / Math.max(image.width, image.height));
          canvas.width = Math.max(1, Math.round(image.width * scale));
          canvas.height = Math.max(1, Math.round(image.height * scale));
          canvas.getContext('2d').drawImage(image, 0, 0, canvas.width, canvas.height);
          draft.push(canvas.toDataURL('image/jpeg', 0.72));
          updatePhotoThumbs();
        } finally {
          URL.revokeObjectURL(url);
        }
      }
    } catch {
      if (form.isConnected) toast('Не удалось прочитать фотографию');
    } finally {
      save.disabled = false;
      input.disabled = false;
      delete form.dataset.attaching;
    }
  }
  function sheet() {
    if (!ui.sheet) return '';
    let [kind, id] = ui.sheet.split('|'),
      obj =
        kind === 'task'
          ? data.tasks.find((x) => String(x.id) === id)
          : kind === 'exam'
            ? data.exams.find((x) => String(x.id) === id)
            : null;
    const input = (label, key, value = '', type = 'text') =>
      `<label>${label}<input class="input" name="${key}" type="${type}" value="${e(value)}"></label>`;
    let content = '';
    if (kind === 'task')
      content = `<h2>${obj ? 'Редактировать задание' : 'Новое задание'}</h2><form id="editor" class="form-grid">${input('Название', 'title', obj?.title || '')}<label>Предмет<select name="sub">${Object.entries(
        S,
      )
        .map(
          ([k, v]) =>
            `<option value="${k}" ${obj?.sub === k || (!obj && ui.page === 'subjectDetail' && ui.subject === k) ? 'selected' : ''}>${e(v)}</option>`,
        )
        .join(
          '',
        )}</select></label>${input('Дата', 'date', obj ? obj.date || '' : dateISO(today()), 'date')}<label>Статус<select name="status">${['Не начато', 'В процессе', 'Готово', 'Сдано', 'Принято'].map((v) => `<option ${obj?.status === v ? 'selected' : ''}>${v}</option>`).join('')}</select></label><label class="wide">Примечание<textarea name="note">${e(obj?.note || '')}</textarea></label><div class="wide"><div class="between" style="margin-bottom:8px"><span class="small muted">Фотографии к заданию (до 3 шт.)</span><button type="button" class="btn" data-action="taskphotopick">+ Прикрепить фото</button></div><input type="file" id="task-photo-input" accept="image/*" multiple hidden><div class="task-thumbs">${photoThumbs(tempTaskPhotos ?? obj?.photos ?? [])}</div></div><div class="row-actions wide"><button class="btn primary" type="submit">Сохранить</button>${obj ? `<button type="button" class="btn danger" data-action="taskdelete:${e(obj.id)}">Удалить</button>` : ''}</div></form>`;
    else if (kind === 'exam')
      content = `<h2>${obj ? 'Редактировать экзамен' : 'Новый экзамен'}</h2><form id="editor" class="form-grid">${input('Предмет', 'subject', obj?.subject || '')}<label>Тип<select name="type">${['Экзамен', 'Распределённый экзамен', 'Зачёт', 'РК', 'КР'].map((v) => `<option ${obj?.type === v ? 'selected' : ''}>${v}</option>`).join('')}</select></label>${input('Дата', 'date', obj?.date || '', 'date')}${input('Время', 'time', obj?.time || '', 'time')}${input('Аудитория', 'room', obj?.room || '')}<label>Статус<select name="status">${['Запланирован', 'Дата уточняется', 'Сдан'].map((v) => `<option ${obj?.status === v ? 'selected' : ''}>${v}</option>`).join('')}</select></label><div class="row-actions wide"><button type="submit" class="btn primary">Сохранить</button>${obj ? `<button type="button" class="btn danger" data-action="examdelete:${e(obj.id)}">Удалить</button>` : ''}</div></form>`;
    else if (kind === 'name')
      content = `<h2>Имя профиля</h2><form id="editor" class="form-grid">${input('Как к тебе обращаться', 'name', data.name)}<div class="wide"><button class="btn primary" type="submit">Сохранить</button></div></form>`;
    else if (kind === 'question') {
      const q = examQuestions.find((x) => String(x.id) === id);
      content = `<h2>${q ? 'Редактировать вопрос' : 'Новый вопрос к экзамену'}</h2><form id="editor" class="form-grid"><label class="wide">Предмет<select name="sub">${Object.entries(
        S,
      )
        .map(
          ([k, v]) =>
            `<option value="${k}" ${(q?.sub || qFilter.sub) === k ? 'selected' : ''}>${e(v)}</option>`,
        )
        .join(
          '',
        )}</select></label><label class="wide">Текст вопроса<textarea name="text" required rows="3" placeholder="Например: Теорема Лагранжа о конечных приращениях">${e(q?.text || '')}</textarea></label><label class="wide">Краткий ответ / заметка (необязательно)<textarea name="answer" rows="4" placeholder="Ключевые формулы, определения…">${e(q?.answer || '')}</textarea></label><div class="row-actions wide"><button class="btn primary" type="submit">Сохранить</button>${q ? `<button type="button" class="btn danger" data-action="qdelete:${e(q.id)}">Удалить</button>` : ''}</div></form>`;
    } else if (kind === 'photoview') {
      const [tid, pi] = id.split(':');
      const t = data.tasks.find((x) => String(x.id) === tid);
      const src = t?.photos?.[Number(pi)];
      content = src
        ? `<h2>${e(t.title)}</h2><img class="photo-lightbox-img" src="${e(src)}" alt="Фото задания">`
        : '<p>Фото не найдено</p>';
    } else if (kind === 'quickmenu') {
      const [lpType, lpId] = id.split(':');
      if (lpType === 'lesson') {
        content = `<h2>${e(S[lpId] || lpId)}</h2><div class="list">${btn('Открыть страницу предмета', 'subjectpage:' + lpId, 'primary')}${btn('Добавить задание по предмету', 'quicktask:' + lpId)}${btn('Открыть вопросы к экзамену', 'quickq:' + lpId)}<label class="panel between"><span>Цвет предмета</span><input type="color" data-subcolor="${e(lpId)}" value="${e(subColor(lpId))}"></label></div>`;
      } else if (lpType === 'task') {
        const t = data.tasks.find((x) => String(x.id) === lpId);
        content = t
          ? `<h2>${e(t.title)}</h2><div class="list">${btn(done(t) ? 'Вернуть в активные' : 'Отметить выполненным', 'tasktoggle:' + t.id, 'primary')}${btn('Редактировать / фото', 'taskedit:' + t.id)}${btn(t.pinned ? 'Открепить' : 'Закрепить', 'pin:' + t.id)}${btn('Удалить задание', 'taskdelete:' + t.id, 'danger')}</div>`
          : '<p>Задание не найдено</p>';
      }
    } else if (kind === 'subject') {
      let k = id;
      content = `<h2>${e(S[k])}</h2><div class="sub">Баллы: ${total(k)} · Задания: ${data.tasks.filter((t) => t.sub === k).length}</div>${section('Результаты')}${
        data.scores
          .filter((s) => s.sub === k)
          .map((s) => `<div class="field"><label>${e(s.name)}</label><strong>${e(s.value)} б.</strong></div>`)
          .join('') || '<div class="sub">Пока нет баллов</div>'
      }${section('Задания')}${
        data.tasks
          .filter((t) => t.sub === k)
          .map(
            (t) =>
              `<div class="field"><label>${e(t.title)}</label><span class="pill">${e(t.status)}</span></div>`,
          )
          .join('') || '<div class="sub">Заданий нет</div>'
      }`;
    }
    return `<div class="sheet-backdrop ${kind === 'task' ? 'task-editor-backdrop' : ''}" data-action="close"><div class="sheet" role="dialog" aria-modal="true" aria-label="Редактирование"><div class="between" style="margin-bottom:14px"><span class="kicker">МОЯ БАУМАНКА · NOVA</span>${btn('Закрыть', 'close')}</div>${content}</div></div>`;
  }

  const zodiacSigns = [
    'Овен',
    'Телец',
    'Близнецы',
    'Рак',
    'Лев',
    'Дева',
    'Весы',
    'Скорпион',
    'Стрелец',
    'Козерог',
    'Водолей',
    'Рыбы',
  ];
  // 180 different predictions per zodiac sign. The cycle visits every prediction once.
  if (!zodiacSigns.includes(fun.sign)) fun.sign = 'Овен';
  const horoscopeBank = window.BAUMAN_HOROSCOPE;
  function dailyHoroscope(sign, day, offset = 0) {
    const si = Math.max(0, zodiacSigns.indexOf(sign));
    const dayNumber = Math.floor(Date.UTC(day.getFullYear(), day.getMonth(), day.getDate()) / 86400000);
    const position = (((dayNumber * 73 + si * 37 + offset) % 180) + 180) % 180; // 73 and 180 are coprime
    const lead = horoscopeBank.starts[Math.floor(position / 12)];
    const ending = horoscopeBank.ends[position % 12];
    return horoscopeBank.intro[sign] + ' ' + lead + ' ' + ending;
  }
  const funAdvice = [
    'Совет дня: открой конспект хотя бы на пять минут. Космос охуеет от неожиданности.',
    'Талисман дня: рабочая ручка. Редкий артефакт, не потеряй.',
    'Счастливое число: 2. Столько вкладок браузера закрой перед учёбой.',
    'Космический лайфхак: сначала сохрани файл, потом экспериментируй.',
    'Не спорь с компилятором. Он упрямее тебя и, к сожалению, прав чаще.',
    'Звёзды советуют нормально поесть и выспаться. Да, даже гороскоп устал от твоего расписания.',
  ];
  function funPage() {
    return `<div class="page fun-page tg-fun lounge"><div class="fun-intro"><h2>Bauman<br><strong>After Hours</strong></h2></div><button class="tg-fun-card tg-ham" data-action="page:hamster"><small>МИНИ-ИГРА</small><span class="tg-fun-art">${hamsterFace()}</span><h2>Бауманский хомяк</h2><strong>${fun.taps.toLocaleString('ru-RU')}</strong><small>Твои тапсы · Играть →</small></button><div class="tg-fun-grid"><button class="tg-fun-card tg-horo" data-action="page:horoscope">${I('orbit', 30)}<h3>Гороскоп</h3><small>Прогноз на сегодня →</small></button><button class="tg-fun-card" data-action="page:wardrobe">${I('shirt', 30)}<h3>Гардероб · Братва</h3><small>${e(hamsterCurrent().name)} →</small></button></div></div>`;
  }
  function hamsterPage() {
    return `<div class="page fun-page tg-fun"><section class="panel hamster-panel tg-game"><div class="between"><h2>Бауманский хомяк</h2><button class="icon-btn" data-action="page:wardrobe" aria-label="Гардероб">${I('shirt')}</button></div><div class="hamster-score-label">ТВОИ ТАПСЫ</div><div id="hamster-score" class="hamster-score" aria-live="polite">${fun.taps.toLocaleString('ru-RU')}</div><button id="hamster-button" class="hamster-button" data-action="hamster" aria-label="Тапнуть хомяка">${hamsterFace()}</button><p class="sub">Нажимай, чтобы собирать тапсы</p><div class="tg-game-stats"><div><small>За нажатие</small><strong>+1</strong></div><div><small>Активный скин</small><strong>${e(hamsterCurrent().name)}</strong></div></div>${btn('Открыть гардероб', 'page:wardrobe')}${btn('Сбросить счётчик', 'hamsterreset')}</section></div>`;
  }
  function wardrobePage() {
    return `<div class="page fun-page tg-fun tg-wardrobe">${hamsterWardrobe()}</div>`;
  }
  function starMap(idx) {
    let points = Array.from({ length: 10 }, (_, i) => [
      14 + i * 30,
      16 + Math.round((86 * (1 + Math.sin(7.21 * i + idx * 1.41))) / 2),
    ]);
    return `<polyline points="${points.join(' ')}" fill="none" stroke="currentColor" opacity=".32"/>${points.map(([x, y], i) => `<circle cx="${x}" cy="${y}" r="${i % 3 === 0 ? 3 : 1.75}" fill="currentColor"/>`).join('')}`;
  }
  function horoscopePage() {
    let day = Math.floor(Date.parse(dateISO(today())) / 86400000),
      signIndex = zodiacSigns.indexOf(fun.sign),
      forecast = dailyHoroscope(
        fun.sign,
        today(),
        read('bm60_horo', {}).date === dateISO(today()) ? Number(read('bm60_horo', {}).offset) || 0 : 0,
      ),
      advice = funAdvice[(((day + signIndex * 3) % funAdvice.length) + funAdvice.length) % funAdvice.length],
      chaos = 25 + ((day * 17 + signIndex * 29) % 76);
    return `<div class="page fun-page tg-fun tg-horoscope"><section class="panel horoscope-panel"><div class="kicker">КОСМИЧЕСКИЙ ПИЗДЕЦ</div><h2>Ебанутый гороскоп</h2><p class="sub">Сатирический прогноз, основанный на чистом абсурде. Звёзды за твои оценки не отвечают.</p><label class="fun-select-label">Твой знак зодиака<select class="input" id="zodiac-select" aria-label="Знак зодиака">${zodiacSigns.map((z) => `<option ${fun.sign === z ? 'selected' : ''}>${z}</option>`).join('')}</select></label><div class="zodiac-orbit"><svg class="star-map" viewBox="0 0 300 120" aria-hidden="true">${starMap(signIndex)}</svg><div class="zodiac-name">${e(fun.sign)}</div><div class="zodiac-date">${weekday(today())}</div></div><div class="fun-chaos"><div class="between"><span>УРОВЕНЬ АКАДЕМИЧЕСКОГО ПИЗДЕЦА</span><strong>${chaos}%</strong></div><div class="fun-chaos-track"><i style="width:${chaos}%"></i></div></div><div class="horoscope-message">${e(forecast)}</div><button class="btn" data-action="hororefresh">Обновить гороскоп</button><div class="fun-advice">${e(advice)}</div><div class="sub">180 неповторяющихся дней для каждого знака. Всё это шутка, а не реальное предсказание.</div></section></div>`;
  }

  // The moving time cursor is positioned against actual lesson geometry, not fixed pixels.
  // It remains accurate if cards wrap, the viewport changes, or lessons are edited.
  function updateLiveTimeline(forceGeometry = false) {
    const track = document.querySelector('.v2-timeline[data-schedule-date]');
    const line = track?.querySelector('#live-clock-line');
    if (!line) return;
    const now = today();
    if (track.dataset.scheduleDate !== dateISO(now)) {
      line.hidden = true;
      return;
    }
    const rows = [...track.querySelectorAll('.v2-lesson[data-start][data-end]')];
    const minute = now.getHours() * 60 + now.getMinutes();
    const changed = track.dataset.minute !== String(minute);
    if (changed) track.dataset.minute = String(minute);
    for (const row of rows) {
      const a = minutes(row.dataset.start),
        b = minutes(row.dataset.end),
        p = row.querySelector('.tg-progress');
      if (p) {
        const live = minute >= a && minute < b;
        if (changed) p.hidden = !live;
        if (live)
          p.firstElementChild.style.transform =
            'scaleX(' + Math.max(0, Math.min(1, (minute - a + now.getSeconds() / 60) / (b - a))) + ')';
      }
    }
    for (const gap of track.querySelectorAll('.tg-break')) {
      const a = minutes(gap.dataset.from),
        b = minutes(gap.dataset.until),
        left = Math.max(0, b * 60 - minute * 60 - now.getSeconds());
      if (changed || (minute >= a && minute < b))
        gap.querySelector('small').textContent =
          minute >= a && minute < b
            ? `Перерыв · осталось ${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`
            : `Перерыв · ${b - a} мин`;
    }

    if (changed)
      for (const row of rows) {
        const live = minutes(row.dataset.start) <= minute && minute < minutes(row.dataset.end);
        row.classList.toggle('is-live', live);
        row.classList.toggle('is-past', minute >= minutes(row.dataset.end));
        const top = row.querySelector('.v2-lesson-top');
        if (live && !top.querySelector('b')) top.insertAdjacentHTML('beforeend', '<b>Сейчас</b>');
        if (!live) top.querySelector('b')?.remove();
      }
    if (!rows.length) {
      line.hidden = true;
      return;
    }
    const clock = now.getHours() * 60 + now.getMinutes() + now.getSeconds() / 60;
    const start = minutes(rows[0].dataset.start),
      end = minutes(rows[rows.length - 1].dataset.end);
    if (clock < start || clock >= end) {
      line.hidden = true;
      return;
    }
    if (!changed && !line.hidden && !forceGeometry) return;
    const stamp = [minute, track.offsetHeight, track.offsetWidth].join('/');
    if (line.dataset.stamp === stamp && !line.hidden) return;
    line.dataset.stamp = stamp;
    const base = track.getBoundingClientRect();
    const locations = rows.map((row) => {
      const rect = row.getBoundingClientRect();
      return {
        start: minutes(row.dataset.start),
        end: minutes(row.dataset.end),
        top: rect.top - base.top,
        bottom: rect.bottom - base.top,
      };
    });
    let y = locations[0].top;
    for (let i = 0; i < locations.length; i++) {
      const item = locations[i],
        next = locations[i + 1];
      if (clock >= item.start && clock <= item.end) {
        y =
          item.top +
          (item.bottom - item.top) *
            Math.min(1, Math.max(0, (clock - item.start) / Math.max(1, item.end - item.start)));
        break;
      }
      if (next && clock > item.end && clock < next.start) {
        y =
          item.bottom + ((next.top - item.bottom) * (clock - item.end)) / Math.max(1, next.start - item.end);
        break;
      }
    }
    line.hidden = false;
    line.style.transform = `translate3d(0,${Math.max(0, Math.min(track.offsetHeight, y))}px,0)`;
    line.querySelector('#live-clock-time').textContent =
      `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
  }
  // A local font may finish loading after the first layout.
  document.fonts?.addEventListener('loadingdone', () => {
    const line = document.getElementById('live-clock-line');
    if (line) {
      delete line.dataset.stamp;
      requestAnimationFrame(updateLiveTimeline);
    }
  });
  function pureMenuSync() {
    const rail = document.getElementById('bm-desktop');
    if (rail)
      rail.inert = !!ui.sheet || matchMedia('(max-width:959px)').matches || read('bm34_sidebar', false);
  }
  matchMedia('(min-width:960px)').addEventListener?.('change', () => {
    closeFlowMenu();
    const layout = document.querySelector('.ws-schedule-layout');
    if (layout && !layout.querySelector('.month-picker') && matchMedia('(min-width:960px)').matches)
      layout.insertAdjacentHTML('afterbegin', monthPicker());
    pureMenuSync();
    if (!document.querySelector('#bm-desktop .flow-rail-lens')) flowRail();
    syncEditorViewport();
  });
  function flowRail(oldY) {
    const rail = document.getElementById('bm-desktop');
    if (!rail || !matchMedia('(min-width:960px)').matches) return;
    const b = rail.querySelector('button.selected');
    if (!b) return;
    const lens = document.createElement('div');
    lens.className = 'flow-rail-lens';
    rail.prepend(lens);
    const r = rail.getBoundingClientRect(),
      t = b.getBoundingClientRect(),
      y = t.top - r.top + rail.scrollTop;
    lens.style.height = t.height + 'px';
    lens.style.transform = `translateY(${y}px)`;
    if (Number.isFinite(oldY)) {
      lens.style.transition = 'none';
      lens.style.transform = `translateY(${oldY - r.top + rail.scrollTop}px)`;
      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          lens.style.transition = '';
          lens.style.transform = `translateY(${y}px)`;
        });
      });
    }
  }
  function closeFlowMenu() {
    const m = document.querySelector('.flow-mode-menu');
    if (m) m.hidden = true;
    document.querySelector('.pure-menu-button')?.setAttribute('aria-expanded', 'false');
  }
  function flowLesson(i) {
    const l = lessons(ui.date, ui.week ?? parity(ui.date))[i];
    if (!l) return;
    const d = smartDialog(
      S[l.sub] || l.sub,
      `<p class="sub">${e(weekday(ui.date))} · ${e(l.kind || 'Занятие')}</p><div class="flow-lesson-details"><div>Время <b>${e(l.start)}–${e(l.end)}</b></div><div>Аудитория <b>${e(l.room || 'Не указана')}</b></div><div>Преподаватель <b>${e(l.teacher || 'Не указан')}</b></div></div><div class="flow-settings-list">${[
        ['Открыть дисциплину', 'subjectpage:' + l.sub],
        ['Изменить занятие', 'flowedit:' + i + ':edit'],
        ['Перенести занятие', 'flowedit:' + i + ':move'],
        ['Удалить занятие', 'flowedit:' + i + ':delete'],
      ]
        .map(
          ([label, act]) =>
            `<button class="flow-setting-row" data-action="${e(act)}">${label}<span>›</span></button>`,
        )
        .join('')}</div>`,
    );
    d.querySelector('[data-action^="subjectpage:"]').addEventListener('click', () => d.close());
  }
  function flowDecorate(main) {
    const homeMode = ui.page === 'home' || (ui.page === 'study' && ui.study === 'hub');
    const mobile = main.querySelector('.pure-mobile-tools');
    if (mobile) {
      if (!homeMode) mobile.remove();
      else {
        mobile.innerHTML = `<button class="pure-menu-button" data-action="flowmenu" aria-label="Выбрать рабочую область" aria-expanded="false" aria-controls="flow-mode-menu"><svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 8h16M4 16h10"/></svg></button><div class="flow-mode-menu" id="flow-mode-menu" hidden><small>Рабочая область</small><button data-action="dockmode:today" aria-pressed="${dockMode === 'today'}">${I('home')} Сегодня ${dockMode === 'today' ? '✓' : ''}</button><button data-action="dockmode:study" aria-pressed="${dockMode === 'study'}">${I('study')} Учёба ${dockMode === 'study' ? '✓' : ''}</button></div>`;
        if (!mobile.closest('.mast-brand,.mast-actions')) main.prepend(mobile);
      }
    }
    if (ui.page !== 'settings') return;
    const page = main.querySelector('.bm342-settings');
    if (!page) return;
    const panels = [...page.children].filter((x) => x.matches('.panel'));
    const groups = [
      ['appearance', 'Оформление', 'Темы, фон и компактность', 'settings'],
      ['interface', 'Интерфейс', 'Навигация и режимы', 'home'],
      ['widgets', 'Виджеты', 'Главный экран', 'book'],
      ['winter', 'Новогодний режим', 'Снег и гирлянда', 'snow'],
      ['cloud', 'Облачная синхронизация', cloud.state().status, 'cloud'],
      ['schedule', 'Расписание', 'Пары и неучебные дни', 'schedule'],
      ['notify', 'Уведомления', 'Напоминания о парах', 'clock'],
      ['data', 'Данные', 'Резервные копии', 'download'],
      ['about', 'О приложении', 'Версия ' + APP_VERSION + ' · MONO', 'study'],
    ];
    const buckets = Object.fromEntries(groups.map(([k]) => [k, []]));
    const compact = panels[0],
      modes = panels[4];
    if (compact) {
      const labels = [...compact.querySelectorAll('label')];
      const seg = compact.querySelector('.bm34-segments');
      buckets.appearance.push(seg);
      buckets.interface.push(labels[0]);
      buckets.widgets.push(labels[1]);
      buckets.winter.push(labels[2]);
    }
    buckets.cloud.push(panels[1]);
    buckets.winter.push(panels[2]);
    buckets.appearance.push(panels[3]);
    if (modes) {
      const rows = [...modes.querySelectorAll('.bm-season-box')];
      buckets.winter.push(rows[0]);
      buckets.notify.push(rows[1]);
      buckets.interface.push(rows[2]);
    }
    buckets.widgets.push(panels[5]);
    buckets.data.push(panels[6]);
    buckets.about.push(panels[7]);
    page.replaceChildren();
    const h = document.createElement('h2');
    h.textContent = settingsCategory
      ? groups.find((x) => x[0] === settingsCategory)?.[1] || 'Настройки'
      : 'Настройки';
    page.append(h);
    page.dataset.category = settingsCategory;
    if (settingsCategory && buckets[settingsCategory]) {
      const wrap = document.createElement('div');
      wrap.className = 'flow-setting-body';
      buckets[settingsCategory].filter(Boolean).forEach((n) => wrap.append(n));
      page.append(wrap);
      if (settingsCategory === 'schedule')
        wrap.innerHTML =
          '<p class="sub">Время московское. Недельный цикл привязан к понедельнику 9 ноября 2026 года (ЧС). Выходные и переносы задаются по календарю вуза вручную.</p>' +
          btn('Открыть расписание', 'page:schedule') +
          btn('Неучебный период', 'smart:holiday') +
          btn('История изменений', 'smart:history');
      if (settingsCategory === 'notify')
        wrap.insertAdjacentHTML('beforeend', btn('Журнал уведомлений', 'smart:notices'));
      return;
    }
    for (const list of [groups.slice(0, 4), [groups[5], groups[6]], [groups[4], groups[7], groups[8]]]) {
      const wrap = document.createElement('div');
      wrap.className = 'flow-settings-list';
      wrap.innerHTML =
        `<h3>${{ appearance: 'Мой интерфейс', schedule: 'Учебный день', cloud: 'Система' }[list[0][0]]}</h3>` +
        list
          .map(
            ([k, t, d, ico]) =>
              `<button class="flow-setting-row" data-action="flowsettings:${k}"><i>${I(ico)}</i><div><strong>${e(t)}</strong><small>${e(d)}</small></div><span>›</span></button>`,
          )
          .join('');
      page.append(wrap);
    }
  }
  document.addEventListener(
    'click',
    (ev) => {
      if (!ev.target.closest?.('.pure-mobile-tools')) closeFlowMenu();
    },
    true,
  );
  document.addEventListener('keydown', (ev) => {
    if (ev.key === 'Escape') closeFlowMenu();
  });
  function render() {
    document.documentElement.dataset.newyear = String(holidayEnabled());
    document.documentElement.dataset.drop = String(read('bm51_drop', false));
    document.documentElement.dataset.density = compactPrefs().density;
    syncSnow();
    const inAura = ui.page === 'intelligence';
    document.documentElement.classList.toggle('ai-open',inAura);
    if (!inAura) assistant?.pause();
    const pages = {
      intelligence: () => '',
      home,
      schedule: schedulePage,
      tasks: tasksPage,
      study: studyPage,
      calendar: calendarPage,
      subjectDetail: subjectDetailPage,
      nachert: nachertPage,
      profile: profilePage,
      settings: settingsPage,
      controls: controlsPage,
      pe: pePage,
      fun: funPage,
      hamster: hamsterPage,
      wardrobe: wardrobePage,
      horoscope: horoscopePage,
    };
    const app = document.getElementById('app');
    if (!app.querySelector('#nova-content'))
      app.innerHTML =
        '<div id="page-scroll"><main id="nova-content" class="shell"></main></div><div id="nova-sheet"></div>';
    const main = app.querySelector('#nova-content');
    let desk = document.getElementById('bm-desktop');
    const oldRailY = desk?.querySelector('.flow-rail-lens')?.getBoundingClientRect().top;
    const railKey = [ui.page, ui.study, isExamMode(), effectiveTheme(), isAutoSeason()].join('/');
    if (!desk || desk.dataset.state !== railKey) {
      const scrollPosition = desk?.scrollTop || 0;
      if (desk) desk.outerHTML = desktopNav();
      else app.insertAdjacentHTML('afterbegin', desktopNav());
      document.getElementById('bm-desktop').dataset.state = railKey;
      document.getElementById('bm-desktop').scrollTop = scrollPosition;
      flowRail(oldRailY);
    }
    const next = head() + (pages[ui.page] || home)();
    const motionKey =
      ui.page +
      '|' +
      (ui.page === 'home'
        ? String(isExamMode())
        : ui.page === 'study'
          ? ui.study
          : ui.page === 'subjectDetail'
            ? ui.subject + '|' + subjectTab
            : ui.page === 'settings'
              ? settingsCategory
              : '');
    const changing = main.dataset.motionKey !== motionKey;
    main.dataset.motionKey = motionKey;
    main.dataset.page = ui.page;
    main.classList.toggle('page-enter', changing);
    main.classList.toggle('returning', reverseRoute);
    reverseRoute = false;
    if (!inAura || !main.querySelector('#ai-root')) main.innerHTML = next;
    if(inAura){
      if(!assistant && window.mountIntelligence) assistant=window.mountIntelligence({
        icon:I, escape:e, subjects:{...S}, name:()=>data.name, theme:setTheme, sidebarToggle,
        clock:()=>today(), dateISO, add, parity, done, total,
        lessons:d=>lessons(d).map(({sub,start,end,room,kind})=>({sub,start,end,room,kind})),
        tasks:()=>data.tasks.filter(x=>!done(x)).map(({sub,title,date,status})=>({sub,title,date,status})),
        scores:()=>data.scores.map(({sub,name,value})=>({sub,name,value})),
        exams:()=>data.exams.map(({subject,type,date,time,status})=>({subject,type,date,time,status})),
        auraAction,
        books:()=>bookTransaction('readonly',s=>s.getAll()),
        createTask({sub,title,date,note,category}){
          if(stale || !Object.hasOwn(S,sub) || !title.trim())throw Error('Проверь данные и обнови страницу');
          data.tasks.push({id:Math.max(0,...data.tasks.map(x=>Number(x.id)||0))+1,
            sub,title,date,note:category+(note?' · '+note:''),category,status:'Не начато',photos:[]});
          persist();
        }
      });
      if(assistant)assistant.resume(main);
      else main.textContent='Не удалось загрузить AURA. Проверь обновление приложения.';
    }
    if (ui.page === 'study' && ui.study === 'scores') filterScores();
    applyBentoLayout();
    if(!inAura){ compactDecorate(main); flowDecorate(main); }
    pureMenuSync();
    let navigation = document.getElementById('nova-nav');
    if (!navigation) {
      navigation = document.createElement('div');
      navigation.id = 'nova-nav';
      document.body.appendChild(navigation);
    }
    const dk = [dockMode, ui.page, ui.study].join('/');
    if (navigation.dataset.page !== dk) {
      if (navigation.dataset.mode === dockMode && navigation.querySelector('.nav-indicator')) {
        const idx = dockIndex();
        navigation.querySelector('.nav-indicator').style.transform = `translateX(${idx * 100}%)`;
        navigation.querySelectorAll('.nav button').forEach((b, i) => {
          b.classList.toggle('active', i === idx);
          b.setAttribute('aria-current', i === idx ? 'page' : 'false');
        });
        navigation.querySelector('.dock-quick')?.remove();
      } else {
        navigation.innerHTML = nav();
        navigation.dataset.mode = dockMode;
      }
      navigation.dataset.page = dk;
    }
    renderSheet();
    applyTheme(effectiveTheme());
    updateLiveTimeline();
    if (ui.page === 'schedule') requestAnimationFrame(updateLiveTimeline);
  }
  let sheetOpener = null;
  function renderSheet() {
    const host = document.getElementById('nova-sheet');
    if (!host) return;
    const old = host.querySelector('#editor');
    const same = host.dataset.editor === String(ui.sheet || '');
    const draft =
      same && old && String(ui.sheet).split('|')[0] === 'task' ? Object.fromEntries(new FormData(old)) : null;
    const scroll = host.querySelector('.sheet')?.scrollTop || 0;
    if (!ui.sheet && !host.firstChild) {
      document.documentElement.classList.remove('bm341-modal-open');
      return;
    }
    if (ui.sheet) ensureBack();
    if (ui.sheet && !host.firstChild) sheetOpener = document.activeElement;
    const background = document.getElementById('nova-content');
    if (background) background.inert = !!ui.sheet;
    const desktop = document.getElementById('bm-desktop');
    if (desktop) desktop.inert = !!ui.sheet;
    if (!ui.sheet && sheetOpener?.isConnected) {
      sheetOpener.focus({ preventScroll: true });
      sheetOpener = null;
    }

    if (!ui.sheet) pureMenuSync();
    if (
      !ui.sheet &&
      host.firstChild &&
      host.dataset.editor &&
      !matchMedia('(prefers-reduced-motion:reduce)').matches
    ) {
      host.dataset.editor = '';
      const closing = host.firstChild;
      closing.inert = true;
      closing
        .querySelector('.sheet')
        ?.animate([{ translate: '0 0' }, { translate: '0 16px' }], { duration: 125, easing: 'ease-in' });
      closing
        .animate([{ opacity: 1 }, { opacity: 0 }], { duration: 130 })
        .finished.then(() => {
          if (!ui.sheet && host.firstChild === closing) {
            closing.remove();
            document.documentElement.classList.remove('bm341-modal-open');
          }
        })
        .catch(() => {});
      return;
    }
    host.innerHTML = sheet();
    host.dataset.editor = String(ui.sheet || '');
    document.documentElement.classList.toggle('bm341-modal-open', !!ui.sheet);
    if (draft) {
      const form = host.querySelector('#editor');
      for (const [key, value] of Object.entries(draft)) {
        const field = form?.elements.namedItem(key);
        if (field && field.type !== 'file') field.value = value;
      }
      const panel = host.querySelector('.sheet');
      if (panel) panel.scrollTop = scroll;
    }
    if (ui.sheet && !same) host.querySelector('.sheet button')?.focus({ preventScroll: true });
    syncEditorViewport();
  }
  function syncEditorViewport() {
    const v = window.visualViewport;
    const root = document.documentElement;
    const h = v && v.scale === 1 ? v.height : window.innerHeight;
    root.style.setProperty('--pure-vh', Math.round(h) + 'px');
    root.style.setProperty('--pure-top', Math.round(v?.offsetTop || 0) + 'px');
    root.classList.toggle(
      'pure-keyboard',
      !!v &&
        window.innerHeight - v.height > 120 &&
        !!document.activeElement?.matches('input,textarea,[contenteditable=true]'),
    );
    root.style.setProperty('--bm341-vh', (v?.height || window.innerHeight) + 'px');
    root.style.setProperty('--bm341-top', (v?.offsetTop || 0) + 'px');
  }
  window.visualViewport?.addEventListener('resize', syncEditorViewport);
  window.visualViewport?.addEventListener('scroll', syncEditorViewport);
  window.addEventListener('resize', syncEditorViewport);
  window.addEventListener('pageshow', syncEditorViewport);
  window.addEventListener('orientationchange', () => requestAnimationFrame(syncEditorViewport));
  syncEditorViewport();
  function refreshHomeStatus() {
    const ny = document.getElementById('ny-days');
    if (ny) {
      const text = holidayDays() + ' дн.';
      if (ny.textContent !== text) ny.textContent = text;
    }
    if (ui.page !== 'home' || ui.sheet || bentoEditMode) return;
    const root = document.getElementById('nova-content');
    if (!root) return;
    const hero = root.querySelector('.session-hero');
    if (hero) {
      const next = nearestExam([...data.exams].sort(byDate), today());
      if (hero.dataset.exam !== String(next?.id ?? '')) hero.outerHTML = sessionHero(next);
      return;
    }
    const w = root.querySelector('#nova-weather');
    if (w && w.textContent !== weatherShort()) w.textContent = weatherShort();
    const bw = root.querySelector('#bento-weather-text');
    if (bw && bw.textContent !== ui.weather) bw.textContent = ui.weather;
    const a = activeLesson(),
      l = a.lesson,
      n = a.n;
    const newState = a.current
      ? 'Текущая пара'
      : a.isBreak
        ? 'Перемена'
        : a.next
          ? 'Следующая пара'
          : 'Свободное время';
    const board = root.querySelector('[data-phase]');
    if (board && board.dataset.phase !== (l?.start || '') + newState) {
      board.dataset.phase = (l?.start || '') + newState;
      const fragment = document.createElement('template');
      fragment.innerHTML = home();
      for (const key of ['live', 'schedule']) {
        const selector = '[data-bento-widget="' + key + '"]',
          prev = root.querySelector(selector),
          next = fragment.content.querySelector(selector);
        if (next) {
          if (prev) prev.replaceWith(next);
          else root.querySelector('.native-dashboard').append(next);
        } else prev?.remove();
      }
      applyBentoLayout();
      decorateWidgets(root, '[data-bento-widget=live],[data-bento-widget=schedule]');
      return;
    }
    updateHomeClock(today());
  }

  const toast = (message) => {
    document.querySelector('.toast')?.remove();
    let el = document.createElement('div');
    el.className = 'toast';
    el.textContent = message;
    el.setAttribute('role', 'status');
    (document.querySelector('dialog[open]') || document.body).append(el);
    setTimeout(() => el.remove(), 2300);
  };
  function refreshTaskResults() {
    // Only replace the results: iOS native <select> must remain mounted or its picker can reopen.
    if (ui.page !== 'tasks') return;
    const current = document.getElementById('task-results');
    if (!current) return;
    current.innerHTML = taskListHTML();
  }
  function renderPreservingPosition() {
    const focus = document.activeElement;
    const id = focus?.id;
    const y = pageScroller().scrollTop;
    render();
    if (id) {
      const next = document.getElementById(id);
      if (next && next !== document.activeElement) next.focus({ preventScroll: true });
    }
    pageScroller().scrollTo({
      top: Math.min(y, Math.max(0, pageScroller().scrollHeight - pageScroller().clientHeight)),
      behavior: 'instant',
    });
  }
  function renderAnchored() {
    const active = document.activeElement;
    const card = active?.closest('.subject');
    const name = card?.querySelector('.name')?.textContent;
    const before = card?.getBoundingClientRect().top;
    const y = pageScroller().scrollTop;
    render();
    if (name && before !== undefined) {
      const cards = [...document.querySelectorAll('.subject')];
      const after = cards.find((x) => x.querySelector('.name')?.textContent === name);
      if (after) pageScroller().scrollBy(0, after.getBoundingClientRect().top - before);
      else pageScroller().scrollTo(0, y);
    } else pageScroller().scrollTo(0, y);
  }
  function refreshScoreTotals() {
    if (ui.page !== 'study' || ui.study !== 'scores') return;
    const root = document.getElementById('nova-content');
    if (!root) return;
    const aggregate = root.querySelector('.metrics .metric strong');
    if (aggregate) aggregate.textContent = data.scores.reduce((n, x) => n + (Number(x.value) || 0), 0);
    for (const card of root.querySelectorAll('.subject')) {
      const name = card.querySelector('.name')?.textContent;
      const key = Object.keys(S).find((k) => S[k] === name);
      if (!key) continue;
      const pill = card.querySelector('.pill');
      const sc = data.scores.filter((x) => x.sub === key);
      if (pill) pill.textContent = sc.length ? total(key) + ' б.' : 'Нет баллов';
    }
  }
  function snapshot() {
    return { page: ui.page, study: ui.study, subject: ui.subject, subjectTab, y: pageScroller().scrollTop };
  }
  function rememberRoute() {
    scrollPositions[routeKey()] = pageScroller().scrollTop;
    backStack.push(snapshot());
    ensureBack();
    if (backStack.length > 60) backStack.shift();
  }
  function pageScroller() {
    return matchMedia('(max-width:959px)').matches
      ? document.getElementById('page-scroll')
      : document.scrollingElement;
  }
  let reverseRoute = false;
  function showRoute(y, back = false) {
    reverseRoute = back;
    closeFlowMenu();
    render();
    pageScroller().scrollTo({ top: y, behavior: 'instant' });
    window.dispatchEvent(new Event('baumanka:navigation'));
  }
  function changePage(p, fromBack = false) {
    if (p === 'home' || p === 'schedule' || p === 'tasks') dockMode = 'today';
    if (p === 'study') dockMode = 'study';
    const tab = p === 'study' ? 'hub' : ui.study;
    if (ui.page === p && ui.study === tab && !ui.sheet) return;
    if (!fromBack) rememberRoute();
    ui.page = p;
    ui.study = tab;
    ui.sheet = null;
    if (p === 'settings') settingsCategory = '';
    if (p === 'tasks') {
      taskView.period = 'any';
      taskView.tab = 'active';
    }
    showRoute(scrollPositions[routeKey()] || 0);
  }
  function goBack() {
    if (ui.page === 'settings' && settingsCategory) {
      settingsCategory = '';
      render();
      pageScroller().scrollTo(0, 0);
      return;
    }
    if (ui.sheet) {
      if (allowDismiss()) {
        ui.sheet = null;
        renderSheet();
      }
      return;
    }
    if (ui.page === 'subjectDetail' && subjectTab !== 'overview') {
      subjectTab = 'overview';
      render();
      pageScroller().scrollTo(0, 0);
      return;
    }
    const previous = backStack.pop();
    if (previous) {
      if (previous.page === 'home' || previous.page === 'schedule' || previous.page === 'tasks')
        dockMode = 'today';
      if (previous.page === 'study') dockMode = 'study';
      scrollPositions[routeKey()] = pageScroller().scrollTop;
      Object.assign(ui, { page: previous.page, study: previous.study, subject: previous.subject });
      subjectTab = previous.subjectTab || 'overview';
      showRoute(previous.y || 0, true);
      if (ui.page === 'subjectDetail') refreshSubjectBooks();
    } else if (ui.page !== 'home') changePage('home', true);
  }
  function changeStudyTab(tab) {
    dockMode = 'study';
    if (!['scores', 'exams', 'questions', 'prep', 'subjects', 'notes', 'focus'].includes(tab)) return;
    if (ui.page === 'study' && ui.study === tab) return;
    rememberRoute();
    ui.page = 'study';
    ui.study = tab;
    ui.sheet = null;
    showRoute(scrollPositions[routeKey()] || 0);
  }
  function workspaceAction(a) {
    if (!a) return false;
    const [cmd, arg] = a.split(':');
    if (cmd === 'gradesfor') {
      scoreView.query = '';
      ui.expanded = arg;
      changeStudyTab('scores');
      document.querySelector('[data-sub="' + arg + '"]')?.scrollIntoView({ block: 'center' });
      return true;
    }
    if (cmd === 'pickmonth') {
      monthOpen = !monthOpen;
      monthOffset = 0;
      const layout = document.querySelector('.ws-schedule-layout');
      layout.classList.toggle('month-open', monthOpen);
      layout.querySelector('.month-picker')?.remove();
      if (monthOpen) layout.insertAdjacentHTML('afterbegin', monthPicker());
      document.querySelector('.month-toggle').setAttribute('aria-expanded', String(monthOpen));
      return true;
    }
    if (cmd === 'flipmonth') {
      monthOffset += Number(arg);
      const old = document.querySelector('.month-picker');
      if (old) {
        old.outerHTML = monthPicker();
        document.querySelector('[data-action="flipmonth:' + arg + '"]')?.focus({ preventScroll: true });
      }
      return true;
    }
    if (cmd === 'pickday') {
      monthOpen = false;
      ui.week = null;
      action('date:' + arg);
      return true;
    }
    if (cmd === 'wsmode' && ['day', 'week', 'session'].includes(arg)) {
      scheduleView = arg;
      renderPreservingPosition();
      reveal('.ws-content');
      return true;
    }
    if (cmd === 'wsday') {
      scheduleView = 'day';
      action('date:' + arg);
      return true;
    }
    if (cmd === 'hubnext') {
      ui.week = null;
      changePage('schedule');
      scheduleView = 'day';
      action('date:' + arg);
      return true;
    }
    if (cmd === 'hubmetric' && /^[0-2]$/.test(arg)) {
      subjectMetric = Number(arg);
      const card = document.querySelector('.hub-summary');
      if (card) {
        const values = [
          total(ui.subject),
          data.tasks.filter((t) => t.sub === ui.subject && !done(t)).length,
          data.tasks.filter((t) => t.sub === ui.subject && done(t)).length,
        ];
        card.querySelector('.hub-number').textContent = values[subjectMetric];
        card.querySelector('small').textContent = [
          'Набрано баллов',
          'Активных заданий',
          'Выполненных заданий',
        ][subjectMetric];
        card.querySelector('.hub-segment').style.setProperty('--hub-index', subjectMetric);
        card
          .querySelectorAll('.hub-segment button')
          .forEach((b, i) => b.setAttribute('aria-pressed', String(i === subjectMetric)));
      }
      return true;
    }
    if (
      cmd === 'wstab' &&
      ['overview', 'grades', 'tasks', 'controls', 'files', 'notes', 'teachers', 'classes'].includes(arg)
    ) {
      subjectTab = arg;
      render();
      pageScroller().scrollTo(0, 0);
      document
        .querySelector('.ws-subject-tabs .ws-active')
        ?.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'instant' });
      return true;
    }
    if (cmd === 'wstask') {
      action('sheet:task');
      const f = document.querySelector('#editor [name=sub]');
      if (f) f.value = ui.subject;
      return true;
    }
    if (cmd === 'wsexam') {
      action('sheet:exam');
      const f = document.querySelector('#editor [name=subject]');
      if (f) f.value = S[ui.subject];
      return true;
    }
    if (cmd === 'wsquestion') {
      qFilter.sub = ui.subject;
      action('sheet:question');
      return true;
    }
    if (cmd === 'wsfolder') {
      const f = prompt('Название папки')?.trim();
      if (f && f.length <= 80 && !Object.hasOwn(Object.prototype, f) && f !== 'prototype') {
        const all = read('bm41_folders', {});
        all[ui.subject] ??= {};
        all[ui.subject][f] ??= [];
        put('bm41_folders', all);
        renderPreservingPosition();
      }
      return true;
    }
    return false;
  }

  function smartDialog(title, html, handler) {
    ensureBack();
    document.getElementById('bm52-dialog')?.remove();
    const d = document.createElement('dialog');
    d.id = 'bm52-dialog';
    d.className = 'smart-dialog';
    d.innerHTML = `<div class="smart-head"><h2>${e(title)}</h2><button type="button" data-smart-close aria-label="Закрыть">×</button></div>${html}`;
    document.body.append(d);
    d.addEventListener('close', () => d.remove());
    d.querySelector('[data-smart-close]').onclick = () => d.close();
    d.addEventListener('submit', (ev) => {
      ev.preventDefault();
      handler?.(Object.fromEntries(new FormData(ev.target)), ev.target, d);
    });
    d.showModal();
    return d;
  }
  function smartOptions(k) {
    return Object.entries(S)
      .map(([id, n]) => `<option value="${e(id)}" ${id === k ? 'selected' : ''}>${e(n)}</option>`)
      .join('');
  }
  // Only the explicit composer command path calls this. Model replies, attachments and chat history
  // cannot invoke it. Apply a single patch through BMStore; inverse patches never replace a section.
  const AURA_UNDO = 'bm80_command_undo';
  function auraAction(x){
    if(stale || store.corrupt.size) throw Error('Данные изменились или не читаются. Обнови страницу перед правкой.');
    const rules=read('bm52_rules',[]), last=read(AURA_UNDO,null);
    const stamp=()=>crypto.randomUUID();
    const equal=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
    const fail=(message)=>({message});
    const saveUndo=(u,extra={})=>persist({...extra,[AURA_UNDO]:u?JSON.stringify(u):null});
    if(x.op==='undo'){
      if(!last || (x.id && x.id!==last.token))return fail('Эту правку уже нельзя отменить. Доступна только последняя команда AURA.');
      const {kind,key,id,before,after,field}=last;
      if(kind==='rule'){
        const current=rules.find(r=>r.id===id);
        if(!equal(current,after) || rules.some(r=>r.slot==='rule:'+id))return fail('Расписание уже меняли после этой команды. Проверь историю изменений.');
        saveUndo(null,{bm52_rules:JSON.stringify(rules.filter(r=>r.id!==id))});
      }else if(['scores','tasks'].includes(key)){
        const rows=data[key], row=rows.find(r=>String(r.id)===String(id));
        if(!row)return fail('Запись уже удалена или изменена. Ничего не отменено.');
        if(kind==='insert'){
          if(!equal(row,after))return fail('Запись уже изменили вручную. Ничего не отменено.');
          data[key]=rows.filter(r=>r!==row);
        }else if((key==='scores'&&field==='value'||key==='tasks'&&['date','status'].includes(field))&&equal(row[field],after)){
          row[field]=before;
        }else return fail('Запись уже поменяли после команды. Ничего не отменено.');
        saveUndo(null);
      }else return fail('Нет доступной правки для отмены.');
      return {message:'Последняя правка AURA отменена.',undone:last.token};
    }
    const result=(message,u,extra)=>{const token=stamp();saveUndo({...u,token},extra);return {message,undo:token};};
    const insert=(key,row,message)=>{
      data[key].push(row);
      return result(message,{kind:'insert',key,id:row.id,after:row});
    };
    const field=(key,row,k,v,message)=>{
      if(equal(row[k],v))return fail('Уже так. Ничего не изменилось.');
      const before=row[k]??'';
      row[k]=v;
      return result(message,{kind:'field',key,id:row.id,field:k,before,after:v});
    };
    if(x.op==='score'){
      if(!Object.hasOwn(S,x.sub)||!['add','subtract','set'].includes(x.mode)||!Number.isFinite(x.value)||x.value<0||x.value>100)
        return fail('Проверь предмет и число баллов.');
      const label=S[x.sub];
      if(x.module==null){
        if(x.mode!=='add'||!x.value)return fail('Укажи существующий модуль.');
        const id=stamp(), row={id,sub:x.sub,name:'Доп. баллы · AURA',value:x.value};
        return insert('scores',row,label+': +'+x.value+' балл. отдельной строкой. Итого '+(Math.round((total(x.sub)+x.value)*100)/100)+' балл.');
      }
      const matches=data.scores.filter(r=>r.sub===x.sub&&r.name.trim().toLowerCase()==='модуль '+x.module);
      if(matches.length!==1)return fail('Не вижу ровно один «Модуль '+x.module+'» у предмета «'+label+'». Проверь номер.');
      const row=matches[0], old=Number(row.value);
      const value=Math.round((x.mode==='set'?x.value:old+(x.mode==='add'?1:-1)*x.value)*100)/100;
      if(value<0||value>100)return fail('В модуле получится меньше 0 или больше 100 баллов. Ничего не меняю.');
      return field('scores',row,'value',value,label+' · '+row.name+': '+old+' → '+value+' балл.');
    }
    if(x.op==='taskAdd'){
      const {sub,title,date,category,note}=x.task;
      if(!Object.hasOwn(S,sub)||!title||title.length>140)return fail('Проверь название и предмет.');
      if(data.tasks.some(r=>r.sub===sub&&r.title.toLowerCase()===title.toLowerCase()&&r.date===date&&!done(r)))
        return fail('Такое открытое задание уже есть. Дубликат не добавлен.');
      return insert('tasks',{id:stamp(),sub,title,date,category,note:category+(note?' · '+note:''),status:'Не начато',photos:[]},
        'Добавлено: «'+title+'» · '+S[sub]+(date?' · срок '+date:' · без срока')+'.');
    }
    if(x.op==='taskDone'||x.op==='taskDate'){
      const norm=t=>t.toLowerCase().replace(/ё/g,'е').replace(/\s+/g,' ').trim();
      const matches=data.tasks.filter(r=>(!x.sub||r.sub===x.sub)&&norm(r.title)===norm(x.title));
      if(matches.length!==1)return fail(matches.length?'Есть несколько заданий с таким названием. Укажи ещё и предмет.':'Не нашёл задание «'+x.title+'». Напиши название как в списке.');
      const row=matches[0];
      if(done(row))return fail('Это задание уже завершено. Ничего не изменилось.');
      if(x.op==='taskDone')return field('tasks',row,'status','Готово','«'+row.title+'» отмечено готовым.');
      return field('tasks',row,'date',x.date,'Новый срок «'+row.title+'»: '+x.date+'.');
    }
    if(!['lessonAdd','lessonRemove','lessonMove'].includes(x.op)||!Object.hasOwn(S,x.sub))
      return fail('Команда не поддерживается.');
    const from=new Date(x.date+'T12:00:00'), dest=new Date((x.to||x.date)+'T12:00:00');
    if(!Number.isFinite(+from)||!Number.isFinite(+dest)||dateISO(from)!==x.date||x.to&&dateISO(dest)!==x.to)
      return fail('Проверь дату пары.');
    const id=stamp(), p=parity(from), target=x.to||x.date, label=S[x.sub];
    const overlaps=(rows,l)=>rows.some(r=>r.start<l.end&&r.end>l.start);
    const exact=/^(?:[01]\d|2[0-3]):[0-5]\d$/;
    const legal=l=>exact.test(l.start)&&exact.test(l.end)&&l.end>l.start;
    const timeStr=n=>Number.isInteger(n)&&n>=0&&n<1440?
      String(Math.floor(n/60)).padStart(2,'0')+':'+String(n%60).padStart(2,'0'):'';
    const current=lessons(from,p,rules);
    const base={ id,from:x.date,to:x.date,day:from.getDay(),parity:p,created:new Date().toISOString() };
    let rule, message;
    if(x.op==='lessonAdd'){
      const l={sub:x.sub,start:x.start,end:x.end,kind:x.kind,room:x.room,teacher:'',building:''};
      if(!legal(l)||overlaps(current,l))return fail('Время некорректно или накладывается на другую пару.');
      rule={...base,kind:'add',lesson:l};
      message='Добавлена пара: '+label+' · '+target+' · '+l.start+'–'+l.end+'.';
    }else{
      const matches=current.filter(l=>l.sub===x.sub&&(!x.at||l.start===x.at));
      if(matches.length!==1)return fail(matches.length?'Есть несколько пар. Укажи время начала нужной: '+matches.map(l=>l.start).join(', ')+'.':'Не нашёл эту пару на '+x.date+'. Проверь дату и предмет.');
      const l=matches[0], key={slot:l._slot,sub:l.sub,originalStart:l.start};
      if(x.op==='lessonRemove'){
        rule={...base,...key,kind:'delete'};
        message='Убрана одна пара: '+label+' · '+x.date+' · '+l.start+'–'+l.end+'.';
      }else{
        const start=x.start||l.start, end=x.end||(x.start?timeStr(minutes(start)+minutes(l.end)-minutes(l.start)):l.end);
        if(target===x.date&&start===l.start&&end===l.end)return fail('Пара уже стоит на это время.');
        const {_slot,...old}=l, next={...old,start,end};
        const others=lessons(dest,parity(dest),rules).filter(r=>target!==x.date||r._slot!==_slot);
        if(!legal(next)||overlaps(others,next))return fail('Новое время пересекается с другой парой или выходит за пределы дня.');
        rule={...base,...key,kind:target===x.date?'edit':'move',destination:target,destinationParity:parity(dest),lesson:next};
        message='Перенесена пара: '+label+' · '+target+' · '+start+'–'+end+'.';
      }
    }
    const next=[...rules,rule];
    const applied=lessons(dest,parity(dest),next);
    if(rule.kind!=='delete'){
      const slot=rule.kind==='edit'?rule.slot:'rule:'+id;
      if(!applied.some(l=>l._slot===slot&&l.start===rule.lesson.start&&l.end===rule.lesson.end))
        return fail('На эту дату действует отмена занятий или завершение дисциплины. Ничего не изменилось.');
    }
    return result(message,{kind:'rule',id,after:rule},{bm52_rules:JSON.stringify(next)});
  }

  function smartSave(r, d) {
    const rules = read('bm52_rules', []);
    put('bm52_rules', [
      ...rules,
      {
        ...r,
        id: Date.now().toString(36) + Math.random().toString(36).slice(2),
        created: new Date().toISOString(),
      },
    ]);
    d?.close();
    renderPreservingPosition();
    toast('Расписание обновлено');
  }
  function smartEdit(index, adding = false) {
    const date = dateISO(ui.date),
      p = ui.week ?? parity(ui.date),
      arr = lessons(ui.date, p),
      l = adding ? {} : arr[index];
    if (p !== parity(ui.date)) return toast('Для редактирования выбери дату нужной учебной недели');
    if (!l) return toast('Нет пары для изменения');
    if (
      adding &&
      read('bm52_rules', []).some((r) => r.kind === 'holiday' && r.from <= date && (!r.to || date <= r.to))
    )
      return toast('Сначала отмени неучебный период в истории расписания');
    const d = smartDialog(
      adding ? 'Новая пара' : 'Изменение пары',
      `<form class="smart-form"><p class="sub">${e(date)} · ${p === 0 ? 'ЧС' : 'ЗН'}</p>${adding ? '' : `<label>Действие<select name="operation"><option value="edit">Изменить</option><option value="delete">Удалить</option><option value="move">Перенести на другую дату</option></select></label>`}<label>Предмет<select name="sub">${smartOptions(l.sub)}</select></label><div class="smart-pair"><label>Начало<input type="time" name="start" value="${e(l.start || '08:30')}" required></label><label>Конец<input type="time" name="end" value="${e(l.end || '10:00')}" required></label></div><label>Тип занятия<input name="kind" value="${e(l.kind || 'Семинар')}"></label><label>Аудитория<input name="room" value="${e(l.room || '')}"></label><label>Преподаватель<input name="teacher" value="${e(l.teacher || '')}"></label><label>Действие распространяется на<select name="scope"><option value="once">Только выбранная дата</option><option value="same">Этот день недели · ${p === 0 ? 'ЧС' : 'ЗН'} · с выбранной даты</option><option value="both">Этот день недели · обе недели · с выбранной даты</option></select></label><label>Последний день действия (необязательно)<input type="date" name="until" min="${date}"></label><label>Новая дата (только перенос)<input type="date" name="destination"></label><button type="submit" class="btn primary">Сохранить</button></form>`,
      (v, form, dlg) => {
        v.scope = v.scope || 'once';
        const kind = adding ? 'add' : v.operation;
        if (kind !== 'delete' && (!v.start || !v.end || minutes(v.end) <= minutes(v.start)))
          return toast('Конец пары должен быть позже начала');
        if (v.until && v.until < date) return toast('Проверь конечную дату');
        const lesson = {
          sub: v.sub,
          start: v.start,
          end: v.end,
          room: v.room,
          teacher: v.teacher,
          kind: v.kind,
          building: l.building || '',
        };
        const rule = {
          kind,
          from: date,
          to: v.scope === 'once' ? date : v.until || null,
          day: ui.date.getDay(),
          parity: v.scope === 'both' ? null : p,
          slot: l._slot,
          sub: l.sub,
          originalStart: l.start,
          matchBoth: v.scope === 'both' && !adding,
          lesson,
        };
        if (kind === 'move') {
          if (v.scope !== 'once' || !v.destination || v.destination === date)
            return toast('Для переноса выбери другую дату и режим одной пары');
          rule.destination = v.destination;
          rule.destinationParity = parity(new Date(v.destination + 'T12:00:00'));
          rule.parity = p;
          rule.to = date;
        }
        if (
          kind === 'move' &&
          read('bm52_rules', []).some(
            (r) => r.kind === 'holiday' && r.from <= v.destination && (!r.to || v.destination <= r.to),
          )
        )
          return toast('На эту дату назначен неучебный период');
        if (kind === 'delete' && !confirm('Удалить занятия в указанном диапазоне?')) return;
        smartSave(rule, dlg);
      },
    );
    // Keep unrelated controls visible but disabled according to operation.
    const form = d.querySelector('form'),
      refresh = () => {
        const op = form.elements.operation?.value || 'add';
        form.elements.destination.disabled = op !== 'move';
        form.elements.scope.disabled = op === 'move';
        if (op === 'move') form.elements.scope.value = 'once';
        form.elements.until.disabled = form.elements.scope.value === 'once';
      };
    form.addEventListener('change', refresh);
    refresh();
  }
  function smartAction(a) {
    if (a === 'sheet:lesson') {
      smartEdit(0, true);
      return true;
    }
    if (a === 'sheet:change') {
      const rows = lessons(ui.date, ui.week ?? parity(ui.date));
      if (!rows.length) {
        toast('Нет пар');
        return true;
      }
      const d = smartDialog(
        'Выбери пару',
        `<div class="smart-list">${rows.map((l, i) => `<button class="btn" type="button" data-smart-index="${i}">${e(l.start + ' · ' + (S[l.sub] || l.sub))}</button>`).join('')}</div>`,
      );
      d.querySelectorAll('[data-smart-index]').forEach(
        (b) =>
          (b.onclick = () => {
            const i = Number(b.dataset.smartIndex);
            d.close();
            smartEdit(i);
          }),
      );
      return true;
    }
    if (!a?.startsWith('smart:')) return false;
    const [, cmd, arg] = a.split(':');
    if (cmd === 'edit') {
      smartEdit(Number(arg));
      return true;
    }
    if (cmd === 'holiday' || cmd === 'finish') {
      const date = dateISO(ui.page === 'schedule' ? ui.date : today()),
        finish = cmd === 'finish';
      smartDialog(
        finish ? 'Завершить занятия по дисциплине' : 'Неучебный период',
        `<form class="smart-form">${finish ? `<label>Дисциплина<select name="sub">${smartOptions(arg)}</select></label>` : ''}<label>С даты<input type="date" name="from" value="${date}" required></label>${finish ? '' : '<label>По дату<input type="date" name="to" value="' + date + '" required></label><label>Причина<input name="reason" placeholder="Подтверждённый праздник или выходной"></label>'}<p class="sub">${finish ? 'Все занятия с указанной даты будут скрыты. Оценки и прошедшие занятия сохраняются.' : 'Укажи только подтверждённые неучебные дни. Автоматического календаря вуза нет.'}</p><button class="btn primary" type="submit">Подтвердить</button></form>`,
        (v, f, d) => {
          if (v.to && v.to < v.from) return toast('Проверь даты');
          smartSave({ kind: cmd, from: v.from, to: v.to || null, sub: v.sub, reason: v.reason }, d);
        },
      );
      return true;
    }
    if (cmd === 'history') {
      const rules = read('bm52_rules', []),
        names = {
          add: 'Добавление',
          edit: 'Изменение',
          delete: 'Удаление',
          move: 'Перенос',
          finish: 'Завершение занятий',
          holiday: 'Неучебный период',
        };
      const d = smartDialog(
        'История расписания',
        `<p class="sub">Отмена правила может повлиять на последующие изменения. Старые ручные правки 5.1 сохраняются отдельно.</p><div class="smart-list">${
          rules
            .slice()
            .reverse()
            .map(
              (r) =>
                `<div class="ws-row"><span><strong>${e(names[r.kind] || r.kind)} · ${e(S[r.lesson?.sub || r.sub] || r.reason || 'Расписание')}</strong><small>${e(r.from)}${r.to ? ' — ' + e(r.to) : ' · без срока'}${r.destination ? ' → ' + e(r.destination) : ''}</small></span><button class="btn" data-smart-undo="${e(r.id)}">Отменить</button></div>`,
            )
            .join('') || '<p>Новых изменений нет</p>'
        }</div><button class="btn" data-smart-reset>Восстановить исходное расписание</button>${read('bm52_schedule_reset_backup', null) ? '<button class="btn" data-smart-recover>Отменить последний сброс</button>' : ''}`,
      );
      d.querySelectorAll('[data-smart-undo]').forEach(
        (b) =>
          (b.onclick = () => {
            if (!confirm('Отменить это изменение?')) return;
            put(
              'bm52_rules',
              rules.filter((r) => String(r.id) !== b.dataset.smartUndo),
            );
            d.close();
            renderPreservingPosition();
            action('smart:history');
          }),
      );
      const recover = d.querySelector('[data-smart-recover]');
      if (recover)
        recover.onclick = () => {
          if (!confirm('Заменить текущие правки сохранёнными до сброса?')) return;
          const b = read('bm52_schedule_reset_backup', null);
          if (!b) return;
          data.changes = b.changes;
          customLessons = b.customLessons;
          persist({ bm52_rules: JSON.stringify(b.rules), bm52_schedule_reset_backup: null });
          d.close();
          renderPreservingPosition();
        };
      d.querySelector('[data-smart-reset]').onclick = () => {
        if (!confirm('Сбросить ВСЕ ручные правки расписания, включая старые? Оценки и задания не изменятся.'))
          return;
        const backup = { rules, changes: data.changes, customLessons };
        data.changes = [];
        customLessons = [];
        persist({ bm52_schedule_reset_backup: JSON.stringify(backup), bm52_rules: '[]' });
        d.close();
        renderPreservingPosition();
        toast('Исходное расписание восстановлено');
      };
      return true;
    }
    if (cmd === 'calculator') {
      const d = smartDialog(
        'Калькулятор баллов',
        `<form class="smart-form"><label>Дисциплина<select name="sub">${smartOptions(arg)}</select></label><label>Уже набрано<input type="number" name="current" min="0" step="any" value="${total(arg || Object.keys(S)[0])}" required></label><label>Целевой балл (укажи по правилам предмета)<input type="number" name="target" min="0" step="any" required></label><label>Максимум оставшихся баллов (необязательно)<input type="number" name="remaining" min="0" step="any"></label><button class="btn primary" type="submit">Рассчитать</button><output class="smart-result"></output></form>`,
        (v, f) => {
          const gap = Math.max(0, Number(v.target) - Number(v.current));
          f.querySelector('output').textContent =
            `Необходимо набрать: ${Number(gap.toFixed(2))} б.${v.remaining !== '' && gap > Number(v.remaining) ? ' · Цель недостижима при указанном остатке.' : ''}`;
        },
      );
      d.querySelector('[name=sub]').onchange = (ev) =>
        (d.querySelector('[name=current]').value = total(ev.target.value));
      return true;
    }
    if (cmd === 'readiness') {
      smartDialog(
        'Готовность к сессии',
        `<p class="sub">Прогресс по базе экзаменационных вопросов, а не прогноз оценки.</p>${Object.entries(S)
          .map(([k, n]) => {
            const qs = examQuestions.filter((q) => q.sub === k),
              count = qs.filter((q) => q.done).length;
            return `<div class="smart-progress"><strong>${e(n)}</strong><small>${qs.length ? count + ' из ' + qs.length : 'Нет вопросов'}</small>${qs.length ? `<progress max="${qs.length}" value="${count}"></progress>` : ''}</div>`;
          })
          .join('')}`,
      );
      return true;
    }
    if (cmd === 'tickets') {
      const d = smartDialog(
        'Тренажёр билетов',
        `<form class="smart-form"><label>Дисциплина<select name="sub">${smartOptions(arg)}</select></label><label>Вопросов в билете<input type="number" name="count" value="3" min="1" max="10" required></label><button class="btn primary">Случайный билет</button><div class="smart-ticket"></div></form>`,
        (v, f) => {
          const pool = examQuestions.filter((q) => q.sub === v.sub).slice();
          const chosen = [];
          while (pool.length && chosen.length < Number(v.count))
            chosen.push(pool.splice(Math.floor(Math.random() * pool.length), 1)[0]);
          f.querySelector('.smart-ticket').innerHTML =
            chosen
              .map(
                (q, i) =>
                  `<details><summary>${i + 1}. ${e(q.text)}</summary><p>${e(q.answer || 'Ответ ещё не добавлен')}</p></details>`,
              )
              .join('') || '<p>Добавь вопросы в базу предмета.</p>';
        },
      );
      return true;
    }
    if (cmd === 'debts') {
      const debts = data.tasks.filter((t) => !done(t) && t.date && t.date < dateISO(today()));
      const d = smartDialog(
        'Учебные долги',
        `<p class="sub">Просроченные активные задания. Это не официальный список задолженностей МГТУ.</p>${debts.map((t) => `<div class="ws-row"><span><strong>${e(t.title)}</strong><small>${e(S[t.sub] || t.sub)} · ${e(t.date)}</small></span><button class="btn" data-smart-task="${e(t.id)}">Открыть</button></div>`).join('') || '<p>Просроченных заданий нет</p>'}`,
      );
      d.querySelectorAll('[data-smart-task]').forEach(
        (b) =>
          (b.onclick = () => {
            d.close();
            action('taskedit:' + b.dataset.smartTask);
          }),
      );
      return true;
    }
    if (cmd === 'status') {
      const status = read('bm52_status', {});
      const d = smartDialog(
        'Статусы дисциплин',
        `<form class="smart-form">${Object.entries(S)
          .filter(([k]) => !arg || arg === k)
          .map(
            ([k, n]) =>
              `<label>${e(n)}<select name="${e(k)}">${['Изучается', 'Зачтена', 'Завершена', 'Экзамен сдан'].map((x) => `<option ${status[k] === x ? 'selected' : ''}>${x}</option>`).join('')}</select></label>`,
          )
          .join(
            '',
          )}<p class="sub">Статус отражает результат. Чтобы убрать будущие пары, отдельно используй «Завершить занятия».</p><button class="btn primary">Сохранить</button></form><button class="btn" data-smart-finish>Завершить занятия</button>`,
        (v, f, dlg) => {
          put('bm52_status', { ...status, ...v });
          dlg.close();
          renderPreservingPosition();
          toast('Статусы сохранены');
        },
      );
      d.querySelector('[data-smart-finish]').onclick = () => {
        d.close();
        action('smart:finish' + (arg ? ':' + arg : ''));
      };
      return true;
    }
    if (cmd === 'notices') {
      smartDialog(
        'Журнал уведомлений',
        `<p class="sub">Записи о напоминаниях, сформированных при открытом приложении.</p>${
          read('bm52_notices', [])
            .map(
              (x) =>
                `<div class="smart-progress"><strong>${e(x.title)}</strong><small>${e(x.body)} · ${e(new Date(x.at).toLocaleString('ru-RU'))}</small></div>`,
            )
            .join('') || '<p>Уведомлений пока нет</p>'
        }`,
      );
      return true;
    }
    return false;
  }

  function reveal(selector, x = 0) {
    const target = document.querySelector(selector);
    if (!target || !target.animate || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    target
      .getAnimations()
      .filter((motion) => motion.id === 'reveal')
      .forEach((motion) => motion.cancel());
    target.animate(
      [
        { opacity: 0.55, translate: x ? x + 'px 0' : '0 6px' },
        { opacity: 1, translate: '0 0' },
      ],
      { id: 'reveal', duration: 230, easing: 'cubic-bezier(.18,.75,.22,1)' },
    );
  }
  function action(a, swiping = false) {
    if (a === 'remote-copy') {
      const raw = localStorage.getItem('bm70_remote_conflict');
      if (!raw) return toast('Копии пока нет');
      try {
        backup(store.validate(JSON.parse(raw).storage));
      } catch {
        toast('Не удалось прочитать копию');
      }
      return;
    }
    if (a?.startsWith('recovery:')) {
      BMStore.checkpoint(null, a.split(':')[1])
        .then((x) => (x ? backup(x.storage) : toast('Копии пока нет')))
        .catch(() => toast('Хранилище недоступно'));
      return;
    }
    if (a === 'passopen') {
      ensureBack();
      BMPass.open();
      return;
    }
    if (a !== 'dockquick') document.querySelector('.dock-quick')?.remove();
    if (a?.startsWith('dock:')) {
      dockRoute(a.slice(5));
      return;
    }
    if (a?.startsWith('dockmode:')) {
      dockMode = a.slice(9);
      put('bm61_mode', dockMode);
      closeFlowMenu();
      changePage(dockMode === 'study' ? 'study' : 'home');
      return;
    }
    if (a === 'flowmenu') {
      const m = document.querySelector('.flow-mode-menu');
      if (m) {
        m.hidden = !m.hidden;
        document.querySelector('.pure-menu-button')?.setAttribute('aria-expanded', String(!m.hidden));
      }
      return;
    }
    if (a?.startsWith('flowsettings:')) {
      settingsCategory = a.slice(13);
      render();
      pageScroller().scrollTo(0, 0);
      return;
    }
    if (a?.startsWith('flowweek:')) {
      const [date, i] = a.slice(9).split(':');
      ui.date = new Date(date + 'T12:00:00');
      render();
      flowLesson(Number(i));
      return;
    }
    if (a?.startsWith('flowlesson:')) {
      flowLesson(Number(a.slice(11)));
      return;
    }
    if (a?.startsWith('flowedit:')) {
      const [i, op] = a.slice(9).split(':');
      document.getElementById('bm52-dialog')?.remove();
      smartEdit(Number(i));
      const f = document.querySelector('#bm52-dialog form');
      if (f && op) {
        f.elements.operation.value = op;
        f.elements.operation.dispatchEvent(new Event('change', { bubbles: true }));
      }
      return;
    }
    if (a === 'dockexpand') {
      window.dispatchEvent(new Event('baumanka:navigation'));
      return;
    }
    if (a === 'dockquick') {
      window.dispatchEvent(new Event('baumanka:navigation'));
      const old = document.querySelector('.dock-quick');
      if (old) {
        old.remove();
        return;
      }
      const items =
        dockMode === 'study'
          ? [
              ['Тренажёр билетов', 'smart:tickets'],
              ['Дисциплины', 'study:subjects'],
              ['Добавить вопрос', 'sheet:question'],
            ]
          : [
              ['Добавить задание', 'sheet:task'],
              ['Управление расписанием', 'page:schedule'],
              ['Заметки', 'study:notes'],
            ];
      document
        .getElementById('nova-nav')
        .insertAdjacentHTML(
          'afterbegin',
          '<div class="dock-quick">' + items.map(([label, act]) => btn(label, act)).join('') + '</div>',
        );
      return;
    }
    document.querySelector('.dock-quick')?.remove();
    if (a === 'hororefresh') {
      const d = dateISO(today()),
        old = read('bm60_horo', {});
      const offset = ((old.date === d ? Number(old.offset) || 0 : 0) + 1) % 180;
      put('bm60_horo', { date: d, offset });
      const message = document.querySelector('.horoscope-message');
      if (message) {
        message.textContent = dailyHoroscope(fun.sign, today(), offset);
        if (!matchMedia('(prefers-reduced-motion:reduce)').matches) {
          message.getAnimations().forEach((x) => x.cancel());
          message.animate(
            [
              { opacity: 0.25, translate: '0 4px' },
              { opacity: 1, translate: '0 0' },
            ],
            { duration: 215, easing: 'ease-out' },
          );
        }
      }
      return;
    }
    if (a === 'cloudsettings') {
      cloudDialog();
      return;
    }
    if (smartAction(a)) return;
    if (a?.startsWith('due:')) {
      taskView.period = a.slice(4);
      taskLimit = 50;
      document
        .querySelectorAll('.due-picks button')
        .forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.action === a)));
      refreshTaskResults();
      reveal('#task-results');
      return;
    }
    if (a === 'taskmore') {
      taskLimit += 50;
      refreshTaskResults();
      return;
    }
    if (a === 'taskclear') {
      Object.assign(taskView, { period: 'any', query: '', subject: 'all', sort: 'date' });
      taskLimit = 50;
      renderPreservingPosition();
      return;
    }
    if (a === 'tasktools') {
      taskView.tools = !taskView.tools;
      const box = document.querySelector('.task-filters');
      box.hidden = !taskView.tools;
      document.querySelector('[data-action=tasktools]').setAttribute('aria-expanded', String(taskView.tools));
      if (taskView.tools) box.querySelector('input').focus();
      return;
    }
    if (compactAction(a)) return;
    if (workspaceAction(a)) return;
    if (a === 'bentoedit') {
      if (isExamMode() && !bentoEditMode) return toast('Сначала выключи экзаменационный режим');
      bentoEditMode = !bentoEditMode;
      if (bentoEditMode && ui.page !== 'home') {
        changePage('home');
      } else {
        renderPreservingPosition();
      }
      return;
    }
    if (a === 'bentoreset') {
      if (!confirm('Сбросить порядок виджетов?')) return;
      store.raw(bentoLayoutKey, null);
      renderPreservingPosition();
      return;
    }
    if (!a) return;
    let [cmd, ...parts] = a.split(':'),
      arg = parts.join(':');
    if (cmd === 'back') goBack();
    else if (cmd === 'page') changePage(arg);
    else if (cmd === 'profile') changePage('profile');
    else if (cmd === 'study') changeStudyTab(arg);
    else if (cmd === 'subjects') changeStudyTab('subjects');
    else if (cmd === 'nachert') changePage('nachert');
    else if (cmd === 'expand') {
      ui.expanded = ui.expanded === arg ? null : arg;
      renderAnchored();
    } else if (cmd === 'sheet') {
      tempTaskPhotos = null;
      ui.sheet = arg;
      renderSheet();
    } else if (cmd === 'close') {
      if (!allowDismiss()) return;
      tempTaskPhotos = null;
      ui.sheet = null;
      renderSheet();
    } else if (cmd === 'subjectpage') {
      if (!S[arg]) return;
      rememberRoute();
      ui.subject = arg;
      subjectTab = 'overview';
      subjectMetric = 0;
      subjectBooks = [];
      changePage('subjectDetail', true);
      render();
      refreshSubjectBooks();
    } else if (cmd === 'subjecttasks') {
      Object.assign(taskView, { period: 'any', query: '', tools: true, subject: arg });
      taskView.tab = 'active';
      changePage('tasks');
    } else if (cmd === 'bookpick') {
      document.getElementById('subject-book-input')?.click();
    } else if (cmd === 'bookopen') {
      openSubjectBook(arg);
    } else if (cmd === 'bookdelete') {
      deleteSubjectBook(arg);
    } else if (cmd === 'subject') {
      ui.sheet = 'subject|' + arg;
      renderSheet();
    } else if (cmd === 'date') {
      monthOffset = 0;
      const before = ui.date;
      ui.date =
        arg === 'today'
          ? today()
          : /^-?\d+$/.test(arg)
            ? add(ui.date, Number(arg))
            : new Date(arg + 'T12:00:00');
      if (
        arg === 'today' ||
        (ui.week !== null &&
          dateISO(add(before, -((before.getDay() + 6) % 7))) !==
            dateISO(add(ui.date, -((ui.date.getDay() + 6) % 7))))
      )
        ui.week = null;
      render();
      if (!swiping) reveal('.v2-timeline', Math.sign(ui.date - before) * 13);
    } else if (cmd === 'week') {
      ui.week = (ui.week ?? parity(ui.date)) === 0 ? 1 : 0;
      render();
      reveal('.v2-timeline');
    } else if (cmd === 'month') {
      ui.calendar = new Date(ui.calendar.getFullYear(), ui.calendar.getMonth() + Number(arg), 1);
      render();
    } else if (cmd === 'select') {
      ui.selected = new Date(arg + 'T12:00:00');
      render();
    } else if (cmd === 'tasktab') {
      taskView.tab = arg;
      taskLimit = 50;
      renderPreservingPosition();
      reveal('#task-results');
    } else if (cmd === 'notedelete') {
      if (confirm('Удалить заметку?')) {
        notes = notes.filter((n) => String(n.id) !== arg);
        put('baumanka_notes_v19', notes);
        renderPreservingPosition();
      }
    } else if (cmd === 'focusstart') {
      focusUntil = Date.now() + (focusLeft || focus.duration * 60) * 1000;
      focusRunning = true;
      document.documentElement.dataset.focusing = 'true';
      renderPreservingPosition();
    } else if (cmd === 'focuspause') {
      focusLeft = Math.max(0, Math.ceil((focusUntil - Date.now()) / 1000));
      focusRunning = false;
      delete document.documentElement.dataset.focusing;
      renderPreservingPosition();
    } else if (cmd === 'focusreset') {
      focusRunning = false;
      delete document.documentElement.dataset.focusing;
      focusLeft = 0;
      renderPreservingPosition();
    } else if (cmd === 'tasktoggle') {
      let t = data.tasks.find((x) => String(x.id) === arg);
      if (t) {
        t.status = done(t) ? 'В процессе' : 'Готово';
        persist();
        if (ui.page === 'tasks' && !ui.sheet) {
          refreshTaskResults();
          const { count, due, late } = taskTotals();
          document.querySelector('.v2-segments .count').textContent = count;
          document
            .querySelectorAll('.due-picks strong')
            .forEach((el, i) => (el.textContent = [count, due, late][i]));
          const archive = document.querySelector('.archive-note');
          if (archive) archive.textContent = 'Выполнено · ' + (data.tasks.length - count);
        } else {
          ui.sheet = null;
          renderPreservingPosition();
        }
        toast('Статус сохранён');
      }
    } else if (cmd === 'taskedit') {
      tempTaskPhotos = null;
      ui.sheet = 'task|' + arg;
      renderSheet();
    } else if (cmd === 'examedit') {
      ui.sheet = 'exam|' + arg;
      renderSheet();
    } else if (cmd === 'taskdelete') {
      if (confirm('Удалить задание?')) {
        previousTask = data.tasks.find((x) => String(x.id) === arg);
        data.tasks = data.tasks.filter((x) => String(x.id) !== arg);
        persist();
        ui.sheet = null;
        render();
        showUndo();
      }
    } else if (cmd === 'examdelete') {
      if (confirm('Удалить экзамен?')) {
        data.exams = data.exams.filter((x) => String(x.id) !== arg);
        persist();
        ui.sheet = null;
        render();
      }
    } else if (cmd === 'scoreadd') {
      let [k, module] = arg.split(':');
      data.scores.push({
        id: Math.max(0, ...data.scores.map((s) => Number(s.id) || 0)) + 1,
        sub: k,
        name: 'Модуль ' + module,
        value: 0,
      });
      persist();
      renderAnchored();
      toast('Модуль добавлен');
    } else if (cmd === 'scoredelete') {
      if (confirm('Удалить результат?')) {
        data.scores = data.scores.filter((s) => String(s.id) !== arg);
        persist();
        renderAnchored();
      }
    } else if (cmd === 'prepadd') {
      let input = document.getElementById('prep-' + arg),
        v = input?.value.trim();
      if (v) {
        (data.prep[arg] ??= []).push({ title: v, done: false });
        persist();
        renderPreservingPosition();
      }
    } else if (cmd === 'prepdelete') {
      if (!confirm('Удалить тему подготовки?')) return;
      let i = arg.lastIndexOf(':'),
        id = arg.slice(0, i),
        index = Number(arg.slice(i + 1));
      data.prep[id]?.splice(index, 1);
      persist();
      render();
    } else if (cmd === 'lessondelete') {
      const i = Number(arg);
      if (Number.isInteger(i) && i >= 0 && i < customLessons.length && confirm('Удалить добавленную пару?')) {
        customLessons.splice(i, 1);
        persist();
        render();
      }
    } else if (cmd === 'removechange') {
      if (!confirm('Убрать изменение расписания?')) return;
      data.changes.splice(Number(arg), 1);
      persist();
      render();
    } else if (cmd === 'hamster') {
      store.raw('baumanka_fun_hamster_taps', String(fun.taps + 1));
      fun.taps++;
      let el = document.getElementById('hamster-score');
      if (el) el.textContent = fun.taps.toLocaleString('ru-RU');
      let h = document.getElementById('hamster-button');
      if (h) {
        if (!matchMedia('(prefers-reduced-motion:reduce)').matches) {
          h.getAnimations().forEach((x) => x.cancel());
          h.animate([{ transform: 'scale(.94)' }, { transform: 'scale(1)' }], {
            duration: 155,
            easing: 'ease-out',
          });
        }
      }
    } else if (cmd === 'hamsterskin') {
      const skin = hamsterSkins.find((s) => s.id === arg);
      if (!skin) return;
      store.raw(hamsterSkinKey, arg);
      const closet = document.querySelector('.hamster-wardrobe');
      if (!closet) renderPreservingPosition();
      else {
        closet.querySelector('.sub').textContent = 'Сейчас выбран · ' + skin.name;
        for (const b of closet.querySelectorAll('[data-action^="hamsterskin:"]')) {
          const equipped = b.dataset.action === 'hamsterskin:' + arg;
          if (b.disabled === equipped) continue;
          b.disabled = equipped;
          b.textContent = equipped ? 'Выбран' : 'Выбрать';
          b.closest('.hamster-skin-card').classList.toggle('equipped', equipped);
        }
      }
      toast('Скин «' + skin.name + '» выбран');
    } else if (cmd === 'hamsterreset') {
      if (confirm('Сбросить счётчик хомяка?')) {
        store.raw('baumanka_fun_hamster_taps', '0');
        fun.taps = 0;
        render();
      }
    } else if (cmd === 'zodiac') {
      fun.sign = arg;
      store.raw('baumanka_fun_sign', arg);
      render();
    } else if (cmd === 'theme') setTheme(arg);
    else if (cmd === 'autoseason') toggleAutoSeason();
    else if (cmd === 'quicktheme') {
      const cur = effectiveTheme();
      if (isAutoSeason()) {
        toggleAutoSeason();
      } else {
        setTheme(cur === 'mono-dark' ? 'mono-light' : cur === 'mono-light' ? 'mono-dark' : ['light', 'sand'].includes(cur) ? 'dark' : 'light');
      }
    } else if (cmd === 'wallpaper') document.getElementById('wallpaper-file')?.click();
    else if (cmd === 'wallpaperclear') {
      if (!confirm('Убрать выбранный фон?')) return;
      saveCustomTheme({ ...readCustomTheme(), wallpaper: '' });
      toast('Фон удалён');
    } else if (cmd === 'avatar') document.getElementById('avatar-file')?.click();
    else if (cmd === 'avatarclear') {
      if (!confirm('Удалить фотографию профиля?')) return;
      data.avatar = null;
      persist();
      render();
    } else if (cmd === 'backup') backup();
    else if (cmd === 'restore') document.getElementById('backup-file')?.click();
    else if (cmd === 'exammode') toggleExamMode();
    else if (cmd === 'togglenewyear') {
      put('bm513_newyear', !holidayEnabled());
      renderPreservingPosition();
    } else if (cmd === 'togglesnow') {
      put('baumanka_snow_v331', !snowEnabled());
      renderPreservingPosition();
    } else if (cmd === 'togglenotify') toggleNotify();
    else if (cmd === 'widgettoggle') toggleWidgetHidden(arg);
    else if (cmd === 'calfilter') {
      calFilter = arg;
      renderPreservingPosition();
    } else if (cmd === 'ctrlmonth') {
      controlsCal = new Date(controlsCal.getFullYear(), controlsCal.getMonth() + Number(arg), 1);
      render();
    } else if (cmd === 'ctrlselect') {
      controlsSelected = new Date(arg + 'T12:00:00');
      render();
    } else if (cmd === 'qtoggle') {
      const q = examQuestions.find((x) => String(x.id) === arg);
      if (q) {
        q.done = !q.done;
        put('baumanka_exam_questions_v33', examQuestions);
        renderPreservingPosition();
      }
    } else if (cmd === 'qedit') {
      ui.sheet = 'question|' + arg;
      renderSheet();
    } else if (cmd === 'qdelete') {
      if (confirm('Удалить вопрос?')) {
        examQuestions = examQuestions.filter((x) => String(x.id) !== arg);
        put('baumanka_exam_questions_v33', examQuestions);
        ui.sheet = null;
        render();
      }
    } else if (cmd === 'taskphotopick') {
      document.getElementById('task-photo-input')?.click();
    } else if (cmd === 'taskphotodel') {
      const form = document.getElementById('editor');
      if (form) form.dataset.dirty = '1';
      const idx = Number(arg);
      if (tempTaskPhotos === null) {
        const [, tid] = String(ui.sheet || '').split('|');
        const t = data.tasks.find((x) => String(x.id) === tid);
        tempTaskPhotos = [...(t?.photos || [])];
      }
      tempTaskPhotos.splice(idx, 1);
      updatePhotoThumbs();
    } else if (cmd === 'photoview') {
      ui.sheet = 'photoview|' + arg;
      renderSheet();
    } else if (cmd === 'quicktask') {
      tempTaskPhotos = [];
      ui.sheet = 'task';
      renderSheet();
      setTimeout(() => {
        const sel = document.querySelector('#editor select[name="sub"]');
        if (sel) sel.value = arg;
      }, 30);
    } else if (cmd === 'quickq') {
      qFilter.sub = arg;
      changeStudyTab('questions');
    }
  }
  function submitEditor(form) {
    if (form.dataset.attaching || !ui.sheet || !form.isConnected) return;
    let v = Object.fromEntries(new FormData(form).entries()),
      [kind, id] = ui.sheet.split('|');
    if (kind === 'task') {
      if (!v.title?.trim()) return toast('Введи название');
      let t = data.tasks.find((x) => String(x.id) === id);
      if (!t) {
        t = { id: Math.max(0, ...data.tasks.map((x) => Number(x.id) || 0)) + 1 };
        data.tasks.push(t);
      }
      Object.assign(t, {
        sub: v.sub,
        title: v.title.trim(),
        date: v.date,
        status: v.status,
        note: v.note,
        photos: tempTaskPhotos !== null ? tempTaskPhotos : t.photos || [],
      });
    } else if (kind === 'exam') {
      if (!v.subject?.trim()) return toast('Введи предмет');
      let x = data.exams.find((x) => String(x.id) === id);
      if (!x) {
        x = { id: 'exam_' + Date.now() };
        data.exams.push(x);
      }
      Object.assign(x, {
        subject: v.subject.trim(),
        type: v.type,
        date: v.date,
        time: v.time,
        room: v.room,
        status: v.status,
      });
    } else if (kind === 'question') {
      if (!v.text?.trim()) return toast('Введи текст вопроса');
      let q = examQuestions.find((x) => String(x.id) === id);
      if (!q) {
        q = { id: 'q_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6), done: false };
        examQuestions.push(q);
      }
      Object.assign(q, { sub: v.sub, text: v.text.trim(), answer: (v.answer || '').trim() });
      put('baumanka_exam_questions_v33', examQuestions);
    } else if (kind === 'name') data.name = v.name.trim().slice(0, 70) || 'Александр';
    persist();
    tempTaskPhotos = null;
    ui.sheet = null;
    render();
    toast('Сохранено');
  }
  function readCustomTheme() {
    try {
      const x = read('nova_custom_theme_v18', {});
      return {
        accent: /^#[0-9a-f]{6}$/i.test(x.accent) ? x.accent : '#74d7cf',
        opacity: Number.isFinite(+x.opacity) ? Math.max(65, Math.min(100, +x.opacity)) : 88,
        wallpaper:
          typeof x.wallpaper === 'string' && x.wallpaper.startsWith('data:image/') ? x.wallpaper : '',
      };
    } catch {
      return { accent: '#74d7cf', opacity: 88, wallpaper: '' };
    }
  }
  const autoSeasonKey = 'baumanka_auto_season_v32';
  const seasonLabels = { winter: 'Зима', spring: 'Весна', summer: 'Лето', autumn: 'Осень' };
  function getSeasonTheme(d = today()) {
    const m = d.getMonth();
    if (m === 11 || m <= 1) return 'winter';
    if (m <= 4) return 'spring';
    if (m <= 7) return 'summer';
    return 'autumn';
  }
  function isAutoSeason() {
    return localStorage.getItem(autoSeasonKey) === '1';
  }
  function effectiveTheme() {
    return isAutoSeason() ? getSeasonTheme() : localStorage.getItem('nova_theme') || 'mono-dark';
  }
  function toggleAutoSeason() {
    const next = !isAutoSeason();
    store.raw(autoSeasonKey, next ? '1' : '0');
    applyTheme(effectiveTheme());
    render();
    toast(next ? `Авто-сезон включён · ${seasonLabels[getSeasonTheme()]}` : 'Авто-сезон отключён');
  }
  function applyTheme(t) {
    const root = document.documentElement;
    const name = [
      'mono-dark',
      'mono-light',
      'aura-violet',
      'aura-solar',
      'aura-ocean',
      'aura-lime',
      'dark',
      'light',
      'alt',
      'custom',
      'system',
      'ocean',
      'rose',
      'forest',
      'sand',
      'ember',
      'mono',
      'gta6',
      'winter',
      'spring',
      'summer',
      'autumn',
    ].includes(t)
      ? t
      : 'dark';
    const current =
      name === 'system' ? (matchMedia('(prefers-color-scheme:light)').matches ? 'light' : 'dark') : name;
    if (root.dataset.theme === current && root.hasAttribute('data-backdrop') && current !== 'custom') {
      const visible = String(read('bm_theme_background', true));
      if (root.dataset.backdrop !== visible) root.dataset.backdrop = visible;
      return;
    }
    root.dataset.theme = current;
    root.dataset.backdrop = String(read('bm_theme_background', true));
    const c = readCustomTheme();
    root.style.setProperty('--custom-accent', c.accent);
    root.style.setProperty('--custom-opacity', String(c.opacity) + '%');
    root.style.setProperty('--custom-wallpaper', c.wallpaper ? 'url("' + c.wallpaper + '")' : 'none');
    document.querySelector('meta[name="theme-color"]').content =
      {
        'mono-dark': '#141517',
        'mono-light': '#f5f5f3',
        'aura-violet': '#0b0a10',
        'aura-solar': '#140e0d',
        'aura-lime': '#0d120e',
        'aura-ocean': '#090f19',
        light: '#f4f6fa',
        alt: '#1a1027',
        custom: '#102c32',
        ocean: '#091b30',
        rose: '#271321',
        forest: '#0b2119',
        sand: '#f4eddf',
        ember: '#281510',
        mono: '#111111',
        gta6: '#271b46',
        winter: '#081320',
        spring: '#0a1916',
        summer: '#0a1724',
        autumn: '#19110d',
        dark: '#0e1015',
      }[root.dataset.theme] || '#090d14';
  }
  function saveCustomTheme(v) {
    try {
      store.raw('nova_custom_theme_v18', JSON.stringify(v));
      applyTheme(effectiveTheme());
      updateLiveTimeline();
      if (ui.page === 'schedule') requestAnimationFrame(updateLiveTimeline);
    } catch {
      toast('Не хватает места для фона. Выбери изображение поменьше');
    }
  }
  function setTheme(t, keepAuto = false) {
    const wasAuto = isAutoSeason();
    store.commit({ nova_theme: t, ...(!keepAuto && wasAuto ? { [autoSeasonKey]: '0' } : {}) });
    applyTheme(effectiveTheme());
    document.documentElement.dataset.newyear = String(holidayEnabled());
    syncSnow();
    if (ui.page === 'settings' && !wasAuto && document.querySelector('.theme-choice')) {
      for (const b of document.querySelectorAll('.theme-choice')) {
        const selected = b.dataset.action === 'theme:' + t;
        b.classList.toggle('selected', selected);
        b.setAttribute('aria-pressed', String(selected));
      }
      const rail = document.getElementById('bm-desktop');
      if (rail) {
        const position = rail.scrollTop;
        rail.outerHTML = desktopNav();
        document.getElementById('bm-desktop').scrollTop = position;
        pureMenuSync();
        flowRail();
      }
    } else renderPreservingPosition();
    if (!keepAuto && wasAuto) toast('Авто-сезон отключён');
  }
  function backup(storage = userSnapshot()) {
    let blob = new Blob(
        [
          JSON.stringify(
            { format: 'moya-baumanka-backup', version: 1, created: new Date().toISOString(), storage },
            null,
            2,
          ),
        ],
        { type: 'application/json' },
      ),
      url = URL.createObjectURL(blob),
      a = document.createElement('a');
    a.href = url;
    a.download = 'moya-baumanka-backup-' + dateISO(today()) + '.json';
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
  }
  async function restore(file) {
    if (!file) return;
    if (file.size > 24e6) return toast('Файл больше 24 МБ');
    try {
      const o = JSON.parse(await file.text());
      if (o.format !== 'moya-baumanka-backup' || o.version !== 1) throw Error('Неверный формат');
      const next = store.validate(o.storage),
        list = Object.keys(next);
      if (!list.length) throw Error('Копия пуста');
      if (
        !confirm(
          'Заменить разделы из копии (' +
            list.length +
            ')? Остальные останутся без изменений. Перед импортом будет создана локальная копия.',
        )
      )
        return;
      const before = userSnapshot();
      await BMStore.checkpoint(before);
      if (stale || JSON.stringify(before) !== JSON.stringify(userSnapshot()))
        throw Error('Данные изменились во время импорта');
      store.apply(next, list);
      location.reload();
    } catch (err) {
      toast('Импорт остановлен. ' + err.message);
    } finally {
      const input = document.getElementById('backup-file');
      if (input) input.value = '';
    }
  }
  function weatherShort() {
    return ui.weather.match(/^-?\d+°/)?.[0] || '—';
  }
  async function weather() {
    const cacheKey = 'baumanka_weather_cache_v177';
    try {
      if (!navigator.onLine) throw Error();
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), 9000);
      let response;
      try {
        response = await fetch(
          'https://api.open-meteo.com/v1/forecast?latitude=55.7558&longitude=37.6173&current=temperature_2m,weather_code&timezone=Europe%2FMoscow',
          { cache: 'no-store', signal: ctrl.signal },
        );
      } finally {
        clearTimeout(timer);
      }
      if (!response.ok) throw Error('Weather HTTP ' + response.status);
      const j = await response.json();
      if (!Number.isFinite(j?.current?.temperature_2m)) throw Error('Invalid weather');
      ui.weather = Math.round(j.current.temperature_2m) + '° · Москва';
      ui.weatherCode = j.current.weather_code;
      try {
        localStorage.setItem(
          cacheKey,
          JSON.stringify({ label: ui.weather, code: ui.weatherCode, at: Date.now() }),
        );
      } catch {}
    } catch (err) {
      let cached = null;
      try {
        cached = JSON.parse(localStorage.getItem(cacheKey) || 'null');
      } catch {}
      ui.weather = typeof cached?.label === 'string' ? cached.label + ' · ранее' : 'Погода недоступна';
    }
    const chip = document.getElementById('nova-weather');
    if (chip) {
      chip.textContent = weatherShort();
      chip.parentElement.title = ui.weather;
    }
    const bchip = document.getElementById('bento-weather-text');
    if (bchip && bchip.textContent !== ui.weather) bchip.textContent = ui.weather;
  }

  document.addEventListener('click', (ev) => {
    let b = ev.target instanceof Element ? ev.target.closest('[data-action]') : null;
    if (!ev.target.closest?.('#nova-nav')) document.querySelector('.dock-quick')?.remove();
    if (!b) return;
    if (b.classList.contains('sheet-backdrop') && ev.target !== b) return;
    action(b.dataset.action);
  });
  document.addEventListener('submit', (ev) => {
    if (ev.target.id === 'ws-folder-form') {
      ev.preventDefault();
      const v = Object.fromEntries(new FormData(ev.target));
      const all = read('bm41_folders', {});
      const arr = all[ui.subject]?.[v.folder];
      if (Array.isArray(arr) && !arr.includes(v.file)) {
        arr.push(v.file);
        put('bm41_folders', all);
        renderPreservingPosition();
      }
      return;
    }
    if (ev.target.id === 'editor') {
      ev.preventDefault();
      submitEditor(ev.target);
    }
    if (ev.target.id === 'note-editor') {
      ev.preventDefault();
      const v = Object.fromEntries(new FormData(ev.target).entries());
      if (!v.title?.trim() || !v.body?.trim()) return;
      notes.push({
        id: String(Date.now()) + '_' + Math.random().toString(36).slice(2, 7),
        sub: v.sub,
        title: v.title.trim().slice(0, 100),
        body: v.body.trim().slice(0, 15000),
        date: today().toLocaleDateString('ru-RU'),
      });
      put('baumanka_notes_v19', notes);
      renderPreservingPosition();
      toast('Заметка сохранена');
    }
  });
  document.addEventListener('input', (ev) => {
    if (ev.target.form) ev.target.form.dataset.dirty = '1';
    if (ev.target.id === 'task-search') {
      taskLimit = 50;
      taskView.query = ev.target.value;
      refreshTaskResults();
    }
    if (ev.target?.id === 'q-search') {
      qFilter.search = ev.target.value;
      const tmp = document.createElement('div');
      tmp.innerHTML = questionsPage();
      for (const sel of ['.list', '.section-head']) {
        const el = document.querySelector('.v2-study-body ' + sel);
        if (el) el.replaceWith(tmp.querySelector(sel));
      }
    }
  });
  document.addEventListener('change', (ev) => {
    let t = ev.target;
    if (t.id === 'q-subject') {
      qFilter.sub = t.value;
      renderPreservingPosition();
    }
    if (t.dataset.subcolor) {
      subjectColors[t.dataset.subcolor] = t.value;
      put('baumanka_subject_colors_v33', subjectColors);
      renderPreservingPosition();
      toast('Цвет предмета обновлён');
    }
    if (t.id === 'task-photo-input') attachTaskPhotos(t);
    if (t.id === 'subject-book-input') {
      addSubjectBooks(Array.from(t.files || []));
      t.value = '';
    }
    if (t.id === 'task-subject') {
      taskView.subject = t.value;
      refreshTaskResults();
    }
    if (t.id === 'task-sort') {
      taskView.sort = t.value;
      refreshTaskResults();
    }
    if (t.id === 'focus-duration') {
      focus.duration = Number(t.value);
      focusLeft = 0;
      put('baumanka_focus_v19', focus);
      renderPreservingPosition();
    }
    if (t.dataset.score) {
      if (!t.value || !t.validity.valid) {
        t.value = t.defaultValue;
        return toast('Введи число от нуля');
      }
      t.defaultValue = t.value;
      let x = data.scores.find((s) => String(s.id) === t.dataset.score);
      if (x) {
        x.value = Math.max(0, Number(t.value) || 0);
        persist();
        refreshScoreTotals();
        toast('Баллы сохранены');
      }
    }
    if (t.dataset.pe) {
      if (!t.value || !t.validity.valid) {
        t.value = t.defaultValue;
        return toast('Проверь значение');
      }
      t.defaultValue = t.value;
      data.pe[t.dataset.pe] = Math.max(0, Number(t.value) || 0);
      persist();
      toast('Сохранено');
    }
    if (t.dataset.prep) {
      let i = t.dataset.prep.lastIndexOf(':'),
        id = t.dataset.prep.slice(0, i),
        n = Number(t.dataset.prep.slice(i + 1));
      if (data.prep[id]?.[n]) {
        data.prep[id][n].done = t.checked;
        persist();
        const pill = t.closest('.panel')?.querySelector('.pill');
        const arr = data.prep[id] || [];
        if (pill) pill.textContent = arr.filter((x) => x.done).length + '/' + arr.length;
      }
    }
    if (t.id === 'zodiac-select') {
      store.raw('baumanka_fun_sign', t.value);
      fun.sign = t.value;
      renderPreservingPosition();
    }
    if (t.id === 'custom-accent' || t.id === 'custom-opacity') {
      const c = readCustomTheme();
      if (t.id === 'custom-accent' && /^#[0-9a-f]{6}$/i.test(t.value)) c.accent = t.value;
      if (t.id === 'custom-opacity') c.opacity = Number(t.value);
      saveCustomTheme(c);
    }
    if (t.id === 'wallpaper-file') {
      const f = t.files?.[0];
      if (f) {
        if (!f.type.startsWith('image/') || f.size > 8e6) return toast('Выбери картинку до 8 МБ');
        const img = new Image(),
          url = URL.createObjectURL(f);
        img.onload = () => {
          const canvas = document.createElement('canvas'),
            max = 1200,
            scale = Math.min(1, max / Math.max(img.width, img.height));
          canvas.width = Math.round(img.width * scale);
          canvas.height = Math.round(img.height * scale);
          canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
          URL.revokeObjectURL(url);
          saveCustomTheme({ ...readCustomTheme(), wallpaper: canvas.toDataURL('image/jpeg', 0.72) });
          toast('Фон сохранён');
        };
        img.onerror = () => {
          URL.revokeObjectURL(url);
          toast('Не удалось открыть изображение');
        };
        img.src = url;
      }
    }
    if (t.id === 'backup-file') restore(t.files?.[0]);
    if (t.id === 'avatar-file') {
      let file = t.files?.[0];
      if (!file?.type.startsWith('image/')) return;
      if (file.size > 15e6) return toast('Файл слишком большой');
      let reader = new FileReader();
      reader.onload = () => {
        let img = new Image();
        img.onload = () => {
          let c = document.createElement('canvas');
          c.width = c.height = 320;
          let x = c.getContext('2d'),
            side = Math.min(img.width, img.height);
          x.drawImage(img, (img.width - side) / 2, (img.height - side) / 2, side, side, 0, 0, 320, 320);
          data.avatar = c.toDataURL('image/jpeg', 0.8);
          try {
            persist();
            render();
            toast('Фото обновлено');
          } catch {
            toast('Не удалось сохранить фото');
          }
        };
        img.src = reader.result;
      };
      reader.readAsDataURL(file);
    }
  });
  document.addEventListener('keydown', (ev) => {
    if (ev.key === 'Tab' && ui.sheet) {
      const fields = [...document.querySelectorAll('.sheet :is(button,input,textarea,select)')].filter(
        (el) => !el.disabled && el.getClientRects().length,
      );
      if (
        fields.length &&
        ((ev.shiftKey && document.activeElement === fields[0]) ||
          (!ev.shiftKey && document.activeElement === fields.at(-1)))
      ) {
        ev.preventDefault();
        (ev.shiftKey ? fields.at(-1) : fields[0]).focus();
      }
    }
    if (ev.key === 'Escape' && ui.sheet && allowDismiss()) {
      ui.sheet = null;
      renderSheet();
    }
    if (ev.key === 'Enter' && ev.target.matches?.('[role=button][data-action]'))
      action(ev.target.dataset.action);
  });
  function ensureBack() {
    if (!history.state?.bm && location.protocol !== 'file:') history.pushState({ bm: true }, '');
  }
  function allowDismiss() {
    return !document.querySelector('#editor[data-dirty]') || confirm('Закрыть без сохранения изменений?');
  }
  window.addEventListener('popstate', () => {
    const d = document.querySelector('dialog[open]');
    if (d) d.close();
    else if (ui.sheet) {
      if (allowDismiss()) {
        ui.sheet = null;
        renderSheet();
      }
    } else goBack();
    if (backStack.length || ui.sheet || (ui.page !== 'home' && ui.page !== 'study')) ensureBack();
  });

  function compactSettings() {
    const p = compactPrefs();
    return `<section class="panel bm34-settings"><h3>Компактность и интерфейс</h3><label>Органический виджет на главной <input type="checkbox" id="bm51-drop" ${read('bm51_drop', false) ? 'checked' : ''}></label><div class="bm34-segments">${[
      ['compact', 'Компактно'],
      ['normal', 'Обычно'],
      ['large', 'Просторно'],
    ]
      .map(([k, v]) => `<button aria-pressed="${p.density === k}" data-action="density:${k}">${v}</button>`)
      .join(
        '',
      )}</div><label>Скрывать пустые виджеты <input type="checkbox" id="bm34-empty" ${p.empty ? 'checked' : ''}></label><label>Плотность снега <input type="range" id="bm34-snow" min="0.5" max="2" step="0.5" value="${read('bm34_snow_density', 1)}"></label><button class="btn" data-action="bentoedit">Настроить сетку виджетов</button></section>`;
  }
  function compactAction(a) {
    const [cmd, arg] = String(a || '').split(':');
    if (cmd === 'themebackground') {
      const on = !read('bm_theme_background', true);
      put('bm_theme_background', on);
      document.documentElement.dataset.backdrop = String(on);
      const b = document.querySelector('[data-action=themebackground]');
      b.classList.toggle('is-on', on);
      b.setAttribute('aria-checked', String(on));
      return true;
    }
    if (cmd === 'density') {
      put('bm34_ui', { ...compactPrefs(), density: arg });
      renderPreservingPosition();
      return true;
    }
    if (cmd === 'pin') {
      ui.sheet = null;
      const t = data.tasks.find((x) => String(x.id) === arg);
      if (t) {
        t.pinned = !t.pinned;
        persist();
        renderPreservingPosition();
      }
      return true;
    }
    if (cmd === 'undo34') {
      if (previousTask && !data.tasks.some((t) => t.id === previousTask.id)) {
        data.tasks.push(previousTask);
        persist();
        previousTask = null;
        renderPreservingPosition();
      }
      document.getElementById('bm34-undo')?.remove();
      return true;
    }
    if (cmd === 'sidebar34') {
      const v = !read('bm34_sidebar', false);
      put('bm34_sidebar', v);
      document.documentElement.classList.toggle('bm34-sidebar', v);
      const bar = document.querySelector('.bm34-tools, #ai-rail');
      bar.firstElementChild.outerHTML = sidebarToggle();
      bar.firstElementChild.focus({ preventScroll: true });
      pureMenuSync();
      return true;
    }
    return false;
  }
  function showUndo() {
    document.getElementById('bm34-undo')?.remove();
    const el = document.createElement('div');
    el.id = 'bm34-undo';
    el.innerHTML = 'Задание удалено <button data-action="undo34">Отменить</button>';
    document.body.append(el);
    setTimeout(() => el.remove(), 8000);
  }
  function sidebarToggle() {
    const hidden = read('bm34_sidebar', false);
    return `<button data-action="sidebar34" class="bm34-desktop-toggle" title="Боковая панель" aria-label="Боковая панель" aria-controls="bm-desktop" aria-expanded="${!hidden}">${I('rail', 20)}</button>`;
  }
  function compactDecorate(main) {
    document.documentElement.classList.toggle('bm34-sidebar', read('bm34_sidebar', false));
    const bar = document.createElement('div');
    bar.className = 'bm34-tools';
    bar.innerHTML =
      sidebarToggle() +
      `<span class="desk-breadcrumb">Моя Бауманка <i>/</i> ${{ home: 'Сегодня', study: 'Учёба', tasks: 'Задания', schedule: 'Расписание', profile: 'Профиль', calendar: 'Календарь', subjectDetail: 'Дисциплины', fun: 'After Hours', settings: 'Настройки', hamster: 'Хомяк', wardrobe: 'Гардероб', horoscope: 'Гороскоп', pe: 'Физкультура', controls: 'Контрольные', nachert: 'Начерталка' }[ui.page] || ''}</span><button class="desk-add" data-action="sheet:task">${I('plus', 17)} Задание</button>`;
    main.prepend(bar);
    const mobile = document.createElement('div');
    mobile.className = 'pure-mobile-tools';
    const mast = main.querySelector('.mast-brand');
    if (main.querySelector('.panorama-head .mast-actions'))
      main.querySelector('.panorama-head .mast-actions').append(mobile);
    else if (mast) mast.prepend(mobile);
    else main.prepend(mobile);
    if (bentoEditMode && ui.page === 'home') {
      main
        .querySelector('.native-mast')
        ?.insertAdjacentHTML('beforeend', '<button class="btn" data-action="bentoedit">Готово</button>');
    }
    decorateWidgets(main, '[data-bento-widget]');
  }
  function decorateWidgets(main, selector) {
    const collapsed = read('bm34_collapsed', []),
      sizes = read('bm34_sizes', {});
    main.querySelectorAll(selector).forEach((w) => {
      const id = w.dataset.bentoWidget;
      if (
        !bentoEditMode &&
        compactPrefs().empty &&
        ((id === 'tasks' && !data.tasks.some((t) => !done(t))) ||
          (id === 'schedule' && !lessons(today()).length))
      )
        w.hidden = true;
      if (bentoEditMode) {
        const b = document.createElement('button');
        b.setAttribute('aria-label', 'Изменить ширину');
        b.textContent = sizes[id] === 'wide' ? '½' : '↔';
        b.onclick = () => {
          put('bm34_sizes', { ...sizes, [id]: sizes[id] === 'wide' ? 'auto' : 'wide' });
          renderPreservingPosition();
        };
        w.querySelector('.bento-drag-handle')?.append(b);
      } else {
        w.classList.toggle('bm34-wide', sizes[id] === 'wide');
        w.classList.toggle('bm34-collapsed', collapsed.includes(id));
        const h = w.querySelector('.native-card-head,.native-live-title');
        if (h && !h.querySelector('.bm34-fold')) {
          const b = document.createElement('button');
          b.className = 'bm34-fold';
          b.innerHTML = I('chevron', 17);
          b.setAttribute('aria-label', 'Свернуть или раскрыть');
          b.setAttribute('aria-expanded', String(!collapsed.includes(id)));
          b.onclick = () => {
            const ids = read('bm34_collapsed', []);
            const opening = ids.includes(id);
            put('bm34_collapsed', opening ? ids.filter((x) => x !== id) : [...ids, id]);
            const moves = matchMedia('(prefers-reduced-motion:reduce)').matches
              ? []
              : Array.from(w.parentElement.children)
                  .filter((el) => el !== w && el.animate && !el.hidden)
                  .map((el) => [el, el.getBoundingClientRect().top]);
            w.classList.toggle('bm34-collapsed', !opening);
            for (const [el] of moves)
              el.getAnimations()
                .filter((a) => a.id === 'fold')
                .forEach((a) => a.cancel());
            for (const [el, dy] of moves.map(([el, y]) => [el, y - el.getBoundingClientRect().top])) {
              if (Math.abs(dy) > 1)
                el.animate([{ translate: `0 ${dy}px` }, { translate: '0 0' }], {
                  id: 'fold',
                  duration: 245,
                  easing: 'cubic-bezier(.15,.73,.27,1)',
                });
            }
            b.title = opening ? 'Свернуть' : 'Раскрыть';
            b.setAttribute('aria-expanded', String(opening));
            if (opening && !matchMedia('(prefers-reduced-motion:reduce)').matches)
              w.querySelector('.native-subject,.native-task-list,.native-schedule-list')?.animate(
                [
                  { opacity: 0, translate: '0 -5px' },
                  { opacity: 1, translate: '0 0' },
                ],
                { duration: 190, easing: 'ease-out' },
              );
          };
          h.append(b);
        }
      }
    });
  }
  function openCompactSearch() {
    ensureBack();
    if (document.getElementById('bm34-search')) return;
    const d = document.createElement('dialog');
    d.id = 'bm34-search';
    d.innerHTML =
      '<form method="dialog"><button aria-label="Закрыть">×</button></form><input type="search" placeholder="Предмет, задание, вопрос…" aria-label="Поиск"><div class="bm34-results"></div>';
    document.body.append(d);
    const input = d.querySelector('input'),
      out = d.querySelector('.bm34-results');
    const entries = [
      ...Object.entries(S).map(([k, v]) => [v, 'subjectpage:' + k]),
      ...data.tasks.map((t) => [t.title, 'taskedit:' + t.id]),
      ...data.exams.map((t) => [t.subject, 'examedit:' + t.id]),
      ...examQuestions.map((q) => [q.title || q.question || q.text || 'Вопрос', 'qedit:' + q.id]),
      ['Расписание', 'page:schedule'],
      ['Контрольные', 'page:controls'],
      ['Физкультура', 'page:pe'],
      ['Настройки', 'page:settings'],
    ];
    const update = () => {
      const q = input.value.toLowerCase().trim();
      out.replaceChildren(
        ...entries
          .filter(([v]) => String(v).toLowerCase().includes(q))
          .slice(0, 40)
          .map(([v, a]) => {
            const b = document.createElement('button');
            b.textContent = v;
            b.onclick = () => {
              d.close();
              action(a);
            };
            return b;
          }),
      );
    };
    input.oninput = update;
    d.onclose = () => d.remove();
    update();
    d.showModal();
    input.focus();
  }
  document.addEventListener('click', (ev) => {
    if (ev.target.closest?.('#bm34-search-open')) openCompactSearch();
  });
  document.addEventListener('change', (ev) => {
    if (ev.target.id === 'bm51-drop') {
      put('bm51_drop', ev.target.checked);
      document.documentElement.dataset.drop = String(ev.target.checked);
    }
    if (ev.target.id === 'bm34-empty') {
      put('bm34_ui', { ...compactPrefs(), empty: ev.target.checked });
      renderPreservingPosition();
    }
    if (ev.target.id === 'bm34-snow') {
      put('bm34_snow_density', Number(ev.target.value));
      document.getElementById('bm-snow')?.remove();
      syncSnow();
    }
  });
  document.addEventListener('keydown', (ev) => {
    if (document.querySelector('dialog[open]')) return;
    if (!ui.sheet && (ev.ctrlKey || ev.metaKey) && ev.key.toLowerCase() === 'k') {
      ev.preventDefault();
      openCompactSearch();
    }
    if (!ui.sheet && ev.altKey && /^[1-5]$/.test(ev.key) && !ev.target.matches?.('input,textarea,select')) {
      ev.preventDefault();
      dockRoute(monoTabs[Number(ev.key) - 1]);
    }
  });
  (function initContentSwipe() {
    let gesture = null;
    const clear = () => {
      const g = gesture;
      if (g?.frame) cancelAnimationFrame(g.frame);
      if (g?.target && g.target.style.translate) {
        const translate = g.target.style.translate;
        g.target.style.removeProperty('translate');
        if (g.target.isConnected && !g.reduced)
          g.target.animate([{ translate }, { translate: '0px' }], {
            duration: 185,
            easing: 'cubic-bezier(.2,.8,.2,1)',
          });
      }
      gesture = null;
    };
    document.addEventListener(
      'touchstart',
      (ev) => {
        clear();
        if (
          ev.touches.length !== 1 ||
          ui.sheet ||
          bentoEditMode ||
          ev.target.closest(
            'input,textarea,select,dialog,#nova-nav,.month-picker,.ws-subject-tabs,.ws-week-grid,.ws-segments,.ws-manage,.bento-drag-handle',
          )
        )
          return;
        const t = ev.touches[0];
        if (t.clientX < 22 || t.clientX > innerWidth - 22 || !ev.target.closest('.v2-task-row,.v2-schedule'))
          return;
        gesture = {
          x: t.clientX,
          y: t.clientY,
          target:
            ev.target.closest('.ws-calendar') ||
            ev.target.closest('.v2-schedule')?.querySelector('.v2-timeline'),
          reduced: matchMedia('(prefers-reduced-motion:reduce)').matches,
          task: ev.target.closest('.v2-task-row')?.dataset.lpId,
          schedule: ev.target.closest('.ws-calendar')
            ? 7
            : scheduleView === 'day' && ev.target.closest('.v2-schedule')
              ? 1
              : 0,
        };
      },
      { passive: true },
    );
    document.addEventListener(
      'touchmove',
      (ev) => {
        if (gesture) {
          if (ev.touches.length !== 1) return clear();
          const touch = ev.touches[0],
            x = Math.abs(touch.clientX - gesture.x),
            y = Math.abs(touch.clientY - gesture.y);
          if (!gesture.lock && Math.max(x, y) > 9) {
            if (x <= y * 1.55) return clear();
            gesture.lock = true;
          }
          if (y > 54 && y > x * 0.55) return clear();
          const g = gesture;
          if (g.lock && g.schedule && g.target && !g.reduced) {
            g.offset = 76 * Math.tanh((touch.clientX - g.x) / 106);
            if (!g.frame)
              g.frame = requestAnimationFrame(() => {
                g.frame = 0;
                if (g === gesture && g.target.isConnected) g.target.style.translate = g.offset + 'px';
              });
          }
        }
      },
      { passive: true },
    );
    document.addEventListener('touchcancel', clear, { passive: true });
    document.addEventListener('visibilitychange', clear);
    window.addEventListener('orientationchange', clear);
    window.addEventListener('baumanka:navigation', clear);
    document.addEventListener(
      'touchend',
      (ev) => {
        const g = gesture;
        if (!g) return;
        const t = ev.changedTouches[0],
          dx = t.clientX - g.x,
          dy = t.clientY - g.y;
        clear();
        if (
          ui.sheet ||
          !g.lock ||
          (g.target && !g.target.isConnected) ||
          Math.abs(dx) < 62 ||
          Math.abs(dx) < Math.abs(dy) * 1.5
        )
          return;

        if (g.task) action((dx > 0 ? 'tasktoggle:' : 'taskedit:') + g.task);
        else if (g.schedule) {
          action('date:' + (dx > 0 ? -g.schedule : g.schedule), true);
          const el = document.querySelector(g.schedule === 7 ? '.ws-calendar' : '.v2-timeline');
          if (el && !matchMedia('(prefers-reduced-motion:reduce)').matches)
            el.animate(
              [
                { opacity: 0.55, transform: `translateX(${dx > 0 ? -18 : 18}px)` },
                { opacity: 1, transform: 'none' },
              ],
              { duration: 240, easing: 'ease-out' },
            );
        }
      },
      { passive: true },
    );
  })();
  let assistant;
  applyTheme(effectiveTheme());
  render();
  initSmartNav();
  let lastDay = dateISO(today()),
    lastMinute = -1,
    weatherCheck = 0;
  function tick() {
    if (document.hidden) return;
    const now = today(),
      day = dateISO(now),
      minute = now.getHours() * 60 + now.getMinutes();
    if (lastDay !== day && !ui.sheet && !document.querySelector('dialog[open],form[data-dirty]')) {
      if (dateISO(ui.date) === lastDay) {
        ui.date = now;
        ui.week = null;
      }
      lastDay = day;
      lastMinute = -1;
      if (
        ['home', 'schedule', 'tasks', 'horoscope', 'calendar', 'controls'].includes(ui.page) ||
        (ui.page === 'study' && ui.study === 'hub')
      )
        renderPreservingPosition();
    }
    if (lastMinute !== minute && !ui.sheet) {
      lastMinute = minute;
      refreshGreeting();
      refreshHomeStatus();
      for (const node of document.querySelectorAll('[data-exam-distance]')) {
        const x = data.exams.find((v) => String(v.id) === node.dataset.examDistance);
        if (x) {
          const label = examDistance(x);
          if (node.textContent !== label) node.textContent = label;
        }
      }
      checkLessonNotifications();
    }
    if (ui.page === 'schedule' && scheduleView === 'day') updateLiveTimeline();
    else if (ui.page === 'home') updateHomeClock(now);
    if (focusRunning) focusTick();
    if (Date.now() - weatherCheck >= 20 * 60000) {
      weatherCheck = Date.now();
      weather();
    }
  }
  tick();
  setInterval(tick, 1000);
  window.addEventListener('resize', () => {
    if (ui.page === 'schedule') requestAnimationFrame(updateLiveTimeline);
  });
  window.addEventListener('online', () => {
    weatherCheck = 0;
    tick();
  });
  document.addEventListener('visibilitychange', () => {
    document.documentElement.classList.toggle('sleep', document.hidden);
    tick();
  });
  matchMedia('(prefers-reduced-motion:reduce)').addEventListener('change', syncSnow);
  matchMedia('(prefers-color-scheme:light)').addEventListener('change', () => {
    if (effectiveTheme() === 'system') applyTheme('system');
  });

  // v18: smart mobile tab bar. Ignore micro-scroll, keyboard resizing and desktop sidebar.
  function navDecision(state, y, max, blocked) {
    y = Math.max(0, Math.min(y, max));
    const delta = y - state.y;
    if (blocked || y < 36 || y >= max - 2) return { y, down: 0, hidden: false };
    const down = delta < 0 ? Math.min(0, state.down) + delta : Math.max(0, state.down) + delta;
    return { y, down, hidden: down >= 82 || (state.hidden && down > -12) };
  }

  function initSmartNav() {
    const root = document.documentElement,
      mq = matchMedia('(max-width:959px)');
    const scroller = () => (ui.page === 'intelligence' && document.querySelector('#ai-feed')) || pageScroller();
    let state = { y: 0, down: 0, hidden: false };
    const blocked = () =>
      !mq.matches ||
      document.hidden ||
      !!ui.sheet ||
      !!document.activeElement?.matches('input,textarea,select,[contenteditable=true]') ||
      !!document.querySelector('.nav-dragging,.dock-quick,dialog[open]');
    const apply = () => {
      root.classList.toggle('nav-hidden', state.hidden);
      for (const el of document.querySelectorAll('#nova-nav .nav,#nova-nav .dock-plus'))
        el.inert = state.hidden;
      const h = document.querySelector('.dock-handle');
      if (h) h.tabIndex = state.hidden ? 0 : -1;
    };
    const reset = () => {
      state = { y: Math.max(0, scroller().scrollTop), down: 0, hidden: false };
      apply();
    };
    let pending = false;
    const scroll = (e) => {
      const el = scroller();
      if (e.target !== el || !mq.matches) return;
      if (pending) return;
      pending = true;
      requestAnimationFrame(() => {
        pending = false;
        const oldHidden = state.hidden;
        if(el!==scroller())return;
        state = navDecision(state, el.scrollTop, Math.max(0, el.scrollHeight - el.clientHeight), blocked());
        if (state.hidden !== oldHidden) apply();
      });
    };
    window.addEventListener('scroll', scroll, { passive: true, capture: true });
    for (const event of ['pageshow', 'orientationchange', 'focusin', 'baumanka:navigation'])
      window.addEventListener(event, reset, { passive: true });
    document.addEventListener('visibilitychange', reset);
    mq.addEventListener?.('change', reset);
    reset();
  }

  // v19.0.6: iOS-friendly press-and-slide navigation with pointer capture.
  (function initDragNavigation() {
    let pages = dockPages();
    let gesture = null,
      suppressClickUntil = 0;
    const indexAt = (bar, x) => {
      const r = gesture?.bounds || bar.getBoundingClientRect();
      return Math.max(0, Math.min(pages.length-1, Math.floor(((x - r.left - 5) / (r.width - 10)) * pages.length)));
    };
    const visual = (bar, x) => {
      const r = gesture?.bounds || bar.getBoundingClientRect(),
        slot = (r.width - 10) / pages.length;
      const pill = bar.querySelector('.nav-indicator');
      if (!pill) return;
      // Pill has 3px internal margins: it never crosses either rounded edge.
      const offset = Math.max(0, Math.min(slot * (pages.length-1), x - r.left - 5 - slot / 2));
      pill.style.transform = `translateX(${offset}px)`;
      const index = indexAt(bar, x);
      bar
        .querySelectorAll('button[data-action^="dock:"]')
        .forEach((b, i) => b.classList.toggle('drag-hover', i === index));
    };
    const snap = (bar, index) => {
      const pill = bar.querySelector('.nav-indicator');
      if (pill) pill.style.transform = `translateX(${index * 100}%)`;
    };
    document.addEventListener(
      'pointerdown',
      (ev) => {
        const button =
          ev.target instanceof Element
            ? ev.target.closest('#nova-nav .nav button[data-action^="dock:"]')
            : null;
        if (gesture || !button || ev.button !== 0 || matchMedia('(min-width:960px)').matches) return;
        const bar = button.closest('.nav');
        pages = dockPages();
        gesture = {
          bounds: bar.getBoundingClientRect(),
          id: ev.pointerId,
          button,
          bar,
          x: ev.clientX,
          y: ev.clientY,
          initial: dockIndex(),
          moved: false,
        };
        try {
          button.setPointerCapture(ev.pointerId);
        } catch (_) {
          /* Safari may refuse capture */
        }
        document.documentElement.classList.remove('nav-hidden');
      },
      { passive: true },
    );
    document.addEventListener(
      'pointermove',
      (ev) => {
        const g = gesture;
        if (!g || ev.pointerId !== g.id) return;
        if (Math.abs(ev.clientX - g.x) > 5) g.moved = true;
        if (g.moved) {
          g.bar.classList.add('nav-dragging');
          g.latest = ev.clientX;
          if (!g.frame)
            g.frame = requestAnimationFrame(() => {
              g.frame = 0;
              if (gesture === g) visual(g.bar, g.latest);
            });
        }
      },
      { passive: true },
    );
    const finish = (ev, cancelled) => {
      const g = gesture;
      if (!g || ev.pointerId !== g.id) return;
      cancelAnimationFrame(g.frame);
      const r = g.bounds;
      cancelled ||=
        !g.bar.isConnected ||
        ev.clientY < r.top - 24 ||
        ev.clientY > r.bottom + 24 ||
        ev.clientX < r.left - 20 ||
        ev.clientX > r.right + 20;
      const index = cancelled
        ? Math.max(0, g.initial)
        : g.moved
          ? indexAt(g.bar, ev.clientX)
          : pages.indexOf(g.button.dataset.action.slice(5));
      gesture = null;
      g.bar.classList.remove('nav-dragging');
      g.bar.querySelectorAll('.drag-hover').forEach((b) => b.classList.remove('drag-hover'));
      snap(g.bar, index);
      // Suppress the synthetic click after touch release; navigate exactly once.
      suppressClickUntil = performance.now() + 650;
      if (!cancelled) {
        dockRoute(pages[index]);
        document.querySelector('.dock-quick')?.remove();
      } else if (cancelled) snap(g.bar, g.initial);
      try {
        if (g.button.hasPointerCapture(ev.pointerId)) g.button.releasePointerCapture(ev.pointerId);
      } catch (_) {}
    };
    const abortDrag = () => {
      if (gesture) finish({ pointerId: gesture.id }, true);
    };
    window.addEventListener('blur', abortDrag);
    window.addEventListener('pagehide', abortDrag);
    window.addEventListener('orientationchange', abortDrag);
    document.addEventListener('visibilitychange', abortDrag);
    document.addEventListener('pointerup', (ev) => finish(ev, false));
    document.addEventListener('pointercancel', (ev) => finish(ev, true));
    document.addEventListener('lostpointercapture', (ev) => finish(ev, true));
    document.addEventListener(
      'click',
      (ev) => {
        if (
          ev.detail !== 0 &&
          performance.now() < suppressClickUntil &&
          ev.target instanceof Element &&
          ev.target.closest('#nova-nav .nav')
        ) {
          ev.preventDefault();
          ev.stopImmediatePropagation();
        }
      },
      true,
    );
  })();

  (function initBentoDragging() {
    let dragging = null,
      pressTimer = null,
      origin = null,
      activePointer = null,
      ignoreClick = false;
    const widgetOf = (t) => (t instanceof Element ? t.closest('[data-bento-widget]') : null);
    const reset = () => {
      clearTimeout(pressTimer);
      pressTimer = null;
      document
        .querySelectorAll('.bento-dragging,.bento-drop-target')
        .forEach((x) => x.classList.remove('bento-dragging', 'bento-drop-target'));
      dragging = null;
      origin = null;
      activePointer = null;
    };
    document.addEventListener('dragstart', (ev) => {
      const w = widgetOf(ev.target);
      if (!bentoEditMode || !w) {
        if (w) ev.preventDefault();
        return;
      }
      dragging = w.dataset.bentoWidget;
      w.classList.add('bento-dragging');
      ev.dataTransfer.effectAllowed = 'move';
      ev.dataTransfer.setData('text/plain', dragging);
    });
    document.addEventListener('dragover', (ev) => {
      const w = widgetOf(ev.target);
      if (!bentoEditMode || !dragging || !w) return;
      ev.preventDefault();
      document.querySelectorAll('.bento-drop-target').forEach((x) => x.classList.remove('bento-drop-target'));
      if (w.dataset.bentoWidget !== dragging) w.classList.add('bento-drop-target');
    });
    document.addEventListener('drop', (ev) => {
      const w = widgetOf(ev.target);
      if (!bentoEditMode || !dragging || !w) return;
      ev.preventDefault();
      const from = dragging,
        to = w.dataset.bentoWidget;
      reset();
      ignoreClick = true;
      bentoMove(from, to);
    });
    document.addEventListener('dragend', reset);
    document.addEventListener(
      'pointerdown',
      (ev) => {
        if (ev.target.closest?.('button') || !bentoEditMode || ev.pointerType === 'mouse' || !ev.isPrimary)
          return;
        const handle = ev.target instanceof Element ? ev.target.closest('.bento-drag-handle') : null;
        if (!handle) return;
        const w = widgetOf(handle);
        if (!w) return;
        origin = { x: ev.clientX, y: ev.clientY, id: w.dataset.bentoWidget };
        activePointer = ev.pointerId;
        pressTimer = setTimeout(() => {
          dragging = origin?.id || null;
          w.classList.add('bento-dragging');
          if (navigator.vibrate) navigator.vibrate(15);
        }, 230);
      },
      { passive: true },
    );
    document.addEventListener(
      'pointermove',
      (ev) => {
        if (ev.pointerId !== activePointer || !origin) return;
        if (!dragging) {
          if (Math.hypot(ev.clientX - origin.x, ev.clientY - origin.y) > 12) reset();
          return;
        }
        ev.preventDefault();
        const w = widgetOf(document.elementFromPoint(ev.clientX, ev.clientY));
        document
          .querySelectorAll('.bento-drop-target')
          .forEach((x) => x.classList.remove('bento-drop-target'));
        if (w && w.dataset.bentoWidget !== dragging) w.classList.add('bento-drop-target');
      },
      { passive: false },
    );
    document.addEventListener('pointerup', (ev) => {
      if (ev.pointerId !== activePointer) return;
      const from = dragging,
        to = widgetOf(document.elementFromPoint(ev.clientX, ev.clientY))?.dataset.bentoWidget;
      reset();
      if (from) {
        ignoreClick = true;
        setTimeout(() => (ignoreClick = false), 350);
        if (to) bentoMove(from, to);
      }
    });
    document.addEventListener('pointercancel', reset);
    document.addEventListener(
      'click',
      (ev) => {
        if (ignoreClick) {
          ignoreClick = false;
          ev.preventDefault();
          ev.stopImmediatePropagation();
        }
      },
      true,
    );
    document.addEventListener('keydown', (ev) => {
      if (!bentoEditMode || !ev.target?.classList?.contains('bento-drag-handle')) return;
      const w = widgetOf(ev.target),
        a = bentoOrder(),
        i = a.indexOf(w?.dataset.bentoWidget);
      if (ev.key === 'ArrowUp' && i > 0) {
        ev.preventDefault();
        bentoMove(a[i], a[i - 1]);
      }
      if (ev.key === 'ArrowDown' && i < a.length - 1) {
        ev.preventDefault();
        bentoMove(a[i], a[i + 1]);
      }
    });
  })();

  // v3.3: Long-press & right-click quick actions on lessons and tasks
  (function initLongPressActions() {
    let timer = null,
      startX = 0,
      startY = 0;
    const openMenu = (el) => {
      if (!el?.isConnected || ui.sheet || bentoEditMode) return;
      const type = el.dataset.lpType,
        id = el.dataset.lpId;
      if (!type || !id) return;
      if (navigator.vibrate) navigator.vibrate(15);
      ui.sheet = `quickmenu|${type}:${id}`;
      renderSheet();
    };
    document.addEventListener(
      'pointerdown',
      (ev) => {
        if (ev.button !== 0) return;
        const el = ev.target instanceof Element ? ev.target.closest('[data-lp-type]') : null;
        if (!el || ev.target.closest('button.native-task-check,button.v2-check,button.v2-edit')) return;
        startX = ev.clientX;
        startY = ev.clientY;
        clearTimeout(timer);
        timer = setTimeout(() => {
          timer = null;
          openMenu(el);
        }, 480);
      },
      { passive: true },
    );
    document.addEventListener(
      'pointermove',
      (ev) => {
        if (timer && Math.hypot(ev.clientX - startX, ev.clientY - startY) > 10) {
          clearTimeout(timer);
          timer = null;
        }
      },
      { passive: true },
    );
    const cancel = () => {
      clearTimeout(timer);
      timer = null;
    };
    document.addEventListener('pointerup', cancel, { passive: true });
    document.addEventListener('pointercancel', cancel, { passive: true });
    document.addEventListener('contextmenu', (ev) => {
      const el = ev.target instanceof Element ? ev.target.closest('[data-lp-type]') : null;
      if (!el) return;
      ev.preventDefault();
      openMenu(el);
    });
  })();
})();
