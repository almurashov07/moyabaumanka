/* Supabase REST integration. No privileged credentials. */
(function (root) {
  'use strict';
  const URL = 'https://gfznqvbfexwzdbwyorsk.supabase.co',
    KEY = 'sb_publishable_vnP4MNkXATuXL8kRaHutXg_BqV5mG4z';
  const equal = (a, b) =>
    Object.keys(a || {}).length === Object.keys(b || {}).length &&
    Object.keys(a || {}).every((k) => a[k] === b[k]);
  function merge(base, local, remote, keys) {
    const result = {},
      conflicts = [];
    for (const k of keys) {
      const b = base[k],
        l = local[k],
        r = remote[k];
      let v;
      if (l === r || r === b) v = l;
      else if (l === b) v = r;
      else {
        conflicts.push(k);
        continue;
      }
      if (v !== undefined) result[k] = v;
    }
    return { result, conflicts };
  }
  function create({
    storage,
    keys,
    validateSnapshot,
    blocked = () => false,
    fetcher = fetch,
    apply,
    changed = () => {},
    confirm = () => false,
    canApply = () => true,
  }) {
    const authKey = 'bm521_auth',
      metaKey = 'bm521_meta';
    let session = null,
      busy = false,
      status = 'Не подключено';
    const read = (k) => {
      try {
        return JSON.parse(storage.getItem(k));
      } catch {
        return null;
      }
    };
    const save = (k, v) => storage.setItem(k, JSON.stringify(v));
    const snapshot = () =>
      Object.fromEntries(
        keys.filter((k) => storage.getItem(k) !== null).map((k) => [k, storage.getItem(k)]),
      );
    const validate = (x) => {
      if (validateSnapshot) return validateSnapshot(x);
      if (
        !x ||
        typeof x !== 'object' ||
        Array.isArray(x) ||
        Object.entries(x).some(([k, v]) => !keys.includes(k) || typeof v !== 'string')
      )
        throw Error('Несовместимые облачные данные');
      for (const [k, v] of Object.entries(x)) {
        if (
          ![
            'bauman_exam_draw_migrated',
            'baumanka_fun_hamster_taps',
            'baumanka_fun_sign',
            'nova_theme',
            'baumanka_hamster_skin_v181',
            'baumanka_auto_season_v32',
            'baumanka_exam_mode_v33',
            'baumanka_notify_v33',
            'bm34_sidebar',
          ].includes(k)
        )
          JSON.parse(v);
      }
      return x;
    };
    function state() {
      return { email: session?.user?.email || '', connected: !!session, busy, status };
    }
    function report(s) {
      status = s;
      changed(state());
    }
    async function request(path, { method = 'GET', body, token, prefer } = {}) {
      const headers = { apikey: KEY, 'Content-Type': 'application/json' };
      if (token) headers.Authorization = 'Bearer ' + token;
      if (prefer) headers.Prefer = prefer;
      const controller = new AbortController(),
        timer = setTimeout(() => controller.abort(), 15000);
      let r;
      try {
        r = await fetcher(URL + path, {
          method,
          headers,
          body: body === undefined ? undefined : JSON.stringify(body),
          cache: 'no-store',
          signal: controller.signal,
        });
      } finally {
        clearTimeout(timer);
      }
      if (!r.ok) throw Error('Ошибка сервера (' + r.status + '). Проверь соединение и настройки доступа.');
      return r.status === 204 ? null : r.json();
    }
    function setSession(s) {
      if (!s?.access_token || !s?.refresh_token || !s?.user?.id) throw Error('Некорректная сессия');
      session = s;
      save(authKey, s);
    }
    async function token() {
      if (!session) throw Error('Войдите в аккаунт');
      if ((session.expires_at || 0) < Date.now() / 1000 + 90) {
        setSession(
          await request('/auth/v1/token?grant_type=refresh_token', {
            method: 'POST',
            body: { refresh_token: session.refresh_token },
          }),
        );
      }
      return session.access_token;
    }
    async function login(email, password) {
      if (busy) return;
      busy = true;
      try {
        setSession(
          await request('/auth/v1/token?grant_type=password', {
            method: 'POST',
            body: { email, password },
          }),
        );
        report('Вход выполнен. Подтвердите первую синхронизацию.');
      } finally {
        busy = false;
        changed(state());
      }
    }
    function logout() {
      if (busy) return;
      session = null;
      storage.removeItem(authKey);
      storage.removeItem(metaKey);
      report('Отключено. Локальные данные сохранены.');
    }
    async function sync(manual = false) {
      if (!session || busy) return;
      if (blocked()) return report('Обмен приостановлен. Проверь локальные данные.');
      busy = true;
      try {
        report('Синхронизация…');
        const t = await token(),
          uid = session.user.id,
          path = '/rest/v1/baumanka_sync?user_id=eq.' + encodeURIComponent(uid),
          rows = await request(path + '&select=data,revision', { token: t });
        const row = rows[0],
          local = validate(snapshot()),
          meta = read(metaKey),
          known = meta?.uid === uid && meta.base && typeof meta.base === 'object';
        let result;
        if (blocked() || read(authKey)?.user?.id !== uid) throw Error('Сессия изменилась');
        if (
          row &&
          (!Number.isSafeInteger(row.revision) ||
            row.revision < 0 ||
            (known && row.revision < meta.revision))
        )
          throw Error('Проверь версию облачной записи');
        if (known) validate(meta.base);
        if (!known) {
          if (!manual) {
            report('Требуется первая синхронизация');
            return;
          }
          if (!row || Object.keys(validate(row.data)).length === 0) {
            if (!confirm('Облако пустое. Загрузить текущие данные этого устройства?'))
              return report('Отменено');
            result = local;
          } else {
            const remote = validate(row.data);
            if (
              confirm(
                'В облаке уже есть данные. Загрузить их на это устройство? Одноимённые разделы заменятся, остальные будут добавлены в облако. Локальная копия сохранится.',
              )
            )
              result = { ...local, ...remote };
            else {
              report('Отменено. Данные не изменены');
              return;
            }
          }
        } else if (!row) {
          report(
            'Облачная запись отсутствует. Отключите и подключите аккаунт заново для подтверждения загрузки.',
          );
          return;
        } else {
          const remote = validate(row.data),
            m = merge(meta.base, local, remote, keys);
          if (m.conflicts.length) {
            report(
              'Конфликт данных: ' +
                m.conflicts.length +
                ' разделов. Автоматическая перезапись остановлена.',
            );
            if (!manual) return;
            if (
              !confirm(
                'Есть изменения на обоих устройствах. Оставить локальные версии конфликтующих разделов? При отмене данные останутся без изменений.',
              )
            )
              return report('Отменено');
            save('bm70_remote_conflict', { created: new Date().toISOString(), storage: remote });
            for (const k of m.conflicts) if (local[k] !== undefined) m.result[k] = local[k];
          }
          result = m.result;
        }
        if (blocked() || read(authKey)?.user?.id !== uid || !equal(snapshot(), local)) {
          report('Данные изменились во время обмена. Повторите синхронизацию.');
          return;
        }
        if (known && !manual && Object.keys(local).some((k) => !(k in result)))
          return report('Облако удаляет разделы. Требуется ручное подтверждение');
        if (
          known &&
          manual &&
          Object.keys(local).some((k) => !(k in result)) &&
          !confirm('В облаке удалены разделы. Применить удаление на устройстве?')
        )
          return report('Отменено');
        if (!equal(local, result) && !canApply()) {
          report('Закончите редактирование для загрузки облачных данных');
          return;
        }
        const remoteChanged = !row || !equal(result, row.data);
        let revision = row?.revision || 0;
        if (remoteChanged) {
          const payload = { data: result, revision: revision + 1, updated_at: new Date().toISOString() };
          const written = await request(
            row ? path + '&revision=eq.' + revision : '/rest/v1/baumanka_sync',
            {
              method: row ? 'PATCH' : 'POST',
              body: row ? payload : { ...payload, user_id: uid },
              token: t,
              prefer: 'return=representation',
            },
          );
          if (!written?.length) throw Error('Данные в облаке изменились. Повторите обмен.');
          revision = written[0].revision;
        }
        if (blocked() || read(authKey)?.user?.id !== uid || !equal(snapshot(), local)) {
          report('Локальные данные изменились. Повторите обмен.');
          return;
        }
        if (!equal(local, result)) {
          if (!canApply()) {
            report('Закончите редактирование для загрузки облачных данных');
            return;
          }
          save('bm521_before_pull', { created: new Date().toISOString(), storage: local });
          apply(result, keys);
          try {
            save(metaKey, { uid, base: result, revision });
          } catch {
            apply(local, keys);
            throw Error('Не хватает места для данных синхронизации');
          }
          report('Синхронизировано. Обновление интерфейса…');
          root.location?.reload();
          return;
        }
        save(metaKey, { uid, base: result, revision });
        report(
          'Синхронизировано · ' +
            new Date().toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' }),
        );
      } catch (err) {
        report(
          err.name === 'AbortError' || err.name === 'TypeError'
            ? 'Нет связи с облаком. Повтори обмен позже.'
            : err.message || 'Ошибка синхронизации',
        );
      } finally {
        busy = false;
        changed(state());
      }
    }
    session = read(authKey);
    if (!session?.user?.id || !session.access_token || !session.refresh_token) session = null;
    if (session) status = 'Подключено';
    return { state, login, logout, sync, snapshot };
  }
  const api = { create, merge };
  if (typeof module !== 'undefined') module.exports = api;
  else root.BMCloud = api;
})(typeof window !== 'undefined' ? window : globalThis);
