import React from "react";
import { useTranslation } from "react-i18next";
import { navigationGroupOrder, navigationWords } from "../lib/navigationGroups";

const copy = {
  es: {
    title: "Dónde encontrar cada función",
    intro: "En la administración web, abre un grupo y después el módulo. Inicio también permite buscar módulos. Los accesos disponibles dependen de tu cuenta y plan; el tracker conserva sus accesos directos.",
    groups: {
      home: "Accesos frecuentes y búsqueda de módulos.",
      work: "Operaciones, Planificación, Formularios, Visitas e Incidencias: organiza y registra el trabajo de campo.",
      shifts: "Jornadas organiza turnos y su revisión; Fichajes registra entradas y salidas declaradas.",
      tracking: "Seguimiento GPS y Cobertura GPS: consulta posiciones y observaciones. No acreditan por sí solas trabajo ni superficie trabajada.",
      analysis: "Productividad compara cantidades aprobadas y metas por unidad. Reportes, Panel de costos y Benchmarking ofrecen consultas distintas.",
      management: "Configuración de la organización, personal, actividades, asignaciones y otros accesos de administración autorizados.",
    },
    productivity: "Dentro de Productividad: Consulta diaria para filtros y resultados; Informes para historial y bandeja; Importaciones para CSV; Uso para actividad registrada; Automatización para controles avanzados. Abrir esta sección no activa la operación permanente.",
    scope: "Esta orientación describe la navegación web. La aplicación Android conserva sus accesos de campo; en iPhone se accede desde el navegador.",
  },
  en: {
    title: "Where to find each function",
    intro: "In web administration, open a group, then a module. Home also lets you search for modules. Available entries depend on your account and plan; trackers keep their direct links.",
    groups: {
      home: "Frequent tasks and module search.",
      work: "Operations, Planning, Forms, Visits and Incidents: organize and record field work.",
      shifts: "Shifts organizes schedules and their review; Clock-ins records declared entries and exits.",
      tracking: "GPS tracking and GPS Coverage: view positions and observations. These alone do not certify work or worked area.",
      analysis: "Productivity compares approved quantities and targets by unit. Reports, Cost dashboard and Benchmarking provide different queries.",
      management: "Organization settings, personnel, activities, assignments and other authorized administration entries.",
    },
    productivity: "Inside Productivity: Daily query for filters and results; Reports for history and inbox; Imports for CSV; Usage for recorded activity; Automation for advanced controls. Opening this section does not enable permanent operation.",
    scope: "This guide describes web navigation. The Android app keeps its field access; iPhone users access it through the browser.",
  },
  fr: {
    title: "Où trouver chaque fonction",
    intro: "Dans l’administration web, ouvrez un groupe, puis un module. L’accueil permet aussi de rechercher des modules. Les accès dépendent de votre compte et de votre offre ; les trackers conservent leurs accès directs.",
    groups: {
      home: "Accès fréquents et recherche de modules.",
      work: "Opérations, Planification, Formulaires, Visites et Incidents : organiser et consigner le travail de terrain.",
      shifts: "Journées organise les horaires et leur révision ; Pointages consigne les entrées et sorties déclarées.",
      tracking: "Suivi GPS et Couverture GPS : consulter les positions et observations. Ces données seules ne certifient ni le travail ni la surface travaillée.",
      analysis: "Productivité compare les quantités approuvées et les objectifs par unité. Rapports, Tableau des coûts et Benchmarking proposent des consultations distinctes.",
      management: "Configuration de l’organisation, personnel, activités, affectations et autres accès d’administration autorisés.",
    },
    productivity: "Dans Productivité : Consultation pour les filtres et résultats ; Rapports pour l’historique et la boîte de réception ; Importations pour les CSV ; Utilisation pour l’activité enregistrée ; Automatisation pour les contrôles avancés. Ouvrir cette section n’active pas le fonctionnement permanent.",
    scope: "Ce guide décrit la navigation web. L’application Android conserve ses accès de terrain ; sur iPhone, l’accès se fait par navigateur.",
  },
};

export default function NavigationHelp({ analysisOnly = false }) {
  const { i18n } = useTranslation();
  const language = String(i18n.resolvedLanguage || i18n.language || "es").split(/[-_]/)[0];
  const lang = copy[language] ? language : "es";
  const words = copy[lang];
  return (
    <section id="navigation-guide" className="my-6 rounded-2xl border border-emerald-200 bg-white p-5 text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100">
      <h2 className="text-xl font-semibold">{words.title}</h2>
      <p className="mt-3 text-sm leading-7">{words.intro}</p>
      {!analysisOnly && <dl className="mt-4 grid gap-4 sm:grid-cols-2">
        {navigationGroupOrder.map(group => <div key={group}>
          <dt className="font-semibold">{navigationWords[lang][group]}</dt>
          <dd className="mt-1 text-sm leading-6">{words.groups[group]}</dd>
        </div>)}
      </dl>}
      {analysisOnly && <p className="mt-4 text-sm leading-7"><strong>{navigationWords[lang].analysis}: </strong>{words.groups.analysis}</p>}
      <p className="mt-4 text-sm leading-7">{words.productivity}</p>
      <p className="mt-3 text-sm leading-7 text-slate-600 dark:text-slate-300">{words.scope}</p>
    </section>
  );
}
