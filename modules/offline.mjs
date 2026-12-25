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
  quota: 'Не хватило места на устройстве.',
  integrity: 'Файл не совпадает с текущей версией. Попробуйте позже.',
  timeout: 'Ответ не получен. Проверьте сеть и нажмите «Проверить снова».'
};

export async function connectOffline({ canReload, flush }) {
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
    status.textContent = 'Этот браузер не умеет скачивать тексты. Откройте сайт в Safari по адресу, который начинается с https.';
    return;
  }
  let registration;
  let previousController = sw.controller;
  let lastInput = performance.now();
  let retry;
  let checking = false;
  let checkedAt = 0;
  let reloading = false;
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
      updateText.textContent = 'Новая версия готова. Обновим автоматически после сохранения и закрытия редактора.';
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
      details.textContent = sizeLabel(asset.bytes) + ' · ' + (asset.stored ? 'Скачано' : 'Не скачано');
      const actions = document.createElement('div');
      actions.className = 'settings-btn-row';
      const err = errorsById.get(asset.id);
      if (asset.stored) {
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
      status.textContent = announcement || ((stored.length === packages.length ? 'Всё скачано' : 'Скачано ' + stored.length + ' из ' + packages.length) +
        (bytes ? ' (' + sizeLabel(bytes) + ')' : '') + '. Скачанное открывается без интернета. Если на устройстве кончится место, браузер может его удалить.');
      render();
    } catch {
      if (generation !== refreshGen) return;
      status.textContent = registration?.waiting ? 'Сначала обновите приложение, потом можно будет скачивать тексты.' :
        'Список пока не загрузился. Нажмите «Проверить снова» или откройте приложение ещё раз.';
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
        action === 'download' ? 'Скачано и проверено.' :
        action === 'verify' ? 'Целостность файла подтверждена.' : 'Удалено с этого устройства.';
      await refresh(summary);
    }
  }

  refreshButton.onclick = () => refresh();
  downloadAllButton.onclick = () => operate('download', packages.filter(asset => !asset.stored));
  function scheduleReload() {
    clearTimeout(retry);
    if (!needsReload || document.hidden || reloading) return;
    retry = setTimeout(() => applyUpdate(false), 1500);
  }

  async function applyUpdate(manual) {
    if (updatePending || reloading) return;
    if (running || !canReload() || (!manual && (document.hidden || performance.now()-lastInput < 2500))) {
      if (manual) updateText.textContent = 'Закройте редакторы и дождитесь завершения загрузок, затем обновите.';
      scheduleReload();
      return;
    }
    updatePending = true;
    updateButton.disabled = true;
    try {
      if (registration?.waiting && !needsReload) {
        await message(registration.waiting, 'activate');
        return;
      }
      if (!needsReload) return;
      const input = lastInput;
      if (!await flush()) {
        updateText.textContent = 'Не удалось сохранить изменения. Перезапуск отложен.';
        return;
      }
      // An editor can open or queue a new write while IndexedDB commits.
      if (running || !canReload() || input !== lastInput || document.hidden) return;
      reloading = true;
      location.reload();
    } catch {
      updateText.textContent = 'Обновление отложено. Проверьте сохранение изменений.';
    } finally {
      updatePending = false;
      updateButton.disabled = false;
      scheduleReload();
    }
  }

  updateButton.onclick = () => applyUpdate(true);
  for (const type of ['pointerdown','keydown','input','scroll']) {
    document.addEventListener(type, () => { lastInput = performance.now(); }, {capture:true, passive:true});
  }
  sw.addEventListener('controllerchange', () => {
    if (previousController && previousController !== sw.controller) needsReload = true;
    previousController = sw.controller;
    showUpdate();
    scheduleReload();
    if (!running) void refresh();
  });

  async function checkForUpdate() {
    if (!registration || document.hidden || navigator.onLine === false || checking ||
        registration.installing || needsReload || Date.now()-checkedAt < 60000) return;
    checking = true;
    checkedAt = Date.now();
    try { await registration.update(); }
    catch { checkedAt = 0; } // Keep the installed version offline.
    finally { checking = false; }
  }

  function watchInstalling() {
    const worker = registration?.installing;
    if (!worker) return;
    worker.addEventListener('statechange', () => {
      showUpdate();
      if (worker.state === 'activated') void refresh();
      if (worker.state === 'redundant' && !controller()) status.textContent = 'Не удалось подготовить чтение без интернета. Откройте приложение снова.';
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
      void checkForUpdate();
    } else {
      status.textContent = 'Готовим чтение без интернета…';
      void sw.ready.then(() => refresh());
    }
    setInterval(checkForUpdate, 30 * 60 * 1000);
    window.addEventListener('online', checkForUpdate);
    window.addEventListener('pageshow', scheduleReload);
    document.addEventListener('visibilitychange', () => {
      scheduleReload();
      void checkForUpdate();
      if (document.visibilityState === 'visible' && !running) {
        showUpdate();
        void refresh();
      }
    });
  } catch {
    status.textContent = 'Офлайн-пакеты не подключились. Для разработки сначала соберите приложение.';
  }
}
