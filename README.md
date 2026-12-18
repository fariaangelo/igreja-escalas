# Voluntia

**Pessoas em Serviço** — Gestão de Ministérios

Aplicativo web (Next.js + Prisma/PostgreSQL) para organização de cultos de uma igreja:
modelos de culto semanais, escalas de vocais (por grupo de louvor), levitas músicos e
demais funções, repertório de louvores por grupo (com letra/cifra para ensaio),
confirmação de presença e gestão de membros. Cada igreja faz a **sua própria instalação**
(VPS com Coolify ou Docker Compose).

Desenvolvido por **Ângelo Faria**. Licença **PolyForm Noncommercial 1.0.0** — uso livre
para igrejas/organizações sem fins lucrativos e uso pessoal; **proibido uso comercial,
venda ou oferta como serviço pago**. Ver [`LICENSE`](LICENSE).

## Identidade

Plataforma comunitária e colaborativa para igrejas e comunidades cristãs de
diferentes denominações, distribuída pelo GitHub sob a PolyForm Noncommercial
1.0.0. Cada igreja faz **a sua própria instalação** e usa a sua logomarca no
cabeçalho — “Voluntia” é o nome do produto (título, PWA e ícones).

| Módulo | Ícone | Escopo |
|---|---|---|
| **Voluntia Escalas** | <img src="docs/marca/icones/voluntia-escalas.svg" width="26" alt=""> | Organização das equipes e escalas dos cultos |
| **Voluntia Louvores** | <img src="docs/marca/icones/voluntia-louvores.svg" width="26" alt=""> | Repertório, louvores e organização por grupo |
| **Voluntia Ministérios** | <img src="docs/marca/icones/voluntia-ministerios.svg" width="26" alt=""> | Cadastro e gestão dos ministérios e funções |
| **Voluntia Eventos** | <img src="docs/marca/icones/voluntia-eventos.svg" width="26" alt=""> | Programação e atividades da igreja |

Identidade visual completa (símbolo, paleta azul-marinho/verde-azulado,
tipografia Poppins + Open Sans, regras de uso e tokens) em
[`docs/marca/README.md`](docs/marca/README.md) —
<img src="docs/marca/preview.png" width="640" alt="Pranchas da identidade Voluntia">

## Telas do sistema

Prints com igreja de exemplo (nome e logomarca ocultos):

![Tela inicial do Voluntia](docs/screenshots/inicio.png)
![Escalas das próximas 4 semanas](docs/screenshots/escalas.png)
![Lista de louvores](docs/screenshots/louvores.png)
![Membros e convites](docs/screenshots/membros.png)
![Tela de login](docs/screenshots/login.png)

## Instalar como aplicativo (PWA)

O Voluntia é um PWA instalável (manifesto + service worker + ícones 192/512 e
maskable, servidos sob o mesmo caminho do app):

- **Android/Chrome:** menu ⋮ → **Instalar app** (ou “Adicionar à tela inicial”).
- **iPhone/Safari:** compartilhar → **Adicionar à Tela de Início** (o Chrome no
  iOS não instala PWA).

Em deploy sob subcaminho (ex.: `https://seu-dominio/escala`), o link do
manifesto precisa levar o prefixo — já configurado via `metadata.manifest` com
`NEXT_PUBLIC_BASE_PATH`; o arquivo servido é `public/manifest.webmanifest`
(caminhos relativos `icons/...`, `start_url`/`scope` `./`).

## Primeiro login (usuário e senha)

**Em qualquer instalação nova (banco vazio), não existe usuário/senha padrão.** Ao abrir a
raiz do app você é redirecionado para **`/setup`** e cria ali a igreja e o primeiro
administrador:

- **Usuário de login:** o e-mail informado no setup (depois também valem apelido e telefone — ver abaixo);
- **Senha:** a que você define no setup (mínimo 12 caracteres, com letras/números/símbolos;
  senhas vazadas conhecidas são recusadas). Guarde-a — não há senha de fábrica para recuperar.

Configurações → Dados da igreja permite trocar nome/logomarca depois; `/setup` só funciona
com o banco vazio (com igreja cadastrada, ele apenas avisa). Áreas/funções padrão já vêm
criadas (**Louvor** para Vocal/grupos, **Levitas** para instrumentos, Técnica e Transmissão);
cultos e horários são configurados em Configurações.

