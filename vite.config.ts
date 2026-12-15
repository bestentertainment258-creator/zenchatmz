// @lovable.dev/vite-tanstack-config already includes the following — do NOT add them manually
// or the app will break with duplicate plugins:
//   - TanStack devtools (dev-only, first), tanstackStart, viteReact, tailwindcss, tsConfigPaths,
//     nitro (build-only using cloudflare as a default target), VITE_* env injection, @ path alias,
//     React/TanStack dedupe, error logger plugins, and sandbox detection (port/host/strictPort).
// Never set ssr.external or resolve.external: the Worker has no runtime module resolution, so
// the build fails. Never add compression (compressPublicAssets, vite-plugin-compression):
// hosting already compresses at the edge.
// You can pass additional config via defineConfig({ vite: { ... }, etc... }) if needed.
import { defineConfig } from "@lovable.dev/vite-tanstack-config";
import { VitePWA } from "vite-plugin-pwa";

export default defineConfig({
  tanstackStart: {
    // Redirect TanStack Start's bundled server entry to src/server.ts (our SSR error wrapper).
    // nitro/vite builds from this
    server: { entry: "server" },
  },
  vite: {
    plugins: [
      // Service worker for Android installability (older Chrome, Samsung Internet and other
      // Chromium browsers require one with a fetch handler). Registered only by src/lib/sw-register.ts.
      VitePWA({
        filename: "sw.js",
        registerType: "autoUpdate",
        injectRegister: null,
        devOptions: { enabled: false },
        manifest: false, // public/manifest.webmanifest is the single manifest
        outDir: "dist/client", // client build output (served at the site root)
        workbox: {
          navigateFallback: null,
          // Precache route chunks too: loaded offline HTML must be able to start the app.
          globPatterns: ["assets/*.{css,js}"],
          maximumFileSizeToCacheInBytes: 5 * 1024 * 1024,
          cleanupOutdatedCaches: true,
          clientsClaim: true,
          skipWaiting: true,
          runtimeCaching: [
            {
              // Hashed build files never change, so a cached copy is always correct.
              urlPattern: ({ url, sameOrigin }) => sameOrigin && /^\/assets\/.+-[\w-]+\.(js|css)$/.test(url.pathname),
              handler: "CacheFirst",
              options: { cacheName: "zen-assets", expiration: { maxEntries: 200, maxAgeSeconds: 60 * 60 * 24 * 30 } },
            },
            {
              urlPattern: ({ request, url }) => request.mode === "navigate" && (url.pathname === "/" || ["/conversas", "/momentos", "/chamadas"].includes(url.pathname) || /^\/conversa\/[^/]+$/.test(url.pathname)),
              handler: "NetworkFirst",
              options: { networkTimeoutSeconds: 4 },
            },
          ],
        },
      }),
    ],
  },
});
