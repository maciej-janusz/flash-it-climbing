import createNextIntlPlugin from 'next-intl/plugin';
import { withSentryConfig } from '@sentry/nextjs';

const withNextIntl = createNextIntlPlugin(
  './i18n/request.ts'
);

/** @type {import('next').NextConfig} */
const nextConfig = {
  images: {
    unoptimized: true,
    remotePatterns: [
      { protocol: "https", hostname: "**" },
      { protocol: "http", hostname: "**" },
    ],
  },
  logging: {
    // Server Function invocations are logged with their raw arguments in dev
    // by default, which would print plaintext passwords from loginAction/registerAction.
    serverFunctions: false,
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
