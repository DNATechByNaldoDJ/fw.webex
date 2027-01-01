# ROADMAP.md — FWWebEx (Próxima Geração)

> **Status da linha v0:** congelada como baseline estável (`V0_FREEZE.md`, manutenção apenas corretiva/crítica).
>
> **Linha evolutiva ativa:** `main` única permanente, branches temporárias e releases por tags (`CONTRIBUTING.md`).
>
> **Última conciliação:** `2027-01-01` (`FWWEBEX_VERSION = 2027.01.01-fase22.7` | `FWWEBEX_TESTSUITE_VERSION = 1.8.17` | `FWWEBEX_GIT_VERSION = fw.webex-v2027.01.01-22.7.1.8.17`).
>
> **Qualidade atual:** `203/203` testes Node.js aprovados (`22` bridge + `118` browse/features + `63` enterprise — incluindo **FWWebEx Games Arcade MVC** com Game 15, SapuReCa, Sudoku e **Pac-Man**) + **TestSuite Headless Protheus v1.7.9 ALL GREEN** (`73` casos CLI, `53` HTMLs validados, `0` avisos A11y), `0 W0003`, `0 W0004`, `0 non-ASCII`, `0 RemoveClass`, `0` erros JS/CSS, limite `<= 4096 bytes/linha` validado, todos os bridges operando sobre `FWWebEx.TWebChannel`.

## 1) Visão da Geração

Esta geração consolida o **FWWebEx** como plataforma completa de interface web moderna dentro do Protheus (WebApp e SmartClient), com foco em:

* inicializador de DOM configurável (`FWWebEx.init(config)`);

* bridge explícito, observável e 100% isolado sobre `FWWebEx.TWebChannel`;

* modelo produtivo para telas de ERP (`WebExBrowse`, `WebExFormView`, `WebExMVCAdapter`, `WebExExecAutoAdapter`, `WebExDictHelper`, `WebExBranchHelper`, `WebExStateStore`, `FWWebEx.MessageCenter`);

* componentes analíticos e operacionais 100% offline (`WebExGroupGrid`, `WebExDashboard`, `WebExReport` vetorial/OOXML/carrossel, `WebExImportWizard` & `WebExReconciler`);

* base JS/CSS 100% externalizada em `src/resource/` e embarcada como resources do RPO (`NX-009` concluído, zero dependência de Node.js para quem compila no Protheus);

* escaping e sanitização centralizados no `core` (`NX-019`);

* política **Offline-First** e governança de assets sem dependência silenciosa de CDN (`NX-017`);

* encapsulamento de bibliotecas transversais em features independentes (`jsPDF` ≠ `PDF.js` ≠ domínios consumidores);

* integração normalizada com MVC padrão Protheus/TOTVS e `MSExecAuto`;

* exemplos reais de aplicações ERP ponta a ponta além dos exemplos isolados por componente (`000` a `081`);

* qualidade operacional contínua (CI, catálogo automático de exemplos e geração reproduzível de patches).

## 2) Entregas Consolidadas (Fases 1 a 22.1)

### 2.1) Fases 1 a 13 — Base ERP, Dicionário SX3, MVC, ExecAuto e Mensageria

* **Grid & Navegação ERP:** `WebExBrowse` (server-side DataTables via `TWebChannel`, edição inline com F3 e `maxlength` SX3), `WebExMarkBrowse`, `WebExBrowseLegend` (Quick Filter por legenda), `WebExBrowseFilter`, `WebExFormBrowse` com árvore de filiais (`SetBranchTree` + `WebExBranchHelper` via `SM0`/`PswRet` e toggle *Ocultar Filiais*).

* **Formulários & Dicionário Nativo Protheus:** `WebExFormView` + `WebExDictHelper` com suporte a `X3_CONTEXT == "V"` (virtuais), `X3_VISUAL == "V"` (somente leitura), `X3_RELACAO`, `X3_INIBRW`, `X3_FOLDER`/`SXA`, `X3_TRIGGER`/`SX7`, `X3_TAMANHO` (`maxlength`), **F1 Ajuda/Validação** (`GetHlpSoluc`), máscaras Clipper/Protheus completas e barra de ações atracada automaticamente no cabeçalho do `WebExModal` (com agrupamento responsivo em **Outras Ações ▾**).

* **Persistência & Rotinas Padrão:** `WebExMVCAdapter` (`MPFormModel` / `MODEL_OPERATION_*`) e `WebExExecAutoAdapter` (`MSExecAuto`, `FWVetByDic` preservando `LINPOS`/`AUTDELETA`, transação atômica e parser estruturado de `GetAutoGRLog()`), demonstrados nos exemplos `065`, `066`, `067`, `069` e `071` (`MATA410` real).

* **Mensageria & Feedback:** `FWWebEx.Toast` (7 posições, temporizador configurável) e `FWWebEx.MessageCenter` (pill flutuante arrastável com persistência em `localStorage`, drawer de logs completos com *Ver detalhes* e *Copiar log*, e notificações opt-in da Central de Ações do sistema/Windows via `Notification API`), demonstrados no exemplo `070`.

* **Componentes Ricos Offline:** `WebExChart` (Chart.js/ApexCharts/SVG offline), `WebExWizard`, `WebExCalendar`, `WebExTree`, `WebExKanban`, `WebExLookup` (F3), `WebExParamBox`, `WebExTimeline`, `WebExUpload`, `WebExGantt`, `WebExPivot`, `WebExReport`, `WebExApproval`, `WebExSignature`, `WebExCommandPalette`, `WebExRichEditor` e `WebExNotificationCenter`.

### 2.2) Fase 14 — `WebExGroupGrid` & `WebExReport` Vetorial / Carrossel (Exemplos `072`, `073`, `074`)

* **`WebExGroupGrid` Enterprise:** DataGrid / Tree-Grid analítico agrupado multinível 100% offline + `TWebChannel`, com subtotais dinâmicos (`SUM`, `AVG`, `MIN`, `MAX`, `COUNT`), ordenação por subtotal, reagrupamento interativo (drag/reorder/presets), seleção em cascata (grupo + linha + todos), `column chooser`, modo `summary-only`, paginação e ações em lote.

* **`WebExReport` Evoluído:** exportação nativa offline OOXML `.xlsx`, Markdown GFM (`.md`), impressão limpa, geração de **PDF vetorial via `jsPDF`** (sem `html2canvas`, com barra de progresso para centenas de linhas) e modo **Carrossel Executivo** standalone.

* **Exemplos reais validados:** `072` (Folha/RH `SRA`/`SRD`/`SRV`/`CTT`/`SRJ` + `ParamBox`), `073` (Pedidos `SC5`/`SC6`/`SA1`/`SB1`/`SE4`) e `074` (Turnover Analítico `SRA`/`CTT`/`SRJ`).

