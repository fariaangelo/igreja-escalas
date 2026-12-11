"use client";
import { useState, type InputHTMLAttributes } from "react";
import { campo } from "@/lib/ui";
import { IconeOlho, IconeOlhoFechado } from "@/lib/icones";

// Campo de senha com botão de olhinho para mostrar/ocultar o texto digitado.
export default function SenhaInput({ className, ...props }: Omit<InputHTMLAttributes<HTMLInputElement>, "type">) {
  const [visivel, setVisivel] = useState(false);
  return (
    <div className="relative">
      <input {...props} type={visivel ? "text" : "password"} className={`${campo} pr-11 ${className ?? ""}`} />
      <button type="button" tabIndex={-1}
        className="absolute inset-y-0 right-0 flex items-center px-3 text-gray-500 transition hover:text-gray-800"
        onClick={() => setVisivel((v) => !v)}
        aria-label={visivel ? "Ocultar senha" : "Mostrar senha"}
        title={visivel ? "Ocultar senha" : "Mostrar senha"}>
        {visivel ? <IconeOlhoFechado /> : <IconeOlho />}
      </button>
    </div>
  );
}
