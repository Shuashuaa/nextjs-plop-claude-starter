import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Pin the workspace root to this project. Without it, Next infers the parent
  // directory's lockfile (this starter is nested inside another repo) as root.
  turbopack: {
    root: __dirname,
  },
};

export default nextConfig;
