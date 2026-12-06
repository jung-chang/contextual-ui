import react from "@vitejs/plugin-react";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { defineConfig, type Plugin } from "vite";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const PLUGIN = path.resolve(HERE, "../..");
const NM = path.join(HERE, "node_modules");

/** Answers the gallery's RPCs with the plugin's own server code, as the Paseo daemon would. */
function rpc(): Plugin {
  return {
    name: "contextual-ui-rpc",
    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        if (!req.url?.startsWith("/rpc/")) return next();
        const name = req.url.slice(5);
        let body = "";
        for await (const chunk of req) body += chunk;
        const input = body ? JSON.parse(body) : {};
        const prev = process.cwd();
        process.chdir(PLUGIN);
        try {
          const ds = await server.ssrLoadModule(path.join(PLUGIN, "server/data-source.ts"));
          let out: unknown;
          switch (name) {
            case "genui.gallery_list":
              out = { names: await ds.listGallery() };
              break;
            case "genui.gallery_get":
              out = { source: await ds.readGallerySpec(input.name) };
              break;
            case "genui.gallery_data":
            case "genui.load_data":
              out = await ds.loadGalleryFile(input.path, { raw: input.raw });
              break;
            case "genui.gallery_image":
            case "genui.load_image":
              out = await ds.loadGalleryImage(input.path);
              break;
            case "genui.gallery_audio":
              out = await ds.loadGalleryAudio(input.path);
              break;
            default:
              out = { ok: false, error: `${name} is not available in the screenshot tool` };
          }
          res.setHeader("content-type", "application/json");
          res.end(JSON.stringify(out));
        } catch (e) {
          res.statusCode = 500;
          res.end(String(e));
        } finally {
          process.chdir(prev);
        }
      });
    },
  };
}

export default defineConfig({
  root: HERE,
  plugins: [react(), rpc()],
  define: { __DEV__: "false", "process.env.NODE_ENV": JSON.stringify("development") },
  resolve: {
    alias: [
      { find: /^react-native$/, replacement: path.join(NM, "react-native-web") },
      { find: /^react$/, replacement: path.join(NM, "react") },
      { find: /^react\/(.*)$/, replacement: path.join(NM, "react/$1") },
      { find: /^react-dom$/, replacement: path.join(NM, "react-dom") },
      { find: /^react-dom\/(.*)$/, replacement: path.join(NM, "react-dom/$1") },
      { find: /^@getpaseo\/plugin\/client\/(react-native|ui)$/, replacement: path.join(HERE, "src/paseo-ui.tsx") },
      { find: /^@getpaseo\/plugin\/client$/, replacement: path.join(HERE, "src/paseo-client.ts") },
    ],
    dedupe: ["react", "react-dom"],
  },
  server: { port: 5199, strictPort: true, fs: { allow: [PLUGIN] } },
  optimizeDeps: { include: ["react-native-web", "lucide-react", "react", "react-dom"] },
});
