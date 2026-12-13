import type { MetadataRoute } from "next";
const base = process.env.NEXT_PUBLIC_BASE_PATH ?? "";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Voluntia", short_name: "Voluntia", id: `${base}/`, lang: "pt-BR", display: "standalone",
    start_url: `${base}/`, scope: `${base}/`, background_color: "#0B2545", theme_color: "#0B2545",
    icons: [
      { src: `${base}/icons/voluntia-icone-192.png`, sizes: "192x192", type: "image/png", purpose: "any" },
      { src: `${base}/icons/voluntia-icone-512.png`, sizes: "512x512", type: "image/png", purpose: "any" },
      { src: `${base}/icons/voluntia-icone-maskable-512.png`, sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
