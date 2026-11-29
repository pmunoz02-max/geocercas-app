export function localTimeZone(){try{return Intl.DateTimeFormat().resolvedOptions().timeZone||'UTC';}catch{return 'UTC';}}
export function localReportTime(value,language='es',timeZone=localTimeZone()){
 if(typeof value!=='string'||!Number.isFinite(Date.parse(value)))return '';
 return new Intl.DateTimeFormat(language,{timeZone,year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23',timeZoneName:'shortOffset'}).format(new Date(value))+' · '+timeZone;
}
export const reportTimeWords=language=>({es:{zone:'Zona horaria local',local:'hora local'},en:{zone:'Local time zone',local:'local time'},fr:{zone:'Fuseau horaire local',local:'heure locale'}}[language?.slice(0,2)]||{zone:'Local time zone',local:'local time'});
