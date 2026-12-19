const EDITIONS = new Set(['synodal', 'rbo', 'nrt', 'crtb']);
export const POSITION_RATIO = 0.34;

export function makeReaderPosition(translationId, bookNr, chIdx, vIdx, viewportRatio = POSITION_RATIO) {
  if (!EDITIONS.has(translationId) || !Number.isInteger(bookNr) || bookNr < 1 || bookNr > 66 ||
      !Number.isInteger(chIdx) || chIdx < 0 || chIdx > 150 ||
      !Number.isInteger(vIdx) || vIdx < 0 || vIdx > 999 ||
      !Number.isFinite(viewportRatio)) return null;
  return { translationId, bookNr, chIdx, vIdx, viewportRatio: Math.max(0, Math.min(1, viewportRatio)) };
}

export function checkedReaderPosition(value, translationId, bible) {
  if (!value || value.translationId !== translationId) return null;
  const checkpoint = makeReaderPosition(value.translationId, value.bookNr, value.chIdx, value.vIdx, value.viewportRatio);
  if (!checkpoint) return null;
  const book = bible?.books.find(entry => entry.nr === checkpoint.bookNr);
  return typeof book?.chapters?.[checkpoint.chIdx]?.[checkpoint.vIdx] === 'string' ? checkpoint : null;
}

export function sameReaderPosition(a, b) {
  return a === b || Boolean(a && b && a.translationId === b.translationId && a.bookNr === b.bookNr &&
    a.chIdx === b.chIdx && a.vIdx === b.vIdx && Math.abs(a.viewportRatio - b.viewportRatio) < 0.025);
}

export function targetScrollTop(scrollTop, scrollerTop, viewportHeight, verseTop, viewportRatio) {
  if (![scrollTop, scrollerTop, viewportHeight, verseTop, viewportRatio].every(Number.isFinite) || viewportHeight < 1) return null;
  return Math.max(0, Math.round(scrollTop + verseTop - scrollerTop - viewportHeight * viewportRatio));
}

export function speechVoices(voices) {
  if (!Array.isArray(voices)) return [];
  const found = new Set();
  return voices.filter(voice => {
    if (!voice || !/^ru(?:-|_|$)/i.test(voice.lang || '') || typeof voice.voiceURI !== 'string' ||
      !voice.voiceURI || voice.voiceURI.length > 320 || found.has(voice.voiceURI)) return false;
    found.add(voice.voiceURI);
    return true;
  }).sort((a, b) => Number(b.localService === true) - Number(a.localService === true) ||
    Number(b.default === true) - Number(a.default === true) || a.name.localeCompare(b.name, 'ru'));
}

export function chooseSpeechVoice(voices, preferredURI, online) {
  const available = speechVoices(voices);
  const preferred = available.find(voice => voice.voiceURI === preferredURI);
  if (preferred && (preferred.localService === true || online !== false)) return preferred;
  return available.find(voice => voice.localService === true) || null;
}

export function isSpokenVerse(text) {
  const plain = typeof text === 'string' ? text.replace(/\s+/g, ' ').trim() : '';
  return Boolean(plain && !/^(?:\[|\()?\s*(?:(?:этот\s+)?стих\s+(?:объедин[её]н|опущен)|\d+\s*(?:[–-]\s*\d+)?[.:]?\s*стих\s+(?:опущен|объедин[её]н))/i.test(plain));
}

export function moveSpeechCursor(bible, checkpoint, direction, { autoNext = false, accept = isSpokenVerse } = {}) {
  const books = bible?.books || [];
  const bookIndex = books.findIndex(book => book.nr === checkpoint?.bookNr);
  if (bookIndex === -1 || ![0, 1, -1].includes(direction)) return null;
  let bi = bookIndex;
  let ci = checkpoint.chIdx;
  let vi = checkpoint.vIdx + direction;
  const step = direction === -1 ? -1 : 1;
  while (bi >= 0 && bi < books.length) {
    const chapters = books[bi].chapters;
    if (ci >= chapters.length || ci < 0) {
      if (!autoNext) return null;
      bi += step;
      if (bi < 0 || bi >= books.length) return null;
      ci = step > 0 ? 0 : books[bi].chapters.length - 1;
      vi = step > 0 ? 0 : books[bi].chapters[ci].length - 1;
      continue;
    }
    const verses = chapters[ci];
    if (vi < 0 || vi >= verses.length) {
      if (!autoNext) return null;
      ci += step;
      vi = step > 0 ? 0 : (chapters[ci]?.length ?? 0) - 1;
      continue;
    }
    if (accept(verses[vi], books[bi].nr, ci, vi)) {
      return makeReaderPosition(checkpoint.translationId, books[bi].nr, ci, vi);
    }
    vi += step;
  }
  return null;
}
