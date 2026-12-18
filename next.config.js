/** @type {import('next').NextConfig} */

// En-têtes de sécurité appliqués à toutes les réponses.
// (Ils étaient auparavant dans next.config.mjs, ignoré car next.config.js a priorité.)
const securityHeaders = [
  { key: "X-Frame-Options", value: "DENY" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" },
];

const nextConfig = {
  poweredByHeader: false,
  experimental: {
    serverActions: {
      bodySizeLimit: "50mb",
    },
    typedRoutes: true,
    // Textes des codes découpés en articles, lus sur disque par la bibliothèque.
    outputFileTracingIncludes: {
      "/api/v1/bibliotheque/textes/**": ["./src/data/textes/**"],
      "/bibliotheque/textes/**": ["./src/data/textes/**"],
      "/library/texts/**": ["./src/data/textes/**"],
    },
  },
  typescript: {
    ignoreBuildErrors: false,
  },
  eslint: {
    ignoreDuringBuilds: true,
  },
  async headers() {
    return [{ source: "/(.*)", headers: securityHeaders }];
  },
};

module.exports = nextConfig;
