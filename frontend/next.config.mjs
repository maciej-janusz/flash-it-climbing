import createNextIntlPlugin from 'next-intl/plugin';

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

export default withNextIntl(nextConfig);
