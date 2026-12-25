// Portable subset of Android BackupPayload v3. No credentials, voice files or paths.
const invalid = () => { throw Error('Проверьте формат и размер записей в файле обмена'); };
const keyOf = x => [x.translationId || 'synodal',x.bookNr,x.chapterIndex,x.verseIndex].join(':');
const rows = x => Array.isArray(x) ? x : invalid();
const lines = values => values.filter(Boolean).join('\n\n');
export function fromPhone(packet) {
  if(packet?.version!==3) invalid();
  const data={translationId:'synodal',notes:{},bookmarks:{},highlights:{},savedTags:{}};
  for(const field of ['notes','bookmarks','highlights']) {
    for(const x of rows(packet[field])) {
      const key=keyOf(x);
      if(Object.hasOwn(data[field],key)) invalid();
      if(field==='highlights') { data.highlights[key]=x.colorKey; continue; }
      const {bookNr,chapterIndex:chIdx,verseIndex:vIdx,verseText:text}=x;
      const ref=x.bookName+' '+(chIdx+1)+':'+(vIdx+1);
      const item={bookNr,chIdx,vIdx,text,ref,translationId:x.translationId||'synodal'};
      if(field==='notes') {
        if(typeof x.noteText!=='string') invalid();
        item.note=lines([x.noteText,...rows(x.linkedVerses||[]).map(r=>r.bookName+' '+(r.chapterIndex+1)+':'+(r.verseIndex+1)+' '+r.previewText),
          x.aiAddition ? 'Дополнение ИИ:\n'+x.aiAddition : '']);
      }
      data[field][key]=item;
      if(x.tags?.length) data.savedTags[key]=[...new Set([...(data.savedTags[key]||[]),...rows(x.tags)])];
    }
  }
  data.customSongs=rows(packet.customSongs).map(({id,title,lyrics,subtitle})=>({id,title,lyrics,subtitle:subtitle||''}));
  data.favSongs=rows(packet.favoriteSongs);
  data.worshipSetlists=rows(packet.worshipSetlists||[]).map(x=>({
    id:x.id,name:x.title,favorite:x.isFavorite||false,
    entries:rows(x.entries).map(e=>({id:e.id,songId:e.songRef,transpose:e.transpose??0}))
  }));
  data.sermonNotes=rows(packet.sermonNotes).map(x=>({
    id:x.id,title:x.title,createdAt:x.createdAt,updatedAt:x.createdAt,
    userNotes:lines([x.mainIdea,x.userNotes,rows(x.verseRefs||[]).filter(ref=>!(x.userNotes||'').split('\n').includes(ref)).join('\n'),rows(x.takeaways||[]).join('\n')]),
    points:rows(x.keyPoints||[]),passages:[]
  }));
  if(packet.draftTitle || packet.draftBody) {
    const text=JSON.stringify([packet.draftTitle,packet.draftBody]);
    let hash=0;
    for(let i=0;i<text.length;i++) hash=(Math.imul(31,hash)+text.charCodeAt(i))|0;
    data.sermonDrafts=[{id:'android-draft-'+hash,title:packet.draftTitle||'Черновик',userNotes:packet.draftBody||'',points:[],passages:[]}];
  }
  return data;
}

export function toPhone(state,{saved,sermons,music}) {
  const packet={version:3,exportedAt:Date.now(),notes:[],bookmarks:[],highlights:[],customSongs:[],
    favoriteSongs:[],worshipSetlists:[],sermonNotes:[],startedPlans:{},completedPlanDays:{},streakActivityEpochs:[]};
  if(saved) for(const field of ['notes','bookmarks','highlights']) {
    for(const [key,value] of Object.entries(state[field])) {
      const parts=key.split(':');
      const translationId=parts.length===4?parts.shift():(value.translationId||'synodal');
      const [bookNr,chapterIndex,verseIndex]=parts.map(Number);
      const item={translationId,bookNr,chapterIndex,verseIndex};
      if(field==='highlights') item.colorKey=value;
      else {
        item.bookName=value.ref.replace(/\s+\d+:\d+.*$/,'');
        item.verseText=value.text;
        item.tags=state.savedTags?.[key]||[];
        if(field==='notes') item.noteText=value.note;
      }
      packet[field].push(item);
    }
  }
  if(music) {
    packet.customSongs=state.customSongs.map(({id,title,lyrics,subtitle})=>({id,title,lyrics,subtitle:subtitle||''}));
    packet.favoriteSongs=state.favSongs;
    packet.worshipSetlists=(state.worshipSetlists||[]).map(x=>({
      id:x.id,title:x.name,isFavorite:x.favorite,
      entries:x.entries.map(e=>({id:e.id,songRef:e.songId,transpose:e.transpose}))
    }));
    if(packet.customSongs.length>2000 || packet.worshipSetlists.length>100 ||
      packet.worshipSetlists.some(x=>x.title.length>120 || x.entries.length>200)) invalid();
  }
  if(sermons) {
    const all=[...(state.sermonNotes||[]),...(state.sermonDrafts||[])];
    packet.sermonNotes=all.map(x=>({
      id:x.id,title:x.title||'Черновик',createdAt:x.createdAt||Date.now(),
      userNotes:lines([x.userNotes,...(x.passages||[]).map(p=>p.ref+' — '+p.text)]),
      keyPoints:x.points||[],verseRefs:[...new Set([...(x.passages||[]).map(p=>p.ref),
        ...(x.userNotes||'').split('\n').filter(line=>/^\[\d{1,3}:[0-5]\d\] .{1,40} \d+:\d+$/.test(line))])].slice(0,100)
    }));
    if(!state.sermonDrafts?.length && (state.draftTitle||state.draftBody)) {
      packet.draftTitle=state.draftTitle||'';packet.draftBody=state.draftBody||'';
    }
    if(packet.sermonNotes.length>2000 || packet.sermonNotes.some(x=>x.keyPoints.length>100 || x.userNotes.length>100000)) invalid();
  }
  if(!Object.values(packet).some(x=>Array.isArray(x)&&x.length) && !packet.draftBody && !packet.draftTitle)
    throw Error('В выбранных разделах пока нет данных');
  return packet;
}
