export const navigationGroupOrder=['home','work','shifts','tracking','analysis','management'];
const paths={home:['/inicio'],work:['/operaciones','/planificacion','/formularios','/visitas','/incidencias','/mapa-incidencias'],shifts:['/jornadas','/fichajes'],tracking:['/dashboard','/tracker-gps','/tracker','/cobertura-gps'],analysis:['/productividad','/reportes','/dashboard-costs','/benchmarking']};
export function navigationGroup(path){return navigationGroupOrder.find(id=>paths[id]?.includes(path))||'management';}
// Presentation only: consume the already-authorized inventory, never add a route.
export function groupNavigation(tabs=[]){const items=Array.isArray(tabs)?tabs.filter(tab=>typeof tab?.path==='string'&&tab.path):[];return navigationGroupOrder.map(id=>({id,items:items.filter(tab=>navigationGroup(tab.path)===id).sort((a,b)=>id==='management'?0:paths[id].indexOf(a.path)-paths[id].indexOf(b.path))})).filter(g=>g.items.length);}
export const routeActive=(pathname,path)=>pathname===path||pathname.startsWith(path+'/');
export const navigationWords={
 es:{home:'Inicio',work:'Trabajo',shifts:'Jornadas',tracking:'Seguimiento',analysis:'Análisis',management:'Gestión',menu:'Menú',close:'Cerrar menú',primary:'Navegación principal',modules:'Módulos del grupo',search:'Buscar un módulo',results:'Resultados de búsqueda',empty:'No hay módulos con ese nombre.',frequent:'Accesos frecuentes'},
 en:{home:'Home',work:'Work',shifts:'Shifts',tracking:'Tracking',analysis:'Analysis',management:'Management',menu:'Menu',close:'Close menu',primary:'Main navigation',modules:'Group modules',search:'Find a module',results:'Search results',empty:'No modules match this name.',frequent:'Frequent tasks'},
 fr:{home:'Accueil',work:'Travail',shifts:'Journées',tracking:'Suivi',analysis:'Analyse',management:'Gestion',menu:'Menu',close:'Fermer le menu',primary:'Navigation principale',modules:'Modules du groupe',search:'Rechercher un module',results:'Résultats de recherche',empty:'Aucun module ne correspond à ce nom.',frequent:'Accès fréquents'}
};
