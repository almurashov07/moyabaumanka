// Per-chat writes only. Reject stale revisions, including deletes from another tab.
export async function records(op, id, chat) {
  const db = await new Promise((ok, fail) => {
    const req = indexedDB.open('bm80-aura:' + new URL('.', location.href).pathname, 1);
    req.onupgradeneeded = () => req.result.createObjectStore('chats');
    req.onsuccess = () => ok(req.result);
    req.onerror = () => fail(req.error);
  });
  try {
    return await new Promise((ok, fail) => {
      const tx = db.transaction('chats', op === 'list' ? 'readonly' : 'readwrite'),
        s = tx.objectStore('chats');
      let result;
      if (op === 'list') s.getAll().onsuccess = (e) => (result = e.target.result);
      else if (op === 'clear') s.clear();
      else if (op === 'remove') s.delete(id);
      else
        s.get(id).onsuccess = (e) => {
          const prev = e.target.result;
          if ((prev?.rev || 0) !== chat.rev) {
            tx.abort();
            return;
          }
          s.put({ ...chat, rev: chat.rev + 1 }, id);
        };
      tx.oncomplete = () => ok(result);
      tx.onabort = () => fail(Error('Не удалось записать историю. Проверь место и другие вкладки.'));
    });
  } finally {
    db.close();
  }
}
export async function extract(file) {
  if (!file || !file.size || file.size > 10 * 1024 * 1024) throw Error('Выбери непустой файл до 10 МБ.');
  if (/\.(txt|md|cpp|h|hpp|c|py|js|csv|tex)$/i.test(file.name)) {
    const text = await file.slice(0, 24000).text();
    if (text.includes('\0') || text.includes('\ufffd\ufffd')) throw Error('Нужен текст в UTF-8.');
    return text;
  }
  if (!/\.pdf$/i.test(file.name)) throw Error('Поддерживаются текст, код и PDF с текстовым слоем.');
  const pdf = await import('./pdf.min.mjs');
  pdf.GlobalWorkerOptions.workerSrc = new URL('pdf.worker.min.mjs', document.baseURI).href;
  const job = pdf.getDocument({
    data: await file.arrayBuffer(),
    isEvalSupported: false,
    useWorkerFetch: false,
    disableFontFace: true,
    stopAtErrors: true,
  });
  try {
    const doc = await job.promise;
    let text = '';
    for (let i = 1; i <= Math.min(doc.numPages, 10) && text.length < 15000; i++) {
      const page = await doc.getPage(i);
      const layer = await page.getTextContent();
      text += layer.items.map((v) => v.str).join(' ') + '\n';
      page.cleanup();
    }
    if (!text.trim()) throw Error('Нет текстового слоя. Вставь фрагмент вручную.');
    return text;
  } finally {
    await job.destroy();
  }
}
