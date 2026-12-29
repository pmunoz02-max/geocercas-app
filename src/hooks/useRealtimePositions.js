// Read-only latest projection. Originals and late observations remain in storage.
import {useEffect,useState} from 'react';
import {fetchLatest,subscribeLatest} from '../lib/trackerApi';
import {mergeLatestGpsRows} from '../lib/gpsLatest';
export default function useRealtimePositions(orgId,{initialLimit=500}={}) {
  const [view,setView]=useState({org:null,rows:[]});
  useEffect(()=>{
    let stopped=false, unsubscribe=null, current=[];
    const publish=row=>{
      if(stopped)return;
      const next=mergeLatestGpsRows(current,row,orgId);
      if(next!==current){current=next;setView({org:orgId,rows:current});}
    };
    setView({org:orgId,rows:[]});
    if(orgId){
      // Subscribe first so a newer live row cannot be overwritten by a late snapshot.
      try {unsubscribe=subscribeLatest({orgId,onInsertOrUpdate:payload=>{
        if(payload?.eventType==='DELETE')return;
        publish(payload?.new);
      }}).unsubscribe;} catch { /* Snapshot remains available; no invented positions. */ }
      fetchLatest(orgId,{limit:initialLimit}).then(rows=>{
        if(stopped)return;
        for(const row of rows)publish(row);
      }).catch(()=>{ /* Keep authorized live data; no raw dependency error in UI. */ });
    }
    return ()=>{stopped=true;if(typeof unsubscribe==='function')unsubscribe();};
  },[orgId,initialLimit]);
  // Never render the previous organization's data before the new effect runs.
  return view.org===orgId ? view.rows : [];
}
