# Checklist de segurança (instruções do vídeo)

Instruções preservadas a pedido do administrador (transcrição das legendas do vídeo
`https://youtube.com/shorts/Det7I8zgGkc`), aplicadas neste projeto.
Legenda automática do YouTube — pequenas diferenças de grafia são possíveis.

## Checklist

1. Configurar uma autenticação adequada;
2. Esconder as chaves de API;
3. Proteger o banco de dados;
4. Exigir HTTPS;
5. Armazenar senhas com hash;
6. Validar formulários no servidor;
7. Proteger contra XSS;
8. Registrar e monitorar atividades suspeitas;
9. Restringir rotas de administrador;
10. Usar consultas parametrizadas;
11. Conferir variáveis de ambiente;
12. Adicionar limites de requisições (rate limit);
13. Restringir configurações de CORS;
14. Adicionar cabeçalhos de segurança;
15. Proteger cookies de sessão;
16. Adicionar proteção contra CSRF;
17. Fazer links de redefinição de senha expirarem;
18. Restringir tipos e tamanhos de arquivos enviados;
19. Verificar preços e pagamentos;
20. Desativar modo de depuração em produção;
21. Atualizar dependências vulneráveis;
22. Remover pacotes não utilizados;
23. Verificar se há arquivos expostos;
24. Procurar segredos vazados no histórico do Git;
25. Revogar e substituir chaves comprometidas;
26. Fazer revisão completa de segurança;
27. Testar as proteções e entregar relatório com falhas encontradas e correções.

## Auditoria e correções (2026-12-18)

| # | Item | Situação | Onde / detalhe |
|---|------|----------|----------------|
| 1 | Autenticação adequada | Já OK | JWT de acesso (15 min) + refresh (30 dias) em cookie httpOnly; hash de senha; MFA TOTP opcional |
| 2 | Chaves de API escondidas | Já OK | `.env` fora do git; segredos só em variáveis de ambiente ou no banco criptografado (SMTP/TOTP/Spotify) |
| 3 | Banco de dados protegido | Já OK | Rede Docker interna; sem porta pública; usuário dedicado |
| 4 | HTTPS exigido | **Corrigido** | `next.config.ts`: `Strict-Transport-Security: max-age=31536000; includeSubDomains` (só em produção), além do TLS do proxy |
| 5 | Senhas com hash | Já OK | bcrypt/argon2 em `src/server/auth` |
| 6 | Validação no servidor | Já OK | Zod em todas as rotas (`src/server/schemas`, `services`) |
| 7 | XSS | Já OK | React escapa por padrão; único `dangerouslySetInnerHTML` é script estático de tema |
| 8 | Registro/monitoramento | Já OK | `audit_log` (login, mudanças de escala, configurações, setup) |
| 9 | Rotas de admin restritas | Já OK | `exigir(podeAdministrar/podeCadastrarMusica…)` em serviços e rotas |
| 10 | Consultas parametrizadas | Já OK | Prisma (parametrizado); único SQL bruto é `pg_advisory_xact_lock` fixo |
| 11 | Variáveis de ambiente | Já OK | `src/lib/env.ts` valida ao subir; `.env.example` sem segredos |
| 12 | Limite de requisições | **Corrigido** | Limitador em memória: login/MFA (5/30 por IP), reenvio de e-mail (3/15 min), **`/api/setup` (5/15 min por IP — adicionado nesta revisão)** |
| 13 | CORS restrito | Já OK | API só é chamada pelo próprio domínio (sem CORS aberto) |
| 14 | Cabeçalhos de segurança | **Corrigido** | `next.config.ts`: HSTS + nosniff, X-Frame-Options SAMEORIGIN, referrer-policy, permissions-policy |
| 15 | Cookies de sessão | Já OK | `httpOnly`, `sameSite=lax`, `secure` em produção, `path` restrito |
| 16 | CSRF | **Corrigido** | `src/server/http.ts`: todo POST/PUT/PATCH/DELETE passa por `rota`, que agora exige `Origin`/`Referer` do próprio domínio (host recebido + `X-Forwarded-Host`); origem divergente → **403**. Cookies de escrita são `SameSite=Lax` + token no header `Authorization` |
| 17 | Links de senha expiram | Já OK | `RESET_TTL_MIN=45` e `CONVITE_TTL_DIAS=7` |
| 18 | Tipos/tamanhos de upload | Já OK | Upload de logo validado (PNG base64, ≤400 KB, MIME conferido) |
| 19 | Preços/pagamentos | N/A | App não tem cobrança |
| 20 | Depuração desligada em produção | Já OK | `NODE_ENV=production`, `next start`; erro interno responde só "Erro interno" |
| 21 | Dependências vulneráveis | **Corrigido** | `npm audit`: **8 → 0** vulnerabilidades. Removido `vitest` (não usado); atualizados `nodemailer` 6.10.1 → 10.6.7, `zod` 3.25.76 → 4.6.7, `next` 15.5.31 → 16.5.3 (`postcss` embutido). `npm audit fix` sem `--force` + upgrades manuais validados com `tsc` e `build` |
| 22 | Pacotes não utilizados | **Corrigido** | `vitest` removido das devDependencies (não havia pasta `tests` nem import) |
| 23 | Arquivos expostos | Já OK | `public/` só com manifesto/ícones/sw; sem `.env`/backup servido |
| 24 | Segredos no histórico do Git | Já OK | `.env` nunca foi commitado (`git log --all -- .env` vazio; `grep` por credenciais no repositório limpo) |
| 25 | Chaves comprometidas | N/A | Nenhuma chave vazada encontrada |
| 26 | Revisão completa | OK | Esta auditoria |
| 27 | Relatório | OK | Este documento + resumo na conversa |

## Testes das proteções (item 27 — executados em 2026-12-18, build de produção local)

| Proteção | Teste | Resultado |
|----------|-------|-----------|
| HSTS/cabeçalhos | `curl -I /login` | `Strict-Transport-Security: max-age=31536000; includeSubDomains`, nosniff, frame-options, referrer-policy, permissions-policy presentes |
| CSRF | `POST /api/auth/login` com `Origin: https://evil.com` | **403** `{"erro":"Origem não permitida"}` |
| CSRF (não quebra o app) | Mesmo `POST` com `Origin: http://localhost:3000` | passa (401 — credenciais erradas, comportamento normal) |
| CSRF (cliente não-browser) | Mesmo `POST` sem `Origin` | passa (401) — curl/scripts internos seguem funcionando |
| Validação no servidor | `POST` com JSON incompleto | **400** `{"erro":"Dados inválidos",…}` (Zod) |
| Rate limit do setup | 6× `POST /api/setup` | 400, 400, 400, 400, 400, **429** |
| Rotas protegidas | `GET /api/spotify-config`, `PUT /api/logo` sem login | **401** |
| Página | `GET /login` | **200** |
| Dependências | `npm audit` | **0 vulnerabilidades** |
| Tipagem/compilação | `tsc --noEmit` e `next build` | sem erros |

## Riscos aceitos

- Limitador de requisições é por instância (memória). Com múltiplas réplicas, trocar por
  limitador compartilhado (ex.: Redis).
- `Origin`/`Ausente` é permitido em métodos mutantes para não quebrar clientes não-browser
  (curl, scripts internos); o risco de CSRF exige navegador, e navegador sempre envia `Origin`
  em POST/PUT/PATCH/DELETE.
