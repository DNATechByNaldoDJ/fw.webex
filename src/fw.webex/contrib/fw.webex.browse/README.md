# FWWebEx.Browse (Fases 1, 2, 3 e 4)

Portabilidade Web das classes de visualização e BI do TOTVS Protheus (`FWBrowse`, `FWFormBrowse`, `FWMBrowse`, `FWMarkBrowse`, `FWBrwRelation`, `FWLayer`, `FWFilter`, `FWSeek`, `FWLegend`, `FWFormView` e `FWChart`) construída sobre [dnatechbynaldodj/fw.webex](https://github.com/dnatechbynaldodj/fw.webex) via `TWebEngine` + `TWebChannel` (`JSToAdvPL`).

## Componentes Entregues

- **Fase 1 — Core Grid:** `WebExBrowse`, `WebExBrowseColumn`, `WebExBrowseProvider` (`Array`, `Table`, `Query`), `WebExBrowseDispatcher`, Exemplo `038`.
- **Fase 2 — Form & UX:** `WebExLayer`, `WebExFormBrowse`, `WebExBrowseLegend`, `WebExBrowseFilter`, `WebExBrowseSeek`, Exemplo `039`.
- **Fase 3 — Protheus ERP & Master-Detail:** `WebExMBrowse`, `WebExMarkBrowse`, `WebExBrowseRelation`, `AddRowAction`, Modal Bootstrap 5, `SetFeedbackMode`, destaque de seleção e checkboxes multi-tema (`Dark`, `Light`, `SUNSET`), Exemplos `040` a `043`.
- **Fase 4 — MVC & BI:**
  - `WebExFormView` e `WebExFormViewStruct` (`fw.webex.form.view.tlpp`): formulários com abas/pastas, grupos, campos tipados, validação *server-side* no `blur`, modos de operação (`VIEW`/`INSERT`/`UPDATE`/`DELETE`) e grids filhos `WebExBrowse`.
  - `WebExChart`, `WebExChartBar`, `WebExChartLine`, `WebExChartPie` e `WebExChartFactory` (`fw.webex.chart.tlpp`): gráficos sobre Chart.js (`WebExFeatureChart`), adaptação automática aos temas `Dark`/`Light`/`SUNSET` e clique interativo conectado ao `WebExBrowse` via `reloadTargets`.
  - Exemplos `044` (`u_FWWebExExample_044`) e `045` (`u_FWWebExExample_045`).

## Testes Automatizados (Node.js)

```bash
node --test src/fw.webex/contrib/fw.webex.browse/tests/browse-runtime.test.mjs
```