### 2.3) Fase 15 — `WebExDashboard` BI Executivo & Cross-Filtering (Exemplo `075`)

* **Dashboard Builder 100% Offline:** widgets KPI, gráficos SVG, tabela e árvore hierárquica (`TREE`) com alternância Árvore/Tabela, redimensionamento, reordenação, presets de layout e persistência.

* **Cross-Filtering & Apresentação:** filtro cruzado sincronizado entre todos os widgets, exportação direta para `WebExReport` respeitando o filtro ativo e geração de **Carrossel Executivo** standalone em slides.

### 2.4) Fase 16 — Polimento Enterprise, Precisão PT-BR & Ergonomia UX

* **Menu de preferências da grade (engrenagem):** densidade compacta por padrão, alternância de listrado, bordas, quebra de linha e reset limpo.

* **Precisão numérica PT-BR:** preservação fiel de decimais (`1,50`, `1,5`, `0,05`, `1.234,56`) em células editáveis, `FormView.Picture` e filtros sem corromper o ponto decimal JSON.

* **Padronização visual:** botão fechar (`X`) uniforme `0.65rem` em Modal, Page, Report e GroupGrid e respeito integral aos tokens de tema claro/escuro/TOTVS.

### 2.5) Fase 17 — Externalização 100% da Base JS/CSS para Resources RPO (`NX-009` Concluído)

* **Migração completa em 5 blocos:** toda a base cliente (`57 .js` e `25 .css` na Fase 19.5) externalizada sob `src/resource/`, carregada via `GetRequiredResources()` e `GetResourceContent()` (Core, Page, DataTable, GroupGrid, FormView, Browse, Chart, Labels, Features e 15 componentes Enterprise).

* **Conformidade RPO garantida:** zero dependência de Node.js para compilação no Protheus e validação automatizada do limite de `4096 bytes/linha` nos fontes `.tlpp`.

### 2.6) Fase 18 — `WebExStateStore` & Polimento de Lookup

* **`WebExStateStore`:** persistência de preferências, layouts de grade/dashboard e templates no servidor Protheus via `TWebChannel`, com Optimistic UI, debounce, flush e fallback offline (`localStorage`).

* **`WebExLookup` (F3):** decodificação de entidades HTML nos cabeçalhos e posicionamento automático no código atual via `seekValue` sem filtrar o catálogo.

### 2.7) Fase 19 — `WebExImportWizard` & `WebExReconciler` (Exemplos `076`, `077`, `078`)

* **Importador multi-formato complementar ao MILE:** leitura 100% offline no navegador de `.xlsx` nativo, `.csv`/`.tsv` (auto-delimitador/encoding), `.xml`, `.json`/`.jsonl` e `.dbf`, além de upload em blocos (`48 KB`) e leitura nativa de `.sqlite`/`.db` no Protheus (`SQLITE_SYS`).

* **Mapeamento SX3 & Conciliação Visual (Diff):** auto-match de colunas, transformações PT-BR/data/dígitos, templates persistidos no `WebExStateStore`, comparação **Antes -> Depois** contra a base Protheus (`NEW`, `UPDATE`, `UNCHANGED`, `ERROR`) e `Dry-Run`.

* **Correção inline + Revalidação + Progresso em lotes:** edição direta na grade com conversão de tipo SX3 e revalidação automática da linha contra o Protheus, barra de progresso em tempo real (leitura, upload SQLite em blocos, conciliação em lotes de `200` e efetivação em lotes de `50`).

