(() => {
  'use strict';

  const STORAGE_KEY = 'synodal_bible_pwa_state_v1';
  const TRANSLATIONS = [
    { id: 'synodal', short: 'СИН', title: 'Синодальный перевод', sub: 'Классический русский (1876)', file: 'data/bible_synodal.json' },
    { id: 'rbo', short: 'РБО', title: 'Современный перевод (РБО)', sub: 'Российское библейское общество', file: 'data/bible_rbo.json' },
    { id: 'nrt', short: 'НРП', title: 'Новый русский перевод (НРП)', sub: 'Современный литературный', file: 'data/bible_nrt.json' },
    { id: 'crtb', short: 'СОВ', title: 'Современный перевод', sub: 'Смысловой русский перевод', file: 'data/bible_crtb.json' }
  ];

  const THEMES = [
    { id: 'black', title: 'Чёрная OLED', swatch: '#000000', accent: '#4ba3ff', themeColor: '#000000' },
    { id: 'bordeaux', title: 'Бордовый бархат', swatch: '#231118', accent: '#e07b8f', themeColor: '#1a0d12' },
    { id: 'copper', title: 'Окисленная медь', swatch: '#132325', accent: '#52b7a8', themeColor: '#0e1a1b' },
    { id: 'terracotta', title: 'Терракота', swatch: '#261a16', accent: '#e0825f', themeColor: '#1d1411' },
    { id: 'blue', title: 'Глубокий синий', swatch: '#141f28', accent: '#6798b4', themeColor: '#0f171e' },
    { id: 'matcha', title: 'Киото Матча', swatch: '#e6ecde', accent: '#4c7542', themeColor: '#eef2e8' },
    { id: 'bauhaus', title: 'Баухаус бетон', swatch: '#e4e2dc', accent: '#c4432b', themeColor: '#ecebe7' },
    { id: 'quartz', title: 'Розовый кварц', swatch: '#f2e6e9', accent: '#a64d68', themeColor: '#f7eff1' },
    { id: 'sepia', title: 'Сепия бумага', swatch: '#efe5d0', accent: '#9c5221', themeColor: '#f6efe0' },
    { id: 'light', title: 'Светлая', swatch: '#f7f8fa', accent: '#1d6fd6', themeColor: '#f7f8fa' }
  ];

  const BOOK_ABBREVS = {
    1:'Быт',2:'Исх',3:'Лев',4:'Чис',5:'Втор',6:'Нав',7:'Суд',8:'Руф',9:'1Цар',10:'2Цар',
    11:'3Цар',12:'4Цар',13:'1Пар',14:'2Пар',15:'Езд',16:'Неем',17:'Есф',18:'Иов',19:'Пс',20:'Прит',
    21:'Еккл',22:'Песн',23:'Ис',24:'Иер',25:'Плач',26:'Иез',27:'Дан',28:'Ос',29:'Иоил',30:'Ам',
    31:'Авд',32:'Ион',33:'Мих',34:'Наум',35:'Авв',36:'Соф',37:'Агг',38:'Зах',39:'Мал',
    40:'Мф',41:'Мк',42:'Лк',43:'Ин',44:'Деян',45:'Иак',46:'1Пет',47:'2Пет',48:'1Ин',49:'2Ин',
    50:'3Ин',51:'Иуд',52:'Рим',53:'1Кор',54:'2Кор',55:'Гал',56:'Еф',57:'Флп',58:'Кол',59:'1Фес',
    60:'2Фес',61:'1Тим',62:'2Тим',63:'Тит',64:'Флм',65:'Евр',66:'Откр'
  };

  const DEFAULT_STATE = {
    translationId: 'synodal',
    bookNr: 1,
    chapterIdx: 0,
    theme: 'black',
    aurora: false,
    fontFamily: 'serif',
    fontSize: 18,
    lineHeight: 1.55,
    showVerseNums: true,
    showBrackets: true,
    showChords: true,
    songFontSize: 16,
    bookmarks: {},   // "bookNr:chIdx:vIdx" -> { bookNr, chIdx, vIdx, ref, text }
    highlights: {},  // "bookNr:chIdx:vIdx" -> "gold"|"blue"|"green"|"rose"
    notes: {},       // "bookNr:chIdx:vIdx" -> { bookNr, chIdx, vIdx, ref, text, note }
    favSongs: [],    // [number, ...]
    iosBannerDismissed: false
  };

  let state = loadState();
  const bibleCache = new Map();
  let currentBible = null;
  let songs = [];
  let songFilterMode = 'all';
  let activeSong = null;
  let activeSongTranspose = 0;
  let autoScrollRaf = 0;
  let autoScrollLastTs = 0;
  let activeVerseCtx = null;
  let booksStep = 'books'; // 'books' | 'chapters' | 'verses'
  let pickedBookNr = state.bookNr;
  let pickedChapterIdx = state.chapterIdx;
  let ttsActive = false;
  let ttsVerseIdx = 0;
  let dailyVerseCtx = null;
  let toastTimer = 0;

  const $ = (id) => document.getElementById(id);

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return structuredClone(DEFAULT_STATE);
      return { ...structuredClone(DEFAULT_STATE), ...JSON.parse(raw) };
    } catch {
      return structuredClone(DEFAULT_STATE);
    }
  }

  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch { /* storage full */ }
  }

  function showToast(msg) {
    const el = $('toast');
    el.textContent = msg;
    el.classList.add('is-shown');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('is-shown'), 2200);
  }

  // Safari <dialog closedby="any"> fallback (Modern Web Guidance)
  function initDialogFallbacks() {
    for (const dlg of document.querySelectorAll('dialog')) {
      dlg.addEventListener('close', () => {
        dlg.returnValue = '';
        if (dlg.id === 'dlg-song') stopAutoScroll();
      });
    }
    if (!('closedBy' in HTMLDialogElement.prototype)) {
      const outside = (e, dialog) => {
        const r = dialog.getBoundingClientRect();
        return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
      };
      for (const dialog of document.querySelectorAll('dialog[closedby="any"]')) {
        let pressedOutside = false;
        dialog.addEventListener('pointerdown', (e) => { pressedOutside = outside(e, dialog); });
        dialog.addEventListener('pointerup', (e) => {
          if (pressedOutside && outside(e, dialog)) dialog.close();
        });
      }
    }
  }

  // Apply theme & typography tokens
  function applyAppearance() {
    const root = document.documentElement;
    root.dataset.theme = state.theme;
    root.dataset.aurora = state.aurora ? 'on' : 'off';

    const themeObj = THEMES.find((t) => t.id === state.theme) || THEMES[0];
    const metaTheme = $('meta-theme-color');
    if (metaTheme) metaTheme.setAttribute('content', themeObj.themeColor);

    const fontMap = {
      serif: 'Georgia, "Times New Roman", serif',
      sans: '-apple-system, BlinkMacSystemFont, "SF Pro Text", Roboto, sans-serif',
      mono: '"SF Mono", ui-monospace, Menlo, Consolas, monospace'
    };
    root.style.setProperty('--reader-font', fontMap[state.fontFamily] || fontMap.serif);
    root.style.setProperty('--reader-size', `${state.fontSize}px`);
    root.style.setProperty('--reader-lh', String(state.lineHeight));
    root.style.setProperty('--song-size', `${state.songFontSize}px`);

    $('verses-list').classList.toggle('hide-verse-nums', !state.showVerseNums);
    $('song-lyrics').classList.toggle('hide-song-chords', !state.showChords);

    $('chk-aurora').checked = state.aurora;
    $('rng-font-size').value = state.fontSize;
    $('lbl-font-size').textContent = `${state.fontSize} px`;
    $('rng-line-height').value = state.lineHeight;
    $('lbl-line-height').textContent = state.lineHeight.toFixed(2);
    $('chk-verse-nums').checked = state.showVerseNums;
    $('chk-brackets').checked = state.showBrackets;

    for (const btn of document.querySelectorAll('[data-font]')) {
      btn.classList.toggle('is-selected', btn.dataset.font === state.fontFamily);
    }
    updateChordButtons();
    renderThemeGrid();
  }

  function updateChordButtons() {
    const qBtn = $('btn-chords-quick');
    qBtn.textContent = state.showChords ? 'Аккорды: Вкл' : 'Аккорды: Выкл';
    qBtn.classList.toggle('is-selected', state.showChords);
    const sBtn = $('btn-song-chords');
    sBtn.classList.toggle('is-selected', state.showChords);
    $('song-lyrics').classList.toggle('hide-song-chords', !state.showChords);
  }

  function renderThemeGrid() {
    const grid = $('theme-grid');
    grid.replaceChildren();
    for (const t of THEMES) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'theme-chip' + (state.theme === t.id ? ' is-selected' : '');
      const sw = document.createElement('span');
      sw.className = 'theme-swatch';
      sw.style.background = `linear-gradient(135deg, ${t.swatch} 55%, ${t.accent} 55%)`;
      const lbl = document.createElement('span');
      lbl.textContent = t.title;
      btn.append(sw, lbl);
      btn.addEventListener('click', () => {
        state.theme = t.id;
        saveState();
        applyAppearance();
      });
      grid.appendChild(btn);
    }
  }

  // Bible Loading & Rendering
  async function loadBible(id) {
    if (bibleCache.has(id)) return bibleCache.get(id);
    const meta = TRANSLATIONS.find((t) => t.id === id) || TRANSLATIONS[0];
    const resp = await fetch(meta.file);
    if (!resp.ok) throw new Error(`Failed to load ${meta.file}`);
    const data = await resp.json();
    bibleCache.set(id, data);
    return data;
  }

  function getBook(nr) {
    if (!currentBible) return null;
    return currentBible.books.find((b) => b.nr === nr) || currentBible.books[0];
  }

  function formatVerseText(raw) {
    if (state.showBrackets) return raw;
    return raw.replace(/\s*\[[^\]]*\]/g, '').replace(/\s{2,}/g, ' ').trim();
  }

  function verseKey(bNr, cIdx, vIdx) {
    return `${bNr}:${cIdx}:${vIdx}`;
  }

  function renderChapter(scrollToVerseIdx = null, preserveScrollTop = null) {
    const book = getBook(state.bookNr);
    if (!book) return;
    if (state.chapterIdx >= book.chapters.length) state.chapterIdx = 0;
    if (state.chapterIdx < 0) state.chapterIdx = 0;

    const meta = TRANSLATIONS.find((t) => t.id === state.translationId) || TRANSLATIONS[0];
    $('top-bar-title').textContent = `${book.name} ${state.chapterIdx + 1}`;
    $('btn-translation').textContent = meta.short;
    $('chapter-heading').textContent = `${book.name}, глава ${state.chapterIdx + 1}`;
    $('chapter-meta').textContent = meta.title;

    const list = $('verses-list');
    const frag = document.createDocumentFragment();
    const verses = book.chapters[state.chapterIdx] || [];

    verses.forEach((rawText, vIdx) => {
      const key = verseKey(book.nr, state.chapterIdx, vIdx);
      const hl = state.highlights[key];
      const isBm = Boolean(state.bookmarks[key]);
      const noteObj = state.notes[key];

      const row = document.createElement('div');
      row.className = 'verse-item' + (hl ? ` hl-${hl}` : '');
      row.dataset.vidx = String(vIdx);

      const num = document.createElement('span');
      num.className = 'verse-num';
      num.textContent = String(vIdx + 1);

      const txt = document.createElement('span');
      txt.textContent = formatVerseText(rawText);

      row.append(num, txt);

      if (isBm || noteObj) {
        const badge = document.createElement('span');
        badge.className = 'verse-badges';
        badge.textContent = `${isBm ? '🔖' : ''}${noteObj ? '📝' : ''}`;
        row.appendChild(badge);
      }

      if (noteObj && noteObj.note) {
        const noteEl = document.createElement('div');
        noteEl.className = 'verse-note-inline';
        noteEl.textContent = noteObj.note;
        row.appendChild(noteEl);
      }

      row.addEventListener('click', () => openVerseDialog(book, state.chapterIdx, vIdx, rawText));
      frag.appendChild(row);
    });

    list.replaceChildren(frag);

    const bookIdx = currentBible.books.findIndex((b) => b.nr === book.nr);
    $('btn-prev-chapter').disabled = bookIdx === 0 && state.chapterIdx === 0;
    $('btn-next-chapter').disabled = bookIdx === currentBible.books.length - 1 && state.chapterIdx === book.chapters.length - 1;

    const scroller = $('reader-scroll');
    if (preserveScrollTop !== null) {
      scroller.scrollTop = preserveScrollTop;
    } else if (scrollToVerseIdx !== null) {
      const targetEl = list.querySelector(`[data-vidx="${scrollToVerseIdx}"]`);
      if (targetEl) targetEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
      else scroller.scrollTop = 0;
    } else {
      scroller.scrollTop = 0;
    }
  }

  function openLocation(bookNr, chIdx, verseIdx = null) {
    stopTts();
    state.bookNr = bookNr;
    state.chapterIdx = chIdx;
    saveState();
    switchTab('reader');
    renderChapter(verseIdx);
  }

  function stepChapter(delta) {
    if (!currentBible) return;
    stopTts();
    const books = currentBible.books;
    const bIdx = books.findIndex((b) => b.nr === state.bookNr);
    if (bIdx === -1) return;
    const nextCh = state.chapterIdx + delta;
    if (nextCh >= 0 && nextCh < books[bIdx].chapters.length) {
      state.chapterIdx = nextCh;
    } else if (delta > 0 && bIdx + 1 < books.length) {
      state.bookNr = books[bIdx + 1].nr;
      state.chapterIdx = 0;
    } else if (delta < 0 && bIdx - 1 >= 0) {
      state.bookNr = books[bIdx - 1].nr;
      state.chapterIdx = books[bIdx - 1].chapters.length - 1;
    }
    saveState();
    renderChapter();
  }

  // Translation Picker (preserves exact chapter & scroll position!)
  function openTranslationDialog() {
    const container = $('translation-list');
    container.replaceChildren();
    for (const t of TRANSLATIONS) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'trans-option' + (t.id === state.translationId ? ' is-selected' : '');
      const left = document.createElement('div');
      const strong = document.createElement('strong');
      strong.textContent = t.title;
      const sub = document.createElement('span');
      sub.textContent = t.sub;
      left.append(strong, sub);
      const badge = document.createElement('strong');
      badge.textContent = t.short;
      btn.append(left, badge);
      btn.addEventListener('click', async () => {
        $('dlg-translation').close();
        if (t.id === state.translationId) return;
        const prevScroll = $('reader-scroll').scrollTop;
        try {
          showToast(`Загружаю ${t.short}...`);
          currentBible = await loadBible(t.id);
          state.translationId = t.id;
          saveState();
          renderChapter(null, prevScroll);
          renderBooksGrid();
          updateDailyVerse();
          showToast(t.title);
        } catch {
          showToast('Нет сети — скачайте переводы в настройках');
        }
      });
      container.appendChild(btn);
    }
    $('dlg-translation').showModal();
  }

  // Verse Action Dialog
  function openVerseDialog(book, chIdx, vIdx, rawText) {
    const key = verseKey(book.nr, chIdx, vIdx);
    const ref = `${book.name} ${chIdx + 1}:${vIdx + 1}`;
    const cleanText = formatVerseText(rawText);
    activeVerseCtx = { book, chIdx, vIdx, key, ref, text: cleanText };

    $('dlg-verse-title').textContent = ref;
    $('dlg-verse-preview').textContent = cleanText;
    $('dlg-verse-note').value = state.notes[key]?.note || '';
    $('btn-verse-bookmark').classList.toggle('is-selected', Boolean(state.bookmarks[key]));
    $('btn-verse-bookmark').textContent = state.bookmarks[key] ? 'Убрать закладку' : 'В закладки';
    $('dlg-verse').showModal();
  }

  // Web Speech API TTS for iOS Safari
  function stopTts() {
    ttsActive = false;
    if ('speechSynthesis' in window) window.speechSynthesis.cancel();
    $('btn-tts-toggle').classList.remove('is-active');
    for (const el of document.querySelectorAll('.verse-item.is-speaking')) {
      el.classList.remove('is-speaking');
    }
  }

  function speakNextVerse() {
    if (!ttsActive || !currentBible) return;
    const book = getBook(state.bookNr);
    const verses = book?.chapters?.[state.chapterIdx] || [];
    if (ttsVerseIdx >= verses.length) {
      stopTts();
      return;
    }
    for (const el of document.querySelectorAll('.verse-item.is-speaking')) el.classList.remove('is-speaking');
    const row = $('verses-list').querySelector(`[data-vidx="${ttsVerseIdx}"]`);
    if (row) {
      row.classList.add('is-speaking');
      row.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
    const utter = new SpeechSynthesisUtterance(formatVerseText(verses[ttsVerseIdx]));
    utter.lang = 'ru-RU';
    utter.rate = 0.96;
    utter.onend = () => {
      if (!ttsActive) return;
      ttsVerseIdx += 1;
      speakNextVerse();
    };
    utter.onerror = () => stopTts();
    window.speechSynthesis.speak(utter);
  }

  function toggleTts() {
    if (!('speechSynthesis' in window)) {
      showToast('Озвучка недоступна в этом браузере');
      return;
    }
    if (ttsActive) {
      stopTts();
      return;
    }
    ttsActive = true;
    ttsVerseIdx = 0;
    $('btn-tts-toggle').classList.add('is-active');
    speakNextVerse();
  }

  // Books Navigator
  function renderBooksGrid() {
    if (!currentBible) return;
    const box = $('books-grid-container');
    const backBtn = $('btn-books-back');
    const titleEl = $('books-step-title');
    const metaEl = $('books-step-meta');
    box.replaceChildren();

    if (booksStep === 'books') {
      backBtn.hidden = true;
      titleEl.textContent = 'Выбор книги';
      metaEl.textContent = `${currentBible.books.length} книг`;

      const sections = [
        { label: 'Ветхий Завет', cls: '', list: currentBible.books.filter((b) => b.nr <= 39) },
        { label: 'Новый Завет', cls: 'nt', list: currentBible.books.filter((b) => b.nr >= 40) }
      ];
      for (const sec of sections) {
        const head = document.createElement('div');
        head.className = `testament-head ${sec.cls}`;
        head.innerHTML = `<span>${sec.label}</span><span class="testament-line"></span><span>${sec.list.length} кн.</span>`;
        box.appendChild(head);

        const grid = document.createElement('div');
        grid.className = 'grid-6';
        for (const b of sec.list) {
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.className = 'tile-btn' + (b.nr === state.bookNr ? ' is-current' : '');
          btn.textContent = BOOK_ABBREVS[b.nr] || b.name.slice(0, 4);
          btn.title = b.name;
          btn.addEventListener('click', () => {
            pickedBookNr = b.nr;
            booksStep = 'chapters';
            renderBooksGrid();
          });
          grid.appendChild(btn);
        }
        box.appendChild(grid);
      }
    } else if (booksStep === 'chapters') {
      const book = getBook(pickedBookNr);
      backBtn.hidden = false;
      titleEl.textContent = book.name;
      metaEl.textContent = `${book.chapters.length} гл.`;

      const grid = document.createElement('div');
      grid.className = 'grid-5';
      book.chapters.forEach((ch, idx) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'tile-btn' + (book.nr === state.bookNr && idx === state.chapterIdx ? ' is-current' : '');
        const num = document.createElement('span');
        num.textContent = String(idx + 1);
        const sub = document.createElement('small');
        sub.textContent = `${ch.length} ст.`;
        btn.append(num, sub);
        btn.addEventListener('click', () => {
          pickedChapterIdx = idx;
          booksStep = 'verses';
          renderBooksGrid();
        });
        grid.appendChild(btn);
      });
      box.appendChild(grid);
    } else {
      const book = getBook(pickedBookNr);
      const verses = book.chapters[pickedChapterIdx] || [];
      backBtn.hidden = false;
      titleEl.textContent = `${book.name} ${pickedChapterIdx + 1}`;
      metaEl.textContent = `${verses.length} стихов`;

      const openChBtn = document.createElement('button');
      openChBtn.type = 'button';
      openChBtn.className = 'primary-btn';
      openChBtn.style.marginBottom = '10px';
      openChBtn.textContent = 'Открыть главу с начала';
      openChBtn.addEventListener('click', () => openLocation(book.nr, pickedChapterIdx, null));
      box.appendChild(openChBtn);

      const grid = document.createElement('div');
      grid.className = 'grid-4';
      for (let i = 0; i < verses.length; i++) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'tile-btn';
        btn.textContent = String(i + 1);
        btn.addEventListener('click', () => openLocation(book.nr, pickedChapterIdx, i));
        grid.appendChild(btn);
      }
      box.appendChild(grid);
    }
  }

  // Explorer (1024 Songs + Chord Transposer)
  const CHROMATIC_SHARP = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'H'];
  const NOTE_INDEX = {
    C: 0, 'C#': 1, Db: 1, D: 2, 'D#': 3, Eb: 3, E: 4, F: 5, 'F#': 6, Gb: 6,
    G: 7, 'G#': 8, Ab: 8, A: 9, 'A#': 10, Bb: 10, B: 10, H: 11
  };

  function transposeChord(chord, semis) {
    if (!semis) return chord;
    return chord.replace(/[A-H](#|b)?/g, (note) => {
      const idx = NOTE_INDEX[note];
      if (idx === undefined) return note;
      const next = (idx + semis + 120) % 12;
      return CHROMATIC_SHARP[next];
    });
  }

  function stripChords(s) {
    return s.replace(/\[[^\]]+\]/g, '');
  }

  function songPreview(song) {
    if (song.subtitle) return song.subtitle;
    const lines = (song.lyrics || '').split('\n');
    for (const ln of lines) {
      const clean = stripChords(ln).trim();
      if (clean && !/^\d+\.?$/.test(clean) && !(clean.endsWith(':') && clean.length <= 24)) {
        return clean;
      }
    }
    return '';
  }

  function renderSongsList() {
    const q = $('song-search-input').value.trim().toLowerCase().replace(/ё/g, 'е');
    $('btn-clear-song-search').hidden = !q;

    const favSet = new Set(state.favSongs);
    $('btn-songs-all').textContent = `Все (${songs.length})`;
    $('btn-songs-fav').textContent = `Избранное (${favSet.size})`;

    let pool = songFilterMode === 'fav' ? songs.filter((s) => favSet.has(s.number)) : songs;
    if (q) {
      const numQ = q.replace(/^[№#]\s*/, '');
      pool = pool.filter((s) => {
        if (/^\d+$/.test(numQ) && String(s.number).startsWith(numQ)) return true;
        const t = (s.title || '').toLowerCase().replace(/ё/g, 'е');
        if (t.includes(q)) return true;
        if (q.length >= 3) {
          const lyr = stripChords(s.lyrics || '').toLowerCase().replace(/ё/g, 'е');
          return lyr.includes(q);
        }
        return false;
      });
    }

    const container = $('songs-list');
    const frag = document.createDocumentFragment();
    const limit = q ? 200 : pool.length;

    if (!pool.length) {
      const empty = document.createElement('p');
      empty.className = 'muted-hint';
      empty.textContent = songFilterMode === 'fav' ? 'В избранном пока нет песен. Нажмите ♡ на любой песне.' : 'По этому запросу песен не найдено.';
      container.replaceChildren(empty);
      return;
    }

    for (let i = 0; i < Math.min(pool.length, limit); i++) {
      const s = pool[i];
      const row = document.createElement('div');
      row.className = 'song-row' + (i >= 20 ? ' deferred' : '');

      const badge = document.createElement('div');
      badge.className = 'song-num-badge';
      badge.textContent = String(s.number);

      const info = document.createElement('div');
      info.className = 'song-row-info';
      const title = document.createElement('div');
      title.className = 'song-row-title';
      title.textContent = s.title;
      const prev = document.createElement('div');
      prev.className = 'song-row-preview';
      prev.textContent = songPreview(s);
      info.append(title, prev);

      const favBtn = document.createElement('button');
      favBtn.type = 'button';
      const isFav = favSet.has(s.number);
      favBtn.className = 'fav-mini-btn' + (isFav ? ' is-fav' : '');
      favBtn.textContent = isFav ? '♥' : '♡';
      favBtn.setAttribute('aria-label', isFav ? 'Убрать из избранного' : 'В избранное');
      favBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        toggleFavSong(s.number);
      });

      row.append(badge, info, favBtn);
      row.addEventListener('click', () => openSongModal(s));
      frag.appendChild(row);
    }
    container.replaceChildren(frag);
  }

  function toggleFavSong(num) {
    const set = new Set(state.favSongs);
    if (set.has(num)) set.delete(num);
    else set.add(num);
    state.favSongs = [...set].sort((a, b) => a - b);
    saveState();
    renderSongsList();
    if (activeSong && activeSong.number === num) updateSongModalFav();
  }

  function updateSongModalFav() {
    if (!activeSong) return;
    const isFav = state.favSongs.includes(activeSong.number);
    $('btn-song-fav').textContent = isFav ? '♥' : '♡';
    $('btn-song-fav').classList.toggle('is-active', isFav);
  }

  function renderSongLyrics() {
    if (!activeSong) return;
    const box = $('song-lyrics');
    const frag = document.createDocumentFragment();
    const lines = (activeSong.lyrics || '').split('\n');
    const secRe = /^(?:\d+\.?|(?:куплет|припев|мост|бридж|предприпев|вступление|концовка|кода|запев)\s*\d*:?)$/i;

    for (const rawLine of lines) {
      const trimmed = rawLine.trim();
      if (!trimmed) {
        const blank = document.createElement('div');
        blank.className = 'song-blank';
        frag.appendChild(blank);
        continue;
      }
      const plain = stripChords(trimmed);
      if ((plain.endsWith(':') || secRe.test(plain)) && !trimmed.includes('[') && plain.length <= 28) {
        const sec = document.createElement('div');
        sec.className = 'song-sec';
        sec.textContent = plain;
        frag.appendChild(sec);
        continue;
      }
      if (!trimmed.includes('[')) {
        const p = document.createElement('div');
        p.className = 'song-plain';
        p.textContent = plain;
        frag.appendChild(p);
        continue;
      }

      const lineDiv = document.createElement('div');
      lineDiv.className = 'song-chord-line';
      const tokens = trimmed.split(/\s+/);
      for (const tok of tokens) {
        const wordSpan = document.createElement('span');
        wordSpan.className = 'chord-word';
        const re = /\[([^\]]+)\]/g;
        let last = 0;
        let m;
        const matches = [];
        while ((m = re.exec(tok)) !== null) matches.push(m);

        if (!matches.length) {
          const ch = document.createElement('span');
          ch.className = 'chord-chunk';
          const cTag = document.createElement('span');
          cTag.className = 'chord-tag';
          cTag.textContent = '\u00A0';
          const cTxt = document.createElement('span');
          cTxt.className = 'chord-txt';
          cTxt.textContent = tok;
          ch.append(cTag, cTxt);
          wordSpan.appendChild(ch);
        } else {
          for (let i = 0; i < matches.length; i++) {
            const cur = matches[i];
            const before = tok.slice(last, cur.index);
            if (before) {
              const ch = document.createElement('span');
              ch.className = 'chord-chunk';
              const cTag = document.createElement('span');
              cTag.className = 'chord-tag';
              cTag.textContent = '\u00A0';
              const cTxt = document.createElement('span');
              cTxt.className = 'chord-txt';
              cTxt.textContent = before;
              ch.append(cTag, cTxt);
              wordSpan.appendChild(ch);
            }
            const nextStart = i + 1 < matches.length ? matches[i + 1].index : tok.length;
            const after = tok.slice(cur.index + cur[0].length, nextStart);
            const ch = document.createElement('span');
            ch.className = 'chord-chunk';
            const cTag = document.createElement('span');
            cTag.className = 'chord-tag';
            cTag.textContent = transposeChord(cur[1].trim(), activeSongTranspose);
            const cTxt = document.createElement('span');
            cTxt.className = 'chord-txt';
            cTxt.textContent = after || '\u00A0';
            ch.append(cTag, cTxt);
            wordSpan.appendChild(ch);
            last = nextStart;
          }
        }
        lineDiv.appendChild(wordSpan);
      }
      frag.appendChild(lineDiv);
    }
    box.replaceChildren(frag);
    $('lbl-transpose').textContent = activeSongTranspose > 0 ? `+${activeSongTranspose}` : String(activeSongTranspose);
  }

  function openSongModal(song) {
    activeSong = song;
    activeSongTranspose = 0;
    stopAutoScroll();
    $('dlg-song-title').textContent = song.title;
    $('dlg-song-num').textContent = `№ ${song.number}`;
    updateSongModalFav();
    renderSongLyrics();
    $('song-body-scroll').scrollTop = 0;
    $('dlg-song').showModal();
  }

  function stopAutoScroll() {
    if (autoScrollRaf) cancelAnimationFrame(autoScrollRaf);
    autoScrollRaf = 0;
    $('btn-song-autoscroll').classList.remove('is-selected');
    $('btn-song-autoscroll').textContent = '▶ Авто';
  }

  function toggleAutoScroll() {
    if (autoScrollRaf) {
      stopAutoScroll();
      return;
    }
    $('btn-song-autoscroll').classList.add('is-selected');
    $('btn-song-autoscroll').textContent = '⏸ Пауза';
    const scroller = $('song-body-scroll');
    autoScrollLastTs = performance.now();
    const step = (ts) => {
      const dt = (ts - autoScrollLastTs) / 1000;
      autoScrollLastTs = ts;
      scroller.scrollTop += dt * 28;
      if (scroller.scrollTop + scroller.clientHeight >= scroller.scrollHeight - 2) {
        stopAutoScroll();
        return;
      }
      autoScrollRaf = requestAnimationFrame(step);
    };
    autoScrollRaf = requestAnimationFrame(step);
  }

  // Bible Offline Full-Text Search
  let searchTimer = 0;
  function runBibleSearch() {
    const qRaw = $('bible-search-input').value.trim();
    $('btn-clear-bible-search').hidden = !qRaw;
    const container = $('bible-search-results');
    const metaEl = $('bible-search-meta');
    if (qRaw.length < 3 || !currentBible) {
      metaEl.textContent = 'Ищет мгновенно и офлайн по всем 66 книгам выбранного перевода.';
      container.replaceChildren();
      return;
    }
    const q = qRaw.toLowerCase().replace(/ё/g, 'е');
    const hits = [];
    for (const book of currentBible.books) {
      for (let c = 0; c < book.chapters.length; c++) {
        const ch = book.chapters[c];
        for (let v = 0; v < ch.length; v++) {
          const norm = ch[v].toLowerCase().replace(/ё/g, 'е');
          if (norm.includes(q)) {
            hits.push({ book, c, v, text: formatVerseText(ch[v]) });
            if (hits.length >= 150) break;
          }
        }
        if (hits.length >= 150) break;
      }
      if (hits.length >= 150) break;
    }
    metaEl.textContent = hits.length >= 150 ? 'Показаны первые 150 совпадений' : `Найдено стихов: ${hits.length}`;
    const frag = document.createDocumentFragment();
    for (const h of hits) {
      const card = document.createElement('div');
      card.className = 'result-card';
      const ref = document.createElement('div');
      ref.className = 'result-ref';
      ref.textContent = `${h.book.name} ${h.c + 1}:${h.v + 1}`;
      const txt = document.createElement('div');
      txt.className = 'result-txt';
      txt.textContent = h.text;
      card.append(ref, txt);
      card.addEventListener('click', () => openLocation(h.book.nr, h.c, h.v));
      frag.appendChild(card);
    }
    container.replaceChildren(frag);
  }

  // Daily Verse
  function pickVerse(seed) {
    if (!currentBible) return null;
    const pool = [
      [19, 22, 0], [43, 2, 15], [52, 7, 27], [57, 3, 12], [20, 2, 4], [23, 40, 9],
      [19, 118, 104], [40, 10, 27], [19, 90, 0], [52, 11, 11], [43, 13, 26], [19, 26, 0],
      [24, 28, 10], [57, 3, 5], [19, 45, 0], [43, 15, 32], [53, 12, 3], [6, 0, 8]
    ];
    const [bNr, cIdx, vIdx] = pool[Math.abs(seed) % pool.length];
    const book = getBook(bNr);
    const ch = book?.chapters?.[cIdx];
    const text = ch?.[vIdx] || ch?.[0];
    if (!book || !text) return null;
    return { book, cIdx, vIdx, ref: `${book.name} ${cIdx + 1}:${vIdx + 1}`, text: formatVerseText(text) };
  }

  function updateDailyVerse(customSeed = null) {
    const now = new Date();
    const daySeed = customSeed !== null ? customSeed : Math.floor(now.getTime() / 86400000);
    dailyVerseCtx = pickVerse(daySeed);
    if (!dailyVerseCtx) return;
    $('daily-date-label').textContent = customSeed !== null
      ? 'Случайный стих'
      : `Стих дня • ${now.toLocaleDateString('ru-RU', { day: 'numeric', month: 'long' })}`;
    $('daily-verse-text').textContent = `«${dailyVerseCtx.text}»`;
    $('daily-verse-ref').textContent = dailyVerseCtx.ref;
  }

  // Saved Bookmarks & Notes
  function renderSavedList() {
    const bmList = Object.values(state.bookmarks);
    const noteList = Object.values(state.notes);
    $('saved-stats').textContent = `Закладок: ${bmList.length} • Заметок: ${noteList.length}`;

    const container = $('saved-list');
    const frag = document.createDocumentFragment();
    const combined = [
      ...bmList.map((x) => ({ ...x, kind: '🔖 Закладка' })),
      ...noteList.map((x) => ({ ...x, kind: '📝 Заметка' }))
    ];
    if (!combined.length) {
      const p = document.createElement('p');
      p.className = 'muted-hint';
      p.textContent = 'Нажмите на любой стих при чтении, чтобы добавить закладку или заметку.';
      container.replaceChildren(p);
      return;
    }
    for (const item of combined) {
      const card = document.createElement('div');
      card.className = 'result-card';
      const ref = document.createElement('div');
      ref.className = 'result-ref';
      ref.textContent = `${item.kind} • ${item.ref}`;
      const txt = document.createElement('div');
      txt.className = 'result-txt';
      txt.textContent = item.note ? `${item.note}\n— ${item.text}` : item.text;
      card.append(ref, txt);
      card.addEventListener('click', () => openLocation(item.bookNr, item.chIdx, item.vIdx));
      frag.appendChild(card);
    }
    container.replaceChildren(frag);
  }

  // Tab Navigation
  function switchTab(tabName) {
    for (const p of document.querySelectorAll('.tab-panel')) {
      p.classList.toggle('is-active', p.id === `tab-${tabName}`);
    }
    for (const b of document.querySelectorAll('.nav-item')) {
      b.classList.toggle('is-active', b.dataset.tab === tabName);
    }
    if (tabName === 'books') {
      booksStep = 'books';
      renderBooksGrid();
    }
    if (tabName === 'menu') {
      renderSavedList();
    }
  }

  // Offline full cache button
  async function cacheAllOffline() {
    const btn = $('btn-cache-all');
    const status = $('offline-status-text');
    btn.disabled = true;
    btn.textContent = 'Скачиваю переводы...';
    try {
      const files = [...TRANSLATIONS.map((t) => t.file), 'data/songs.json'];
      let done = 0;
      for (const f of files) {
        const res = await fetch(f);
        if (res.ok && 'caches' in window) {
          const cache = await caches.open('synodal-bible-pwa-v1');
          await cache.put(f, res.clone());
        }
        done++;
        btn.textContent = `Скачано ${done} из ${files.length}...`;
      }
      status.textContent = 'Все 4 перевода Библии и 1024 песни сохранены в памяти iPhone — можно читать в авиарежиме.';
      btn.textContent = '✓ Всё сохранено офлайн';
      showToast('Все переводы доступны офлайн');
    } catch {
      btn.textContent = 'Повторить загрузку';
      showToast('Не удалось скачать — проверьте интернет');
    } finally {
      btn.disabled = false;
    }
  }

  // iOS Safari install banner detection
  function checkIosBanner() {
    const isStandalone = window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;
    if (!isStandalone && !state.iosBannerDismissed) {
      $('ios-banner').hidden = false;
    }
  }

  // Wire all events
  function bindEvents() {
    for (const btn of document.querySelectorAll('.nav-item')) {
      btn.addEventListener('click', () => switchTab(btn.dataset.tab));
    }
    $('btn-open-books').addEventListener('click', () => switchTab('books'));
    $('btn-translation').addEventListener('click', openTranslationDialog);
    $('btn-tts-toggle').addEventListener('click', toggleTts);
    $('btn-prev-chapter').addEventListener('click', () => stepChapter(-1));
    $('btn-next-chapter').addEventListener('click', () => stepChapter(1));

    $('btn-books-back').addEventListener('click', () => {
      booksStep = booksStep === 'verses' ? 'chapters' : 'books';
      renderBooksGrid();
    });

    // Songs events
    $('song-search-input').addEventListener('input', renderSongsList);
    $('btn-clear-song-search').addEventListener('click', () => {
      $('song-search-input').value = '';
      renderSongsList();
    });
    $('btn-songs-all').addEventListener('click', () => {
      songFilterMode = 'all';
      $('btn-songs-all').classList.add('is-selected');
      $('btn-songs-fav').classList.remove('is-selected');
      renderSongsList();
    });
    $('btn-songs-fav').addEventListener('click', () => {
      songFilterMode = 'fav';
      $('btn-songs-fav').classList.add('is-selected');
      $('btn-songs-all').classList.remove('is-selected');
      renderSongsList();
    });
    $('btn-random-song').addEventListener('click', () => {
      const pool = songFilterMode === 'fav' ? songs.filter((s) => state.favSongs.includes(s.number)) : songs;
      if (!pool.length) return;
      openSongModal(pool[Math.floor(Math.random() * pool.length)]);
    });
    $('btn-chords-quick').addEventListener('click', () => {
      state.showChords = !state.showChords;
      saveState();
      updateChordButtons();
    });

    // Song modal controls
    $('btn-song-fav').addEventListener('click', () => {
      if (activeSong) toggleFavSong(activeSong.number);
    });
    $('btn-song-chords').addEventListener('click', () => {
      state.showChords = !state.showChords;
      saveState();
      updateChordButtons();
    });
    $('btn-tr-minus').addEventListener('click', () => {
      activeSongTranspose = Math.max(-6, activeSongTranspose - 1);
      renderSongLyrics();
    });
    $('btn-tr-plus').addEventListener('click', () => {
      activeSongTranspose = Math.min(6, activeSongTranspose + 1);
      renderSongLyrics();
    });
    $('btn-song-autoscroll').addEventListener('click', toggleAutoScroll);
    $('btn-sfont-minus').addEventListener('click', () => {
      state.songFontSize = Math.max(13, state.songFontSize - 1);
      saveState();
      applyAppearance();
    });
    $('btn-sfont-plus').addEventListener('click', () => {
      state.songFontSize = Math.min(24, state.songFontSize + 1);
      saveState();
      applyAppearance();
    });

    // Menu subviews
    for (const btn of document.querySelectorAll('[data-menu-view]')) {
      btn.addEventListener('click', () => {
        const target = btn.dataset.menuView;
        for (const b of document.querySelectorAll('[data-menu-view]')) b.classList.toggle('is-selected', b === btn);
        for (const v of document.querySelectorAll('.menu-subview')) v.classList.toggle('is-active', v.id === `menu-view-${target}`);
        if (target === 'saved') renderSavedList();
      });
    }

    $('bible-search-input').addEventListener('input', () => {
      clearTimeout(searchTimer);
      searchTimer = setTimeout(runBibleSearch, 180);
    });
    $('btn-clear-bible-search').addEventListener('click', () => {
      $('bible-search-input').value = '';
      runBibleSearch();
    });

    $('btn-daily-open').addEventListener('click', () => {
      if (dailyVerseCtx) openLocation(dailyVerseCtx.book.nr, dailyVerseCtx.cIdx, dailyVerseCtx.vIdx);
    });
    $('btn-daily-random').addEventListener('click', () => {
      updateDailyVerse(Math.floor(Math.random() * 10000));
    });
    $('btn-daily-share').addEventListener('click', () => {
      if (!dailyVerseCtx) return;
      shareText(`«${dailyVerseCtx.text}» — ${dailyVerseCtx.ref}`);
    });

    // Verse modal actions
    for (const dot of document.querySelectorAll('#dlg-hl-dots .hl-dot')) {
      dot.addEventListener('click', () => {
        if (!activeVerseCtx) return;
        const color = dot.dataset.hl;
        if (color) state.highlights[activeVerseCtx.key] = color;
        else delete state.highlights[activeVerseCtx.key];
        saveState();
        renderChapter(null, $('reader-scroll').scrollTop);
        showToast(color ? 'Стих выделен' : 'Выделение снято');
      });
    }
    $('btn-verse-bookmark').addEventListener('click', () => {
      if (!activeVerseCtx) return;
      if (state.bookmarks[activeVerseCtx.key]) {
        delete state.bookmarks[activeVerseCtx.key];
        showToast('Закладка удалена');
      } else {
        state.bookmarks[activeVerseCtx.key] = {
          bookNr: activeVerseCtx.book.nr,
          chIdx: activeVerseCtx.chIdx,
          vIdx: activeVerseCtx.vIdx,
          ref: activeVerseCtx.ref,
          text: activeVerseCtx.text
        };
        showToast('Добавлено в закладки');
      }
      saveState();
      renderChapter(null, $('reader-scroll').scrollTop);
      $('dlg-verse').close();
    });
    $('btn-verse-copy').addEventListener('click', () => {
      if (!activeVerseCtx) return;
      navigator.clipboard?.writeText(`${activeVerseCtx.text} (${activeVerseCtx.ref})`);
      showToast('Стих скопирован');
    });
    $('btn-verse-share').addEventListener('click', () => {
      if (!activeVerseCtx) return;
      shareText(`${activeVerseCtx.text} — ${activeVerseCtx.ref}`);
    });
    $('btn-verse-save-note').addEventListener('click', () => {
      if (!activeVerseCtx) return;
      const val = $('dlg-verse-note').value.trim();
      if (val) {
        state.notes[activeVerseCtx.key] = {
          bookNr: activeVerseCtx.book.nr,
          chIdx: activeVerseCtx.chIdx,
          vIdx: activeVerseCtx.vIdx,
          ref: activeVerseCtx.ref,
          text: activeVerseCtx.text,
          note: val
        };
      } else {
        delete state.notes[activeVerseCtx.key];
      }
      saveState();
      renderChapter(null, $('reader-scroll').scrollTop);
      $('dlg-verse').close();
      showToast(val ? 'Заметка сохранена' : 'Заметка удалена');
    });

    // Settings controls
    $('chk-aurora').addEventListener('change', (e) => {
      state.aurora = e.target.checked;
      saveState();
      applyAppearance();
    });
    $('rng-font-size').addEventListener('input', (e) => {
      state.fontSize = Number(e.target.value);
      saveState();
      applyAppearance();
    });
    $('rng-line-height').addEventListener('input', (e) => {
      state.lineHeight = Number(e.target.value);
      saveState();
      applyAppearance();
    });
    for (const btn of document.querySelectorAll('[data-font]')) {
      btn.addEventListener('click', () => {
        state.fontFamily = btn.dataset.font;
        saveState();
        applyAppearance();
      });
    }
    $('chk-verse-nums').addEventListener('change', (e) => {
      state.showVerseNums = e.target.checked;
      saveState();
      applyAppearance();
    });
    $('chk-brackets').addEventListener('change', (e) => {
      state.showBrackets = e.target.checked;
      saveState();
      renderChapter(null, $('reader-scroll').scrollTop);
    });
    $('btn-cache-all').addEventListener('click', cacheAllOffline);

    // Backup export / import
    $('btn-export-backup').addEventListener('click', () => {
      const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = `synodal-bible-backup-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(a.href);
      showToast('Копия сохранена');
    });
    $('inp-import-backup').addEventListener('change', async (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      try {
        const parsed = JSON.parse(await file.text());
        state = { ...structuredClone(DEFAULT_STATE), ...parsed };
        saveState();
        applyAppearance();
        renderChapter();
        renderSongsList();
        renderSavedList();
        showToast('Копия загружена');
      } catch {
        showToast('Неверный формат файла');
      }
      e.target.value = '';
    });

    // iOS banner
    $('btn-ios-how').addEventListener('click', () => $('dlg-ios-help').showModal());
    $('btn-ios-dismiss').addEventListener('click', () => {
      state.iosBannerDismissed = true;
      saveState();
      $('ios-banner').hidden = true;
    });
  }

  function shareText(text) {
    if (navigator.share) {
      navigator.share({ text }).catch(() => {});
    } else if (navigator.clipboard) {
      navigator.clipboard.writeText(text);
      showToast('Скопировано в буфер');
    }
  }

  async function init() {
    initDialogFallbacks();
    bindEvents();
    applyAppearance();
    checkIosBanner();

    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('./sw.js').catch(() => {});
    }

    try {
      currentBible = await loadBible(state.translationId);
    } catch {
      state.translationId = 'synodal';
      currentBible = await loadBible('synodal');
    }
    renderChapter();
    renderBooksGrid();
    updateDailyVerse();

    try {
      const sResp = await fetch('data/songs.json');
      if (sResp.ok) {
        songs = await sResp.json();
        renderSongsList();
      }
    } catch { /* songs unavailable */ }
  }

  init();
})();