**Login aceita três identificadores:** e-mail, **apelido** (`@seu.apelido`) ou **telefone**
(com DDD). Cada um pode ser definido em **Meu perfil** (menu fixo). Esqueci a senha: pede o
e-mail e envia o link **se o SMTP estiver configurado** (Configurações → E-mail); sem SMTP,
o link vai apenas para o log do servidor.

**Desenvolvimento (seed):** `npm run db:seed` cria usuários de exemplo
(`admin@exemplo.com`, `priscila@exemplo.com`, `elisangela@exemplo.com`, `geovanna@exemplo.com`,
`live1@exemplo.com`, `tecnico1@exemplo.com`…) com a senha definida em `SEED_SENHA_INICIAL`
no `.env` (obrigatória — o seed falha sem ela). **Nunca use o seed em produção.**

## Papéis e permissões

| Papel | O que pode |
|---|---|
| **Administrador** | Tudo: contas/membros, convites, senha temporária, configurações da igreja/logo/e-mail/Spotify, cultos-modelo, áreas, grupos, funções, regras, gerar a escala do mês, escalar em qualquer área, importar HolyLyrics, atribuir louvores/membros a grupos |
| **Pastor** | Acompanha tudo (vê todos os louvores e escalas), edita louvores e mexe nas escalas; **não** altera configurações/contas (só leitura em Configurações) |
| **Líder de louvor** | Louvores (criar/editar, sem importar em lote), funções das áreas de louvor, regras e escalas/repertório dos cultos com grupos de louvor, indisponibilidade dos membros dos grupos |
| **Líder de grupo** | Escala/repertório dos cultos dos grupos que lidera (não edita o cadastro de louvores) |
| **Coordenador de área** | Escala e funções da sua área |
| **Membro** | Vê suas escalas e louvores (Minhas escalas), confirma/recusa a própria escala, lança as próprias indisponibilidades, edita o próprio perfil e pode excluir a própria conta |

Quem entra por convite (individual ou link de grupo) vira sempre **membro**; promover a
pastor/admin/líder e atribuir funções/grupos é feito depois pelo administrador em
**Membros**. O cadastro exige um **e-mail real** (é por ele que a pessoa recupera a senha);
domínios de exemplo/teste são recusados. Gestores (administrador/pastor) devem ativar o
**MFA** em Meu perfil.

## Funcionalidades atuais

- **Configurações (`/config`)** — modelos de culto semanais (nome, dia, hora,
  ativo, **modalidade presencial/online/ambos**, Santa Ceia do modelo quando toda ocorrência é Santa Ceia, grupos que tocam
  por padrão e vagas por função com quantidade, obrigatória e "ativa ao gerar");
  ministérios/áreas e funções com criar, renomear e excluir (exclusão é
  bloqueada quando o item está em uso em cultos/escalas); grupos de louvor; e vínculo
  pessoa × função (define quem pode ser escalado na função).
- **Escalas (`/escalas`)** — **somente as próximas 4 semanas** (28 dias), sem cultos já
  realizados e sem mostrar dias sem culto; clicar num dia com culto abre os detalhes dele.
  Os dias exibidos vêm dos cultos cadastrados, então um culto excepcional editado para
  outro dia da semana aparece normalmente. Geração automática a partir dos modelos e
  regras FIXO/RODÍZIO (pessoas indisponíveis na data são puladas), atribuição e remoção
  manual (gestor, pastor, líder de louvor,
  coordenador da área ou líder de grupo do culto; valida função cadastrada, vaga completa —
  ajustável com −/+ por culto — duplicidade e indisponibilidade), seleção dos **grupos de
  louvor do culto** (2–3 no domingo) com **ordem de apresentação editável** (↑/↓ em cada
  grupo) e **até 3 louvores por grupo** em ordem. **Nenhuma função é travada**: qualquer
  função cadastrada (instrumentos dos levitas, vocal, pastor etc.) pode ter vários músicos/
  pessoas no mesmo culto — ex.: dois bateristas, um para cada grupo no domingo. A quantidade
  da vaga vale apenas para a geração automática em rodízio; em regra FIXA entram todas as
  pessoas da lista. Vocais são escalados **dentro do seu grupo de louvor** e o mesmo vocal
  pode participar de mais de um grupo no mesmo culto; instrumentos ficam nas vagas do culto
  todo. Quem tem as duas funções pode ser vocal do grupo e instrumentista no mesmo culto.
  Edição de
  **nome/data/horário/modalidade (presencial, online ou ambos)/local/link** de qualquer culto já gerado (mover por feriado mantém
  escala e louvores na nova data, sem o culto voltar na data original ao gerar de novo);
  **Santa Ceia por culto específico** (ex.: último domingo do mês, marcada ao editar aquele
  culto — não é regra fixa do app); administrador também pode **cadastrar culto avulso**
  a partir de um modelo em outra data e **excluir um culto da programação** do mês.
  Confirmação/recusa **somente pelo próprio escalado**, com motivo opcional na recusa.
