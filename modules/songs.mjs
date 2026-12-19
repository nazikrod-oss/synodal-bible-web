const SHARP = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'B', 'H'];
const GERMAN = {C:0,'C#':1,Db:1,D:2,'D#':3,Eb:3,E:4,Fb:4,'E#':5,F:5,'F#':6,Gb:6,G:7,'G#':8,Ab:8,A:9,'A#':10,Bb:10,B:10,H:11,'B#':0,'H#':0,Hb:10,Cb:11};
const chordPattern = /^([(]?)([A-H])([#b♯♭]?)([^/]*?)(?:\/([A-H])([#b♯♭]?)(.*))?$/;
const chordDirective = /^\s*\{([_a-z]+)(?::\s*(.*?))?\}\s*$/i;

function transformChord(chord, transform) {
  const parts = chord.match(chordPattern);
  if (!parts) return chord;
  const [, paren, base, acc, suffix, bass, bassAcc, end] = parts;
  const note = (letter, accidental) => transform(letter + (accidental || '').replace('♯','#').replace('♭','b'));
  return paren + note(base, acc) + suffix + (bass ? '/' + note(bass, bassAcc) + end : '');
}

export function transposeChord(chord, semitones) {
  if (!Number.isInteger(semitones) || !semitones) return chord;
  return transformChord(chord, note => {
    const key = GERMAN[note];
    return key == null ? note : SHARP[((key + semitones) % 12 + 12) % 12];
  });
}
const toGerman = note => note === 'B' ? 'H' : note === 'Bb' ? 'B' : note === 'B#' ? 'C' : note;
const toInternational = note => note === 'H' ? 'B' : note === 'B' ? 'Bb' : note === 'H#' ? 'C' : note === 'Hb' ? 'Bb' : note;
const mapChords = (text, fn) => text.replace(/\[([^\]]+)\]/g, (_, chord) => '[' + transformChord(chord, fn) + ']');

const SECTION_START = {
  soc:'Припев:', start_of_chorus:'Припев:', sov:'Куплет:', start_of_verse:'Куплет:',
  sob:'Мост:', start_of_bridge:'Мост:', sot:'Табулатура:', start_of_tab:'Табулатура:'
};

export function parseSongFile(text, fileName) {
  const raw = String(text).replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n');
  const fallbackTitle = String(fileName || '').replace(/\.[^.]+$/, '');
  const chordPro = /\.(?:cho|chopro|chordpro|pro)$/i.test(fileName) || raw.split('\n').some(line => chordDirective.test(line));
  if (!chordPro) return { title: fallbackTitle.slice(0,140), subtitle: '', key: '', lyrics: raw.slice(0,16000), omitted: [] };
  const data = { title: fallbackTitle, subtitle: '', key: '', lyrics: '', omitted: [] };
  const lines = [];
  for (const line of raw.split('\n')) {
    if (line.trimStart().startsWith('#')) continue; // ChordPro file comments, not song sections.
    const tag = line.match(chordDirective);
    if (!tag) { lines.push(mapChords(line, toGerman)); continue; }
    const name = tag[1].toLowerCase(), value = tag[2]?.trim() || '';
    if (name === 't' || name === 'title') data.title = value || data.title;
    else if (['st','subtitle','artist'].includes(name)) data.subtitle ||= value;
    else if (name === 'key') data.key = transformChord(value, toGerman);
    else if (['c','ci','cb','comment','comment_italic','comment_box'].includes(name)) {
      if (value) lines.push(value.endsWith(':') ? value : value + ':');
    } else if (name in SECTION_START) lines.push(value ? value + ':' : SECTION_START[name]);
    else if (name !== 'eoc' && name !== 'eov' && name !== 'eob' && name !== 'eot' && !name.startsWith('end_of_')) {
      data.omitted.push(name);
    }
  }
  return { title: data.title.slice(0,140), subtitle: data.subtitle.slice(0,140), key: data.key.slice(0,24),
    lyrics: lines.join('\n').trim().slice(0,16000), omitted: [...new Set(data.omitted)] };
}

export function serializeChordPro(song) {
  const field = s => String(s || '').replace(/[\r\n{}]/g, ' ').trim();
  const head = ['{title: ' + (field(song.title) || 'Песня') + '}'];
  if (field(song.subtitle)) head.push('{subtitle: ' + field(song.subtitle) + '}');
  if (field(song.key)) head.push('{key: ' + field(transformChord(song.key, toInternational)) + '}');
  const lyrics = mapChords(String(song.lyrics || ''), toInternational);
  return head.join('\n') + '\n\n' + lyrics + '\n';
}

export const songRef = song => song.isCustom ? 'custom:' + song.id : 'catalog:' + song.number;
export function getSongByRef(ref, catalog, custom) {
  if (typeof ref !== 'string') return null;
  if (ref.startsWith('catalog:')) return catalog.find(s => 'catalog:' + s.number === ref) || null;
  if (ref.startsWith('custom:')) {
    const song = custom.find(s => 'custom:' + s.id === ref);
    return song ? { ...song, isCustom: true } : null;
  }
  return null;
}

export function moveSetEntry(entries, entryId, delta) {
  const idx = entries.findIndex(e => e.id === entryId);
  const to = idx + delta;
  if (idx < 0 || !Number.isInteger(delta) || to < 0 || to >= entries.length) return entries;
  const copy = entries.slice();
  const [entry] = copy.splice(idx,1);
  copy.splice(to,0,entry);
  return copy;
}

export function nextSetEntry(entries, entryId, hasSong) {
  const idx = entries.findIndex(e => e.id === entryId);
  return idx < 0 ? null : entries.slice(idx + 1).find(e => hasSong(e.songId)) || null;
}
