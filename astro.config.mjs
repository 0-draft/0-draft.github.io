// @ts-check
import { defineConfig, fontProviders } from "astro/config";

export default defineConfig({
  site: "https://0-draft.github.io",
  fonts: [
    // Redaction: a court-document serif, worn down as if faxed and photocopied. The clean
    // cut sets the text; a worn one (35) sets the names, like a draft run through the copier.
    {
      provider: fontProviders.google(),
      name: "Redaction",
      cssVariable: "--font-text",
      weights: [400, 700],
      styles: ["normal", "italic"],
      subsets: ["latin"],
      fallbacks: ["Georgia", "Times New Roman", "serif"],
    },
    {
      provider: fontProviders.google(),
      name: "Redaction 35",
      cssVariable: "--font-display",
      weights: [700],
      styles: ["normal"],
      subsets: ["latin"],
      fallbacks: ["Georgia", "Times New Roman", "serif"],
    },
    {
      provider: fontProviders.google(),
      name: "Fragment Mono",
      cssVariable: "--font-mono",
      weights: [400],
      styles: ["normal"],
      subsets: ["latin"],
      fallbacks: ["ui-monospace", "monospace"],
    },
  ],
  security: {
    csp: {
      scriptDirective: { resources: ["'self'", "https://gc.zgo.at"] },
      directives: [
        "default-src 'self'",
        "img-src 'self'",
        "connect-src 'self' https://kanywst.goatcounter.com",
        "frame-src https://0-draft.github.io",
        "object-src 'none'",
        "font-src 'self'",
        "base-uri 'none'",
        "form-action 'none'",
      ],
    },
  },
});
