import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Lets the test suite build a second copy of the app with different settings.
  distDir: process.env.NEXT_DIST_DIR || ".next",
  experimental: {
    // Fridge photos are resized on the device, but allow some headroom.
    serverActions: { bodySizeLimit: "6mb" },
  },
  async headers() {
    return [
      {
        source: "/sw.js",
        headers: [
          { key: "Cache-Control", value: "no-cache, no-store, must-revalidate" },
          { key: "Service-Worker-Allowed", value: "/" },
        ],
      },
    ];
  },
};

export default nextConfig;
