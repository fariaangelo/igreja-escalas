# Louvor & Escalas — Etapa 1

Estrutura do projeto, Docker, banco (Prisma/PostgreSQL), migrations e seed.
O README completo (deploy no Coolify, backup, testes) será finalizado na Etapa 6.

## Primeiro acesso (setup)

Numa instalação nova (banco vazio), acesse a raiz do app: sem nenhuma igreja cadastrada,
você é redirecionado para `/setup` e cria a **igreja + o primeiro administrador** ali
(áreas/funções padrão já vêm criadas; cultos e horários são configurados depois em
Configurações). Depois que a primeira igreja existe, `/setup` apenas avisa e não cria
mais nada. O `npm run db:seed` continua existindo para desenvolvimento, com usuários de
exemplo — não use em produção.

## Funcionalidades atuais

- **Configurações (`/config`, somente ADMIN)** — modelos de culto semanais (nome, dia, hora,
  ativo/remoto, grupos que tocam por padrão e vagas por função com quantidade, obrigatória e
  "ativa ao gerar"); ministérios/áreas e funções com criar, renomear e excluir (exclusão é
  bloqueada quando o item está em uso em cultos/escalas); grupos de louvor; e vínculo
  pessoa × função (define quem pode ser escalado na função).
- **Escalas (`/escalas`)** — visão por mês, geração automática a partir dos modelos e regras
  FIXO/RODÍZIO (pessoas indisponíveis na data são puladas), atribuição e remoção manual
  (admin, coordenador da área ou líder de grupo do culto; valida função cadastrada, vaga
  completa, duplicidade e indisponibilidade) e confirmação/recusa **somente pelo próprio
  escalado**, com motivo opcional na recusa.
- **Regras de escala (`/config/regras`)** — quem é escalado automaticamente por culto + função:
  fixo ou rodízio (unidade por culto/fim de semana, a cada N semanas, data âncora), grupo
  opcional e lista ordenada de pessoas (somente ativas com a função cadastrada).
- **Indisponibilidades (`/indisponibilidades`)** — cada pessoa lança os próprios períodos de
  ausência (férias/viagem, com motivo opcional, sem sobreposição); ADMIN gerencia qualquer
  pessoa da igreja. A geração automática e a escala manual respeitam esses períodos.
- **Grupos** — membros e líder de cada grupo são administrados em Configurações → Grupos de
  louvor → “Membros do grupo” (adição em lote de vários membros de uma vez).
- **Igreja** — nome e logomarca da instalação são editáveis em Configurações → Dados da
  igreja; o cadastro da primeira igreja é o setup acima.
- **E-mail (SMTP)** — em Configurações → E-mail (somente ADMIN): conta de **envio** dos
  e-mails de recuperação/convite, com atalhos para Gmail (`smtp.gmail.com:587`, exige senha
  de app) e Outlook/Hotmail (`smtp-mail.outlook.com:587`). Senhas criptografadas (AES-GCM,
  chave `EMAIL_ENC_KEY`), nunca devolvidas pela API; botão de envio de teste. Recebimento
  (IMAP/POP) não é usado pelo app. Sem SMTP configurado, os e-mails ficam só no log.
- **Convite por link (WhatsApp)** — em Membros → “Convidar por e-mail”, o administrador gera um
  link individual (7 dias) já com a mensagem explicativa pronta para enviar no WhatsApp
  (botão ou copiar mensagem). Quem se cadastra entra como **membro**; funções, grupos e
  papel (pastor/líder/admin) são ajustados depois pelo administrador na lista de membros.
- **Logomarca** — o upload (PNG reduzido no navegador, guardado na coluna `igrejas.logo`)
  exige a migration `20261211130000_logo_igreja`; sem ela o topo exibia só o nome, sem erro
  visível na tela (o erro fica no log do servidor).
- **Visual** — componentes compartilhados em `src/lib/ui.ts` (campos, botões, cartões, selos),
  cabeçalho fixo com logo/nome da igreja, telas responsivas (mobile e desktop).

## Importar músicas do HolyLyrics

Não há API REST pública do HolyLyrics para terceiros (o plugin oficial é o
presenter/stage via websocket; os arquivos locais `.dat` são binários/ofuscados).
O caminho suportado é **exportar → importar arquivo**:

