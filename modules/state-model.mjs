export const SCHEMA_VERSION = 1;
export const MAX_BACKUP_BYTES = 8 * 1024 * 1024;
export const ROLLBACK_TTL = 24 * 60 * 60 * 1000;
const editions = new Set(['synodal', 'rbo', 'nrt', 'crtb']);
const forbidden = new Set(['__proto__', 'prototype', 'constructor']);
const maps = new Set(['notes','bookmarks','highlights','savedTags','completedPlanDays','planProgress']);
const lists = new Set(['customSongs','sermonNotes','sermonDrafts','worshipSetlists','favSongs','streakDays']);
const extensions = new Set(['draftTitle','draftBody','history','sermonNotes','sermonDrafts','activeSermonDraftId','planProgress','worshipSetlists','activeWorshipSetlistId','savedTags','readerPosition','ttsVoiceURI','ttsAutoNext']);
const own = (o,k) => Object.hasOwn(o,k);
const equal = (a,b) => a === b || JSON.stringify(a) === JSON.stringify(b);
const object = value => value !== null && typeof value === 'object' && !Array.isArray(value);
const int = (n,low,high) => Number.isInteger(n) && n >= low && n <= high;
const str = (v,max) => typeof v === 'string' && v.length <= max;
const id = v => str(v,240) && v.length > 0 && !forbidden.has(v) && !/[\x00-\x1f]/.test(v);
const text = (v,max) => str(v,max) && !!v.trim();
const color = /^#[\da-f]{6}$/i;
const iso = /^\d{4}-\d{2}-\d{2}$/;
const location = (b,c,v) => int(b,1,66) && int(c,0,150) && int(v,0,199);
const parseVerseKey = k => {
  const match = /^(?:(synodal|rbo|nrt|crtb):)?([1-9]\d?):(0|[1-9]\d{0,2}):(0|[1-9]\d{0,2})$/.exec(k);
  return match && location(+match[2],+match[3],+match[4]) ? [match[1],+match[2],+match[3],+match[4]] : null;
};
const builtinEnums = {
  fontWeight:['REGULAR','MEDIUM'], textAlign:['START','JUSTIFY'], marginSize:['NARROW','NORMAL','WIDE'],
  verseSpacing:['COMPACT','NORMAL','SPACIOUS'], letterSpacing:['TIGHT','NORMAL','RELAXED'],
  verseNumStyle:['CLASSIC','SUPERSCRIPT','SUBTLE','HIDDEN'], chordColor:['BLUE','GOLD','EMERALD','CORAL','ACCENT']
};
const numberRanges = {bookNr:[1,66,true],chapterIdx:[0,150,true],fontSize:[14,30,true],lineHeight:[1.25,2.1],ttsRate:[.7,1.5],songScrollSpeed:[.5,2.5],songFontSize:[13,24,true]};
const timed = v => Number.isFinite(v) && v >= 0;
const stringItems = (v,max,len) => Array.isArray(v) && v.length <= max && v.every(x => text(x,len));
const reference = p => object(p) && str(p.ref,400) && str(p.text,16000) && location(p.bookNr,p.chapterIndex,p.verseIndex)
  && (p.translationId==null || editions.has(p.translationId))
  && (p.endVerseIndex==null || int(p.endVerseIndex,p.verseIndex,199));
const outline = x => object(x) && id(x.id) && str(x.title,200) && str(x.userNotes,20000)
  && (x.createdAt == null || timed(x.createdAt)) && (x.updatedAt == null || timed(x.updatedAt))
  && (x.passages == null || Array.isArray(x.passages) && x.passages.length <= 250 && x.passages.every(reference))
  && (x.points == null || stringItems(x.points,250,4000));
const listEntry = {
  favSongs:x=>int(x,1,1024), streakDays:x=>typeof x==='string' && iso.test(x),
  customSongs:x=>object(x) && id(x.id) && str(x.title,140) && str(x.lyrics,16000)
    && (x.subtitle==null || str(x.subtitle,400)) && (x.key==null || str(x.key,24)),
  sermonNotes:outline, sermonDrafts:outline,
  worshipSetlists:x=>object(x) && id(x.id) && str(x.name,180) && typeof x.favorite==='boolean'
    && Array.isArray(x.entries) && x.entries.length<=500 && x.entries.every(e=>object(e) && id(e.id) && id(e.songId)
      && /^(?:catalog:[1-9]\d{0,3}|custom:.+)$/.test(e.songId) && int(e.transpose,-12,12))
};
const listLimits = {favSongs:1024,streakDays:400,customSongs:8000,sermonNotes:5000,sermonDrafts:5000,worshipSetlists:1000,history:50};
const historyItem = h => object(h) && location(h.bookNr,h.chapterIndex,h.verseIndex)
  && (h.translationId==null || editions.has(h.translationId));
