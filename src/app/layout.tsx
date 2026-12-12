import "./globals.css";
import { comBase } from "@/lib/ui";
import { prisma } from "@/lib/prisma";
import MenuPrincipal from "./MenuPrincipal";
import ServiceWorker from "./ServiceWorker";

export const metadata = { title: "Escala Igreja", description: "Escalas, cultos e louvores da igreja" };
export const dynamic = "force-dynamic"; // o logo vem do banco

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  // Uma instalação por igreja.
  const nome = "Escala Igreja";
  let igreja: { nome: string; temLogo: boolean } | null = null;
  try {
    // Só pergunta se há logo (sem trazer o base64): a imagem vem de /api/logo, com cache.
    const rows = await prisma.$queryRaw<{ nome: string; temLogo: boolean }[]>`
      SELECT nome, logo IS NOT NULL AS "temLogo" FROM igrejas ORDER BY "criadaEm" ASC LIMIT 1`;
    igreja = rows[0] ?? null;
  } catch (e) {
    // Não derruba a página se o banco estiver fora, mas deixa o erro visível no log
    // (foi assim que a falta da coluna "logo" ficou invisível por um tempo).
    console.error("layout: não foi possível carregar nome/logo da igreja", e);
  }
  return (
    <html lang="pt-BR" suppressHydrationWarning>
      <body className="text-[15px] leading-normal">
        {/* Tema claro/escuro salvo: aplica antes da primeira pintura (evita flash) */}
        <script dangerouslySetInnerHTML={{ __html: `try{var t=localStorage.getItem('tema');if(t==='escuro'||(!t&&window.matchMedia('(prefers-color-scheme: dark)').matches))document.documentElement.classList.add('dark')}catch(e){}` }} />
        <header className="topo">
          <div className="mx-auto flex w-full max-w-6xl items-center justify-between gap-3 px-4 py-2.5">
            <a href={comBase("/")} className="flex min-w-0 items-center gap-3 font-bold">
              {igreja?.temLogo && (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={comBase("/api/logo")} alt="" className="h-12 w-auto max-w-44 shrink-0 rounded-xl bg-white p-1 object-contain" />
              )}
              <span className="truncate">{igreja?.nome ?? nome}</span>
            </a>
          </div>
          <MenuPrincipal />
        </header>
        <ServiceWorker />
        {children}
        <footer className="mx-auto w-full max-w-6xl px-4 pb-6 pt-2 text-center text-xs text-gray-500">
          Desenvolvido por Ângelo Faria · Distribuído sob a licença{" "}
          <a className="underline hover:text-indigo-700" href="https://polyformproject.org/licenses/noncommercial/1.0.0" target="_blank" rel="noreferrer">
            PolyForm Noncommercial 1.0.0
          </a>
        </footer>
      </body>
    </html>
  );
}
