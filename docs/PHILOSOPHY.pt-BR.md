> **Idioma:** Português (Brasil) | [English](PHILOSOPHY.md)

# A Filosofia do FWWebEx
### Arquitetura Web Enterprise, Governança e Engenharia Contínua para TOTVS Protheus

- **Projeto:** [DNATechByNaldoDJ/fw.webex](https://github.com/DNATechByNaldoDJ/fw.webex)
- **Autor:** Marinaldo de Jesus (Naldo DJ) — DNA Tech
- **Release de Referência:** `fw.webex-v2026.12.29-22.5.1.8.14` (`FWWEBEX_VERSION = "2026.12.29-fase22.5"` | `FWWEBEX_TESTSUITE_VERSION = "1.8.14"`)
- **Data:** Dezembro de 2026

---

## Resumo Executivo

O **FWWebEx** nasce de uma tese prática de engenharia: **modernizar a experiência do TOTVS Protheus não exige reescrever o ERP fora do Protheus, nem aceitar scripts monolíticos frágeis dentro dele**. Entre o extremo de manter interfaces rígidas e o extremo de construir stacks externos desconectados das regras de negócio, dicionários e governança do ambiente corporativo, o FWWebEx estabelece um caminho intermediário rigoroso — uma arquitetura híbrida orientada a componentes reutilizáveis, MVC estrito em TL++, operação *offline-first* e controle de qualidade automatizado.

Este documento registra os princípios arquiteturais, as decisões de engenharia e a visão de longo prazo que orientam o projeto.

---

## 1. O Dilema da Modernização no Protheus

Equipes que evoluem ambientes TOTVS Protheus de missão crítica enfrentam, recorrentemente, uma falsa dicotomia:

1. **A via monolítica interna:** concentrar telas, regras, acesso a dados, HTML embutido e utilitários em fontes AdvPL extensos e altamente acoplados. Esse modelo entrega rapidez inicial, mas acumula dívida técnica, dificulta testes automatizados, mistura responsabilidades e transforma cada nova ferramenta em um silo difícil de manter.
2. **A via da reescrita externa:** mover toda a experiência de usuário, relatórios, painéis e fluxos operacionais para aplicações externas desacopladas do RPO. Embora traga flexibilidade visual, introduz nova superfície de infraestrutura, sincronização constante de regras de negócio, maior custo operacional e dependência de serviços externos.

O **FWWebEx** parte da premissa de que o próprio Protheus — quando estruturado com disciplina arquitetural em **TL++**, comunicação assíncrona sobre **`FWWebEx.TWebChannel`** e interface Web nativa — pode hospedar aplicações enterprise modernas, responsivas e auditáveis sem abrir mão da proximidade com o ERP.

---

## 2. Os Pilares Filosóficos do FWWebEx

Toda evolução do framework e de suas aplicações obedece a quatro pilares inegociáveis.

### 2.1 Core Component-First
Nenhuma funcionalidade transversal deve nascer presa a uma única tela. Sempre que uma necessidade operacional se repete — filtrar dados com múltiplos critérios, selecionar colunas/opções ou persistir preferências por usuário — ela é promovida ao **Core** do framework e consumida de forma uniforme por todas as aplicações:

- **`WebExFilterBuilder`**: construtor padronizado de filtros e critérios reutilizáveis.
- **`WebExOptionPicker`**: seletor modal padronizado com cabeçalho, busca e rodapé consistentes.
- **`WebExStateStore`**: persistência estruturada de estado e preferências (incluindo o driver `PROFILE`, com suporte a `SAVE_FILTERS`/`LOAD_FILTERS` e `SAVE_COLUMNS`/`LOAD_COLUMNS`).

O ganho não é apenas visual: uma correção ou melhoria no Core beneficia imediatamente toda a suíte.

### 2.2 MVC Estrito em TL++ (View Agnóstica de Formato)
A lógica de negócio e o modelo de dados em TL++ não conhecem detalhes de marcação visual. O Controller orquestra o fluxo e o contrato de dados; a camada de **View** permanece agnóstica ao formato de saída — capaz de materializar o mesmo domínio em **HTML**, **JSON**, **CSV** ou **XML** sem duplicar regras de negócio. Isso permite que a mesma base atenda tanto interfaces ricas no SmartClient/Web quanto integrações programáticas e exportações corporativas.

### 2.3 Offline-First & Zero Lock-in Frágil
Ambientes ERP corporativos operam frequentemente em redes restritas, intranets isoladas ou servidores sem acesso livre à internet. Por isso, o FWWebEx é projetado para operar sem depender de CDNs externos ou serviços frágeis de terceiros:

- **Recursos embutidos no RPO:** ativos estáticos, estilos e scripts essenciais acompanham o ciclo de deploy do próprio repositório.
- **Saídas autossuficientes:** geração de documentos e PDFs vetoriais *offline*, sem dependência de renderizadores remotos.
- **Interoperabilidade controlada:** quando o caso de uso exige integração nativa de alto desempenho fora do runtime AdvPL/TL++, o ecossistema adota pontes explícitas e auditáveis como o **[hb.bridge](https://github.com/naldodj/hb.bridge)**.

### 2.4 Governança por Padrão (*Governance by Default*)
Ferramentas administrativas e de dados dentro do ERP exigem salvaguardas nativas, não opcionais:

- **`WebExPermissions`**: controle de acesso baseado em papéis (RBAC) integrado às operações sensíveis.
- **`WebExSafeIO`**: proteção ativa contra *path traversal* e acessos indevidos ao sistema de arquivos.
- **Trilha de Auditoria JSONL & Rollback Assistido**: operações críticas mantêm registro estruturado em formato JSONL e mecanismos de reversão assistida, garantindo rastreabilidade para equipes de suporte, DBA e compliance.

---

## 3. Arquitetura Híbrida (`TL++` + `FWWebEx.TWebChannel` + Web Nativa)

A arquitetura do FWWebEx combina o rigor transacional do servidor Protheus com a expressividade da pilha Web padrão (HTML5, CSS3 e JavaScript modular), conectados por uma ponte assíncrona multiplexada.

```text
+-----------------------------------------------------------------------+
|  Camada de Experiência Web Nativa (SmartClient WebEngine / Browser)   |
|  HTML5 • CSS3 (Light / Dark / Sunset) • JS Modular • Ergonomia ERP    |
|  Atalhos (Ctrl+K, navegação por célula) • Core UI (Filter/Picker)     |
+----------------------------------^------------------------------------+
                                   |
                   FWWebEx.TWebChannel (Ponte Assíncrona
                     Multiplexada — Mensagens JSON)
                                   |
+----------------------------------v------------------------------------+
|  Camada Enterprise em TL++ (Protheus RPO)                             |
|  Strict MVC (Model / Controller / View: HTML, JSON, CSV, XML)         |
|  Governança: WebExPermissions • WebExSafeIO • WebExStateStore • Audit |
+----------------------------------^------------------------------------+
                                   |
            Dicionários / Tabelas Protheus • REST • hb.bridge
```

### Decisões Técnicas Distintivas

- **Ponte Assíncrona Multiplexada (`FWWebEx.TWebChannel`):** substitui acoplamentos síncronos frágeis por contratos claros de requisição e resposta entre o runtime JavaScript e os controladores TL++, preservando responsividade mesmo em operações pesadas.
- **100% 7-bit ASCII no Código-Fonte, 100% Acentuado na UI Web:** todos os arquivos `.tlpp`, `.th` e recursos em `src/resource/` permanecem estritamente em **7-bit ASCII**, eliminando corrupções de *codepage* entre ambientes Windows/Linux e diferentes configurações de compilação. A acentuação rica em português é garantida na camada Web por meio de `__Accentuation()`, `AsciiToWebAccentuation()` e entidades HTML.
- **Limites Estruturais de Compilação:** disciplina estrita de até **4096 bytes por linha** e **zero warnings `W0003`/`W0004`**, evitando quebras silenciosas no compilador TL++/AdvPL.
- **Ergonomia de Teclado para Operação ERP:** quem opera ERP diariamente valoriza velocidade sem depender exclusivamente do mouse. O FWWebEx incorpora paleta de comandos (`Ctrl+K`), navegação por células em grades e temas calibrados (**Light**, **Dark** e **Sunset**) pensados para longas jornadas de trabalho.

---

## 4. Da Tese à Prática: Um Core, Múltiplas Aplicações

A validação mais sólida de um framework não está em diagramas conceituais, mas na diversidade de aplicações reais sustentadas pela mesma fundação. Sobre o Core do FWWebEx, operam **7 aplicações enterprise de produção** além de ecossistemas especializados (como o **[fw.webex.tax.studio](https://github.com/DNATechByNaldoDJ/fw.webex.tax.studio)**):

| Aplicação | Domínio Funcional | Demonstração Arquitetural |
| :--- | :--- | :--- |
| **`WebExDBStudio`** | Exploração, consulta e análise de banco de dados | Grades de alta densidade, filtros via `WebExFilterBuilder`, seleção de colunas via `WebExOptionPicker` e perfis persistidos |
| **`WebExDataStudio`** | Visualização analítica e exploração de dados | Transformação de conjuntos de dados do ERP em painéis Web responsivos com temas nativos |
| **`WebExImportWizard`** | Importação guiada de dados corporativos | Fluxo multi-etapas com validação prévia, governança `WebExSafeIO` e rastreabilidade |
| **`WebExFileConverter`** | Conversão estruturada de formatos de arquivos | View e pipeline agnósticos de formato (HTML, JSON, CSV, XML e documentos) |
| **`WebExLabelStudio`** | Design e emissão de etiquetas operacionais | Precisão de layout e geração vetorial *offline-first* |
| **`WebExPictureLab`** | Manipulação e gestão visual de imagens no ERP | Integração multimídia fluida via `TWebChannel` sem dependências externas |
| **`WebExRestGateway`** | Gateway e inspeção de serviços REST | Exposição e diagnóstico padronizado de contratos HTTP/JSON sobre o mesmo MVC |

### `Games Arcade MVC`: O Teste de Estresse do Runtime

Além das ferramentas corporativas, o repositório mantém o **`Games Arcade MVC`** — composto por **Game 15**, **SapuReCa**, **Sudoku** e **Pac-Man**. Mais do que curiosidade lúdica, esses jogos atuam como **prova de estresse do runtime**: eles exigem latência baixa na ponte `TWebChannel`, gerenciamento rigoroso de estado, atualização contínua de interface e resposta imediata de teclado. Se o framework sustenta loops interativos de jogos mantendo o padrão MVC limpo, ele opera com folga em fluxos corporativos complexos.

---

## 5. Engenharia & Qualidade Contínua

No ecossistema Protheus, testes automatizados de interface e contrato ainda são exceção. O FWWebEx trata a verificação automatizada como parte indivisível do produto, com múltiplas camadas de validação executadas continuamente:

| Camada de Verificação | Escopo & Ferramenta | Métrica Verificada (`v2026.12.29-22.5.1.8.14`) |
| :--- | :--- | :--- |
| **Contratos Node.js** | `twebchannel-bridge.test.mjs`, `browse-runtime.test.mjs`, `enterprise-runtime.test.mjs` | **219 / 219 PASS** (sendo **79 / 79** em `enterprise-runtime.test.mjs`) |
| **TestSuite Headless Protheus + Python** | `src/fw.webex/tests/fw.webex.testsuite/` (`U_FWWebExHtmlTestCli`) | **73 casos CLI** executados |
| **Validação HTML5 / DOM / Snapshots** | Inspeção estrutural automatizada das saídas geradas | **53 HTMLs validados**, **0 warnings de acessibilidade (A11y)** |
| **Gates Estáticos de Engenharia** | `node scripts/check-fwwebex.mjs` + compilação TL++ | **100% 7-bit ASCII**, **<= 4096 bytes/linha**, **0 warnings `W0003`/`W0004`** |

Essa malha garante que refatorações no Core — como padronização de modais, persistência de filtros ou otimizações na ponte de comunicação — sejam verificadas por contrato antes de chegarem a ambientes de produção.

---

## 6. Horizonte & Roadmap

A filosofia do FWWebEx aponta para o Protheus como uma **plataforma Web aberta, extensível e governável**. O roadmap publicado do projeto traduz essa visão em frentes claras e incrementais:

- **Execução e Compilação Controlada em Runtime (`NX-037` — `WebExRpoCompiler`):** trazer capacidades de compilação e validação controlada para o ecossistema com a mesma disciplina de permissões (`WebExPermissions`), auditoria e segurança de I/O já presentes no Core.
- **Operações, Suporte & Diagnóstico Enterprise (P3 / Futuro):**
  - **`NX-038` (`WebExErrorInspector`):** inspeção estruturada de logs e ocorrências de erro do ambiente.
  - **`NX-039` (`WebExThreadMonitor`):** observabilidade de threads e processos ativos no servidor Protheus.
  - **`NX-040` (`WebExDBStudio` Dev/DBA Plus):** recursos avançados para rotina de desenvolvimento e administração de banco de dados.
  - **`NX-041` (`WebExOptionPicker` Reordering):** reordenação interativa de colunas e opções diretamente no componente Core.

Cada novo módulo segue a mesma regra de ouro que inaugurou o projeto: **se uma capacidade pode elevar o padrão de toda a suíte, ela pertence ao Core; se ela toca dados ou infraestrutura do ERP, ela nasce com governança, testes de contrato e operação offline-first.**

---

*Documento mantido como parte oficial do repositório [DNATechByNaldoDJ/fw.webex](https://github.com/DNATechByNaldoDJ/fw.webex).*
