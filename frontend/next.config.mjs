import createNextIntlPlugin from 'next-intl/plugin';
import { withSentryConfig } from '@sentry/nextjs';

const withNextIntl = createNextIntlPlugin(
  './i18n/request.ts'
);

// Where uploaded media is served from. Mirrors the backend's S3_PUBLIC_URL: MinIO's own
// port in development, the main domain (proxied under /{bucket}/) in production.
// Read at build time — image config is baked into the build manifest, so this has to be
// a build arg in Docker, not a runtime env var.
const MEDIA_ORIGIN = new URL(process.env.MEDIA_URL ?? "http://localhost:9000");

// Optimization is a production concern, and in development it cannot work anyway: media
// lives on MinIO at localhost:9000, which inside the frontend container points at the
// container itself and which Next rejects outright as a loopback address. Development
// therefore serves the original files, exactly as it did before.
const OPTIMIZE_IMAGES = MEDIA_ORIGIN.protocol === "https:";

// Origins the browser is allowed to talk to besides our own. Derived from the same env vars
// the client code reads, so the policy follows whatever the deployment is configured with.
const API_ORIGIN = new URL(process.env.NEXT_PUBLIC_API_BASE_URL || "http://localhost:8000");
const WS_ORIGIN = `${API_ORIGIN.protocol === "https:" ? "wss" : "ws"}://${API_ORIGIN.host}`;
const SENTRY_ORIGIN = (() => {
  try {
    return new URL(process.env.NEXT_PUBLIC_SENTRY_DSN ?? "").origin;
  } catch {
    return "";
  }
})();

// Report-only on purpose: Next.js hydration relies on inline scripts, so 'unsafe-inline' is
// still allowed until nonces are wired in, and a policy that blocks something legitimate
// should show up in the console first rather than break a page. Switch the header name to
// Content-Security-Policy once the console is clean in production.
const isDev = process.env.NODE_ENV !== "production";
const CONTENT_SECURITY_POLICY = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ""} https://www.googletagmanager.com`,
  "style-src 'self' 'unsafe-inline'",
  `img-src 'self' data: blob: ${MEDIA_ORIGIN.origin} https://lh3.googleusercontent.com https://i.ytimg.com https://img.youtube.com https://i.vimeocdn.com https://*.tile.openstreetmap.org https://unpkg.com https://www.googletagmanager.com https://*.google-analytics.com`,
  `media-src 'self' blob: ${MEDIA_ORIGIN.origin}`,
  "font-src 'self' data:",
  `connect-src 'self' ${API_ORIGIN.origin} ${WS_ORIGIN} ${MEDIA_ORIGIN.origin} ${SENTRY_ORIGIN} https://*.google-analytics.com https://*.analytics.google.com https://www.googletagmanager.com`,
  "frame-src https://www.youtube.com https://player.vimeo.com",
  "worker-src 'self' blob:",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'self'",
].join("; ");

/** @type {import('next').NextConfig} */
const nextConfig = {
  images: {
    unoptimized: !OPTIMIZE_IMAGES,

    // Every host listed here is one the optimizer will fetch on demand for any caller
    // who can hit /_next/image. A wildcard would turn that route into an open proxy
    // against arbitrary URLs, so the list stays exactly as long as the app needs:
    // our own media bucket, Google avatars from OAuth, and video-platform thumbnails.
    remotePatterns: [
      {
        protocol: MEDIA_ORIGIN.protocol.replace(":", ""),
        hostname: MEDIA_ORIGIN.hostname,
        port: MEDIA_ORIGIN.port,
        pathname: "/**",
      },
      { protocol: "https", hostname: "lh3.googleusercontent.com" },
      { protocol: "https", hostname: "i.ytimg.com" },
      { protocol: "https", hostname: "img.youtube.com" },
      { protocol: "https", hostname: "i.vimeocdn.com" },
    ],

    // WebP only, deliberately. It is ~25-35% smaller than the source JPEG/PNG at
    // equivalent quality and universally supported. AVIF would save more but costs
    // markedly more CPU per encode, and the optimizer shares a container with SSR on a
    // single VPS — worth revisiting once encoding is measured under real traffic.
    formats: ["image/webp"],

    // Stored objects are content-addressed by UUID and never rewritten, so an optimized
    // variant stays valid forever. A year keeps re-encodes to genuinely-new uploads.
    minimumCacheTTL: 31_536_000,

    // Uploads are capped at 1920px wide by the backend, so larger candidates would only
    // ever produce duplicate cache entries at the source resolution.
    deviceSizes: [384, 640, 750, 828, 1080, 1200, 1920],
    imageSizes: [32, 48, 64, 96, 128, 256, 384],

    // Defence in depth: the bucket already rejects SVG at upload, and nothing should
    // reach the optimizer as markup.
    dangerouslyAllowSVG: false,
    contentDispositionType: "attachment",
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [{ key: "Content-Security-Policy-Report-Only", value: CONTENT_SECURITY_POLICY }],
      },
    ];
  },
  logging: {
    // Server Function invocations are logged with their raw arguments in dev
    // by default, which would print plaintext passwords from loginAction/registerAction.
    serverFunctions: false,
  },

  // Dev-only same-origin proxy for media, mirroring what nginx already does in production
  // (proxying MinIO under the app's own domain). Needed for the client-side PDF export,
  // which rasterizes scheme/media images onto a <canvas>: that requires same-origin (or
  // CORS-enabled) responses, and MinIO here doesn't support the S3 PutBucketCors API. In
  // dev the frontend (localhost:3000) and MinIO (localhost:9000) are genuinely different
  // origins, so lib/utils/pdfExport.ts's toExportableImageUrl() rewrites export-path image
  // URLs through this proxy; in production the URLs are already same-origin and never hit
  // it. `minio` (not MEDIA_ORIGIN, which is the browser-facing localhost:9000) is the
  // docker-compose service name — the frontend container reaches it over the internal
  // network the same way the backend's S3_ENDPOINT_URL does.
  async rewrites() {
    if (OPTIMIZE_IMAGES) return [];
    return [{ source: "/media-proxy/:path*", destination: "http://minio:9000/:path*" }];
  },
};

const configWithIntl = withNextIntl(nextConfig);

// Only enable Sentry source map upload once org/project/auth token are configured.
// Without SENTRY_AUTH_TOKEN, the app still reports errors at runtime — this only
// controls uploading readable source maps for stack traces.
export default process.env.SENTRY_AUTH_TOKEN
  ? withSentryConfig(configWithIntl, {
      org: process.env.SENTRY_ORG,
      project: process.env.SENTRY_PROJECT,
      silent: true,
      widenClientFileUpload: true,
    })
  : configWithIntl;