- **Minhas escalas (`/minhas-escalas`)** — próximos cultos do membro, com suas funções/status
  e os louvores de cada grupo para ensaiar (letra/cifra no detalhe do louvor).
- **Buscar letra ou cifra** — no cadastro do louvor: busca de letra por
  título+artista (API aberta lyrics.ovh), **busca automática de cifra** (acordes + letra) por
  título+artista no Cifras.com.br, ou **colar manualmente o texto da cifra copiada**
  de um app/site, com separação automática letra/cifra e detecção do tom. Na leitura do
  louvor, o celular mostra botões grandes **Louvor/Cifra** em largura total, como no desktop.
  No campo **Link do Spotify**, o botão **Buscar** consulta o catálogo do Spotify (título +
  artista, API oficial com credenciais em Configurações → Spotify), mostra o resultado
  encontrado e só preenche o link ao clicar em **Usar este link**.
  Título e artista são normalizados ao salvar/importar — primeira letra maiúscula e demais
  minúsculas, mantendo **Deus** sempre com D maiúsculo e **Jesus** sempre com J maiúsculo.
  Importação em lote do HolyLyrics é exclusiva do administrador (ver abaixo).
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
- **Spotify (busca de links)** — em Configurações → Spotify (somente ADMIN): o administrador
  de cada igreja informa o **Client ID** e o **Client Secret** de um app gratuito do Spotify
  (developer.spotify.com/dashboard → Create app → Settings). O segredo fica criptografado
  (AES-GCM, chave `EMAIL_ENC_KEY`, mesma do SMTP/MFA) e nunca é devolvido pela API. Tem botão
  **Testar conexão** e alimenta o botão **Buscar** do campo Link do Spotify no louvor
  (client credentials, somente leitura do catálogo). Sem configurar, a busca avisa que falta
  configurar e o link pode ser colado manualmente.
- **Convites (WhatsApp)** — em **Membros** há duas formas, ambas com mensagem pronta para
  enviar no WhatsApp:
  - **Convite individual** — link de uso único, preso ao e-mail informado e válido por
    7 dias (`CONVITE_TTL_DIAS`). Um novo convite para o mesmo e-mail invalida o anterior.
  - **Link para grupo** — um único link compartilhável (ex.: no grupo da igreja): cada
    pessoa cria a própria conta com o próprio e-mail enquanto o link valer (7, 15 ou 30
    dias). A lista mostra os links ativos com o contador de cadastros, e “Encerrar link”
    revoga na hora; gerar outro link encerra o anterior.
  Quem se cadastra entra como **membro**; funções, grupos e papel (pastor/líder/admin) são
  ajustados depois pelo administrador na lista de membros. O e-mail é obrigatório e precisa
  ser real — é o login e o caminho de recuperação de senha.
- **Confirmação de e-mail** — todo cadastro novo (direto, convite individual ou link de
  grupo) nasce com **e-mail não confirmado** e o login fica bloqueado até a pessoa abrir o
  link enviado por SMTP (válido por 2 dias, uso único; um novo pedido invalida o anterior).
  A tela de login oferece **reenviar a confirmação**; em **Membros** o administrador também
  pode reenviar ou **confirmar manualmente** (fallback quando o SMTP não está configurado).
  Ao trocar o e-mail no perfil, a confirmação é exigida de novo. Contas antigas foram
  marcadas como confirmadas pela migration para não perderem o acesso. O primeiro
  administrador criado em `/setup` já nasce confirmado.
- **Exclusão da própria conta** — em **Meu perfil**, o membro pode excluir a própria conta
  informando a senha atual. A exclusão é bloqueada se a pessoa estiver em escalas/regras de
  rodízio ou se for o último administrador ativo; nesses casos, a administração precisa
  ajustar os vínculos antes. O administrador também exclui contas em **Membros**.
- **Logomarca** — o upload (PNG reduzido no navegador, guardado na coluna `igrejas.logo`)
  exige a migration `20261211130000_logo_igreja`; sem ela o topo exibia só o nome, sem erro
  visível na tela (o erro fica no log do servidor).
