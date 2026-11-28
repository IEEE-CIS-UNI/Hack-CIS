import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  poweredByHeader: false,
  // El track de Manantial se llama «Educación» y su dirección es /tracks/educacion. Por dentro sigue siendo «cloud»
  // (lo usan la base y el bot), así que las direcciones anteriores redirigen y la nueva muestra esa misma página.
  async redirects() {
    return ["nube", "cloud"].map((s) => ({ source: `/tracks/${s}`, destination: "/tracks/educacion", permanent: true }));
  },
  async rewrites() {
    return [{ source: "/tracks/educacion", destination: "/tracks/cloud" }];
  },
};

export default nextConfig;
