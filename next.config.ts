import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  async redirects() {
    // Portfolio sub-pages keep their original routes (poster QR links and
    // shared URLs must not die); /portofolio/* aliases point to them.
    return [
      { source: "/portofolio/gabung", destination: "/join", permanent: false },
      { source: "/portofolio/poster", destination: "/poster", permanent: false },
      {
        source: "/portofolio/hall-of-fame",
        destination: "/hall-of-fame",
        permanent: false,
      },
      {
        source: "/portofolio/showcase",
        destination: "/showcase",
        permanent: false,
      },
    ];
  },
};

export default nextConfig;
