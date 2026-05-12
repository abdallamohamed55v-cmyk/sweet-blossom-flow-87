/**
 * TanStack Start project seed.
 *
 * These are the exact files Lovable injects into every new project:
 *   - configs (package.json, vite.config.ts, tsconfig.json, wrangler.jsonc, components.json, eslint.config.js)
 *   - dotfiles (.gitignore, .prettierrc, .prettierignore)
 *   - bootstrap (src/router.tsx, src/server.ts, src/start.ts)
 *   - core (src/styles.css, src/routes/__root.tsx, src/routes/index.tsx, src/lib/*, src/hooks/*)
 *   - shadcn UI (src/components/ui/*  — 47 files)
 *
 * Excluded from injection: .git, .lovable/, src/routeTree.gen.ts (auto-generated),
 * tsconfig.tsbuildinfo (cache).
 *
 * Files are loaded as raw strings at build time via Vite's import.meta.glob.
 */

// Use Vite glob import to bundle every template file as raw text.
// `?raw` gives us the file content as a string. `eager: true` inlines them at build time.
const rawFiles = import.meta.glob("./seed-templates/**/*", {
  query: "?raw",
  import: "default",
  eager: true,
}) as Record<string, string>;

export interface SeedFile {
  path: string;
  content: string;
}

/**
 * Strip the `./seed-templates/` prefix so the path matches what we want
 * inside the AI project's virtual filesystem.
 */
function stripPrefix(absPath: string): string {
  return absPath.replace(/^\.\/seed-templates\//, "");
}

export const BUILD_SEED_FILES: SeedFile[] = Object.entries(rawFiles)
  .map(([k, v]) => ({ path: stripPrefix(k), content: v }))
  // Defensive — drop anything that slipped through despite our cleanup.
  .filter((f) =>
    !f.path.startsWith(".git/") &&
    !f.path.startsWith(".lovable/") &&
    f.path !== "tsconfig.tsbuildinfo" &&
    f.path !== "src/routeTree.gen.ts"
  );

export function getSeedFile(path: string): string | undefined {
  return BUILD_SEED_FILES.find((f) => f.path === path)?.content;
}
