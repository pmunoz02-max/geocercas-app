// Preserve acquisition text and telemetry; validate facts, never infer activity.
export function gpsNumber(value) {
  return (typeof value === 'number' || typeof value === 'string' && value.trim() !== '') && Number.isFinite(Number(value));
}
export function gpsTimestamp(value) {
  if (typeof value !== 'string' || value.length > 80) return false;
  const parts = /^(\d{4})-(\d{2})-(\d{2})T\d{2}:\d{2}:\d{2}(?:\.\d{1,6})?(?:Z|[+-]\d{2}:\d{2})$/i.exec(value);
  if (!parts || !Number.isFinite(Date.parse(value))) return false;
  const year=Number(parts[1]), month=Number(parts[2]), day=Number(parts[3]);
  const leap=year%4===0 && (year%100!==0 || year%400===0);
  return month>=1 && month<=12 && day>=1 && day<=[31,leap?29:28,31,30,31,30,31,31,30,31,30,31][month-1];
}
export function readGpsSample(body, now = () => new Date().toISOString()) {
  const lat=body.lat ?? body.latitude, lng=body.lng ?? body.longitude;
  if (!gpsNumber(lat) || !gpsNumber(lng) || Math.abs(Number(lat))>90 || Math.abs(Number(lng))>180) return {error:'invalid_coordinates'};
  const accuracy=body.accuracy ?? null;
  if (accuracy!==null && (!gpsNumber(accuracy) || Number(accuracy)<0)) return {error:'invalid_accuracy'};
  // Explicit aliases in priority order. Never replace a supplied invalid timestamp with now.
  const recorded_at=body.recorded_at ?? body.recordedAt ?? body.timestamp ?? body.at ?? now();
  if (!gpsTimestamp(recorded_at)) return {error:'invalid_recorded_at'};
  return {lat:Number(lat),lng:Number(lng),accuracy:accuracy===null?null:Number(accuracy),recorded_at};
}
