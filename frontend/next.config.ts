import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Cache Components (on by default in create-next-app 16) is left off: pages read the auth
  // cookie and fetch with cache: "no-store" (design 6.3), which is plain dynamic rendering.
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
