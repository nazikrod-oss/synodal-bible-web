// Bookmark and highlight library. Pure reader state transitions are supplied by the app.
export function createSavedUI({ $, state, TRANSLATIONS, getCurrentBible, bibleCache, formatVerseText,
    loadBible, openEditionLocation, saveState, showToast, migrateLegacyAnnotations }) {
  // Saved bookmarks, highlights, notes, and verse tags.
  const SAVED_COLOR_NAMES = { gold: 'Золотое', blue: 'Синее', green: 'Зелёное', rose: 'Розовое' };
  const savedEditionRequests = new Map();
  const unavailableSavedEditions = new Set();

  function savedTextKey(value) {
    return String(value || '').normalize('NFC').trim().toLocaleLowerCase('ru-RU').replace(/ё/g, 'е');
  }

  function savedLocation(rawKey) {
    const m = /^(?:([a-z]+):)?([1-9][0-9]?):([0-9]+):([0-9]+)$/.exec(rawKey);
    if (!m) return null;
    const [, edition, book, chapter, verse] = m;
    const bookNr = Number(book), chIdx = Number(chapter), vIdx = Number(verse);
    if (edition && !TRANSLATIONS.some((t) => t.id === edition)) return null;
    if (bookNr > 66 || chIdx >= 160 || vIdx >= 250) return null;
    return { edition, bookNr, chIdx, vIdx };
  }

  function getSavedEntries() {
    const { bookmarks, highlights, notes, savedTags = {} } = state;
    const keys = new Set([...Object.keys(bookmarks), ...Object.keys(highlights), ...Object.keys(notes), ...Object.keys(savedTags)]);
    const entries = [];
    for (const key of keys) {
      const location = savedLocation(key);
      if (!location) continue;
      const { edition, bookNr, chIdx, vIdx } = location;
      const highlight = SAVED_COLOR_NAMES[highlights[key]];
      const bookmark = bookmarks[key], note = notes[key];
      const tags = Array.isArray(savedTags[key]) ? savedTags[key].filter(Boolean) : [];
      if (!bookmark && !highlight && !note && !tags.length) continue;
      const translation = TRANSLATIONS.find((t) => t.id === edition);
      const bible = !edition ? null : edition === state.translationId ? getCurrentBible() : bibleCache.get(edition);
      const book = bible?.books.find((b) => b.nr === bookNr);
      const bookName = book?.name || getCurrentBible()?.books.find((b) => b.nr === bookNr)?.name || 'Книга ' + bookNr;
      const ref = note?.ref || bookmark?.ref || bookName + ' ' + (chIdx + 1) + ':' + (vIdx + 1);
      const rawText = book?.chapters?.[chIdx]?.[vIdx];
      const text = note?.text || bookmark?.text || (typeof rawText === 'string' ? formatVerseText(rawText, book, chIdx, vIdx) : '');
      entries.push({ key, ...location, translation, ref, text, note: note?.note || '', bookmark: !!bookmark, highlight, tags });
    }
    return entries.sort((x, y) => x.bookNr - y.bookNr || x.chIdx - y.chIdx || x.vIdx - y.vIdx || (x.edition || '').localeCompare(y.edition || ''));
  }

  function requestSavedEdition(edition) {
    if (!edition || bibleCache.has(edition) || edition === state.translationId || savedEditionRequests.has(edition) || unavailableSavedEditions.has(edition)) return;
    const loading = loadBible(edition)
      .catch(() => { unavailableSavedEditions.add(edition); })
      .finally(() => {
        savedEditionRequests.delete(edition);
        if ($('menu-view-saved').classList.contains('is-active')
            && $('tab-menu').classList.contains('is-active')
            && !$('saved-list').querySelector('details[open]')) renderSavedList();
      });
    savedEditionRequests.set(edition, loading);
  }

  function renderSavedList(restoreKey = '') {
    const entries = getSavedEntries();
    const counts = entries.reduce((acc, item) => {
      if (item.bookmark) acc.bookmarks++;
      if (item.highlight) acc.highlights++;
      if (item.note) acc.notes++;
      return acc;
    }, { bookmarks: 0, highlights: 0, notes: 0 });
    $('saved-stats').textContent = 'Закладок: ' + counts.bookmarks + ' • Выделений: ' + counts.highlights + ' • Заметок: ' + counts.notes;
    const container = $('saved-list'), tagFilter = $('saved-tag');
    let selectedTag = tagFilter.value;
    const tagOptions = new Map();
    for (const item of entries) {
      for (const tag of item.tags) if (!tagOptions.has(savedTextKey(tag))) tagOptions.set(savedTextKey(tag), tag);
      if (!item.text) requestSavedEdition(item.edition);
    }
    const optionSignature = JSON.stringify([...tagOptions]);
    if (tagFilter.dataset.signature !== optionSignature) {
      const options = [new Option('Все метки', '')];
      for (const [value, label] of [...tagOptions].sort((a, b) => a[1].localeCompare(b[1], 'ru'))) options.push(new Option(label, value));
      tagFilter.replaceChildren(...options);
      tagFilter.dataset.signature = optionSignature;
      tagFilter.value = tagOptions.has(selectedTag) ? selectedTag : '';
      selectedTag = tagFilter.value;
    }

    const query = savedTextKey($('saved-query').value);
    const kind = $('saved-kind').value;
    const shown = entries.filter((entry) => {
      if (kind === 'tag' ? !entry.tags.length : kind !== 'all' && !entry[kind]) return false;
      if (selectedTag && !entry.tags.some((tag) => savedTextKey(tag) === selectedTag)) return false;
      if (!query) return true;
      return savedTextKey([entry.ref, entry.text, entry.note, entry.highlight, entry.translation?.title, ...entry.tags].join(' ')).includes(query);
    });
    let statusText = entries.length ? 'Показано ' + shown.length + ' из ' + entries.length + '.' : 'Сохранённых стихов пока нет.';
    if (entries.some((entry) => !entry.text && unavailableSavedEditions.has(entry.edition))) statusText += ' Текст некоторых стихов недоступен без скачивания перевода.';
    if ($('saved-search-status').textContent !== statusText) $('saved-search-status').textContent = statusText;

    const frag = document.createDocumentFragment();
    let restoreFocus = null;
    if (entries.some(item => !item.edition && (item.bookmark || item.note) && item.text)) {
      const row = document.createElement('div');
      row.className = 'glass-card saved-card';
      const text = document.createElement('p');
      text.textContent = 'У некоторых старых записей неизвестен перевод. Можно сверить их текст со всеми четырьмя переводами. Записи без однозначного совпадения сохранятся отдельно.';
      const migrate = document.createElement('button');
      migrate.type = 'button';
      migrate.className = 'chip-btn';
      migrate.textContent = 'Определить перевод старых записей';
      migrate.addEventListener('click', async () => {
        migrate.disabled = true;
        try {
          const count = await migrateLegacyAnnotations();
          if (count === null) return;
          renderSavedList();
          $('saved-search-status').textContent = count ? 'Определён перевод записей: ' + count : 'Не найдено однозначных совпадений; записи сохранены.';
        } catch { $('saved-search-status').textContent = 'Для проверки нужны все четыре перевода.'; }
        finally { migrate.disabled = false; }
      });
      row.append(text, migrate);
      frag.append(row);
    }
    if (!shown.length) {
      const message = document.createElement('p');
      message.className = 'muted-hint';
      message.textContent = entries.length
        ? 'Попробуйте другой запрос или снимите фильтры.'
        : 'Откройте действия для стиха, чтобы добавить закладку, выделение или заметку.';
      frag.appendChild(message);
    }
    shown.forEach((item, index) => {
      const card = document.createElement('article');
      card.className = 'saved-card glass-card';
      const open = document.createElement('button');
      open.type = 'button';
      open.className = 'result-card';
      const ref = document.createElement('span');
      ref.className = 'result-ref';
      ref.textContent = item.ref + (item.translation ? ' • ' + item.translation.short : '');
      open.setAttribute('aria-label', 'Открыть ' + item.ref + (item.translation ? ' — ' + item.translation.title : ''));
      open.appendChild(ref);
      open.addEventListener('click', () => {
        if (item.edition && typeof openEditionLocation === 'function') openEditionLocation(item.edition, item.bookNr, item.chIdx, item.vIdx);
        else openLocation(item.bookNr, item.chIdx, item.vIdx);
      });
      card.appendChild(open);
      const badges = document.createElement('div');
      badges.className = 'saved-kinds';
      const kinds = [item.bookmark && 'Закладка', item.highlight && item.highlight + ' выделение', item.note && 'Заметка'].filter(Boolean);
      for (const kind of kinds) {
        const label = document.createElement('span');
        label.className = 'saved-kind';
        label.textContent = kind;
        badges.appendChild(label);
      }
      if (kinds.length) card.appendChild(badges);
      if (item.text || item.note) {
        const text = document.createElement('p');
        text.className = 'result-txt';
        text.textContent = [item.note, item.text].filter(Boolean).join(' — ');
        card.appendChild(text);
      }
      if (item.tags.length) {
        const tags = document.createElement('div');
        tags.className = 'saved-tags';
        for (const tag of item.tags) {
          const label = document.createElement('span');
          label.className = 'saved-tag';
          label.textContent = tag;
          tags.appendChild(label);
        }
        card.appendChild(tags);
      }
      const editor = document.createElement('details');
      editor.className = 'saved-tag-editor';
      const summary = document.createElement('summary');
      summary.textContent = 'Метки';
      summary.setAttribute('aria-label', 'Метки: ' + item.ref + (item.translation ? ' — ' + item.translation.short : ''));
      const form = document.createElement('form');
      const label = document.createElement('label');
      const input = document.createElement('input');
      input.id = 'saved-tag-input-' + index;
      input.className = 'text-input';
      input.type = 'text';
      input.maxLength = 500;
      input.value = item.tags.join(', ');
      label.htmlFor = input.id;
      label.append('Метки через запятую (до 12)', input);
      const button = document.createElement('button');
      button.type = 'submit';
      button.className = 'chip-btn';
      button.textContent = 'Сохранить метки';
      const message = document.createElement('span');
      message.setAttribute('role', 'status');
      form.append(label, button, message);
      form.addEventListener('submit', async (event) => {
        event.preventDefault();
        const unique = new Map();
        for (const rawTag of input.value.split(/[,;]+/)) {
          const tag = rawTag.trim().slice(0, 40);
          if (tag && !unique.has(savedTextKey(tag)) && unique.size < 12) unique.set(savedTextKey(tag), tag);
        }
        state.savedTags ||= Object.create(null);
        const old = state.savedTags[item.key];
        if (unique.size) state.savedTags[item.key] = [...unique.values()];
        else delete state.savedTags[item.key];
        button.disabled = true;
        if (!await saveState()) {
          if (old) state.savedTags[item.key] = old;
          else delete state.savedTags[item.key];
          button.disabled = false;
          message.textContent = 'Не удалось сохранить метки. Освободите место и повторите.';
          return;
        }
        renderSavedList(item.key);
        showToast('Метки сохранены');
      });
      editor.append(summary, form);
      card.appendChild(editor);
      if (restoreKey === item.key) restoreFocus = summary;
      frag.appendChild(card);
    });
    container.replaceChildren(frag);
    if (restoreKey && $('tab-menu').classList.contains('is-active') && $('menu-view-saved').classList.contains('is-active')) {
      (restoreFocus || $('saved-query')).focus({ preventScroll: true });
    }
  }

  function bind() {
    $('saved-query').addEventListener('input', () => renderSavedList());
    $('saved-kind').addEventListener('change', () => renderSavedList());
    $('saved-tag').addEventListener('change', () => renderSavedList());
    window.addEventListener('online', () => {
      unavailableSavedEditions.clear();
      if ($('menu-view-saved').classList.contains('is-active') && $('tab-menu').classList.contains('is-active')
          && !$('saved-list').querySelector('details[open]')) renderSavedList();
    });
  }
  return { bind, renderSavedList };
}
