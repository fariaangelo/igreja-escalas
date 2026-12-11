import type { NextConfig } from "next";
const config: NextConfig = {
  reactStrictMode: true,
  experimental: {
    // Volta/avanço entre telas fica instantâneo por 30s (depois revalida sozinho),
    // em vez de recarregar os dados da página em toda navegação.
    staleTimes: { dynamic: 30, static: 180 },
  },
};
export default config;
