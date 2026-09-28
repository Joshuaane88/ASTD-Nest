import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Pin the workspace root to this project. Without this, Turbopack can infer
  // the wrong root when unrelated lockfiles exist higher up the filesystem.
  turbopack: {
    root: __dirname,
  },
};

export default nextConfig;
