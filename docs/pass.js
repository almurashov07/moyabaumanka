window.BMPass = (() => {
  'use strict';
  function passDB() {
    return new Promise((resolve, reject) => {
      const r = indexedDB.open('bm62_private_pass', 1);
      r.onupgradeneeded = () => r.result.createObjectStore('images');
      r.onsuccess = () => resolve(r.result);
      r.onerror = () => reject(r.error);
    });
  }
  async function passImage(file) {
    const db = await passDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction('images', file !== undefined ? 'readwrite' : 'readonly'),
        store = tx.objectStore('images'),
        r = file === null ? store.delete('qr') : file ? store.put(file, 'qr') : store.get('qr');
      tx.oncomplete = () => {
        db.close();
        resolve(r.result);
      };
      tx.onerror = () => {
        db.close();
        reject(tx.error);
      };
      tx.onabort = () => {
        db.close();
        reject(tx.error);
      };
    });
  }
  async function openPass() {
    if (document.getElementById('tg-pass')) return;
    const d = document.createElement('dialog');
    d.id = 'tg-pass';
    d.setAttribute('aria-label', 'Пропуск');
    d.innerHTML =
      '<header><strong>Пропуск</strong><button type="button" class="tg-pass-close" aria-label="Закрыть">×</button></header><div class="tg-pass-body"><img alt="QR-код пропуска" hidden><p>Выбери фотографию своего пропуска</p></div><footer><div><button id="pick-pass" disabled>Выбрать фото</button><button id="delete-pass" hidden>Удалить</button></div><input type="file" accept="image/png,image/jpeg,image/webp,image/heic,image/heif,image/avif" hidden><small role="status">Фото хранится только на этом устройстве</small></footer>';
    document.body.append(d);
    let url = '';
    const img = d.querySelector('img'),
      msg = d.querySelector('p'),
      info = d.querySelector('small'),
      del = d.querySelector('#delete-pass'),
      input = d.querySelector('input'),
      pick = d.querySelector('#pick-pass');
    const busy = (v) => {
      pick.disabled = del.disabled = v;
    };
    function show(blob) {
      if (!d.isConnected) return;
      if (url) URL.revokeObjectURL(url);
      if (blob) {
        url = URL.createObjectURL(blob);
        img.src = url;
      } else img.removeAttribute('src');
      pick.textContent = blob ? 'Заменить фото' : 'Выбрать фото';
      img.hidden = del.hidden = !blob;
      msg.hidden = !!blob;
      info.textContent = 'Фото хранится только на этом устройстве';
    }
    d.addEventListener('close', () => {
      if (url) URL.revokeObjectURL(url);
      d.remove();
      document.documentElement.classList.remove('tg-pass-open');
    });
    d.querySelector('button').onclick = () => d.close();
    img.onerror = () => {
      info.textContent = 'Не удалось показать файл. Выбери другое фото.';
    };
    pick.onclick = () => input.click();
    del.onclick = async () => {
      if (!confirm('Удалить фото пропуска с этого устройства?')) return;
      busy(true);
      try {
        await passImage(null);
        show(null);
      } catch {
        info.textContent = 'Не удалось удалить фото';
      } finally {
        busy(false);
      }
    };
    input.onchange = async () => {
      const f = input.files[0];
      input.value = '';
      if (!f) return;
      if (!/^image\/(png|jpeg|webp|heic|heif|avif)$/i.test(f.type) || f.size > 20e6) {
        info.textContent = 'Выбери фотографию до 20 МБ';
        return;
      }
      busy(true);
      const tmp = URL.createObjectURL(f);
      try {
        const check = new Image();
        check.src = tmp;
        await check.decode();
        if (!d.open) return;
        await passImage(f);
        show(f);
      } catch {
        info.textContent =
          'Фото не сохранено. Проверь формат, свободное место и режим приватного просмотра.';
      } finally {
        URL.revokeObjectURL(tmp);
        busy(false);
      }
    };
    d.showModal();
    document.documentElement.classList.add('tg-pass-open');
    try {
      show(await passImage());
    } catch {
      msg.textContent = 'Хранилище недоступно. Проверь режим браузера.';
    } finally {
      busy(false);
    }
  }

  return Object.freeze({ open: openPass });
})();