- **Visual** — tela inicial deslogada de apresentação (o que o app faz, como entrar e CTA
  “Entrar”, sem o menu interno); depois do login, o painel com os atalhos. Componentes
  compartilhados em `src/lib/ui.ts` (campos, botões, cartões, selos),
  cabeçalho fixo com logo/nome da igreja, **menu fixo de botões** para trocar de tela,
  **tema claro/escuro** selecionável (botão sol/lua no menu, salvo no navegador), telas
  responsivas (mobile e desktop) e cache de navegação de 30s para trocas mais rápidas.

## Guia rápido de uso (primeiros passos)

1. **Setup/login** — crie igreja + administrador em `/setup` e **ative o MFA** em Meu perfil (admin/pastor).
2. **Configurações → Dados da igreja** — nome e logomarca; em **E-mail**, configure o SMTP e envie o teste.
3. **Ministérios e funções** — ajuste áreas (Louvor, Técnica, Transmissão, Santa Ceia…) e funções (Vocal, Baixo, Mesa de som…).
4. **Membros** — convide por link individual ou link para grupo (entra como membro) ou cadastre direto (com e-mail real); depois, na edição do membro, marque **funções e grupos** dele (pode ser mais de um de cada) e o papel (pastor/líder/admin).
5. **Grupos de louvor** — crie os grupos (ex.: Boa Obra, Altares) e confira os membros/líderes.
6. **Cultos-modelo** — nome, dia da semana, horário, ativo, **modalidade (presencial, online ou ambos)**, Santa Ceia do modelo quando aplicável, grupos padrão e vagas por função/quantidade.
7. **Louvores** — importe do HolyLyrics (admin) ou busque/cole a cifra; use o botão **Buscar** do campo Link do Spotify (após configurar em Configurações → Spotify); em cada louvor, o administrador atribui o(s) grupo(s) que o enxergam.
8. **Regras (opcional)** — fixo/rodízio por culto+função para a geração automática escalar sozinha.
9. **Escalas** — gere as próximas 4 semanas (admin), abra um dia com culto, selecione os **grupos daquele culto** (com ordem de apresentação ↑/↓), escale as pessoas (vocais dentro de cada grupo; qualquer função — instrumentos/levitas, pastor etc. — sem limite de quantidade no culto), adicione até **3 louvores por grupo** e ajuste nome/data/horário se houver exceção — ex.: feriado movido de dia, culto excluído da programação, culto avulso cadastrado a partir do modelo ou marcação de **Santa Ceia naquele culto específico**.
10. **Membros** — confirmam presença e ensaiam os louvores em **Minhas escalas**; férias/ausências em **Indisponibilidades**.

## Uso no dia a dia

### Escalas e cultos

- A tela **Escalas** mostra somente as **próximas 4 semanas**, apenas nos dias com culto.
  O administrador gera o período em **Gerar próximas 4 semanas** a partir dos cultos-modelo
  e das regras fixo/rodízio cadastradas. Vagas que entrarem no modelo depois completam os
  cultos já gerados automaticamente ao abrir Escalas (sem precisar gerar de novo).
- Se um instrumento/função novo surgir (ex.: membro que toca violino), atribua a função à
  pessoa em **Membros** e **adicione a vaga direto naquele culto** em Escalas
  (“Adicionar função/instrumento a este culto”) — ou cadastre a vaga no culto-modelo e gere
  de novo: a geração completa as vagas faltantes nos cultos já gerados.
- Em cada culto é possível editar **nome, data, horário, modalidade
  (presencial/online/ambos), Santa Ceia daquele culto específico, local, link e observações**.
  Mover um culto de dia (ex.: feriado) mantém escala, grupos e louvores na nova data, e ele
  não volta à data original nas próximas gerações.
- O administrador também pode **excluir um culto da programação** (botão X) e **cadastrar um
  culto avulso** a partir de um modelo em outra data, copiando grupos, vagas e regras.
- Os **grupos de louvor** do culto têm **ordem de apresentação** editável com ↑/↓ em cada grupo.
  Dentro de cada grupo montam-se até **3 louvores** em ordem.
- **Vocais são escalados dentro de cada grupo**, sem limite por grupo; um vocal pode participar
  de mais de um grupo no mesmo culto. **Instrumentos são dos levitas músicos** e ficam nas
  vagas do culto todo. Quem tem as duas funções pode atuar como vocal e instrumentista no mesmo culto.
- Cada escalado confirma/recusa a própria presença em **Escalas** ou **Minhas escalas**.
  Quem está escalado e ainda não confirmou vê um **aviso na tela** (início e Minhas escalas)
  informando que deve confirmar a presença, com atalho para a confirmação.

