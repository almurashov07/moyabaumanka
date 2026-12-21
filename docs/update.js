/* A waiting worker must never refresh another tab's editor. */
(async () => {
  if (!('serviceWorker' in navigator) || !location.protocol.startsWith('http')) return;
  const sw = navigator.serviceWorker;
  let accepting = false;
  sw.addEventListener('controllerchange', () => {
    if (accepting) location.reload();
  });
  function offer(w) {
    if (!w || !sw.controller || document.getElementById('update-banner')) return;
    const note = document.createElement('div');
    note.className = 'release-alert';
    note.id = 'update-banner';
    note.setAttribute('role', 'status');
    note.innerHTML = '<span>Доступно обновление</span><button>Обновить</button><button>Позже</button>';
    note.lastChild.onclick = () => note.remove();
    note.querySelector('button').onclick = () => {
      if (document.querySelector('dialog[open],.ai-open,.sheet,form[data-dirty],.bento-editing,html[data-focusing]')) {
        note.firstChild.textContent = 'Сначала заверши редактирование или таймер';
        return;
      }
      if (w.state === 'activated') {
        location.reload();
        return;
      }
      accepting = true;
      w.postMessage({ type: 'ACTIVATE' });
    };
    document.getElementById('page-scroll').prepend(note);
  }
  try {
    const reg = await sw.register('./sw.js', { updateViaCache: 'none' });
    offer(reg.waiting);
    const watch = (w) =>
      w?.addEventListener('statechange', () => {
        if (w.state === 'installed') offer(w);
      });
    watch(reg.installing);
    reg.addEventListener('updatefound', () => watch(reg.installing));
    let last = Date.now();
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden && navigator.onLine && Date.now() - last > 3600000) {
        last = Date.now();
        reg.update().catch(() => {});
      }
    });
  } catch {
    if (navigator.onLine && !sw.controller) {
      const msg = document.createElement('p');
      msg.className = 'release-alert';
      msg.id = 'offline-warning';
      msg.setAttribute('role', 'status');
      msg.textContent = 'Не удалось включить работу без сети.';
      const dismiss = document.createElement('button');
      dismiss.textContent = 'Закрыть';
      dismiss.onclick = () => msg.remove();
      msg.append(dismiss);
      document.getElementById('page-scroll')?.prepend(msg);
    }
  }
})();
