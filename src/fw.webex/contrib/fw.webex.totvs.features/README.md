# FWWebEx.Browse (Fases 1 a 13)

Portabilidade Web das classes de visualização e BI do TOTVS Protheus (`FWBrowse`, `FWFormBrowse`, `FWMBrowse`, `FWMarkBrowse`, `FWBrwRelation`, `FWLayer`, `FWFilter`, `FWSeek`, `FWLegend`, `FWFormView`, `FWChart`, `APWizard`/`FWStepWiz`, `FWCalend`, `DBTree` e `Kanban`) construída sobre [DNATechByNaldoDJ/fw.webex](https://github.com/DNATechByNaldoDJ/fw.webex) via `TWebEngine` + `TWebChannel` (`JSToAdvPL`), sem dependência de REST.

## Componentes Entregues

- **Fase 1 — Core Grid:** `WebExBrowse`, `WebExBrowseColumn`, `WebExBrowseProvider` (`Array`, `Table`, `Query`), `WebExBrowseDispatcher` — [Exemplo 038](../../tests/fw.webex.examples/038/README.md).
- **Fase 2 — Form & UX:** `WebExLayer`, `WebExFormBrowse`, `WebExBrowseLegend`, `WebExBrowseFilter`, `WebExBrowseSeek` — [Exemplo 039](../../tests/fw.webex.examples/039/README.md).
- **Fase 3 — Protheus ERP & Master-Detail:** `WebExMBrowse`, `WebExMarkBrowse`, `WebExBrowseRelation`, `AddRowAction`, Modal Bootstrap 5, `SetFeedbackMode`, destaque de seleção e checkboxes multi-tema (`Dark`, `Light`, `SUNSET`) — [Exemplos 040](../../tests/fw.webex.examples/040/README.md), [041](../../tests/fw.webex.examples/041/README.md), [042](../../tests/fw.webex.examples/042/README.md) e [043](../../tests/fw.webex.examples/043/README.md).
- **Fase 4 — MVC & BI:**
  - `WebExFormView` e `WebExFormViewStruct` (`fw.webex.totvs.feature.form.view.tlpp`): formulários com abas/pastas, grupos, campos tipados, validação *server-side* no `blur`, modos de operação (`VIEW`/`INSERT`/`UPDATE`/`DELETE`) e grids filhos `WebExBrowse` — [Exemplo 044](../../tests/fw.webex.examples/044/README.md).
  - `WebExChart`, `WebExChartBar`, `WebExChartLine`, `WebExChartPie` e `WebExChartFactory` (`fw.webex.totvs.feature.chart.tlpp`): gráficos sobre Chart.js, ApexCharts e SVG 100% offline com adaptação automática aos temas `Dark`/`Light`/`SUNSET` e clique interativo conectado ao `WebExBrowse` via `reloadTargets` — [Exemplo 045](../../tests/fw.webex.examples/045/README.md).
- **Fase 5 — Assistentes & Agenda (`core/component/`):**
  - `WebExWizard` (`../../core/component/fw.webex.wizard.tlpp`): assistente multi-etapas com barra de progresso, validação *server-side* e grid embutido — [Exemplo 046](../../tests/fw.webex.examples/046/README.md).
  - `WebExCalendar` (`../../core/component/fw.webex.calendar.tlpp`): agenda mensal 100% offline com badges de eventos, sincronização com `WebExBrowse` e modal `WebExFormView` — [Exemplo 047](../../tests/fw.webex.examples/047/README.md).
- **Fase 6 — Árvore Hierárquica & Kanban (`core/component/`):**
  - `WebExTree` (`../../core/component/fw.webex.tree.tlpp`): equivalente ao `DBTree` com busca instantânea, suporte a cores de legenda Protheus (`BR_*`), ícones/imagens e customização via `SetIconMap()` — [Exemplo 048](../../tests/fw.webex.examples/048/README.md).
  - `WebExKanban` (`../../core/component/fw.webex.kanban.tlpp`): quadro operacional offline com Drag & Drop HTML5, botões `< / >`, limite WIP, validação/reversão *server-side* e integração com `WebExModal` + `WebExFormView` — [Exemplo 049](../../tests/fw.webex.examples/049/README.md).
- **Fase 7 — Consulta Padrão F3 & Parâmetros (`core/component/`):**
  - `WebExLookup` (`../../core/component/fw.webex.lookup.tlpp`): consulta padrão F3 inspirada no `ConPad1`/`SXB` com seletor de ordens, filtro fixo, paginação, preenchimento automático de campos irmãos (`SetFillMap`) e integração nativa em `WebExFormView` e `WebExParamBox` — [Exemplo 050](../../tests/fw.webex.examples/050/README.md).
  - `WebExParamBox` (`../../core/component/fw.webex.parambox.tlpp`): equivalente web ao `ParamBox`/`Pergunte` (`SX1`) nos modos `INLINE` e `MODAL` (atalho `F12`), com faixas De/Até, F3, Combo, Radio, Check e recarga automática de `WebExBrowse` — [Exemplo 051](../../tests/fw.webex.examples/051/README.md).
- **Fase 8 — Timeline & Upload Offline (`core/component/`):**
  - `WebExTimeline` (`../../core/component/fw.webex.timeline.tlpp`): linha do tempo interativa para auditoria e workflow com filtros instantâneos por status/texto e sincronização com `WebExBrowse` — [Exemplo 052](../../tests/fw.webex.examples/052/README.md).
  - `WebExUpload` (`../../core/component/fw.webex.upload.tlpp`): dropzone 100% offline com envio em chunks Base64 via `TWebChannel`, barra de progresso e recarga automática de `WebExBrowse` — [Exemplo 053](../../tests/fw.webex.examples/053/README.md).
- **Fase 9 — Cronograma Gantt & Cubo BI (`core/component/`):**
  - `WebExGantt` (`../../core/component/fw.webex.gantt.tlpp`): cronograma PCP/projetos 100% offline com barras proporcionais, dependências, reagendamento via `TWebChannel` e recarga de `WebExBrowse` — [Exemplo 054](../../tests/fw.webex.examples/054/README.md) e [Exemplo 056 (Abas)](../../tests/fw.webex.examples/056/README.md).
  - `WebExPivot` (`../../core/component/fw.webex.pivot.tlpp`): tabela dinâmica offline com troca de dimensões/medidas, agregadores (`SUM`/`COUNT`/`AVG`/`MIN`/`MAX`), CSV e drill-down para `WebExBrowse` — [Exemplo 055](../../tests/fw.webex.examples/055/README.md) e [Exemplo 057 (Abas)](../../tests/fw.webex.examples/057/README.md).

- **Fase 10 — Relatórios, Alçadas & Assinatura Digital (`core/component/`):**
  - `WebExReport` (`../../core/component/fw.webex.report.tlpp`): relatório corporativo offline (`TReport`/`FWMsPrinter`) com faixa de KPIs, múltiplas seções com totalizadores, filtro instantâneo, `@media print` e auditoria via `TWebChannel` — [Exemplo 058](../../tests/fw.webex.examples/058/README.md).
  - `WebExApproval` (`../../core/component/fw.webex.approval.tlpp`): fluxo visual de alçadas (`SCR`/`MATA094`) por níveis hierárquicos com aprovação/rejeição, justificativa obrigatória (`WebExLabel` + input) e recarga de `WebExBrowse` — [Exemplo 059](../../tests/fw.webex.examples/059/README.md).
  - `WebExSignature` (`../../core/component/fw.webex.signature.tlpp`): quadro `<canvas>` HTML5 100% offline (mouse/caneta/toque), validação contra envio vazio e envio de PNG Base64 via `TWebChannel` — [Exemplo 060](../../tests/fw.webex.examples/060/README.md).

- **Fase 12 — Persistência Nativa MVC:**
  - `WebExMVCAdapter` (`fw.webex.totvs.feature.mvc.adapter.tlpp`) e `WebExFormView` (`fw.webex.totvs.feature.form.view.tlpp`): carga via `FWLoadModel`, sincronização Master + `FWFormGridModel`, captura estruturada de `GetErrorMessage()` com destaque automático de `errorField` (`is-invalid`) e recarga via `TWebChannel` — [Exemplo 065](../../tests/fw.webex.examples/065/README.md) e [Exemplo 066 (Master -> Detail -> Sub-Detail)](../../tests/fw.webex.examples/066/README.md), [Exemplo 067 (Padrao Protheus: Browse Principal + Modal Transacional Master/Details)](../../tests/fw.webex.examples/067/README.md) e [Exemplo 068 (Laboratorio de Pictures Protheus/Clipper)](../../tests/fw.webex.examples/068/README.md) e [Exemplo 069 (Pedidos de Venda MATA410 com Buffer Real no MPFormModel)](../../tests/fw.webex.examples/069/README.md) e [Exemplo 070 (Laboratorio de Mensagens, Feedback & Toasts Temporizados)](../../tests/fw.webex.examples/070/README.md).
- **Fase 13 — Persistência via MSExecAuto (`WebExExecAutoAdapter`):**
  - `WebExExecAutoAdapter` (`fw.webex.totvs.feature.execauto.adapter.tlpp`): normalização tipada via SX3 (`GetSX3Cache`) + normalizadores customizados, ordenação `FWVetByDic` preservando `LINPOS`/`AUTDELETA`, posicionamento seguro (`PutFileInEof`/`MsGoTo`), transação atômica (`Begin Transaction`/`DisarmTransaction`) com `lAutoErrNoFile := .T.`, e parser oficial do `PROTHEUS/msautopr.prw` (`GetAutoGRLog()`, `" < -- Invalido"`, `"Erro no Item"`, `"Erro -->"`) com destaque automático de `errorField` no `WebExFormView` — [Exemplo 071 (Pedidos de Venda MATA410)](../../tests/fw.webex.examples/071/README.md).
- **Fase 11 — Produtividade & Comunicação Corporativa (`core/component/`):**
  - `WebExCommandPalette` (`../../core/component/fw.webex.commandpalette.tlpp`): paleta de comandos global (`Ctrl+K`) com filtro *fuzzy*, navegação por teclado, histórico recente e execução via `TWebChannel` — [Exemplo 061](../../tests/fw.webex.examples/061/README.md).
  - `WebExRichEditor` (`../../core/component/fw.webex.richeditor.tlpp`): editor HTML/Rich Text offline (`TSimpleEditor`/`TMultiGet` Web) com variáveis dinâmicas `{{campo}}`, modelos prontos e sanitização HTML — [Exemplo 062](../../tests/fw.webex.examples/062/README.md).
  - `WebExNotificationCenter` (`../../core/component/fw.webex.notifications.tlpp`): central de notificações com contador de não lidas, filtro por severidade (`INFO`/`WARN`/`ERROR`), toasts em tempo real e recarga de `WebExBrowse` — [Exemplo 063](../../tests/fw.webex.examples/063/README.md).

## Auditoria & Testes Automatizados (Node.js)

Execute o validador completo do repositório (checagens estáticas + 103 testes de contrato):

```bash
node scripts/check-fwwebex.mjs
```

Ou apenas a suíte de runtime do `FWWebEx.Browse` e componentes:

```bash
node --test src/fw.webex/contrib/fw.webex.totvs.features/tests/browse-runtime.test.mjs
```
