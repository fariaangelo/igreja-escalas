import type { NextConfig } from "next";
const config: NextConfig = {
  reactStrictMode: true,
  // Deploy em subcaminho (ex.: https://dominio/escala): o proxy (Coolify/Traefik)
  // faz StripPrefix de /escala e entrega na raiz ao app — por isso o basePath do Next
  // fica desligado e quem carrega o prefixo nos links/fetch é o NEXT_PUBLIC_BASE_PATH.
  // (NEXT_BASE_PATH só existe para um deploy sem strip de prefixo; não usar no Coolify.)
  ...(process.env.NEXT_BASE_PATH ? { basePath: process.env.NEXT_BASE_PATH } : {}),
  // Com o StripPrefix do proxy, os assets precisam ser pedidos sob o subcaminho
  // (/escala/_next/...) para o proxy encaminhá-los ao container (que os serve em /_next/...).
  ...(process.env.NEXT_PUBLIC_BASE_PATH ? { assetPrefix: process.env.NEXT_PUBLIC_BASE_PATH } : {}),
  async headers() {
    return [{
      source: "/(.*)",
      headers: [
        { key: "X-Content-Type-Options", value: "nosniff" },
        { key: "X-Frame-Options", value: "SAMEORIGIN" },
        { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
        { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=()" },
        // HTTPS obrigatório por 1 ano (inclui subdomínios); só envia em produção
        // para não travar http://localhost no desenvolvimento.
        ...(process.env.NODE_ENV === "production"
          ? [{ key: "Strict-Transport-Security", value: "max-age=31536000; includeSubDomains" }]
          : []),
      ],
    }];
  },
  experimental: {
    // Volta/avanço entre telas fica instantâneo por 30s (depois revalida sozinho),
    // em vez de recarregar os dados da página em toda navegação.
    staleTimes: { dynamic: 30, static: 180 },
  },
};
export default config;
