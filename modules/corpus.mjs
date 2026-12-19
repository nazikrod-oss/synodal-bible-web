export const EDITIONS = Object.freeze(['synodal', 'rbo', 'nrt', 'crtb']);
export const isEdition = value => EDITIONS.includes(value);
const Bible = new WeakMap();
const brackets = new WeakMap();

export function bookOf(bible, bookNr) {
  if (!bible || !Number.isInteger(bookNr)) return null;
  if (!Bible.has(bible)) Bible.set(bible, new Map(bible.books.map(book => [book.nr, book])));
  return Bible.get(bible).get(bookNr) || null;
}

export function validLocation(bible, bookNr, chIdx, vIdx = null, endIdx = null) {
  if (!Number.isInteger(chIdx) || chIdx < 0) return false;
  const chapter = bookOf(bible, bookNr)?.chapters[chIdx];
  if (!chapter || (endIdx !== null && vIdx === null)) return false;
  return vIdx === null || (Number.isInteger(vIdx) && vIdx >= 0 && vIdx < chapter.length &&
    (endIdx === null || (Number.isInteger(endIdx) && endIdx >= vIdx && endIdx < chapter.length)));
}

export const address = (bookNr, chIdx, vIdx) => [bookNr, chIdx + 1, vIdx + 1];
export const verseId = (edition, bookNr, chIdx, vIdx) => [edition, bookNr, chIdx, vIdx].join(':');
export const legacyVerseId = (bookNr, chIdx, vIdx) => [bookNr, chIdx, vIdx].join(':');
export const isOmitted = text => typeof text === 'string' &&
  /^\[стих объедин[её]н или опущен в данном переводе\]$/iu.test(text.trim());

function removeEditorialMarkup(text) {
  // Bundled footnotes and Psalm titles are metadata, not verse prose or trusted HTML.
  return text.replace(/&lt;(note|title)(?=\s|&gt;)[\s\S]*?&gt;[\s\S]*?&lt;\/\1&gt;/giu, '').trim();
}

function indexBook(book) {
  const chapters = book.chapters.map(chapter => chapter.map(raw => removeEditorialMarkup(raw)));
  const rows = chapters.flat();
  let length = 0;
  const bounds = rows.map(row => {
    const start = length;
    length += row.length + 1;
    return start;
  });
  const marked = [];
  const stack = [];
  rows.forEach((row, i) => {
    if (isOmitted(row)) return; // placeholders are not editorial bracket pairs
    for (const token of row.matchAll(/[\[\]]/g)) {
      const offset = bounds[i] + token.index;
      if (token[0] === '[') stack.push({ offset, line: i });
      else if (stack.length) {
        const open = stack.pop();
        if (i - open.line <= 100) marked.push([open.offset, offset + 1]);
      }
    }
  });
  marked.sort((a, b) => a[0] - b[0]);
  const intervals = [];
  for (const [start, end] of marked) {
    const last = intervals.at(-1);
    if (last && last[1] >= start) last[1] = Math.max(last[1], end);
    else intervals.push([start, end]);
  }
  let interval = 0, line = 0;
  return chapters.map(chapter => chapter.map(row => {
    const start = bounds[line++];
    const stop = start + row.length;
    const out = [];
    let cursor = start;
    while (interval < intervals.length && intervals[interval][1] <= start) interval++;
    let next = interval;
    while (next < intervals.length && intervals[next][0] < stop) {
      const [a, b] = intervals[next++];
      const begin = Math.max(a, start);
      const end = Math.min(b, stop);
      if (cursor < begin) out.push({ text: row.slice(cursor - start, begin - start), insertion: false });
      if (begin < end) out.push({ text: row.slice(begin - start, end - start), insertion: true });
      cursor = end;
    }
    if (cursor < stop) out.push({ text: row.slice(cursor - start), insertion: false });
    return out;
  }));
}

export function verseParts(book, chIdx, vIdx, showBrackets = true) {
  const raw = book?.chapters?.[chIdx]?.[vIdx];
  if (typeof raw !== 'string') return { status: 'unavailable', parts: [], text: '' };
  if (isOmitted(raw)) return { status: 'omitted', parts: [], text: '' };
  if (!brackets.has(book)) brackets.set(book, indexBook(book));
  const parts = brackets.get(book)[chIdx][vIdx];
  const visible = showBrackets ? parts : parts.filter(part => !part.insertion);
  const text = visible.map(part => part.text).join('').replace(/ {2,}/g, ' ').trim();
  return { status: text ? 'text' : 'hidden', parts: visible, text };
}

