# VOLUNTIA — identidade

**Pessoas em Serviço** · Gestão de Ministérios

Plataforma comunitária e colaborativa para igrejas e comunidades cristãs de
diferentes denominações. Distribuição pelo GitHub.

---

## 1. Marca

| Item | Definição |
|---|---|
| Nome | VOLUNTIA |
| Slogan | Pessoas em Serviço |
| Categoria | Gestão de Ministérios |
| Proposta | Plataforma comunitária e colaborativa |
| Público | Igrejas e comunidades cristãs de diferentes denominações |
| Distribuição | GitHub |

**Conceito do símbolo.** Um **V** — a inicial de VOLUNTIA — formado por três
pessoas em serviço, atravessado por um swoosh verde-azulado que sugere movimento
e ligação entre elas. O V também lê como braços abertos e como o encontro de quem
serve.

**Tom de voz.** Próximo, claro e respeitoso. Fala de pessoas e de serviço, não de
burocracia. No produto, o termo é sempre **louvor/louvores**, nunca “música”.

## 2. Módulos

| Módulo | Escopo |
|---|---|
| **Voluntia Escalas** | Organização das equipes e escalas dos cultos. |
| **Voluntia Louvores** | Repertório, louvores e organização por grupo. |
| **Voluntia Ministérios** | Cadastro e gestão dos ministérios e funções. |
| **Voluntia Eventos** | Programação e atividades da igreja. |

## 3. Arquivos

| Arquivo | Uso |
|---|---|
| `voluntia-icone.svg` | Ícone principal do app (pacote oficial de ícones): pessoas + V + swoosh sobre azul em gradiente. |
| `voluntia-icone-1024.png` | Master para lojas e materiais. |
| `voluntia-icone-512.png` / `-192.png` / `-180.png` | PWA, Android e Apple Touch. |
| `voluntia-tile.svg` / `voluntia-tile-1024.png` | Peça de divulgação: marca + VOLUNTIA + slogan. |
| `voluntia-simbolo.svg` | Símbolo (branco/teal) para fundos escuros, sem o tile. |
| `voluntia-simbolo-fundo-claro.svg` | Símbolo (marinho/teal) para fundos claros, sem o tile. |
| `voluntia-assinatura-horizontal.svg` | Ícone + wordmark, fundo claro. |
| `voluntia-assinatura-horizontal-escura.svg` | Ícone + wordmark, fundo escuro. |
| `voluntia-assinatura-vertical.svg` | Ícone + wordmark + slogan, centralizado. |
| `icones/voluntia-*.svg` (e `-512.png`) | Família de ícones dos módulos e telas. |
| `preview.html` / `preview.png` | Apresentação visual da identidade. |
| `tokens.css` | Variáveis de cor e tipografia para o app. |

O wordmark foi convertido em contornos a partir da **Poppins SemiBold** (SIL OFL),
então os SVGs não dependem da fonte instalada.

### Ícones do sistema (`icones/`)

| Ícone | Tela/módulo |
|---|---|
| `voluntia-escalas` | Escalas (calendário + relógio) |
| `voluntia-louvores` | Louvores (nota musical + onda) |
| `voluntia-mais-usadas` | Louvores mais utilizados (gráfico de barras) |
| `voluntia-ministerios` | Ministérios (pessoas + swoosh) |
| `voluntia-eventos` | Eventos (calendário + estrela) |
| `voluntia-minhas-escalas` | Minhas escalas (prancheta + visto) |
| `voluntia-indisponibilidades` | Indisponibilidades (calendário + X) |
| `voluntia-perfil` | Perfil (pessoa + selo) |
| `voluntia-configuracoes` | Configurações (engrenagem) |
| `voluntia-oracao` | Oração — asset do pacote oficial, sem módulo no app (não usado na interface) |

Os ícones de escalas, louvores, ministérios, eventos, configurações e oração vêm
do pacote oficial `voluntia_icones` (SVG + PNG 512). Minhas escalas,
indisponibilidades e perfil foram gerados na mesma linguagem para completar o sistema.

