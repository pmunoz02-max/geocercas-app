// api/auth/index.js
// Único endpoint para /api/auth/* (Hobby friendly)
// ✅ Universal/permanente:
// - Lazy-load por route (evita 500 por imports que fallen)
// - Extensión .js explícita (ESM estable en Vercel)

export const config = { api: { bodyParser: { sizeLimit: "3mb" } } };

const ROUTES = new Set([
  "gps-capture-authorization",
  "tracking-health",
  "tracking-latest",
  "plan-usage",
  "automation-unattended",
  "csv-imports",
  "csv-reference-validation",
  "report-deliveries",
  "automation-template-origins",
  "automation-templates",
  "productivity-templates",
  "shift-reviews",
  "shift-captures",
  "operations-usage",
  "automation-trigger",
  "automation-policy",
  "automation-cycles",
  "automation-occurrence-candidates",
  "automation-recurrences",
  "automation-occurrences",
  "automation-dispatch",
  "automation-schedules",
  "automation-worker",
  "automation",
  "productivity",
  "incident-form-photos",
  "incident-form-responses",
  "incident-action-report",
  "incident-actions",
  "incident-forms",
  "incident-triage",
  "incident-catalog",
  "shifts",
  "coverage",
  "forms",
  "operations",
  "incidents",
  "visits",
  "bootstrap",
  "ensure-context",
  "magic",
  "password",
  "recover",
  "session",
]);

async function loadHandler(route) {
  switch (route) {
    case "gps-capture-authorization":
      return (await import("../../server/operations/gps-capture-authorization.js")).default;
    case "tracking-health":
      return (await import("../../server/operations/tracking-health-api.js")).default;
    case "tracking-latest":
      return (await import("../../server/operations/tracking-latest-api.js")).default;
    case "plan-usage":
      return (await import("../../server/operations/plan-usage-api.js")).default;
    case "automation-unattended":
      return (await import("../../server/automation/unattended-api.js")).default;
    case "csv-imports":
      return (await import("../../server/operations/external-import-api.js")).default;
    case "csv-reference-validation":
      return (await import("../../server/operations/import-reference-api.js")).default;
    case "automation-template-origins":
      return (await import("../../server/automation/template-origin-api.js")).default;
    case "report-deliveries":
      return (await import("../../server/automation/internal-delivery-api.js")).default;
    case "automation-templates":
      return (await import("../../server/automation/template-api.js")).default;
    case "productivity-templates":
      return (await import("../../server/productivity/templates.js")).default;
    case "shift-reviews":
      return (await import("../../server/shifts/reviews.js")).default;
    case "shift-captures":
      return (await import("../../server/shifts/captures.js")).default;
    case "operations-usage":
      return (await import("../../server/operations/usage-api.js")).default;
    case "automation-trigger":
      return (await import("../../server/automation/trigger-api.js")).default;
    case "automation-policy":
      return (await import("../../server/automation/policy-api.js")).default;
    case "automation-cycles":
      return (await import("../../server/automation/cycle-api.js")).default;
    case "automation-recurrences":
      return (await import("../../server/automation/recurrence-api.js")).default;
    case "automation-occurrence-candidates":
      return (await import("../../server/automation/occurrence-candidates-api.js")).default;
    case "automation-occurrences":
      return (await import("../../server/automation/occurrence-api.js")).default;
    case "automation-dispatch":
      return (await import("../../server/automation/dispatch-api.js")).default;
    case "automation-schedules":
      return (await import("../../server/automation/schedule-api.js")).default;
    case "automation-worker":
      return (await import("../../server/automation/worker-api.js")).default;
    case "automation":
      return (await import("../../server/automation/index.js")).default;
    case "productivity":
      return (await import("../../server/productivity/index.js")).default;
    case "incident-action-report":
      return (await import("../../server/incident-actions/report.js")).default;
    case "incident-actions":
      return (await import("../../server/incident-actions/index.js")).default;
    case "incident-forms":
      return (await import("../../server/incident-forms/index.js")).default;
    case "incident-form-photos":
      return (await import("../../server/incident-form-photos/index.js")).default;
    case "incident-form-responses":
      return (await import("../../server/incident-form-responses/index.js")).default;
    case "incident-triage":
      return (await import("../../server/incident-triage/index.js")).default;
    case "incident-catalog":
      return (await import("../../server/incident-catalog/index.js")).default;
    case "shifts":
      return (await import("../../server/shifts/index.js")).default;
    case "coverage":
      return (await import("../../server/gps-coverage/index.js")).default;
    case "forms":
      return (await import("../../server/forms/index.js")).default;
    case "operations":
      return (await import("../../server/operations/index.js")).default;
    case "incidents":
      return (await import("../../server/incidents/index.js")).default;
    case "visits":
      return (await import("../../server/visits/index.js")).default;
    case "bootstrap":
      return (await import("../../server/auth/_bootstrap.js")).default;
    case "ensure-context":
      return (await import("../../server/auth/_ensure-context.js")).default;
    case "magic":
      return (await import("../../server/auth/_magic.js")).default;
    case "password":
      return (await import("../../server/auth/_password.js")).default;
    case "recover":
      return (await import("../../server/auth/_recover.js")).default;
    case "session":
      return (await import("../../server/auth/_session.js")).default;
    default:
      return null;
  }
}

export function createAuthRouter(resolveHandler = loadHandler) {
  return async function handler(req, res) {
    try {
      const route = String(req.query?.route || "").trim();

      if (!ROUTES.has(route)) {
        return res.status(404).json({
          ok: false,
          error: "AUTH_ROUTE_NOT_FOUND",
          got: route,
          expected: Array.from(ROUTES),
        });
      }

      const fn = await resolveHandler(route);
      if (typeof fn !== "function") {
        return res.status(500).json({
          ok: false,
          error: "AUTH_HANDLER_LOAD_FAILED",
          route,
        });
      }

      return await fn(req, res);
    } catch {
      // A handler may fail after sending a response or after disconnection.
      // Never attempt a second response or serialize the thrown value.
      if (res.headersSent || res.writableEnded || res.finished || res.destroyed) return;
      return res.status(500).json({
        ok: false,
        error: "AUTH_INDEX_EXCEPTION",
      });
    }
  };
}

export default createAuthRouter();
