try {
  document.documentElement.dataset.theme = localStorage.getItem('nova_theme') || 'aura-violet';
} catch {}
setTimeout(() => {
  const box = document.querySelector('.startup');
  if (!box) return;
  box.textContent = 'Не удалось запустить приложение. Проверь сеть и разрешение на хранение данных. ';
  const b = document.createElement('button');
  b.textContent = 'Повторить';
  b.onclick = () => location.reload();
  box.append(b);
}, 7000);
