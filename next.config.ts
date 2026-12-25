import type { NextConfig } from "next";

const live = process.env.NEXT_PUBLIC_API_MODE === "live";
const backendUrl = process.env.FLASK_BACKEND_URL || "http://localhost:5000";

const nextConfig: NextConfig = {
  devIndicators: false,
  // The public demo runs entirely in the browser. Only a live build proxies to the Flask host.
  async rewrites() {
    if (!live) return [];
    return [
      { source: "/api/:path*", destination: `${backendUrl}/api/:path*` },
      { source: "/video_feed", destination: `${backendUrl}/video_feed` },
    ];
  },
};

export default nextConfig;
