// Public error codes only. Never classify SQLSTATE P0001, hints or arbitrary text as quota.
export function isGeofenceQuotaError(e){
 return [e?.error,e?.code,e?.payload?.error,e?.message].some(x=>x==='plan_limit_exceeded');
}
const quota=Object.freeze({
 es:'Has alcanzado el límite de geocercas activas de tu plan. Esta solicitud no se guardó y no se reintentará automáticamente. Revisa el uso y la capacidad de tu plan antes de enviar otra solicitud.',
 en:'You have reached your plan’s active geofence limit. This request was not saved and will not be retried automatically. Review your usage and plan capacity before sending another request.',
 fr:'Vous avez atteint la limite de géozones actives de votre forfait. Cette demande n’a pas été enregistrée et ne sera pas relancée automatiquement. Vérifiez votre utilisation et la capacité de votre forfait avant une nouvelle demande.'
});
export function geofenceQuotaMessage(language='es'){
 const lang=typeof language==='string'?language.toLowerCase().split(/[-_]/)[0]:'es';
 return quota[lang]||quota.es;
}
