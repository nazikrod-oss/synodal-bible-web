export const DICTIONARY_GROUPS = Object.freeze(['Люди', 'Места', 'События', 'Термины']);
export const normalizeStudyText = text => String(text ?? '').toLocaleLowerCase('ru').replace(/ё/g, 'е')
  .replace(/[^\p{L}\p{N}:]+/gu, ' ').trim();

export function searchDictionary(entries, rawQuery, group = '') {
  const tokens = normalizeStudyText(rawQuery).split(' ').filter(Boolean);
  return entries.filter(entry => {
    if (group && entry.group !== group) return false;
    const search = normalizeStudyText([entry.title, entry.body, entry.ref, ...(entry.aliases || [])].join(' '));
    return tokens.every(token => search.includes(token));
  });
}

export function dictionaryReference(raw) {
  const parts = typeof raw === 'string' && raw.match(/^(\d+):(\d+):(\d+)$/);
  if (!parts) return null;
  const [bookNr, c, v] = parts.slice(1).map(Number);
  if (bookNr < 1 || bookNr > 66 || c < 1 || c > 151 || v < 1 || v > 200) return null;
  return { bookNr, chapterIndex: c - 1, verseIndex: v - 1 };
}

export const DRAFT_TITLE_LIMIT = 200;
export const DRAFT_BODY_LIMIT = 20000;
export const POINT_LIMIT = 1000;
export const COLLECTION_LIMIT = 200;

export function makeSermon(id, now = Date.now()) {
  return { id, createdAt: now, updatedAt: now, title: '', userNotes: '', points: [], passages: [] };
}

function copySermon(note) {
  return { ...note, points: [...(note.points || [])], passages: (note.passages || []).map(p => ({ ...p })) };
}

export function loadSermonWorkspace(state) {
  const drafts = Array.isArray(state.sermonDrafts) ? state.sermonDrafts.map(copySermon) : [];
  const saved = Array.isArray(state.sermonNotes) ? state.sermonNotes.map((n,i) => copySermon({
    ...n, id: n.id || 'legacy-sermon-' + i, updatedAt: n.updatedAt || n.createdAt || 0
  })) : [];
  if (!drafts.length && (state.draftTitle || state.draftBody)) drafts.push({
    ...makeSermon('legacy-draft', 0), title: state.draftTitle || '', userNotes: state.draftBody || ''
  });
  const active = drafts.some(d => d.id === state.activeSermonDraftId) ? state.activeSermonDraftId : drafts[0]?.id || null;
  return { drafts, saved, active };
}

export function updateSermon(workspace, collection, sermon, now = Date.now()) {
  const record = copySermon({ ...sermon, updatedAt: now });
  const prior = workspace[collection];
  const exists = prior.some(s => s.id === record.id);
  const items = exists ? prior.map(s => s.id === record.id ? record : s) : [record, ...prior];
  return { ...workspace, [collection]: items, active: collection === 'drafts' ? record.id : workspace.active };
}

export function deleteSermon(workspace, collection, id) {
  const next = { ...workspace, [collection]: workspace[collection].filter(s => s.id !== id) };
  if (collection === 'drafts' && next.active === id) next.active = next.drafts[0]?.id || null;
  return next;
}

export function archiveSermon(workspace, sermon, now = Date.now()) {
  return updateSermon(deleteSermon(workspace, 'drafts', sermon.id), 'saved', sermon, now);
}

export const hasSermonContent = draft => Boolean(draft.userNotes?.trim() || draft.points?.some(point => point.trim()) || draft.passages?.length);

export function normalizePassage(record) {
  if (!record) return null;
  if (typeof record === 'string' && record.includes('\n')) {
    const [ref, ...text] = record.split('\n');
    return { ref, text: text.join('\n') };
  }
  if (typeof record.ref !== 'string' || typeof record.text !== 'string') return null;
  return { ref: record.ref, text: record.text,
    bookNr: record.bookNr, chapterIndex: record.chapterIndex, verseIndex: record.verseIndex,
    endVerseIndex: record.endVerseIndex, translationId: record.translationId };
}

export function sermonMarkdown(sermon) {
  const oneLine = text => String(text ?? '').trim().replace(/\s+/g,' ');
  const escapeInline = text => oneLine(text).replace(/[\\`*_[\]<>#]/g, '\\$&');
  const sections = ['# ' + escapeInline(sermon.title || 'Проповедь')];
  if (sermon.passages?.length) sections.push('## Места Писания\n\n' + sermon.passages.map(p => {
    const translation = p.translationId ? ' · ' + escapeInline(p.translationId.toUpperCase()) : '';
    return '**' + escapeInline(p.ref) + '**' + translation + '\n\n' +
      String(p.text).split(/\r?\n/).map(line => '> ' + line).join('\n');
  }).join('\n\n'));
  if (sermon.points?.length) sections.push('## Тезисы\n\n' + sermon.points.filter(p => p.trim()).map(p => '- ' + escapeInline(p)).join('\n'));
  if (sermon.userNotes?.trim()) sections.push('## Заметки\n\n' + sermon.userNotes.trim());
  return sections.join('\n\n') + '\n';
}

// Extractive TextRank over sentence similarity. No text leaves the device.
export function suggestPoints(raw, existing = []) {
  const known = new Set(existing.map(normalizeStudyText));
  const candidates = [];
  for (const piece of raw.slice(0,DRAFT_BODY_LIMIT).split(/(?<=[.!?…])\s+|\n+/u)) {
    const text = piece.trim();
    const key = normalizeStudyText(text);
    if (known.has(key) || text.length > POINT_LIMIT || text.length < 16) continue;
    const tokens = new Set(key.match(/[\p{L}]{4,}/gu));
    if (tokens.size < 2) continue;
    known.add(key);
    candidates.push({ text,tokens });
    if (candidates.length === 180) break;
  }
  const weights = candidates.map(({ tokens },i) => candidates.map((other,j) => {
    if (i===j) return 0;
    let shared=0;
    for (const token of tokens) if (other.tokens.has(token)) shared++;
    return shared / Math.sqrt(tokens.size*other.tokens.size);
  }));
  const totals = weights.map(row => row.reduce((sum,n) => sum+n,0) || 1);
  let scores = candidates.map(() => 1);
  for (let k=0;k<12;k++) {
    scores = weights.map(row => .15 + .85*row.reduce((s,w,j) => s+w*scores[j]/totals[j],0));
  }
  return scores.map((_,i)=>i).sort((a,b)=>scores[b]-scores[a]).slice(0,4)
    .sort((a,b)=>a-b).map(i=>candidates[i].text);
}