const normalizeName = value => value.normalize('NFKC').toLowerCase().replace(/ё/g, 'е')
  .replace(/^([1-4])[-\s]*(?:я|е|й)(?=\s|[а-я])/u, '$1')
  .replace(/[^а-я0-9]/g, '');

const EXTRA_NAMES = {
  2: ['эксодус'], 6: ['иешуа навин'], 9: ['1 самуила'], 10: ['2 самуила'],
  11: ['1 царей'], 12: ['2 царей'], 13: ['1 летопись', '1 хроник'], 14: ['2 летопись', '2 хроник'],
  17: ['эсфирь'], 19: ['псалом', 'псалмы', 'псалтырь'], 21: ['экклезиаст', 'екклезиаст'],
  22: ['песнь песней', 'песнь соломона'], 23: ['исайя'], 40: ['матфей'], 41: ['марк'],
  42: ['лука'], 43: ['иоанн'], 44: ['деяния апостолов'], 45: ['римляне'],
  50: ['филиппийцам'], 52: ['1 солунянам'], 53: ['2 солунянам'], 59: ['иаков'],
  62: ['1 послание иоанна'], 63: ['2 послание иоанна'], 64: ['3 послание иоанна'],
  65: ['иуда'], 66: ['апокалипсис', 'откровение иоанна'],
};

export function parseReference(input, bible, abbrevs) {
  // Match a trailing chapter, optional verse and same-chapter verse range.
  const m = input.trim().match(/^(.+?[а-яё])\s*\.?\s*(\d{1,3})(?:(?:\s*[:.]\s*|\s+)(\d{1,3})(?:\s*[-–—]\s*(\d{1,3}))?)?$/iu);
  if (!m || !bible) return null;
  const query = normalizeName(m[1]);
  const pairs = bible.books.map(book => ({
    book,
    aliases: [book.name, book.name.replace(/^(?:от|к)\s+/iu, ''), abbrevs[book.nr] || '',
      ...(EXTRA_NAMES[book.nr] || [])].map(normalizeName).filter(Boolean)
  }));
  const exact = pairs.filter(({ aliases }) => aliases.includes(query));
  const matches = exact.length ? exact : query.length >= 3
    ? pairs.filter(({ aliases }) => aliases.some(alias => alias.startsWith(query))) : [];
  if (matches.length !== 1) return null;
  const book = matches[0].book;
  const chIdx = Number(m[2]) - 1;
  const vIdx = m[3] === undefined ? null : Number(m[3]) - 1;
  const endIdx = m[4] === undefined ? null : Number(m[4]) - 1;
  return validLocation(bible, book.nr, chIdx, vIdx, endIdx) ? { book, chIdx, vIdx, endIdx } : null;
}

export function normalizeSearch(text) {
  return text.normalize('NFKD').toLowerCase().replace(/и\u0306/g, 'й')
    .replace(/\p{M}+/gu, '').replace(/[^а-я0-9]+/g, ' ').trim();
}

// In the reference index Psalms use an alternate chapter/verse scheme.
function psalmToIndex(c, v) {
  if (c === 9 && v > 21) return [[10, v - 21]];
  if (c === 113) return v > 8 ? [[115, v - 8]] : [[114, v]];
  if (c === 114 || c === 115) return [[116, c === 115 ? v + 9 : v]];
  if (c === 147) return [[147, v + 11]];
  if (c >= 10 && c <= 146) return [[c + 1, v]];
  return [[c, v]];
}

function psalmFromIndex(c, v) {
  if (c === 10) return [9, v + 21];
  if (c === 115) return [113, v + 8];
  if (c === 116) return v <= 9 ? [114, v] : [115, v - 9];
  if (c === 147) return v <= 11 ? [146, v] : [147, v - 11];
  if (c >= 11 && c <= 146) return [c - 1, v];
  return [c, v];
}

// Unequal chapter lengths are not evidence of equal verse boundaries. Below are the
// reviewed exceptions. Chapters with unreviewed differences stay unmapped.
const unresolved = new Set([
  '1:20', '1:36', '3:12', '3:14', '6:24', '9:20', '10:17', '13:6',
  '14:35', '19:132', '20:4', '20:13', '20:18', '21:12', '23:38', '47:11',
  '66:12', '66:13',
]);