## 4. Uso do logo

- Área de respiro: **25% da altura do ícone** em todos os lados.
- Ícone principal: legível a partir de **16 px** (símbolo simplificado do pacote oficial).
- O slogan **não** vai dentro do ícone; aparece na assinatura vertical e no tile
  de divulgação.
- Versões chapadas no produto; gradiente e sombra só em peças de divulgação.
- Não girar, deformar, aplicar sombra, contorno ou gradiente no símbolo.
- Não trocar as cores do V, das pessoas e do swoosh entre as versões.
- Não recriar o wordmark com outra fonte ou em caixa baixa.

## 5. Cores

| Token | Hex | RGB | Uso |
|---|---|---|---|
| `--marinho` | `#0B2545` | 11 37 69 | Cor principal; cabeçalho, ícone, títulos. |
| `--azul` | `#0879B5` | 8 121 181 | Azul do pacote de ícones (início do gradiente dos tiles). |
| `--azul-medio` | `#064477` | 6 68 119 | Meio do gradiente dos tiles. |
| `--marinho-profundo` | `#082B50` | 8 43 80 | Fim do gradiente dos tiles e fundos de divulgação. |
| `--marinho-claro` | `#163A63` | 22 58 99 | Superfícies e estados no escuro. |
| `--teal` | `#0F766E` | 15 118 110 | Secundária; links, apoios, texto sobre claro. |
| `--verde-agua` | `#13C9B5` | 19 201 181 | Acento do pacote (fim do gradiente do swoosh). |
| `--teal-brilho` | `#2DD4BF` | 45 212 191 | Acento sobre fundo escuro (símbolo, ícones). |
| `--creme` | `#F0FDFA` | 240 253 250 | Texto e símbolos sobre marinho. |
| `--areia` | `#F6F3EE` | 246 243 238 | Fundo claro do app. |

Contrastes medidos (WCAG):

| Combinação | Contraste |
|---|---|
| Branco sobre marinho | 15,4:1 (AAA) |
| Teal sobre branco | 5,5:1 (AA) |
| Teal brilho sobre marinho | 8,3:1 (AAA) |
| Creme sobre marinho | 14,8:1 (AAA) |
| Marinho sobre areia | 13,9:1 (AAA) |
| Teal sobre areia | 5,0:1 (AA) |

## 6. Tipografia

| Papel | Fonte | Pesos |
|---|---|---|
| Títulos e wordmark | **Poppins** | 500, 600, 700 |
| Texto e interface | **Open Sans** | 400, 500, 600, 700 |

Wordmark **VOLUNTIA** em caixa alta. Slogan em caixa alta, com tracking aberto
(+0,14 em). As duas fontes já são carregadas pelo app.

## 7. Integração no app (aplicada localmente, não publicada)

Aplicado na árvore de trabalho, aguardando ordem para commit/push/deploy:

1. Manifest em `public/manifest.webmanifest` (caminhos relativos, para funcionar
   sob `/escala`) ligado por `metadata.manifest` no layout; `theme_color`/`id`
   e ícones 192/512 (any) + 512 maskable.
2. Ícones do pacote oficial em `public/icons/` (192/512/180) e favicon/apple-touch
   via metadata; service worker atualizado (cache v2).
3. Cores do cabeçalho e títulos em azul-marinho/verde-azulado (`--cor`, `--titulo`).
4. **Logomarca da igreja preservada**: o cabeçalho continua mostrando logo e nome
   da igreja vindos do banco (`/api/logo`), para cada igreja usar a sua. O nome
   “Voluntia” é só o fallback quando não há igreja cadastrada.

Pendente de decisão: caminho `NEXT_PUBLIC_BASE_PATH` continua `/escala` em
produção (mudar para `/voluntia` afeta links já compartilhados e o escopo do PWA).

---

Desenvolvido por Ângelo Faria · Licença PolyForm Noncommercial 1.0.0.