const annotation = (x,k,kind) => {
  if (!object(x) || !str(x.ref,400) || !str(x.text,16000) || kind==='notes' && !str(x.note,4000)) return false;
  const [edition,b,c,v] = k;
  return x.bookNr===b && x.chIdx===c && x.vIdx===v
    && (x.translationId==null || editions.has(x.translationId) && (!edition || x.translationId===edition));
};
const picked = (obj,keys) => Object.fromEntries(keys.filter(k=>own(obj,k)).map(k=>[k,obj[k]]));
const safeOutline = x => {
  const out=picked(x,['id','createdAt','updatedAt','title','userNotes','points']);
  if(x.passages) out.passages = x.passages.map(p => picked(p,['ref','text','bookNr','chapterIndex','verseIndex','endVerseIndex','translationId']));
  return out;
};
const safeListEntry = (field,x) => {
  if (field==='history') return picked(x,['bookNr','chapterIndex','verseIndex','translationId']);
  if (field==='customSongs') return picked(x,['id','title','lyrics','subtitle','key']);
  if (field==='sermonNotes' || field==='sermonDrafts') return safeOutline(x);
  if (field==='worshipSetlists') return {...picked(x,['id','name','favorite']),entries:x.entries.map(e=>picked(e,['id','songId','transpose']))};
  return x;
};
function safeMapEntry(field,key,value) {
  if (field==='planProgress') {
    if (!id(key) || !object(value) || !stringItems(value.completed,2000,240) || !(value.resume == null || id(value.resume))) return;
    if (value.resumeChapter!=null && (typeof value.resumeChapter!=='string' || !/^[1-9]\d?:\d{1,3}$/.test(value.resumeChapter))) return;
    return {completed:[...new Set(value.completed)],resume:value.resume ?? null,
      ...(value.resumeChapter==null?{}:{resumeChapter:value.resumeChapter})};
  }
  if (field==='completedPlanDays') {
    if (!id(key) || !Array.isArray(value) || value.length>2000 || !value.every(n=>int(n,1,2000))) return;
    return [...new Set(value)];
  }
  const verse = parseVerseKey(key);
  if (!verse) return;
  if (field==='highlights') return ['gold','blue','green','rose'].includes(value) ? value : undefined;
  if (field==='savedTags') return stringItems(value,12,40) ? [...new Set(value.map(x=>x.trim()))] : undefined;
  if (!annotation(value,verse,field)) return;
  return picked(value,['bookNr','chIdx','vIdx','ref','text','note','translationId']);
}

export function inspectState(raw, defaults, enums={}) {
  const state = structuredClone(defaults);
  const issues = [];
  if (!object(raw)) return {state,issues:['state']};
  const known = {...builtinEnums,...enums};
  for (const [k,v] of Object.entries(raw)) {
    const bad = () => issues.push(k);
    if (forbidden.has(k) || !own(defaults,k) && !extensions.has(k)) { bad(); continue; }
    if (maps.has(k)) {
      if (!object(v)) { bad(); continue; }
      const accepted={};
      const entries=Object.entries(v);
      if (entries.length>100000) bad();
      for (const [key,value] of entries.slice(0,100000)) {
        const cleaned = safeMapEntry(k,key,value);
        if (cleaned===undefined || forbidden.has(key)) issues.push(k);
        else accepted[key]=cleaned;
      }
      state[k]=accepted;
    } else if (lists.has(k) || k==='history') {
      if (!Array.isArray(v)) { bad(); continue; }
      if (v.length>listLimits[k]) bad();
      const test=k==='history' ? historyItem : listEntry[k];
      const seen=new Set(), accepted=[];
      for (const item of k==='streakDays' ? v.slice(-listLimits[k]) : v.slice(0,listLimits[k])) {
        if (!test(item)) { bad(); continue; }
        const key=listKey(k,item);
        if (seen.has(key)) { bad(); continue; }
        seen.add(key);
        accepted.push(safeListEntry(k,item));
      }
      state[k]=accepted;
    } else if (own(numberRanges,k)) {
      const [min,max,integer]=numberRanges[k];
      if (!Number.isFinite(v)||v<min||v>max||integer&&!Number.isInteger(v)) bad(); else state[k]=v;
    } else if (k==='translationId'||k==='secondaryTranslationId') {
      if (editions.has(v)) state[k]=v; else bad();
    } else if (k.startsWith('custom') && ['customBg','customText','customAccent'].includes(k)) {
      if (typeof v==='string' && color.test(v)) state[k]=v; else bad();
    } else if (k==='pinnedTabs') {
      if (!Array.isArray(v)||v.length<1||v.length>3||new Set(v).size!==v.length||!v.every(t=>enums.pinnedTabs?.includes(t))) bad(); else state[k]=[...v];
    } else if (own(known,k)) {
      if (known[k].includes(v)) state[k]=v; else bad();
    } else if (k==='readerPosition') {
      if(v===null) state[k]=null;
      else if (object(v) && editions.has(v.translationId) && int(v.bookNr,1,66) && int(v.chIdx,0,150)
        && int(v.vIdx,0,999) && Number.isFinite(v.viewportRatio) && v.viewportRatio>=0 && v.viewportRatio<=1) {
        state[k]=picked(v,['translationId','bookNr','chIdx','vIdx','viewportRatio']);
      } else bad();
    } else if (k==='ttsVoiceURI') {
      if(str(v,320)) state[k]=v; else bad();
    } else if (k==='ttsAutoNext') {
      if(typeof v==='boolean') state[k]=v; else bad();
    } else if (k==='draftTitle'||k==='draftBody') {
      if (str(v,k==='draftTitle'?200:20000)) state[k]=v; else bad();
    } else if (k==='activeSermonDraftId'||k==='activeWorshipSetlistId') {
      if (v===null||id(v)) state[k]=v; else bad();
    } else if (typeof defaults[k]==='boolean' && typeof v==='boolean') state[k]=v;
    else bad();
  }
  return {state,issues};
}

