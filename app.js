(() => {
  'use strict';

  const STORAGE_KEY = 'synodal_bible_pwa_state_v3';
  const MAX_BACKUP_BYTES = 5 * 1024 * 1024;
  const THEMES = Array.isArray(window.ANDROID_THEMES) ? window.ANDROID_THEMES : [];
  const ACCENTS = Array.isArray(window.ANDROID_ACCENTS) ? window.ANDROID_ACCENTS : [];

  const TRANSLATIONS = [
    { id: 'synodal', short: 'СИН', title: 'Синодальный перевод', sub: '66 книг • Классический русский (1876)', file: 'data/bible_synodal.json' },
    { id: 'rbo', short: 'РБО', title: 'Современный перевод (РБО)', sub: '66 книг • Российское библейское общество', file: 'data/bible_rbo.json' },
    { id: 'nrt', short: 'НРП', title: 'Новый русский перевод (НРП)', sub: '66 книг • Современный литературный', file: 'data/bible_nrt.json' },
    { id: 'crtb', short: 'СОВ', title: 'Современный перевод', sub: '66 книг • Смысловой русский перевод', file: 'data/bible_crtb.json' }
  ];

  const VISUAL_STYLES = [
    { id: 'CLASSIC_BOOK', title: 'Книжная классика', sub: 'Матовый фон и чёткие карточки. Никаких лишних бликов.' },
    { id: 'EDITORIAL_MINIMAL', title: 'Швейцарский минимализм', sub: 'Тонкие рамки, строгая вёрстка и много свободного пространства.' },
    { id: 'EINK_PAPER', title: 'Электронные чернила', sub: 'Как страница читалки: плоский лист, высокий контраст и без размытия.' },
    { id: 'MONASTIC_SLUZHEBNIK', title: 'Книжный устав', sub: 'В духе старых печатных изданий: тёплая бумага и книжные акценты.' },
    { id: 'SOFT_GLASS', title: 'Мягкое стекло', sub: 'Полупрозрачные панели с мягким свечением на фоне.' }
  ];

  const CORNER_STYLES = [
    { id: 'SHARP', title: 'Строгие' },
    { id: 'BALANCED', title: 'Умеренные' },
    { id: 'ROUNDED', title: 'Мягкие' }
  ];

  const BOTTOM_BAR_STYLES = [
    { id: 'FLOATING_PILL', title: 'Парящая капсула', sub: 'С отступами от краёв, иконками и подписями.' },
    { id: 'COMPACT_ICONS', title: 'Только иконки', sub: 'Узкая и аккуратная — ничего лишнего.' },
    { id: 'CLASSIC_DOCK', title: 'Классическая планка', sub: 'Во всю ширину экрана, с тонкой верхней линией.' }
  ];

  const FONTS = [
    { id: 'SERIF', title: 'Книжный', css: "'PT Serif', Georgia, serif" },
    { id: 'LORA', title: 'Антиква Lora', css: "'Lora', Georgia, serif" },
    { id: 'PHILOSOPHER', title: 'Philosopher', css: "'Philosopher', Georgia, serif" },
    { id: 'SANS', title: 'Современный', css: "'PT Sans', -apple-system, sans-serif" },
    { id: 'CONDENSED', title: 'Компактный', css: "'PT Sans Narrow', -apple-system, sans-serif" },
    { id: 'MONO', title: 'Строгий', css: "'PT Mono', ui-monospace, monospace" }
  ];

  const SETTINGS_CATEGORIES = [
    { id: 'DESIGN', title: 'Дизайн и оформление', sub: 'Стиль интерфейса, палитры, акценты и скругления' },
    { id: 'TYPOGRAPHY', title: 'Текст и типографика', sub: 'Шрифт, размер, интервалы, поля и номера стихов' },
    { id: 'READER_BEHAVIOR', title: 'Экран и управление', sub: 'Жесты, полноэкранный режим и перелистывание' },
    { id: 'AUDIO_AND_SONGS', title: 'Озвучка и Проводник', sub: 'Скорость чтения вслух, автопрокрутка и аккорды' },
    { id: 'NAVIGATION', title: 'Нижняя навигация', sub: 'Вид панели и порядок закреплённых вкладок' },
    { id: 'DATA_AND_ABOUT', title: 'Данные и о приложении', sub: 'Офлайн-кэш, резервная копия и приватность' }
  ];

  const PINNABLE_TABS = [
    { id: 'books', label: 'Книги' },
    { id: 'explorer', label: 'Проводник' },
    { id: 'plans', label: 'Планы' },
    { id: 'search', label: 'Поиск' },
    { id: 'saved', label: 'Закладки' },
    { id: 'settings', label: 'Настройки' }
  ];

  // SF Symbols-inspired iOS icons everywhere EXCEPT `explorer` (Проводник keeps original Android compass!)
  const TAB_ICONS_SVG = {
    reader: [
      { d: 'M12 6.2c-1.9-1.45-4.7-2.1-8.2-1.85a.8.8 0 0 0-.8.8v12.1a.8.8 0 0 0 .85.8c3.3-.2 6 .4 8.15 1.85 2.15-1.45 4.85-2.05 8.15-1.85a.8.8 0 0 0 .85-.8V5.15a.8.8 0 0 0-.8-.8c-3.5-.25-6.3.4-8.2 1.85Z', sw: '1.75' },
      { d: 'M12 6.2v13.7', sw: '1.75' }
    ],
    books: [
      { d: 'M5.2 3.5h4.1a1.7 1.7 0 0 1 1.7 1.7v4.1a1.7 1.7 0 0 1-1.7 1.7H5.2a1.7 1.7 0 0 1-1.7-1.7V5.2a1.7 1.7 0 0 1 1.7-1.7Z', sw: '1.75' },
      { d: 'M14.7 3.5h4.1a1.7 1.7 0 0 1 1.7 1.7v4.1a1.7 1.7 0 0 1-1.7 1.7h-4.1a1.7 1.7 0 0 1-1.7-1.7V5.2a1.7 1.7 0 0 1 1.7-1.7Z', sw: '1.75' },
      { d: 'M5.2 13h4.1a1.7 1.7 0 0 1 1.7 1.7v4.1a1.7 1.7 0 0 1-1.7 1.7H5.2a1.7 1.7 0 0 1-1.7-1.7v-4.1A1.7 1.7 0 0 1 5.2 13Z', sw: '1.75' },
      { d: 'M14.7 13h4.1a1.7 1.7 0 0 1 1.7 1.7v4.1a1.7 1.7 0 0 1-1.7 1.7h-4.1a1.7 1.7 0 0 1-1.7-1.7v-4.1a1.7 1.7 0 0 1 1.7-1.7Z', sw: '1.75' }
    ],
    explorer: [
      { d: 'M10.4,4.5C10.4,2.85 11.1,2.0 12,2.0C12.9,2.0 13.6,2.85 13.6,4.5', sw: '1.8' },
      { d: 'M12,4.7A8.5,8.5 0 1,0 12,21.7A8.5,8.5 0 1,0 12,4.7Z', sw: '1.85' },
      { d: 'M12,11.0A2.2,2.2 0 1,0 12,15.4A2.2,2.2 0 1,0 12,11.0Z', sw: '1.75' },
      { d: 'M10.2,9.3L12,7.0L13.8,9.3M10.2,17.1L12,19.4L13.8,17.1', sw: '1.75' },
      { d: 'M3.9,13.2H5.4M18.6,13.2H20.1M6.3,7.5L7.4,8.6M17.7,7.5L16.6,8.6M6.3,18.9L7.4,17.8M17.7,18.9L16.6,17.8', sw: '1.7' }
    ],
    menu: [{ d: 'M4 7h16M4 12h16M4 17h16', sw: '1.85' }],
    saved: [{ d: 'M6.5 3.5h11A1.5 1.5 0 0 1 19 5v15.4a.6.6 0 0 1-.96.48L12 16.2l-6.04 4.68A.6.6 0 0 1 5 20.4V5a1.5 1.5 0 0 1 1.5-1.5Z', sw: '1.75' }],
    search: [
      { d: 'M10.8 4a6.8 6.8 0 1 0 0 13.6 6.8 6.8 0 0 0 0-13.6Z', sw: '1.85' },
      { d: 'M15.8 15.8L20.2 20.2', sw: '2.0' }
    ],
    plans: [
      { d: 'M5.5 4.8h13A2 2 0 0 1 20.5 6.8v11.7a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2V6.8a2 2 0 0 1 2-2Z', sw: '1.75' },
      { d: 'M8 3v3.2M16 3v3.2M3.5 9.8h17M9 14.5l2.1 2.1 4.2-4.2', sw: '1.75' }
    ],
    daily: [
      { d: 'M12 8.2a3.8 3.8 0 1 0 0 7.6 3.8 3.8 0 0 0 0-7.6Z', sw: '1.75' },
      { d: 'M12 3v2M12 19v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M3 12h2M19 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4', sw: '1.75' }
    ],
    settings: [
      { d: 'M12 8.8a3.2 3.2 0 1 0 0 6.4 3.2 3.2 0 0 0 0-6.4Z', sw: '1.75' },
      { d: 'M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9c.26.6.85 1 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1Z', sw: '1.65' }
    ]
  };

  const BOOK_ABBREVS = {
    1:'Быт',2:'Исх',3:'Лев',4:'Чис',5:'Втор',6:'Нав',7:'Суд',8:'Руф',9:'1Цар',10:'2Цар',
    11:'3Цар',12:'4Цар',13:'1Пар',14:'2Пар',15:'Езд',16:'Неем',17:'Есф',18:'Иов',19:'Пс',20:'Прит',
    21:'Еккл',22:'Песн',23:'Ис',24:'Иер',25:'Плач',26:'Иез',27:'Дан',28:'Ос',29:'Иоил',30:'Ам',
    31:'Авд',32:'Ион',33:'Мих',34:'Наум',35:'Авв',36:'Соф',37:'Агг',38:'Зах',39:'Мал',
    40:'Мф',41:'Мк',42:'Лк',43:'Ин',44:'Деян',45:'Рим',46:'1Кор',47:'2Кор',48:'Гал',49:'Еф',
    50:'Флп',51:'Кол',52:'1Фес',53:'2Фес',54:'1Тим',55:'2Тим',56:'Тит',57:'Флм',58:'Евр',59:'Иак',
    60:'1Пет',61:'2Пет',62:'1Ин',63:'2Ин',64:'3Ин',65:'Иуд',66:'Откр'
  };

  const MONTHS_RU = ['Январь','Февраль','Март','Апрель','Май','Июнь','Июль','Август','Сентябрь','Октябрь','Ноябрь','Декабрь'];

  const DEFAULT_STATE = {
    translationId: 'synodal',
    secondaryTranslationId: 'rbo',
    parallelMode: false,
    bookNr: 1,
    chapterIdx: 0,
    themeMode: 'BLACK',
    accentId: 'AUTO',
    visualStyle: 'SOFT_GLASS',
    cornerStyle: 'ROUNDED',
    bottomBarStyle: 'FLOATING_PILL',
    aurora: false,
    customThemeEnabled: false,
    customBg: '#0e1116',
    customText: '#f5f7fa',
    customAccent: '#ffffff',
    fontFamily: 'SERIF',
    fontSize: 18,
    lineHeight: 1.55,
    fontWeight: 'REGULAR',
    textAlign: 'JUSTIFY',
    marginSize: 'NORMAL',
    verseSpacing: 'NORMAL',
    letterSpacing: 'NORMAL',
    verseNumStyle: 'CLASSIC',
    firstLineIndent: false,
    showBrackets: true,
    immersiveDoubleTap: true,
    swipeChapters: true,
    showChords: true,
    chordColor: 'BLUE',
    ttsRate: 1.0,
    songScrollSpeed: 1.0,
    songFontSize: 16,
    pinnedTabs: ['books', 'explorer'],
    bookmarks: {},
    highlights: {},
    notes: {},
    favSongs: [],
    customSongs: [],
    completedPlanDays: {},
    streakDays: [],
    iosBannerDismissed: false
  };

  let state = loadState();
  const bibleCache = new Map();
  let currentBible = null;
  let secondaryBible = null;
  let crossRefsMap = null;
  let songs = [];
  let songFilterMode = 'all';
  let activeSong = null;
  let activeSongTranspose = 0;
  let autoScrollRaf = 0;
  let autoScrollLastTs = 0;
  let activeVerseCtx = null;
  let booksStep = 'books';
  let pickedBookNr = state.bookNr;
  let pickedChapterIdx = state.chapterIdx;
  let ttsActive = false;
  let ttsVerseIdx = 0;
  let dailyVerseCtx = null;
  let searchScope = 'all';
  let activeSettingsPanel = null;
  let settingsHubScrollTop = 0;
  let expandedPlanId = null;
  let calYear = new Date().getFullYear();
  let calMonth = new Date().getMonth();
  let toastTimer = 0;

  const $ = (id) => document.getElementById(id);

  // Prototype-pollution safe object sanitizer for localStorage & JSON backup import
  function stripUnsafeKeys(val, depth = 0) {
    if (depth > 6 || val === null || typeof val !== 'object') return val;
    if (Array.isArray(val)) return val.slice(0, 5000).map((x) => stripUnsafeKeys(x, depth + 1));
    const clean = Object.create(null);
    for (const [k, v] of Object.entries(val)) {
      if (k === '__proto__' || k === 'constructor' || k === 'prototype') continue;
      clean[k] = stripUnsafeKeys(v, depth + 1);
    }
    return clean;
  }

  function sanitizeState(raw) {
    const safe = stripUnsafeKeys(raw);
    const out = structuredClone(DEFAULT_STATE);
    if (!safe || typeof safe !== 'object') return out;
    const isHex = (s) => typeof s === 'string' && /^#[0-9a-fA-F]{6}$/.test(s);
    if (TRANSLATIONS.some((t) => t.id === safe.translationId)) out.translationId = safe.translationId;
    if (TRANSLATIONS.some((t) => t.id === safe.secondaryTranslationId)) out.secondaryTranslationId = safe.secondaryTranslationId;
    out.parallelMode = Boolean(safe.parallelMode);
    if (Number.isInteger(safe.bookNr) && safe.bookNr >= 1 && safe.bookNr <= 66) out.bookNr = safe.bookNr;
    if (Number.isInteger(safe.chapterIdx) && safe.chapterIdx >= 0 && safe.chapterIdx < 160) out.chapterIdx = safe.chapterIdx;
    if (THEMES.some((t) => t.id === safe.themeMode)) out.themeMode = safe.themeMode;
    if (ACCENTS.some((a) => a.id === safe.accentId)) out.accentId = safe.accentId;
    if (VISUAL_STYLES.some((v) => v.id === safe.visualStyle)) out.visualStyle = safe.visualStyle;
    if (CORNER_STYLES.some((c) => c.id === safe.cornerStyle)) out.cornerStyle = safe.cornerStyle;
    if (BOTTOM_BAR_STYLES.some((b) => b.id === safe.bottomBarStyle)) out.bottomBarStyle = safe.bottomBarStyle;
    out.aurora = Boolean(safe.aurora);
    out.customThemeEnabled = Boolean(safe.customThemeEnabled);
    if (isHex(safe.customBg)) out.customBg = safe.customBg;
    if (isHex(safe.customText)) out.customText = safe.customText;
    if (isHex(safe.customAccent)) out.customAccent = safe.customAccent;
    if (FONTS.some((f) => f.id === safe.fontFamily)) out.fontFamily = safe.fontFamily;
    if (typeof safe.fontSize === 'number') out.fontSize = Math.min(30, Math.max(14, Math.round(safe.fontSize)));
    if (typeof safe.lineHeight === 'number') out.lineHeight = Math.min(2.1, Math.max(1.25, safe.lineHeight));
    if (['REGULAR', 'MEDIUM'].includes(safe.fontWeight)) out.fontWeight = safe.fontWeight;
    if (['START', 'JUSTIFY'].includes(safe.textAlign)) out.textAlign = safe.textAlign;
    if (['NARROW', 'NORMAL', 'WIDE'].includes(safe.marginSize)) out.marginSize = safe.marginSize;
    if (['COMPACT', 'NORMAL', 'SPACIOUS'].includes(safe.verseSpacing)) out.verseSpacing = safe.verseSpacing;
    if (['TIGHT', 'NORMAL', 'RELAXED'].includes(safe.letterSpacing)) out.letterSpacing = safe.letterSpacing;
    if (['CLASSIC', 'SUPERSCRIPT', 'SUBTLE', 'HIDDEN'].includes(safe.verseNumStyle)) out.verseNumStyle = safe.verseNumStyle;
    out.firstLineIndent = Boolean(safe.firstLineIndent);
    out.showBrackets = safe.showBrackets !== false;
    out.immersiveDoubleTap = safe.immersiveDoubleTap !== false;
    out.swipeChapters = safe.swipeChapters !== false;
    out.showChords = safe.showChords !== false;
    if (['BLUE', 'GOLD', 'EMERALD', 'CORAL', 'ACCENT'].includes(safe.chordColor)) out.chordColor = safe.chordColor;
    if (typeof safe.ttsRate === 'number') out.ttsRate = Math.min(1.5, Math.max(0.7, safe.ttsRate));
    if (typeof safe.songScrollSpeed === 'number') out.songScrollSpeed = Math.min(2.5, Math.max(0.5, safe.songScrollSpeed));
    if (typeof safe.songFontSize === 'number') out.songFontSize = Math.min(24, Math.max(13, Math.round(safe.songFontSize)));
    if (Array.isArray(safe.pinnedTabs)) {
      const valid = safe.pinnedTabs.filter((id) => PINNABLE_TABS.some((p) => p.id === id)).slice(0, 3);
      if (valid.length >= 1) out.pinnedTabs = valid;
    }
    if (safe.bookmarks && typeof safe.bookmarks === 'object') out.bookmarks = Object.assign({}, safe.bookmarks);
    if (safe.highlights && typeof safe.highlights === 'object') out.highlights = Object.assign({}, safe.highlights);
    if (safe.notes && typeof safe.notes === 'object') out.notes = Object.assign({}, safe.notes);
    if (Array.isArray(safe.favSongs)) out.favSongs = safe.favSongs.filter((n) => Number.isInteger(n) && n >= 1 && n <= 1024);
    if (Array.isArray(safe.customSongs)) {
      out.customSongs = safe.customSongs
        .filter((s) => s && typeof s.title === 'string' && typeof s.lyrics === 'string')
        .slice(0, 200)
        .map((s) => ({ id: String(s.id || Date.now()), title: s.title.slice(0, 140), lyrics: s.lyrics.slice(0, 16000) }));
    }
    if (safe.completedPlanDays && typeof safe.completedPlanDays === 'object') out.completedPlanDays = Object.assign({}, safe.completedPlanDays);
    if (Array.isArray(safe.streakDays)) out.streakDays = safe.streakDays.filter((d) => typeof d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d)).slice(-400);
    Study.validate(safe);
    for (const key of ['history','draftTitle','draftBody','sermonNotes']) if (safe[key] != null) out[key] = safe[key];
    out.iosBannerDismissed = Boolean(safe.iosBannerDismissed);
    return out;
  }

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return structuredClone(DEFAULT_STATE);
      return sanitizeState(JSON.parse(raw));
    } catch {
      return structuredClone(DEFAULT_STATE);
    }
  }

  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
      return true;
    } catch {
      showToast('Не удалось сохранить данные. Освободите место и экспортируйте копию.');
      return false;
    }
  }

  function showToast(msg) {
    const el = $('toast');
    el.textContent = msg;
    el.classList.add('is-shown');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('is-shown'), 2200);
  }

  function hexToRgba(hex, alpha) {
    const clean = hex.replace('#', '');
    if (clean.length !== 6) return hex;
    const r = parseInt(clean.slice(0, 2), 16);
    const g = parseInt(clean.slice(2, 4), 16);
    const b = parseInt(clean.slice(4, 6), 16);
    return `rgba(${r},${g},${b},${alpha})`;
  }

  function isColorDark(hex) {
    const c = hex.replace('#', '');
    if (c.length !== 6) return true;
    const r = parseInt(c.slice(0, 2), 16) / 255;
    const g = parseInt(c.slice(2, 4), 16) / 255;
    const b = parseInt(c.slice(4, 6), 16) / 255;
    return (0.299 * r + 0.587 * g + 0.114 * b) < 0.52;
  }

  function makeSvgIcon(tabId) {
    const ns = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(ns, 'svg');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('aria-hidden', 'true');
    const paths = TAB_ICONS_SVG[tabId] || TAB_ICONS_SVG.menu;
    for (const p of paths) {
      const el = document.createElementNS(ns, 'path');
      el.setAttribute('d', p.d);
      if (p.fill) {
        el.setAttribute('fill', 'currentColor');
      } else {
        el.setAttribute('fill', 'none');
        el.setAttribute('stroke', 'currentColor');
        el.setAttribute('stroke-width', p.sw || '1.9');
        el.setAttribute('stroke-linecap', 'round');
        el.setAttribute('stroke-linejoin', 'round');
      }
      svg.appendChild(el);
    }
    return svg;
  }

  // Safari <dialog closedby="any"> fallback + Focus fix + Universal Swipe-Down-to-Dismiss + Song Edge Swipe
  function initDialogFallbacks() {
    if (!HTMLDialogElement.prototype._v10FocusWrapped) {
      const origShowModal = HTMLDialogElement.prototype.showModal;
      HTMLDialogElement.prototype.showModal = function showModalClean() {
        origShowModal.call(this);
        this.focus({ preventScroll: true });
      };
      HTMLDialogElement.prototype._v10FocusWrapped = true;
    }

    const findScrollableParent = (node, boundary) => {
      let cur = node;
      while (cur && cur !== boundary) {
        if (cur.scrollHeight > cur.clientHeight + 2) {
          const ov = getComputedStyle(cur).overflowY;
          if (ov === 'auto' || ov === 'scroll') return cur;
        }
        cur = cur.parentElement;
      }
      return null;
    };

    for (const dlg of document.querySelectorAll('dialog')) {
      dlg.addEventListener('close', () => {
        dlg.returnValue = '';
        dlg.style.transform = '';
        dlg.style.transition = '';
        if (dlg.id === 'dlg-song') stopAutoScroll();
      });

      if (dlg.classList.contains('sheet-dialog')) {
        let startY = 0;
        let startX = 0;
        let startTs = 0;
        let dragging = false;
        let blocked = false;
        let lastDy = 0;
        let scrollEl = null;

        dlg.addEventListener('touchstart', (e) => {
          if (e.touches.length !== 1) return;
          const t = e.touches[0];
          startX = t.clientX;
          startY = t.clientY;
          startTs = Date.now();
          dragging = false;
          blocked = false;
          lastDy = 0;
          scrollEl = findScrollableParent(e.target, dlg);
        }, { passive: true });

        dlg.addEventListener('touchmove', (e) => {
          if (e.touches.length !== 1 || blocked) return;
          const t = e.touches[0];
          const dx = t.clientX - startX;
          const dy = t.clientY - startY;

          if (!dragging) {
            if (Math.abs(dx) > 10 && Math.abs(dx) > Math.abs(dy)) {
              blocked = true;
              return;
            }
            if (dy < -8) {
              blocked = true;
              return;
            }
            if (dy > 8 && Math.abs(dy) > Math.abs(dx) * 1.1) {
              const atTop = dlg.scrollTop <= 2 && (!scrollEl || scrollEl.scrollTop <= 2);
              if (!atTop) {
                blocked = true;
                return;
              }
              dragging = true;
              dlg.style.transition = 'none';
            }
          }

          if (dragging) {
            e.preventDefault();
            lastDy = Math.max(0, dy);
            dlg.style.transform = `translate3d(0, ${lastDy}px, 0)`;
          }
        }, { passive: false });

        const finishSwipe = () => {
          if (!dragging) return;
          dragging = false;
          const dt = Math.max(1, Date.now() - startTs);
          const velocity = lastDy / dt;
          if (lastDy > 82 || (lastDy > 34 && velocity > 0.45)) {
            dlg.style.transition = 'transform 0.18s ease-out';
            dlg.style.transform = 'translate3d(0, 100%, 0)';
            setTimeout(() => { if (dlg.open) dlg.close(); }, 175);
          } else {
            dlg.style.transition = 'transform 0.2s cubic-bezier(0.22, 1, 0.36, 1)';
            dlg.style.transform = 'translate3d(0, 0, 0)';
            setTimeout(() => { dlg.style.transition = ''; dlg.style.transform = ''; }, 210);
          }
          lastDy = 0;
        };

        dlg.addEventListener('touchend', finishSwipe, { passive: true });
        dlg.addEventListener('touchcancel', finishSwipe, { passive: true });
      }

      if (dlg.id === 'dlg-song') {
        let edgeStartX = 0;
        let edgeStartY = 0;
        let edgeDragging = false;
        let edgeBlocked = false;
        let lastDx = 0;
        let lastDy = 0;

        dlg.addEventListener('touchstart', (e) => {
          if (e.touches.length !== 1) return;
          const t = e.touches[0];
          edgeStartX = t.clientX;
          edgeStartY = t.clientY;
          edgeDragging = false;
          edgeBlocked = edgeStartX >= 36;
          lastDx = 0;
          lastDy = 0;
        }, { passive: true });

        dlg.addEventListener('touchmove', (e) => {
          if (e.touches.length !== 1 || edgeBlocked) return;
          const t = e.touches[0];
          const dx = t.clientX - edgeStartX;
          const dy = t.clientY - edgeStartY;
          lastDx = dx;
          lastDy = dy;

          if (!edgeDragging) {
            if (Math.abs(dy) > 20 && Math.abs(dy) > Math.abs(dx)) {
              edgeBlocked = true;
              return;
            }
            if (dx > 10 && Math.abs(dy) < 60) {
              edgeDragging = true;
              dlg.style.transition = 'none';
            }
          }

          if (edgeDragging) {
            e.preventDefault();
            dlg.style.transform = `translate3d(${Math.max(0, dx)}px, 0, 0)`;
          }
        }, { passive: false });

        const finishEdgeSwipe = () => {
          if (!edgeDragging) return;
          edgeDragging = false;
          if (lastDx > 75 && Math.abs(lastDy) < 60) {
            dlg.style.transition = 'transform 0.18s ease-out';
            dlg.style.transform = 'translate3d(100%, 0, 0)';
            setTimeout(() => { if (dlg.open) dlg.close(); }, 175);
          } else {
            dlg.style.transition = 'transform 0.2s cubic-bezier(0.22, 1, 0.36, 1)';
            dlg.style.transform = 'translate3d(0, 0, 0)';
            setTimeout(() => { dlg.style.transition = ''; dlg.style.transform = ''; }, 210);
          }
          lastDx = 0;
          lastDy = 0;
        };

        dlg.addEventListener('touchend', finishEdgeSwipe, { passive: true });
        dlg.addEventListener('touchcancel', finishEdgeSwipe, { passive: true });
      }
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

  // Apply all 23 Android themes + 14 accents + 5 visual styles + typography
  function applyAppearance() {
    const root = document.documentElement;
    root.dataset.visual = state.visualStyle;
    root.dataset.corners = state.cornerStyle;
    root.dataset.bar = state.bottomBarStyle;
    root.dataset.aurora = state.aurora ? 'on' : 'off';

    const baseTheme = THEMES.find((t) => t.id === state.themeMode) || THEMES[0] || {
      isDark: true, bgTop: '#000000', bgMid: '#050507', bgBottom: '#000000',
      orbPrimary: '#1e293b', orbSecondary: '#0f172a', glassSurface: 'rgba(14,14,18,0.92)',
      glassSurfaceElevated: 'rgba(21,21,27,0.96)', glassPillActive: 'rgba(75,163,255,0.16)',
      glassBorderEnd: 'rgba(255,255,255,0.14)', textPrimary: '#f5f7fa', textSecondary: '#9aa4b2',
      accent: '#4ba3ff', onAccent: '#ffffff', accentSoft: 'rgba(75,163,255,0.18)'
    };

    let bgTop = baseTheme.bgTop, bgMid = baseTheme.bgMid, bgBottom = baseTheme.bgBottom;
    let textPrimary = baseTheme.textPrimary, textSecondary = baseTheme.textSecondary;
    let isDark = baseTheme.isDark;
    let accent = baseTheme.accent;
    let onAccent = baseTheme.onAccent || '#ffffff';
    let surface = baseTheme.glassSurface;
    let surfaceElev = baseTheme.glassSurfaceElevated;
    let border = baseTheme.glassBorderEnd;

    if (state.customThemeEnabled) {
      bgTop = bgMid = bgBottom = state.customBg;
      isDark = isColorDark(state.customBg);
      textPrimary = state.customText;
      textSecondary = hexToRgba(state.customText, 0.68);
      accent = state.customAccent;
      onAccent = isColorDark(accent) ? '#ffffff' : '#111827';
      surface = isDark ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.04)';
      surfaceElev = isDark ? 'rgba(255,255,255,0.10)' : 'rgba(0,0,0,0.07)';
      border = isDark ? 'rgba(255,255,255,0.15)' : 'rgba(0,0,0,0.14)';
    } else if (state.accentId !== 'AUTO') {
      const accObj = ACCENTS.find((a) => a.id === state.accentId);
      if (accObj) {
        accent = isDark ? accObj.dark : accObj.light;
        onAccent = isColorDark(accent) ? '#ffffff' : '#111827';
      }
    }

    if (state.visualStyle === 'SOFT_GLASS') {
      if (surface.startsWith('#')) surface = hexToRgba(surface, isDark ? 0.56 : 0.72);
      if (surfaceElev.startsWith('#')) surfaceElev = hexToRgba(surfaceElev, isDark ? 0.78 : 0.88);
    }

    root.style.colorScheme = isDark ? 'dark' : 'light';
    root.style.setProperty('--bg-top', bgTop);
    root.style.setProperty('--bg-mid', bgMid);
    root.style.setProperty('--bg-bottom', bgBottom);
    root.style.setProperty('--orb-1', state.customThemeEnabled ? accent : baseTheme.orbPrimary);
    root.style.setProperty('--orb-2', state.customThemeEnabled ? bgTop : baseTheme.orbSecondary);
    root.style.setProperty('--surface', surface);
    root.style.setProperty('--surface-elevated', surfaceElev);
    root.style.setProperty('--border', border);
    root.style.setProperty('--border-start', baseTheme.glassBorderStart || border);
    root.style.setProperty('--glass-highlight', isDark ? 'rgba(255,255,255,0.16)' : 'rgba(255,255,255,0.75)');
    root.style.setProperty('--text-primary', textPrimary);
    root.style.setProperty('--text-secondary', textSecondary);
    root.style.setProperty('--accent', accent);
    root.style.setProperty('--on-accent', onAccent);
    root.style.setProperty('--accent-soft', hexToRgba(accent.startsWith('#') ? accent : '#ffffff', isDark ? 0.14 : 0.12));
    root.style.setProperty('--pill-active', hexToRgba(accent.startsWith('#') ? accent : '#ffffff', isDark ? 0.16 : 0.14));

    const chordPalette = {
      BLUE: isDark ? '#58a6ff' : '#1d4ed8',
      GOLD: isDark ? '#f5c451' : '#b45309',
      EMERALD: isDark ? '#4ea87c' : '#1f6f4a',
      CORAL: isDark ? '#fb7185' : '#be123c',
      ACCENT: accent
    };
    root.style.setProperty('--chord-color', chordPalette[state.chordColor] || chordPalette.BLUE);

    const metaTheme = $('meta-theme-color');
    if (metaTheme) metaTheme.setAttribute('content', bgTop.startsWith('#') ? bgTop : '#000000');

    const fontObj = FONTS.find((f) => f.id === state.fontFamily) || FONTS[0];
    const padMap = { NARROW: '10px', NORMAL: '16px', WIDE: '26px' };
    const gapMap = { COMPACT: '2px', NORMAL: '6px', SPACIOUS: '12px' };
    const lsMap = { TIGHT: '-0.01em', NORMAL: '0em', RELAXED: '0.025em' };

    root.style.setProperty('--reader-font', fontObj.css);
    root.style.setProperty('--reader-size', `${state.fontSize}px`);
    root.style.setProperty('--reader-lh', String(state.lineHeight));
    root.style.setProperty('--reader-weight', state.fontWeight === 'MEDIUM' ? '500' : '400');
    root.style.setProperty('--reader-align', state.textAlign === 'START' ? 'left' : 'justify');
    root.style.setProperty('--reader-pad-x', padMap[state.marginSize] || '16px');
    root.style.setProperty('--verse-gap', gapMap[state.verseSpacing] || '6px');
    root.style.setProperty('--reader-ls', lsMap[state.letterSpacing] || '0em');
    root.style.setProperty('--song-size', `${state.songFontSize}px`);

    const vList = $('verses-list');
    vList.className = `verses-list vnum-${state.verseNumStyle}${state.firstLineIndent ? ' first-indent' : ''}`;
    $('song-lyrics').classList.toggle('hide-song-chords', !state.showChords);

    syncSettingsControls();
    renderBottomNav();
    if (currentBible) {
      renderBooksGrid();
      renderIpadSidebar();
    }
  }

  function syncSettingsControls() {
    $('chk-aurora').checked = state.aurora;
    $('chk-custom-theme').checked = state.customThemeEnabled;
    $('custom-theme-box').hidden = !state.customThemeEnabled;
    $('clr-custom-bg').value = state.customBg;
    $('clr-custom-text').value = state.customText;
    $('clr-custom-accent').value = state.customAccent;
    $('rng-font-size').value = state.fontSize;
    $('lbl-font-size').textContent = `${state.fontSize} px`;
    $('rng-line-height').value = state.lineHeight;
    $('lbl-line-height').textContent = state.lineHeight.toFixed(2);
    $('chk-first-indent').checked = state.firstLineIndent;
    $('chk-brackets').checked = state.showBrackets;
    $('chk-immersive-tap').checked = state.immersiveDoubleTap;
    $('chk-swipe-chapters').checked = state.swipeChapters;
    $('chk-song-chords').checked = state.showChords;
    $('rng-tts-rate').value = state.ttsRate;
    $('lbl-tts-rate').textContent = `${state.ttsRate.toFixed(2)}×`;
    $('rng-song-speed').value = state.songScrollSpeed;
    $('lbl-song-speed').textContent = `${state.songScrollSpeed.toFixed(1)}×`;

    updateChordButtons();
    renderChipRow('chord-color-row', [
      { id: 'BLUE', title: 'Синий' },
      { id: 'GOLD', title: 'Золотой' },
      { id: 'EMERALD', title: 'Изумруд' },
      { id: 'CORAL', title: 'Коралл' },
      { id: 'ACCENT', title: 'Акцент' }
    ], state.chordColor, (id) => { state.chordColor = id; saveState(); applyAppearance(); });
    renderSettingsHub();
    renderDesignOptions();
    renderTypographyOptions();
    renderNavOptions();
  }

  function updateChordButtons() {
    const qBtn = $('btn-chords-quick');
    const qLbl = $('lbl-chords-quick');
    if (qLbl) qLbl.textContent = state.showChords ? 'Аккорды: Вкл' : 'Аккорды: Выкл';
    qBtn.classList.toggle('is-selected', state.showChords);
    $('btn-song-chords').classList.toggle('is-selected', state.showChords);
    $('song-lyrics').classList.toggle('hide-song-chords', !state.showChords);
  }

  function renderBottomNav() {
    const nav = $('bottom-nav');
    const activeTab = document.querySelector('.tab-panel.is-active')?.id?.replace('tab-', '') || 'reader';
    const items = [
      { id: 'reader', label: 'Чтение' },
      ...state.pinnedTabs.map((id) => PINNABLE_TABS.find((p) => p.id === id)).filter(Boolean),
      { id: 'menu', label: 'Меню' }
    ];
    nav.replaceChildren();
    for (const it of items) {
      const btn = document.createElement('button');
      btn.type = 'button';
      const isMenuSub = ['plans', 'search', 'saved', 'settings'].includes(it.id);
      const isSelected = isMenuSub
        ? (activeTab === 'menu' && document.querySelector(`#menu-view-${it.id}.is-active`))
        : activeTab === it.id;
      btn.className = 'nav-item' + (isSelected ? ' is-active' : '');
      btn.appendChild(makeSvgIcon(it.id));
      const span = document.createElement('span');
      span.textContent = it.label;
      btn.appendChild(span);
      btn.addEventListener('click', () => {
        if (it.id === 'menu') {
          openMenuSheet();
        } else if (isMenuSub) {
          switchTab('menu');
          openMenuSubview(it.id);
        } else {
          switchTab(it.id);
        }
      });
      nav.appendChild(btn);
    }
  }

  const SETTINGS_HUB_ICONS = {
    DESIGN: [
      { d: 'M12 3a9 9 0 0 0 0 18c1.1 0 1.8-.7 1.8-1.6 0-.5-.2-.9-.5-1.2-.3-.3-.5-.7-.5-1.2 0-.9.7-1.6 1.6-1.6H17a4 4 0 0 0 4-4c0-4.6-4-8.4-9-8.4z' },
      { d: 'M7.5 11.5h.01M10.5 7.5h.01M14.5 7.5h.01M16.5 11.5h.01', sw: '2.4' }
    ],
    TYPOGRAPHY: [
      { d: 'M4 7V5h16v2M12 5v14M9 19h6' }
    ],
    READER_BEHAVIOR: [
      { d: 'M7 3h10a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2z' },
      { d: 'M9 17h6' }
    ],
    AUDIO_AND_SONGS: [
      { d: 'M9 18V6l11-2v12' },
      { d: 'M6 18a3 3 0 1 0 6 0 3 3 0 1 0-6 0zM17 16a3 3 0 1 0 6 0 3 3 0 1 0-6 0z' }
    ],
    NAVIGATION: [
      { d: 'M4 5h16a1.5 1.5 0 0 1 1.5 1.5v11A1.5 1.5 0 0 1 20 19H4a1.5 1.5 0 0 1-1.5-1.5v-11A1.5 1.5 0 0 1 4 5z' },
      { d: 'M3 15h18' }
    ],
    DATA_AND_ABOUT: [
      { d: 'M12 3v11M8 10l4 4 4-4' },
      { d: 'M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2' }
    ]
  };

  function makeSettingsHubIcon(catId) {
    const ns = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(ns, 'svg');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('width', '20');
    svg.setAttribute('height', '20');
    svg.setAttribute('aria-hidden', 'true');
    const paths = SETTINGS_HUB_ICONS[catId] || SETTINGS_HUB_ICONS.DESIGN;
    for (const p of paths) {
      const el = document.createElementNS(ns, 'path');
      el.setAttribute('d', p.d);
      el.setAttribute('fill', 'none');
      el.setAttribute('stroke', 'currentColor');
      el.setAttribute('stroke-width', p.sw || '1.85');
      el.setAttribute('stroke-linecap', 'round');
      el.setAttribute('stroke-linejoin', 'round');
      svg.appendChild(el);
    }
    return svg;
  }

  function makeMiniSvg(kind) {
    const ns = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(ns, 'svg');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('aria-hidden', 'true');
    if (kind === 'play') {
      const p = document.createElementNS(ns, 'path');
      p.setAttribute('d', 'M8 5.5v13l11-6.5-11-6.5Z');
      p.setAttribute('fill', 'currentColor');
      svg.appendChild(p);
    } else if (kind === 'pause') {
      for (const x of ['6.5', '13.5']) {
        const r = document.createElementNS(ns, 'rect');
        r.setAttribute('x', x);
        r.setAttribute('y', '5');
        r.setAttribute('width', '4');
        r.setAttribute('height', '14');
        r.setAttribute('rx', '1');
        r.setAttribute('fill', 'currentColor');
        svg.appendChild(r);
      }
    } else if (kind === 'bookmark') {
      const p = document.createElementNS(ns, 'path');
      p.setAttribute('d', 'M6.5 3.5h11A1.5 1.5 0 0 1 19 5v15.4a.6.6 0 0 1-.96.48L12 16.2l-6.04 4.68A.6.6 0 0 1 5 20.4V5a1.5 1.5 0 0 1 1.5-1.5Z');
      p.setAttribute('fill', 'currentColor');
      svg.appendChild(p);
    } else if (kind === 'note') {
      const p = document.createElementNS(ns, 'path');
      p.setAttribute('d', 'M12 20h9M16.5 3.5a2.12 2.12 0 1 1 3 3L7 19l-4 1 1-4 12.5-12.5Z');
      p.setAttribute('fill', 'none');
      p.setAttribute('stroke', 'currentColor');
      p.setAttribute('stroke-width', '2');
      p.setAttribute('stroke-linecap', 'round');
      p.setAttribute('stroke-linejoin', 'round');
      svg.appendChild(p);
    } else if (kind === 'heart' || kind === 'heart-filled') {
      const p = document.createElementNS(ns, 'path');
      p.setAttribute('d', 'M12 20.2s-7.5-4.8-9.2-9.2C1.6 7.8 3.7 4.5 7 4.5c2.1 0 3.7 1.2 5 2.8 1.3-1.6 2.9-2.8 5-2.8 3.3 0 5.4 3.3 4.2 6.5-1.7 4.4-9.2 9.2-9.2 9.2Z');
      p.setAttribute('fill', kind === 'heart-filled' ? 'currentColor' : 'none');
      p.setAttribute('stroke', 'currentColor');
      p.setAttribute('stroke-width', '1.85');
      p.setAttribute('stroke-linejoin', 'round');
      svg.appendChild(p);
    }
    return svg;
  }

  // Settings Hub (6 panels + scroll position preserved!)
  function renderSettingsHub() {
    const hub = $('settings-hub');
    hub.hidden = activeSettingsPanel !== null;
    $('settings-sub-header').hidden = activeSettingsPanel === null;
    for (const p of document.querySelectorAll('.settings-panel')) {
      p.hidden = p.id !== `spanel-${activeSettingsPanel}`;
    }
    if (activeSettingsPanel !== null) {
      const cat = SETTINGS_CATEGORIES.find((c) => c.id === activeSettingsPanel);
      $('settings-sub-title').textContent = cat ? cat.title : 'Настройки';
      return;
    }
    hub.replaceChildren();
    const curTheme = THEMES.find((t) => t.id === state.themeMode)?.title || state.themeMode;
    const curFont = FONTS.find((f) => f.id === state.fontFamily)?.title || 'Шрифт';
    const curBar = BOTTOM_BAR_STYLES.find((b) => b.id === state.bottomBarStyle)?.title || '';
    const badges = {
      DESIGN: state.customThemeEnabled ? 'Своя' : curTheme,
      TYPOGRAPHY: `${curFont} • ${state.fontSize}`,
      READER_BEHAVIOR: state.swipeChapters ? 'Свайпы вкл' : 'Кнопки',
      AUDIO_AND_SONGS: state.showChords ? 'Аккорды вкл' : 'Без аккордов',
      NAVIGATION: curBar,
      DATA_AND_ABOUT: 'Офлайн'
    };
    for (const cat of SETTINGS_CATEGORIES) {
      const row = document.createElement('div');
      row.className = 'hub-row';
      const iconWrap = document.createElement('span');
      iconWrap.className = 'hub-icon';
      iconWrap.setAttribute('aria-hidden', 'true');
      iconWrap.appendChild(makeSettingsHubIcon(cat.id));
      const left = document.createElement('div');
      left.className = 'hub-row-left';
      const t = document.createElement('div');
      t.className = 'hub-row-title';
      t.textContent = cat.title;
      const s = document.createElement('div');
      s.className = 'hub-row-sub';
      s.textContent = cat.sub;
      left.append(t, s);
      const b = document.createElement('span');
      b.className = 'hub-badge';
      b.textContent = badges[cat.id] || '';
      const chev = document.createElement('span');
      chev.className = 'hub-chev';
      chev.setAttribute('aria-hidden', 'true');
      chev.textContent = '›';
      row.append(iconWrap, left, b, chev);
      row.addEventListener('click', () => {
        settingsHubScrollTop = $('menu-scroll').scrollTop;
        activeSettingsPanel = cat.id;
        renderSettingsHub();
        $('menu-scroll').scrollTop = 0;
      });
      hub.appendChild(row);
    }
  }

  function renderChipRow(containerId, options, currentId, onPick) {
    const el = $(containerId);
    el.replaceChildren();
    for (const opt of options) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'chip-btn' + (opt.id === currentId ? ' is-selected' : '');
      btn.textContent = opt.title;
      btn.addEventListener('click', () => onPick(opt.id));
      el.appendChild(btn);
    }
  }

  function renderDesignOptions() {
    const vList = $('visual-style-list');
    vList.replaceChildren();
    for (const st of VISUAL_STYLES) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'stack-opt' + (state.visualStyle === st.id ? ' is-selected' : '');
      const left = document.createElement('div');
      const strong = document.createElement('strong');
      strong.textContent = st.title;
      const sub = document.createElement('span');
      sub.textContent = st.sub;
      left.append(strong, sub);
      btn.appendChild(left);
      if (state.visualStyle === st.id) {
        const chk = document.createElement('strong');
        chk.textContent = '✓';
        btn.appendChild(chk);
      }
      btn.addEventListener('click', () => { state.visualStyle = st.id; saveState(); applyAppearance(); });
      vList.appendChild(btn);
    }

    renderChipRow('corner-style-row', CORNER_STYLES, state.cornerStyle, (id) => {
      state.cornerStyle = id; saveState(); applyAppearance();
    });

    const tGrid = $('theme-grid');
    tGrid.replaceChildren();
    for (const t of THEMES) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'theme-chip' + (!state.customThemeEnabled && state.themeMode === t.id ? ' is-selected' : '');
      const sw = document.createElement('span');
      sw.className = 'theme-swatch';
      sw.style.background = `linear-gradient(135deg, ${t.bgMid} 55%, ${t.accent} 55%)`;
      const lbl = document.createElement('span');
      lbl.textContent = t.title;
      btn.append(sw, lbl);
      btn.addEventListener('click', () => {
        state.customThemeEnabled = false;
        state.themeMode = t.id;
        saveState();
        applyAppearance();
      });
      tGrid.appendChild(btn);
    }

    const aGrid = $('accent-grid');
    aGrid.replaceChildren();
    for (const a of ACCENTS) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'accent-dot' + (state.accentId === a.id ? ' is-selected' : '');
      btn.style.background = a.id === 'AUTO' ? 'conic-gradient(#e07b8f,#52b7a8,#e0825f,#6798b4,#e07b8f)' : a.swatch;
      btn.title = a.title;
      btn.setAttribute('aria-label', a.title);
      if (state.accentId === a.id) btn.textContent = '✓';
      btn.addEventListener('click', () => {
        state.accentId = a.id;
        saveState();
        applyAppearance();
      });
      aGrid.appendChild(btn);
    }
  }

  function renderTypographyOptions() {
    renderChipRow('font-family-row', FONTS, state.fontFamily, (id) => { state.fontFamily = id; saveState(); applyAppearance(); });
    renderChipRow('font-weight-row', [{ id: 'REGULAR', title: 'Обычное' }, { id: 'MEDIUM', title: 'Плотнее' }], state.fontWeight, (id) => { state.fontWeight = id; saveState(); applyAppearance(); });
    renderChipRow('text-align-row', [{ id: 'START', title: 'По краю' }, { id: 'JUSTIFY', title: 'По ширине' }], state.textAlign, (id) => { state.textAlign = id; saveState(); applyAppearance(); });
    renderChipRow('margins-row', [{ id: 'NARROW', title: 'Узкие' }, { id: 'NORMAL', title: 'Обычные' }, { id: 'WIDE', title: 'Широкие' }], state.marginSize, (id) => { state.marginSize = id; saveState(); applyAppearance(); });
    renderChipRow('verse-spacing-row', [{ id: 'COMPACT', title: 'Плотное' }, { id: 'NORMAL', title: 'Обычное' }, { id: 'SPACIOUS', title: 'Просторное' }], state.verseSpacing, (id) => { state.verseSpacing = id; saveState(); applyAppearance(); });
    renderChipRow('letter-spacing-row', [{ id: 'TIGHT', title: 'Плотное' }, { id: 'NORMAL', title: 'Обычное' }, { id: 'RELAXED', title: 'Воздушное' }], state.letterSpacing, (id) => { state.letterSpacing = id; saveState(); applyAppearance(); });
    renderChipRow('verse-num-style-row', [{ id: 'CLASSIC', title: 'Акцент' }, { id: 'SUPERSCRIPT', title: 'Надстрочный' }, { id: 'SUBTLE', title: 'Тихий' }, { id: 'HIDDEN', title: 'Скрыть' }], state.verseNumStyle, (id) => { state.verseNumStyle = id; saveState(); applyAppearance(); });
  }

  function renderNavOptions() {
    const bList = $('bottom-bar-style-list');
    bList.replaceChildren();
    for (const st of BOTTOM_BAR_STYLES) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'stack-opt' + (state.bottomBarStyle === st.id ? ' is-selected' : '');
      const left = document.createElement('div');
      const strong = document.createElement('strong');
      strong.textContent = st.title;
      const sub = document.createElement('span');
      sub.textContent = st.sub;
      left.append(strong, sub);
      btn.appendChild(left);
      btn.addEventListener('click', () => { state.bottomBarStyle = st.id; saveState(); applyAppearance(); });
      bList.appendChild(btn);
    }

    const pRow = $('pinned-tabs-row');
    pRow.replaceChildren();
    for (const tab of PINNABLE_TABS) {
      const active = state.pinnedTabs.includes(tab.id);
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'chip-btn' + (active ? ' is-selected' : '');
      btn.textContent = tab.label;
      btn.addEventListener('click', () => {
        if (active) {
          if (state.pinnedTabs.length <= 1) { showToast('Нужна хотя бы 1 вкладка'); return; }
          state.pinnedTabs = state.pinnedTabs.filter((x) => x !== tab.id);
        } else {
          if (state.pinnedTabs.length >= 3) { showToast('Максимум 3 вкладки'); return; }
          state.pinnedTabs = [...state.pinnedTabs, tab.id];
        }
        saveState();
        applyAppearance();
      });
      pRow.appendChild(btn);
    }
  }

  // Bible Loading & Parallel Mode
  async function loadBible(id) {
    if (bibleCache.has(id)) return bibleCache.get(id);
    const meta = TRANSLATIONS.find((t) => t.id === id) || TRANSLATIONS[0];
    const resp = await fetch(meta.file);
    if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
    const data = await resp.json();
    bibleCache.set(id, data);
    return data;
  }

  async function loadCrossRefs() {
    if (crossRefsMap) return crossRefsMap;
    const resp = await fetch('data/cross_references.json');
    if (!resp.ok) throw new Error('xrefs unavailable');
    crossRefsMap = await resp.json();
    return crossRefsMap;
  }

  function getBook(nr, bible = currentBible) {
    if (!bible) return null;
    return bible.books.find((b) => b.nr === nr) || bible.books[0];
  }

  function formatVerseText(raw) {
    if (state.showBrackets) return raw;
    return raw.replace(/\s*\[[^\]]*\]/g, '').replace(/\s{2,}/g, ' ').trim();
  }

  function verseKey(bNr, cIdx, vIdx) { return `${bNr}:${cIdx}:${vIdx}`; }

  function localIsoDate(d = new Date()) {
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }

  function recordTodayStreak() {
    const today = localIsoDate();
    if (!state.streakDays.includes(today)) {
      state.streakDays.push(today);
      state.streakDays.sort();
      saveState();
    }
  }

  function renderParallelBar() {
    const bar = $('parallel-bar');
    bar.hidden = !state.parallelMode;
    $('btn-parallel-toggle').classList.toggle('is-active', state.parallelMode);
    if (!state.parallelMode) return;
    const chips = $('parallel-chips');
    chips.replaceChildren();
    for (const t of TRANSLATIONS) {
      if (t.id === state.translationId) continue;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'chip-btn' + (t.id === state.secondaryTranslationId ? ' is-selected' : '');
      btn.textContent = t.short;
      btn.addEventListener('click', async () => {
        state.secondaryTranslationId = t.id;
        saveState();
        try {
          secondaryBible = await loadBible(t.id);
          renderParallelBar();
          renderChapter(null, getActiveChapterScrollOffset());
        } catch {
          showToast('Скачайте переводы для офлайн-режима');
        }
      });
      chips.appendChild(btn);
    }
  }

  function appendFormattedVerse(targetEl, raw) {
    const text = formatVerseText(raw);
    if (!state.showBrackets || !text.includes('[')) {
      targetEl.textContent = text;
      return;
    }
    const parts = text.split(/(\[[^\]]+\])/g);
    for (const part of parts) {
      if (!part) continue;
      if (part.startsWith('[') && part.endsWith(']')) {
        const sp = document.createElement('span');
        sp.className = 'verse-bracket';
        sp.textContent = part;
        targetEl.appendChild(sp);
      } else {
        targetEl.appendChild(document.createTextNode(part));
      }
    }
  }

  function renderIpadSidebar() {
    const list = $('ipad-sidebar-list');
    if (!list || !currentBible) return;
    const meta = TRANSLATIONS.find((t) => t.id === state.translationId) || TRANSLATIONS[0];
    $('ipad-sidebar-trans').textContent = meta.short;
    const isDark = document.documentElement.style.colorScheme !== 'light';
    const frag = document.createDocumentFragment();
    for (const b of currentBible.books) {
      const btn = document.createElement('button');
      btn.type = 'button';
      const isCur = b.nr === state.bookNr;
      btn.className = 'ipad-book-btn' + (isCur ? ' is-current' : '');
      const name = document.createElement('span');
      name.textContent = b.name;
      if (!isCur) name.style.color = bookSectionColor(b.nr, isDark);
      const cnt = document.createElement('small');
      cnt.textContent = String(b.chapters.length);
      btn.append(name, cnt);
      btn.addEventListener('click', () => openLocation(b.nr, 0, null));
      frag.appendChild(btn);
    }
    list.replaceChildren(frag);
  }

  // Continuous Chapter Stream + Android-Style Vertical Quick-Scroll Stick
  const MAX_LOADED_CHAPTERS = 5;
  let loadedChapters = [];
  let scrubberDragging = false;
  let scrubberPeekTimer = null;
  let scrollRafPending = false;
  let savePosTimer = null;
  let prevReaderScrollTop = 0;
  let suppressAutoPrependUntil = 0;
  let pendingScrollGen = 0;

  function getActiveChapterScrollOffset() {
    const scroller = $('reader-scroll');
    if (!scroller) return 0;
    const active = getActiveChapterBlock();
    if (!active) return scroller.scrollTop;
    return Math.max(0, scroller.scrollTop - active.offsetTop);
  }

  function getAdjacentChapter(bookNr, chIdx, delta) {
    if (!currentBible) return null;
    const books = currentBible.books;
    const bIdx = books.findIndex((b) => b.nr === bookNr);
    if (bIdx === -1) return null;
    const nextCh = chIdx + delta;
    if (nextCh >= 0 && nextCh < books[bIdx].chapters.length) {
      return { bookNr, chIdx: nextCh };
    }
    if (delta > 0 && bIdx + 1 < books.length) {
      return { bookNr: books[bIdx + 1].nr, chIdx: 0 };
    }
    if (delta < 0 && bIdx - 1 >= 0) {
      return { bookNr: books[bIdx - 1].nr, chIdx: books[bIdx - 1].chapters.length - 1 };
    }
    return null;
  }

  function buildChapterBlock(bookNr, chIdx) {
    const book = getBook(bookNr);
    if (!book || chIdx < 0 || chIdx >= book.chapters.length) return null;
    const meta = TRANSLATIONS.find((t) => t.id === state.translationId) || TRANSLATIONS[0];
    const secMeta = TRANSLATIONS.find((t) => t.id === state.secondaryTranslationId);
    const isParallelReady = Boolean(state.parallelMode && secondaryBible && secMeta);

    const section = document.createElement('section');
    section.className = 'chapter-block';
    section.dataset.bookNr = String(book.nr);
    section.dataset.chIdx = String(chIdx);
    section.dataset.bookName = book.name;
    section.dataset.bookShort = BOOK_ABBREVS[book.nr] || book.name.slice(0, 4);
    section.dataset.totalCh = String(book.chapters.length);

    const head = document.createElement('div');
    head.className = 'reader-chapter-head';
    const kicker = document.createElement('span');
    kicker.className = 'chapter-kicker';
    kicker.textContent = `Глава ${chIdx + 1} из ${book.chapters.length}`;
    const h1 = document.createElement('h1');
    h1.textContent = book.name;
    const metaSpan = document.createElement('span');
    metaSpan.className = 'chapter-meta';
    metaSpan.textContent = isParallelReady ? `${meta.title} ⇄ ${secMeta.title}` : meta.title;
    const orn = document.createElement('div');
    orn.className = 'chapter-ornament';
    orn.setAttribute('aria-hidden', 'true');
    head.append(kicker, h1, metaSpan, orn);
    section.appendChild(head);

    const verses = book.chapters[chIdx] || [];
    const secBook = isParallelReady ? getBook(book.nr, secondaryBible) : null;
    const secVerses = secBook?.chapters?.[chIdx] || null;

    verses.forEach((rawText, vIdx) => {
      const key = verseKey(book.nr, chIdx, vIdx);
      const hl = state.highlights[key];
      const isBm = Boolean(state.bookmarks[key]);
      const noteObj = state.notes[key];

      const row = document.createElement('div');
      row.className = 'verse-item' + (isParallelReady ? ' is-parallel' : '') + (hl ? ` hl-${hl}` : '');
      row.dataset.vidx = String(vIdx);

      const leftCol = isParallelReady ? document.createElement('div') : row;

      const num = document.createElement('span');
      num.className = 'verse-num';
      num.textContent = String(vIdx + 1);

      const txt = document.createElement('span');
      appendFormattedVerse(txt, rawText);
      leftCol.append(num, txt);

      if (isBm || noteObj) {
        const badge = document.createElement('span');
        badge.className = 'verse-badges';
        if (isBm) badge.appendChild(makeMiniSvg('bookmark'));
        if (noteObj) badge.appendChild(makeMiniSvg('note'));
        leftCol.appendChild(badge);
      }

      if (isParallelReady) {
        const rightCol = document.createElement('div');
        rightCol.className = 'parallel-col-right';
        if (secVerses && secVerses[vIdx]) {
          const rNum = document.createElement('span');
          rNum.className = 'verse-num';
          rNum.textContent = String(vIdx + 1);
          const rTxt = document.createElement('span');
          appendFormattedVerse(rTxt, secVerses[vIdx]);
          rightCol.append(rNum, rTxt);
        }
        row.append(leftCol, rightCol);
      }

      if (noteObj && noteObj.note) {
        const noteEl = document.createElement('div');
        noteEl.className = 'verse-note-inline';
        if (isParallelReady) noteEl.style.gridColumn = '1 / -1';
        noteEl.textContent = noteObj.note;
        row.appendChild(noteEl);
      }

      row.addEventListener('click', () => openVerseDialog(book, chIdx, vIdx, rawText));
      section.appendChild(row);
    });

    return section;
  }

  function updateHeaderForCurrentLocation() {
    const book = getBook(state.bookNr);
    if (!book) return;
    const meta = TRANSLATIONS.find((t) => t.id === state.translationId) || TRANSLATIONS[0];
    $('top-bar-title').textContent = `${book.name} ${state.chapterIdx + 1}`;
    $('btn-translation-label').textContent = meta.short;
  }

  function appendNextChapterIfNeeded() {
    const scroller = $('reader-scroll');
    const list = $('verses-list');
    if (!loadedChapters.length) return false;
    const last = loadedChapters[loadedChapters.length - 1];
    const next = getAdjacentChapter(last.bookNr, last.chIdx, 1);
    if (!next) return false;
    const block = buildChapterBlock(next.bookNr, next.chIdx);
    if (!block) return false;
    list.appendChild(block);
    loadedChapters.push(next);
    while (loadedChapters.length > MAX_LOADED_CHAPTERS && list.firstElementChild) {
      const oldHeight = scroller.scrollHeight;
      const oldTop = scroller.scrollTop;
      list.firstElementChild.remove();
      loadedChapters.shift();
      const removed = oldHeight - scroller.scrollHeight;
      if (removed > 0) {
        scroller.scrollTop = Math.max(0, oldTop - removed);
        prevReaderScrollTop = scroller.scrollTop;
      }
    }
    return true;
  }

  function prependPrevChapterIfNeeded() {
    const scroller = $('reader-scroll');
    const list = $('verses-list');
    if (!loadedChapters.length) return false;
    const first = loadedChapters[0];
    const prev = getAdjacentChapter(first.bookNr, first.chIdx, -1);
    if (!prev) return false;
    const block = buildChapterBlock(prev.bookNr, prev.chIdx);
    if (!block) return false;
    const oldHeight = scroller.scrollHeight;
    const oldTop = scroller.scrollTop;
    list.insertBefore(block, list.firstChild);
    loadedChapters.unshift(prev);
    const added = scroller.scrollHeight - oldHeight;
    if (added > 0) {
      scroller.scrollTop = oldTop + added;
      prevReaderScrollTop = scroller.scrollTop;
    }
    while (loadedChapters.length > MAX_LOADED_CHAPTERS && list.lastElementChild) {
      list.lastElementChild.remove();
      loadedChapters.pop();
    }
    return true;
  }

  function renderChapter(scrollToVerseIdx = null, preserveScrollOffset = null) {
    clearTimeout(historyTimer);
    const gen = ++pendingScrollGen;
    suppressAutoPrependUntil = performance.now() + 700;
    const book = getBook(state.bookNr);
    if (!book) return;
    if (state.chapterIdx >= book.chapters.length) state.chapterIdx = 0;
    if (state.chapterIdx < 0) state.chapterIdx = 0;
    if (Study.visit(state,state.bookNr,state.chapterIdx,scrollToVerseIdx)) saveState();

    const meta = TRANSLATIONS.find((t) => t.id === state.translationId) || TRANSLATIONS[0];
    const secMeta = TRANSLATIONS.find((t) => t.id === state.secondaryTranslationId);
    const isParallelReady = Boolean(state.parallelMode && secondaryBible && secMeta);

    updateHeaderForCurrentLocation();
    const colHeads = $('parallel-col-heads');
    colHeads.hidden = !isParallelReady;
    if (isParallelReady) {
      $('pcol-left').textContent = meta.title;
      $('pcol-right').textContent = secMeta.title;
    }

    const list = $('verses-list');
    list.replaceChildren();
    loadedChapters = [];

    const firstBlock = buildChapterBlock(book.nr, state.chapterIdx);
    if (firstBlock) {
      list.appendChild(firstBlock);
      loadedChapters.push({ bookNr: book.nr, chIdx: state.chapterIdx });
    }
    // Pre-append next chapter immediately for continuous reading
    appendNextChapterIfNeeded();

    renderParallelBar();
    renderIpadSidebar();

    const scroller = $('reader-scroll');
    if (preserveScrollOffset !== null) {
      const baseTop = firstBlock ? firstBlock.offsetTop : 0;
      scroller.scrollTop = Math.max(0, baseTop + preserveScrollOffset);
      prevReaderScrollTop = scroller.scrollTop;
      syncReaderScrollState(false);
    } else if (scrollToVerseIdx !== null && firstBlock) {
      const targetEl = firstBlock.querySelector(`[data-vidx="${scrollToVerseIdx}"]`);
      scroller.scrollTop = 0;
      prevReaderScrollTop = 0;
      if (targetEl) {
        const positionToVerse = () => {
          if (gen !== pendingScrollGen) return;
          suppressAutoPrependUntil = performance.now() + 700;
          const scrollerRect = scroller.getBoundingClientRect();
          const targetRect = targetEl.getBoundingClientRect();
          let destTop;
          if (scrollerRect.height > 0 && targetRect.height > 0) {
            const targetTopInScroller = scroller.scrollTop + (targetRect.top - scrollerRect.top);
            const centerOffset = Math.max(88, Math.round((scroller.clientHeight - targetRect.height) * 0.36));
            destTop = Math.max(0, Math.round(targetTopInScroller - centerOffset));
          } else {
            const centerOffset = Math.max(88, Math.round(scroller.clientHeight * 0.34));
            destTop = Math.max(0, firstBlock.offsetTop + targetEl.offsetTop - centerOffset);
          }
          scroller.scrollTop = destTop;
          prevReaderScrollTop = scroller.scrollTop;
          syncReaderScrollState(false);
          targetEl.classList.remove('is-jump-target');
          void targetEl.offsetWidth;
          targetEl.classList.add('is-jump-target');
          setTimeout(() => targetEl.classList.remove('is-jump-target'), 1800);
        };
        requestAnimationFrame(() => {
          if (gen !== pendingScrollGen) return;
          requestAnimationFrame(positionToVerse);
        });
      } else {
        syncReaderScrollState(false);
      }
    } else {
      scroller.scrollTop = 0;
      prevReaderScrollTop = 0;
      syncReaderScrollState(false);
    }
  }

  function getActiveChapterBlock() {
    const scroller = $('reader-scroll');
    const blocks = $('verses-list').querySelectorAll('.chapter-block');
    if (!blocks.length) return null;
    // Switch active chapter as soon as its heading crosses the middle (~52%) of the viewport
    const probeY = scroller.scrollTop + Math.max(120, scroller.clientHeight * 0.52);
    let active = blocks[0];
    for (const blk of blocks) {
      if (blk.offsetTop <= probeY) active = blk;
      else break;
    }
    return active;
  }

  let historyTimer;
  function syncReaderScrollState(showPeek = false) {
    const scroller = $('reader-scroll');
    const list = $('verses-list');
    const bar = $('read-progress-fill');
    const scrubber = $('reader-scrubber');
    const track = $('scrubber-track');
    const thumb = $('scrubber-thumb');
    const pill = $('scrubber-pill');
    if (!scroller || !list) return;

    const curScrollTop = scroller.scrollTop;
    const isScrollingUp = curScrollTop < prevReaderScrollTop;
    prevReaderScrollTop = curScrollTop;

    // Auto-stream adjacent chapters seamlessly (only when not dragging scrubber)
    if (!scrubberDragging) {
      if (curScrollTop + scroller.clientHeight >= scroller.scrollHeight - 700) {
        appendNextChapterIfNeeded();
      }
      if (isScrollingUp && performance.now() >= suppressAutoPrependUntil && curScrollTop < 160 && curScrollTop > 0) {
        prependPrevChapterIfNeeded();
      }
    }

    const active = getActiveChapterBlock();
    if (!active) return;

    const bNr = Number(active.dataset.bookNr);
    const cIdx = Number(active.dataset.chIdx);
    if (bNr !== state.bookNr || cIdx !== state.chapterIdx) {
      state.bookNr = bNr;
      state.chapterIdx = cIdx;
      Study.visit(state,bNr,cIdx);
      updateHeaderForCurrentLocation();
      renderIpadSidebar();
      clearTimeout(savePosTimer);
      savePosTimer = setTimeout(() => { recordTodayStreak(); saveState(); }, 450);
    }

    // Per-chapter progress (0..1) synced to the exact chapter handoff line
    const probeOffset = Math.max(120, scroller.clientHeight * 0.52);
    const probeY = scroller.scrollTop + probeOffset;
    const blkTop = active.offsetTop;
    const blkHeight = Math.max(1, active.offsetHeight);
    const isFirstLoaded = active === list.firstElementChild;
    const rawSpan = isFirstLoaded ? Math.max(1, blkHeight - probeOffset * 0.55) : blkHeight;
    const rawPos = isFirstLoaded ? scroller.scrollTop : (probeY - blkTop);
    const fraction = Math.min(1, Math.max(0, rawPos / rawSpan));

    if (bar) bar.style.width = `${(fraction * 100).toFixed(1)}%`;

    if (track && thumb && !scrubberDragging) {
      const usable = Math.max(1, track.clientHeight - 54);
      const y = Math.round(fraction * usable);
      thumb.style.transform = `translate3d(0, ${y}px, 0)`;

      // Determine visible verse number for the pill
      const verses = active.querySelectorAll('.verse-item');
      let vNum = 1;
      for (const v of verses) {
        if (blkTop + v.offsetTop <= probeY) vNum = Number(v.dataset.vidx) + 1;
        else break;
      }
      if (showPeek && state.history?.[0]?.verseIndex !== vNum-1) {
        clearTimeout(historyTimer);
        historyTimer = setTimeout(() => {
          if (state.bookNr === bNr && state.chapterIdx === cIdx && Study.visit(state,bNr,cIdx,vNum-1)) saveState();
        },500);
      }
      if (pill) {
        pill.textContent = `${active.dataset.bookShort} ${cIdx + 1}:${vNum}`;
        pill.style.transform = `translate3d(0, ${Math.max(0, y + 10)}px, 0)`;
      }
    }

    if (showPeek && scrubber && !scrubberDragging) {
      scrubber.classList.add('is-peeking');
      clearTimeout(scrubberPeekTimer);
      scrubberPeekTimer = setTimeout(() => scrubber.classList.remove('is-peeking'), 1050);
    }
  }

  function initReaderScrubber() {
    const scrubber = $('reader-scrubber');
    const track = $('scrubber-track');
    const thumb = $('scrubber-thumb');
    const pill = $('scrubber-pill');
    const scroller = $('reader-scroll');
    if (!scrubber || !track || !thumb || !scroller) return;

    // Pre-cached geometry on pointerdown -> zero DOM reads during drag (120fps smooth!)
    let cachedRectTop = 0;
    let cachedUsable = 1;
    let cachedMinScroll = 0;
    let cachedMaxScroll = 0;
    let cachedVerseYs = [];
    let cachedBookShort = '';
    let cachedChNum = 1;
    let lastTickVerse = -1;

    const applyDragAt = (clientY) => {
      const frac = Math.min(1, Math.max(0, (clientY - cachedRectTop - 27) / cachedUsable));
      const y = Math.round(frac * cachedUsable);
      thumb.style.transform = `translate3d(0, ${y}px, 0)`;

      // Continuous linear scroll interpolation across the chapter (no jerky verse snapping)
      const targetScroll = Math.round(cachedMinScroll + frac * (cachedMaxScroll - cachedMinScroll));
      scroller.scrollTop = targetScroll;

      const vCount = cachedVerseYs.length || 1;
      const vIdx = Math.min(vCount - 1, Math.max(0, Math.round(frac * (vCount - 1))));
      if (vIdx !== lastTickVerse) {
        lastTickVerse = vIdx;
        if (pill) pill.textContent = `${cachedBookShort} ${cachedChNum}:${vIdx + 1}`;
      }
      if (pill) pill.style.transform = `translate3d(0, ${Math.max(0, y + 10)}px, 0)`;
      const bar = $('read-progress-fill');
      if (bar) bar.style.width = `${(frac * 100).toFixed(1)}%`;
    };

    track.addEventListener('pointerdown', (e) => {
      const active = getActiveChapterBlock();
      if (!active) return;
      const rect = track.getBoundingClientRect();
      cachedRectTop = rect.top;
      cachedUsable = Math.max(1, rect.height - 54);
      const blkTop = active.offsetTop;
      const verses = Array.from(active.querySelectorAll('.verse-item'));
      cachedVerseYs = verses.map((v) => Math.max(0, blkTop + v.offsetTop - 76));
      cachedMinScroll = Math.max(0, blkTop - 68);
      const lastY = cachedVerseYs.length ? cachedVerseYs[cachedVerseYs.length - 1] : blkTop + active.offsetHeight;
      cachedMaxScroll = Math.max(cachedMinScroll + 1, Math.min(scroller.scrollHeight - scroller.clientHeight, lastY));
      cachedBookShort = active.dataset.bookShort || '';
      cachedChNum = (Number(active.dataset.chIdx) || 0) + 1;
      lastTickVerse = -1;

      scrubberDragging = true;
      scrubber.classList.add('is-dragging');
      scrubber.classList.remove('is-peeking');
      try { track.setPointerCapture(e.pointerId); } catch { /* noop */ }
      e.preventDefault();
      applyDragAt(e.clientY);
    });

    track.addEventListener('pointermove', (e) => {
      if (!scrubberDragging) return;
      e.preventDefault();
      applyDragAt(e.clientY);
    });

    const endDrag = (e) => {
      if (!scrubberDragging) return;
      scrubberDragging = false;
      scrubber.classList.remove('is-dragging');
      try { track.releasePointerCapture(e.pointerId); } catch { /* noop */ }
      cachedVerseYs = [];
      syncReaderScrollState(false);
    };
    track.addEventListener('pointerup', endDrag);
    track.addEventListener('pointercancel', endDrag);
  }

  function openLocation(bookNr, chIdx, verseIdx = null) {
    stopTts();
    state.bookNr = bookNr;
    state.chapterIdx = chIdx;
    recordTodayStreak();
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
    recordTodayStreak();
    saveState();
    renderChapter();
  }

  // Translation Picker (no compare button inside picker, matches Android!)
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
        const prevScrollOffset = getActiveChapterScrollOffset();
        try {
          showToast(`Загружаю ${t.short}...`);
          currentBible = await loadBible(t.id);
          state.translationId = t.id;
          if (state.secondaryTranslationId === t.id) {
            state.secondaryTranslationId = TRANSLATIONS.find((x) => x.id !== t.id).id;
            if (state.parallelMode) secondaryBible = await loadBible(state.secondaryTranslationId);
          }
          saveState();
          renderChapter(null, prevScrollOffset);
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

  function syncHighlightDots(activeColor) {
    const val = activeColor || '';
    for (const dot of document.querySelectorAll('#dlg-hl-dots .hl-dot')) {
      const hl = dot.dataset.hl || '';
      const selected = hl === val;
      dot.classList.toggle('is-selected', selected);
      if (dot.classList.contains('hl-none')) {
        dot.textContent = '✕';
      } else {
        dot.textContent = selected ? '✓' : '';
      }
    }
  }

  // Verse Action Dialog + Cross-Refs + 4-Translation Comparison + Quote Card PNG
  function openVerseDialog(book, chIdx, vIdx, rawText) {
    const key = verseKey(book.nr, chIdx, vIdx);
    const ref = `${book.name} ${chIdx + 1}:${vIdx + 1}`;
    const cleanText = formatVerseText(rawText);
    activeVerseCtx = { book, chIdx, vIdx, key, ref, text: cleanText };

    $('dlg-verse-title').textContent = ref;
    $('dlg-verse-preview').textContent = cleanText;
    $('dlg-verse-note').value = state.notes[key]?.note || '';
    $('dlg-verse-extra').hidden = true;
    $('dlg-verse-extra').replaceChildren();
    syncHighlightDots(state.highlights[key] || '');
    const isBm = Boolean(state.bookmarks[key]);
    $('btn-verse-bookmark').classList.toggle('is-selected', isBm);
    $('lbl-verse-bookmark').textContent = isBm ? 'В закладках' : 'Закладка';
    $('dlg-verse').showModal();
  }

  async function showVerseComparison() {
    if (!activeVerseCtx) return;
    const box = $('dlg-verse-extra');
    box.hidden = false;
    box.textContent = 'Загружаю переводы...';
    const frag = document.createDocumentFragment();
    for (const t of TRANSLATIONS) {
      try {
        const b = await loadBible(t.id);
        const bk = getBook(activeVerseCtx.book.nr, b);
        const txt = bk?.chapters?.[activeVerseCtx.chIdx]?.[activeVerseCtx.vIdx];
        if (!txt) continue;
        const item = document.createElement('div');
        item.className = 'extra-item';
        const st = document.createElement('strong');
        st.textContent = `${t.short} — ${t.title}`;
        const body = document.createElement('span');
        body.textContent = formatVerseText(txt);
        item.append(st, body);
        frag.appendChild(item);
      } catch { /* skip offline uncached */ }
    }
    if (!frag.childNodes.length) box.textContent = 'Скачайте остальные переводы в «Настройки → Данные».';
    else box.replaceChildren(frag);
  }

  // The reference index uses Masoretic numbering, the readers use Synodal Psalms.
  function psalmAddress(c,v,toIndex) {
    if (toIndex) {
      if (c === 9 && v > 21) return [10,v-21];
      if (c === 113) return v > 8 ? [115,v-8] : [114,v];
      if (c === 114 || c === 115) return [116,c === 115 ? v+9 : v];
      if (c === 147) return [147,v+11];
      if (c >= 10 && c <= 146) return [c+1,v];
    } else {
      if (c === 10) return [9,v+21];
      if (c === 115) return [113,v+8];
      if (c === 116) return v <= 9 ? [114,v] : [115,v-9];
      if (c === 147) return v <= 11 ? [146,v] : [147,v-11];
      if (c >= 11 && c <= 146) return [c-1,v];
    }
    return [c,v];
  }

  async function showVerseCrossRefs() {
    if (!activeVerseCtx) return;
    const box = $('dlg-verse-extra');
    box.hidden = false;
    box.textContent = 'Загружаю параллельные места...';
    try {
      const selected = activeVerseCtx;
      const map = await loadCrossRefs();
      if (selected !== activeVerseCtx) return;
      const {book,chIdx,vIdx} = activeVerseCtx;
      const [c,v] = book.nr === 19 ? psalmAddress(chIdx+1,vIdx+1,true) : [chIdx+1,vIdx+1];
      const refs = map[[book.nr,c,v].join(':')] || [];
      if (!refs.length) {
        box.textContent = 'Для этого стиха параллельных мест не найдено.';
        return;
      }
      const frag = document.createDocumentFragment();
      for (const code of refs) {
        if (frag.childElementCount >= 12) break;
        const [bn, rawC, rawV] = code.split(':').map(Number);
        const [ch,vs] = bn === 19 ? psalmAddress(rawC,rawV,false) : [rawC,rawV];
        const bk = getBook(bn);
        const txt = bk?.chapters?.[ch - 1]?.[vs - 1];
        if (!bk || !txt) continue;
        const item = document.createElement('div');
        item.className = 'extra-item';
        const st = document.createElement('strong');
        st.textContent = `${bk.name} ${ch}:${vs}`;
        const body = document.createElement('span');
        body.textContent = formatVerseText(txt);
        item.append(st, body);
        item.addEventListener('click', () => {
          $('dlg-verse').close();
          openLocation(bn, ch - 1, vs - 1);
        });
        frag.appendChild(item);
      }
      if (!frag.childElementCount) frag.append('Нет доступных ссылок для этого перевода.');
      box.replaceChildren(frag);
    } catch {
      box.textContent = 'База ссылок не загружена офлайн (скачайте в Настройках).';
    }
  }

  // Canvas Quote Card PNG generator & iOS Share
  async function shareQuoteCard(text, ref) {
    const cs = getComputedStyle(document.documentElement);
    const bgTop = cs.getPropertyValue('--bg-top').trim() || '#0e1116';
    const bgBot = cs.getPropertyValue('--bg-bottom').trim() || '#000000';
    const fg = cs.getPropertyValue('--text-primary').trim() || '#f5f7fa';
    const acc = cs.getPropertyValue('--accent').trim() || '#4ba3ff';

    const canvas = document.createElement('canvas');
    canvas.width = 1080;
    canvas.height = 1080;
    const ctx = canvas.getContext('2d');

    const grad = ctx.createLinearGradient(0, 0, 1080, 1080);
    grad.addColorStop(0, bgTop);
    grad.addColorStop(1, bgBot);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 1080, 1080);

    ctx.strokeStyle = acc;
    ctx.lineWidth = 4;
    ctx.strokeRect(56, 56, 968, 968);

    ctx.fillStyle = fg;
    ctx.font = '46px Georgia, serif';
    const words = `«${text}»`.split(' ');
    const lines = [];
    let line = '';
    for (const w of words) {
      const test = line ? `${line} ${w}` : w;
      if (ctx.measureText(test).width > 860) {
        lines.push(line);
        line = w;
      } else {
        line = test;
      }
    }
    if (line) lines.push(line);

    const lineH = 66;
    const startY = Math.max(220, (1080 - lines.length * lineH) / 2);
    lines.slice(0, 11).forEach((ln, i) => ctx.fillText(ln, 110, startY + i * lineH));

    ctx.fillStyle = acc;
    ctx.font = 'bold 34px -apple-system, sans-serif';
    ctx.fillText(ref, 110, Math.min(930, startY + Math.min(lines.length, 11) * lineH + 56));

    canvas.toBlob(async (blob) => {
      if (!blob) return;
      const file = new File([blob], 'verse-card.png', { type: 'image/png' });
      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        try { await navigator.share({ files: [file], title: ref }); return; } catch { /* cancelled */ }
      }
      const a = document.createElement('a');
      const blobUrl = URL.createObjectURL(blob);
      a.href = blobUrl;
      a.download = `verse-${ref.replace(/[^a-zA-Zа-яА-Я0-9]+/g, '_')}.png`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(blobUrl), 1000);
      showToast('Открытка сохранена');
    }, 'image/png');
  }

  // TTS + Mini-Player Bar
  let ttsPaused = false;
  function stopTts() {
    ttsActive = false;
    ttsPaused = false;
    if ('speechSynthesis' in window) window.speechSynthesis.cancel();
    $('btn-tts-toggle').classList.remove('is-active');
    $('tts-mini-bar').hidden = true;
    for (const el of document.querySelectorAll('.verse-item.is-speaking')) el.classList.remove('is-speaking');
  }

  function speakNextVerse() {
    if (!ttsActive || !currentBible) return;
    const book = getBook(state.bookNr);
    const verses = book?.chapters?.[state.chapterIdx] || [];
    if (ttsVerseIdx >= verses.length) { stopTts(); return; }
    if (ttsVerseIdx < 0) ttsVerseIdx = 0;
    $('tts-mini-bar').hidden = false;
    $('tts-mini-label').textContent = `${book.name} ${state.chapterIdx + 1}:${ttsVerseIdx + 1}`;
    $('btn-tts-pause').replaceChildren(makeMiniSvg(ttsPaused ? 'play' : 'pause'));
    for (const el of document.querySelectorAll('.verse-item.is-speaking')) el.classList.remove('is-speaking');
    const activeChBlock = $('verses-list').querySelector(`.chapter-block[data-book-nr="${state.bookNr}"][data-ch-idx="${state.chapterIdx}"]`);
    const row = (activeChBlock || $('verses-list')).querySelector(`[data-vidx="${ttsVerseIdx}"]`);
    if (row) {
      row.classList.add('is-speaking');
      suppressAutoPrependUntil = performance.now() + 700;
      row.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(formatVerseText(verses[ttsVerseIdx]));
    utter.lang = 'ru-RU';
    utter.rate = state.ttsRate;
    utter.onend = () => { if (ttsActive && !ttsPaused) { ttsVerseIdx += 1; speakNextVerse(); } };
    utter.onerror = () => { if (!ttsPaused) stopTts(); };
    window.speechSynthesis.speak(utter);
  }

  function toggleTts() {
    if (!('speechSynthesis' in window)) { showToast('Озвучка недоступна'); return; }
    if (ttsActive) { stopTts(); return; }
    ttsActive = true;
    ttsPaused = false;
    ttsVerseIdx = 0;
    $('btn-tts-toggle').classList.add('is-active');
    speakNextVerse();
  }

  function openQuickAaSheet() {
    $('lbl-aa-size').textContent = `${state.fontSize} px`;
    renderChipRow('quick-aa-fonts', FONTS, state.fontFamily, (id) => {
      state.fontFamily = id; saveState(); applyAppearance(); openQuickAaSheet();
    });
    const quickThemes = THEMES.filter((t) => ['BLACK', 'BORDEAUX_VELVET', 'OXIDIZED_COPPER', 'KYOTO_MATCHA', 'SEPIA', 'LIGHT'].includes(t.id));
    renderChipRow('quick-aa-themes', quickThemes.map((t) => ({ id: t.id, title: t.title })), state.themeMode, (id) => {
      state.customThemeEnabled = false; state.themeMode = id; saveState(); applyAppearance(); openQuickAaSheet();
    });
    if (!$('dlg-quick-aa').open) $('dlg-quick-aa').showModal();
  }

  // Exact Android bookSectionColor(nr, isDark) from BibleModels.kt
  function bookSectionColor(nr, isDark) {
    if (nr >= 1 && nr <= 5) return isDark ? '#818cf8' : '#4f46e5';
    if (nr >= 6 && nr <= 17) return isDark ? '#fbbf24' : '#d97706';
    if (nr >= 18 && nr <= 22) return isDark ? '#5ea882' : '#2b7a56';
    if (nr >= 23 && nr <= 27) return isDark ? '#f472b6' : '#db2777';
    if (nr >= 28 && nr <= 39) return isDark ? '#fde047' : '#ca8a04';
    if (nr >= 40 && nr <= 43) return isDark ? '#fb923c' : '#ea580c';
    if (nr === 44) return isDark ? '#38bdf8' : '#0284c7';
    if (nr >= 45 && nr <= 58) return isDark ? '#eab308' : '#a16207';
    if (nr >= 59 && nr <= 65) return isDark ? '#4ade80' : '#16a34a';
    if (nr === 66) return isDark ? '#f87171' : '#dc2626';
    return isDark ? '#a78bfa' : '#7c3aed';
  }

  // Books Grid
  function renderBooksGrid() {
    if (!currentBible) return;
    const isDark = document.documentElement.style.colorScheme !== 'light';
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
        const s1 = document.createElement('span'); s1.textContent = sec.label;
        const s2 = document.createElement('span'); s2.className = 'testament-line';
        const s3 = document.createElement('span'); s3.textContent = `${sec.list.length} кн.`;
        head.append(s1, s2, s3);
        box.appendChild(head);

        const grid = document.createElement('div');
        grid.className = 'grid-6';
        for (const b of sec.list) {
          const btn = document.createElement('button');
          btn.type = 'button';
          const isCur = b.nr === state.bookNr;
          btn.className = 'tile-btn' + (isCur ? ' is-current' : '');
          btn.style.color = isCur ? '' : bookSectionColor(b.nr, isDark);
          btn.textContent = BOOK_ABBREVS[b.nr] || b.name.slice(0, 4);
          btn.title = b.name;
          btn.addEventListener('click', () => { pickedBookNr = b.nr; booksStep = 'chapters'; renderBooksGrid(); });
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
        const num = document.createElement('span'); num.textContent = String(idx + 1);
        const sub = document.createElement('small'); sub.textContent = `${ch.length} ст.`;
        btn.append(num, sub);
        btn.addEventListener('click', () => { pickedChapterIdx = idx; booksStep = 'verses'; renderBooksGrid(); });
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

  // Reading Plans (All 8 plans from ReadingPlansCatalog.kt) + Compact Full-Month Calendar
  function buildPlans() {
    if (!currentBible) return [];
    const byNr = new Map(currentBible.books.map((b) => [b.nr, b]));
    const seq = (id, title, desc, nrs, perDay) => {
      const days = [];
      let dNum = 1;
      for (const nr of nrs) {
        const b = byNr.get(nr);
        if (!b) continue;
        for (let c = 0; c < b.chapters.length; c += perDay) {
          const cnt = Math.min(perDay, b.chapters.length - c);
          const lbl = cnt === 1 ? `${b.name} ${c + 1}` : `${b.name} ${c + 1}–${c + cnt}`;
          days.push({ day: dNum++, title: lbl, bookNr: nr, startCh: c });
        }
      }
      return { id, title, desc, days };
    };
    const range = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => a + i);
    const holidays = [
      [23,8,1],[23,10,1],[42,0,1],[42,1,1],[40,0,2],[43,0,1],[23,52,1],
      [19,20,1],[40,25,2],[40,27,1],[42,22,2],[43,18,2],[43,20,1],[46,14,1]
    ].map(([nr, ch, cnt], idx) => {
      const b = byNr.get(nr);
      return b ? { day: idx + 1, title: cnt === 1 ? `${b.name} ${ch + 1}` : `${b.name} ${ch + 1}–${ch + cnt}`, bookNr: nr, startCh: ch } : null;
    }).filter(Boolean);

    return [
      seq('gospels_30', 'Евангелия за 30 дней', 'Матфей, Марк, Лука и Иоанн (~3 главы в день)', range(40, 43), 3),
      seq('proverbs_31', 'Притчи на каждый день', 'Мудрость на весь месяц — 31 глава (по 1 главе)', [20], 1),
      seq('psalms_proverbs', 'Псалтырь и Притчи', 'Книги мудрости и молитвы (3 главы в день)', [19, 20], 3),
      seq('paul_30', 'Послания апостола Павла', 'От Римлянам до Филимона (3 главы в день)', range(45, 57), 3),
      seq('kings_prophets', 'Цари и Пророки', '3–4 Царств, Исаия и Даниил (4 главы в день)', [11, 12, 23, 27], 4),
      { id: 'holidays_14', title: 'Рождество и Пасха', desc: '14 ключевых глав о пришествии, кресте и воскресении Христа', days: holidays },
      seq('nt_90', 'Новый Завет за 90 дней', 'От Матфея до Откровения (3 главы в день)', range(40, 66), 3),
      seq('whole_year', 'Вся Библия за год', '66 книг от Бытия до Откровения (4 главы в день)', range(1, 66), 4)
    ];
  }

  function computeStreakCount() {
    const set = new Set(state.streakDays);
    let streak = 0;
    const d = new Date();
    for (let i = 0; i < 400; i++) {
      const key = localIsoDate(d);
      if (set.has(key)) { streak++; }
      else if (i > 0) break;
      d.setDate(d.getDate() - 1);
    }
    return streak;
  }

  function renderStreakCalendar() {
    $('streak-count').textContent = `Серия: ${computeStreakCount()} дн.`;
    $('cal-month-label').textContent = `${MONTHS_RU[calMonth]} ${calYear}`;
    const grid = $('cal-grid');
    grid.replaceChildren();
    const first = new Date(calYear, calMonth, 1);
    const startPad = (first.getDay() + 6) % 7; // Monday = 0
    const daysInMonth = new Date(calYear, calMonth + 1, 0).getDate();
    const todayStr = localIsoDate();
    const doneSet = new Set(state.streakDays);

    for (let i = 0; i < startPad; i++) {
      grid.appendChild(document.createElement('div'));
    }
    for (let day = 1; day <= daysInMonth; day++) {
      const cell = document.createElement('div');
      const iso = `${calYear}-${String(calMonth + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
      cell.className = 'cal-day' + (doneSet.has(iso) ? ' is-done' : '') + (iso === todayStr ? ' is-today' : '');
      cell.textContent = String(day);
      grid.appendChild(cell);
    }
  }

  function renderPlans() {
    renderStreakCalendar();
    const box = $('plans-container');
    box.replaceChildren();
    const plans = buildPlans();
    for (const plan of plans) {
      const doneArr = state.completedPlanDays[plan.id] || [];
      const doneSet = new Set(doneArr);
      const pct = plan.days.length ? Math.round((doneSet.size / plan.days.length) * 100) : 0;

      const card = document.createElement('div');
      card.className = 'glass-card plan-card';
      const head = document.createElement('div');
      head.className = 'plan-head';
      const title = document.createElement('div');
      title.className = 'plan-title';
      title.textContent = plan.title;
      const stat = document.createElement('span');
      stat.className = 'hub-badge';
      stat.textContent = `${doneSet.size}/${plan.days.length}`;
      head.append(title, stat);

      const desc = document.createElement('div');
      desc.className = 'plan-desc';
      desc.textContent = plan.desc;

      const bar = document.createElement('div');
      bar.className = 'plan-bar';
      const fill = document.createElement('div');
      fill.className = 'plan-bar-fill';
      fill.style.width = `${pct}%`;
      bar.appendChild(fill);

      const toggleBtn = document.createElement('button');
      toggleBtn.type = 'button';
      toggleBtn.className = 'chip-btn';
      const isExp = expandedPlanId === plan.id;
      toggleBtn.textContent = isExp ? 'Свернуть дни' : 'Открыть дни плана';
      toggleBtn.addEventListener('click', () => {
        expandedPlanId = isExp ? null : plan.id;
        renderPlans();
      });

      card.append(head, desc, bar, toggleBtn);

      if (isExp) {
        const list = document.createElement('div');
        list.className = 'plan-days-list';
        for (const d of plan.days) {
          const row = document.createElement('div');
          row.className = 'plan-day-row' + (doneSet.has(d.day) ? ' is-done' : '');
          const lbl = document.createElement('span');
          lbl.textContent = `День ${d.day}: ${d.title}`;
          lbl.style.cursor = 'pointer';
          lbl.addEventListener('click', () => openLocation(d.bookNr, d.startCh, null));
          const chk = document.createElement('button');
          chk.type = 'button';
          chk.className = 'chip-btn' + (doneSet.has(d.day) ? ' is-selected' : '');
          chk.textContent = doneSet.has(d.day) ? '✓' : 'Отметить';
          chk.addEventListener('click', () => {
            if (doneSet.has(d.day)) doneSet.delete(d.day);
            else { doneSet.add(d.day); recordTodayStreak(); }
            state.completedPlanDays[plan.id] = [...doneSet];
            saveState();
            renderPlans();
          });
          row.append(lbl, chk);
          list.appendChild(row);
        }
        card.appendChild(list);
      }
      box.appendChild(card);
    }
  }

  // Explorer (1024 Songs + My Songs + Chord Transposer)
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
      return CHROMATIC_SHARP[(idx + semis + 120) % 12];
    });
  }

  function stripChords(s) { return s.replace(/\[[^\]]+\]/g, ''); }

  function songPreview(song) {
    if (song.subtitle) return song.subtitle;
    for (const ln of (song.lyrics || '').split('\n')) {
      const clean = stripChords(ln).trim();
      if (clean && !/^\d+\.?$/.test(clean) && !(clean.endsWith(':') && clean.length <= 24)) return clean;
    }
    return '';
  }

  const SONGS_CHUNK_SIZE = 70;
  let filteredSongsPool = [];
  let renderedSongsCount = 0;

  function appendSongsChunk(count = SONGS_CHUNK_SIZE) {
    const container = $('songs-list');
    if (!container || renderedSongsCount >= filteredSongsPool.length) return;
    const favSet = new Set(state.favSongs);
    const end = Math.min(filteredSongsPool.length, renderedSongsCount + count);
    const frag = document.createDocumentFragment();
    for (let i = renderedSongsCount; i < end; i++) {
      const s = filteredSongsPool[i];
      const row = document.createElement('div');
      row.className = 'song-row' + (i >= 20 ? ' deferred' : '');

      const badge = document.createElement('div');
      badge.className = 'song-num-badge';
      badge.textContent = s.isCustom ? '★' : String(s.number);

      const info = document.createElement('div');
      info.className = 'song-row-info';
      const title = document.createElement('div');
      title.className = 'song-row-title';
      title.textContent = s.title;
      const prev = document.createElement('div');
      prev.className = 'song-row-preview';
      prev.textContent = songPreview(s);
      info.append(title, prev);

      row.append(badge, info);

      if (s.isCustom) {
        const delBtn = document.createElement('button');
        delBtn.type = 'button';
        delBtn.className = 'fav-mini-btn';
        delBtn.textContent = '✕';
        delBtn.setAttribute('aria-label', 'Удалить');
        delBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          state.customSongs = state.customSongs.filter((c) => c.id !== s.id);
          saveState();
          renderSongsList();
        });
        row.appendChild(delBtn);
      } else {
        const favBtn = document.createElement('button');
        favBtn.type = 'button';
        const isFav = favSet.has(s.number);
        favBtn.className = 'fav-mini-btn' + (isFav ? ' is-fav' : '');
        favBtn.replaceChildren(makeMiniSvg(isFav ? 'heart-filled' : 'heart'));
        favBtn.setAttribute('aria-label', isFav ? 'Убрать из избранного' : 'В избранное');
        favBtn.addEventListener('click', (e) => { e.stopPropagation(); toggleFavSong(s.number); });
        row.appendChild(favBtn);
      }

      row.addEventListener('click', () => openSongModal(s));
      frag.appendChild(row);
    }
    container.appendChild(frag);
    renderedSongsCount = end;
  }

  function renderSongsList() {
    const q = $('song-search-input').value.trim().toLowerCase().replace(/ё/g, 'е');
    $('btn-clear-song-search').hidden = !q;

    const favSet = new Set(state.favSongs);
    $('btn-songs-all').textContent = `Все (${songs.length})`;
    $('btn-songs-fav').textContent = `Избранное (${favSet.size})`;
    $('btn-songs-my').textContent = `Мои (${state.customSongs.length})`;
    $('btn-add-my-song').hidden = songFilterMode !== 'my';

    let pool = songFilterMode === 'my'
      ? state.customSongs.map((s, idx) => ({ number: idx + 1, title: s.title, lyrics: s.lyrics, isCustom: true, id: s.id }))
      : songFilterMode === 'fav'
        ? songs.filter((s) => favSet.has(s.number))
        : songs;

    if (q) {
      const numQ = q.replace(/^[№#]\s*/, '');
      pool = pool.filter((s) => {
        if (!s.isCustom && /^\d+$/.test(numQ) && String(s.number).startsWith(numQ)) return true;
        if ((s.title || '').toLowerCase().replace(/ё/g, 'е').includes(q)) return true;
        if (q.length >= 3) return stripChords(s.lyrics || '').toLowerCase().replace(/ё/g, 'е').includes(q);
        return false;
      });
    }

    const container = $('songs-list');
    filteredSongsPool = q ? pool.slice(0, 200) : pool;
    renderedSongsCount = 0;

    if (!filteredSongsPool.length) {
      const empty = document.createElement('p');
      empty.className = 'muted-hint';
      empty.textContent = songFilterMode === 'my'
        ? 'Нажмите «+ Добавить», чтобы создать свою песню или загрузить .txt.'
        : songFilterMode === 'fav'
          ? 'Нажмите на сердечко рядом с песней или внутри неё — она появится здесь.'
          : 'По этому запросу песен не найдено.';
      container.replaceChildren(empty);
      return;
    }

    container.replaceChildren();
    appendSongsChunk(SONGS_CHUNK_SIZE);
  }

  function toggleFavSong(num) {
    const set = new Set(state.favSongs);
    if (set.has(num)) set.delete(num);
    else set.add(num);
    state.favSongs = [...set].sort((a, b) => a - b);
    saveState();
    renderSongsList();
    if (activeSong && !activeSong.isCustom && activeSong.number === num) updateSongModalFav();
  }

  function updateSongModalFav() {
    if (!activeSong) return;
    $('btn-song-fav').hidden = Boolean(activeSong.isCustom);
    if (activeSong.isCustom) return;
    const isFav = state.favSongs.includes(activeSong.number);
    $('btn-song-fav').classList.toggle('is-active', isFav);
    $('btn-song-fav').classList.toggle('is-fav', isFav);
  }

  function renderSongLyrics() {
    if (!activeSong) return;
    const box = $('song-lyrics');
    const frag = document.createDocumentFragment();
    const lines = (activeSong.lyrics || '').split('\n');
    const secRe = /^(?:\d+\.?|(?:куплет|припев|мост|бридж|предприпев|вступление|концовка|кода|запев)\s*\d*:?)$/i;

    for (const rawLine of lines) {
      const trimmed = rawLine.trim();
      if (!trimmed) { const b = document.createElement('div'); b.className = 'song-blank'; frag.appendChild(b); continue; }
      const plain = stripChords(trimmed);
      if ((plain.endsWith(':') || secRe.test(plain)) && !trimmed.includes('[') && plain.length <= 28) {
        const sec = document.createElement('div'); sec.className = 'song-sec'; sec.textContent = plain; frag.appendChild(sec); continue;
      }
      if (!trimmed.includes('[')) {
        const p = document.createElement('div'); p.className = 'song-plain'; p.textContent = plain; frag.appendChild(p); continue;
      }

      const lineDiv = document.createElement('div');
      lineDiv.className = 'song-chord-line';
      for (const tok of trimmed.split(/\s+/)) {
        const wordSpan = document.createElement('span');
        wordSpan.className = 'chord-word';
        const re = /\[([^\]]+)\]/g;
        let last = 0, m;
        const matches = [];
        while ((m = re.exec(tok)) !== null) matches.push(m);
        if (!matches.length) {
          const ch = document.createElement('span'); ch.className = 'chord-chunk';
          const cTag = document.createElement('span'); cTag.className = 'chord-tag'; cTag.textContent = '\u00A0';
          const cTxt = document.createElement('span'); cTxt.className = 'chord-txt'; cTxt.textContent = tok;
          ch.append(cTag, cTxt); wordSpan.appendChild(ch);
        } else {
          for (let i = 0; i < matches.length; i++) {
            const cur = matches[i];
            const before = tok.slice(last, cur.index);
            if (before) {
              const ch = document.createElement('span'); ch.className = 'chord-chunk';
              const cTag = document.createElement('span'); cTag.className = 'chord-tag'; cTag.textContent = '\u00A0';
              const cTxt = document.createElement('span'); cTxt.className = 'chord-txt'; cTxt.textContent = before;
              ch.append(cTag, cTxt); wordSpan.appendChild(ch);
            }
            const nextStart = i + 1 < matches.length ? matches[i + 1].index : tok.length;
            const after = tok.slice(cur.index + cur[0].length, nextStart);
            const ch = document.createElement('span'); ch.className = 'chord-chunk';
            const cTag = document.createElement('span'); cTag.className = 'chord-tag'; cTag.textContent = transposeChord(cur[1].trim(), activeSongTranspose);
            const cTxt = document.createElement('span'); cTxt.className = 'chord-txt'; cTxt.textContent = after || '\u00A0';
            ch.append(cTag, cTxt); wordSpan.appendChild(ch);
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
    $('dlg-song-num').textContent = song.isCustom ? 'Моя песня' : `№ ${song.number}`;
    updateSongModalFav();
    renderSongLyrics();
    $('song-body-scroll').scrollTop = 0;
    $('dlg-song').showModal();
  }

  function setAutoScrollBtn(playing) {
    const btn = $('btn-song-autoscroll');
    btn.classList.toggle('is-selected', playing);
    const lbl = document.createElement('span');
    lbl.textContent = playing ? 'Пауза' : 'Авто';
    btn.replaceChildren(makeMiniSvg(playing ? 'pause' : 'play'), lbl);
  }

  function stopAutoScroll() {
    if (autoScrollRaf) cancelAnimationFrame(autoScrollRaf);
    autoScrollRaf = 0;
    setAutoScrollBtn(false);
  }

  function toggleAutoScroll() {
    if (autoScrollRaf) { stopAutoScroll(); return; }
    setAutoScrollBtn(true);
    const scroller = $('song-body-scroll');
    let autoScrollY = scroller.scrollTop;
    let lastAppliedY = scroller.scrollTop;
    autoScrollLastTs = performance.now();
    const step = (ts) => {
      const dt = Math.min(0.1, Math.max(0, (ts - autoScrollLastTs) / 1000));
      autoScrollLastTs = ts;
      if (Math.abs(scroller.scrollTop - lastAppliedY) > 2) {
        autoScrollY = scroller.scrollTop;
      }
      autoScrollY += dt * 28 * state.songScrollSpeed;
      const nextY = Math.round(autoScrollY);
      if (nextY !== lastAppliedY) {
        scroller.scrollTop = nextY;
        lastAppliedY = scroller.scrollTop;
      }
      if (scroller.scrollTop + scroller.clientHeight >= scroller.scrollHeight - 2) { stopAutoScroll(); return; }
      autoScrollRaf = requestAnimationFrame(step);
    };
    autoScrollRaf = requestAnimationFrame(step);
  }

  // Bible Offline Search + Quick Reference Jump (e.g. "Ин 3:16")
  let searchTimer = 0;
  function tryQuickRef(qRaw) {
    if (!currentBible) return null;
    const m = qRaw.match(/^([1-4]?\s*[а-яА-ЯёЁ]+)\.?\s+(\d+)(?:[:.\s]+(\d+))?$/);
    if (!m) return null;
    const nameQ = m[1].toLowerCase().replace(/ё/g, 'е').replace(/\s+/g, '');
    const ch = parseInt(m[2], 10) - 1;
    const vs = m[3] ? parseInt(m[3], 10) - 1 : 0;
    const book = currentBible.books.find((b) => {
      const bn = b.name.toLowerCase().replace(/ё/g, 'е').replace(/\s+/g, '');
      const ab = (BOOK_ABBREVS[b.nr] || '').toLowerCase();
      return bn.startsWith(nameQ) || ab === nameQ;
    });
    if (!book || ch < 0 || ch >= book.chapters.length) return null;
    if (vs < 0 || vs >= book.chapters[ch].length) return null;
    const vSafe = vs;
    return { book, c: ch, v: vSafe, text: formatVerseText(book.chapters[ch][vSafe]) };
  }

  // The weak keys let unloaded translations release their search strings.
  let normalizedChapters = new WeakMap();
  let indexedTranslation;
  function runBibleSearch() {
    const qRaw = $('bible-search-input').value.trim();
    $('btn-clear-bible-search').hidden = !qRaw;
    const container = $('bible-search-results');
    const metaEl = $('bible-search-meta');
    if (qRaw.length < 2 || !currentBible) {
      metaEl.textContent = 'Ищет мгновенно и офлайн по всем 66 книгам.';
      container.replaceChildren();
      return;
    }

    const quick = tryQuickRef(qRaw);
    const hits = [];
    if (quick) hits.push({ ...quick, isQuick: true });

    if (qRaw.length >= 3) {
      if (indexedTranslation !== currentBible.translation) {
        normalizedChapters = new WeakMap();
        indexedTranslation = currentBible.translation;
      }
      const q = qRaw.toLowerCase().replace(/ё/g, 'е');
      for (const book of currentBible.books) {
        if (searchScope === 'ot' && book.nr > 39) continue;
        if (searchScope === 'nt' && book.nr < 40) continue;
        for (let c = 0; c < book.chapters.length; c++) {
          const ch = book.chapters[c];
          if (!normalizedChapters.has(ch)) normalizedChapters.set(ch, ch.map(t => t.toLowerCase().replace(/ё/g,'е')));
          const normalized = normalizedChapters.get(ch);
          for (let v = 0; v < ch.length; v++) {
            if (normalized[v].includes(q)) {
              hits.push({ book, c, v, text: formatVerseText(ch[v]) });
              if (hits.length >= 150) break;
            }
          }
          if (hits.length >= 150) break;
        }
        if (hits.length >= 150) break;
      }
    }

    metaEl.textContent = hits.length >= 150 ? 'Показаны первые 150 совпадений' : `Найдено стихов: ${hits.length}`;
    const frag = document.createDocumentFragment();
    for (const h of hits) {
      const card = document.createElement('div');
      card.className = 'result-card';
      const ref = document.createElement('div');
      ref.className = 'result-ref';
      ref.textContent = (h.isQuick ? 'Быстрый переход • ' : '') + `${h.book.name} ${h.c + 1}:${h.v + 1}`;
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
      [19,21,0],[43,2,15],[45,7,27],[50,3,12],[20,2,4],[23,40,9],
      [19,118,104],[40,10,27],[19,90,0],[45,11,11],[43,13,26],[19,26,0],
      [24,28,10],[50,3,5],[19,45,0],[43,15,32],[46,12,3],[6,0,8]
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
    const hlCount = Object.keys(state.highlights).length;
    const noteList = Object.values(state.notes);
    $('saved-stats').textContent = `Закладок: ${bmList.length} • Выделений: ${hlCount} • Заметок: ${noteList.length}`;
    const container = $('saved-list');
    const frag = document.createDocumentFragment();
    const combined = [
      ...bmList.map((x) => ({ ...x, kind: 'Закладка' })),
      ...noteList.map((x) => ({ ...x, kind: 'Заметка' }))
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

  // Navigation & Sliding Glass Menu Sheet
  const MENU_SECTIONS = [
    { id: 'search', icon: 'search', title: 'Поиск по Библии', sub: 'Мгновенный офлайн-поиск и переход по ссылке' },
    { id: 'plans', icon: 'plans', title: 'Планы чтения', sub: '8 планов, серия чтения и календарь месяца' },
    { id: 'daily', icon: 'daily', title: 'Стих дня', sub: 'Ежедневный стих и генератор открыток' },
    { id: 'saved', icon: 'saved', title: 'Закладки и заметки', sub: 'Все сохранённые стихи, выделения и мысли' },
    { id: 'settings', icon: 'settings', title: 'Настройки', sub: 'Стекло, 23 палитры, шрифты и офлайн-кэш' }
  ];

  function openMenuSheet() {
    const list = $('menu-sheet-list');
    list.replaceChildren();
    const activeTab = document.querySelector('.tab-panel.is-active')?.id?.replace('tab-', '') || 'reader';
    const activeSub = document.querySelector('.menu-subview.is-active')?.id?.replace('menu-view-', '') || '';

    // Add unpinned core tabs if user removed them from bottom bar
    const extraTabs = [];
    if (!state.pinnedTabs.includes('books')) extraTabs.push({ id: 'tab:books', icon: 'books', title: 'Книги Библии', sub: 'Быстрый переход по книгам, главам и стихам' });
    if (!state.pinnedTabs.includes('explorer')) extraTabs.push({ id: 'tab:explorer', icon: 'explorer', title: 'Проводник', sub: '1024 песни с аккордами и мои песни' });

    for (const item of [...extraTabs, ...Study.sections, ...MENU_SECTIONS]) {
      const btn = document.createElement('button');
      btn.type = 'button';
      const isCur = item.id.startsWith('tab:')
        ? activeTab === item.id.slice(4)
        : (activeTab === 'menu' && activeSub === item.id);
      btn.className = 'menu-sheet-item' + (isCur ? ' is-active' : '');
      const icoBadge = document.createElement('span');
      icoBadge.className = 'menu-icon-badge';
      icoBadge.setAttribute('aria-hidden', 'true');
      icoBadge.appendChild(makeSvgIcon(item.icon === 'daily' ? 'daily' : item.icon));
      btn.appendChild(icoBadge);
      const txt = document.createElement('div');
      const strong = document.createElement('strong');
      strong.textContent = item.title;
      const sub = document.createElement('span');
      sub.textContent = item.sub;
      txt.append(strong, sub);
      btn.appendChild(txt);
      btn.addEventListener('click', () => {
        $('dlg-menu').close();
        if (Study.sections.includes(item)) {
          Study.open(item.id, {
            data: state, save: saveState, book: b => getBook(b).name, go: openLocation,
            url:'data/dictionary.json', notes:Object.values(state.notes).map(n => n.ref+' — '+n.note),
            lookup(q) {
              const m = tryQuickRef(q);
              if (!m || !/[:.]\d+$/.test(q)) return;
              return m.book.name+' '+(m.c+1)+':'+(m.v+1)+'\n'+m.text;
            }
          });
          return;
        }
        if (item.id.startsWith('tab:')) {
          switchTab(item.id.slice(4));
        } else {
          switchTab('menu');
          openMenuSubview(item.id);
        }
      });
      list.appendChild(btn);
    }
    $('dlg-menu').showModal();
  }

  function openMenuSubview(target) {
    const sec = MENU_SECTIONS.find((s) => s.id === target);
    $('menu-section-title').textContent = sec ? sec.title : 'Меню';
    for (const v of document.querySelectorAll('.menu-subview')) v.classList.toggle('is-active', v.id === `menu-view-${target}`);
    if (target === 'saved') renderSavedList();
    if (target === 'plans') renderPlans();
    if (target === 'settings') renderSettingsHub();
    $('menu-scroll').scrollTop = 0;
    renderBottomNav();
  }

  function switchTab(tabName) {
    $('app-shell').classList.remove('is-immersive');
    for (const p of document.querySelectorAll('.tab-panel')) p.classList.toggle('is-active', p.id === `tab-${tabName}`);
    if (tabName === 'books') { booksStep = 'books'; renderBooksGrid(); }
    if (tabName === 'menu') {
      const activeSub = document.querySelector('.menu-subview.is-active')?.id?.replace('menu-view-', '') || 'search';
      if (activeSub === 'saved') renderSavedList();
      if (activeSub === 'plans') renderPlans();
    }
    renderBottomNav();
  }

  async function cacheAllOffline() {
    const btn = $('btn-cache-all');
    const status = $('offline-status-text');
    btn.disabled = true;
    btn.textContent = 'Скачиваю базы...';
    try {
      const files = [...TRANSLATIONS.map((t) => t.file), 'data/cross_references.json', 'data/songs.json','data/dictionary.json'];
      if (!('caches' in window) || !navigator.serviceWorker?.controller) throw Error();
      const cache = await caches.open('synodal-bible-pwa-v15');
      let done = 0;
      for (const f of files) {
        const res = await fetch(f);
        if (!res.ok) throw Error(f);
        await cache.put(f, res);
        if (!await cache.match(f)) throw Error(f);
        done++;
        btn.textContent = `Скачано ${done} из ${files.length}...`;
      }
      status.textContent = 'Сохранены 4 перевода, перекрёстные ссылки, словарь и песенник.';
      btn.textContent = '✓ Всё сохранено офлайн';
      showToast('Все базы доступны офлайн');
    } catch {
      status.textContent = 'Загрузка не завершена. Проверьте подключение и свободное место.';
      btn.textContent = 'Повторить загрузку';
      showToast('Не удалось скачать — проверьте интернет');
    } finally {
      btn.disabled = false;
    }
  }

  function shareText(text) {
    if (navigator.share) navigator.share({ text }).catch(() => {});
    else if (navigator.clipboard) { navigator.clipboard.writeText(text); showToast('Скопировано'); }
  }

  function bindEvents() {
    $('btn-open-books').addEventListener('click', () => switchTab('books'));
    $('btn-quick-aa').addEventListener('click', openQuickAaSheet);
    $('btn-aa-minus').addEventListener('click', () => { state.fontSize = Math.max(14, state.fontSize - 1); saveState(); applyAppearance(); $('lbl-aa-size').textContent = `${state.fontSize} px`; });
    $('btn-aa-plus').addEventListener('click', () => { state.fontSize = Math.min(30, state.fontSize + 1); saveState(); applyAppearance(); $('lbl-aa-size').textContent = `${state.fontSize} px`; });
    $('btn-translation').addEventListener('click', openTranslationDialog);
    $('btn-tts-toggle').addEventListener('click', toggleTts);
    $('btn-tts-prev').addEventListener('click', () => { if (ttsActive) { ttsPaused = false; ttsVerseIdx = Math.max(0, ttsVerseIdx - 1); speakNextVerse(); } });
    $('btn-tts-next').addEventListener('click', () => { if (ttsActive) { ttsPaused = false; ttsVerseIdx += 1; speakNextVerse(); } });
    $('btn-tts-pause').addEventListener('click', () => {
      if (!ttsActive) return;
      ttsPaused = !ttsPaused;
      if (ttsPaused) { window.speechSynthesis.cancel(); $('btn-tts-pause').replaceChildren(makeMiniSvg('play')); }
      else speakNextVerse();
    });
    $('btn-tts-stop').addEventListener('click', stopTts);
    $('reader-scroll').addEventListener('scroll', () => {
      if (scrollRafPending) return;
      scrollRafPending = true;
      requestAnimationFrame(() => {
        scrollRafPending = false;
        syncReaderScrollState(true);
      });
    }, { passive: true });
    initReaderScrubber();

    $('btn-parallel-toggle').addEventListener('click', async () => {
      state.parallelMode = !state.parallelMode;
      if (state.parallelMode && !secondaryBible) {
        try { secondaryBible = await loadBible(state.secondaryTranslationId); }
        catch { state.parallelMode = false; showToast('Скачайте переводы в Настройках'); }
      }
      saveState();
      renderChapter(null, getActiveChapterScrollOffset());
    });
    $('btn-close-parallel').addEventListener('click', () => {
      state.parallelMode = false;
      saveState();
      renderChapter(null, getActiveChapterScrollOffset());
    });

    // Double-tap immersive & horizontal swipe chapter navigation
    let lastTapTs = 0;
    let touchStartX = 0, touchStartY = 0;
    const readerScroll = $('reader-scroll');
    readerScroll.addEventListener('dblclick', () => {
      if (state.immersiveDoubleTap) $('app-shell').classList.toggle('is-immersive');
    });
    readerScroll.addEventListener('touchstart', (e) => {
      if (e.touches.length === 1) {
        touchStartX = e.touches[0].clientX;
        touchStartY = e.touches[0].clientY;
      }
    }, { passive: true });
    readerScroll.addEventListener('touchend', (e) => {
      if (e.changedTouches.length !== 1) return;
      const dx = e.changedTouches[0].clientX - touchStartX;
      const dy = Math.abs(e.changedTouches[0].clientY - touchStartY);
      if (state.swipeChapters && Math.abs(dx) > 75 && dy < 45) {
        stepChapter(dx < 0 ? 1 : -1);
        return;
      }
      const now = Date.now();
      if (state.immersiveDoubleTap && Math.abs(dx) < 12 && dy < 12 && now - lastTapTs < 280) {
        $('app-shell').classList.toggle('is-immersive');
      }
      lastTapTs = now;
    }, { passive: true });

    $('btn-books-back').addEventListener('click', () => {
      booksStep = booksStep === 'verses' ? 'chapters' : 'books';
      renderBooksGrid();
    });

    // Songs
    const explorerScroll = $('explorer-scroll');
    if (explorerScroll) {
      explorerScroll.addEventListener('scroll', () => {
        if (renderedSongsCount < filteredSongsPool.length && explorerScroll.scrollTop + explorerScroll.clientHeight >= explorerScroll.scrollHeight - 240) {
          appendSongsChunk(SONGS_CHUNK_SIZE);
        }
      }, { passive: true });
    }
    $('song-search-input').addEventListener('input', renderSongsList);
    $('btn-clear-song-search').addEventListener('click', () => { $('song-search-input').value = ''; renderSongsList(); });
    for (const [id, mode] of [['btn-songs-all', 'all'], ['btn-songs-fav', 'fav'], ['btn-songs-my', 'my']]) {
      $(id).addEventListener('click', () => {
        songFilterMode = mode;
        for (const bid of ['btn-songs-all', 'btn-songs-fav', 'btn-songs-my']) $(bid).classList.toggle('is-selected', bid === id);
        renderSongsList();
      });
    }
    $('btn-random-song').addEventListener('click', () => {
      const pool = songFilterMode === 'my'
        ? state.customSongs.map((s, idx) => ({ number: idx + 1, title: s.title, lyrics: s.lyrics, isCustom: true, id: s.id }))
        : songFilterMode === 'fav' ? songs.filter((s) => state.favSongs.includes(s.number)) : songs;
      if (!pool.length) return;
      openSongModal(pool[Math.floor(Math.random() * pool.length)]);
    });
    $('btn-chords-quick').addEventListener('click', () => { state.showChords = !state.showChords; saveState(); updateChordButtons(); });
    $('btn-add-my-song').addEventListener('click', () => {
      $('inp-custom-song-title').value = '';
      $('inp-custom-song-lyrics').value = '';
      $('dlg-add-song').showModal();
    });
    $('inp-import-song-txt').addEventListener('change', async (e) => {
      const f = e.target.files?.[0];
      if (!f || f.size > 512 * 1024) { showToast('Файл слишком большой (до 512 КБ)'); return; }
      const txt = await f.text();
      $('inp-custom-song-title').value = f.name.replace(/\.txt$/i, '').slice(0, 140);
      $('inp-custom-song-lyrics').value = txt.slice(0, 16000);
      e.target.value = '';
    });
    $('btn-save-custom-song').addEventListener('click', () => {
      const title = $('inp-custom-song-title').value.trim();
      const lyrics = $('inp-custom-song-lyrics').value.trim();
      if (!title || !lyrics) { showToast('Введите название и текст'); return; }
      state.customSongs.unshift({ id: String(Date.now()), title: title.slice(0, 140), lyrics: lyrics.slice(0, 16000) });
      saveState();
      $('dlg-add-song').close();
      renderSongsList();
      showToast('Песня добавлена');
    });

    // Song modal controls
    $('btn-song-fav').addEventListener('click', () => { if (activeSong && !activeSong.isCustom) toggleFavSong(activeSong.number); });
    $('btn-song-chords').addEventListener('click', () => { state.showChords = !state.showChords; saveState(); updateChordButtons(); });
    $('btn-tr-minus').addEventListener('click', () => { activeSongTranspose = Math.max(-6, activeSongTranspose - 1); renderSongLyrics(); });
    $('btn-tr-plus').addEventListener('click', () => { activeSongTranspose = Math.min(6, activeSongTranspose + 1); renderSongLyrics(); });
    $('btn-song-autoscroll').addEventListener('click', toggleAutoScroll);
    $('btn-sfont-minus').addEventListener('click', () => { state.songFontSize = Math.max(13, state.songFontSize - 1); saveState(); applyAppearance(); });
    $('btn-sfont-plus').addEventListener('click', () => { state.songFontSize = Math.min(24, state.songFontSize + 1); saveState(); applyAppearance(); });

    // Menu sheet trigger & Calendar
    $('btn-open-menu-sheet').addEventListener('click', openMenuSheet);
    for (const btn of document.querySelectorAll('[data-search-scope]')) {
      btn.addEventListener('click', () => {
        searchScope = btn.dataset.searchScope;
        for (const b of document.querySelectorAll('[data-search-scope]')) b.classList.toggle('is-selected', b === btn);
        runBibleSearch();
      });
    }
    $('bible-search-input').addEventListener('input', () => { clearTimeout(searchTimer); searchTimer = setTimeout(runBibleSearch, 180); });
    $('btn-clear-bible-search').addEventListener('click', () => { $('bible-search-input').value = ''; runBibleSearch(); });

    $('btn-cal-prev').addEventListener('click', () => { calMonth--; if (calMonth < 0) { calMonth = 11; calYear--; } renderStreakCalendar(); });
    $('btn-cal-next').addEventListener('click', () => { calMonth++; if (calMonth > 11) { calMonth = 0; calYear++; } renderStreakCalendar(); });

    $('btn-daily-open').addEventListener('click', () => { if (dailyVerseCtx) openLocation(dailyVerseCtx.book.nr, dailyVerseCtx.cIdx, dailyVerseCtx.vIdx); });
    $('btn-daily-card').addEventListener('click', () => { if (dailyVerseCtx) shareQuoteCard(dailyVerseCtx.text, dailyVerseCtx.ref); });
    $('btn-daily-random').addEventListener('click', () => updateDailyVerse(Math.floor(Math.random() * 10000)));
    $('btn-daily-share').addEventListener('click', () => { if (dailyVerseCtx) shareText(`«${dailyVerseCtx.text}» — ${dailyVerseCtx.ref}`); });

    // Verse modal actions
    for (const dot of document.querySelectorAll('#dlg-hl-dots .hl-dot')) {
      dot.addEventListener('click', () => {
        if (!activeVerseCtx) return;
        const color = dot.dataset.hl;
        if (color) state.highlights[activeVerseCtx.key] = color;
        else delete state.highlights[activeVerseCtx.key];
        syncHighlightDots(color || '');
        saveState();
        renderChapter(null, getActiveChapterScrollOffset());
        showToast(color ? 'Стих выделен' : 'Выделение снято');
      });
    }
    $('btn-verse-bookmark').addEventListener('click', () => {
      if (!activeVerseCtx) return;
      if (state.bookmarks[activeVerseCtx.key]) { delete state.bookmarks[activeVerseCtx.key]; showToast('Закладка удалена'); }
      else {
        state.bookmarks[activeVerseCtx.key] = {
          bookNr: activeVerseCtx.book.nr, chIdx: activeVerseCtx.chIdx, vIdx: activeVerseCtx.vIdx,
          ref: activeVerseCtx.ref, text: activeVerseCtx.text
        };
        showToast('Добавлено в закладки');
      }
      saveState();
      renderChapter(null, getActiveChapterScrollOffset());
      $('dlg-verse').close();
    });
    $('btn-verse-card').addEventListener('click', () => { if (activeVerseCtx) shareQuoteCard(activeVerseCtx.text, activeVerseCtx.ref); });
    $('btn-verse-compare').addEventListener('click', showVerseComparison);
    $('btn-verse-xrefs').addEventListener('click', showVerseCrossRefs);
    $('btn-verse-copy').addEventListener('click', () => {
      if (!activeVerseCtx) return;
      navigator.clipboard?.writeText(`${activeVerseCtx.text} (${activeVerseCtx.ref})`);
      showToast('Стих скопирован');
    });
    $('btn-verse-share').addEventListener('click', () => { if (activeVerseCtx) shareText(`${activeVerseCtx.text} — ${activeVerseCtx.ref}`); });
    $('btn-verse-share-2').addEventListener('click', async () => {
      if (!activeVerseCtx) return;
      const m1 = TRANSLATIONS.find((t) => t.id === state.translationId);
      const m2 = TRANSLATIONS.find((t) => t.id === state.secondaryTranslationId) || TRANSLATIONS[1];
      try {
        const b2 = await loadBible(m2.id);
        const bk2 = getBook(activeVerseCtx.book.nr, b2);
        const t2 = bk2?.chapters?.[activeVerseCtx.chIdx]?.[activeVerseCtx.vIdx];
        const msg = `${activeVerseCtx.ref}\n\n${m1?.short || ''}: ${activeVerseCtx.text}\n\n${m2.short}: ${formatVerseText(t2 || '')}`;
        shareText(msg);
      } catch {
        showToast('Скачайте второй перевод в Настройках');
      }
    });
    $('btn-verse-save-note').addEventListener('click', () => {
      if (!activeVerseCtx) return;
      const val = $('dlg-verse-note').value.trim().slice(0, 4000);
      if (val) {
        state.notes[activeVerseCtx.key] = {
          bookNr: activeVerseCtx.book.nr, chIdx: activeVerseCtx.chIdx, vIdx: activeVerseCtx.vIdx,
          ref: activeVerseCtx.ref, text: activeVerseCtx.text, note: val
        };
      } else delete state.notes[activeVerseCtx.key];
      saveState();
      renderChapter(null, getActiveChapterScrollOffset());
      $('dlg-verse').close();
      showToast(val ? 'Заметка сохранена' : 'Заметка удалена');
    });

    // Settings Hub back button (preserves hub scroll position!)
    $('btn-settings-back').addEventListener('click', () => {
      activeSettingsPanel = null;
      renderSettingsHub();
      requestAnimationFrame(() => { $('menu-scroll').scrollTop = settingsHubScrollTop; });
    });

    $('chk-aurora').addEventListener('change', (e) => { state.aurora = e.target.checked; saveState(); applyAppearance(); });
    $('chk-custom-theme').addEventListener('change', (e) => { state.customThemeEnabled = e.target.checked; saveState(); applyAppearance(); });
    $('clr-custom-bg').addEventListener('input', (e) => { state.customBg = e.target.value; saveState(); applyAppearance(); });
    $('clr-custom-text').addEventListener('input', (e) => { state.customText = e.target.value; saveState(); applyAppearance(); });
    $('clr-custom-accent').addEventListener('input', (e) => { state.customAccent = e.target.value; saveState(); applyAppearance(); });
    $('rng-font-size').addEventListener('input', (e) => { state.fontSize = Number(e.target.value); saveState(); applyAppearance(); });
    $('rng-line-height').addEventListener('input', (e) => { state.lineHeight = Number(e.target.value); saveState(); applyAppearance(); });
    $('chk-first-indent').addEventListener('change', (e) => { state.firstLineIndent = e.target.checked; saveState(); applyAppearance(); });
    $('chk-brackets').addEventListener('change', (e) => { state.showBrackets = e.target.checked; saveState(); renderChapter(null, getActiveChapterScrollOffset()); });
    $('chk-immersive-tap').addEventListener('change', (e) => { state.immersiveDoubleTap = e.target.checked; saveState(); });
    $('chk-swipe-chapters').addEventListener('change', (e) => { state.swipeChapters = e.target.checked; saveState(); });
    $('chk-song-chords').addEventListener('change', (e) => { state.showChords = e.target.checked; saveState(); updateChordButtons(); });
    $('rng-tts-rate').addEventListener('input', (e) => { state.ttsRate = Number(e.target.value); saveState(); syncSettingsControls(); });
    $('rng-song-speed').addEventListener('input', (e) => { state.songScrollSpeed = Number(e.target.value); saveState(); syncSettingsControls(); });
    $('btn-undo-import').onclick = () => {
      try {
        const previous = localStorage.getItem(STORAGE_KEY+'.previous');
        if (!previous) return showToast('Нет копии до импорта');
        if (!confirm('Вернуться к данным до последнего импорта?')) return;
        localStorage.setItem(STORAGE_KEY,previous);
        location.reload();
      } catch { showToast('Не удалось восстановить данные'); }
    };
    $('btn-cache-all').addEventListener('click', cacheAllOffline);

    // Backup export / hardened import
    $('btn-export-backup').addEventListener('click', () => {
      const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
      const a = document.createElement('a');
      const blobUrl = URL.createObjectURL(blob);
      a.href = blobUrl;
      a.download = `synodal-bible-backup-${localIsoDate()}.json`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(blobUrl), 1000);
      showToast('Копия сохранена');
    });
    $('inp-import-backup').addEventListener('change', async (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      if (file.size > MAX_BACKUP_BYTES) { showToast('Файл больше 5 МБ отклонён'); e.target.value = ''; return; }
      try {
        const raw = JSON.parse(await file.text());
        if (!raw?.translationId || !['notes','bookmarks','highlights'].every(k =>
            raw[k] && typeof raw[k] === 'object' && !Array.isArray(raw[k]))) throw Error();
        if (!Object.values(raw.notes).every(n => n && typeof n.note === 'string' && typeof n.ref === 'string')) throw Error();
        const restored = sanitizeState(raw);
        if (!confirm('Заменить текущие данные? В копии заметок: '+Object.keys(restored.notes).length+
          ', закладок: '+Object.keys(restored.bookmarks).length)) return;
        try {
          localStorage.setItem(STORAGE_KEY+'.previous',JSON.stringify(state));
          localStorage.setItem(STORAGE_KEY,JSON.stringify(restored));
        } catch { showToast('Недостаточно места для восстановления'); return; }
        location.reload();
      } catch {
        showToast('Неверный формат файла');
      }
      e.target.value = '';
    });

    $('btn-ios-how').addEventListener('click', () => $('dlg-ios-help').showModal());
    $('btn-ios-dismiss').addEventListener('click', () => { state.iosBannerDismissed = true; saveState(); $('ios-banner').hidden = true; });
  }

  async function init() {
    initDialogFallbacks();
    bindEvents();
    applyAppearance();

    const isIos = /iPhone|iPad|iPod/i.test(navigator.userAgent);
    const isStandalone = window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;
    if (isIos && !isStandalone && !state.iosBannerDismissed) $('ios-banner').hidden = false;

    if ('serviceWorker' in navigator) {
      let swReloading = false;
      navigator.serviceWorker.addEventListener('controllerchange', () => {
        if (swReloading) return;
        swReloading = true;
        window.location.reload();
      });
      navigator.serviceWorker.register('./sw.js', { updateViaCache: 'none' }).catch(() => {});
    }

    try { currentBible = await loadBible(state.translationId); }
    catch { state.translationId = 'synodal'; currentBible = await loadBible('synodal'); }
    if (state.parallelMode) {
      try { secondaryBible = await loadBible(state.secondaryTranslationId); }
      catch { state.parallelMode = false; }
    }
    recordTodayStreak();
    renderChapter();
    renderBooksGrid();
    updateDailyVerse();
    renderPlans();

    try {
      const sResp = await fetch('data/songs.json');
      if (sResp.ok) { songs = await sResp.json(); renderSongsList(); }
    } catch { /* songs unavailable */ }
  }

  init();
})();
