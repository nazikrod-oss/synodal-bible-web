import './themes.js';
import {toPhone,fromPhone} from './modules/transfer.mjs';
import './study.js';
import { initEffects, updateLens } from './modules/effects.mjs';
import { initSnow } from './modules/snow.mjs';
import {
  EDITIONS, address, bookOf, chooseDailyVerse, createLatestTransaction, equivalentVerses, fromCrossReferenceKey,
  isEdition, legacyVerseId, localDaySeed, normalizeSearch, parseReference, readRoute, routeUrl,
  toCrossReferenceKeys, validLocation, verseId, verseParts,
} from './modules/corpus.mjs';
import { POSITION_RATIO, makeReaderPosition, checkedReaderPosition, sameReaderPosition, targetScrollTop } from './modules/reading-tools.mjs';
import { quoteTextAlternative } from './modules/quote-card.mjs';
import { createReadingActions } from './modules/reading-actions.mjs';
import { createSavedUI } from './modules/saved-ui.mjs';
import {SCHEMA_VERSION, MAX_BACKUP_BYTES, decodeBackup, diffState, applyStateOps} from './modules/state-model.mjs';
import {createStateStore} from './modules/state-store.mjs';
import { READING_PLANS, chapterKey, planProgress } from './modules/plans.mjs';
import { getSongByRef, moveSetEntry, nextSetEntry, parseSongFile, serializeChordPro, songRef, transposeChord } from './modules/songs.mjs';
import * as studyModel from './modules/study-model.mjs';

