import type { NextConfig } from "next";

// Where the Express API runs. Override with API_URL in production.
const API_URL = process.env.API_URL ?? "http://localhost:4000";
const isDev = process.env.NODE_ENV === "development";

/**
 * Content Security Policy: what the browser may load and run on our pages.
 * Scripts and styles only from this site. Inline scripts stay allowed because Next.js
 * needs them; a stricter nonce-based policy would make every page render per request,
 * switching off static rendering (see node_modules/next/dist/docs/app/guides/content-security-policy.md).
 * Even so this blocks scripts from other sites, plugins, framing by other sites and
 * forms posting elsewhere.
 */
const csp = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ""}`, // eval: React dev tools in development only
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "font-src 'self'",
  `connect-src 'self'${isDev ? " ws: wss:" : ""}`, // ws: hot reload in development
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
  ...(isDev ? [] : ["upgrade-insecure-requests"]),
].join("; ");

/** Sent with every page. The API sets its own (helmet). */
const securityHeaders = [
  { key: "Content-Security-Policy", value: csp },
  { key: "X-Content-Type-Options", value: "nosniff" }, // don't guess file types
  { key: "X-Frame-Options", value: "DENY" }, // older browsers: never inside a frame
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" }, // change refs don't leak in links to other sites
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=(), usb=()" },
  { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
  // HTTPS only from now on (production only: it would stick to localhost in development).
  ...(isDev ? [] : [{ key: "Strict-Transport-Security", value: "max-age=31536000; includeSubDomains" }]),
];

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  partialPrefetching: true,
  experimental: {
    // Signed-in pages load their data in the browser after hydration (it depends on
    // the session cookie), so the server renders only a placeholder for them and
    // instant-navigation validation has nothing to inspect. Validate only the
    // segments that opt in with `export const instant = true`.
    instantInsights: { validationLevel: "manual-warning" },
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  poweredByHeader: false, // don't advertise "X-Powered-By: Next.js"
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
  // The browser calls /api/... on this same origin; Next forwards it to Express.
  // One origin means the session cookie just works and there's no CORS to manage.
  async rewrites() {
    return [{ source: "/api/:path*", destination: `${API_URL}/api/:path*` }];
  },
};

export default nextConfig;
