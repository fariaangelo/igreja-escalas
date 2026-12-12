"use client";
import { useState } from "react";
import { fetchApi } from "@/lib/api-client";

export default function Logo({ logo }: { logo?: string | null }) {
  const [msg, setMsg] = useState("");

  async function salvar(novoLogo: string | null) {
    const r = await fetchApi("/api/logo", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ logo: novoLogo }) });
    if (r.ok) window.location.reload();
    else {
      const j = await r.json().catch(() => ({}));
      setMsg(Object.values(j.detalhes ?? {}).flat().join(". ") || j.erro || "Não foi possível salvar a logomarca.");
    }
  }

  // Reduz a imagem no navegador antes de enviar, descendo o tamanho até caber
  // no limite do servidor (logos muito detalhadas em PNG podem passar de 400 KB).
  async function escolher(arquivo?: File) {
    if (!arquivo) return;
    try {
      const img = await createImageBitmap(arquivo);
      let dadosUrl = "";
      for (const maximo of [320, 256, 192, 128]) {
        const escala = Math.min(1, maximo / Math.max(img.width, img.height));
        const tela = document.createElement("canvas");
        tela.width = Math.max(1, Math.round(img.width * escala));
        tela.height = Math.max(1, Math.round(img.height * escala));
        tela.getContext("2d")!.drawImage(img, 0, 0, tela.width, tela.height);
        dadosUrl = tela.toDataURL("image/png");
        if (dadosUrl.length <= 380_000) break;
      }
      await salvar(dadosUrl);
    } catch {
      setMsg("Escolha uma imagem PNG ou JPG.");
    }
  }

  return (
    <section className="space-y-2 border-t border-gray-100 pt-3">
      <h3 className="text-base font-bold text-gray-800">Logomarca da igreja</h3>
      {logo ? (
        <p className="flex items-center gap-3">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={logo} alt="Logomarca atual" className="h-20 w-auto max-w-xs rounded-xl border border-gray-200 bg-white p-1 object-contain" />
          <span className="text-sm text-gray-600">Esta é a imagem exibida no topo do aplicativo. Escolha outra para trocar.</span>
        </p>
      ) : (
        <p className="text-sm text-gray-600">Nenhuma logomarca enviada ainda — o topo mostra apenas o nome da igreja.</p>
      )}
      <input type="file" accept="image/png,image/jpeg" className="w-full" aria-label="Escolher logomarca"
        onChange={(e) => void escolher(e.target.files?.[0])} />
      {logo && (
        <button className="font-semibold text-red-700 underline" onClick={() => void salvar(null)}>Remover logomarca</button>
      )}
      {msg && <p role="alert" className="font-bold text-red-700">{msg}</p>}
    </section>
  );
}
