import type { NextConfig } from "next";
const config: NextConfig = {
  reactStrictMode: true,
  // Deploy em subcaminho (ex.: https://dominio/escala): definir NEXT_PUBLIC_BASE_PATH=/escala no build.
  ...(process.env.NEXT_PUBLIC_BASE_PATH ? { basePath: process.env.NEXT_PUBLIC_BASE_PATH } : {}),
  experimental: {
    // Volta/avanço entre telas fica instantâneo por 30s (depois revalida sozinho),
    // em vez de recarregar os dados da página em toda navegação.
    staleTimes: { dynamic: 30, static: 180 },
  },
};
export default config;