### Louvores

- Cadastre um a um (com letra, cifra, tom, BPM, links e grupos que enxergam), busque a letra
  por título/artista, busque automaticamente a cifra (acordes + letra) por título/artista,
  cole uma cifra copiada para separar letra/cifra automaticamente ou importe em lote do
  HolyLyrics (ver abaixo). A cifra encontrada é aplicada no campo **Cifra** para revisão
  antes de salvar e a fonte fica registrada em Observações.
- Título e artista são normalizados ao salvar/importar e exibidos padronizados: primeira
  letra maiúscula e demais minúsculas, mantendo **Deus** sempre com D maiúsculo e **Jesus**
  sempre com J maiúsculo.
- Na leitura/ensaio, use os botões **Louvor/Cifra** (no celular, em largura total) e o tamanho de fonte.
- Como **web app instalado**, os louvores já abertos ficam em cache local para ensaiar
  offline; login, escalas, perfil e demais APIs não são cacheadas, e o cache é limpo ao sair.

### Membros, convites e perfil

- Em **Membros**, cadastre direto com senha, envie **convite individual** preso a um e-mail
  ou gere um **link compartilhável para grupo**; quem entra vira membro e o administrador
  ajusta depois funções, grupos e papel. Quem ainda não tem conta pode entrar como
  **pré-cadastro** (só nome, papel, funções e grupos): já pode ser escalado e, ao se
  cadastrar pelo convite/link com o mesmo nome, assume aquele cadastro sem duplicar.
- Conta nova só é liberada depois da **confirmação do e-mail** enviada por SMTP (válida por
  2 dias); em Membros é possível reenviar ou confirmar manualmente quando necessário.
- Em **Meu perfil**, cada pessoa edita seus dados, troca a senha, ativa o MFA
  (administrador/pastor) e pode **excluir a própria conta** informando a senha atual.
- Sessão: o token de acesso dura **15 minutos**, mas é renovado automaticamente pelo token
  de renovação de **30 dias**; sem renovação nesse período, basta logar de novo com a mesma senha.

## Importar louvores do HolyLyrics

Não há API REST pública do HolyLyrics para terceiros (o plugin oficial é o
presenter/stage via websocket; os arquivos locais `.dat` são binários/ofuscados).
O caminho suportado é **exportar → importar arquivo**:

1. No HolyLyrics (desktop), use a **exportação em lote de louvores** e exporte em
   JSON (formato HolyLyrics) ou TXT.
2. No app, em **Louvores → Importar louvores (HolyLyrics)**, selecione os arquivos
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
git clone https://github.com/fariaangelo/voluntia.git
cd voluntia
cp .env.example .env            # preencha JWT_ACCESS_SECRET, EMAIL_ENC_KEY, senhas do banco e SEED_SENHA_INICIAL
                                # DATABASE_URL com host "db" é para dentro do Docker; fora dele use "localhost"
docker compose up -d db minio   # ou um PostgreSQL 16 local
npm install
npx prisma migrate deploy       # aplica as migrations versionadas (inclui pg_trgm)
npm run db:seed                 # SOMENTE desenvolvimento: cria igreja e usuários de exemplo
npm run dev                     # http://localhost:3000  (GET /api/health)
```

Sem Docker, o atalho de produção local é `npm run build && npm run start` — atenção:
rodar `npm run dev` depois disso apaga o build e o `start` volta a exigir um novo `build`
(o script `npm run prod` faz build+start juntos e evita o erro).

## Versionamento

A cada atualização publicada, a versão em `package.json` sobe (semver) e ganha
uma tag `vX.Y.Z` correspondente: **patch** para correções, **minor** para
funcionalidades e **major** para mudanças incompatíveis. Documentação isolada
pode compartilhar a versão vigente.

## Subir tudo com um único compose

```bash
docker compose up -d --build
# NÃO rode o seed em produção: na primeira subida, use a tela /setup (ver "Primeiro login")
```

O container `app` roda `prisma migrate deploy` ao iniciar.

## Deploy no Coolify (caminho usado em produção)

Com o Coolify já instalado na VPS (ele cuida de proxy/HTTPS nas portas 80/443):

1. Crie um projeto (ex.: “Voluntia”) e, dentro dele:
   - **Database → PostgreSQL** (ex.: `louvor-db`) — anote usuário/senha/banco gerados;
   - **Application → Dockerfile**, repositório público `https://github.com/fariaangelo/voluntia.git`
     (troque usuário/repo pelo seu), branch `main`, porta **3000**.
