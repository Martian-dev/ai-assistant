import type { NextConfig } from "next";

const isProductionBuild = process.env.NODE_ENV === "production";

const nextConfig: NextConfig = {
  /* config options here */
  transpilePackages: ["three"],
  typescript: {
    ignoreBuildErrors: isProductionBuild,
  },
};

export default nextConfig;

