const PROTOCOL = 'synodal-offline-v1';
const MIB = 1024 * 1024;
const sizes = new Intl.NumberFormat('ru', { maximumFractionDigits: 1 });

function sizeLabel(bytes) {
  return sizes.format(bytes < MIB ? bytes / 1024 : bytes / MIB) + (bytes < MIB ? ' КБ' : ' МБ');
}

function message(worker, action, id, timeout = 4000) {
  if (!worker) return Promise.reject(new Error('unavailable'));
  return new Promise((resolve, reject) => {
    const channel = new MessageChannel();
    const done = (error, value) => {
      clearTimeout(timer);
      channel.port1.close();
      if (error) reject(error);
      else resolve(value);
    };
    const timer = setTimeout(() => done(new Error('timeout')), timeout);
    channel.port1.onmessage = ({ data }) => data?.ok ? done(null, data.value) : done(new Error(data?.code || 'unavailable'));
    channel.port1.onmessageerror = () => done(new Error('unavailable'));
    try { worker.postMessage({ protocol: PROTOCOL, action, id }, [channel.port2]); }
    catch (error) { done(error); }
  });
}

function button(label, title, action) {
  const node = document.createElement('button');
  node.type = 'button';
  node.className = 'chip-btn';
  node.textContent = label;
  node.setAttribute('aria-label', title);
  node.onclick = action;
  return node;
}

const errors = {
  quota: 'Не хватило места для офлайн-пакета.',
  integrity: 'Файл не совпадает с текущей версией. Попробуйте позже.',
  timeout: 'Ответ не получен. Проверьте сеть и обновите список.'
};

