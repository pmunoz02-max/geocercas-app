import React,{useEffect,useState} from 'react';
import ShiftCapturesPanel from './ShiftCapturesPanel';
import {shiftNativeIdentity} from '../lib/shiftCaptureNative';
import {shiftCaptureWords} from '../lib/shiftCaptureWords';
export default function ShiftCapturesNative({language='es'}){
 const [identity,setIdentity]=useState(shiftNativeIdentity),w=shiftCaptureWords[language]||shiftCaptureWords.es;
 useEffect(()=>{const check=()=>{const next=shiftNativeIdentity();setIdentity(old=>old?.org===next?.org&&old?.user===next?.user?old:next);};const timer=setInterval(check,1000);window.addEventListener('focus',check);document.addEventListener('visibilitychange',check);return()=>{clearInterval(timer);window.removeEventListener('focus',check);document.removeEventListener('visibilitychange',check);};},[]);
 if(!identity)return <main className="p-5"><h1>{w.title}</h1><p role="alert">{w.nativeUnavailable}</p><a href="/tracker-gps">{w.returnTracker}</a></main>;
 return <ShiftCapturesPanel orgId={identity.org} userId={identity.user} language={language}/>;
}
