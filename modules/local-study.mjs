import {topicPlaces} from './topics.mjs';
// Same big-endian quantized LSA vocabulary as Android. Loaded only on demand.
export function readModel(buffer) {
  const view=new DataView(buffer);
  const bytes=new Int8Array(buffer);
  const words=new Map(), decoder=new TextDecoder();
  const count=view.getInt32(0), verses=view.getInt32(4), width=view.getInt32(8);
  let offset=12;
  for(let i=0;i<count;i++){
    const length=view.getUint16(offset);
    offset+=2;
    const token=decoder.decode(bytes.subarray(offset,offset+length));
    offset+=length;
    words.set(token,offset);
    offset+=4+width;
  }
  if(width!==96 || offset+verses*(3+width)!==bytes.length) throw Error('model');
  function vector(text){
    const freq=new Map(),result=new Float32Array(width);
    for(const word of text.toLowerCase().replaceAll('ё','е').match(/[а-я]{3,}/g)||[]){
      const pos=words.get(word.slice(0,6));
      if(pos) freq.set(pos,(freq.get(pos)||0)+1);
    }
    for(const [pos,n] of freq){
      const weight=view.getFloat32(pos)*(1+Math.log(n));
      for(let j=0;j<width;j++) result[j]+=weight*bytes[pos+4+j];
    }
    const norm=Math.hypot(...result)||1;
    return result.map(n=>n/norm);
  }
  // A short question is judged by every word of it, not only by the loudest one.
  function ask(text,verseText){
    const asked=[...new Set(text.toLowerCase().replaceAll('ё','е').match(/[а-я]{4,}/g)||[])];
    if(!asked.length || asked.length>6) return null;
    const known=[...new Set(asked.map(w=>w.slice(0,6)))].filter(w=>words.has(w));
    if(!known.length) return null;
    const each=known.map(vector),query=vector(known.join(' '));
    const weight=known.map(w=>view.getFloat32(words.get(w))),total=weight.reduce((a,b)=>a+b,0);
    const phrase=(text.toLowerCase().replaceAll('ё','е').match(/[а-я]{3,}/g)||[]).join(' ');
    const near=(v,i)=>{let s=0;for(let j=0;j<width;j++)s+=v[j]*bytes[i+3+j];return s/127;};
    const taken=topicPlaces(asked).filter(p=>verseText?.(p.book,p.chapter,p.verse)).slice(0,3),found=[];
    for(let i=offset;i<bytes.length;i+=width+3){
      const base=near(query,i);
      if(base<=.15) continue;
      const place={book:view.getUint8(i),chapter:view.getUint8(i+1),verse:view.getUint8(i+2)};
      const said=String(verseText?.(place.book,place.chapter,place.verse)||'').toLowerCase().replaceAll('ё','е').match(/[а-я]{3,}/g)||[];
      let score=base+Math.min(...each.map(v=>near(v,i)));
      known.forEach((w,n)=>{if(said.some(x=>x.startsWith(w.slice(0,5))))score+=.6*weight[n]/total;});
      // Words of the Bible typed as they stand come first.
      if(asked.length>1 && said.join(' ').includes(phrase)) score+=2;
      if(score>0) found.push({score,...place});
    }
    found.sort((a,b)=>b.score-a.score);
    for(const x of found){
      if(taken.length>=5) break;
      if(!taken.some(p=>p.book===x.book&&p.chapter===x.chapter&&p.verse===x.verse)) taken.push(x);
    }
    return taken;
  }
  return (text,verseText)=>{
    const short=verseText && ask(text,verseText);
    if(short?.length) return {best:short,lines:[]};
    const query=vector(text),best=[];
    for(let i=offset;i<bytes.length;i+=width+3){
      let score=0;
      for(let j=0;j<width;j++) score+=query[j]*bytes[i+3+j];
      if(score<=0 || (best.length===5 && score<=best[4].score))continue;
      best.push({score,book:view.getUint8(i),chapter:view.getUint8(i+1),verse:view.getUint8(i+2)});
      best.sort((a,b)=>b.score-a.score);
      if(best.length>5)best.pop();
    }
    const parts=[...new Set(text.split(/(?<=[.!?])\s+|\n+/).map(s=>s.trim()).filter(s=>s.length>=15))];
    const lines=parts.length<2?[]:parts.map((line,i)=>({line,i,score:vector(line).reduce((s,x,k)=>s+x*query[k],0)}))
      .filter(x=>x.score>0).sort((a,b)=>b.score-a.score).slice(0,3).sort((a,b)=>a.i-b.i).map(x=>x.line);
    return {best,lines};
  };
}