export async function connectOffline({ canReload }) {
  const list = document.getElementById('offline-package-list');
  const status = document.getElementById('offline-status-text');
  const refreshButton = document.getElementById('btn-offline-refresh');
  const downloadAllButton = document.getElementById('btn-cache-all');
  const banner = document.getElementById('pwa-update-banner');
  const updateText = document.getElementById('pwa-update-text');
  const updateButton = document.getElementById('btn-pwa-update');
  if (!list || !status || !refreshButton || !downloadAllButton || !banner || !updateButton) return;
  const sw = navigator.serviceWorker;
  if (!sw) {
    status.textContent = 'Для офлайн-пакетов нужен совместимый браузер и безопасное подключение (HTTPS).';
    return;
  }
  let registration;
  let previousController = sw.controller;
  let reloadRequested = false;
  let needsReload = false;
  let packages = [];
  let running = false;
  let refreshGen = 0;
  let updatePending = false;
  const errorsById = new Map();
  const controller = () => sw.controller || registration?.active;

  function showUpdate() {
    banner.hidden = !(registration?.waiting && sw.controller) && !needsReload;
    if (!banner.hidden && !updatePending) {
      updateText.textContent = 'Доступна новая версия. Завершите редактирование перед перезапуском.';
      updateButton.disabled = false;
    }
  }

  function render() {
    const focused = document.activeElement?.dataset?.offlineAction;
    downloadAllButton.disabled = running || !packages.some(asset => !asset.stored);
    refreshButton.disabled = running || !controller();
    list.replaceChildren();
    for (const asset of packages) {
      const row = document.createElement('li');
      const name = document.createElement('strong');
      name.textContent = asset.label;
      const details = document.createElement('p');
      details.className = 'card-desc';
      details.textContent = sizeLabel(asset.bytes) + ' · ' + (asset.stored ? 'Сохранено офлайн' : 'Не скачано');
      const actions = document.createElement('div');
      actions.className = 'settings-btn-row';
      const err = errorsById.get(asset.id);
      if (asset.stored) {
        appendAction('Проверить', 'verify');
        appendAction('Удалить', 'remove');
      } else {
        appendAction(err ? 'Повторить' : 'Скачать', 'download');
      }
      row.append(name, details, actions);
      list.append(row);
      function appendAction(label, action) {
        const node = button(label, label + ': ' + asset.label, () => operate(action, [asset]));
        node.dataset.offlineAction = asset.id + ':' + action;
        node.disabled = running;
        actions.append(node);
        if (!running && focused === node.dataset.offlineAction) node.focus();
      }
    }
  }

  async function refresh(announcement) {
    const generation = ++refreshGen;
    if (!controller()) return;
    try {
      const value = await message(controller(), 'status');
      if (generation !== refreshGen) return;
      packages = value.packages;
      const stored = packages.filter(asset => asset.stored);
      const bytes = stored.reduce((size, asset) => size + asset.bytes, 0);
      status.textContent = announcement || ('Сохранено ' + stored.length + ' из ' + packages.length +
        (bytes ? ' · ' + sizeLabel(bytes) : '') + '. Браузер может освобождать место автоматически.');
      render();
    } catch {
      if (generation !== refreshGen) return;
      status.textContent = registration?.waiting ? 'Примените обновление для управления офлайн-пакетами.' :
        'Офлайн-пакеты пока недоступны. Обновите список или откройте приложение снова.';
      render();
    }
  }

  async function operate(action, selected) {
    if (running || !selected.length) return;
    running = true;
    ++refreshGen;
    render();
    let succeeded = 0;
    let lastError = '';
    try {
      for (const asset of selected) {
        status.textContent = (action === 'download' ? 'Проверяем и скачиваем: ' :
          action === 'verify' ? 'Проверяем: ' : 'Удаляем: ') + asset.label;
        try {
          const value = await message(controller(), action, asset.id, 120000);
          if (value?.busy) throw new Error('В другой вкладке уже идёт операция. Обновите список позже.');
          if (action === 'verify' && value?.invalid) throw new Error('Файл повреждён и удалён. Скачайте его снова.');
          if (action === 'verify' && !value?.stored) throw new Error('Файл уже недоступен. Скачайте его снова.');
          if (action === 'download' && !value?.stored) throw new Error('Не удалось сохранить файл.');
          errorsById.delete(asset.id);
          succeeded++;
        } catch (error) {
          lastError = errors[error.message] || (error.message === 'unavailable'
            ? 'Не удалось сохранить или проверить файл. Проверьте подключение и свободное место.' : error.message);
          errorsById.set(asset.id, lastError);
        }
      }
    } finally {
      running = false;
      const summary = lastError ? (selected.length > 1 ? 'Готово ' + succeeded + ' из ' + selected.length + '. ' : '') + lastError :
        action === 'download' ? 'Офлайн-пакеты скачаны и проверены.' :
        action === 'verify' ? 'Целостность файла подтверждена.' : 'Пакет удалён с этого устройства.';
      await refresh(summary);
    }
  }

  refreshButton.onclick = () => refresh();
  downloadAllButton.onclick = () => operate('download', packages.filter(asset => !asset.stored));
  updateButton.onclick = async () => {
    if (running || !canReload()) {
      updateText.textContent = 'Закройте редакторы и дождитесь завершения загрузок, затем обновите.';
      return;
    }
    const waiting = registration?.waiting;
    if (!waiting && needsReload) { location.reload(); return; }
    if (!waiting) return;
    updatePending = true;
    reloadRequested = true;
    updateButton.disabled = true;
    updateText.textContent = 'Применяем обновление…';
    try {
      await message(waiting, 'activate');
      setTimeout(() => {
        if (!reloadRequested) return;
        updatePending = false;
        reloadRequested = false;
        showUpdate();
      }, 5000);
    } catch {
      updatePending = false;
      reloadRequested = false;
      updateButton.disabled = false;
      updateText.textContent = 'Обновление не применилось. Попробуйте ещё раз.';
    }
  };

  sw.addEventListener('controllerchange', () => {
    const replaced = previousController && previousController !== sw.controller;
    previousController = sw.controller;
    if (replaced || reloadRequested) needsReload = true;
    if (reloadRequested && !running && canReload()) { location.reload(); return; }
    updatePending = false;
    reloadRequested = false;
    showUpdate();
    if (!running) void refresh();
  });

  function watchInstalling() {
    const worker = registration?.installing;
    if (!worker) return;
    worker.addEventListener('statechange', () => {
      showUpdate();
      if (worker.state === 'activated') void refresh();
      if (worker.state === 'redundant' && !controller()) status.textContent = 'Не удалось подготовить офлайн-режим. Откройте приложение снова.';
    });
  }

  try {
    registration = await sw.getRegistration('./');
    if (!registration) {
      const manifest = await fetch('./release-assets.js', { cache: 'no-store' });
      if (!manifest.ok) throw new Error('unavailable');
      registration = await sw.register('./sw.js', { updateViaCache: 'none' });
    }
    registration.addEventListener('updatefound', watchInstalling);
    watchInstalling();
    showUpdate();
    if (controller()) {
      void refresh();
      void registration.update().catch(() => {});
    } else {
      status.textContent = 'Подготавливаем офлайн-приложение…';
      void sw.ready.then(() => refresh());
    }
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible' && !running) {
        showUpdate();
        void refresh();
      }
    });
  } catch {
    status.textContent = 'Офлайн-пакеты не подключились. Для разработки сначала соберите приложение.';
  }
}
