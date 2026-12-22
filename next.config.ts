import type { NextConfig } from "next";

import { assertVercelDeploymentEnvironment } from "./lib/config/deployment-env";

assertVercelDeploymentEnvironment(process.env);

const nextConfig: NextConfig = {
  poweredByHeader: false,
  allowedDevOrigins: ["127.0.0.1"],
  images: {
    remotePatterns: [
      { protocol: "http", hostname: "127.0.0.1", port: "54321", pathname: "/storage/v1/object/sign/**" },
      { protocol: "https", hostname: "*.supabase.co", pathname: "/storage/v1/object/sign/**" },
    ],
  },
  async redirects() {
    return [
      { source: "/home", destination: "/", permanent: true },
      { source: "/auto-verkopen-als-particulier", destination: "/hoe-werkt-het", permanent: true },
      { source: "/wat-is-de-dagwaarde-van-uw-auto", destination: "/auto-aanmelden", permanent: true },
      { source: "/auto-verkopen-aan-een-opkoper", destination: "/hoe-werkt-het", permanent: true },
    ];
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
        ],
      },
      {
        source: "/auto-aanmelden",
        headers: [
          { key: "Permissions-Policy", value: "camera=(self), microphone=(), geolocation=()" },
        ],
      },
    ];
  },
};

export default nextConfig;