* **Auditoria pós-importação & Nova Conciliação:** Etapa 4 com grade de registros afetados, coluna **Ajuste Manual**, exportação `.xlsx` de rejeitados e auditoria, botão **Nova Conciliação (Pós-Importação)**, integração com **Mensageria** (`FWWebEx.MessageCenter`) e trilha JSONL persistida no servidor (`\fwwebex\imports\<emp>\<fil>\audit\`).

* **Exemplos reais validados:** `076` (`SB1` Produtos / `MATA010`), `077` (Pedidos `MATA410` `SC5`/`SC6` e Compras `MATA120` `SC7`) e `078` (RH/GPE `RGB` cruzando `SRA` e `SRV`).

### 2.8) Fase 19.5 — `WebExFileConverter` Conversor Universal de Arquivos (Exemplo `079`)

* **Motor Tabular N×N (100% offline + SQLite Protheus):** converte entre `.xlsx`, `.csv`/`.tsv`, `.txt` (delimitado `|` / `;` / `TAB` / `,` / SPED e posicional), `.xml`, `.json`/`.jsonl`, `.dbf` e `.sqlite`/`.db` (leitura **e geração** de banco SQLite via `SQLITE_SYS` no Protheus), além de exportar qualquer tabela diretamente para `.md`, `.html` ou `.pdf`.

* **Motor de Documentos Offline:** converte `.md` ↔ `.html` ↔ `.txt` ↔ `.pdf` com gerador **PDF 1.4 vetorial puro offline** (zero CDN) e suporte a extração de texto PDF (`WebExFeaturePDFJS` / fallback offline).

* **Conversão em Lote (.ZIP) & Pré-visualização:** drag & drop de múltiplos arquivos com preview ao vivo, seleção de encoding (`UTF-8` / `Windows-1252`), delimitador, empacotamento `.zip` offline e integração com `FWWebEx.MessageCenter`.

### 2.9) Fase 19.6 — `WebExDataStudio` Auto-Dashboard, Homologação & Gerador TL++ (Exemplos `080` e `081`)

* **Auto-Schema & Modo Real vs Homologação:** leitura universal (`.xlsx`, `.csv`, `.txt`, `.json`, `.xml`, `.dbf`, `.sqlite`) com classificação automática de Métricas, Dimensões, Datas e Chaves; opera com **Dados Reais** por padrão e oferece toggle 1-clique para **Homologação (Anonimizar Massa)** preservando estrutura e distribuição.

* **Auto-Dashboard + BI + Relatórios:** monta `WebExDashboard` instantâneo (KPIs, Gráficos SVG, Árvore 2 níveis, Tabela e Cross-Filtering) integrado ao `WebExReport` (QuickReport, PDF, XLSX, Carrossel Executivo), exportação multi-formato/SQLite/Lote `.ZIP` e **Gerador de Fonte TL++** pronto para o RPO.

### 2.10) Fase 20 & 21.1+ — `WebExDBEngine`, `WebExDBStudio`, BI Instantâneo & App de Produção (`NX-030`, `NX-031`, Exemplos `082` e `083`)

* **Workbench SGBD / Protheus (`WebExDBEngine` + `WebExDBStudio`):** suporte unificado a `TOPCONN`, `hb.Bridge` (TCP/HTTP com timeout configurável de `30s` a `30m` via toolbar e `appserver.ini`), e `SQLITE_SYS`/`SQLITE`, workspaces fixos (`TOP_FILES`, `Files`, `Console SQL`), `FileBrowser`, navegação por célula, `DeleteWhere`/`RecallWhere`, `BatchReplace` multi-campo atômico e exportação completa (`CSV`/`JSON`/`XML`/`SDF`/`REPORT`).

* **BI Instantâneo + Wizard 3 passos + Observabilidade:** integração direta com `WebExDashboard`, `WebExGroupGrid`, `WebExPivot`, `WebExKanban` e `WebExTimeline` com heurística Protheus, presets salvos por tabela, exportação via `FWWebEx.Report.openQuickReport`, overlay global `FWWebEx.Loading` com marca FWWebEx e medição de tempo de execução no rodapé e na Central de Mensagens.

* **Aplicação de Produção & Despachante Customizado:** `src/fw.webex/apps/fw.webex.dbstudio.app.tlpp` (`FWWebEx.U_FWWebExDBStudio` via `WebExAppRunner`, com `Example 082` como wrapper fino) e `WebExCustomDispatcher` (`Example 083`).

### 2.11) Fase 21.2 — Suíte de Apps de Produção (`src/fw.webex/apps/`), DataStudio BI Wizard & Polimento `WebExTabs`/`WebExBrowse`

* **5 Novos Apps de Produção (`WebExAppRunner` + `WebExPermissions`):** `fw.webex.datastudio.app.tlpp` (`U_FWWebExDataStudio`), `fw.webex.fileconverter.app.tlpp` (`U_FWWebExFileConverter`), `fw.webex.labelstudio.app.tlpp` (`U_FWWebExLabelStudio` unificando Designer + Gerador PDF em `WebExTabs`), `fw.webex.import.app.tlpp` (`U_FWWebExImport` — importador universal SX2/SX3/SIX) e `fw.webex.picturelab.app.tlpp` (`U_FWWebExPictureLab`). Exemplos `031`, `032`, `068`, `079` e `081` convertidos em wrappers finos.

* **`WebExDataStudio` com BI Wizard 3 Passos:** seleção guiada de Métricas, Dimensões e Colunas com presets em `localStorage`, abas `GroupGrid` e `Pivot`, `FWWebEx.Loading` e `WebExPermissions`.

* **Correções Core & UX:** `WebExTabs` agora desativa abas anteriores ao ativar uma aba posterior (corrigindo a troca Designer/Gerador no Exemplo 032), expõe `SetActiveTab()` e ganha resource externo `fw.webex.tabs.js` (fallback offline + `resize`); `WebExBrowse`/`WebExMarkBrowse` travam largura compacta (`34px–44px`) nas colunas de check e legenda sem ícone de ordenação fantasma.

### 2.12) Fase 21.2.5 (Ciclo Antecipado) — Hardening Core & UX (`NX-019` + `NX-035`)

* **Escaping e Sanitização Centralizados (`NX-019` — Concluído):** classe TL++ `WebExEscape` (`src/fw.webex/core/control/fw.webex.escape.tlpp`) com `Html()`, `Attr()`, `JsString()`, `Url()` (bloqueio de `javascript:`/`vbscript:`/`data:text/html` preservando `data:image/`) e `StripTags()`; runtime JS `FWWebEx.Safe` (`escHtml`, `escAttr`, `escJs`, `safeUrl`, `sanitizeHtml`) em `fw.webex.page.js` com delegação unificada nos 28 runtimes JS do framework.

* **Core Tab Lifecycle & Focus Mode (`NX-035` — Concluído):** promoção dos padrões validados no Games Arcade para o core — `FWWebEx.Lifecycle` (`isHostVisible`, `onVisibilityChange`), evento `fwwebex:tab-change` em `fw.webex.tabs.js`, `FWWebEx.FocusMode.attach()` (atalho `P` com guarda de inputs/abas ocultas + `localStorage`) e classes CSS utilitárias `.fwwebex-focus-layout` / `.fwwebex-focus-side` em `fw.webex.page.theme.css`.

* **WebApp Zoom Host Fit & Fix `isHostVisible` (`fw.webex-v2026.12.22-22.2.1.8.9` — Concluído):** correção da sobrescrita de `FWWebEx.Lifecycle` via `Object.assign`, guardas defensivas de `isHostVisible` nos jogos (`game15`, `pacman`, `sapureca`, `sudoku`) e adição do `FWWebEx.WebAppHostFit` v3 em `fw.webex.page.js` para ajuste proporcional ao zoom/viewport da pilha pai do TOTVS WebApp (`twindow`, menu `tdialog`, `tpanel`, `tbitmap`, `tmenu`, `toolbar` e `twebengine`).

* **Fluid Zoom Layout & All Expandable Modals (`fw.webex-v2026.12.26-22.2.1.8.10` — Concluído):** variáveis CSS dinâmicas `--fwwebex-inner-vw`/`--fwwebex-inner-vh` em `fw.webex.page.js`, shell flex-column em `fw.webex.page.theme.css`, redimensionamento proporcional de containers/grades/sidebars em `fw.webex.{db.studio,file.converter,import.wizard,data.studio,file.browser,group.grid,labels,access.admin}.css` e padronização de todos os modais manuais restantes (`Example 043`, `028`, `029`, `WebExDataTableFilterPanel` e `WebExDataTableFilterPanelEx`) como arrastáveis, redimensionáveis e expansíveis (`WebExModal`).

### 2.13) Fase 21.3 (`NX-032`) — `WebExDBStudio` ETL & Diff Multi-Conector

* **Importacao Direta de Tabelas (`BATCH_IMPORT`):** modal `Importar` na barra do `WebExDBStudio` com leitura offline (`CSV`/`JSON`/`XML` via `fw.webex.import.parsers.js`), Auto-Match contra `SX3`/`DbStruct`, preview Diff Antes x Depois (`NEW`/`UPDATE`/`UNCHANGED`/`ERROR`), modo Dry-Run e gravacao auditada em lote (`WebExDBEngine:BatchImport` com guarda de permissoes `WebExPermissions` e trilha `BATCH_IMPORT`).

* **Diff Visual Multi-Conector (`TOPCONN` x `SQLite` x `hb.Bridge`):** modal `Comparar` comparando duas abas/conectores por estrutura (`ONLY_LEFT`, `ONLY_RIGHT`, `CHANGED`, `SAME`) e registros por chave composta (`NEW`, `UPDATE`, `ONLY_RIGHT`, `UNCHANGED`), com gerador de script SQL (`INSERT`/`UPDATE`) dialeto-seguro enviado em 1 clique ao SQL Console.

* **Exportacao em Lote `.ZIP` 100% Offline & Destino Opcional Local/Servidor:** modal `Lote .ZIP` (e exportacoes simples `CSV`/`JSON`/`XML`/`SDF`) com destino opcional **Local (Download)**, **Servidor (RootPath Protheus via `SAVE_SERVER_FILE`)** ou **Ambos**, alem de carregamento opcional de arquivos do servidor (`READ_SERVER_FILE`) no modal `Importar`, com `MANIFEST.txt` e CRC32 Stored ZIP puro em JavaScript (`FWWebEx.DBStudioETL`).

### 2.14) Fase 22.0 & 22.1 — Arquitetura MVC de Primeira Classe (`mvc/dbstudio/`), `SetSubmitTimeout` & Carrossel Autossuficiente

* **Camada MVC de Primeira Classe (`src/fw.webex/mvc/` — Fase 22.0):** reorganização do `WebExDBStudio` em `src/fw.webex/mvc/dbstudio/{model,view,controller}/`, constantes dedicadas em `include/fw.webex.db.studio.th`, fachada compatível `fw.webex.db.studio.tlpp` e `fw.webex.dbstudio.app.tlpp` declarativo sobre `WebExAppRunner():Run()`.

* **Timeout Configurável no `WebExFormView` (`Fase 22.1`):** novo método `SetSubmitTimeout(nTimeoutMs)` (`5s`..`600s`, padrão `20s`) emitindo `data-fwwebex-submit-timeout` em `fw.webex.totvs.feature.form.view.tlpp` e consumido por `fw.webex.form.view.js` para operações longas (ex.: dry-run fiscal `MATXFIS` no `WebExTaxStudio`).

* **Carrossel `WebExReport` Autossuficiente (`Fase 22.1`):** estilos `.fwwebex-rpt-carousel-overlay` incorporados em `src/resource/css/fw.webex.report.css` (KPIs, tabelas com `thead th` sticky e correção de corte vertical), eliminando dependência de `fw.webex.dashboard.css`. Validado com **88/88** testes enterprise + bridge aprovados (`TestSuite 1.8.1`).

## 3) Próximas Entregas de Produto — Fases 21.4+ (`NX-033` a `NX-034`), MVC 22.2+ (`NX-007`) & Cockpit ERP (`NX-014`)

* **Objetivo:** construir a primeira aplicação ERP real ponta a ponta demonstrando a orquestração completa do framework em um único fluxo operacional — **Cockpit de Pedidos & Faturamento** integrando `SetBranchTree`, `WebExBrowse`, `MATA410` (`WebExExecAutoAdapter`), `WebExGroupGrid`, `WebExDashboard`, `WebExImportWizard`, `WebExReport` e `FWWebEx.MessageCenter`.

* **Ritmo adotado:** cadência equilibrada **2 por 1** — alternar entregas de produto de alto valor com etapas focadas do Plano de Hardening abaixo, mantendo o projeto produtivo e sustentável.

## 4) Plano de Profissionalização e Hardening Arquitetural

Pilares estruturais para consolidar o **FWWebEx** como plataforma pronta para escala e contribuidores externos:

### 4.1) Modularização de JavaScript/CSS em Resources RPO (`NX-009` — Concluído na Fase 17)

* **Entregue:** `57 .js` e `25 .css` externalizados em `src/resource/`, carregamento padronizado via `GetRequiredResources()`/`GetResourceContent()`, testes Node importando diretamente os módulos `.js` reais e validação automatizada no `scripts/check-fwwebex.mjs`.

### 4.2) Escaping e Sanitização Centralizados (`NX-019`)

* **Diagnóstico:** implementações locais duplicadas de `escHtml` no JS e concatenações manuais no TL++ aumentam risco de quebra de DOM e XSS com dados reais de ERP (`&`, `"`, `'`, `<`, `>`).

* **Arquitetura alvo:**

  * **TL++ (`core/control`):** `WebExEscape():Html(cText)`, `WebExEscape():Attr(cText)`, `WebExEscape():JsString(cText)` e `WebExEscape():Url(cUrl)` (bloqueando `javascript:`).

  * **JS (`FWWebEx.Safe`):** `escHtml`, `escAttr` e sanitizador único reutilizado por todos os componentes.

* **Aceite:** zero `escHtml` duplicado nos runtimes JS; testes automatizados cobrindo payloads especiais/maliciosos em todos os componentes.

### 4.3) Política 100% Offline e Governança de Assets (`NX-017`)

* **Diagnóstico:** `totvs.features` e os novos componentes Enterprise (`GroupGrid`, `Dashboard`, `Report`, `StateStore`, `ImportWizard`) já operam 100% offline, mas features legadas em `contrib/fw.webex.features` ainda dependem de CDNs externas.

* **Arquitetura alvo:**

  * Política explícita **Offline-First** para todo o `core` e `contrib`.

  * Carregamento local/embutido por padrão para libs de terceiros; quando CDN for opt-in, exigir versão fixa (pinned) + `SRI`.

  * Checagem em `scripts/check-fwwebex.mjs` bloqueando URLs externas não declaradas no manifesto de assets.

* **Aceite:** exemplos principais validados com rede bloqueada no DevTools; manifesto único de assets auditável.

### 4.4) Consolidação de Catálogo, CI e Empacotamento (`NX-013`, `NX-015`, `NX-016`)

* Remover contadores manuais hardcoded no catálogo de exemplos (`000/fw.webex.example.000.tlpp`) e validar links/READMEs automaticamente na esteira de CI.

* Automatizar a geração de `bin/patches/makepatch.lst` a partir da árvore real de arquivos.

### 4.5) Profissionalização da Execução de Apps FWWebEx (`NX-029`)

* **Diagnóstico:** hoje a inicialização de ambiente, janela host, canal `TWebChannel` e exibição de HTML dos aplicativos FWWebEx depende de `FWExampleTools` (`src/fw.webex/tests/fw.webex.examples/000/fw.webex.example.tools.tlpp`), acoplando rotinas de produção a um utilitário de `tests/`.

* **Arquitetura alvo:**

  * Criar Feature oficial em `src/fw.webex/contrib/fw.webex.totvs.features/` (ex.: `WebExAppRunner` em `fw.webex.totvs.feature.app.runner.tlpp`) encapsulando preparação de ambiente (`RPCSetEnv`/Empresa/Filial), host WebApp/SmartClient (`WebEngine` + `TWebChannel`), integração nativa com `WebExBrowseDispatcher` + `WebExCustomDispatcher`, ciclo de vida de temporários e tratamento padronizado de erros.

  * Permitir execução direta a partir de `WebExPage` (`ShowPage`) ou HTML/arquivo, com registro/limpeza automática de rotas customizadas e restauração segura de `bJSToAdvPL`.

  * Refatorar `FWExampleTools` (`Execute` e `HtmlFileShow`) para delegar integralmente à nova Feature, mantendo 100% de retrocompatibilidade nos exemplos `000`–`083`.

* **Aceite:** apps de produção executando sem nenhuma referência a `tests/fw.webex.examples`, exemplos existentes preservados via delegação e cobertura na suíte automatizada.

### Ordem Recomendada de Execução (Próximos Ciclos)

| Etapa | Item | Objetivo Principal | Impacto | 
| ----- | ----- | ----- | ----- | 
| **1** | `NX-036` (FWWebEx REST Gateway — Single-EntryPoint Seguro) | Gateway TL++ MVC (`/rest/fwwebex/v1/rpc`) baseado no legado `dna.tech` com RBAC (`WebExPermissions`), allowlist, filtro AST, `JsonView`/`ConsoleView` e auditoria (ver `REST_GATEWAY.md`) | Prioridade máxima de plataforma e integração | 
| **2** | `NX-037` (Runtime Compiler & Runner — Gerador de Código AdvPL/TL++) | Compilar e executar em *runtime* os códigos gerados no modal do `WebExDBStudio` (`Example 082`) usando RPO efêmero isolado (`RPO():New()`, `PreComp`, `Compile`, `ChkSum`), inspirado em `dna.tech.rpo.tools.tlpp` / `dna.tech.sqltools.tlpp` | Fecha o ciclo Gerar → Validar → Executar no próprio WebApp | 
| **3** | `NX-034` (Fase 21.5 — DBStudio Governança, SX9 & Profiling) | Auditoria JSONL com rollback assistido, navegação pai→filho SX9 e Data Profiling por coluna | Evolução direta do DBStudio | 
| **4** | `NX-014` (Fase 20 — Cockpit ERP) | App ponta a ponta unindo Browse, ExecAuto, GroupGrid, Dashboard, ImportWizard e Report | Showcase definitivo de produção ERP | 
| **5** | `NX-017` (Offline-First & Manifesto) | Eliminar dependência silenciosa de CDN nas features legadas | Confiabilidade em 100% dos ambientes ERP | 
| **6** | `NX-013` / `NX-015` | Catálogo automático (`000`) e consolidação de CI (`NX-016` e `NX-029` concluídos) | Governança e release sem atrito | 

## 5) Backlog Priorizado (Conciliado — Fases 1 a 22.1)

Legenda: **Prioridade** `P0` (crítico), `P1` (alto), `P2` (médio) · **Status** `TODO` | `IN_PROGRESS` | `DONE`.

| ID | Prioridade | Módulo | Item | Exemplo obrigatório | Status | 
| ----- | ----- | ----- | ----- | ----- | ----- | 
| NX-000 | P0 | governança/release | Main única permanente, branches temporárias e releases por tags; preservar registro v0 | Não | DONE | 
| NX-002 | P0 | contrib/datatable | Finalizar fluxo do datatable form e estabilizar uso | Sim | DONE | 
| NX-005 | P0 | core/bootstrap | Criar inicializador de DOM configurável com hooks (`FWWebEx.init`) | Sim | DONE | 
| NX-023 | P0 | core/twebchannel | Isolar `FWWebEx.TWebChannel`, remover scripts privados do WebApp e validar em WebApp real | Sim | DONE | 
| NX-036 | P0 | core/rest-gateway | **FWWebEx REST Gateway (`REST_GATEWAY.md`):** single-entrypoint TL++ stateless (`/rest/fwwebex/v1/rpc`, `/health`, `/openapi.json`) com allowlist, RBAC (`WebExPermissions`), filtro AST, Rate Limit, HMAC/Nonce, Content Negotiation (`JSON`/`CSV`/`XML`), `WebExRestConsoleView` e Example 086 | Sim | DONE | 
| NX-037 | P1 | core/runtime-compiler | **Runtime Compiler & Runner (Gerador AdvPL/TL++):** compilação e execução em *runtime* dos códigos gerados no `WebExDBStudio` (`Example 082`) via RPO efêmero isolado (`RPO():New()`, `PreComp`, `Compile` + `ChkSum`), baseado em `dna.tech.rpo.tools.tlpp` e `dna.tech.sqltools.tlpp`, com RBAC estrito e limpeza via `WebExMutex` | Sim | DONE | 
| NX-009 | P1 | core/assets | Externalizar 100% do JS/CSS em `src/resource/` como resources RPO (Fase 17) | Não | DONE | 
| NX-024 | P1 | core/analytics | `WebExGroupGrid` multinível + `WebExReport` vetorial/OOXML/Carrossel (Fase 14 — Ex. `072`–`074`) | Sim | DONE | 
| NX-025 | P1 | core/analytics | `WebExDashboard` BI Executivo + Cross-Filtering + Carrossel (Fase 15 — Ex. `075`) | Sim | DONE | 
| NX-026 | P1 | core/state | `WebExStateStore` persistência de estado/templates no Protheus via `TWebChannel` (Fase 18) | Não | DONE | 
| NX-027 | P1 | core/import | `WebExImportWizard` & `WebExReconciler` multi-formato + edição inline + progresso + auditoria (Fase 19 — Ex. `076`–`078`) | Sim | DONE | 
| NX-028 | P1 | core/converter | `WebExFileConverter` conversor universal Tabular N×N + Documentos (`.md`/`.html`/`.txt`/`.pdf`) + Lote `.ZIP` + SQLite Protheus (Fase 19.5 — Ex. `079`) | Sim | DONE | 
| NX-007 | P1 | architecture/mvc | Arquitetura MVC de 1a classe (`mvc/dbstudio/` entregue na Fase 22.0; migrar `DataStudio`, `FileConverter`, `ImportWizard`, `LabelStudio` e `PictureLab` na Fase 22.2) | Sim | IN_PROGRESS | 
| NX-008 | P1 | integrations/protheus-mvc | Suporte a MVC padrão Protheus (`WebExMVCAdapter` + Exemplos `065`–`069` validados; consolidar docs) | Sim | IN_PROGRESS | 
| NX-015 | P1 | quality/ci | Consolidar esteira de CI (validação de roadmap/catálogo, checagem estática e testes Node) | Não | IN_PROGRESS | 
| NX-022 | P1 | features/pdf | Feature genérica `WebExFeatureJsPDF` e `WebExFeaturePDFJS` desacopladas de Labels/Markdown | Sim | IN_PROGRESS | 
| NX-019 | P1 | security/render | Centralizar escaping/sanitização (`WebExEscape` + `FWWebEx.Safe`) — Ciclo Antecipado 21.2.5 | Não | DONE | 
| NX-035 | P1 | core/ux-lifecycle | Promover `FWWebEx.Lifecycle` (`isHostVisible`/`onVisibilityChange` + `fwwebex:tab-change`) e `FWWebEx.FocusMode` ao core — Ciclo Antecipado 21.2.5 | Não | DONE | 
| NX-029 | P1 | features/runtime | Profissionalizar execução de apps FWWebEx (`WebExAppRunner` em `totvs.features`), desacoplando de `FWExampleTools` (mantido como fachada de compatibilidade) | Sim | DONE | 
| NX-030 | P1 | core/dbstudio | `WebExDBStudio` + `WebExDBEngine` (Fase 20.0–20.8 — Ex. `082`): TOPCONN, hb.Bridge (TCP/HTTP), SQLite (`.SDB`/`.DTC`/`.DBF`), paginação incremental do catálogo, índices SIX/SGBD/SQLite com ordenação, alternância automática de conector, SQL Beautifier e exportação completa (`CSV`/`JSON`/`XML`/`SDF`/`REPORT`) | Sim | DONE | 
| NX-031 | P1 | core/dbstudio-bi | **Fase 21.1 — DBStudio BI Instantâneo:** 1 clique para *Abrir no Dashboard* (`WebExDashboard` + `WebExDataStudio` + Carrossel + Homologação), *Agrupar/Pivotar* (`WebExGroupGrid` + `WebExPivot`) e visões contextuais (Kanban / Timeline por data) sobre qualquer tabela ou query SQL | Sim | DONE | 
| NX-032 | P1 | core/dbstudio-etl | **Fase 21.3 — DBStudio ETL & Diff Multi-Conector:** importação direta via `WebExImportWizard` (Auto-Match + Diff Antes × Depois), comparador de estrutura/dados entre conectores (`TOPCONN` × `SQLite` × `hb.Bridge`) com script `INSERT`/`UPDATE` e exportação em lote `.ZIP` via `WebExFileConverter` | Sim | DONE | 
| NX-033 | P1 | core/dbstudio-dev | **Fase 21.4 — DBStudio Dev AdvPL/TL++ & JOINs SX9:** gerador de código (`BeginSql`/`FWPreparedStatement`/`TCGenQry` + `TCSetField`, esqueletos `WebExBrowse`/`WebExFormView`/`WebExReport`, `INSERT`/`UPDATE` de linhas), gerador de `JOIN`s bidirecional via `SX9`, biblioteca de queries favoritas `:PARAM` (`WebExStateStore`) e Command Palette `Ctrl+K` | Sim | DONE | 
| NX-034 | P1 | core/dbstudio-gov | **Fase 21.5 — DBStudio Governança, SX9 & Profiling:** visualizador da trilha de auditoria JSONL (`ReadAuditLog`) com rollback assistido (`FWWebEx.DBStudioGov`), navegação pai→filho via `SX9` já filtrada pela chave do registro (`openTable` + `buildSx9DrillDownFilter`) e Data Profiling por coluna (`ProfileColumn` + `computeLocalProfile`) | Sim | **DONE** (29/12/2026) | 
| NX-014 | P1 | examples/real-app | Fase 20 — Cockpit de Pedidos/Faturamento (`SetBranchTree` + `WebExBrowse` + `MATA410` + `WebExGroupGrid` + `WebExDashboard` + `WebExImportWizard` + `WebExReport` + `MessageCenter`) | Sim | TODO | 
| NX-017 | P1 | core/assets | Política Offline-First e governança de assets externos/CDN nas features legadas (versões fixas, fallback local e SRI) | Não | TODO | 
| NX-018 | P1 | integrations/datatable | Padronizar contrato server-side de DataTable para Protheus REST | Sim | TODO | 
| NX-011 | P1 | core/webapp | Automatizar descoberta de `AppRootURI`/remote origin e reduzir config manual em `appserver.ini` | Não | TODO | 
| NX-003 | P2 | features/markdown | Revisar TODOs de plugins markdown e avaliar adaptador Markdown -> PDF | Sim | TODO | 
| NX-004 | P2 | tests/md | Corrigir cenário PageHeader/PageFooter (`testemd.tlpp`) | Não | TODO | 
| NX-013 | P2 | docs/examples | Auditar catálogo de exemplos e eliminar contador manual hardcoded (`000`) | Não | TODO | 
| NX-016 | P2 | release/patch | Automatizar geração de `bin/patches/makepatch.lst` (`scripts/sync-makepatch.mjs`) a partir da árvore atual | Não | DONE | 
| NX-020 | P2 | ux/i18n/a11y | Revisar acessibilidade, ARIA, mensagens e consistência PT-BR/EN | Não | TODO | 
| NX-038 | P3 | apps/ops-errorlog | **Futuro — `WebExErrorInspector`:** parser visual Web MVC de `error.log` do Protheus (Call Stack, Variáveis Locais/Privadas por frame e Tabelas/Índices abertos) com busca e exportação | Sim | TODO | 
| NX-039 | P3 | apps/ops-monitor | **Futuro — `WebExThreadMonitor`:** monitor Web de threads/usuários do AppServer (`GetUserInfoArray`) com auto-refresh, métricas de memória e `KillUser` protegido por RBAC + auditoria JSONL | Sim | TODO | 
| NX-040 | P3 | core/dbstudio-dev | **Futuro — DBStudio Dev/DBA Plus:** extrator `Advpl2Sql` no Console SQL, busca unificada RPO/SX6/SX7/SXB/`.XNU` (via APIs oficiais `GetFuncArray`/`GetAPOInfo`), comparador `SX3 × Banco` (com `X31UpdTable` sob RBAC) e conector opcional TSS | Sim | TODO | 
| NX-041 | P3 | core/component | **Futuro — Reordenação no `WebExOptionPicker`:** permitir reordenar itens (↑/↓ ou drag-and-drop) além de marcar visibilidade, salvando a ordem de colunas no Profile (`WebExStateStore`) | Não | TODO | 

## 6) Sub-Roadmaps de Módulos Especializados

Módulos de grande porte mantêm seu detalhamento tático próprio em `TODO.md` local, vinculados a este `ROADMAP.md` central:

| Módulo | Escopo | Documento Local | Status | 
| ----- | ----- | ----- | ----- | 
| **`fw.webex.labels`** | Designer visual de etiquetas, barcode e geração PDF (`WebExFeatureJsPDF`) | [src/fw.webex/contrib/fw.webex.labels/TODO.md](https://www.google.com/search?q=.%2Fsrc%2Ffw.webex%2Fcontrib%2Ffw.webex.labels%2FTODO.md) | IN_PROGRESS | 
| **`fw.webex.feature.chat`** | Arquitetura de chat interno corporativo sobre `FWWebEx` | [src/fw.webex/contrib/fw.webex.features/features/fw.webex.feature.chat/TODO.md](https://www.google.com/search?q=.%2Fsrc%2Ffw.webex%2Fcontrib%2Ffw.webex.features%2Ffeatures%2Ffw.webex.feature.chat%2FTODO.md) | PLANNED | 
| **`fw.webex.feature.dictionary`** | Gerador/validador de pacotes SDF/UPDDISTR (`DICT-000` a `DICT-024`) | [src/fw.webex/contrib/fw.webex.features/features/fw.webex.feature.dictionary/TODO.md](https://www.google.com/search?q=.%2Fsrc%2Ffw.webex%2Fcontrib%2Ffw.webex.features%2Ffeatures%2Ffw.webex.feature.dictionary%2FTODO.md) | PLANNED | 

## 7) Detalhamentos Técnicos Ativos

### 7.1) `NX-022` — Infraestrutura Genérica de PDF (`jsPDF` e `PDF.js`)

* **Concluído:** `WebExFeatureJsPDF` (autoria) e `WebExFeaturePDFJS` (visualização) isoladas, carregamento idempotente, `WebExFeatureLabels` e `WebExReport` (PDF vetorial offline) consumindo `jsPDF` sem duplicar URL/versão.

* **Pendente:** exemplo mínimo direto de `WebExFeatureJsPDF`, política offline/SRI vinculada a `NX-017` e adaptador opcional `Markdown -> PDF` (fora da feature genérica, vinculado a `NX-003`).

### 7.2) `NX-023` — Bridge `FWWebEx.TWebChannel` (Concluído)

* Remoção da injeção incondicional de scripts privados do WebApp; `FWWebEx.TWebChannel` com `load`, `connect`, `send`, receptor aditivo multiplexado, `responseTimeout` de 30s, `22/22` testes de bridge + validação real em WebApp nas Fases 1–19.

### 7.3) Fase 21 — Evolução `WebExDBStudio` (`NX-031` a `NX-034`)

Expansão incremental do `WebExDBStudio` (`Example 082`) reutilizando os módulos Enterprise já prontos em `src/resource/js/`:

* **Onda 21.1 (`NX-031`) — BI Instantâneo:** integração direta da grade (`TOP_FILES`, `Files` e `Console SQL`) com `fw.webex.dashboard.js` + `fw.webex.data.studio.js` (Auto-Dashboard, Cross-Filtering e Carrossel Executivo), `fw.webex.group.grid.js` (agrupamento multinível com subtotais `SUM`/`AVG`/`MIN`/`MAX`/`COUNT`), `fw.webex.pivot.js` (tabela dinâmica) e visões contextuais (`fw.webex.kanban.js`, `fw.webex.timeline.js`, `fw.webex.gantt.js`).

* **Onda 21.3 (`NX-032`) — ETL, Migração & Diff entre Ambientes:** botão *Importar* na aba da tabela conectado ao `fw.webex.import.wizard.js` (com schema pré-carregado do `SX3`/`DbStruct`, Auto-Match, Diff Antes × Depois e gravação auditada); comparador visual entre duas abas/conectores (`TOPCONN` × `SQLite` × `hb.Bridge`) destacando diferenças de estrutura e registros com geração de `INSERT`/`UPDATE`; exportação multi-tabela em `.ZIP` via `fw.webex.file.converter.js`.

* **Onda 21.4 (`NX-033`) — Produtividade Dev AdvPL/TL++:** gerador de código a partir de qualquer tabela ou query (`BeginSql`/`FWPreparedStatement`/`TCGenQry` + `TCSetField`, esqueletos `WebExBrowse`/`WebExFormView`/`WebExReport` e `INSERT`/`UPDATE` das linhas selecionadas); biblioteca de queries favoritas por usuário/empresa via `fw.webex.state.store.js` (`PROFILE`) com parâmetros nomeados (`:PARAM`) abertos em `fw.webex.parambox.js`; atalho global `Ctrl+K` via `fw.webex.commandpalette.js`.

* **Onda 21.5 (`NX-034`) — Governança, SX9 & Data Profiling:** visualizador da trilha de auditoria JSONL (`\fwwebex\webexdbengine\<emp>\<fil>\audit\`) com filtros e script de rollback; navegação por relacionamentos `SX9` (abrir tabela filha filtrada pela chave do registro selecionado); painel de Data Profiling por coluna (distintos, vazios/nulos, mínimo, máximo, média e Top 10 valores).

## 8) Governança, DoR e DoD

* **Compatibilidade:** a linha **v0** permanece congelada como referência estável (`V0_FREEZE.md`); mudanças estruturais com breaking changes devem ser documentadas em `MIGRATION.md`.

* **Definition of Ready (DoR):** critério funcional objetivo, impacto mapeado (`core`, `contrib`, docs e testes), estratégia de teste local definida e plano de exemplo quando alterar comportamento.

* **Definition of Done (DoD):** implementação concluída (`0 W0003`, `0 W0004`, estritamente 7-bit ASCII em `.tlpp`/`.th`, limite `<= 4096 bytes/linha`, sem menções a fontes internos de terceiros), `node scripts/check-fwwebex.mjs` 100% verde, `README.md`/`ROADMAP.md`/`ChangeLog.txt` atualizados e exemplo executável validado.

### 8.1) Padrão Oficial de Excelência UI/UX e Acentuação ASCII-Safe

Todos os novos componentes e revisões do **FWWebEx** devem seguir este contrato de usabilidade:

* **Código 100% 7-bit ASCII, UI 100% acentuada:** nunca gravar caracteres não-ASCII brutos em arquivos `.tlpp`/`.th` (preservando compatibilidade com o encode do Protheus), mas sempre acentuar corretamente todos os textos exibidos ao usuário via entidades HTML (`&ccedil;`, `&atilde;`, `&aacute;`, `&eacute;`, `&iacute;`, `&oacute;`, `&uacute;`), `__Accentuation()` ou `WebExHelper():AsciiToWebAccentuation()`.

* **Respeito ao case real do dicionário e do usuário:** proibido `text-transform: uppercase` forçado em cabeçalhos de tabela (`thead th`), grupos ou grades, e proibida transformação de dados (`Upper()`/`Lower()`/`"@!"` hardcoded) fora da `X3_PICTURE` real do `SX3`.

* **Ergonomia de teclado ERP:** `Ctrl+S` / `Ctrl+Enter` confirma formulários, `Enter` / `Shift+Enter` navega entre campos e células editáveis, `F1` abre Ajuda/Validação, `F3` aciona Consulta Padrão direto da célula da grade e `Esc` fecha popovers/drawers sem perder o contexto.

* **Fluidez e densidade limpa:** barra de ações atracada no cabeçalho do modal (com agrupamento em *Outras Ações*), toolbar compacta em 1 linha com botão `Exportar`, scrollbar dark discreta, spinner `Gravando...` no submit e rolagem/foco automático no campo com erro.

### 7.4) `NX-036` — FWWebEx REST Gateway (Single-EntryPoint Seguro)

* **Especificação completa:** [REST_GATEWAY.md](https://www.google.com/search?q=REST_GATEWAY.md).

* **Estrutura MVC (`src/fw.webex/mvc/restgateway/`):** **View** como camada de representação/projeção do Model (não restrita a HTML/GUI): `model/` independente de formato, `controller/` para parsing/orquestração/content negotiation e `view/` com projeções dedicadas (`WebExRestJsonView` na Fase 1; `WebExRestCsvView`/`WebExRestXmlView` sob demanda; `WebExRestConsoleView` HTML na Fase 2).

* **Escopo Fase 1 (MVP):** `model/` (`WebExRestGatewayModel`, `WebExRestPolicy`, `WebExRestRegistry`) + `view/` (`WebExRestJsonView`) + `controller/` (`WebExRestGatewayController`), actions seguras (`system.info`, `sm0.companies`, `sm0.branches`, `sx3.struct`, `sx3.fields`, `alias.query`, `record.get`, `rpc.call` allowlisted), TestSuite CLI + Node.js e Collection Postman v2.1.

* **Escopo Fase 2 (Hardening & Console View):** `WebExRestConsoleView` (Playground HTML), Views opcionais (`CsvView`/`XmlView`), adaptador legado opcional (`lLegacyCompat := .F.`), HMAC/nonce anti-replay, rate limit por token/IP, OpenAPI 3.0 e painel de auditoria no `WebExAccessAdmin`.

### 7.5) `NX-037` — Runtime Compiler & Runner (Gerador de Código AdvPL / TL++)

* **Motivação:** permitir **compilar, validar e executar em *runtime*** os códigos gerados no modal *Gerador de Codigo AdvPL / TL++* do `WebExDBStudio` (`Example 082` — abas `BeginSql`, `FWPreparedStatement`, `TCGenQry`, `WebExBrowse`, `WebExFormView`, `WebExReport`, `INSERT`/`UPDATE`).

* **Referências técnicas (`naldodj-tlpp`):**

  * `dna.tech.rpo.tools.tlpp` (`RPOTools`): ciclo completo com **`RPO():New()`** → `:Open(<rpo_efemero>)` → `MainHeader := "prtopdef.ch"`, `Defines := {"PROTHEUS","AP-101","TOP"}`, `Includes` → `:StartBuild(.T.)` → **`:PreComp()`** (gera `cPPO`) → **`:Compile(cFile, cPPO, 0, :ChkSum(cPPO))`** → `:EndBuild()` → `:Close()`, com captura de `ErrStr`, `ErrLine` e `ErrCol`, além do modo rápido **`__CompStr()`** para expressões simples.

  * `dna.tech.sqltools.tlpp` (`DNATechPlayTools:ExecAdvPL`): orquestração da execução direta a partir do Query Builder.

* **Diretrizes de segurança e arquitetura no FWWebEx (`WebExRpoCompiler`):**

  * **RPO efêmero isolado (nunca tocar no RPO oficial):** arquivo único por sessão/UUID (ex.: `\fwwebex\runtime_rpo\fwx_<data>_<hora>_<uuid>.rpo`), com limpeza automática protegida por `WebExMutex`.

  * **RBAC estrito (`WebExPermissions`):** permissões dedicadas `dbStudio.dev.compile` e `dbStudio.dev.execute`, desabilitadas nos presets `READONLY`/`ANALYST`/`OPERATOR` e restritas a `DBA`/Super Admin (`000000`) ou modo desenvolvimento explícito.

  * **UX no modal do `WebExDBStudio`:** botões **`Compilar (Validar)`** e **`Compilar e Executar`** ao lado de `Baixar Arquivo` / `Copiar Codigo`, exibindo console de saída, tempo em ms e diagnóstico exato de `PreComp`/`Compile` (`ErrStr`, `ErrLine`, `ErrCol`).

  * **Auditoria:** log via `WebExFileLogger` + `WebExMessaging` (`nLogSessionDepth` + `EndSessionTo`) com usuário, hash do código, modo (`rpo`/`compstr`), status e erro.

### 7.6) Backlog Futuro — Ops, Suporte & Produtividade Dev (`NX-038` a `NX-041`, Prioridade `P3`)

Itens planejados para ciclos futuros (sem impacto na prioridade imediata de `NX-037`), absorvendo recursos de alto valor operacional para suporte/DBA dentro da arquitetura Web TL++ MVC + RBAC + Auditoria do `FWWebEx`:

* **`NX-038` (`WebExErrorInspector`):** parser em TL++ + interface Web para destrinchar arquivos `error.log` extensos do Protheus em 4 visões navegáveis (Lista de Ocorrências, Call Stack com fonte/linha, Variáveis por frame e Tabelas/Índices abertos no crash), com busca e exportação.

* **`NX-039` (`WebExThreadMonitor`):** painel Web de sustentação para monitorar conexões ativas no AppServer (`GetUserInfoArray`) com filtros, auto-refresh configurável e encerramento controlado de threads (`KillUser`) estritamente sob `WebExPermissions` e trilha de auditoria JSONL.

* **`NX-040` (DBStudio Dev/DBA Plus):** botão *Extrair SQL do AdvPL* (`Advpl2Sql` para `cQuery +=` e `BeginSql`) no Console SQL, busca unificada em RPO/dicionários/menus usando exclusivamente APIs oficiais TOTVS (`GetFuncArray`/`GetSrcArray`/`GetAPOInfo`, `SX6`/`SX7`/`SXB`, `.XNU`), comparador de estrutura `SX3 × Banco` (`X31UpdTable` opcional sob RBAC) e suporte opcional de conexão ao banco TSS.

* **`NX-041` (`WebExOptionPicker` Ordenação):** estender o componente Core `WebExOptionPicker` para suportar reordenação de itens selecionados (↑/↓ ou drag), refletindo a ordem exata das colunas na grade e persistindo no Profile do usuário.