export function toCanon(edition, [book, c, v]) {
  if (!isEdition(edition) || unresolved.has([book, c].join(':'))) return [];
  let slots = [[c, v]];
  if (book === 19) {
    if (c === 151) return [];
    slots = (edition === 'synodal' && c === 114 && v === 8)
      ? [[116, 8], [116, 9]] : psalmToIndex(c, v);
  } else if (book === 27 && edition === 'synodal') {
    if (c > 12 || (c === 3 && v >= 24 && v <= 90)) return [];
    if (c === 3 && v > 90) slots = [[3, v - 67]];
  } else if (book === 45 && edition === 'synodal' && c === 14 && v >= 24) {
    slots = [[16, v + 1]];
  } else if (book === 4 && c === 13) {
    // All bundled editions place reference-index Num 12:16 at Num 13:1.
    slots = v === 1 ? [[12, 16]] : [[13, v - 1]];
  }
  return slots.map(pair => [book, ...pair].join(':'));
}

export function fromCanon(edition, key, bible) {
  if (!isEdition(edition) || !/^\d{1,2}:\d{1,3}:\d{1,3}$/.test(key)) return null;
  const [book, c, v] = key.split(':').map(Number);
  let coordinates = [c, v];
  if (book === 19) {
    coordinates = psalmFromIndex(c, v);
    if (edition === 'synodal' && c === 116 && v === 9) coordinates = [114, 8];
  } else if (book === 27 && edition === 'synodal' && c === 3 && v >= 24) coordinates = [3, v + 67];
  else if (book === 45 && edition === 'synodal' && c === 16 && v >= 25) coordinates = [14, v - 1];
  else if (book === 4 && c === 12 && v === 16) coordinates = [13, 1];
  else if (book === 4 && c === 13) coordinates = [13, v + 1];
  const [ch, vs] = coordinates;
  if (!validLocation(bible, book, ch - 1, vs - 1) ||
      !toCanon(edition, [book, ch, vs]).includes(key)) return null;
  return [book, ch, vs];
}

// Additional offsets in the bundled reference index, separate from comparison IDs.
// Each row lists [book, comparison chapter, first/last comparison verse, index chapter, first index verse].
const indexSegments = [
  [6, 5, 16, 16, 6, 1], [6, 6, 1, 26, 6, 2],
  [9, 24, 1, 1, 23, 29], [9, 24, 2, 23, 24, 1],
  [18, 39, 31, 35, 40, 1], [18, 40, 1, 19, 40, 6],
  [18, 40, 20, 27, 41, 1], [18, 41, 1, 26, 41, 9],
  [19, 3, 2, 9, 3, 1], [19, 4, 2, 9, 4, 1], [19, 6, 2, 11, 6, 1],
  [19, 19, 2, 15, 19, 1], [19, 22, 2, 32, 22, 1], [19, 42, 2, 12, 42, 1],
  [19, 51, 3, 21, 51, 1], [19, 52, 3, 11, 52, 1], [19, 54, 3, 9, 54, 1], [19, 57, 2, 12, 57, 1],
  [21, 4, 17, 17, 5, 1], [21, 5, 1, 19, 5, 2],
  [23, 3, 20, 25, 3, 21],
  [27, 3, 31, 33, 4, 1], [27, 4, 1, 34, 4, 4],
  [28, 14, 1, 1, 13, 16], [28, 14, 2, 10, 14, 1],
  [32, 2, 1, 1, 1, 17], [32, 2, 2, 11, 2, 1],
  [47, 13, 13, 13, 13, 14],
];
const indexMerged = new Map([
  ['23:3:19', ['23:3:19', '23:3:20']],
  ['47:13:12', ['47:13:12', '47:13:13']],
]);
const indexNoVerse = new Set([
  '19:3:1', '19:4:1', '19:6:1', '19:19:1', '19:22:1', '19:42:1',
  '19:51:1', '19:51:2', '19:52:1', '19:52:2', '19:54:1', '19:54:2', '19:57:1',
]);

function indexKeys(comparisonKey) {
  if (indexNoVerse.has(comparisonKey)) return [];
  if (indexMerged.has(comparisonKey)) return indexMerged.get(comparisonKey);
  const [book, chapter, verse] = comparisonKey.split(':').map(Number);
  const segment = indexSegments.find(([b, c, start, end]) =>
    b === book && c === chapter && verse >= start && verse <= end);
  return segment ? [[book, segment[4], segment[5] + verse - segment[2]].join(':')] : [comparisonKey];
}

