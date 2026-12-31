import { defineConfig } from "vite";
import { tanstackStart } from "@tanstack/react-start/plugin/vite";
import viteReact from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { nitro } from "nitro/vite";

export default defineConfig(({ command, isPreview, mode }) => ({
  server: {
    host: "0.0.0.0",
    port: 8080,
    strictPort: true,
  },
  preview: {
    host: "127.0.0.1",
    port: 8081,
    strictPort: true,
  },
  resolve: { tsconfigPaths: true },
  build: {
    rolldownOptions: {
      // TanStack Router ships `use client` compatibility directives. Meridian
      // does not use React Server Components, so Rolldown's directive warning
      // is noise for this app's Vite and Nitro bundles.
      checks: { moduleLevelDirective: false },
      output: {
        codeSplitting: {
          groups: [
            {
              name: "questions-clf",
              test: /src\/data\/questions\/(?:foundations|cloud-concepts|security-compliance|technology-services|billing-support)\.ts$/,
            },
            {
              name: "questions-saa",
              test: /src\/data\/questions\/(?:compute|network|security|data|resilience|cost)\.ts$/,
            },
            {
              name: "questions-scs",
              test: /src\/data\/questions\/scs-.*\.ts$/,
            },
          ],
        },
      },
    },
  },
  plugins: [
    tailwindcss(),
    tanstackStart(),
    ...(command === "build" || isPreview
      ? [
          nitro({
            preset: mode === "local-production" ? "node_server" : "vercel",
            vercel: {
              functions: { runtime: "nodejs24.x" },
            },
            hooks: {
              "rollup:before": (_nitro, config) => {
                const groups = config.output?.codeSplitting;
                if (groups && typeof groups === "object" && Array.isArray(groups.groups)) {
                  for (const group of groups.groups) {
                    if (typeof group.name === "function" && !group.debugName) {
                      group.debugName = "Nitro dependency chunks";
                    }
                  }
                }
              },
            },
          }),
        ]
      : []),
    viteReact(),
  ],
}));
