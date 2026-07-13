/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // `npm run typecheck` (tsc --noEmit) is the source of truth for type safety.
  // Next 16's built-in build-time TS check has a Turbopack bug in this environment
  // ("The 'id' argument must be of type string. Received undefined"), so it's disabled here.
  typescript: {
    ignoreBuildErrors: true,
  },
};

export default nextConfig;
