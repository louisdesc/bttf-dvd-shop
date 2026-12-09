import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  // Keep `next dev` from writing an AGENTS.md file at the project root.
  agentRules: false,
  experimental: {
    agentUpgrade: false,
  },
};

export default nextConfig;
