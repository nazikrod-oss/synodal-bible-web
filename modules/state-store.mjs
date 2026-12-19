import {applyStateOps, decodeBackup, inspectState, mergeBackup, ROLLBACK_TTL} from './state-model.mjs';

export const LEGACY_KEY = 'synodal_bible_pwa_state_v3';
const DB_NAME = 'synodal-bible-state-v4';
const BUCKET = 'app';
const RECORD = 'state';
const NEXT_REV = record => record.rev+1;

export function createStateStore({indexedDB, localStorage, defaults, enums, now=Date.now}) {
  let opened;
  function database() {
    if(!opened) opened=new Promise((resolve,reject)=>{
      if(!indexedDB) { reject(Error('Хранилище браузера недоступно')); return; }
      const result=indexedDB.open(DB_NAME,1);
      result.onupgradeneeded=()=>result.result.createObjectStore(BUCKET);
      result.onsuccess=()=>{
        const db=result.result;
        db.onversionchange=()=>{db.close();opened=null;};
        resolve(db);
      };
      result.onerror=()=>reject(result.error);
      result.onblocked=()=>reject(Error('Хранилище открыто в другой вкладке'));
    }).catch(error=>{opened=null;throw error;});
    return opened;
  }
  async function transaction(change) {
    const db=await database();
    return new Promise((resolve,reject)=>{
      const tx=db.transaction(BUCKET,change?'readwrite':'readonly');
      const bucket=tx.objectStore(BUCKET);
      const request=bucket.get(RECORD);
      let result,failure;
      request.onsuccess=()=>{
        try {
          const prior=request.result;
          result=change?change(prior):prior;
          if(change && result!==prior) bucket.put(result,RECORD);
        } catch(error) { failure=error;tx.abort(); }
      };
      tx.oncomplete=()=>resolve(result);
      tx.onabort=()=>reject(failure||tx.error||Error('Не удалось сохранить данные'));
      tx.onerror=()=>{};
    });
  }
  const parse = raw => { try {return JSON.parse(raw);} catch {return null;} };
  const cleanExpired = record => record?.rollback && record.rollback.expiresAt<=now() ? {...record,rollback:null} : record;
  function redactRecoveryHistory(record) {
    // Keep repairable legacy fields, but a parseable repair archive must not
    // restore history after the user deliberately cleared it.
    if (!record.recovery) return record.recovery;
    const source=parse(record.recovery);
    if (!source || typeof source!=='object' || Array.isArray(source) || !Object.hasOwn(source,'history')) return record.recovery;
    delete source.history;
    return JSON.stringify(source);
  }
  function removeLegacy() {
    if(localStorage) {
      // The transactional seed is already committed before touching either original key.
      localStorage.removeItem(LEGACY_KEY);
      localStorage.removeItem(LEGACY_KEY+'.previous');
    }
  }
  function fromLegacy() {
    let source=null,previous=null;
    try {
      source=localStorage?.getItem(LEGACY_KEY) ?? null;
      previous=localStorage?.getItem(LEGACY_KEY+'.previous') ?? null;
    } catch { /* IndexedDB may still be accessible. */ }
    const reviewed=source!==null?inspectState(parse(source),defaults,enums):{state:structuredClone(defaults),issues:[]};
    return {source,previous,...reviewed};
  }
  async function load() {
    const old=fromLegacy();
    const result=await transaction(prior=>{
      if(prior) return cleanExpired(prior);
      let rollback=null;
      if(old.previous!==null) {
        try {
          rollback={state:decodeBackup(parse(old.previous),defaults,enums),expiresAt:now()+ROLLBACK_TTL};
        } catch { /* A rejected legacy rollback must never become current. */ }
      }
      return {state:old.state,rev:0,epoch:0,rollback,recovery:old.issues.length ? old.source:null,
        recoveredFields:[...new Set(old.issues)]};
    });
    try { removeLegacy(); } catch { /* Do not mask a successful transaction. */ }
    return result;
  }
  function ensureCurrent(record,expectedEpoch,expectedRev) {
    if(!record || expectedEpoch!==record.epoch || expectedRev!==undefined && expectedRev!==record.rev) {
      throw Error('Данные недавно изменились в другой вкладке. Повторите действие');
    }
  }
  return {
    load, read:()=>transaction(cleanExpired), fallback:()=>fromLegacy(),
    commit(ops,epoch,options={}) {
      return transaction(prior=>{
        ensureCurrent(prior,epoch);
        const record=cleanExpired(prior);
        if(!ops.length&&!options.clearHistory) return record;
        const state=applyStateOps(record.state,ops);
        if(!options.clearHistory) return {...record,rev:NEXT_REV(record),state};
        return {...record,rev:NEXT_REV(record),epoch:record.epoch+1,state,rollback:null,
          recovery:redactRecoveryHistory(record)};
      });
    },
    importState(imported,mode,epoch,rev) {
      if(!['merge','replace'].includes(mode)) throw Error('Выберите режим импорта');
      return transaction(prior=>{
        ensureCurrent(prior,epoch,mode==='replace'?rev:undefined);
        const record=cleanExpired(prior);
        const next=mode==='merge'?mergeBackup(record.state,imported):structuredClone(imported);
        return {...record,rev:NEXT_REV(record),epoch:record.epoch+1,state:next,
          rollback:{state:record.state,expiresAt:now()+ROLLBACK_TTL}};
      });
    },
    undo(epoch,rev) {
      return transaction(prior=>{
        ensureCurrent(prior,epoch,rev);
        const record=cleanExpired(prior);
        if(!record.rollback) throw Error('Копия для отката недоступна или просрочена');
        return {...record,rev:NEXT_REV(record),epoch:record.epoch+1,state:record.rollback.state,rollback:null};
      });
    },
    forgetRollback(epoch) {
      return transaction(record=>{
        ensureCurrent(record,epoch);
        return record.rollback?{...record,rev:NEXT_REV(record),rollback:null}:record;
      });
    },
    forgetRecovery(epoch) {
      return transaction(record=>{
        ensureCurrent(record,epoch);
        return record.recovery?{...record,rev:NEXT_REV(record),recovery:null,recoveredFields:[]}:record;
      });
    }
  };
}
