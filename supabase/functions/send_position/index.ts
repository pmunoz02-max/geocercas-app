// Preview-only legacy adapter. No service key or independent INSERT path.
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { forwardLegacyGps } from "../../../lib/gps-legacy-forward.js";
serve((req: Request) => forwardLegacyGps(req, {supabaseUrl: Deno.env.get("SUPABASE_URL")}));
