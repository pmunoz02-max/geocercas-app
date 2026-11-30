import {catalogLabel} from './incidentSelectionWords';

function observationDay(value) {
  const date = new Date(value);
  return [date.getFullYear(), String(date.getMonth() + 1).padStart(2, '0'), String(date.getDate()).padStart(2, '0')].join('-');
}

export function filterIncidentReport(items, filters) {
  return items.filter(item => {
    const day = observationDay(item.observed_at);
    return (!filters.from || day >= filters.from) &&
      (!filters.to || day <= filters.to) &&
      ['geofence_id','author_id','severity','status'].every(key => !filters[key] || item[key] === filters[key]) &&
      (!filters.category || item.category === filters.category) &&
      (!filters.classification || incidentClassificationKey(item) === filters.classification) &&
      (!filters.subcategory || item.catalog_selection?.subcategory?.id === filters.subcategory) &&
      (!filters.priority || item.management?.priority === filters.priority) &&
      (!filters.responsible || (filters.responsible==='__none__'?item.management?.responsible_id===null:item.management?.responsible_id===filters.responsible)) &&
      (!filters.search || item.title.toLocaleLowerCase().includes(filters.search.trim().toLocaleLowerCase()));
  });
}

export function incidentObservationSeries(rows) {
  const days = rows
    .map(row => Date.parse(observationDay(row.observed_at) + 'T00:00:00Z'))
    .filter(Number.isFinite);
  if (!days.length) return { points: [] };

  const first = new Date(Math.min(...days));
  const last = new Date(Math.max(...days));
  const span = (last - first) / 86400000;
  const unit = span <= 45 ? 'day' : span <= 730 ? 'month' : 'year';
  const periodStart = value => {
    const date = new Date(value);
    if (unit === 'day') return date.getTime();
    if (unit === 'year') date.setUTCMonth(0, 1);
    else date.setUTCDate(1);
    return date.getTime();
  };

  const counts = new Map();
  for (const day of days) {
    const period = periodStart(day);
    counts.set(period, (counts.get(period) || 0) + 1);
  }

  const points = [];
  const cursor = new Date(periodStart(first));
  const end = periodStart(last);
  while (cursor.getTime() <= end) {
    const date = cursor.getTime();
    points.push({ date, count: counts.get(date) || 0 });
    if (unit === 'year') cursor.setUTCFullYear(cursor.getUTCFullYear() + 1);
    else if (unit === 'month') cursor.setUTCMonth(cursor.getUTCMonth() + 1);
    else cursor.setUTCDate(cursor.getUTCDate() + 1);
  }
  return { unit, points };
}
export function incidentCsv(rows) {
  const cell = value => {
    let text = String(value ?? '');
    if (/^[\s]*[=+@-]/.test(text)) text = "'" + text;
    return '"' + text.replaceAll('"','""') + '"';
  };
  return '\uFEFF' + rows.map(row => row.map(cell).join(',')).join('\r\n');
}
export async function loadIncidentReport(request, org, user, signal, catalog = false) {
  const items = new Map();
  const cursors = new Set();
  let cursor = {};
  do {
    if (signal.aborted) throw new Error('cancelled');
    const query = new URLSearchParams({...cursor,org_id:org,report:'1',...(catalog?{catalog:'1'}:{})});
    const response = await request('/api/incidents?' + query,{signal});
    const page = await response.json();
    if (!response.ok || page.user_id !== user || !Array.isArray(page.items)) throw new Error('report_failed');
    for (const item of page.items) items.set(item.id,item);
    if (items.size > 10000) throw new Error('report_limit');
    cursor = page.next;
    if (cursor) {
      const key = JSON.stringify(cursor);
      if (cursors.has(key)) throw new Error('invalid_cursor');
      cursors.add(key);
    }
  } while (cursor);
  return [...items.values()];
}

export function incidentClassificationKey(row) {
  return row.catalog_selection?.category?.id ? 'catalog:' + row.catalog_selection.category.id : 'legacy:' + row.category;
}
export function incidentClassificationOptions(rows, language, legacy, parent = '') {
  const categories = new Map(Object.entries(legacy).map(([id,label])=>['legacy:'+id,label]));
  const children = new Map();
  for (const row of rows) {
    const selection = row.catalog_selection;
    if (!selection?.category?.id) continue;
    const key = incidentClassificationKey(row);
    // Include every historical label when a category was renamed between captures.
    const label = catalogLabel(selection.category,language) + ' [' + selection.category.code + ']';
    const labels = categories.get(key);
    if (!labels) categories.set(key,new Set([label])); else labels.add(label);
    if ((!parent || parent === key) && selection.subcategory?.id) {
      const child = selection.subcategory;
      if (!children.has(child.id)) children.set(child.id,new Set());
      children.get(child.id).add(catalogLabel(child,language)+' ['+child.code+']');
    }
  }
  const entries = map=>[...map].map(([id,labels])=>[id,typeof labels==='string'?labels:[...labels].sort().join(' / ')]);
  return {categories:entries(categories),children:entries(children)};
}
export const incidentCatalogCsvHeaders = ['Classification source','Category ID','Category code','Category version','Category ES','Category EN','Category FR','Subcategory ID','Subcategory code','Subcategory version','Subcategory ES','Subcategory EN','Subcategory FR'];
export function incidentCatalogCsvValues(row) {
  const selection=row.catalog_selection;
  const fields=value=>['id','code','version','label_es','label_en','label_fr'].map(key=>value?.[key]??'');
  return [selection?.category?'catalog':'legacy',...fields(selection?.category),...fields(selection?.subcategory)];
}