1. No HolyLyrics (desktop), use a **exportação em lote de músicas** e exporte em
   JSON (formato HolyLyrics) ou TXT.
2. No app, em **Músicas → Importar músicas (HolyLyrics)**, selecione os arquivos
   `.json`/`.txt` e escolha o que fazer com duplicadas (mesmo título+artista,
   ignorando acento/caixa): **pular** ou **atualizar**.
3. O parser (`src/lib/importar-musica.ts`) entende os campos do modelo deles
   (`title/artist/lyrics/songKey/bpm/note/vagalumeLink/archived`), JSON em array
   ou `{ songs: [...] }`, slides em lista, NDJSON e TXT com rótulos
   (`Título:/Artista:/Tom:/BPM:` + `Letra:`) ou título/artista nas duas primeiras
   linhas. Tags, links e observações (autor/copyright/vagalume) são mapeados para
   os campos equivalentes do nosso cadastro.

## Desenvolvimento local

```bash
cp .env.example .env            # preencha JWT_* e senhas
# para rodar fora do Docker, troque o host "db" por "localhost" no DATABASE_URL
docker compose up -d db minio
npm install
npx prisma migrate dev --create-only --name init
cat prisma/sql/pg_trgm.sql >> prisma/migrations/*_init/migration.sql   # busca textual (pg_trgm)
npx prisma migrate dev          # aplica a migration
npm run db:seed
npm run dev                     # http://localhost:3000  (GET /api/health)
```

## Subir tudo com um único compose

```bash
docker compose up -d --build
docker compose exec app npx prisma db seed   # apenas na primeira vez
```

O container `app` roda `prisma migrate deploy` ao iniciar.

## Deploy numa VPS (Docker + Caddy)

**1. Enviar o código** (do PC, excluindo `node_modules`, `.next` e o `.env` local):

```bash
rsync -avz --exclude node_modules --exclude .next --exclude .env \
  ~/Documentos/projeto/louvor-escalas/ usuario@IP_DA_VPS:/opt/louvor-escalas/
```

**2. Criar o `.env` na VPS** com segredos novos (não copie o `.env` local):

```bash
cd /opt/louvor-escalas
cp .env.example .env
openssl rand -base64 48   # gera cada segredo; rode 3x (JWT_ACCESS, JWT_REFRESH, S3_SECRET)
nano .env                 # preencha POSTGRES_PASSWORD (igual na DATABASE_URL), JWT_*, S3_SECRET_KEY
                          # APP_URL=https://seu-dominio (ou http://IP:3000 só para o teste inicial)
```

**3. Subir:**

```bash
docker compose up -d --build
docker compose ps         # app, db, minio, db_backup "Up"; app roda as migrations ao iniciar
curl http://127.0.0.1:3000/api/health
```

**4. Primeiro acesso:** abra `http://IP_DA_VPS:3000` — sem igreja cadastrada, cai em `/setup`
(igreja + primeiro administrador). **Não rode o seed em produção.**

**5. Domínio + HTTPS (Caddy):** aponte o DNS `A` do domínio para o IP da VPS, libere
80/443 no firewall/provedor (Oracle Cloud: Security List) e use:

```caddyfile
seu-dominio {
	reverse_proxy 127.0.0.1:3000
}
```

Depois ajuste `APP_URL=https://seu-dominio` no `.env` e `docker compose restart app`.
O app fica só em `127.0.0.1:3000` no compose — externo só pelo proxy.

**Atualizar:** envie o código de novo (rsync) e rode `docker compose up -d --build`
(as migrations são aplicadas na subida). Os volumes `db_data`/`db_backups` nunca são
apagados por isso.

## Backup diário

O serviço `db_backup` faz `pg_dump` diário no volume `db_backups`
(retenção: 14 dias, 4 semanas, 3 meses). Restauração:

```bash
gunzip -c <arquivo>.sql.gz | docker compose exec -T db psql -U $POSTGRES_USER $POSTGRES_DB
```

## Seed

Cria: igreja, áreas, funções, grupos Boa Obra e Altares, 3 modelos de culto com vagas e regras,
e usuários de exemplo (Priscila líder dos dois grupos; Elisangela e Geovanna baixistas).
Horários vêm de `SEED_HORA_*` (configuração, editáveis depois pelo admin). Senha inicial dos
usuários de exemplo: `SEED_SENHA_INICIAL` — troque antes de usar em produção.
