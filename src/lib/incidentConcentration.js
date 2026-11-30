import {observationGrid} from './coverageGrid.js';
export const concentrationBands=[{min:1,max:1,label:'1',color:'#dbeafe'},{min:2,max:4,label:'2–4',color:'#60a5fa'},{min:5,max:9,label:'5–9',color:'#2563eb'},{min:10,max:Infinity,label:'10+',color:'#1e3a8a'}];
export const concentrationBand=count=>concentrationBands.find(b=>count>=b.min&&count<=b.max);
export function incidentConcentration(rows,size=100,complete=false){
 if(!complete||!Array.isArray(rows)||rows.length>10000||![50,100,250].includes(size))throw Error('incomplete_concentration');
 const ids=new Set(),points=[];let invalid=0,outside=0;
 for(const r of rows){
  if(typeof r?.id!=='string'||!r.id||ids.has(r.id.toLowerCase()))throw Error('incomplete_concentration');ids.add(r.id.toLowerCase());
  const number=v=>(typeof v==='number'||typeof v==='string'&&v.trim()!=='')?Number(v):NaN;
  const lat=number(r.lat),lng=number(r.lng);
  if(!Number.isFinite(lat)||!Number.isFinite(lng)||Math.abs(lat)>90||Math.abs(lng)>180){invalid++;continue;}
  // The existing spherical equal-area grid covers the globe; Leaflet's base map does not.
  if(Math.abs(lat)>85.0511287798066){outside++;continue;}
  points.push({id:r.id.toLowerCase(),lat,lng});
 }
 const result=observationGrid({complete:true,points},size);
 return {...result,kind:'filtered_incident_counts',projection:'spherical cylindrical equal-area; standard parallel 30 degrees',input_count:rows.length,invalid_count:invalid,outside_map_count:outside};
}
export function concentrationCsvRows(result,metadata={}){
 if(result?.kind!=='filtered_incident_counts')throw Error('incomplete_concentration');
 return [['Cell ID','Nominal grid size (m)','Incident count','West','South','East','North','Projection','Filtered incidents','Mapped incidents','Invalid coordinates','Outside map latitude','Report read start (UTC)','Report read end (UTC)','Filters (JSON)'],
 ...result.cells.map(c=>{const ring=c.geometry.coordinates[0];return [c.id,result.size,c.count,ring[0][0],ring[0][1],ring[2][0],ring[2][1],result.projection,result.input_count,result.observation_count,result.invalid_count,result.outside_map_count,metadata.generated_from||'',metadata.generated_to||'',JSON.stringify(metadata.filters||{})];})];
}
export const concentrationWords={
 es:{title:'Concentración de incidencias',view:'Vista del mapa',markers:'Incidencias individuales',grid:'Conteos por cuadrícula',size:'Tamaño nominal de celda',scope:'Cada incidencia filtrada cuenta una vez. No pondera afectación, prioridad, personas ni acciones correctivas. Celdas sin registros no demuestran ausencia de incidencias.',projection:'Cuadrícula esférica de área equivalente y origen fijo, paralelo 30°. El tamaño es nominal: la forma y las distancias en terreno varían con la latitud. No calcula superficie afectada.',source:'Resultados filtrados',mapped:'Incidencias ubicadas',invalid:'Coordenadas inválidas o ausentes',outside:'Fuera del intervalo del mapa (±85,0511°)',cells:'Celdas ocupadas',count:'Incidencias en la celda',cell:'Celda',export:'Exportar concentración CSV',empty:'Sin ubicaciones representables para estos filtros.',error:'No se pudo calcular una concentración completa. Vuelve a generar el reporte.',previous:'Celdas anteriores',next:'Más celdas',legend:'Conteo absoluto, escala fija'},
 en:{title:'Incident concentration',view:'Map view',markers:'Individual incidents',grid:'Counts by grid cell',size:'Nominal cell size',scope:'Each filtered incident counts once. No weighting by severity, priority, people or corrective actions. Empty cells do not prove that incidents are absent.',projection:'Fixed-origin spherical equal-area grid, standard parallel 30°. Size is nominal: shape and ground distances vary with latitude. Does not calculate affected area.',source:'Filtered results',mapped:'Mapped incidents',invalid:'Invalid or missing coordinates',outside:'Outside map latitude range (±85.0511°)',cells:'Occupied cells',count:'Incidents in cell',cell:'Cell',export:'Export concentration CSV',empty:'No mappable locations for these filters.',error:'A complete concentration could not be calculated. Generate the report again.',previous:'Previous cells',next:'More cells',legend:'Absolute count, fixed scale'},
 fr:{title:'Concentration des incidents',view:'Vue de la carte',markers:'Incidents individuels',grid:'Comptages par maille',size:'Taille nominale de maille',scope:'Chaque incident filtré compte une fois. Aucune pondération par gravité, priorité, personnes ou actions correctives. Une maille vide ne prouve pas l’absence d’incidents.',projection:'Grille sphérique équivalente à origine fixe, parallèle 30°. Taille nominale : forme et distances au sol varient avec la latitude. Ne calcule pas la surface touchée.',source:'Résultats filtrés',mapped:'Incidents localisés',invalid:'Coordonnées invalides ou absentes',outside:'Hors intervalle de la carte (±85,0511°)',cells:'Mailles occupées',count:'Incidents dans la maille',cell:'Maille',export:'Exporter la concentration CSV',empty:'Aucune position représentable pour ces filtres.',error:'Impossible de calculer une concentration complète. Régénérez le rapport.',previous:'Mailles précédentes',next:'Plus de mailles',legend:'Nombre absolu, échelle fixe'}
};
