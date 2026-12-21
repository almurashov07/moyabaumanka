import { labels, categories, models, valid, taskOK, sensitive, readSSE } from '../shared/policy.mjs';
import { snapshot, localReply, isTask, parseTask } from './study.js';
import { records, extract } from './history.js';
import { orb } from './orb.js';
import { command } from './actions.js';

const shapes = {
  history: 'M3 11a9 9 0 1 1 2 7M3 5v6h6M12 7v5l3 2',
  tune: 'M3 7h3m5 0h10M3 17h10m5 0h3M11 7a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0M18 17a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0',
  compose: 'M13 4H6a3 3 0 0 0-3 3v11a3 3 0 0 0 3 3h11a3 3 0 0 0 3-3v-6M9 15l1-4L19 2l3 3-9 9z',
  layers: 'M2 7l10-5 10 5-10 5zM2 12l10 5 10-5M2 17l10 5 10-5',
  attach: 'M20 11 11 20a5.5 5.5 0 0 1-8-8l9-9a4 4 0 1 1 6 6l-9 9a2 2 0 0 1-3-3l9-9',
  send: 'M12 20V4m-7 7 7-7 7 7',
  stop: 'M6 6h12v12H6z',
  mic: 'M9 5a3 3 0 0 1 6 0v7a3 3 0 0 1-6 0zM5 11a7 7 0 0 0 14 0M12 18v4',
  close: 'M6 6l12 12M6 18 18 6',
  copy: 'M9 9h11v12H9zM5 16H3V3h11v2',
  repeat: 'M20 10a8 8 0 1 0-1 7M20 4v6h-6',
  next: 'M9 6l6 6-6 6',
  command: 'M5 7l4 5-4 5m7 0h7',
  target: 'M21 12a9 9 0 1 1-9-9M17 12a5 5 0 1 1-5-5M12 12l8-8M17 4h3v3',
  bulb: 'M9 21h6M9 17c0-3-4-3-4-8a7 7 0 0 1 14 0c0 5-4 5-4 8zM12 17v-6l-2-2m2 2 2-2',
};
const actions = [
  [
    'Мой день',
    'Пары и дедлайны',
    'softSchedule',
    'Что у меня сегодня? Покажи пары и ближайшие задания.',
    ['schedule', 'week', 'tasks', 'deadlines'],
  ],
  ['Объясни тему', 'От идеи к примеру', 'bulb', 'Объясни на простом примере: ', []],
  [
    'Мои баллы',
    'Итоги по модулям',
    'softStudy',
    'Проанализируй мои баллы по модулям. Сколько осталось до цели?',
    ['scores', 'modules'],
  ],
  [
    'Подготовка',
    'Экзамены и РК',
    'target',
    'Составь план подготовки к ближайшим экзаменам и РК.',
    ['exams', 'controls'],
  ],
  ['Команды сайта', 'Изменить баллы, пары или задания', 'command', 'Какие есть команды?', []],
];
const localHost = location.origin === 'http://127.0.0.1:8789';
const endpoint = localHost ? location.origin : window.AURA_ENDPOINT || '';
const speech = window.SpeechRecognition || window.webkitSpeechRecognition;
const uuid = () => crypto.randomUUID();
const fresh = () => ({ id: uuid(), title: 'Новый диалог', messages: [], rev: 0, time: Date.now() });
const prefKey = 'bm80-pref:' + new URL('.', location.href).pathname;
const statusText = {
  401: 'Неверный код доступа. Подключись заново.',
  403: 'Нет доступа к этой модели или сайту.',
  404: 'Проверь адрес Worker.',
  400: 'Проверь объём и содержимое запроса.',
  422: 'Не удалось разобрать задание. Уточни предмет и срок.',
  429: 'Достигнут лимит сервиса или защитный лимит AURA. Попробуй позже.',
  502: 'Поставщик недоступен или вернул неверный ответ.',
  503: 'Временно нет доступа к счётчику запросов.',
  504: 'Время ожидания истекло.',
};
window.mountIntelligence = (app) => {
  const esc = app.escape,
    icon = (k, n = 20) =>
      shapes[k]
        ? `<svg width="${n}" height="${n}" viewBox="0 0 24 24" fill="${k === 'stop' ? 'currentColor' : 'none'}" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${shapes[k]}"/></svg>`
        : app.icon(k, n);
  const btn = (act, title, k, cls = '') =>
    `<button type="button" class="${cls}" data-ai="${act}" aria-label="${esc(title)}" title="${esc(title)}">${icon(k)}</button>`;
  const root = document.createElement('section');
  root.id = 'ai-root';
  root.innerHTML = `<div class="ai-top"><div id="ai-rail">${app.sidebarToggle()}</div>${btn('history', 'История диалогов', 'history')}
 <div class="ai-brand"><div id="ai-mini"></div><div><strong>AURA <span>Intelligence</span></strong><small id="ai-status"></small></div></div>
 ${btn('new', 'Новый диалог', 'compose')}${btn('settings', 'Настройки AURA', 'tune')}</div>
 <div id="ai-feed" tabindex="0" aria-label="Диалог">
 <div id="ai-welcome"><div id="ai-orbit"><canvas aria-hidden="true"></canvas></div>
 <h1>Привет<span id="ai-name"></span></h1><p id="ai-prompt">Что сделаем сегодня?</p>
 <div id="ai-actions" aria-label="Быстрые запросы">${actions.map(([title, hint, k], i) => `<button type="button" data-ai="quick:${i}"><i>${icon(k, 20)}</i><span>${title}<small>${hint}</small></span>${icon('next', 16)}</button>`).join('')}</div></div>
 <div id="ai-log" role="log" aria-live="off"></div></div>
 <div id="ai-bottom"><div id="ai-info"><button type="button" data-ai="context">${icon('layers', 15)}<span></span>${icon('next', 13)}</button><button type="button" data-ai="settings" id="ai-model"></button></div>
 <button type="button" id="ai-file" data-ai="attach" hidden></button>
 <div id="ai-composer">${btn('attach', 'Прикрепить материал', 'attach')}<textarea id="ai-input" rows="1" maxlength="3200" placeholder="Спроси AURA…" aria-label="Сообщение"></textarea>${speech ? btn('voice', 'Голосовой ввод', 'mic') : ''}<button type="button" data-ai="send" id="ai-send"></button></div></div>
 <div id="ai-notice" role="status" hidden></div>
 <dialog id="ai-dialog" aria-labelledby="ai-title"></dialog>`;
  const $ = (s) => root.querySelector(s),
    feed = $('#ai-feed'),
    log = $('#ai-log'),
    input = $('#ai-input'),
    dlg = $('dialog'),
    canvas = $('canvas'),
    ball = orb(canvas);
  let p = {
    history: true,
    thread: false,
    study: false,
    grants: [],
    goal: 85,
    motion: true,
    eco: navigator.hardwareConcurrency <= 4 || !!navigator.connection?.saveData,
    model: 'auto',
  };
  try {
    const o = JSON.parse(localStorage.getItem(prefKey));
    if (o && Array.isArray(o.grants))
      for (const k of Object.keys(p)) if (typeof p[k] === typeof o[k]) p[k] = o[k];
  } catch {}
  p.grants = p.grants.filter((k) => Object.hasOwn(labels, k) && k !== 'material');
  let chat = fresh(),
    all = [],
    active = false,
    job,
    token = '',
    available = [],
    own = '',
    material = '',
    speechJob,
    timer,
    queue = Promise.resolve(),
    pending,
    ready = false,
    storageOK = true,
    savedY = 0,
    search = '',
    authBusy = false;
  function notice(msg) {
    const n = $('#ai-notice');
    n.textContent = msg;
    n.hidden = false;
    clearTimeout(timer);
    timer = setTimeout(() => (n.hidden = true), 4500);
  }
  function fail(e) {
    if (dlg.open) {
      const out = $('#ai-error');
      if (out) out.textContent = e.message;
    } else notice(e.message);
  }
  function prefs() {
    try {
      localStorage.setItem(prefKey, JSON.stringify(p));
    } catch {
      notice('Настройки действуют до перезагрузки.');
    }
    update();
  }
  function enqueue(fn) {
    queue = queue.then(fn).catch((e) => {
      storageOK = false;
      notice('История не сохранена. Проверь место и другие вкладки.');
      update();
    });
    return queue;
  }
  function save() {
    if (!p.history || !ready || !storageOK || !chat.messages.length) return;
    chat.time = Date.now();
    const target = chat,
      data = structuredClone(chat);
    all = [target, ...all.filter((x) => x.id !== target.id)];
    return enqueue(async () => {
      if (!storageOK) return;
      data.rev = target.rev;
      await records('save', target.id, data);
      target.rev++;
    });
  }
  const init = records('list')
    .then((list) => {
      all = list
        .filter((x) => typeof x.id === 'string' && typeof x.title === 'string' && Array.isArray(x.messages))
        .sort((a, b) => b.time - a.time);
    })
    .catch(() => {
      storageOK = false;
      notice('История недоступна. Этот диалог останется в памяти.');
    })
    .finally(() => {
      ready = true;
      update();
    });
  const model = () => (p.model === 'auto' ? available[0] : available.includes(p.model) ? p.model : null);
  const state = () =>
    !navigator.onLine
      ? 'offline'
      : job
        ? job.started
          ? 'stream'
          : 'waiting'
        : input.value
          ? 'input'
          : 'idle';
  function update() {
    const m = model();
    root.classList.toggle('static', !p.motion);
    ball.configure(p);
    const name = app.name()?.trim();
    $('#ai-name').textContent = name ? ', ' + name : '';
    const prompt = $('#ai-prompt');
    const hint = navigator.onLine
      ? p.study
        ? 'День, задания и баллы. Ты выбираешь, что передавать.'
        : 'Твой учебный день, вопросы и команды.'
      : 'Нет сети. Сохранённые диалоги доступны.';
    if (prompt.textContent !== hint) prompt.textContent = hint;
    $('#ai-status').textContent =
      (!navigator.onLine
        ? 'Офлайн · история доступна'
        : job
          ? 'Формирую ответ…'
          : m
            ? m === 'own'
              ? 'Свой сервер'
              : 'Workers AI'
            : 'Демо · без API') + (!storageOK || !p.history ? ' · без записи' : '');
    $('#ai-model').textContent = m ? models[m].title : 'Демо';
    $('#ai-info span').textContent =
      (p.study ? 'Контекст · ' + p.grants.length : 'Обычный чат · Контекст') + (material ? ' + файл' : '');
    $('#ai-file').hidden = !material;
    $('#ai-file').textContent = 'Материал · ' + material.length + ' зн.  ·  Изменить';
    const b = $('#ai-send');
    b.disabled = !job && (!navigator.onLine || !input.value.trim() || !ready);
    b.setAttribute('aria-label', job ? 'Остановить' : 'Отправить');
    if (b.dataset.busy !== String(!!job)) {
      b.dataset.busy = String(!!job);
      b.innerHTML = icon(job ? 'stop' : 'send', 22);
    }
    input.disabled = !navigator.onLine;
    input.placeholder = navigator.onLine ? 'Спроси AURA…' : 'Без сети отправка недоступна';
    ball.state(state());
  }
  function grow() {
    const shadow = $('#ai-measure') || input.cloneNode();
    if (!shadow.isConnected) {
      shadow.id = 'ai-measure';
      shadow.tabIndex = -1;
      shadow.setAttribute('aria-hidden', 'true');
      shadow.removeAttribute('placeholder');
      root.append(shadow);
    }
    shadow.style.width = input.clientWidth + 'px';
    shadow.value = input.value;
    input.style.height = Math.min(116, Math.max(28, shadow.scrollHeight)) + 'px';
  }
  function fill(s, focus = true) {
    input.value = s;
    grow();
    update();
    if (focus) {
      input.focus({ preventScroll: true });
      input.setSelectionRange(s.length, s.length);
    }
  }
  function panel(title, html, kind = '') {
    dlg.className = kind;
    dlg.innerHTML = `<div class="ai-panel-head"><h2 id="ai-title">${title}</h2>${btn('close', 'Закрыть', 'close')}</div><div class="ai-panel">${html}<p id="ai-error" role="alert"></p></div>`;
    if (!dlg.open) dlg.showModal();
    ball.pause(true);
  }
  dlg.onclose = () => {
    if (!dlg.open) {
      ball.pause(false);
      pending = null;
      books = [];
      dlg.replaceChildren();
      update();
    }
  };
  dlg.onclick = (e) => {
    if (e.target !== dlg) return;
    const b = dlg.getBoundingClientRect();
    if (e.clientX < b.left || e.clientX > b.right || e.clientY < b.top || e.clientY > b.bottom)
      dlg.close();
  };
  const near = () => feed.scrollHeight - feed.scrollTop - feed.clientHeight < 70;
  const bottom = () => (feed.scrollTop = feed.scrollHeight);
  function layout() {
    const talk = !!chat.messages.length;
    root.classList.toggle('talking', talk);
    $('#ai-welcome').hidden = talk;
    log.hidden = !talk;
    const slot = $(talk ? '#ai-mini' : '#ai-orbit');
    if (canvas.parentElement !== slot) {
      slot.append(canvas);
      ball.wake();
    }
  }
  async function format(el, text) {
    try {
      const f = await import('./format.js');
      if (!root.contains(el)) return;
      const stick = near();
      f.format(el, text);
      if (stick) bottom();
    } catch {
      el.textContent = text;
    }
  }
  function message(m, i, running = false) {
    const el = document.createElement('article');
    el.className = m.role === 'user' ? 'ai-user' : 'ai-response';
    el.innerHTML = `<div class="ai-body"></div><div class="ai-meta"></div>`;
    log.append(el);
    const body = el.firstChild;
    body.textContent = m.content;
    if (running) {
      body.classList.add('writing');
      body.textContent = 'Думаю…';
    } else finish(el, m, i);
    return el;
  }
  function finish(el, m, i) {
    const body = el.firstChild,
      meta = el.lastChild,
      user = m.role === 'user';
    body.classList.remove('writing');
    body.textContent = m.content;
    if (!user && !m.error) format(body, m.content);
    meta.innerHTML = `<small>${esc(m.source || '')}</small>${btn('copy:' + i, 'Копировать', 'copy')}${user ? btn('edit:' + i, 'Редактировать и отправить снова', 'pencil') : btn('retry:' + i, 'Повторить запрос', 'repeat')}`;
    if (!user && m.localAction) {
      el.dataset.result = m.resultKind || (m.undo ? 'saved' : 'note');
      meta.querySelector('[data-ai^=retry]')?.remove();
      if(m.undo){
        const b=document.createElement('button');
        b.type = 'button';
        b.className = 'ai-undo';
        b.dataset.ai = 'undo-action:' + i;
        b.textContent = 'Отменить правку';
        meta.append(b);
      }
    }
    if (m.error && !user) el.dataset.result = 'error';
    if (!user && m.task) {
      const box = document.createElement('div');
      box.className = 'ai-draft';
      box.innerHTML = `<strong>${m.added ? 'Добавлено в задания' : 'Черновик · ' + esc(m.task.category)}</strong><p>${esc(m.task.title)}</p><small>${esc(app.subjects[m.task.sub] || 'Уточни предмет')} · ${esc(m.task.date || 'Без даты')}</small>${m.added ? '' : `<button data-ai="draft:${i}">Проверить и добавить</button>`}`;
      el.insertBefore(box, meta);
    }
  }
  function restore(c) {
    if (job) return notice('Сначала останови ответ.');
    if (
      (input.value.trim() || material || (!p.history && chat.messages.length)) &&
      !confirm('Оставить несохранённый диалог, ввод и вложение? Они будут потеряны.')
    )
      return;
    dlg.close();
    input.value = '';
    material = '';
    chat = c;
    log.replaceChildren();
    layout();
    c.messages.forEach((m, i) => message(m, i));
    grow();
    update();
    bottom();
  }
  function history() {
    panel(
      'Диалоги',
      `<input type="search" placeholder="Поиск по истории" aria-label="Поиск по истории" id="ai-search"><div id="ai-list"></div>`,
      'ai-drawer',
    );
    $('#ai-search').value = search;
    list();
  }
  function list() {
    const rows = all
      .map((v, i) => [v, i])
      .filter(([v]) =>
        [v.title, ...v.messages.map((m) => m.content)]
          .join(' ')
          .toLowerCase()
          .includes(search.toLowerCase()),
      );
    $('#ai-list').innerHTML =
      rows
        .map(
          ([c, i]) =>
            `<div class="ai-row"><button data-ai="open:${i}">${esc(c.title)}<small>${new Date(c.time).toLocaleDateString('ru-RU')} · ${c.messages.length} сообщ.</small></button>${btn('rename:' + i, 'Переименовать', 'pencil')}${btn('delete:' + i, 'Удалить', 'trash')}</div>`,
        )
        .join('') || '<p>Здесь пока пусто.</p>';
  }
  function toggle(key, title, checked) {
    return `<label class="ai-check">${title}<input type="checkbox" data-pref="${key}" ${checked ? 'checked' : ''}></label>`;
  }
  function context() {
    panel(
      'Учебный контекст',
      `${toggle('study', 'Учебный режим', p.study)}<p>В обычном чате записи отключены. Приложение может содержать стартовые записи 7.2. Сверь их со своими перед отправкой. Выбранные категории можно проверить перед отправкой.</p>
 ${Object.entries(labels)
   .filter(([k]) => k !== 'material')
   .map(([k, v]) => toggle('grant:' + k, v, p.grants.includes(k)))
   .join('')}
 <label>Цель по баллам<input type="number" id="ai-goal" min="1" max="1000" step="0.5" value="${esc(p.goal)}"></label>
 <p>По умолчанию цель 85. Это ориентир, а не правило вуза. Прикреплённый материал используется один раз.</p>
 <button class="ai-primary" data-ai="view">Проверить данные</button>`,
    );
  }
  const themeOptions = [
    ['dark', 'mono-dark', 'MONO Dark', '#303237'],
    ['light', 'mono-light', 'MONO Light', '#e5e8ed'],
    ['violet', 'aura-violet', 'Violet', '#b69aff'],
    ['solar', 'aura-solar', 'Solar', '#ffaa66'],
    ['ocean', 'aura-ocean', 'Ocean', '#67d8ff'],
    ['lime', 'aura-lime', 'Lime', '#b3df76'],
  ];
  function settings() {
    panel(
      'Настройки AURA',
      `<h3>Подключение</h3>
 <p>${!endpoint ? 'Демо. Адрес Worker не настроен в сборке.' : token ? (available.length ? 'Сервер подключён · ' + esc(endpoint) : 'Демо. На Worker нет доступных моделей.') : 'Демо. Для доступа нужен код AURA с твоего сервера.'}</p>
 ${endpoint ? (token ? '<button class="ai-option" data-ai="logout">Отключиться</button>' : '<label>Код доступа AURA<input type="password" id="ai-access" autocomplete="off" placeholder="Код AURA, не API-ключ"></label><button class="ai-primary" data-ai="login">Подключить</button>') : ''}
 <label>Модель<select id="ai-select"><option value="auto">Авто · основная</option>${available.map((k) => `<option value="${k}" ${k === p.model ? 'selected' : ''}>${esc(models[k].title + ' · ' + models[k].host)}</option>`).join('')}<option value="demo" ${p.model === 'demo' ? 'selected' : ''}>Демо на устройстве</option></select></label>
 <p>Только бесплатный режим. Платных переключений нет. Остаток квоты сервис не сообщает. При ошибке другой сервер выбирается вручную.</p>
 <button class="ai-option" data-ai="context">Учебный контекст ${icon('next', 16)}</button>
 <h3>Диалоги</h3>${toggle('history', 'Хранить новые сообщения на устройстве', p.history)}${toggle('thread', 'Включать предыдущие реплики', p.thread)}
 <p>До шести сообщений из этого чата. В них могут быть старые данные даже из отключённых категорий. Каждый запрос виден перед отправкой.</p>
 <button class="ai-option" data-ai="clear">Удалить всю историю</button>
 <h3>Оформление</h3><div class="ai-themes">${themeOptions.map(([k, id, name, color]) => `<button type="button" data-ai="theme:${k}" aria-pressed="${document.documentElement.dataset.theme === id}"><i aria-hidden="true" style="background:${color}"></i>${name}</button>`).join('')}</div>
 ${toggle('motion', 'Анимации', p.motion)}${toggle('eco', 'Экономичный режим', p.eco)}
 <details><summary>Конфиденциальность</summary><p>Локальные диалоги доступны всем, у кого есть доступ к этому профилю браузера. Они не входят в резервную копию и Supabase. Удаление чата не удаляет созданные задания. В демо нет отправки в ИИ. Голос может обрабатываться сервисом браузера.</p><p>В сети запрос проходит через твой сервер AURA и выбранную модель. Контекст ограничен ближайшими записями. Передача файлов целиком, QR, фотографий, учётных данных и профиля не предусмотрена. Не вставляй личные данные и секреты в текст. Проверяй вывод модели. Сервис не связан с администрацией МГТУ.</p></details>`,
    );
  }

  function preview(ctx) {
    return Object.entries(ctx)
      .map(
        ([k, arr]) =>
          `<h3>${labels[k]}</h3><div class="ai-plain">${esc(arr.join('\n') || 'Нет записей')}</div>`,
      )
      .join('');
  }
  async function login() {
    if (authBusy) return;
    const pass = $('#ai-access').value.trim();
    if (!/^[a-f0-9]{64}$/.test(pass)) throw Error('Нужен 64-значный код AURA.');
    authBusy = true;
    try {
      const res = await fetch(endpoint + '/status', {
        headers: { Authorization: 'Bearer ' + pass },
        cache: 'no-store',
        redirect: 'error',
        referrerPolicy: 'no-referrer',
        signal: AbortSignal.timeout(12000),
      });
      if (!res.ok) throw Error(statusText[res.status] || 'Проверь Worker.');
      const info = await res.json();
      if (!dlg.open || !$('#ai-access')) return;
      available = info.models.filter((k) => Object.hasOwn(models, k));
      own = info.own;
      token = pass;
      p.model = 'auto';
      prefs();
      settings();
    } catch (e) {
      if (e instanceof TypeError) throw Error('Проверь сеть, CORS и адрес Worker.');
      throw e;
    } finally {
      authBusy = false;
    }
  }
  function publishLocal(text, operation) {
    let result;
    try {
      result=operation.message?operation:app.auraAction(operation);
    } catch (e) {
      result={message:'Правка не сохранена. Проверь место на устройстве или обнови страницу.'};
    }
    const post = {
      role: 'assistant',
      content: result.message,
      source: 'Действия · на устройстве',
      localAction: true,
      resultKind: result.undo || result.undone ? 'saved' : 'note',
      undo: result.undo,
    };
    if(result.undone){
      for(const m of chat.messages)if(m.undo===result.undone)m.undo=null;
      log.querySelectorAll('[data-ai^=undo-action]').forEach((b)=>{
        const i=+b.dataset.ai.split(':')[1]; if(!chat.messages[i]?.undo)b.remove();
      });
    }
    if(!chat.messages.length) chat.title=text.slice(0,52);
    chat.messages.push({role:'user',content:text,localAction:true},post);
    input.value='';
    layout();
    message(chat.messages.at(-2),chat.messages.length-2);
    message(post,chat.messages.length-1);
    grow();update();bottom();save();
  }
  function prepare() {
    const text = input.value.trim();
    if (!text || job || !ready || !navigator.onLine) return;
    if (sensitive(text) || sensitive(material))
      throw Error('Похоже на секрет или личные данные. Убери их из текста.');
    const operation=command(text,app);
    if(operation){
      if(material&&!operation.message)throw Error('Для команды убери вложение. Из материалов действия не выполняются.');
      return publishLocal(text,operation);
    }
    const m = model();
    if (!m && material)
      throw Error('Разбор материалов доступен с подключённой моделью. Убери вложение для демо.');
    if (!m) return run({ text, context: snapshot(app, p, text, material) });
    const draft = isTask(text);
    if (draft && material) throw Error('Для черновика убери вложение.');
    const history =
      !p.thread || draft
        ? []
        : chat.messages
            .filter((v) => !v.error && !v.task && !v.localAction)
            .slice(-6)
            .map((v) => ({ role: v.role, content: v.content.slice(0, 1800) }));
    const x = {
      model: m,
      ...(m === 'own' ? { destination: own } : {}),
      receiver: models[m].host,
      mode: p.study ? 'study' : 'chat',
      day: app.dateISO(app.clock()),
      intent: draft ? 'draft' : 'answer',
      text,
      history,
      context: draft ? {} : snapshot(app, p, text, material),
    };
    // Only shrink optional context. The user reviews the exact result below.
    let shortened = false;
    const large = () =>
      JSON.stringify(x).length > 14000 || new TextEncoder().encode(JSON.stringify(x)).length > 42000;
    while (x.history.length && large()) {
      x.history.shift();
      shortened = true;
    }
    while (large()) {
      const rows = Object.values(x.context)
        .filter((rows) => rows.length > 1)
        .sort((a, b) => b.length - a.length)[0];
      if (!rows) break;
      rows.pop();
      shortened = true;
    }
    if (!valid(x))
      throw Error('Слишком много данных или найден секрет. Сократи запрос, историю или контекст.');
    pending = x;
    panel(
      'Перед отправкой',
      `<p>${localHost ? 'На этом компьютере →' : 'Через твой Worker →'} <strong>${esc(x.receiver)} ${m === 'own' ? esc(own) : ''}</strong> · ${esc(models[m].title)} · ${x.day} МСК</p>
 <h3>${draft ? 'Черновик задания' : 'Сообщение'}</h3><div class="ai-plain">${esc(text)}</div>
 ${!draft && chat.messages.length ? toggle('thread', 'Включать предыдущие реплики', p.thread) : ''}
 ${shortened ? '<p>Список сокращён до лимита запроса. Ниже показано всё, что уйдёт модели.</p>' : ''}
 ${history.length ? '<h3>Предыдущие реплики</h3>' + history.map((h) => '<div class="ai-plain">' + esc(h.role + ' · ' + h.content) + '</div>').join('') : ''}
 ${preview(x.context) || '<p>Без учебных данных.</p>'}
 <p>Проверь, что здесь нет личной информации. Код доступа не передаётся модели.</p>
 <button class="ai-primary" data-ai="confirm">Отправить · ${esc(x.receiver)}</button><button class="ai-option" data-ai="context">Изменить контекст</button>`,
    );
  }
  async function run(x) {
    if (job || !navigator.onLine) return;
    const first = !chat.messages.length;
    const original = chat;
    const controller = new AbortController(),
      j = (job = { controller, started: false });
    const user = { role: 'user', content: x.text };
    if (!chat.messages.length) chat.title = x.text.replace(/\s+/g, ' ').slice(0, 52);
    chat.messages.push(user);
    layout();
    if (first && p.motion && !matchMedia('(prefers-reduced-motion:reduce)').matches) {
      canvas.animate(
        [
          { transform: 'scale(1.12)', opacity: 0.35 },
          { transform: 'scale(1)', opacity: 1 },
        ],
        { duration: 190, easing: 'cubic-bezier(.22,.72,.2,1)' },
      );
    }
    message(user, chat.messages.length - 1);
    const m = { role: 'assistant', content: '', source: x.model ? models[x.model].title : 'Демо' };
    const index = chat.messages.length,
      el = message(m, index, true);
    input.value = '';
    material = '';
    grow();
    update();
    bottom();
    const timeout = setTimeout(() => controller.abort('timeout'), 75000);
    let frame = 0,
      broken = false,
      follow = true;
    const track = () => {
      follow = near();
    };
    feed.addEventListener('scroll', track, { passive: true });
    const draw = () => {
      frame = 0;
      el.firstChild.textContent = m.content;
      if (follow) bottom();
    };
    try {
      save();
      if (!x.model) {
        const local = localReply(x.text, x.context, app);
        m.content = local.text;
        if (local.task) m.task = local.task;
      } else {
        const response = await fetch(endpoint + '/chat', {
          method: 'POST',
          headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
          cache: 'no-store',
          redirect: 'error',
          referrerPolicy: 'no-referrer',
          body: JSON.stringify(x),
          signal: controller.signal,
        });
        if (!response.ok) {
          if (response.status === 401) {
            available = [];
            token = '';
          }
          throw Error(statusText[response.status] || 'Сервис временно недоступен.');
        }
        if (x.intent === 'draft') {
          const { task } = await response.json();
          if (!taskOK(task)) throw Error('Некорректный черновик.');
          m.task = task;
          m.content = 'Проверь данные перед добавлением.';
        } else
          await readSSE(response.body, (part) => {
            if (!j.started) {
              el.firstChild.classList.remove('writing');
              j.started = true;
              ball.state('stream');
            }
            m.content += part;
            if (!frame) frame = requestAnimationFrame(draw);
          });
      }
    } catch (e) {
      const reason = controller.signal.reason;
      broken = reason !== 'stop';
      const msg =
        reason === 'stop'
          ? 'Остановлено'
          : reason === 'timeout'
            ? statusText[504]
            : !navigator.onLine
              ? 'Связь потеряна. История доступна.'
              : Object.values(statusText).includes(e.message)
                ? e.message
                : 'Ошибка связи или неполный ответ. Проверь подключение и повтори запрос.';
      m.error = true;
      m.content += (m.content ? '\n\n' : '') + msg;
      if (x.intent === 'draft' && broken) {
        m.task = parseTask(x.text, app);
        m.content += ' Локальный черновик для проверки.';
      }
    } finally {
      clearTimeout(timeout);
      cancelAnimationFrame(frame);
      feed.removeEventListener('scroll', track);
      original.messages.push(m);
      finish(el, m, index);
      job = null;
      save();
      update();
      if (follow) bottom();
      if (broken && navigator.onLine) {
        ball.state('error');
        setTimeout(() => {
          if (!job) ball.state(state());
        }, 2700);
      }
    }
  }
  function draft(i) {
    const task = chat.messages[i]?.task;
    if (!task || chat.messages[i].added) return;
    const options = (o, v) =>
      Object.entries(o)
        .map(([k, name]) => `<option value="${esc(k)}" ${k === v ? 'selected' : ''}>${esc(name)}</option>`)
        .join('');
    panel(
      'Новое задание',
      `<label>Предмет<select id="ai-sub"><option value="">Выбери предмет</option>${options(app.subjects, task.sub)}</select></label>
 <label>Название<input maxlength="140" id="ai-taskname" value="${esc(task.title)}"></label>
 <label>Описание<textarea id="ai-note" maxlength="800" rows="3">${esc(task.note)}</textarea></label>
 <label>Срок по Москве<input type="date" id="ai-date" value="${esc(task.date)}"></label>
 <label>Категория<select id="ai-cat">${options(Object.fromEntries(categories.map((c) => [c, c])), task.category)}</select></label>
 <button class="ai-primary" data-ai="commit:${i}">Добавить в задания</button>`,
    );
  }
  function commit(i) {
    const m = chat.messages[i];
    if (!m?.task || m.added) return;
    const task = {
      sub: $('#ai-sub').value,
      title: $('#ai-taskname').value.trim(),
      date: $('#ai-date').value,
      note: $('#ai-note').value.trim(),
      category: $('#ai-cat').value,
    };
    if (!taskOK(task)) throw Error('Укажи предмет, название, проверь срок и личные данные.');
    if (
      task.date &&
      task.date < app.dateISO(app.clock()) &&
      !confirm('Этот срок уже прошёл. Всё равно добавить?')
    )
      return;
    app.createTask(task);
    m.added = true;
    m.task = task;
    save();
    dlg.close();
    const el = log.children[i];
    el.querySelector('.ai-draft')?.remove();
    finish(el, m, i);
    notice('Задание добавлено');
  }
  let books = [];
  async function attach() {
    panel(
      'Учебный материал',
      `<p>Текст, код или PDF с текстовым слоем до 10 МБ. У PDF читаются первые 10 страниц. Выбери фрагмент до 5 000 знаков. Он будет доступен для одного запроса.</p>
 <input type="file" id="ai-upload" accept=".txt,.md,.pdf,.c,.h,.hpp,.cpp,.py,.js,.csv,.tex">
 <div id="ai-books"></div>
 <textarea id="ai-excerpt" rows="7" placeholder="Вставь фрагмент или выбери файл">${esc(material)}</textarea>
 <p id="ai-size"></p><button class="ai-primary" data-ai="use">Прикрепить текст</button>
 <button class="ai-option" data-ai="remove">Убрать материал</button>`,
    );
    const box = $('#ai-books');
    books = await app.books();
    if (books.length && root.contains(box))
      box.innerHTML =
        '<label>Из учебных материалов<select id="ai-book"><option value="">Выбрать файл</option>' +
        books.map((b, i) => '<option value="' + i + '">' + esc(b.name) + '</option>').join('') +
        '</select></label>';
  }
  async function loadFile(f) {
    const el = $('#ai-excerpt');
    if (!f) return;
    $('#ai-size').textContent = 'Читаю на устройстве…';
    el.disabled = true;
    dlg.querySelector('[data-ai="use"]').disabled = true;
    try {
      const t = await extract(f);
      if (root.contains(el)) {
        el.value = t;
        $('#ai-size').textContent = 'Извлечено знаков: ' + t.length + '. Будут взяты первые 5 000.';
      }
    } catch (e) {
      if (root.contains(el)) $('#ai-size').textContent = 'Не удалось прочитать файл. Вставь текст вручную.';
    } finally {
      if (root.contains(el)) {
        el.disabled = false;
        dlg.querySelector('[data-ai="use"]').disabled = false;
      }
    }
  }
  function dictate() {
    if (speechJob) return speechJob.stop();
    if (!confirm('Распознавание речи может передать звук сервису браузера. Начать запись?')) return;
    const rec = (speechJob = new speech());
    rec.lang = 'ru-RU';
    const button = $('[data-ai="voice"]');
    rec.onresult = (e) => fill((input.value + ' ' + e.results[0][0].transcript).trim().slice(0, 3200));
    rec.onend = () => {
      speechJob = null;
      button.classList.remove('listening');
    };
    rec.onerror = () => {
      notice('Не удалось распознать речь. Проверь микрофон.');
      rec.onend();
    };
    button.classList.add('listening');
    try {
      rec.start();
    } catch {
      rec.onerror();
    }
  }
  async function act(b) {
    const [a, k] = b.dataset.ai.split(':'),
      i = Number(k);
    if (a === 'close') return dlg.close();
    if (a === 'copy' || a === 'copycode') {
      const text = a === 'copy' ? chat.messages[i].content : b.parentNode.querySelector('code').textContent;
      try {
        await navigator.clipboard.writeText(text);
        notice('Скопировано');
      } catch {
        prompt('Скопируй текст', text);
      }
      return;
    }
    if (a === 'send') return job ? job.controller.abort('stop') : prepare();
    if (job) return notice('Сначала останови генерацию.');
    await init;
    if (a === 'new') {
      restore(fresh());
      return;
    }
    if (a === 'history') {
      search = '';
      history();
      return;
    }
    if(a==='undo-action'){
      const id=chat.messages[i]?.undo;
      if(id)return publishLocal('Отмени последнюю правку',{op:'undo',id});
      return;
    }
    if (a === 'open') return restore(p.history ? all[i] : structuredClone(all[i]));
    if (a === 'rename') {
      const c = all[i],
        name = prompt('Название диалога', c.title)?.trim().slice(0, 80);
      if (name) {
        await queue;
        await records('save', c.id, { ...c, title: name });
        c.title = name;
        c.rev++;
        list();
      }
      return;
    }
    if (a === 'delete' || a === 'clear') {
      const c = all[i];
      if (
        !confirm(
          a === 'clear' ? 'Удалить все диалоги с этого устройства?' : 'Удалить диалог «' + c.title + '»?',
        )
      )
        return;
      await queue;
      await records(a === 'clear' ? 'clear' : 'remove', c?.id);
      all = a === 'clear' ? [] : all.filter((v) => v !== c);
      if (a === 'clear' || chat === c) {
        chat = fresh();
        log.replaceChildren();
        layout();
      }
      if (a === 'delete') list();
      else dlg.close();
      return;
    }
    if (a === 'edit' || a === 'retry') {
      if (input.value && !confirm('Заменить текущий ввод?')) return;
      fill(chat.messages[a === 'edit' ? i : i - 1].content);
      if (a === 'retry') prepare();
      return;
    }
    if (a === 'login') return login();
    if (a === 'logout') {
      token = '';
      available = [];
      p.model = 'auto';
      prefs();
      settings();
      return;
    }
    if (a === 'theme') {
      const theme = themeOptions.find(([key]) => key === k);
      if (!theme) return;
      app.theme(theme[1]);
      dlg
        .querySelectorAll('.ai-themes button')
        .forEach((t) => t.setAttribute('aria-pressed', String(t === b)));
      return;
    }
    if (a === 'settings') return settings();
    if (a === 'context') {
      pending = null;
      return context();
    }
    if (a === 'view')
      return panel(
        'Выбранные данные',
        (preview(snapshot(app, p, input.value, material)) || '<p>Нет подключённых данных.</p>') +
          '<button class="ai-option" data-ai="context">Изменить</button>',
      );
    if (a === 'attach') return attach();
    if (a === 'use' || a === 'remove') {
      const t = $('#ai-excerpt').value.trim().slice(0, 5000);
      if (a === 'use' && (!t || sensitive(t)))
        throw Error('Нужен текст без секретов или персональных данных.');
      material = a === 'use' ? t : '';
      dlg.close();
      update();
      return;
    }
    if (a === 'voice') return dictate();
    if (a === 'quick') {
      const [, , , query, grants] = actions[i];
      if (input.value && !confirm('Заменить текст сообщения?')) return;
      fill(query, i === 1);
      const missing = grants.filter((g) => !p.study || !p.grants.includes(g));
      if (missing.length) {
        if (
          !confirm(
            'Подключить к учебному режиму «' +
              missing.map((g) => labels[g]).join('», «') +
              '»? Настройку можно отключить в контексте.',
          )
        )
          return;
        p.study = true;
        p.grants = [...new Set([...p.grants, ...grants])];
        prefs();
      }
      if (i !== 1) {
        input.blur();
        prepare();
      }
      return;
    }
    if (a === 'confirm' && pending && token && navigator.onLine) {
      const x = pending;
      pending = null;
      dlg.close();
      return run(x);
    }
    if (a === 'draft') return draft(i);
    if (a === 'commit') return commit(i);
  }
  root.addEventListener('click', (e) => {
    const b = e.target.closest('button[data-ai]');
    if (!b) return;
    if (navigator.vibrate && !matchMedia('(prefers-reduced-motion: reduce)').matches) navigator.vibrate(8);
    act(b).catch(fail);
  });
  root.addEventListener('input', (e) => {
    if (e.target === input) {
      grow();
      update();
    }
    if (e.target.id === 'ai-search') {
      search = e.target.value;
      list();
    }
  });
  root.addEventListener('change', (e) => {
    if (e.target === input) return;
    const t = e.target,
      [key, k] = (t.dataset.pref || '').split(':');
    if (key === 'grant') {
      if (t.checked) {
        p.grants = [...new Set([...p.grants, k])];
        p.study = true;
        $('[data-pref="study"]').checked = true;
      } else p.grants = p.grants.filter((g) => g !== k);
    } else if (key) {
      if (key === 'history') {
        if (
          !confirm(
            'Начать новый диалог с изменённым режимом хранения? Сохранённая история останется на устройстве.',
          )
        ) {
          t.checked = p.history;
          return;
        }
        chat = fresh();
        log.replaceChildren();
        layout();
      }
      p[key] = t.checked;
      if (key === 'thread' && pending && $('#ai-dialog [data-ai="confirm"]')) {
        prefs();
        try {
          prepare();
        } catch (err) {
          pending = null;
          $('#ai-dialog [data-ai="confirm"]').disabled = true;
          fail(err);
        }
        return;
      }
    } else if (t.id === 'ai-goal') {
      p.goal = t.valueAsNumber >= 1 && t.valueAsNumber <= 1000 ? t.valueAsNumber : 85;
      t.value = p.goal;
    } else if (t.id === 'ai-select') p.model = t.value;
    else if (t.id === 'ai-upload') return loadFile(t.files[0]);
    else if (t.id === 'ai-book' && t.value !== '') {
      const b = books[+t.value];
      return loadFile(new File([b.blob], b.name));
    }
    prefs();
  });
  input.onkeydown = (e) => {
    if (
      e.key === 'Enter' &&
      !e.isComposing &&
      !e.shiftKey &&
      (e.ctrlKey || e.metaKey || matchMedia('(pointer:fine)').matches)
    ) {
      e.preventDefault();
      if (!job)
        try {
          prepare();
        } catch (err) {
          fail(err);
        }
    }
  };
  window.addEventListener('offline', () => {
    if (pending) dlg.close();
    job?.controller.abort('offline');
    update();
  });
  window.addEventListener('online', update);
  window.addEventListener('resize', () => {
    if (active) grow();
  });
  window.addEventListener('pagehide', () => {
    token = '';
    available = [];
    pending = null;
    dlg.close();
    dlg.replaceChildren();
    job?.controller.abort('stop');
    speechJob?.abort();
    update();
  });
  return {
    resume(main) {
      if (!active) {
        main.append(root);
        active = true;
        layout();
        feed.scrollTop = savedY;
        grow();
        ball.show(true);
      }
      update();
    },
    pause() {
      if (!active) return;
      active = false;
      savedY = feed.scrollTop;
      ball.show(false);
      speechJob?.abort();
      dlg.close();
    },
  };
};