2. Na aplicação, cadastre as variáveis de ambiente:
   - `DATABASE_URL=postgresql://<usuario>:<senha>@<host-interno-do-banco>:5432/<banco>` (host interno do recurso de banco);
   - `JWT_ACCESS_SECRET` e `EMAIL_ENC_KEY` (valores novos, `openssl rand -base64 48`);
   - `APP_URL=https://seu-dominio` (ou `https://seu-dominio/escala` no deploy em subcaminho, abaixo);
   - opcionais: `ACCESS_TOKEN_TTL_MIN=15` e `REFRESH_TOKEN_TTL_DAYS=30` (duração da sessão);
     `SMTP_HOST/SMTP_PORT/SMTP_USER/SMTP_PASS/SMTP_FROM` como alternativa ao SMTP configurado
     em Configurações → E-mail (a configuração da tela tem prioridade, por igreja).
3. Em **Domains** da aplicação, cadastre o domínio (o Coolify emite o certificado).
   Para subcaminho (ex.: `amaodedeus.com.br/escala` ao lado de um site WordPress na raiz):
   cadastre o domínio **com o caminho** (`https://seu-dominio/escala` — o proxy do Coolify
   faz StripPrefix) e defina `NEXT_PUBLIC_BASE_PATH=/escala` como variável **build time + runtime**
   e `APP_URL=https://seu-dominio/escala`. **Não** defina `NEXT_BASE_PATH` nesse caso.
4. **Deploy.** O container aplica as migrations ao subir; com o banco vazio, o primeiro
   acesso cai em `/setup`. Agende o backup do banco no recurso Database (Backups) e pronto.

**Atualizar em produção:** faça push para a branch `main` e rode **Deploy** no Coolify
(use **Force rebuild** quando mudar variável build-time, Dockerfile ou dependências).
As migrations são aplicadas automaticamente na subida do novo container; confira
`https://seu-dominio/api/health` (ou `https://seu-dominio/escala/api/health` no subcaminho)
e abra o app para validar as telas alteradas.

## Deploy numa VPS (Docker + Caddy)

**1. Enviar o código** (do PC, excluindo `node_modules`, `.next` e o `.env` local):

```bash
rsync -avz --exclude node_modules --exclude .next --exclude .env \
  ~/Documentos/projeto/voluntia/ usuario@IP_DA_VPS:/opt/voluntia/
```

**2. Criar o `.env` na VPS** com segredos novos (não copie o `.env` local):

```bash
cd /opt/voluntia
cp .env.example .env
openssl rand -hex 24      # senha do banco (hex: sem caracteres especiais na URL)
openssl rand -base64 48   # JWT_ACCESS_SECRET
openssl rand -base64 48   # EMAIL_ENC_KEY (criptografia das senhas de e-mail/MFA)
openssl rand -base64 48   # S3_SECRET_KEY (só se for usar o MinIO do compose)
nano .env                 # preencha POSTGRES_PASSWORD (igual na DATABASE_URL), JWT_ACCESS_SECRET, EMAIL_ENC_KEY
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

## Problemas comuns (troubleshooting)

- **`npm run start` falha com “Could not find a production build”** — rode `npm run build`
  antes, ou use `npm run prod` (build+start). Rodar `npm run dev` apaga o build de produção.
- **Login não entra pelo celular na rede interna** — em produção sobre `http://192.168.x.x`
  o cookie de sessão só é marcado `Secure` quando `APP_URL` é `https://`; confira se o
  aparelho está na mesma rede e se o servidor está rodando no PC/VPS.
- **E-mail de recuperação não chega** — sem SMTP configurado (Configurações → E-mail) o
  link vai só para o log do servidor (`docker compose logs app`). Rode o “Enviar e-mail
  de teste” da tela para validar host/porta/SSL e a senha (Gmail: senha de app).
- **403 ao salvar algo** — papel sem permissão para aquela ação (ver a tabela de papéis).
- **`/setup` diz que a igreja já existe** — comportamento correto após o primeiro cadastro.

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

## Licença

Desenvolvido por **Ângelo Faria**.

**PolyForm Noncommercial License 1.0.0** — uso permitido apenas para fins não comerciais
(igrejas e demais organizações sem fins lucrativos podem usar livremente, inclusive com
modificações). Não é permitido usar o software comercialmente, vendê-lo ou oferecê-lo
como serviço pago. Texto completo em [`LICENSE`](LICENSE).
