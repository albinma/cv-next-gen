import mdx from "@astrojs/mdx";
import { defineConfig } from "astro/config";
import { siteUrl } from "./src/site/config.ts";

// Pure static output: no adapter, no server endpoint that runs on demand and
// no Worker code (docs/SPEC.md section 3).
export default defineConfig({
  site: siteUrl,
  srcDir: "./src/site",
  publicDir: "./src/site/public",
  // Every page is a folder with an index.html, addressed with a trailing
  // slash, so a canonical link and the address served are the same.
  trailingSlash: "always",
  build: {
    format: "directory",
    // Nothing is inline: the content security policy allows only files
    // from the site itself (docs/SPEC.md section 11).
    inlineStylesheets: "never",
  },
  integrations: [mdx()],
  vite: {
    build: {
      // An inlined asset is a data: URI, which the policy refuses.
      assetsInlineLimit: 0,
    },
  },
});
