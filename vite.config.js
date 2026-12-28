import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { defineConfig } from "vite";
import { createTimeApi } from "./server/time-api.js";

// Vercel serves dist/404.html automatically. Mirror that behavior locally
// after files and API requests have been handled, before HTML transforms.
function missingPage(server) {
  const { root, build } = server.config;
  const dev = Boolean(server.transformIndexHtml);
  const file = resolve(root, dev ? "." : build.outDir, "404.html");
  return () =>
    server.middlewares.use(async (req, res, next) => {
      const path = req.url?.split("?")[0];
      if (
        !["GET", "HEAD"].includes(req.method) ||
        path === "/index.html" ||
        path === "/404.html"
      )
        return next();
      try {
        const source = await readFile(file, "utf8");
        const html = dev
          ? await server.transformIndexHtml("/404.html", source)
          : source;
        res.writeHead(404, { "Content-Type": "text/html; charset=utf-8" });
        res.end(html);
      } catch (error) {
        next(error);
      }
    });
}

export default defineConfig({
  root: ".",
  appType: "mpa",
  plugins: [
    {
      name: "missing-page",
      configureServer: missingPage,
      configurePreviewServer: missingPage,
    },
    {
      name: "local-time-api",
      configureServer(server) {
        const handler = createTimeApi();
        server.middlewares.use(async (req, res, next) => {
          if (req.url?.split("?")[0] !== "/api/time") return next();
          const response = await handler(
            new Request(`http://localhost${req.url}`),
          );
          res.statusCode = response.status;
          response.headers.forEach((value, key) => res.setHeader(key, value));
          res.end(await response.text());
        });
      },
    },
  ],
  build: {
    outDir: "dist",
    rolldownOptions: { input: ["index.html", "404.html"] },
  },
  server: {
    open: true,
  },
});
