import type { MetadataRoute } from "next";
const base = process.env.NEXT_PUBLIC_BASE_PATH ?? "";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Voluntia", short_name: "Voluntia", lang: "pt-BR", display: "standalone",
    start_url: `${base}/`, scope: `${base}/`, background_color: "#0B2545", theme_color: "#0B2545",
    icons: [192, 512].map((t) => ({ src: `${base}/icons/voluntia-icone-${t}.png`, sizes: `${t}x${t}`, type: "image/png", purpose: "any" })),
  };
}
