import type { MetadataRoute } from "next";
const base = process.env.NEXT_PUBLIC_BASE_PATH ?? "";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Escala Igreja", short_name: "Escala Igreja", lang: "pt-BR", display: "standalone",
    start_url: `${base}/`, scope: `${base}/`, background_color: "#1e3a8a", theme_color: "#1e3a8a",
    icons: [192, 512].map((t) => ({ src: `${base}/icons/icone-${t}.png`, sizes: `${t}x${t}`, type: "image/png", purpose: "any" })),
  };
}