(() => {
  'use strict';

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
    { id: 'SHARP', title: 'Прямые' },
    { id: 'BALANCED', title: 'Слегка круглые' },
    { id: 'ROUNDED', title: 'Круглые' }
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
    { id: 'TYPOGRAPHY', title: 'Размер и вид текста', sub: 'Крупнее или мельче, другой шрифт, отступы' },
    { id: 'DESIGN', title: 'Тема и цвета', sub: 'Тёмные и светлые темы, свои цвета' },
    { id: 'EFFECTS', title: 'Снег и эффекты', sub: 'Снег, живой фон, пружинящие кнопки' },
    { id: 'READER_BEHAVIOR', title: 'Жесты при чтении', sub: 'Листать главы пальцем, читать на весь экран' },
    { id: 'AUDIO_AND_SONGS', title: 'Чтение вслух и песни', sub: 'Голос, скорость, аккорды' },
    { id: 'NAVIGATION', title: 'Нижняя панель', sub: 'Какие кнопки показывать и как она выглядит' },
    { id: 'DATA_AND_ABOUT', title: 'Без интернета и копия данных', sub: 'Скачать тексты, сохранить или перенести заметки' }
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
    settings: [
      { d: 'M12 8.8a3.2 3.2 0 1 0 0 6.4 3.2 3.2 0 0 0 0-6.4Z', sw: '1.75' },
      { d: 'M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9c.26.6.85 1 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1Z', sw: '1.65' }
    ]
  };
  Object.assign(TAB_ICONS_SVG, {
  "reader": [
    {
      "d": "M12 6 Q8 3 2 4.5 V18 Q7.5 16.5 12 20 Q16.5 16.5 22 18 V4.5 Q16 3 12 6 V20 M16 4.5 V11 L18 9.5 L20 11 V4.5",
      "sw": "1.75"
    }
  ],
  "books": [
    {
      "d": "M3 4 H8 V20 H3 Z M3 8 H8 M3 16 H8 M11 3 V20 M14 5 L18 4 L22 19 L18 20 Z M17 16 L21 15",
      "sw": "1.75"
    }
  ],
    local: [
      {d:'M10 3 Q10 11 2 12 Q10 13 10 21 Q11 13 19 12 Q11 11 10 3 Z M19 2 V8 M16 5 H22 M19 16 V21 M16.5 18.5 H21.5',sw:'1.65'}
    ],
    explorer: [
      { d: 'M10.4,4.5C10.4,2.85 11.1,2.0 12,2.0C12.9,2.0 13.6,2.85 13.6,4.5', sw: '1.8' },
      { d: 'M12,4.7A8.5,8.5 0 1,0 12,21.7A8.5,8.5 0 1,0 12,4.7Z', sw: '1.85' },
      { d: 'M12,11.0A2.2,2.2 0 1,0 12,15.4A2.2,2.2 0 1,0 12,11.0Z', sw: '1.75' },
      { d: 'M10.2,9.3L12,7.0L13.8,9.3M10.2,17.1L12,19.4L13.8,17.1', sw: '1.75' },
      { d: 'M3.9,13.2H5.4M18.6,13.2H20.1M6.3,7.5L7.4,8.6M17.7,7.5L16.6,8.6M6.3,18.9L7.4,17.8M17.7,18.9L16.6,17.8', sw: '1.7' }
    ],
  "menu": [
    {
      "d": "M3 6 H4 M8 6 H21 M3 12 H4 M8 12 H18 M3 18 H4 M8 18 H21",
      "sw": "1.75"
    }
  ],
  "saved": [
    {
      "d": "M5 5 Q5 3 7 3 H17 Q19 3 19 5 V21 L12 16 L5 21 Z M9 8 H15",
      "sw": "1.75"
    }
  ],
  "search": [
    {
      "d": "M17.5 10.5 A7 7 0 1 1 3.5 10.5 A7 7 0 1 1 17.5 10.5 M15.5 15.5 L21 21 M7 10 Q7.5 7.5 10 7",
      "sw": "1.75"
    }
  ],
  "plans": [
    {
      "d": "M3 7 Q3 5 5 5 H19 Q21 5 21 7 V18 Q21 21 18 21 H6 Q3 21 3 18 Z M7.5 3 V7 M16.5 3 V7 M3 10 H21 M8.5 15 L11 17.5 L15.5 13",
      "sw": "1.75"
    }
  ],
  "daily": [
    {
      "d": "M2 16 H22 M5 20 H19 M6 16 A6 6 0 0 1 18 16 M12 3 V6 M3.5 7 L5.5 9 M20.5 7 L18.5 9",
      "sw": "1.75"
    }
  ],
  "notes": [
    {
      "d": "M9 5 Q9 2 12 2 Q15 2 15 5 V11 Q15 14 12 14 Q9 14 9 11 Z M5 10 A7 7 0 0 0 19 10 M12 17 V21 M9 21 H15",
      "sw": "1.75"
    }
  ],
  "history": [
    {
      "d": "M3 10 A9 9 0 1 1 5 18 M3 5 V10 H8 M12 7 V12 L16 14",
      "sw": "1.75"
    }
  ],
  "dictionary": [
    {
      "d": "M6 3 H20 V21 H6 Q3 21 3 18 V6 Q3 3 6 3 Z M3 18 Q3 15 6 15 H20 M8 12 L11 6 L14 12 M9 10 H13 M17 6 V12",
      "sw": "1.75"
    }
  ],
  "outline": [
    {
      "d": "M12 4 H5 Q3 4 3 6 V19 Q3 21 5 21 H18 Q20 21 20 19 V13 M8 13 L18 3 Q19 2 20 3 L21 4 Q22 5 21 6 L11 16 L7 17 Z M16 5 L19 8",
      "sw": "1.75"
    }
  ]
});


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

  const narrowScreen = matchMedia('(max-width: 600px)');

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
    springButtons:false, glassNavigation:false,
    aurora: false,
    snowfall: false,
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
    ttsVoiceURI: '',
    ttsAutoNext: false,
    readerPosition: null,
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
    history: [],
    savedTags: {},
    planProgress: {},
    worshipSetlists: [],
    activeWorshipSetlistId: null,
    sermonNotes: [],
    sermonDrafts: [],
    activeSermonDraftId: null,
    draftTitle: '',
    draftBody: '',
    iosBannerDismissed: false
  };

  const state = structuredClone(DEFAULT_STATE);
  const stateEnums = {
    themeMode:THEMES.map(x=>x.id), accentId:ACCENTS.map(x=>x.id), visualStyle:VISUAL_STYLES.map(x=>x.id),
    cornerStyle:CORNER_STYLES.map(x=>x.id), bottomBarStyle:BOTTOM_BAR_STYLES.map(x=>x.id),
    fontFamily:FONTS.map(x=>x.id), pinnedTabs:PINNABLE_TABS.map(x=>x.id)
  };
  function browserStorage(name) { try { return window[name]; } catch { return undefined; } }
  const stateStore = createStateStore({indexedDB:browserStorage('indexedDB'),localStorage:browserStorage('localStorage'),defaults:DEFAULT_STATE,enums:stateEnums});
  const pendingWrites = [];
  let persisted, observedState=structuredClone(state), writeQueue=Promise.resolve(), rollbackTimer;
  let stateChannel;
  const VIEW_FIELDS = ['translationId','secondaryTranslationId','parallelMode','bookNr','chapterIdx','readerPosition'];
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
  let readerRange = null;
  let extraRequest = 0;
  let dailyUpdate = 0;
  let booksStep = 'books';
  let pickedBookNr = state.bookNr;
  let pickedChapterIdx = state.chapterIdx;
  let dailyVerseCtx = null;
  let searchScope = 'all';
  let activeSettingsPanel = null;
  let settingsHubScrollTop = 0;
  let expandedPlanId = null;
  let calYear = new Date().getFullYear();
  let calMonth = new Date().getMonth();
  let toastTimer = 0;

  const $ = (id) => document.getElementById(id);

  function replaceState(next) {
    for (const key of Object.keys(state)) if (!Object.hasOwn(next,key)) delete state[key];
    Object.assign(state,next);
    observedState=structuredClone(state);
  }

  function updateBackupControls() {
    const rollback = persisted?.rollback?.expiresAt > Date.now();
    const recovery = Boolean(persisted?.recovery);
    $('btn-undo-import').disabled = !rollback;
    $('btn-forget-import').disabled = !rollback;
    $('backup-recovery-row').hidden = !recovery;
    clearTimeout(rollbackTimer);
    if (rollback) rollbackTimer=setTimeout(refreshState, Math.max(50,persisted.rollback.expiresAt-Date.now()+30));
  }

  function integrateState(record,{preserveView=true}={}) {
    if (!record || persisted && record.rev < persisted.rev) return;
    const sameEpoch = !persisted || persisted.epoch===record.epoch;
    const loose = sameEpoch ? diffState(observedState,state) : [];
    persisted=record;
    const patches=pendingWrites.filter(job=>job.epoch===record.epoch).flatMap(job=>job.ops);
    const next=applyStateOps(record.state,[...patches,...loose]);
    if (preserveView) for (const key of VIEW_FIELDS) if (Object.hasOwn(state,key)) next[key]=state[key];
    replaceState(next);
    updateBackupControls();
  }

  async function refreshState() {
    try { integrateState(await stateStore.read()); } catch { /* Retry on focus or next explicit action. */ }
  }

  function notifyStateChange() {
    try { stateChannel?.postMessage({changed:true}); } catch { /* Focus refresh remains available. */ }
  }

  async function loadState() {
    try {
      integrateState(await stateStore.load(), {preserveView:false});
      if (persisted.recoveredFields?.length) showToast('Часть старых данных повреждена. Исходная копия доступна в настройках.');
      if (typeof BroadcastChannel === 'function') {
        try {
          stateChannel=new BroadcastChannel('synodal-bible-state-v4');
          stateChannel.onmessage=refreshState;
        } catch { /* Focus refresh remains available. */ }
      }
    } catch {
      replaceState(stateStore.fallback().state);
      updateBackupControls();
      showToast('Хранилище браузера недоступно. Изменения не будут сохранены.');
    }
    window.addEventListener('focus',refreshState);
    document.addEventListener('visibilitychange',()=>{if (!document.hidden) refreshState();});
  }

  function saveState(options={}) {
    if (!persisted) {
      // Keep transient reading position but restore edited records if they cannot be committed.
      const restored=structuredClone(observedState);
      for (const key of VIEW_FIELDS) if (Object.hasOwn(state,key)) restored[key]=state[key];
      replaceState(restored);
      showToast('Сохранить не удалось: хранилище браузера недоступно.');
      return Promise.resolve(false);
    }
    const ops=diffState(observedState,state,options);
    if (!ops.length && !options.clearHistory) return Promise.resolve(true);
    observedState=structuredClone(state);
    const job={ops,epoch:persisted.epoch};
    pendingWrites.push(job);
    const task=writeQueue.then(async ()=>{
      try {
        const record=await stateStore.commit(ops,job.epoch,options);
        pendingWrites.splice(pendingWrites.indexOf(job),1);
        integrateState(record);
        notifyStateChange();
        return true;
      } catch {
        pendingWrites.splice(pendingWrites.indexOf(job),1);
        integrateState(persisted);
        await refreshState();
        showToast('Сохранить не удалось. Проверьте свободное место или повторите действие.');
        return false;
      }
    });
    writeQueue=task;
    return task;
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

  let showSnow = null;
  function applySnow() {
    showSnow ||= initSnow($('app-shell'), $('bottom-nav'));
    const on = state.snowfall === true;
    showSnow(on, document.documentElement.style.colorScheme !== 'light');
    $('btn-snow').setAttribute('aria-pressed', String(on));
    $('btn-snow').classList.toggle('is-active', on);
    $('chk-snow').checked = on;
  }

  function setSnow(on) {
    state.snowfall = on;
    saveState();
    applySnow();
  }

  // Without word breaks a narrow justified column has wide gaps between the words.
  let breaksWords = null;
  function canBreakWords() {
    if (breaksWords !== null) return breaksWords;
    const probe = document.createElement('div');
    probe.lang = 'ru';
    probe.textContent = 'достопримечательность';
    probe.style.cssText = 'position:absolute;visibility:hidden;width:90px;font:16px/20px serif;hyphens:auto;-webkit-hyphens:auto;overflow-wrap:normal';
    document.body.append(probe);
    breaksWords = probe.offsetHeight > 30;
    probe.remove();
    return breaksWords;
  }

  // Apply all 23 Android themes + 14 accents + 5 visual styles + typography
  function applyAppearance() {
    const layoutAnchor = captureReaderAnchor() || recentReaderAnchor;
    const root = document.documentElement;
    root.dataset.visual = state.visualStyle;
    root.dataset.corners = state.cornerStyle;
    root.dataset.bar = state.bottomBarStyle;
    root.dataset.spring = String(state.springButtons);
    root.dataset.lens = String(state.glassNavigation);
    $('chk-spring').checked = state.springButtons;
    $('chk-lens').checked = state.glassNavigation;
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
    const iconSuffix = isDark ? '-dark' : '';
    $('icon-sample').src = 'icons/icon-192'+iconSuffix+'.png';
    document.querySelector('link[rel="apple-touch-icon"]').href = 'icons/apple-touch-icon'+iconSuffix+'.png';
    document.querySelector('link[rel="icon"]').href = 'icons/icon-192'+iconSuffix+'.png';
    document.querySelector('link[rel="manifest"]').href = 'manifest'+iconSuffix+'.webmanifest';
    root.style.setProperty('--bg-top', bgTop);
    root.style.setProperty('--bg-mid', bgMid);
    root.style.setProperty('--chrome-base', bgMid);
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
    root.style.setProperty('--reader-align', state.textAlign === 'START' || (narrowScreen.matches && !canBreakWords()) ? 'left' : 'justify');
    root.style.setProperty('--reader-pad-x', padMap[state.marginSize] || '16px');
    root.style.setProperty('--verse-gap', gapMap[state.verseSpacing] || '6px');
    root.style.setProperty('--reader-ls', lsMap[state.letterSpacing] || '0em');
    root.style.setProperty('--song-size', `${state.songFontSize}px`);

    const vList = $('verses-list');
    vList.className = `verses-list vnum-${state.verseNumStyle}${state.firstLineIndent ? ' first-indent' : ''}`;
    $('song-lyrics').classList.toggle('hide-song-chords', !state.showChords);

    syncSettingsControls();
    renderBottomNav();
    applySnow();
    if (currentBible) {
      renderBooksGrid();
      renderIpadSidebar();
    }
    queueReaderRelayout(layoutAnchor);
  }

  function syncSettingsControls() {
    $('chk-aurora').checked = state.aurora;
    $('chk-custom-theme').checked = state.customThemeEnabled;
    $('custom-theme-box').hidden = !state.customThemeEnabled;
    $('clr-custom-bg').value = state.customBg;
    $('clr-custom-text').value = state.customText;
    $('clr-custom-accent').value = state.customAccent;
    $('rng-font-size').value = state.fontSize;
    $('lbl-font-size').textContent = state.fontSize;
    $('rng-font-size').setAttribute('aria-valuetext', state.fontSize + " пикселей");
    $('rng-line-height').value = state.lineHeight;
    const gap = state.lineHeight < 1.45 ? 'маленькое' : state.lineHeight < 1.7 ? 'обычное' : 'большое';
    $('lbl-line-height').textContent = gap;
    $('rng-line-height').setAttribute('aria-valuetext', gap);
    $('text-sample').className = `verses-list vnum-${state.verseNumStyle}${state.firstLineIndent ? ' first-indent' : ''}`;
    $('text-align-note').hidden = !(state.textAlign !== 'START' && narrowScreen.matches && !canBreakWords());
    $('chk-first-indent').checked = state.firstLineIndent;
    $('chk-brackets').checked = state.showBrackets;
    $('chk-immersive-tap').checked = state.immersiveDoubleTap;
    $('chk-swipe-chapters').checked = state.swipeChapters;
    $('chk-song-chords').checked = state.showChords;
    $('chk-tts-auto-next').checked = state.ttsAutoNext;
    $('rng-tts-rate').value = state.ttsRate;
    $('lbl-tts-rate').textContent = `${state.ttsRate.toFixed(2)}×`;
    $('rng-tts-rate').setAttribute('aria-valuetext', state.ttsRate.toLocaleString("ru-RU") + " от обычной скорости");
    $('rng-song-speed').value = state.songScrollSpeed;
    $('lbl-song-speed').textContent = `${state.songScrollSpeed.toFixed(1)}×`;
    $('rng-song-speed').setAttribute('aria-valuetext', state.songScrollSpeed.toLocaleString("ru-RU") + " от обычной скорости");

    updateChordButtons();
    renderChipRow('chord-color-row', [
      { id: 'BLUE', title: 'Синий' },
      { id: 'GOLD', title: 'Золотой' },
      { id: 'EMERALD', title: 'Изумруд' },
      { id: 'CORAL', title: 'Коралл' },
      { id: 'ACCENT', title: 'Как кнопки' }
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
    const activeSub = document.querySelector('.menu-subview.is-active')?.id?.replace('menu-view-', '') || '';
    const items = [
      { id: 'reader', label: 'Чтение' },
      ...(prefs.child?['books']:state.pinnedTabs).map((id) => PINNABLE_TABS.find((p) => p.id === id)).filter(Boolean),
      { id: 'menu', label: 'Меню' }
    ];
    const existing = new Map(Array.from(nav.children, (button) => [button.dataset.navId, button]));
    const focusedId = nav.contains(document.activeElement) ? document.activeElement.dataset.navId : null;
    items.forEach((item, index) => {
      const isMenuSub = ['plans', 'search', 'saved', 'settings'].includes(item.id);
      const isSelected = isMenuSub
        ? activeTab === 'menu' && activeSub === item.id
        : activeTab === item.id && (item.id !== 'menu' || !state.pinnedTabs.includes(activeSub));
      let button = existing.get(item.id);
      if (!button) {
        button = document.createElement('button');
        button.type = 'button';
        button.dataset.navId = item.id;
        button.setAttribute('aria-label', item.label);
        const control = item.id === 'menu' ? 'dlg-menu' : isMenuSub ? 'menu-view-' + item.id : 'tab-' + item.id;
        button.setAttribute('aria-controls', control);
        if (item.id === 'menu') button.setAttribute('aria-haspopup', 'dialog');
        const label = document.createElement('span');
        label.textContent = item.label;
        button.append(makeSvgIcon(item.id), label);
        button.addEventListener('click', () => {
          if (item.id === 'menu') openMenuSheet();
          else if (isMenuSub) {
            switchTab('menu');
            openMenuSubview(item.id);
          } else {
            switchTab(item.id);
            if (item.id === 'reader') focusReadingTarget(state.bookNr, state.chapterIdx);
          }
        });
      }
      existing.delete(item.id);
      button.className = 'nav-item' + (isSelected ? ' is-active' : '');
      if (isSelected) button.setAttribute('aria-current', 'page');
      else button.removeAttribute('aria-current');
      if (nav.children[index] !== button) nav.insertBefore(button, nav.children[index] || null);
    });
    for (const button of existing.values()) button.remove();
    updateLens(nav);
    if (focusedId && document.activeElement === document.body) {
      Array.from(nav.children).find((button) => button.dataset.navId === focusedId)?.focus({ preventScroll: true });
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
    EFFECTS: [
      { d: 'M12 2.5v19M3.8 7.25l16.4 9.5M3.8 16.75l16.4-9.5M9.3 4.4 12 7l2.7-2.6M9.3 19.6 12 17l2.7 2.6', sw: '1.6' }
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
    const curFont = FONTS.find((f) => f.id === state.fontFamily)?.title || '';
    const effects = [[state.snowfall, 'снег'], [state.aurora, 'живой фон'], [state.springButtons, 'пружинящие кнопки'], [state.glassNavigation, 'стеклянное выделение']].filter(x => x[0]).map(x => x[1]);
    const gestures = [[state.swipeChapters, 'листание пальцем'], [state.immersiveDoubleTap, 'на весь экран']].filter(x => x[0]).map(x => x[1]);
    const listed = (names) => names.length ? 'Включено: ' + names.join(', ') : 'Всё выключено';
    const badges = {
      TYPOGRAPHY: `Сейчас: размер ${state.fontSize}, шрифт «${curFont}»`,
      DESIGN: 'Сейчас: ' + (state.customThemeEnabled ? 'свои цвета' : `«${curTheme}»`),
      EFFECTS: listed(effects),
      READER_BEHAVIOR: listed(gestures),
      AUDIO_AND_SONGS: state.showChords ? 'Аккорды показаны' : 'Аккорды скрыты',
      NAVIGATION: 'Сейчас: ' + state.pinnedTabs.map((id) => PINNABLE_TABS.find((t) => t.id === id)?.label).filter(Boolean).join(', ')
    };
    for (const cat of SETTINGS_CATEGORIES) {
      const row = document.createElement('button');
      row.type = 'button';
      row.className = 'hub-row';
      row.dataset.settingsPanel = cat.id;
      row.setAttribute('aria-controls', 'spanel-' + cat.id);
      const iconWrap = document.createElement('span');
      iconWrap.className = 'hub-icon';
      iconWrap.setAttribute('aria-hidden', 'true');
      iconWrap.appendChild(makeSettingsHubIcon(cat.id));
      const left = document.createElement('span');
      left.className = 'hub-row-left';
      const t = document.createElement('span');
      t.className = 'hub-row-title';
      t.textContent = cat.title;
      const s = document.createElement('span');
      s.className = 'hub-row-sub';
      s.textContent = cat.sub;
      left.append(t, s);
      if (badges[cat.id]) {
        const now = document.createElement('span');
        now.className = 'hub-row-now';
        now.textContent = badges[cat.id];
        left.append(now);
      }
      const chev = document.createElement('span');
      chev.className = 'hub-chev';
      chev.setAttribute('aria-hidden', 'true');
      chev.textContent = '›';
      row.append(iconWrap, left, chev);
      row.addEventListener('click', () => {
        settingsHubScrollTop = $('menu-scroll').scrollTop;
        activeSettingsPanel = cat.id;
        renderSettingsHub();
        $('menu-scroll').scrollTop = 0;
        $('settings-sub-title').focus({ preventScroll: true });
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
      if (opt.css) btn.style.fontFamily = opt.css;
      btn.dataset.chipId = opt.id;
      btn.setAttribute('aria-pressed', String(opt.id === currentId));
      btn.addEventListener('click', () => {
        const restore = document.activeElement === btn;
        onPick(opt.id);
        if (restore && !btn.isConnected) Array.from(el.children).find((c) => c.dataset.chipId === opt.id)?.focus({ preventScroll: true });
      });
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
    const tLight = $('theme-grid-light');
    tGrid.replaceChildren();
    tLight.replaceChildren();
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
      btn.setAttribute('aria-pressed', String(!state.customThemeEnabled && state.themeMode === t.id));
      (t.isDark ? tGrid : tLight).appendChild(btn);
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
    renderChipRow('font-weight-row', [{ id: 'REGULAR', title: 'Обычное' }, { id: 'MEDIUM', title: 'Толще' }], state.fontWeight, (id) => { state.fontWeight = id; saveState(); applyAppearance(); });
    renderChipRow('text-align-row', [{ id: 'START', title: 'Ровно слева' }, { id: 'JUSTIFY', title: 'Ровно с двух сторон' }], state.textAlign, (id) => { state.textAlign = id; saveState(); applyAppearance(); });
    renderChipRow('margins-row', [{ id: 'NARROW', title: 'Узкие' }, { id: 'NORMAL', title: 'Обычные' }, { id: 'WIDE', title: 'Широкие' }], state.marginSize, (id) => { state.marginSize = id; saveState(); applyAppearance(); });
    renderChipRow('verse-spacing-row', [{ id: 'COMPACT', title: 'Маленькое' }, { id: 'NORMAL', title: 'Обычное' }, { id: 'SPACIOUS', title: 'Большое' }], state.verseSpacing, (id) => { state.verseSpacing = id; saveState(); applyAppearance(); });
    renderChipRow('letter-spacing-row', [{ id: 'TIGHT', title: 'Маленькое' }, { id: 'NORMAL', title: 'Обычное' }, { id: 'RELAXED', title: 'Большое' }], state.letterSpacing, (id) => { state.letterSpacing = id; saveState(); applyAppearance(); });
    renderChipRow('verse-num-style-row', [{ id: 'CLASSIC', title: 'Яркие' }, { id: 'SUPERSCRIPT', title: 'Маленькие сверху' }, { id: 'SUBTLE', title: 'Бледные' }, { id: 'HIDDEN', title: 'Без номеров' }], state.verseNumStyle, (id) => { state.verseNumStyle = id; saveState(); applyAppearance(); });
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
      btn.setAttribute('aria-pressed', String(state.bottomBarStyle === st.id));
      if (state.bottomBarStyle === st.id) {
        const chk = document.createElement('strong');
        chk.textContent = '✓';
        btn.appendChild(chk);
      }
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
  const bibleRequests = new Map();
  async function loadBible(id) {
    if (bibleCache.has(id)) return bibleCache.get(id);
    const meta = TRANSLATIONS.find((t) => t.id === id);
    if (!meta) throw new Error('Unknown Bible edition');
    if (!bibleRequests.has(id)) {
      const request = (async () => {
        const resp = await fetch(meta.file);
        if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
        const bible = await resp.json();
        if (!Array.isArray(bible?.books) || !bible.books.length) throw new Error('Invalid Bible data');
        bibleCache.set(id, bible);
        return bible;
      })().finally(() => bibleRequests.delete(id));
      bibleRequests.set(id, request);
    }
    return bibleRequests.get(id);
  }

  const editionsTransaction = createLatestTransaction(loadBible, (config, primary, secondary) => {
    if (currentBible && config.primaryId !== state.translationId) stopTts();
    state.translationId = config.primaryId;
    state.secondaryTranslationId = config.secondaryId;
    state.parallelMode = config.parallel;
    currentBible = primary;
    secondaryBible = secondary;
  });

  function editionConfig(primaryId = state.translationId,
      secondaryId = state.secondaryTranslationId, parallel = state.parallelMode) {
    if (!isEdition(secondaryId) || secondaryId === primaryId) {
      secondaryId = isEdition(state.translationId) && state.translationId !== primaryId
        ? state.translationId : EDITIONS.find(id => id !== primaryId);
    }
    return { primaryId, secondaryId, parallel };
  }

  function readerSemanticAnchor() {
    if (readerRange && readerRange.bookNr === state.bookNr && readerRange.chIdx === state.chapterIdx) {
      return { bookNr: readerRange.bookNr, chIdx: readerRange.chIdx, vIdx: readerRange.vIdx };
    }
    const saved = typeof captureReaderAnchor === 'function' ? captureReaderAnchor() : null;
    if (saved) return saved;
    const active = getActiveChapterBlock();
    const scroller = $('reader-scroll');
    if (!active || !scroller) return { bookNr: state.bookNr, chIdx: state.chapterIdx, vIdx: null };
    const rect = scroller.getBoundingClientRect();
    const center = rect.top + rect.height * 0.36;
    const row = Array.from(active.querySelectorAll('.verse-item')).find(verse => verse.getBoundingClientRect().bottom >= center);
    return { bookNr: Number(active.dataset.bookNr), chIdx: Number(active.dataset.chIdx),
      vIdx: row ? Number(row.dataset.vidx) : null };
  }

  async function changeParallel(secondaryId, parallel) {
    const anchor = readerSemanticAnchor();
    try {
      const result = await editionsTransaction.run(editionConfig(state.translationId, secondaryId, parallel));
      if (result !== 'committed') return;
      if (validLocation(currentBible, anchor.bookNr, anchor.chIdx, anchor.vIdx)) {
        state.bookNr = anchor.bookNr;
        state.chapterIdx = anchor.chIdx;
      }
      saveState();
      renderChapter(anchor.vIdx, null, Number.isFinite(anchor.viewportRatio)
        ? { resume: true, viewportRatio: anchor.viewportRatio } : {});
    } catch { showToast('Не удалось загрузить второй перевод. Выбранный перевод не изменён.'); }
  }

  async function loadCrossRefs() {
    if (crossRefsMap) return crossRefsMap;
    const resp = await fetch('data/cross_references.json');
    if (!resp.ok) throw new Error('xrefs unavailable');
    crossRefsMap = await resp.json();
    return crossRefsMap;
  }

  function getBook(nr, bible = currentBible) {
    return bookOf(bible, nr);
  }

  function formatVerseText(raw, book, chIdx, vIdx) {
    if (book) return verseParts(book, chIdx, vIdx, state.showBrackets).text;
    if (state.showBrackets) return raw;
    return raw.replace(/\s*\[[^\]]*\]/g, '').replace(/\s{2,}/g, ' ').trim();
  }

  function verseKey(bNr, cIdx, vIdx, edition = state.translationId) {
    return verseId(edition, bNr, cIdx, vIdx);
  }

  function verseReference(book, chIdx, vIdx = null, endIdx = null) {
    return `${book.name} ${chIdx + 1}${vIdx === null ? '' : `:${vIdx + 1}${endIdx !== null && endIdx !== vIdx ? `–${endIdx + 1}` : ''}`}`;
  }

  function displayVerses(book, chIdx, vIdx = null, endIdx = null) {
    const first = vIdx ?? 0;
    const last = endIdx ?? first;
    const out = [];
    for (let v = first; v <= last; v++) {
      const verse = verseParts(book, chIdx, v, state.showBrackets);
      if (verse.status === 'text') out.push(verse.text);
    }
    return out.join('\n');
  }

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
    $('btn-parallel-toggle').setAttribute('aria-pressed', String(state.parallelMode));
    if (!state.parallelMode) return;
    const chips = $('parallel-chips');
    chips.replaceChildren();
    for (const t of TRANSLATIONS) {
      if (t.id === state.translationId) continue;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'chip-btn' + (t.id === state.secondaryTranslationId ? ' is-selected' : '');
      btn.textContent = t.short;
      btn.setAttribute('aria-label', t.short + ' — ' + t.title);
      btn.setAttribute('aria-pressed', String(t.id === state.secondaryTranslationId));
      btn.addEventListener('click', () => changeParallel(t.id, true));
      chips.appendChild(btn);
    }
  }

  function appendFormattedVerse(targetEl, book, chIdx, vIdx) {
    const verse = verseParts(book, chIdx, vIdx, state.showBrackets);
    if (verse.status === 'omitted') {
      targetEl.classList.add('verse-unavailable');
      targetEl.textContent = 'Стих объединён или опущен в этом переводе';
      return;
    }
    if (verse.status === 'hidden') {
      targetEl.classList.add('verse-unavailable');
      targetEl.textContent = 'Вставка скрыта';
      return;
    }
    for (const { text, insertion } of verse.parts) {
      if (!insertion) targetEl.appendChild(document.createTextNode(text));
      else {
        const span = document.createElement('span');
        span.className = 'verse-bracket';
        span.textContent = text;
        targetEl.appendChild(span);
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
      if (isCur) btn.setAttribute('aria-current', 'location');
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
  let recentReaderAnchor = null;
  let deferredReaderLayout = null;
  let readerLayoutRaf = 0;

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
    h1.tabIndex = -1;
    h1.textContent = book.name;
    h1.setAttribute('aria-label', book.name + ', глава ' + (chIdx + 1));
    const metaSpan = document.createElement('span');
    metaSpan.className = 'chapter-meta';
    metaSpan.textContent = isParallelReady ? `${meta.title} ⇄ ${secMeta.title}` : meta.title;
    const orn = document.createElement('div');
    orn.className = 'chapter-ornament';
    orn.setAttribute('aria-hidden', 'true');
    head.append(kicker, h1, metaSpan, orn);
    section.appendChild(head);

    const verses = book.chapters[chIdx] || [];

    verses.forEach((rawText, vIdx) => {
      const key = verseKey(book.nr, chIdx, vIdx);
      const hl = state.highlights[key];
      const isBm = Boolean(state.bookmarks[key]);
      const noteObj = state.notes[key];

      const row = document.createElement('div');
      row.className = 'verse-item' + (isParallelReady ? ' is-parallel' : '') + (hl ? ` hl-${hl}` : '');
      row.dataset.vidx = String(vIdx);
      if (readerRange && readerRange.bookNr === book.nr && readerRange.chIdx === chIdx &&
          vIdx >= readerRange.vIdx && vIdx <= readerRange.endIdx) row.classList.add('is-link-range');

      const leftCol = isParallelReady ? document.createElement('div') : row;
      if (isParallelReady) labelParallelColumn(leftCol, meta);

      const num = document.createElement('span');
      num.className = 'verse-num';
      num.textContent = String(vIdx + 1);

      const txt = document.createElement('span');
      appendFormattedVerse(txt, book, chIdx, vIdx);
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
        labelParallelColumn(rightCol, secMeta);
        const matches = equivalentVerses(state.translationId, address(book.nr, chIdx, vIdx),
          state.secondaryTranslationId, secondaryBible);
        if (!matches.length) {
          const unavailable = document.createElement('span');
          unavailable.className = 'verse-unavailable';
          unavailable.textContent = 'Нет точного соответствия';
          rightCol.append(unavailable);
        }
        for (const match of matches) {
          const line = document.createElement('div');
          const rNum = document.createElement('span');
          rNum.className = 'verse-num';
          rNum.textContent = match.chIdx === chIdx ? String(match.vIdx + 1) : `${match.chIdx + 1}:${match.vIdx + 1}`;
          const rTxt = document.createElement('span');
          appendFormattedVerse(rTxt, match.book, match.chIdx, match.vIdx);
          line.append(rNum, rTxt);
          rightCol.append(line);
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

      const action = document.createElement('button');
      action.type = 'button';
      action.className = 'verse-action-btn';
      action.textContent = '⋯';
      action.setAttribute('aria-label', 'Действия для стиха ' + book.name + ' ' + (chIdx + 1) + ':' + (vIdx + 1));
      action.setAttribute('aria-haspopup', 'dialog');
      action.setAttribute('aria-controls', 'dlg-verse');
      action.addEventListener('click', (event) => {
        event.stopPropagation();
        openVerseDialog(book, chIdx, vIdx, rawText);
      });
      row.appendChild(action);
      let firstTap;
      row.addEventListener('click', async () => {
        if(prefs.tap!=='default' && !prefs.child) {
          if(!firstTap){
            firstTap=setTimeout(()=>{
              firstTap=null;
              if(row.isConnected && !document.querySelector('dialog[open]') && window.getSelection()?.isCollapsed)
                openVerseDialog(book,chIdx,vIdx,rawText);
            },300);
            return;
          }
          clearTimeout(firstTap);firstTap=null;
          const ref=verseReference(book,chIdx,vIdx), text=formatVerseText(rawText,book,chIdx,vIdx);
          if(prefs.tap==='copy'){
            try { await navigator.clipboard.writeText(text+' — '+ref);showToast('Стих скопирован'); }
            catch { showToast('Не удалось скопировать стих'); }
            return;
          }
          const bookmark=prefs.tap==='bookmark',items=bookmark?state.bookmarks:state.highlights;
          const remove=Boolean(items[key]);
          if(remove) delete items[key];
          else items[key]=bookmark?{bookNr:book.nr,chIdx,vIdx,translationId:state.translationId,ref,text}:'gold';
          if(await saveState()){
            renderChapter(null,getActiveChapterScrollOffset());
            showToast(bookmark?(remove?'Закладка удалена':'Стих в закладках'):(remove?'Выделение снято':'Стих выделен'));
          }
          return;
        }
        const selection = window.getSelection?.();
        if (selection && !selection.isCollapsed && row.contains(selection.anchorNode)) return;
        openVerseDialog(book, chIdx, vIdx, rawText);
      });
      section.appendChild(row);
    });

    return section;
  }

  function labelParallelColumn(column, translation) {
    column.setAttribute('role', 'group');
    column.setAttribute('aria-label', translation.title);
    const label = document.createElement('span');
    label.className = 'parallel-mobile-label';
    label.setAttribute('aria-hidden', 'true');
    label.textContent = translation.short;
    column.appendChild(label);
  }

  function focusReadingTarget(bookNr, chIdx, vIdx = null) {
    if (!$('tab-reader').classList.contains('is-active')) return;
    if (!Number.isInteger(bookNr) || !Number.isInteger(chIdx)) return;
    const block = $('verses-list').querySelector('.chapter-block[data-book-nr="' + bookNr + '"][data-ch-idx="' + chIdx + '"]');
    if (!block) return;
    const verse = Number.isInteger(vIdx)
      ? block.querySelector('.verse-item[data-vidx="' + vIdx + '"] .verse-action-btn') : null;
    const heading = block.querySelector('h1');
    const reader = $('reader-scroll');
    const readerTop = reader.getBoundingClientRect().top + $('top-bar').getBoundingClientRect().height;
    const visibleHeading = heading && heading.getBoundingClientRect().bottom >= readerTop;
    (verse || (visibleHeading ? heading : reader)).focus({ preventScroll: true });
    const text = block.dataset.bookName + ' ' + (chIdx + 1) + (verse ? ':' + (vIdx + 1) : '');
    if ($('reader-location-status').textContent !== text) $('reader-location-status').textContent = text;
  }

  function updateHeaderForCurrentLocation() {
    const book = getBook(state.bookNr);
    if (!book) return;
    const meta = TRANSLATIONS.find((t) => t.id === state.translationId) || TRANSLATIONS[0];
    // A long name would push the chapter number out of a phone's bar.
    const place = narrowScreen.matches ? BOOK_ABBREVS[book.nr] || book.name : book.name;
    $('top-bar-title').textContent = `${place} ${state.chapterIdx + 1}`;
    $('btn-translation-label').textContent = meta.short;
    $('btn-open-books').setAttribute('aria-label', `${book.name} ${state.chapterIdx + 1}. Выбрать книгу и главу`);
    $('btn-translation').setAttribute('aria-label', meta.short + ' — ' + meta.title + '. Выбрать перевод');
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

  function anchorRowFor(block, scroller, probeRatio = POSITION_RATIO) {
    if (!block || !scroller) return null;
    const rect = scroller.getBoundingClientRect();
    const rows = block.querySelectorAll('.verse-item[data-vidx]');
    if (!rows.length || !rect.height) return null;
    const probe = rect.top + rect.height * probeRatio;
    let lo = 0, hi = rows.length - 1;
    while (lo < hi) {
      const mid = Math.floor((lo + hi) / 2);
      if (rows[mid].getBoundingClientRect().bottom >= probe) hi = mid;
      else lo = mid + 1;
    }
    const row = rows[lo];
    return { row, vIdx: Number(row.dataset.vidx), viewportRatio: (row.getBoundingClientRect().top - rect.top) / rect.height };
  }

  function captureReaderAnchor() {
    if (!currentBible || !$('tab-reader')?.classList.contains('is-active')) return null;
    const scroller = $('reader-scroll');
    const active = getActiveChapterBlock();
    const visible = anchorRowFor(active, scroller);
    if (!visible) return null;
    return makeReaderPosition(state.translationId, Number(active.dataset.bookNr), Number(active.dataset.chIdx), visible.vIdx, visible.viewportRatio);
  }

  function scrollToReaderAnchor(anchor) {
    const checked = checkedReaderPosition(anchor, state.translationId, currentBible);
    const scroller = $('reader-scroll');
    if (!scroller || !checked || !scroller.clientHeight) return false;
    const first = $('verses-list').querySelector('.chapter-block[data-book-nr="' + checked.bookNr + '"][data-ch-idx="' + checked.chIdx + '"]');
    const row = first?.querySelector('[data-vidx="' + checked.vIdx + '"]');
    if (!row) return false;
    // The start of a chapter is its heading, not the first verse under the bar.
    const to = checked.vIdx === 0 && checked.viewportRatio === 0
      ? (first === $('verses-list').firstElementChild ? 0 : first.offsetTop)
      : targetScrollTop(scroller.scrollTop, scroller.getBoundingClientRect().top, scroller.clientHeight,
        row.getBoundingClientRect().top, checked.viewportRatio);
    if (to === null) return false;
    suppressAutoPrependUntil = performance.now() + 700;
    scroller.scrollTop = to;
    prevReaderScrollTop = scroller.scrollTop;
    recentReaderAnchor = checked;
    return true;
  }

  function queueReaderRelayout(anchor = recentReaderAnchor) {
    if (!anchor) return;
    deferredReaderLayout = { anchor, render: pendingScrollGen };
    if (!$('tab-reader')?.classList.contains('is-active') || readerLayoutRaf) return;
    readerLayoutRaf = requestAnimationFrame(() => {
      readerLayoutRaf = 0;
      const queued = deferredReaderLayout;
      deferredReaderLayout = null;
      if (queued?.render === pendingScrollGen && scrollToReaderAnchor(queued.anchor)) syncReaderScrollState(false);
    });
  }

  function flushReaderAnchor() {
    if (!recentReaderAnchor || sameReaderPosition(state.readerPosition, recentReaderAnchor)) return;
    state.readerPosition = recentReaderAnchor;
    saveState();
  }

  function renderInitialChapter() {
    const saved = checkedReaderPosition(state.readerPosition, state.translationId, currentBible);
    const last = state.history?.[0];
    const compatible = (!last?.translationId || last.translationId === state.translationId) && last?.bookNr === state.bookNr && last?.chapterIndex === state.chapterIdx;
    const earlier = compatible ? checkedReaderPosition(makeReaderPosition(state.translationId, state.bookNr,
      state.chapterIdx, last.verseIndex), state.translationId, currentBible) : null;
    const resume = saved || earlier;
    if (!resume) { renderChapter(); return; }
    state.bookNr = resume.bookNr;
    state.chapterIdx = resume.chIdx;
    if (resume.vIdx === 0 && resume.viewportRatio === 0) { renderChapter(); return; }
    renderChapter(resume.vIdx, null, { resume: true, viewportRatio: resume.viewportRatio });
  }

  function renderChapter(scrollToVerseIdx = null, preserveScrollOffset = null, options = {}) {
    clearTimeout(historyTimer);
    historyTimer = null;
    const gen = ++pendingScrollGen;
    suppressAutoPrependUntil = performance.now() + 700;
    const book = getBook(state.bookNr);
    if (!book) return;
    if (state.chapterIdx >= book.chapters.length) state.chapterIdx = 0;
    if (state.chapterIdx < 0) state.chapterIdx = 0;
    const prevCheckpoint = state.readerPosition;
    if (preserveScrollOffset === null) {
      recentReaderAnchor = makeReaderPosition(state.translationId, state.bookNr, state.chapterIdx, scrollToVerseIdx ?? 0,
        scrollToVerseIdx === null ? 0 : (options.viewportRatio ?? POSITION_RATIO));
      if (recentReaderAnchor) state.readerPosition = recentReaderAnchor;
    }
    if (Study.visit(state,state.bookNr,state.chapterIdx,scrollToVerseIdx,state.translationId) || !sameReaderPosition(prevCheckpoint,state.readerPosition)) saveState();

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
          const anchor = makeReaderPosition(state.translationId, book.nr, state.chapterIdx,
            scrollToVerseIdx, options.viewportRatio ?? POSITION_RATIO);
          scrollToReaderAnchor(anchor);
          syncReaderScrollState(false);
          if (options.resume) return;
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

    if (!$('tab-reader')?.classList.contains('is-active') || !scroller.clientHeight) return;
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
      Study.visit(state,bNr,cIdx,null,state.translationId);
      updateHeaderForCurrentLocation();
      renderIpadSidebar();
      clearTimeout(savePosTimer);
      savePosTimer = setTimeout(() => { savePosTimer = null; recordTodayStreak(); saveState(); }, 450);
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

    const checkpoint = showPeek ? captureReaderAnchor() : null;
    if (checkpoint && !scrubberDragging && !sameReaderPosition(checkpoint, recentReaderAnchor)) {
      recentReaderAnchor = checkpoint;
      clearTimeout(historyTimer);
      historyTimer = setTimeout(() => {
        historyTimer = null;
        if (!sameReaderPosition(recentReaderAnchor, checkpoint)) return;
        const changed = !sameReaderPosition(state.readerPosition, checkpoint);
        state.readerPosition = checkpoint;
        const current = state.bookNr === checkpoint.bookNr && state.chapterIdx === checkpoint.chIdx;
        if ((current && Study.visit(state,checkpoint.bookNr,checkpoint.chIdx,checkpoint.vIdx,checkpoint.translationId)) || changed) saveState();
      }, 350);
    }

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

  function writeReaderRoute(bookNr, chIdx, verseIdx = null, endIdx = null, mode = 'push') {
    if (mode === 'none') return;
    const route = { edition: state.translationId, bookNr, chIdx, vIdx: verseIdx, endIdx };
    const next = routeUrl(window.location.href, route);
    if (next !== window.location.href) window.history[mode === 'replace' ? 'replaceState' : 'pushState']({ synodalReaderRoute: true }, '', next);
  }

  function openLocation(bookNr, chIdx, verseIdx = null, options = {}) {
    const { endIdx = null, historyMode = 'push', focus = true } = options;
    if (!validLocation(currentBible, bookNr, chIdx, verseIdx, endIdx)) {
      showToast('Этот отрывок недоступен в выбранном переводе.');
      return false;
    }
    editionsTransaction.cancel();
    stopTts();
    state.bookNr = bookNr;
    state.chapterIdx = chIdx;
    readerRange = endIdx === null ? null : { bookNr, chIdx, vIdx: verseIdx, endIdx };
    recordTodayStreak();
    saveState();
    switchTab('reader');
    renderChapter(verseIdx);
    writeReaderRoute(bookNr, chIdx, verseIdx, endIdx, historyMode);
    if (focus && typeof focusReadingTarget === 'function') {
      requestAnimationFrame(() => focusReadingTarget(bookNr, chIdx, verseIdx));
    }
    return true;
  }

  async function openEditionLocation(edition, bookNr, chIdx, verseIdx = null, options = {}) {
    if (!isEdition(edition)) return false;
    if (currentBible && edition === state.translationId) return openLocation(bookNr, chIdx, verseIdx, options);
    try {
      const result = await editionsTransaction.run(editionConfig(edition), bible =>
        validLocation(bible, bookNr, chIdx, verseIdx, options.endIdx ?? null));
      if (result === 'committed') {
        const opened = openLocation(bookNr, chIdx, verseIdx, options);
        if (opened) updateDailyVerse();
        return opened;
      }
      if (result === 'invalid') showToast('Этот отрывок недоступен в выбранном переводе.');
    } catch { showToast('Не удалось загрузить перевод. Скачайте его для офлайн-чтения.'); }
    return false;
  }

  function stepChapter(delta) {
    const next = getAdjacentChapter(state.bookNr, state.chapterIdx, delta);
    if (next) openLocation(next.bookNr, next.chIdx);
  }

  async function restoreReaderRouteAtStartup() {
    const route = readRoute(window.location.href);
    if (window.history.state?.synodalReaderRoute && checkedReaderPosition(state.readerPosition, state.translationId, currentBible)) {
      if (route.kind === 'verse' && route.edition === state.translationId && route.endIdx !== null &&
        route.bookNr === state.readerPosition.bookNr && route.chIdx === state.readerPosition.chIdx) readerRange = route;
      return false;
    }
    if (route.kind === 'none') return false;
    if (route.kind === 'invalid') {
      showToast('Ссылка на отрывок некорректна.');
      return false;
    }
    const opened = await openEditionLocation(route.edition, route.bookNr, route.chIdx, route.vIdx, {
      endIdx: route.endIdx, historyMode: 'none', focus: false
    });
    if (opened) window.history.replaceState({ synodalReaderRoute: true }, '', window.location.href);
    return opened;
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
        if (t.id === state.translationId) { editionsTransaction.cancel(); return; }
        const oldEdition = state.translationId;
        const anchor = readerSemanticAnchor();
        try {
          const result = await editionsTransaction.run(editionConfig(t.id));
          if (result !== 'committed') return;
          const { bookNr, chIdx, vIdx } = anchor;
          const matches = vIdx === null ? [] : equivalentVerses(oldEdition, address(bookNr, chIdx, vIdx), t.id, currentBible)
            .filter(match => match.status === 'text');
          const match = matches.length === 1 ? matches[0] : null;
          const hasChapter = validLocation(currentBible, bookNr, chIdx);
          if (match) {
            openLocation(match.book.nr, match.chIdx, match.vIdx, { focus: false });
            showToast(t.title);
          } else {
            openLocation(bookNr, hasChapter ? chIdx : 0, null, { focus: false });
            if (!hasChapter) showToast('Этой главы нет в выбранном переводе.');
            else if (vIdx !== null) showToast('Нет точного соответствия этому стиху. Открыто начало главы.');
            else showToast(t.title);
          }
          renderBooksGrid();
          updateDailyVerse();
        } catch { showToast('Не удалось загрузить перевод. Текущий перевод не изменён.'); }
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
      dot.setAttribute('aria-pressed', String(selected));
      if (dot.classList.contains('hl-none')) {
        dot.textContent = '✕';
      } else {
        dot.textContent = selected ? '✓' : '';
      }
    }
  }

  // Verse Action Dialog + Cross-Refs + 4-Translation Comparison + Quote Card PNG
  function openVerseDialog(book, chIdx, vIdx, rawText) {
    const edition = state.translationId;
    const key = verseKey(book.nr, chIdx, vIdx, edition);
    const ref = verseReference(book, chIdx, vIdx);
    const cleanText = formatVerseText(rawText, book, chIdx, vIdx);
    activeVerseCtx = { book, chIdx, vIdx, edition, key, ref, text: cleanText };
    extraRequest++;
    const extraStatus = $('verse-extra-status');
    if (extraStatus) extraStatus.textContent = '';
    for (const action of ['btn-verse-copy', 'btn-verse-share', 'btn-verse-share-2', 'btn-verse-card', 'btn-verse-listen']) {
      if ($(action)) $(action).disabled = !cleanText;
    }

    $('dlg-verse-title').textContent = ref;
    $('dlg-verse-preview').textContent = cleanText || 'Нет отдельного отображаемого текста в этом переводе.';
    $('verse-action-status').textContent = '';
    $('dlg-verse-note').value = state.notes[key]?.note || '';
    $('dlg-verse-extra').hidden = true;
    $('dlg-verse-extra').replaceChildren();
    $('verse-extra-status').textContent = '';
    syncHighlightDots(state.highlights[key] || '');
    const isBm = Boolean(state.bookmarks[key]);
    $('btn-verse-bookmark').classList.toggle('is-selected', isBm);
    $('btn-verse-bookmark').setAttribute('aria-pressed', String(isBm));
    $('lbl-verse-bookmark').textContent = isBm ? 'В закладках' : 'Закладка';
    $('dlg-verse').showModal();
  }

  function reportExtra(box, message) {
    if (message) box.textContent = message;
    const status = $('verse-extra-status');
    if (status) status.textContent = message || '';
  }

  function extraIsCurrent(selected, request) {
    return request === extraRequest && activeVerseCtx === selected && $('dlg-verse').open;
  }

  function comparisonRows(selected, translationId, bible) {
    const { book, chIdx, vIdx, edition } = selected;
    return equivalentVerses(edition, address(book.nr, chIdx, vIdx), translationId, bible)
      .map(match => ({ ...match, ref: verseReference(match.book, match.chIdx, match.vIdx),
        text: verseParts(match.book, match.chIdx, match.vIdx, state.showBrackets).text }));
  }

  async function showVerseComparison() {
    const selected = activeVerseCtx;
    if (!selected) return;
    const request = ++extraRequest;
    const box = $('dlg-verse-extra');
    box.hidden = false;
    reportExtra(box, 'Загружаю переводы…');
    const frag = document.createDocumentFragment();
    const editions = await Promise.all(TRANSLATIONS.map(async t => {
      try { return { t, rows: comparisonRows(selected, t.id, await loadBible(t.id)) }; }
      catch { return { t, failed: true }; }
    }));
    if (!extraIsCurrent(selected, request)) return;
    for (const { t, rows, failed } of editions) {
      const item = document.createElement('div');
      item.className = 'extra-item';
      const heading = document.createElement('strong');
      heading.textContent = `${t.short} — ${t.title}`;
      item.append(heading);
      if (!rows?.length) {
        const message = document.createElement('span');
        message.className = 'verse-unavailable';
        message.textContent = failed ? 'Перевод недоступен без загрузки.' : 'Нет точного соответствия.';
        item.append(message);
      }
      for (const row of rows || []) {
        const text = document.createElement('span');
        text.textContent = `${row.ref}: ${row.text || 'Стих объединён, опущен или скрыт.'}`;
        item.append(text);
      }
      frag.append(item);
    }
    box.replaceChildren(frag);
    if ($('verse-extra-status')) $('verse-extra-status').textContent = 'Сравнение переводов готово.';
  }

  async function showVerseCrossRefs() {
    const selected = activeVerseCtx;
    if (!selected) return;
    const request = ++extraRequest;
    const box = $('dlg-verse-extra');
    box.hidden = false;
    const { book, chIdx, vIdx, edition } = selected;
    const sourceKeys = toCrossReferenceKeys(edition, address(book.nr, chIdx, vIdx));
    if (!sourceKeys.length) {
      reportExtra(box, 'Для этого стиха нет подтверждённого соответствия в указателе.');
      return;
    }
    reportExtra(box, 'Загружаю параллельные места…');
    try {
      const map = await loadCrossRefs();
      if (!extraIsCurrent(selected, request)) return;
      const bible = bibleCache.get(edition);
      const refs = new Set(sourceKeys.flatMap(key => map[key] || []));
      const seen = new Set();
      const frag = document.createDocumentFragment();
      let skipped = 0, available = 0;
      for (const key of refs) {
        const target = fromCrossReferenceKey(edition, key, bible);
        if (!target) { skipped++; continue; }
        if (seen.has(target.join(':'))) continue;
        seen.add(target.join(':'));
        const [bn, c, v] = target;
        const bk = getBook(bn, bible);
        const verse = verseParts(bk, c - 1, v - 1, state.showBrackets);
        if (verse.status !== 'text') { skipped++; continue; }
        available++;
        if (frag.childElementCount >= 12) continue;
        const item = document.createElement('button');
        item.type = 'button';
        item.className = 'extra-item';
        const title = document.createElement('strong'), body = document.createElement('span');
        title.textContent = verseReference(bk, c - 1, v - 1);
        body.textContent = verse.text;
        item.append(title, body);
        item.addEventListener('click', () => {
          $('dlg-verse').close();
          referenceTrail.push(selected);
          if(referenceTrail.length>20) referenceTrail.shift();
          showOrigin();
          openEditionLocation(edition, bn, c - 1, v - 1);
        });
        frag.append(item);
      }
      const count = frag.childElementCount;
      const unavailable = skipped ? ` Не удалось показать: ${skipped} (не подтверждено соответствие или стих недоступен).` : '';
      if (!count) reportExtra(box, 'Нет доступных параллельных мест для этого перевода.' + unavailable);
      else {
        const message = (available > count ? `Показаны ${count} из ${available} параллельных мест.` : `Параллельных мест: ${count}.`) + unavailable;
        if (skipped || available > count) {
          const note = document.createElement('p');
          note.className = 'muted-hint';
          note.textContent = message;
          frag.append(note);
        }
        box.replaceChildren(frag);
        if ($('verse-extra-status')) $('verse-extra-status').textContent = message;
      }
    } catch {
      if (extraIsCurrent(selected, request)) reportExtra(box, 'База ссылок недоступна офлайн. Скачайте её в настройках.');
    }
  }

  const { bind: bindReadingActions, editionTitle, shareQuoteCard, copyReadingText, shareText,
    stopTts, updateSpeechOptions, isSpeaking } = createReadingActions({
      $, state, TRANSLATIONS, getBible: () => currentBible, getBook, readVerseContext: () => activeVerseCtx,
      formatVerseText, showToast, saveState, makeMiniSvg, renderChapter, scrollToReaderAnchor,
      syncReaderScrollState, captureReaderAnchor,
    });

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
          btn.setAttribute('aria-label', btn.textContent + ' — ' + b.name);
          if (isCur) btn.setAttribute('aria-current', 'location');
          btn.addEventListener('click', () => { pickedBookNr = b.nr; booksStep = 'chapters'; renderBooksGrid(); titleEl.focus({ preventScroll: true }); });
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
        btn.addEventListener('click', () => { pickedChapterIdx = idx; booksStep = 'verses'; renderBooksGrid(); titleEl.focus({ preventScroll: true }); });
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

  // Stable chapter ranges shared by all editions; each edition can lack particular chapters.
  const planBookName = b => getBook(b)?.name || BOOK_ABBREVS[b] || String(b);
  const planRangeLabel = ({ bookNr, startChapter, endChapter }) =>
    planBookName(bookNr) + ' ' + startChapter + (startChapter === endChapter ? '' : '–' + endChapter);
  const isPlanChapterAvailable = ({ bookNr, chapter }) =>
    Boolean(currentBible?.books.find(b => b.nr === bookNr)?.chapters[chapter - 1]?.length);

  function productButton(label, action, attrs = {}) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'chip-btn';
    button.textContent = label;
    for (const [k,v] of Object.entries(attrs)) button.setAttribute(k, v);
    button.addEventListener('click', action);
    return button;
  }

  function storePlanProgress(plan, progress) {
    state.planProgress = { ...state.planProgress, [plan.id]: progress };
    return saveState();
  }

  async function openPlanChapter(plan, progress, day, chapter) {
    if (!chapter || !isPlanChapterAvailable(chapter)) {
      showToast('Этой главы нет в выбранном переводе. Выберите другой перевод.');
      return;
    }
    const saved = await storePlanProgress(plan, {
      completed: [...progress.completed], resume: day.id, resumeChapter: chapterKey(chapter)
    });
    if (!saved) showToast('Чтение открыто без сохранения места в плане');
    openLocation(chapter.bookNr, chapter.chapter - 1, null);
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

  function renderPlans(focusKey) {
    renderStreakCalendar();
    const box = $('plans-container');
    box.replaceChildren();
    for (const plan of READING_PLANS) {
      const persisted = state.planProgress?.[plan.id];
      const progress = planProgress(plan, persisted, state.completedPlanDays?.[plan.id]);
      const { completed, next, legacy } = progress;
      const pct = Math.round(completed.size / plan.assignments.length * 100);
      const isExpanded = expandedPlanId === plan.id;
      const card = document.createElement('section');
      card.className = 'glass-card plan-card';
      const head = document.createElement('div');
      head.className = 'plan-head';
      const title = document.createElement('h2');
      title.className = 'plan-title';
      title.textContent = plan.title;
      const stat = document.createElement('span');
      stat.className = 'hub-badge';
      stat.textContent = completed.size + '/' + plan.assignments.length;
      head.append(title, stat);
      const desc = document.createElement('p');
      desc.className = 'plan-desc';
      desc.textContent = plan.desc;
      const bar = document.createElement('div');
      bar.className = 'plan-bar';
      bar.setAttribute('role','progressbar');
      bar.setAttribute('aria-label', plan.title);
      bar.setAttribute('aria-valuenow', pct);
      const fill = document.createElement('div');
      fill.className = 'plan-bar-fill';
      fill.style.width = pct + '%';
      bar.appendChild(fill);
      const controls = document.createElement('div');
      controls.className = 'product-controls';
      const toggleKey = plan.id + ':toggle';
      controls.append(productButton(isExpanded ? 'Свернуть' : 'Все чтения', () => {
        expandedPlanId = isExpanded ? null : plan.id;
        renderPlans(toggleKey);
      }, { 'aria-expanded': String(isExpanded), 'data-plan-focus': toggleKey }));
      if (next) {
        const savedChapter = next.id === progress.resume ? persisted?.resumeChapter : null;
        controls.append(productButton('Продолжить: день ' + next.day, () => {
          const chapter = next.chapters.find(c => chapterKey(c) === savedChapter && isPlanChapterAvailable(c))
            || next.chapters.find(isPlanChapterAvailable);
          openPlanChapter(plan, progress, next, chapter);
        }));
      }
      card.append(head, desc, bar, controls);
      if (legacy.unresolved.length) {
        const migrated = document.createElement('details');
        migrated.className = 'plan-legacy';
        const summary = document.createElement('summary');
        summary.textContent = 'Прежние отметки (' + legacy.unresolved.length + ')';
        const note = document.createElement('p');
        note.textContent = 'Старые дни ' + legacy.unresolved.join(', ') +
          ' сохранены в резервных данных. Чтения в переводах отличались, поэтому отметки не перенесены наугад.';
        migrated.append(summary, note);
        card.append(migrated);
      }
      if (isExpanded) {
        const list = document.createElement('div');
        list.className = 'plan-days-list';
        for (const day of plan.assignments) {
          const done = completed.has(day.id);
          const row = document.createElement('div');
          row.className = 'plan-day-row' + (done ? ' is-done' : '');
          const group = document.createElement('div');
          group.className = 'plan-assignment';
          const lbl = document.createElement('strong');
          lbl.textContent = 'День ' + day.day + ': ' + day.ranges.map(planRangeLabel).join('; ');
          group.append(lbl);
          const chapters = document.createElement('div');
          chapters.className = 'product-controls';
          for (const chapter of day.chapters) {
            const available = isPlanChapterAvailable(chapter);
            const ref = planBookName(chapter.bookNr) + ' ' + chapter.chapter;
            const btn = productButton(ref, () => openPlanChapter(plan, progress, day, chapter));
            btn.disabled = !available;
            if (!available) btn.textContent += ' (нет в этом переводе)';
            chapters.append(btn);
          }
          group.append(chapters);
          if (!done && day.chapters.some(c => legacy.covered.has(chapterKey(c)))) {
            const partial = document.createElement('small');
            const prior = day.chapters.filter(c => legacy.covered.has(chapterKey(c))).length;
            partial.textContent = 'Из прежних отметок: ' + prior + ' из ' + day.chapters.length + ' глав';
            group.append(partial);
          }
          const completeKey = plan.id + ':' + day.id;
          const chk = productButton(done ? '✓' : 'Отметить', async () => {
            chk.disabled = true;
            const newDone = new Set(completed);
            if (done) newDone.delete(day.id); else newDone.add(day.id);
            const saved = await storePlanProgress(plan, {
              completed: [...newDone],
              resume: progress.resume === day.id && !done ? null : progress.resume,
              resumeChapter: progress.resume === day.id && !done ? null : persisted?.resumeChapter || null
            });
            if (saved && !done) recordTodayStreak();
            renderPlans(completeKey);
          }, { 'aria-label': (done ? 'Снять отметку: ' : 'Прочитано: ') + lbl.textContent,
            'aria-pressed': String(done), 'data-plan-focus': completeKey });
          if (done) chk.classList.add('is-selected');
          row.append(group, chk);
          list.appendChild(row);
        }
        card.appendChild(list);
      }
      box.appendChild(card);
    }
    if (focusKey) Array.from(box.querySelectorAll('[data-plan-focus]'))
      .find(el => el.dataset.planFocus === focusKey)?.focus({ preventScroll: true });
  }

  // Explorer (1024 Songs + My Songs + Chord Transposer)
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
  let editingSongId = null;
  let currentSetEntry = null;
  let savingSong = false;
  let lastDeletedSong = null;

  const productId = () => window.crypto?.randomUUID?.() || Date.now().toString(36) + '-' + Math.random().toString(36).slice(2);
  const ownSongs = () => state.customSongs.map((song, i) => ({ ...song, number: i + 1, isCustom: true }));
  const songByRef = ref => getSongByRef(ref, songs, state.customSongs);
  const setlists = () => state.worshipSetlists || [];
  const activeSetlist = () => setlists().find(list => list.id === state.activeWorshipSetlistId) || setlists()[0] || null;
  const signedKey = semitones => semitones > 0 ? '+' + semitones : String(semitones);
  const chosenKey = (song, transpose) => song.key ? transposeChord(song.key, transpose) : signedKey(transpose) + ' пт.';
  const findSongFocus = key => Array.from(document.querySelectorAll('[data-song-focus]'))
    .find(el => el.dataset.songFocus === key);

  async function saveSongChange(change) {
    if (savingSong) return false;
    savingSong = true;
    try {
      change();
      return await saveState();
    } finally { savingSong = false; }
  }

  function downloadSong(song) {
    const blob = new Blob([serializeChordPro(song)], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = (song.title.replace(/[^\p{L}\p{N} ()-]+/gu,'_').trim().slice(0,90) || 'song') + '.chordpro';
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function showCustomSongEditor(song, copy = false) {
    editingSongId = !copy ? song?.id || null : null;
    $('dlg-add-song-title').textContent = editingSongId ? 'Редактировать песню' : copy ? 'Копия песни' : 'Добавить свою песню';
    $('inp-custom-song-title').value = song ? (song.title + (copy ? ' (копия)' : '')).slice(0,140) : '';
    $('inp-custom-song-subtitle').value = song?.subtitle || '';
    $('inp-custom-song-key').value = song?.key || '';
    $('inp-custom-song-lyrics').value = song?.lyrics || '';
    $('custom-song-status').textContent = '';
    $('btn-copy-custom-song').hidden = !editingSongId;
    $('btn-delete-custom-song').hidden = !editingSongId;
    $('dlg-add-song').showModal();
  }

  async function deleteCustomSong(song) {
    const at = state.customSongs.findIndex(s => s.id === song.id);
    if (at < 0) return;
    const ref = songRef(song);
    const links = setlists().flatMap(list => list.entries.flatMap((entry, idx) =>
      entry.songId === ref ? [{ listId: list.id, entry, idx }] : []
    ));
    const label = links.length ? ' Песня также исчезнет из подборок (' + links.length + ').' : '';
    if (!confirm('Удалить «' + song.title + '»?' + label)) return;
    const saved = await saveSongChange(() => {
      state.customSongs = state.customSongs.filter(s => s.id !== song.id);
      state.worshipSetlists = setlists().map(list => ({ ...list, entries: list.entries.filter(e => e.songId !== ref) }));
    });
    if (!saved) return;
    lastDeletedSong = { song: state.customSongs.find(s => s.id === song.id) || {
      id: song.id, title: song.title, subtitle: song.subtitle || '', key: song.key || '', lyrics: song.lyrics
    }, at, links };
    renderSongsList();
    $('btn-undo-song-delete').focus({ preventScroll: true });
    showToast('Песня удалена. Можно отменить.');
  }

  async function undoDeleteSong() {
    const previous = lastDeletedSong;
    if (!previous || state.customSongs.some(s => s.id === previous.song.id)) return;
    const saved = await saveSongChange(() => {
      const songs = state.customSongs.slice();
      songs.splice(previous.at,0,previous.song);
      state.customSongs = songs;
      state.worshipSetlists = setlists().map(list => {
        const entries = list.entries.slice();
        for (const link of previous.links.filter(item => item.listId === list.id)) {
          if (!entries.some(entry => entry.id === link.entry.id)) entries.splice(link.idx,0,link.entry);
        }
        return { ...list, entries };
      });
    });
    if (!saved) return;
    lastDeletedSong = null;
    renderSongsList(songRef({ ...previous.song, isCustom: true }));
    showToast('Песня восстановлена');
  }

  function appendSongsChunk(count = SONGS_CHUNK_SIZE) {
    const container = $('songs-list');
    if (!container || renderedSongsCount >= filteredSongsPool.length) return;
    const favSet = new Set(state.favSongs);
    const end = Math.min(filteredSongsPool.length, renderedSongsCount + count);
    const frag = document.createDocumentFragment();
    for (let i = renderedSongsCount; i < end; i++) {
      const song = filteredSongsPool[i];
      const id = songRef(song);
      const row = document.createElement('article');
      row.className = 'song-row' + (i >= 20 ? ' deferred' : '');
      const action = productButton('', () => openSongModal(song), { 'data-song-focus': id });
      action.className = 'song-main-action';
      const badge = document.createElement('span');
      badge.className = 'song-num-badge';
      badge.textContent = song.isCustom ? '★' : String(song.number);
      if (song.isCustom) badge.setAttribute('aria-hidden', 'true');
      const info = document.createElement('span');
      info.className = 'song-row-info';
      const title = document.createElement('span');
      title.className = 'song-row-title';
      title.textContent = song.title;
      const preview = document.createElement('span');
      preview.className = 'song-row-preview';
      preview.textContent = songPreview(song);
      info.append(title, preview);
      action.append(badge, info);
      row.append(action);
      if (song.isCustom) {
        const edit = productButton('Изменить', () => showCustomSongEditor(song), { 'aria-label':'Изменить «' + song.title + '»' });
        row.append(edit);
      } else {
        const isFav = favSet.has(song.number);
        const fav = productButton('', () => toggleFavSong(song.number, id + ':favorite'), {
          'data-song-focus':id + ':favorite', 'aria-pressed':String(isFav), 'aria-label':'Избранное: ' + song.title
        });
        fav.className = 'fav-mini-btn' + (isFav ? ' is-fav' : '');
        fav.append(makeMiniSvg(isFav ? 'heart-filled' : 'heart'));
        row.append(fav);
      }
      frag.appendChild(row);
    }
    container.appendChild(frag);
    renderedSongsCount = end;
  }

  function switchSongMode(mode) {
    if (songFilterMode !== mode) $('explorer-scroll').scrollTop = 0;
    songFilterMode = mode;
    for (const [id, current] of [['btn-songs-all','all'],['btn-songs-fav','fav'],['btn-songs-my','my'],['btn-songs-setlists','setlists']]) {
      $(id).classList.toggle('is-selected', current === mode);
      $(id).setAttribute('aria-pressed', String(current === mode));
    }
    renderSongsList();
  }

  function renderSongsList(focusKey) {
    const q = $('song-search-input').value.trim().toLowerCase().replace(/ё/g, 'е');
    const setlistMode = songFilterMode === 'setlists';
    $('song-search-area').hidden = setlistMode;
    $('btn-random-song').hidden = setlistMode;
    $('setlists-panel').hidden = !setlistMode;
    $('songs-list').hidden = setlistMode;
    $('btn-clear-song-search').hidden = !q;
    const favSet = new Set(state.favSongs);
    $('btn-songs-all').textContent = 'Все (' + songs.length + ')';
    $('btn-songs-fav').textContent = 'Избранное (' + favSet.size + ')';
    $('btn-songs-my').textContent = 'Мои (' + state.customSongs.length + ')';
    $('btn-songs-setlists').textContent = 'Подборки (' + setlists().length + ')';
    $('btn-add-my-song').hidden = songFilterMode !== 'my';
    $('btn-undo-song-delete').hidden = songFilterMode !== 'my' || !lastDeletedSong;
    if (setlistMode) {
      filteredSongsPool = [];
      renderedSongsCount = 0;
      renderSetlists(focusKey);
      return;
    }
    let pool = songFilterMode === 'my' ? ownSongs()
      : songFilterMode === 'fav' ? songs.filter(song => favSet.has(song.number)) : songs;
    if (q) {
      const numQ = q.replace(/^[№#]\s*/, '');
      pool = pool.filter(song => {
        if (!song.isCustom && /^\d+$/.test(numQ) && String(song.number).startsWith(numQ)) return true;
        if (((song.title || '') + ' ' + (song.subtitle || '')).toLowerCase().replace(/ё/g, 'е').includes(q)) return true;
        return q.length >= 3 && stripChords(song.lyrics || '').toLowerCase().replace(/ё/g, 'е').includes(q);
      });
    }
    const container = $('songs-list');
    filteredSongsPool = q ? pool.slice(0, 200) : pool;
    renderedSongsCount = 0;
    container.replaceChildren();
    if (!filteredSongsPool.length) {
      const empty = document.createElement('p');
      empty.className = 'muted-hint';
      empty.textContent = songFilterMode === 'my'
        ? 'Нажмите «+ Добавить», чтобы создать свою песню или загрузить .txt / ChordPro.'
        : songFilterMode === 'fav'
          ? 'Нажмите на сердечко рядом с песней или внутри неё, чтобы добавить в избранное.'
          : songs.length ? 'По этому запросу песен не найдено.' : 'Песенник пока недоступен. Свои песни доступны в разделе «Мои».';
      container.appendChild(empty);
    } else {
      const idx = typeof focusKey === 'string' ? filteredSongsPool.findIndex(song => focusKey.replace(/:favorite$/, '') === songRef(song)) : -1;
      appendSongsChunk(Math.max(SONGS_CHUNK_SIZE,idx + 1));
    }
    if (typeof focusKey === 'string') (findSongFocus(focusKey) || (songFilterMode === 'fav' ? $('btn-songs-fav') : null))
      ?.focus({ preventScroll: true });
  }

  async function toggleFavSong(num, focusKey) {
    const set = new Set(state.favSongs);
    if (set.has(num)) set.delete(num); else set.add(num);
    if (!await saveSongChange(() => { state.favSongs = [...set].sort((a,b) => a - b); })) return;
    renderSongsList(focusKey);
    if (activeSong && !activeSong.isCustom && activeSong.number === num) updateSongModalFav();
  }

  function updateSongModalFav() {
    if (!activeSong) return;
    $('btn-song-fav').hidden = Boolean(activeSong.isCustom);
    if (activeSong.isCustom) return;
    const isFav = state.favSongs.includes(activeSong.number);
    $('btn-song-fav').classList.toggle('is-active', isFav);
    $('btn-song-fav').classList.toggle('is-fav', isFav);
    $('btn-song-fav').setAttribute('aria-pressed', String(isFav));
  }

  async function updateSetlist(listId, update) {
    const list = setlists().find(item => item.id === listId);
    if (!list) return false;
    const next = update(list);
    if (!next) return false;
    return saveSongChange(() => {
      state.worshipSetlists = setlists().map(item => item.id === listId ? next : item);
    });
  }

  function renderSetlists(focusKey) {
    const order = setlists().slice().sort((a,b) => Number(b.favorite) - Number(a.favorite));
    const active = activeSetlist();
    const select = $('setlists-select');
    select.replaceChildren(...order.map(list => new Option((list.favorite ? '★ ' : '') + list.name, list.id)));
    select.disabled = !active;
    if (active) select.value = active.id;
    $('setlist-details').hidden = !active;
    const rows = $('setlist-songs');
    rows.replaceChildren();
    if (!active) {
      rows.textContent = 'Создайте подборку, затем добавляйте песни из их экранов.';
      return;
    }
    $('setlist-title').textContent = active.name;
    $('btn-setlist-favorite').setAttribute('aria-pressed', String(active.favorite));
    $('btn-setlist-favorite').textContent = active.favorite ? '★ В избранном' : '☆ В избранное';
    $('btn-setlist-start').disabled = !active.entries.some(e => songByRef(e.songId));
    if (!active.entries.length) rows.textContent = 'Подборка пуста. Откройте песню, чтобы добавить её.';
    for (const [idx, entry] of active.entries.entries()) {
      const song = songByRef(entry.songId);
      const li = document.createElement('li');
      li.className = 'setlist-song-row';
      const open = productButton((idx+1) + '. ' + (song?.title || 'Песня недоступна') + (song ? ' · ' + chosenKey(song,entry.transpose) : ''),
        () => { if (song) openSongModal(song, { listId:active.id, entryId:entry.id }); },
        { 'data-song-focus':entry.id + ':open' });
      open.disabled = !song;
      const controls = document.createElement('div');
      controls.className = 'product-controls';
      for (const [delta, direction] of [[-1,'Выше'],[1,'Ниже']]) {
        const key = entry.id + ':' + delta;
        const move = productButton(delta < 0 ? '↑' : '↓', async () => {
          if (await updateSetlist(active.id, list => ({ ...list, entries: moveSetEntry(list.entries,entry.id,delta) }))) {
            renderSetlists(key);
            if (findSongFocus(key)?.disabled) findSongFocus(entry.id + ':open')?.focus({ preventScroll: true });
          }
        }, { 'aria-label':direction + ': ' + (song?.title || idx+1), 'data-song-focus':key });
        move.disabled = idx + delta < 0 || idx + delta >= active.entries.length;
        controls.append(move);
      }
      controls.append(productButton('Убрать', async () => {
        if (await updateSetlist(active.id, list => ({ ...list, entries: list.entries.filter(e => e.id !== entry.id) }))) {
          renderSetlists(active.entries[idx+1]?.id + ':open');
          if (!active.entries[idx+1]) $('setlists-select').focus();
        }
      }, { 'aria-label':'Убрать из подборки: ' + (song?.title || idx+1) }));
      li.append(open,controls);
      rows.append(li);
    }
    if (focusKey) findSongFocus(focusKey)?.focus({ preventScroll: true });
  }

  function updateSongSetlistControls() {
    const select = $('song-setlist-select');
    select.replaceChildren(...setlists().map(list => new Option(list.name,list.id)));
    select.hidden = !setlists().length;
    $('song-setlist-label').hidden = select.hidden;
    $('btn-song-add-set').textContent = setlists().length ? 'Добавить в подборку' : 'Создать подборку';
    if (activeSetlist()) select.value = activeSetlist().id;
    const list = currentSetEntry && setlists().find(item => item.id === currentSetEntry.listId);
    const next = list && nextSetEntry(list.entries,currentSetEntry.entryId,songByRef);
    $('btn-song-next-set').hidden = !next;
    $('btn-song-edit-current').hidden = !activeSong?.isCustom;
    $('song-setlist-context').textContent = list ? list.name + ' · ' + chosenKey(activeSong,activeSongTranspose) : '';
    $('song-setlist-context').hidden = !list;
  }

  async function setSongTranspose(delta) {
    const next = Math.max(-12,Math.min(12,activeSongTranspose + delta));
    if (next === activeSongTranspose) return;
    if (currentSetEntry) {
      const { listId,entryId } = currentSetEntry;
      if (!await updateSetlist(listId, list => ({ ...list, entries: list.entries.map(e => e.id === entryId
        ? { ...e, transpose: next } : e) }))) return;
      if (currentSetEntry?.entryId !== entryId) return;
    }
    activeSongTranspose = next;
    renderSongLyrics();
    updateSongSetlistControls();
    if (currentSetEntry && songFilterMode === 'setlists') renderSetlists();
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

  function openSongModal(song, fromSet = null) {
    activeSong = song;
    currentSetEntry = fromSet;
    const entry = fromSet && setlists().find(list => list.id === fromSet.listId)?.entries.find(e => e.id === fromSet.entryId);
    activeSongTranspose = entry?.transpose || 0;
    stopAutoScroll();
    $('dlg-song-title').textContent = song.title;
    $('dlg-song-num').textContent = song.isCustom ? 'Моя песня' : `№ ${song.number}`;
    updateSongModalFav();
    renderSongLyrics();
    $('song-body-scroll').scrollTop = 0;
    updateSongSetlistControls();
    if (!$('dlg-song').open) $('dlg-song').showModal();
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

  // Chapter, verse and same-chapter range links share one exact parser.
  let searchTimer = 0;
  let lastSearch = null;
  const searchCache = new WeakMap();
  const SEARCH_PAGE_SIZE = 50;

  function tryQuickRef(input) {
    return parseReference(input, currentBible, BOOK_ABBREVS);
  }

  function resultInScope(book) {
    return searchScope === 'all' || (searchScope === 'ot' ? book.nr <= 39 : book.nr >= 40);
  }

  function searchRows(book) {
    let cache = searchCache.get(book);
    if (!cache) { cache = new Map(); searchCache.set(book, cache); }
    if (!cache.has(state.showBrackets)) {
      const rows = [];
      book.chapters.forEach((chapter, chIdx) => chapter.forEach((_, vIdx) => {
        const verse = verseParts(book, chIdx, vIdx, state.showBrackets);
        if (verse.status === 'text') rows.push({
          book, chIdx, vIdx, text: verse.text, normalized: normalizeSearch(verse.text)
        });
      }));
      cache.set(state.showBrackets, rows);
    }
    return cache.get(state.showBrackets);
  }

  function renderBibleSearch() {
    const meta = $('bible-search-meta');
    const container = $('bible-search-results');
    if (!lastSearch) {
      meta.textContent = 'Ищет слова, фразы и ссылки по всем 66 книгам.';
      container.replaceChildren();
      return;
    }
    const { hits, quick, edition, limit } = lastSearch;
    meta.textContent = `Найдено стихов: ${hits.length}${quick ? ' • Есть быстрый переход' : ''}`;
    const fragment = document.createDocumentFragment();
    for (const hit of [...(quick ? [quick] : []), ...hits.slice(0, limit)]) {
      const card = document.createElement('button');
      card.type = 'button';
      card.className = 'result-card';
      const ref = document.createElement('span');
      ref.className = 'result-ref';
      ref.textContent = (hit === quick ? 'Быстрый переход • ' : '') +
        verseReference(hit.book, hit.chIdx, hit.vIdx, hit.endIdx ?? null);
      const text = document.createElement('span');
      text.className = 'result-txt';
      text.textContent = hit.text || 'Нет отдельного отображаемого текста.';
      card.append(ref, text);
      card.addEventListener('click', () => openEditionLocation(edition, hit.book.nr,
        hit.chIdx, hit.vIdx, { endIdx: hit.endIdx ?? null }));
      fragment.append(card);
    }
    if (hits.length > limit) {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'chip-btn';
      button.textContent = `Показать ещё ${Math.min(SEARCH_PAGE_SIZE, hits.length - limit)}`;
      button.addEventListener('click', () => {
        const previousLimit = lastSearch.limit;
        lastSearch.limit += SEARCH_PAGE_SIZE;
        renderBibleSearch();
        container.querySelectorAll('.result-card')[previousLimit + Number(Boolean(quick))]?.focus();
      });
      fragment.append(button);
    }
    container.replaceChildren(fragment);
  }

  function runBibleSearch() {
    const query = $('bible-search-input').value.trim();
    $('btn-clear-bible-search').hidden = !query;
    if (!query || !currentBible) { lastSearch = null; renderBibleSearch(); return; }
    let quick = tryQuickRef(query);
    if (quick && resultInScope(quick.book)) {
      quick.text = displayVerses(quick.book, quick.chIdx, quick.vIdx, quick.endIdx);
    } else quick = null;
    const q = normalizeSearch(query);
    const hits = [];
    if (!quick && q) for (const book of currentBible.books) {
      if (!resultInScope(book)) continue;
      for (const row of searchRows(book)) {
        const i = row.normalized.indexOf(q);
        if (i === -1) continue;
        const surrounded = ` ${row.normalized} `.includes(` ${q} `);
        hits.push({ ...row, rank: surrounded ? (i === 0 ? 0 : 1) : 2 });
      }
    }
    hits.sort((a, b) => a.rank - b.rank);
    lastSearch = { hits, quick, edition: state.translationId, limit: SEARCH_PAGE_SIZE };
    renderBibleSearch();
  }

  const DAILY_POOL = [
    [19,21,0],[43,2,15],[45,7,27],[50,3,12],[20,2,4],[23,40,9],
    [19,117,104],[40,10,27],[19,90,0],[45,11,11],[43,13,26],[19,26,0],
    [24,28,10],[50,3,5],[19,45,0],[43,15,32],[46,12,3],[6,0,8],
  ];

  function updateDailyVerse(customSeed = null) {
    clearTimeout(dailyUpdate);
    const now = new Date();
    const daySeed = customSeed ?? localDaySeed(now);
    const pick = chooseDailyVerse(currentBible, DAILY_POOL, daySeed);
    dailyVerseCtx = pick ? {
      ...pick, edition: state.translationId,
      ref: verseReference(pick.book, pick.chIdx, pick.vIdx),
      text: verseParts(pick.book, pick.chIdx, pick.vIdx, state.showBrackets).text
    } : null;
    $('daily-date-label').textContent = customSeed !== null
      ? 'Случайный стих' : `Стих дня • ${now.toLocaleDateString('ru-RU', { day: 'numeric', month: 'long' })}`;
    $('daily-verse-text').textContent = dailyVerseCtx ? `«${dailyVerseCtx.text}»` : 'Стих недоступен';
    $('daily-verse-ref').textContent = dailyVerseCtx?.ref || '';
    const tomorrow = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
    dailyUpdate = setTimeout(() => updateDailyVerse(), Math.max(tomorrow - now + 100, 100));
  }

  // Originals without an edition are never silently attached by position.
  async function migrateLegacyAnnotations() {
    const bibles = await Promise.all(EDITIONS.map(loadBible));
    let migrations = 0;
    const originals = { bookmarks: state.bookmarks, notes: state.notes };
    for (const kind of ['bookmarks', 'notes']) {
      const updated = { ...originals[kind] };
      for (const [key, record] of Object.entries(originals[kind])) {
        if (!record || typeof record.text !== 'string' || record.text.length === 0 ||
            key !== legacyVerseId(record.bookNr, record.chIdx, record.vIdx)) continue;
        const { bookNr, chIdx, vIdx, text } = record;
        const candidates = EDITIONS.filter((_, i) => {
          const book = getBook(bookNr, bibles[i]), raw = book?.chapters?.[chIdx]?.[vIdx];
          if (!raw) return false;
          const plain = verseParts(book, chIdx, vIdx, true).text, hidden = verseParts(book, chIdx, vIdx, false).text;
          return text === raw || text === plain || text === hidden ||
            text === raw.replace(/\s*\[[^\]]*\]/g, '').replace(/\s{2,}/g, ' ').trim();
        });
        if (candidates.length !== 1) continue;
        const translationId = candidates[0], exact = verseKey(bookNr, chIdx, vIdx, translationId);
        if (Object.hasOwn(updated, exact)) continue;
        updated[exact] = { ...record, translationId };
        delete updated[key];
        migrations++;
      }
      state[kind] = updated;
    }
    if (migrations && !await saveState()) return null;
    return migrations;
  }

  const { bind: bindSavedUI, renderSavedList } = createSavedUI({
    $, state, TRANSLATIONS, getCurrentBible: () => currentBible, bibleCache, formatVerseText, loadBible,
    openEditionLocation, saveState, showToast, migrateLegacyAnnotations,
  });

  // Navigation & Sliding Glass Menu Sheet
  const referenceTrail=[];
  let localAnalyze;
  const homeTitles={reader:'Продолжить чтение',plans:'Планы чтения',daily:'Стих дня',saved:'Закладки и заметки',
    local:'ИИ без сети',search:'Поиск',books:'Книги Библии',explorer:'Проводник'};
  const prefs={items:['reader','plans','daily','saved','local'],start:false,child:false,tap:'default'};
  try {
    const saved=JSON.parse(localStorage.getItem('reader-controls-v1'));
    if(Array.isArray(saved?.items)){
      prefs.items=[...new Set(saved.items.filter(k=>Object.hasOwn(homeTitles,k)))];
      prefs.start=saved.start===true;
      prefs.child=saved.child===true;
      if(['default','bookmark','highlight','copy'].includes(saved.tap)) prefs.tap=saved.tap;
    }
  } catch {}
  function updateControls(){
    document.documentElement.classList.toggle('kids-reading',prefs.child);
    try { localStorage.setItem('reader-controls-v1',JSON.stringify(prefs)); }
    catch { showToast('Не удалось сохранить настройки'); }
    renderBottomNav();
  }
  function showOrigin(){
    const button=$('back-reference'), item=referenceTrail.at(-1);
    button.hidden=!item;
    button.textContent=item?'← '+item.ref:'';
    button.onclick=()=>{
      const origin=referenceTrail.pop();
      showOrigin();
      if(origin) openEditionLocation(origin.edition,origin.book.nr,origin.chIdx,origin.vIdx);
    };
  }
  function toolsPanel(mode){
    const dialog=$('reading-tools'), box=$('tools-content');
    box.replaceChildren();
    $('tools-heading').textContent=mode==='local'?'ИИ без сети':mode==='setup'?'Настройка главной':prefs.child?'Истории для детей':'Главная';
    const make=(tag,label,parent=box)=>{
      const element=document.createElement(tag); element.textContent=label;parent.append(element);return element;
    };
    const button=(label,action,parent=box)=>{
      const b=make('button',label,parent); b.type='button'; b.className='chip-btn'; b.onclick=action; return b;
    };
    const toggle=(label,checked,change)=>{
      const row=make('label',''),input=make('input','',row);
      input.type='checkbox';input.checked=checked;input.onchange=()=>{change(input.checked);updateControls()};
      make('span',label,row);return row;
    };
    function go(id){
      if(id==='local') return toolsPanel(id);
      dialog.close();
      if(['reader','books','explorer'].includes(id)) switchTab(id);
      else {switchTab('menu');openMenuSubview(id)}
    }
    if(mode==='local'){
      make('p','Локальная модель подберёт стихи Синодального перевода и выделит главные мысли. Результаты приблизительные.');
      const text=make('textarea','');text.rows=4;text.maxLength=20000;text.placeholder='Тема или текст заметки';text.setAttribute('aria-label',text.placeholder);
      const run=button('Разобрать без интернета',async()=>{
        if(!text.value.trim())return text.focus();
        run.disabled=true; results.textContent='Ищу на устройстве…';
        try{
          if(!localAnalyze){
            const {readModel}=await import('./modules/local-study.mjs');
            const res=await fetch('scripture.lsa');
            if(!res.ok)throw Error();
            localAnalyze=readModel(await res.arrayBuffer());
          }
          const bible=await loadBible('synodal');
          const {best,lines}=localAnalyze(text.value,(b,c,v)=>getBook(b,bible)?.chapters?.[c]?.[v]);
          results.replaceChildren();
          if(!best.length) results.textContent='Попробуйте другие слова';
          lines.forEach(line=>make('p','• '+line,results));
          for(const {book,chapter,verse} of best){
            const bk=getBook(book,bible), value=bk?.chapters?.[chapter]?.[verse];
            if(value) button(verseReference(bk,chapter,verse)+' · '+value,()=>{
              dialog.close();openEditionLocation('synodal',book,chapter,verse);
            },results);
          }
        } catch { results.textContent='Для первого запуска откройте сайт с интернетом и скачайте Синодальный перевод.'; }
        finally { run.disabled=false; }
      });
      const results=make('div','');results.setAttribute('aria-live','polite');
    } else if(mode==='setup'){
      toggle('Открывать главную при запуске',prefs.start,v=>prefs.start=v);
      toggle('Детский режим · крупный текст и простое меню',prefs.child,v=>prefs.child=v);
      const select=make('select','',make('label','Двойное нажатие на стих'));
      for(const [id,title] of Object.entries({default:'Как в настройках чтения',bookmark:'Закладка',highlight:'Выделение',copy:'Копирование'})) {
        const option=make('option',title,select);option.value=id;option.selected=prefs.tap===id;
      }
      select.onchange=()=>{prefs.tap=select.value;updateControls()};
      make('strong','Блоки и порядок');
      for(const id of new Set([...prefs.items,...Object.keys(homeTitles)])){
        const row=toggle(homeTitles[id],prefs.items.includes(id),v=>{
          prefs.items=v?[...prefs.items,id]:prefs.items.filter(k=>k!==id);toolsPanel('setup');
        });
        const pos=prefs.items.indexOf(id);
        if(pos>0) button('Выше',()=>{prefs.items.splice(pos,1);prefs.items.splice(pos-1,0,id);updateControls();toolsPanel('setup')},row);
      }
      button('Готово',()=>toolsPanel('home'));
    } else if(prefs.child){
      for(const [title,b,c,v] of [['Сотворение мира',1,1,1],['Ноев ковчег',1,6,1],['Давид и Голиаф',9,17,1],
        ['Рождение Иисуса',42,2,1],['Добрый самарянин',42,10,25],['Заблудившаяся овечка',42,15,3]]){
        button(title,()=>{dialog.close();openLocation(b,c-1,v-1)});
      }
      button('Выйти из детского режима',()=>{prefs.child=false;updateControls();dialog.close()});
    } else {
      prefs.items.forEach(id=>button(homeTitles[id],()=>go(id)));
      button('Настроить главную',()=>toolsPanel('setup'));
    }
    if(!dialog.open) dialog.showModal();
  }

  const MENU_SECTIONS = [
    { id: 'search', icon: 'search', title: 'Поиск по Библии', sub: 'Слова и ссылки на стихи' },
    { id: 'plans', icon: 'plans', title: 'Планы чтения', sub: 'Серия и календарь' },
    { id: 'daily', icon: 'daily', title: 'Стих дня', sub: 'Читать или поделиться' },
    { id: 'saved', icon: 'saved', title: 'Закладки и заметки', sub: 'Стихи, цвета и мысли' },
    { id: 'settings', icon: 'settings', title: 'Настройки', sub: 'Оформление и данные' }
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

    const home={id:'home',icon:'reader',title:prefs.child?'Истории для детей':'Главная',sub:prefs.child?'Выбрать главу или выйти':'Блоки и детский режим'};
    const ai={id:'local',icon:'local',title:'ИИ без сети',sub:'Найти стихи по смыслу'};
    for (const item of prefs.child ? [home] : [home,ai,...extraTabs, ...Study.sections, ...MENU_SECTIONS]) {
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
        if(item===home||item===ai) return toolsPanel(item.id);
        if (Study.sections.includes(item)) {
          Study.open(item.id, {
            data: state, save: saveState, book: b => getBook(b)?.name || BOOK_ABBREVS[b], go: openLocation,
            goPassage(b,c,v,edition,endIdx) {
              return edition && typeof openEditionLocation === 'function'
                ? openEditionLocation(edition,b,c,v,{ endIdx:endIdx ?? null })
                : openLocation(b,c,v,{ endIdx:endIdx ?? null });
            },
            editionLabel: edition => TRANSLATIONS.find(item => item.id === edition)?.short,
            studyModel, url:'data/dictionary.json', notes:Object.values(state.notes).map(n => n.ref+' — '+n.note),
            lookup(q) {
              const hit = tryQuickRef(q);
              if (!hit || hit.vIdx === null) return;
              const text = displayVerses(hit.book, hit.chIdx, hit.vIdx, hit.endIdx);
              if (!text) return;
              return { ref: verseReference(hit.book, hit.chIdx, hit.vIdx, hit.endIdx), text,
                bookNr: hit.book.nr, chapterIndex: hit.chIdx, verseIndex: hit.vIdx,
                ...(hit.endIdx === null ? {} : { endVerseIndex: hit.endIdx }), translationId: state.translationId };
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
    if (target === 'search') runBibleSearch();
    if (target === 'plans') renderPlans();
    if (target === 'settings') renderSettingsHub();
    $('menu-scroll').scrollTop = 0;
    renderBottomNav();
    $('menu-section-title').focus({ preventScroll: true });
  }

  function switchTab(tabName) {
    if (tabName !== 'reader') {
      const visible = captureReaderAnchor();
      if (visible) recentReaderAnchor = visible;
      flushReaderAnchor();
      if (isSpeaking()) stopTts();
    }
    const wasActive = $('tab-' + tabName)?.classList.contains('is-active');
    $('app-shell').classList.remove('is-immersive');
    for (const p of document.querySelectorAll('.tab-panel')) p.classList.toggle('is-active', p.id === `tab-${tabName}`);
    if (tabName === 'reader' && deferredReaderLayout?.render === pendingScrollGen) queueReaderRelayout(deferredReaderLayout.anchor);
    if (tabName === 'books') { booksStep = 'books'; renderBooksGrid(); }
    if (tabName === 'explorer') renderSongsList();
    if (tabName === 'menu') {
      const activeSub = document.querySelector('.menu-subview.is-active')?.id?.replace('menu-view-', '') || 'search';
      if (activeSub === 'saved') renderSavedList();
      if (activeSub === 'search') runBibleSearch();
      if (activeSub === 'plans') renderPlans();
    }
    renderBottomNav();
    if (!wasActive && tabName !== 'menu') {
      const target = tabName === 'books' ? $('books-step-title') : $('tab-' + tabName);
      target?.focus({ preventScroll: true });
    }
  }

  function initOfflinePackages() {
    void import('./modules/offline.mjs').then(({ connectOffline }) => connectOffline({
      canReload: () => Boolean(persisted) && !pendingWrites.length && !historyTimer && !savePosTimer &&
        !autoScrollRaf && !isSpeaking() && !scrubberDragging &&
        !document.querySelector('dialog[open], [contenteditable=true]:focus, textarea:focus, input:focus'),
      flush: async () => {
        if (await writeQueue === false) return false;
        return await saveState();
      }
    })).catch(() => {
      const status = $('offline-status-text');
      if (status) status.textContent = 'Не удалось подготовить офлайн-пакеты.';
    });
  }

  function bindEvents() {
    bindSavedUI();
    $('btn-skip-main').addEventListener('click', () => $('main-stage').focus());
    $('btn-import-backup').addEventListener('click', () => $('inp-import-backup').click());
    $('dlg-verse').addEventListener('close', () => {
      if (document.activeElement !== document.body || !activeVerseCtx) return;
      focusReadingTarget(activeVerseCtx.book.nr, activeVerseCtx.chIdx, activeVerseCtx.vIdx);
    });
    $('btn-open-books').addEventListener('click', () => switchTab('books'));
    $('btn-quick-aa').addEventListener('click', openQuickAaSheet);
    $('btn-aa-minus').addEventListener('click', () => { state.fontSize = Math.max(14, state.fontSize - 1); saveState(); applyAppearance(); $('lbl-aa-size').textContent = `${state.fontSize} px`; });
    $('btn-aa-plus').addEventListener('click', () => { state.fontSize = Math.min(30, state.fontSize + 1); saveState(); applyAppearance(); $('lbl-aa-size').textContent = `${state.fontSize} px`; });
    $('btn-translation').addEventListener('click', openTranslationDialog);
    bindReadingActions();
    let measuredReaderWidth = $('reader-scroll').clientWidth;
    const handleReaderResize = () => {
      const width = $('reader-scroll').clientWidth;
      if (width > 0 && measuredReaderWidth && Math.abs(width - measuredReaderWidth) >= 2) queueReaderRelayout();
      if (width > 0) measuredReaderWidth = width;
    };
    if ('ResizeObserver' in window) {
      const observer = new ResizeObserver(handleReaderResize);
      observer.observe($('reader-scroll'));
    } else {
      window.addEventListener('resize', handleReaderResize);
    }
    document.fonts?.addEventListener?.('loadingdone', () => queueReaderRelayout());
    window.addEventListener('pagehide', flushReaderAnchor);
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'hidden') flushReaderAnchor();
    });
    $('reader-scroll').addEventListener('scroll', () => {
      if (scrollRafPending) return;
      scrollRafPending = true;
      requestAnimationFrame(() => {
        scrollRafPending = false;
        syncReaderScrollState(true);
      });
    }, { passive: true });
    initReaderScrubber();

    $('btn-parallel-toggle').addEventListener('click', () => changeParallel(state.secondaryTranslationId, !state.parallelMode));
    $('btn-close-parallel').addEventListener('click', () => changeParallel(state.secondaryTranslationId, false));

    window.addEventListener('popstate', () => { void restoreReaderRouteAtStartup(); });

    // Double-tap immersive & horizontal swipe chapter navigation
    let lastTapTs = 0;
    let touchStartX = 0, touchStartY = 0;
    const readerScroll = $('reader-scroll');
    readerScroll.addEventListener('dblclick', () => {
      if ((prefs.tap==='default'||prefs.child) && state.immersiveDoubleTap) $('app-shell').classList.toggle('is-immersive');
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
      if ((prefs.tap==='default'||prefs.child) && state.immersiveDoubleTap && Math.abs(dx) < 12 && dy < 12 && now - lastTapTs < 280) {
        $('app-shell').classList.toggle('is-immersive');
      }
      lastTapTs = now;
    }, { passive: true });

    $('btn-books-back').addEventListener('click', () => {
      booksStep = booksStep === 'verses' ? 'chapters' : 'books';
      renderBooksGrid();
      $('books-step-title').focus({ preventScroll: true });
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
    $('song-search-input').addEventListener('input', () => renderSongsList());
    $('btn-clear-song-search').addEventListener('click', () => { $('song-search-input').value = ''; renderSongsList(); });
    for (const [id, mode] of [['btn-songs-all','all'],['btn-songs-fav','fav'],['btn-songs-my','my'],['btn-songs-setlists','setlists']]) {
      $(id).addEventListener('click', () => switchSongMode(mode));
    }
    $('btn-random-song').addEventListener('click', () => {
      const pool = songFilterMode === 'my' ? ownSongs()
        : songFilterMode === 'fav' ? songs.filter(s => state.favSongs.includes(s.number)) : songs;
      if (pool.length) openSongModal(pool[Math.floor(Math.random() * pool.length)]);
    });
    $('btn-chords-quick').addEventListener('click', () => { state.showChords = !state.showChords; saveState(); updateChordButtons(); });
    $('btn-add-my-song').addEventListener('click', () => showCustomSongEditor(null));
    $('btn-undo-song-delete').addEventListener('click', undoDeleteSong);
    $('btn-import-song-txt').addEventListener('click', () => $('inp-import-song-txt').click());
    $('inp-import-song-txt').addEventListener('change', async e => {
      const f = e.target.files?.[0];
      if (!f) return;
      e.target.value = '';
      if (f.size > 512 * 1024) { showToast('Файл слишком большой (до 512 КБ)'); return; }
      try {
        const parsed = parseSongFile(await f.text(),f.name);
        if (!$('dlg-add-song').open) return;
        $('inp-custom-song-title').value = parsed.title;
        $('inp-custom-song-subtitle').value = parsed.subtitle;
        $('inp-custom-song-key').value = parsed.key;
        $('inp-custom-song-lyrics').value = parsed.lyrics;
        $('custom-song-status').textContent = parsed.omitted.length
          ? 'Импортировано. Не перенесены команды: ' + parsed.omitted.join(', ') : 'Файл открыт. Проверьте текст перед сохранением.';
      } catch {
        $('custom-song-status').textContent = 'Не удалось прочитать файл.';
      }
    });
    $('btn-copy-custom-song').addEventListener('click', () => {
      const song = state.customSongs.find(item => item.id === editingSongId);
      if (!song) return;
      $('dlg-add-song').close();
      showCustomSongEditor(song,true);
    });
    $('btn-export-custom-song').addEventListener('click', () => downloadSong({
      title:$('inp-custom-song-title').value, subtitle:$('inp-custom-song-subtitle').value,
      key:$('inp-custom-song-key').value, lyrics:$('inp-custom-song-lyrics').value
    }));
    $('btn-delete-custom-song').addEventListener('click', async () => {
      const song = ownSongs().find(item => item.id === editingSongId);
      if (!song) return;
      await deleteCustomSong(song);
      if (!state.customSongs.some(item => item.id === song.id)) {
        $('dlg-add-song').close();
        if (activeSong?.isCustom && activeSong.id === song.id && $('dlg-song').open) $('dlg-song').close();
      }
    });
    $('btn-save-custom-song').addEventListener('click', async () => {
      const title = $('inp-custom-song-title').value.trim();
      const lyrics = $('inp-custom-song-lyrics').value.trim();
      const status = $('custom-song-status');
      if (!title || !lyrics) { status.textContent = 'Введите название и текст.'; return; }
      if (!editingSongId && state.customSongs.length >= 200) { status.textContent = 'Достигнут предел: 200 песен.'; return; }
      const updated = {
        id:editingSongId || productId(), title:title.slice(0,140), lyrics:lyrics.slice(0,16000),
        subtitle:$('inp-custom-song-subtitle').value.trim().slice(0,140), key:$('inp-custom-song-key').value.trim().slice(0,24)
      };
      const saved = await saveSongChange(() => {
        state.customSongs = editingSongId
          ? state.customSongs.map(song => song.id === editingSongId ? updated : song)
          : [updated,...state.customSongs];
      });
      if (!saved) { status.textContent = 'Песня не сохранена. Текст остался в форме.'; return; }
      $('dlg-add-song').close();
      if (activeSong?.isCustom && activeSong.id === updated.id) openSongModal({ ...updated,isCustom:true },currentSetEntry);
      renderSongsList(songRef({ ...updated,isCustom:true }));
      showToast(editingSongId ? 'Песня обновлена' : 'Песня добавлена');
    });
    $('dlg-add-song').addEventListener('close', () => {
      if (songFilterMode === 'my') (lastDeletedSong ? $('btn-undo-song-delete') : findSongFocus('custom:' + editingSongId))
        ?.focus({ preventScroll: true });
    });
    $('setlist-create-form').addEventListener('submit',async e => {
      e.preventDefault();
      const input = $('setlist-name-input');
      const name = input.value.trim().slice(0,120);
      if (!name || setlists().length >= 100) { showToast(name ? 'Достигнут предел: 100 подборок' : 'Введите название подборки'); return; }
      const list = { id:productId(), name, favorite:false, entries:[] };
      if (!await saveSongChange(() => { state.worshipSetlists = [...setlists(),list]; state.activeWorshipSetlistId = list.id; })) return;
      input.value = '';
      renderSongsList();
      $('setlists-select').focus();
    });
    $('setlists-select').addEventListener('change',async e => {
      await saveSongChange(() => { state.activeWorshipSetlistId = e.target.value; });
      renderSetlists();
    });
    $('btn-setlist-favorite').addEventListener('click',async () => {
      const list = activeSetlist();
      if (list && await updateSetlist(list.id,item => ({ ...item, favorite:!item.favorite }))) renderSetlists();
    });
    $('btn-setlist-rename').addEventListener('click',async () => {
      const list = activeSetlist();
      if (!list) return;
      const name = prompt('Название подборки',list.name)?.trim().slice(0,120);
      if (name && name !== list.name && await updateSetlist(list.id,item => ({ ...item,name }))) renderSetlists();
    });
    $('btn-setlist-delete').addEventListener('click',async () => {
      const list = activeSetlist();
      if (!list || !confirm('Удалить подборку «' + list.name + '»? Сами песни останутся.')) return;
      if (!await saveSongChange(() => {
        state.worshipSetlists = setlists().filter(item => item.id !== list.id);
        state.activeWorshipSetlistId = state.worshipSetlists[0]?.id || null;
      })) return;
      renderSongsList();
      $('setlist-name-input').focus();
    });
    $('btn-setlist-start').addEventListener('click',() => {
      const list = activeSetlist();
      const entry = list?.entries.find(e => songByRef(e.songId));
      if (entry) openSongModal(songByRef(entry.songId), { listId:list.id, entryId:entry.id });
    });
    $('btn-song-add-set').addEventListener('click',async () => {
      if (!activeSong) return;
      if (!setlists().length) {
        $('dlg-song').close();
        switchSongMode('setlists');
        $('setlist-name-input').focus();
        return;
      }
      const list = setlists().find(item => item.id === $('song-setlist-select').value);
      if (!list) return;
      if (list.entries.length >= 200) { showToast('В подборке уже 200 песен'); return; }
      const entry = { id:productId(),songId:songRef(activeSong),transpose:activeSongTranspose };
      if (!await updateSetlist(list.id,item => ({ ...item, entries:[...item.entries,entry] }))) return;
      currentSetEntry = { listId:list.id, entryId:entry.id };
      renderSongsList();
      updateSongSetlistControls();
      showToast('Песня добавлена в подборку');
    });
    $('btn-song-next-set').addEventListener('click',() => {
      const list = currentSetEntry && setlists().find(item => item.id === currentSetEntry.listId);
      const next = list && nextSetEntry(list.entries,currentSetEntry.entryId,songByRef);
      if (next) openSongModal(songByRef(next.songId), { listId:list.id, entryId:next.id });
    });
    $('btn-song-edit-current').addEventListener('click',() => {
      if (activeSong?.isCustom) showCustomSongEditor(activeSong);
    });

    // Song modal controls
    $('btn-song-fav').addEventListener('click', () => { if (activeSong && !activeSong.isCustom) toggleFavSong(activeSong.number); });
    $('btn-song-chords').addEventListener('click', () => { state.showChords = !state.showChords; saveState(); updateChordButtons(); });
    $('btn-tr-minus').addEventListener('click', () => setSongTranspose(-1));
    $('btn-tr-plus').addEventListener('click', () => setSongTranspose(1));
    $('btn-song-autoscroll').addEventListener('click', toggleAutoScroll);
    $('btn-sfont-minus').addEventListener('click', () => { state.songFontSize = Math.max(13, state.songFontSize - 1); saveState(); applyAppearance(); });
    $('btn-sfont-plus').addEventListener('click', () => { state.songFontSize = Math.min(24, state.songFontSize + 1); saveState(); applyAppearance(); });

    // Menu sheet trigger & Calendar
    $('btn-open-menu-sheet').addEventListener('click', openMenuSheet);
    for (const btn of document.querySelectorAll('[data-search-scope]')) {
      btn.addEventListener('click', () => {
        searchScope = btn.dataset.searchScope;
        for (const b of document.querySelectorAll('[data-search-scope]')) {
          b.classList.toggle('is-selected', b === btn);
          b.setAttribute('aria-pressed', String(b === btn));
        }
        runBibleSearch();
      });
    }
    $('bible-search-input').addEventListener('input', () => { clearTimeout(searchTimer); searchTimer = setTimeout(runBibleSearch, 180); });
    $('btn-clear-bible-search').addEventListener('click', () => { $('bible-search-input').value = ''; runBibleSearch(); });

    $('btn-cal-prev').addEventListener('click', () => { calMonth--; if (calMonth < 0) { calMonth = 11; calYear--; } renderStreakCalendar(); });
    $('btn-cal-next').addEventListener('click', () => { calMonth++; if (calMonth > 11) { calMonth = 0; calYear++; } renderStreakCalendar(); });

    $('btn-daily-open').addEventListener('click', () => { if (dailyVerseCtx) openEditionLocation(dailyVerseCtx.edition, dailyVerseCtx.book.nr, dailyVerseCtx.chIdx, dailyVerseCtx.vIdx); });
    $('btn-daily-card').addEventListener('click', () => { if (dailyVerseCtx) shareQuoteCard(dailyVerseCtx.text, dailyVerseCtx.ref, dailyVerseCtx.edition); });
    $('btn-daily-random').addEventListener('click', () => updateDailyVerse(Math.floor(Math.random() * 10000)));
    $('btn-daily-share').addEventListener('click', () => {
      if (dailyVerseCtx) shareText(quoteTextAlternative(dailyVerseCtx.text,
        [dailyVerseCtx.ref, editionTitle(dailyVerseCtx.edition)].filter(Boolean).join(' · ')), dailyVerseCtx.ref);
    });

    // Verse modal actions
    for (const dot of document.querySelectorAll('#dlg-hl-dots .hl-dot')) {
      dot.addEventListener('click', async () => {
        if (!activeVerseCtx || dot.disabled) return;
        const target=activeVerseCtx;
        const color=dot.dataset.hl;
        if (color) state.highlights[target.key]=color;
        else delete state.highlights[target.key];
        dot.disabled=true;
        const saved=await saveState();
        dot.disabled=false;
        if (!saved) return;
        if (activeVerseCtx===target) syncHighlightDots(state.highlights[target.key]||'');
        renderChapter(null, getActiveChapterScrollOffset());
        showToast(color ? 'Стих выделен' : 'Выделение снято');
      });
    }
    $('btn-verse-bookmark').addEventListener('click', async () => {
      if (!activeVerseCtx || $('btn-verse-bookmark').disabled) return;
      const target=activeVerseCtx;
      const removing=Boolean(state.bookmarks[target.key]);
      if (removing) delete state.bookmarks[target.key];
      else state.bookmarks[target.key]={
        bookNr:target.book.nr,chIdx:target.chIdx,vIdx:target.vIdx,translationId:target.edition,
        ref:target.ref,text:target.text
      };
      $('btn-verse-bookmark').disabled=true;
      const saved=await saveState();
      $('btn-verse-bookmark').disabled=false;
      if (!saved) return;
      renderChapter(null, getActiveChapterScrollOffset());
      if (activeVerseCtx===target) $('dlg-verse').close();
      showToast(removing ? 'Закладка удалена' : 'Добавлено в закладки');
    });
    $('btn-verse-card').addEventListener('click', () => { if (activeVerseCtx) shareQuoteCard(activeVerseCtx.text, activeVerseCtx.ref, activeVerseCtx.edition); });
    $('btn-verse-compare').addEventListener('click', showVerseComparison);
    $('btn-verse-xrefs').addEventListener('click', showVerseCrossRefs);
    $('btn-verse-copy').addEventListener('click', () => {
      if (activeVerseCtx) copyReadingText(quoteTextAlternative(activeVerseCtx.text,
        [activeVerseCtx.ref, editionTitle(activeVerseCtx.edition)].filter(Boolean).join(' · ')), 'verse-action-status');
    });
    $('btn-verse-share').addEventListener('click', () => {
      if (activeVerseCtx) shareText(quoteTextAlternative(activeVerseCtx.text,
        [activeVerseCtx.ref, editionTitle(activeVerseCtx.edition)].filter(Boolean).join(' · ')), activeVerseCtx.ref, 'verse-action-status');
    });
    $('btn-verse-link')?.addEventListener('click', async () => {
      const ctx = activeVerseCtx;
      if (!ctx) return;
      const href = routeUrl(window.location.href, { edition: ctx.edition, bookNr: ctx.book.nr,
        chIdx: ctx.chIdx, vIdx: ctx.vIdx });
      await copyReadingText(href, 'verse-action-status');
    });
    $('btn-verse-share-2').addEventListener('click', async () => {
      const ctx = activeVerseCtx;
      if (!ctx || !ctx.text) return;
      const m1 = TRANSLATIONS.find((t) => t.id === ctx.edition);
      const m2 = TRANSLATIONS.find((t) => t.id === state.secondaryTranslationId && t.id !== ctx.edition) ||
        TRANSLATIONS.find(t => t.id !== ctx.edition);
      try {
        const matches = comparisonRows(ctx, m2.id, await loadBible(m2.id)).filter(match => match.text);
        if (ctx !== activeVerseCtx || !$('dlg-verse').open) return;
        if (!matches.length) { showToast('Нет точно сопоставленного стиха во втором переводе.'); return; }
        const msg = [`${m1.short} • ${ctx.ref}\n${ctx.text}`,
          ...matches.map(m => `${m2.short} • ${m.ref}\n${m.text}`)].join('\n\n');
        shareText(msg);
      } catch { showToast('Скачайте второй перевод в настройках.'); }
    });
    $('btn-verse-save-note').addEventListener('click', async () => {
      if (!activeVerseCtx || $('btn-verse-save-note').disabled) return;
      const target=activeVerseCtx;
      const val=$('dlg-verse-note').value.trim().slice(0,4000);
      if (val) state.notes[target.key]={
        bookNr:target.book.nr,chIdx:target.chIdx,vIdx:target.vIdx,translationId:target.edition,
        ref:target.ref,text:target.text,note:val
      };
      else delete state.notes[target.key];
      $('btn-verse-save-note').disabled=true;
      const saved=await saveState();
      $('btn-verse-save-note').disabled=false;
      if (!saved) return;
      renderChapter(null, getActiveChapterScrollOffset());
      if (activeVerseCtx===target) $('dlg-verse').close();
      showToast(val ? 'Заметка сохранена' : 'Заметка удалена');
    });

    // Settings Hub back button (preserves hub scroll position!)
    $('btn-settings-back').addEventListener('click', () => {
      const previousPanel = activeSettingsPanel;
      activeSettingsPanel = null;
      renderSettingsHub();
      requestAnimationFrame(() => {
        $('menu-scroll').scrollTop = settingsHubScrollTop;
        $('settings-hub').querySelector('[data-settings-panel="' + previousPanel + '"]')?.focus({ preventScroll: true });
      });
    });

    $('btn-reset-text').addEventListener('click', () => {
      if (!confirm('Вернуть обычный размер, шрифт и отступы? Заметки и закладки не изменятся.')) return;
      for (const key of ['fontFamily', 'fontSize', 'lineHeight', 'fontWeight', 'textAlign', 'marginSize', 'verseSpacing', 'letterSpacing', 'verseNumStyle', 'firstLineIndent', 'showBrackets']) state[key] = DEFAULT_STATE[key];
      saveState();
      applyAppearance();
      if (currentBible) renderChapter(null, getActiveChapterScrollOffset());
      showToast('Обычный вид текста вернулся');
    });

    $('chk-aurora').addEventListener('change', (e) => { state.aurora = e.target.checked; saveState(); applyAppearance(); });
    $('chk-custom-theme').addEventListener('change', (e) => { state.customThemeEnabled = e.target.checked; saveState(); applyAppearance(); });
    $('clr-custom-bg').addEventListener('input', (e) => { state.customBg = e.target.value; saveState(); applyAppearance(); });
    $('clr-custom-text').addEventListener('input', (e) => { state.customText = e.target.value; saveState(); applyAppearance(); });
    $('clr-custom-accent').addEventListener('input', (e) => { state.customAccent = e.target.value; saveState(); applyAppearance(); });
    $('rng-font-size').addEventListener('input', (e) => { state.fontSize = Number(e.target.value); saveState(); applyAppearance(); });
    $('rng-line-height').addEventListener('input', (e) => { state.lineHeight = Number(e.target.value); saveState(); applyAppearance(); });
    $('chk-first-indent').addEventListener('change', (e) => { state.firstLineIndent = e.target.checked; saveState(); applyAppearance(); });
    $('chk-brackets').addEventListener('change', (e) => { state.showBrackets = e.target.checked; saveState(); renderChapter(null, getActiveChapterScrollOffset()); updateDailyVerse(); });
    $('chk-immersive-tap').addEventListener('change', (e) => { state.immersiveDoubleTap = e.target.checked; saveState(); });
    initEffects($('bottom-nav'));
    $('btn-snow').addEventListener('click', () => setSnow(!state.snowfall));
    $('chk-snow').addEventListener('change', e => setSnow(e.target.checked));
    narrowScreen.addEventListener?.('change', () => { applyAppearance(); updateHeaderForCurrentLocation(); });
    for (const [id,key] of [['chk-spring','springButtons'],['chk-lens','glassNavigation']]) {
      $(id).addEventListener('change', e => {
        state[key] = e.target.checked;
        document.documentElement.dataset[id==='chk-spring'?'spring':'lens'] = String(state[key]);
        updateLens($('bottom-nav'));
        saveState();
      });
    }
    $('chk-swipe-chapters').addEventListener('change', (e) => { state.swipeChapters = e.target.checked; saveState(); });
    $('chk-song-chords').addEventListener('change', (e) => { state.showChords = e.target.checked; saveState(); updateChordButtons(); });
    $('rng-tts-rate').addEventListener('input', (e) => { state.ttsRate = Number(e.target.value); saveState(); syncSettingsControls(); });
    $('rng-song-speed').addEventListener('input', (e) => { state.songScrollSpeed = Number(e.target.value); saveState(); syncSettingsControls(); });
    bindBackupControls();

    $('btn-ios-how').addEventListener('click', () => $('dlg-ios-help').showModal());
    $('btn-ios-dismiss').addEventListener('click', () => { state.iosBannerDismissed = true; saveState(); $('ios-banner').hidden = true; });
  }

  function downloadJson(json, filename) {
    const blob=new Blob([json],{type:'application/json'});
    const a=document.createElement('a');
    const blobUrl=URL.createObjectURL(blob);
    a.href=blobUrl;
    a.download=filename;
    a.click();
    setTimeout(()=>URL.revokeObjectURL(blobUrl),1000);
  }

  function bindBackupControls() {
    const dialog=$('dlg-import-backup');
    const merge=$('btn-merge-backup');
    const replace=$('btn-replace-backup');
    let staged;
    for(const button of ['send-file','save-file']) $(button).addEventListener('click',async ()=>{
      try {
        const json=JSON.stringify(toPhone(state,{saved:$('send-saved').checked,
          music:$('send-music').checked,sermons:$('send-sermons').checked}));
        const name='Bible-'+localIsoDate()+'.json';
        const file=new File([json],name,{type:'application/json'});
        if(file.size>MAX_BACKUP_BYTES) throw Error('Больше 8 МБ. Передайте разделы по отдельности.');
        if(button==='send-file' && navigator.canShare?.({files:[file]})) await navigator.share({files:[file]});
        else {
          downloadJson(json,name);
          showToast('Передайте сохранённый файл на другое устройство');
        }
      } catch(e) { if(e.name!=='AbortError') showToast(e.message||'Не удалось передать файл'); }
    });
    $('btn-export-backup').addEventListener('click',async ()=>{
      await writeQueue;
      if (!confirm('Копия содержит заметки, конспекты и историю чтения без шифрования. Сохранить файл?')) return;
      const json=JSON.stringify({format:'synodal-bible-backup',version:SCHEMA_VERSION,data:persisted?.state||state});
      if (new Blob([json]).size>MAX_BACKUP_BYTES) { showToast('Копия превышает 8 МБ и не подходит для восстановления.'); return; }
      downloadJson(json,`synodal-bible-backup-${localIsoDate()}.json`);
      showToast('Скачивание копии начато');
    });
    $('inp-import-backup').addEventListener('change',async e=>{
      const file=e.target.files?.[0];
      e.target.value='';
      if (!file) return;
      if (file.size>MAX_BACKUP_BYTES) { showToast('Файл больше 8 МБ отклонён'); return; }
      try {
        const raw=JSON.parse(await file.text());
        const portable=raw?.version===3 && Array.isArray(raw.notes);
        const imported=decodeBackup(portable?fromPhone(raw):raw,DEFAULT_STATE,stateEnums);
        replace.hidden=portable;
        await writeQueue;
        const latest=await stateStore.read();
        if (!latest) throw Error();
        integrateState(latest);
        staged={imported,portable,epoch:latest.epoch,rev:latest.rev};
        $('backup-summary').textContent=`В копии: заметок — ${Object.keys(imported.notes).length}; закладок — ${Object.keys(imported.bookmarks).length}; выделений — ${Object.keys(imported.highlights).length}, проповедей — ${imported.sermonNotes.length+(imported.sermonDrafts?.length||0)}, своих песен — ${imported.customSongs.length}, подборок — ${imported.worshipSetlists?.length||0}, избранных песен — ${imported.favSongs.length}. При объединении текущие записи сохранятся.`;
        dialog.showModal();
      } catch (error) {
        const message=error instanceof SyntaxError ? 'Неверный формат файла' : error.message||'Хранилище недоступно';
        showToast(message);
      }
    });
    dialog.addEventListener('close',()=>{staged=null;});
    for(const [button,mode] of [[merge,'merge'],[replace,'replace']]) button.addEventListener('click',async ()=>{
      if (!staged || merge.disabled || (staged.portable && mode!=='merge')) return;
      const target=staged;
      merge.disabled=replace.disabled=true;
      try {
        await writeQueue;
        const record=await stateStore.importState(target.imported,mode,target.epoch,target.rev);
        integrateState(record,{preserveView:false});
        notifyStateChange();
        location.reload();
      } catch (error) {
        dialog.close();
        showToast(error.message||'Не удалось сохранить копию. Данные не заменены.');
      } finally { merge.disabled=replace.disabled=false; }
    });
    $('btn-undo-import').addEventListener('click',async ()=>{
      await writeQueue;
      if (!persisted?.rollback || !confirm('Вернуться к данным до последнего импорта? Изменения после импорта будут удалены.')) return;
      try {
        integrateState(await stateStore.undo(persisted.epoch,persisted.rev),{preserveView:false});
        notifyStateChange();
        location.reload();
      } catch (error) { showToast(error.message||'Не удалось восстановить данные'); }
    });
    $('btn-forget-import').addEventListener('click',async ()=>{
      if (!confirm('Удалить копию для отмены импорта? Текущие записи сохранятся.')) return;
      try {
        await writeQueue;
        integrateState(await stateStore.forgetRollback(persisted.epoch));
        notifyStateChange();
        showToast('Копия для отката удалена');
      } catch { showToast('Не удалось удалить копию для отката'); }
    });
    $('btn-export-recovery').addEventListener('click',()=>{
      if (!persisted?.recovery || !confirm('Исходные данные могут содержать личные записи и не зашифрованы. Сохранить файл?')) return;
      downloadJson(persisted.recovery,`synodal-bible-legacy-${localIsoDate()}.json`);
    });
    $('btn-forget-recovery').addEventListener('click',async ()=>{
      if (!confirm('Удалить исходную копию повреждённых записей? Восстановленные записи сохранятся.')) return;
      try {
        await writeQueue;
        integrateState(await stateStore.forgetRecovery(persisted.epoch));
        notifyStateChange();
        showToast('Исходная копия удалена');
      } catch { showToast('Не удалось удалить исходную копию'); }
    });
  }

  async function init() {
    await loadState();
    pickedBookNr=state.bookNr;
    pickedChapterIdx=state.chapterIdx;
    initDialogFallbacks();
    bindEvents();
    applyAppearance();
    updateSpeechOptions();

    const isIos = /iPhone|iPad|iPod/i.test(navigator.userAgent);
    const isStandalone = window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;
    if (isIos && !isStandalone && !state.iosBannerDismissed) $('ios-banner').hidden = false;

    document.documentElement.classList.toggle('kids-reading',prefs.child);
    initOfflinePackages();

    const availableTranslations = [...new Set([state.translationId, ...TRANSLATIONS.map(t => t.id)])];
    for (const id of availableTranslations) {
      try {
        currentBible = await loadBible(id);
        state.translationId = id;
        break;
      } catch { /* Another edition might be available offline. */ }
    }
    if (!currentBible) {
      const unavailable = document.createElement('p');
      unavailable.className = 'card-desc';
      unavailable.textContent = 'Нет доступного перевода. Подключитесь к сети или скачайте перевод в настройках.';
      $('verses-list').replaceChildren(unavailable);
    }
    if (state.parallelMode) {
      try { secondaryBible = await loadBible(state.secondaryTranslationId); }
      catch { state.parallelMode = false; }
    }
    if (!await restoreReaderRouteAtStartup()) {
      recordTodayStreak();
      renderInitialChapter();
    }
    renderBooksGrid();
    updateDailyVerse();
    renderPlans();

    const route=new URL(location.href).searchParams.get('quick');
    if(!prefs.child && ['saved','search','plans'].includes(route)){
      switchTab('menu');openMenuSubview(route);
      history.replaceState(null,'',location.pathname);
    } else if((prefs.start||prefs.child) && !document.querySelector('dialog[open]') && !location.hash) toolsPanel('home');
    try {
      const sResp = await fetch('data/songs.json');
      if (sResp.ok) { songs = await sResp.json(); renderSongsList(); }
    } catch { /* songs unavailable */ }
  }

  init();
})();
