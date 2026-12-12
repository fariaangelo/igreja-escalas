"use client";
import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { fetchApi } from "@/lib/api-client";
import { botao, comBase } from "@/lib/ui";

const avisoErro = "rounded-lg border border-red-200 bg-red-50 px-4 py-3 font-semibold text-red-800";
const avisoOk = "rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 font-semibold text-emerald-800";

export default function ConfirmarEmail() {
  const { token } = useParams<{ token: string }>();
  const [estado, setEstado] = useState<"carregando" | "ok" | "erro">("carregando");
  const [mensagem, setMensagem] = useState("");

  useEffect(() => {
    let ativo = true;
    fetchApi(`/api/auth/confirmar-email/${token}`)
      .then(async (r) => {
        const j = await r.json().catch(() => ({}));
        if (!ativo) return;
        if (r.ok) {
          setEstado("ok");
          setMensagem(j.jaConfirmado
            ? "Este e-mail já estava confirmado. Pode entrar normalmente."
            : "E-mail confirmado! Sua conta está liberada para entrar.");
        } else {
          setEstado("erro");
          setMensagem(j.erro ?? "Não foi possível confirmar este e-mail.");
        }
      })
      .catch(() => {
        if (ativo) {
          setEstado("erro");
          setMensagem("Não foi possível confirmar agora. Confira sua conexão e tente de novo.");
        }
      });
    return () => { ativo = false; };
  }, [token]);

  return (
    <main className="mx-auto w-full max-w-md space-y-4 p-5 sm:p-6">
      <h1 className="text-xl font-bold">Confirmação de e-mail</h1>
      {estado === "carregando" && <p>Confirmando seu e-mail…</p>}
      {estado === "ok" && <p role="status" className={avisoOk}>{mensagem}</p>}
      {estado === "erro" && <p role="alert" className={avisoErro}>{mensagem}</p>}
      {estado !== "carregando" && (
        <>
          <a className={botao} href={comBase("/login")}>Ir para o login</a>
          {estado === "erro" && (
            <p className="text-sm text-gray-600">
              Se o link expirou, entre com seu e-mail e peça para reenviar a confirmação na tela de login.
            </p>
          )}
        </>
      )}
    </main>
  );
}