export function decodeBackup(raw, defaults, enums) {
  if (!object(raw)) throw Error('Неверный формат');
  const wrapped=own(raw,'format');
  if (wrapped && (raw.format!=='synodal-bible-backup' || raw.version!==SCHEMA_VERSION)) throw Error('Неподдерживаемая версия копии');
  const data=wrapped?raw.data:raw;
  if (!object(data)||!editions.has(data.translationId)||!['notes','bookmarks','highlights'].every(k=>object(data[k]))) throw Error('Неверный формат копии');
  const result=inspectState(data,defaults,enums);
  if (result.issues.length) throw Error('В копии есть некорректные данные. Текущие данные не изменены');
  return result.state;
}

function listKey(field,item) {
  if (field==='history') return `${item.translationId||''}:${item.bookNr}:${item.chapterIndex}`;
  if (typeof item==='object' && item!==null) return item.id;
  return item;
}

function entryOps(before={}, after={}) {
  return [...new Set([...Object.keys(before),...Object.keys(after)])].flatMap(k=>forbidden.has(k)||equal(before[k],after[k])?[]:
    [[k,own(after,k),after[k]]]);
}

export function diffState(previous, next, options={}) {
  const ops=[];
  for(const key of new Set([...Object.keys(previous),...Object.keys(next)])) {
    if(forbidden.has(key)||equal(previous[key],next[key])) continue;
    if(maps.has(key)) ops.push([key,'map',entryOps(previous[key],next[key])]);
    else if(key==='history' && options.clearHistory) ops.push([key,'set',next[key]]);
    else if(lists.has(key)||key==='history') {
      const before=(previous[key]||[]), after=(next[key]||[]);
      const old = new Map(before.map(i=>[listKey(key,i),i]));
      const newer = new Map(after.map(i=>[listKey(key,i),i]));
      const dropped = key==='history'||key==='streakDays' ? [] : [...old.keys()].filter(k=>!newer.has(k));
      const changed = [...newer].filter(([k,v])=>!old.has(k)||!equal(old.get(k),v));
      if(changed.length||dropped.length) ops.push([key,'list',{dropped,changed}]);
    } else ops.push([key,own(next,key)?'set':'delete',next[key]]);
  }
  return ops;
}

export function applyStateOps(state, ops) {
  const next=structuredClone(state);
  for (const [key,mode,value] of ops) {
    if(forbidden.has(key)) continue;
    if(mode==='map') {
      const target = next[key] ?? {};
      for(const [k,present,v] of value) {
        if(forbidden.has(k)) continue;
        if(present) target[k]=structuredClone(v); else delete target[k];
      }
      next[key]=target;
    } else if(mode==='list') {
      const excluded = new Set([...value.dropped,...value.changed.map(([k])=>k)]);
      const list=[...value.changed.map(([,v])=>structuredClone(v)),...(next[key]||[]).filter(i=>!excluded.has(listKey(key,i)))];
      next[key] = key==='streakDays' ? list.sort().slice(-listLimits[key]) : list.slice(0,listLimits[key]);
    } else if(mode==='set') next[key]=structuredClone(value);
    else if(mode==='delete') delete next[key];
  }
  return next;
}

export function mergeBackup(current, imported) {
  // Keep the installed configuration/current draft. Import only missing user-owned records.
  const next=structuredClone(current);
  for(const key of maps) next[key]={...imported[key],...current[key]};
  for(const key of lists) {
    const existing = new Set((current[key]||[]).map(i=>listKey(key,i)));
    const added=(imported[key]||[]).filter(i=>!existing.has(listKey(key,i)));
    if(!added.length) continue;
    const merged=[...(current[key]||[]),...added];
    if(merged.length>listLimits[key]) throw Error('Слишком много записей для объединения');
    next[key]=key==='streakDays'?merged.sort():merged;
  }
  return next;
}
