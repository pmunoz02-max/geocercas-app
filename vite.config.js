import {operationsShellBuild} from './scripts/operationsShellBuild.mjs';
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import path from "path";
import { readdirSync, readFileSync } from "node:fs";

function previewResources() {
  const source = path.resolve(__dirname, "preview-resources/nov2026");
  return {
    name: "preview-resources",
    apply: "build",
    generateBundle() {
      for (const filename of readdirSync(source)) {
        this.emitFile({
          type: "asset",
          fileName: `resources/preview-nov2026/${filename}`,
          source: readFileSync(path.join(source, filename)),
        });
      }
    },
  };
}

function incidentOfflineAssets(){return {name:'incident-offline-assets',apply:'build',generateBundle(_options,bundle){
 const entry=Object.values(bundle).find(x=>x.type==='chunk'&&x.isEntry&&['/src/incident-responses-offline-entry.jsx','/incident-responses-offline.html'].some(p=>x.facadeModuleId?.replaceAll('\\','/').endsWith(p)));
 if(!entry)throw Error('incident_offline_entry_missing');const names=new Set();function visit(file){if(names.has(file))return;const item=bundle[file];if(!item||item.type!=='chunk')throw Error('incident_offline_chunk_missing');names.add(file);for(const css of item.viteMetadata?.importedCss||[])names.add(css);for(const imported of item.imports)visit(imported);}visit(entry.fileName);
 this.emitFile({type:'asset',fileName:'incident-responses-offline-assets.json',source:JSON.stringify({protocol:'incident-assets-1',assets:[...names].sort().map(n=>'/'+n)})});
 }};}
function shiftCaptureOfflineAssets(){return {name:'shift-capture-offline-assets',apply:'build',generateBundle(_options,bundle){
 const entry=Object.values(bundle).find(x=>x.type==='chunk'&&x.isEntry&&['/src/shift-captures-offline-entry.jsx','/shift-captures-offline.html'].some(p=>x.facadeModuleId?.replaceAll('\\','/').endsWith(p)));
 if(!entry)throw Error('shift_capture_offline_entry_missing');const names=new Set();function visit(file){if(names.has(file))return;const item=bundle[file];if(!item||item.type!=='chunk')throw Error('shift_capture_offline_chunk_missing');names.add(file);for(const css of item.viteMetadata?.importedCss||[])names.add(css);for(const imported of item.imports)visit(imported);}visit(entry.fileName);
 this.emitFile({type:'asset',fileName:'shift-captures-offline-assets.json',source:JSON.stringify({protocol:'shift-capture-assets-1',assets:[...names].sort().map(n=>'/'+n)})});
 }};}
export default defineConfig(({mode}) => {
  const DEBUG_BUILD = process.env.VITE_DEBUG_BUILD === "1";
  const isPreview = process.env.VERCEL_ENV === "preview";

  const BUILD_SHA =
    process.env.VERCEL_GIT_COMMIT_SHA ||
    process.env.VERCEL_GITHUB_COMMIT_SHA ||
    process.env.VERCEL_GITLAB_COMMIT_SHA ||
    "local";

  return {
    plugins: [operationsShellBuild(), react(), incidentOfflineAssets(), shiftCaptureOfflineAssets(), ...(isPreview ? [previewResources()] : [])],

    resolve: {
      alias: [
        {find:"@",replacement:path.resolve(__dirname,"./src")},
        {find:"process",replacement:"process/browser"},
        // Only this protocol platform seam changes in browser builds. Node SQL/
        // HTTP tests keep the real util.types.isProxy and Buffer capabilities.
        ...(mode==='test'?[]:[{find:/^\.\/reconciliationPlatform\.js$/,replacement:path.resolve(__dirname,"src/lib/operationsReconciliationPlatform.js")}]),
      ],
      dedupe: ["react", "react-dom", "react-router-dom"],
    },

    define: {
      "process.env": {},
      global: "window",
      __TG_BUILD_SHA__: JSON.stringify(BUILD_SHA),
    },

    test: {
      environment: "jsdom",
      globals: true,
      setupFiles: ["./src/test/setup.js"],
      css: false,
      include: [
        "src/**/*.test.{js,jsx,ts,tsx}",
      ],
    },

    // --- Build config: preview vs producción ---
    build: {
      rolldownOptions: { input: { main: path.resolve(__dirname,"index.html"), formsOffline: path.resolve(__dirname,"forms-offline.html"), incidentOffline:path.resolve(__dirname,"incident-responses-offline.html"), shiftCapturesOffline:path.resolve(__dirname,"shift-captures-offline.html") } },
      sourcemap: isPreview,
      minify: isPreview ? false : "esbuild",
      target: "es2020",
    },

    esbuild: {
      keepNames: DEBUG_BUILD,
    },
  };
});
