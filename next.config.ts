import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // El indicador de desarrollo va arriba para no tapar la barra inferior del celular.
  devIndicators: { position: "top-right" },
  cacheComponents: true,
  partialPrefetching: true,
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