export function toCrossReferenceKeys(edition, location) {
  return toCanon(edition, location).flatMap(indexKeys);
}

export function fromCrossReferenceKey(edition, key, bible) {
  if (!/^\d{1,2}:\d{1,3}:\d{1,3}$/.test(key)) return null;
  let comparisonKey = [...indexMerged].find(([, values]) => values.includes(key))?.[0];
  if (!comparisonKey) {
    const [book, chapter, verse] = key.split(':').map(Number);
    const segment = indexSegments.find(([b, c, start, end, indexChapter, first]) =>
      b === book && indexChapter === chapter && verse >= first && verse <= first + end - start);
    comparisonKey = segment ? [book, segment[1], segment[2] + verse - segment[5]].join(':') : key;
  }
  const exact = fromCanon(edition, comparisonKey, bible);
  return exact && toCrossReferenceKeys(edition, exact).includes(key) ? exact : null;
}

export function equivalentVerses(sourceEdition, sourceAddress, targetEdition, targetBible) {
  let matches = sourceEdition === targetEdition
    ? [sourceAddress] : toCanon(sourceEdition, sourceAddress).map(key => fromCanon(targetEdition, key, targetBible)).filter(Boolean);
  matches = [...new Map(matches.map(ref => [ref.join(':'), ref])).values()];
  return matches.map(([nr, c, v]) => {
    const book = bookOf(targetBible, nr);
    const raw = book?.chapters?.[c - 1]?.[v - 1];
    if (typeof raw !== 'string') return null;
    return { book, chIdx: c - 1, vIdx: v - 1, status: isOmitted(raw) ? 'omitted' : 'text' };
  }).filter(Boolean);
}

const fields = ['edition', 'book', 'chapter', 'verse', 'end'];
export function readRoute(url) {
  const params = new URL(url).searchParams;
  if (!fields.some(key => params.has(key))) return { kind: 'none' };
  if (fields.some(key => params.getAll(key).length > 1)) return { kind: 'invalid' };
  const n = key => { const s = params.get(key); return /^\d{1,3}$/.test(s ?? '') ? Number(s) : 0; };
  const edition = params.get('edition'), bookNr = n('book'), chapter = n('chapter');
  const verse = params.has('verse') ? n('verse') : null, end = params.has('end') ? n('end') : null;
  if (!isEdition(edition) || bookNr < 1 || bookNr > 66 || chapter < 1 || chapter > 151 ||
      verse === 0 || (end !== null && (verse === null || end < verse))) return { kind: 'invalid' };
  return { kind: 'verse', edition, bookNr, chIdx: chapter - 1,
    vIdx: verse === null ? null : verse - 1, endIdx: end === null ? null : end - 1 };
}

export function routeUrl(base, route) {
  const url = new URL(base);
  for (const field of fields) url.searchParams.delete(field);
  url.searchParams.set('edition', route.edition);
  url.searchParams.set('book', route.bookNr);
  url.searchParams.set('chapter', route.chIdx + 1);
  if (route.vIdx != null) url.searchParams.set('verse', route.vIdx + 1);
  if (route.endIdx != null) url.searchParams.set('end', route.endIdx + 1);
  url.hash = '';
  return url.href;
}

export function chooseDailyVerse(bible, pool, seed) {
  const usable = pool.filter(([b, c, v]) =>
    validLocation(bible, b, c, v) && verseParts(bookOf(bible, b), c, v, false).status === 'text');
  if (!usable.length) return null;
  const [bookNr, chIdx, vIdx] = usable[Math.abs(seed) % usable.length];
  return { book: bookOf(bible, bookNr), chIdx, vIdx };
}

export function localDaySeed(date) {
  return Math.floor(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86400000);
}

export function createLatestTransaction(load, commit) {
  let generation = 0;
  return {
    cancel() { generation++; },
    async run(config, validate = () => true) {
      const started = ++generation;
      const { primaryId, secondaryId, parallel } = config;
      try {
        const [primary, secondary] = await Promise.all([
          load(primaryId), parallel ? load(secondaryId) : null,
        ]);
        if (started !== generation) return 'stale';
        if (!validate(primary)) return 'invalid';
        commit(config, primary, secondary);
        return 'committed';
      } catch (error) {
        if (started !== generation) return 'stale';
        throw error;
      }
    }
  };
}
