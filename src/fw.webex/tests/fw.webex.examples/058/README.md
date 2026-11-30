# Exemplo 058 - WebExReport (Relatorio Corporativo Offline / TReport)

Demonstracao do componente **WebExReport** (Fase 10), equivalente web offline para relatorios `TReport` / `FWMsPrinter`:

- Cabecalho corporativo com empresa, filial, codigo do relatorio (`MATR110`), usuario e orientacao.
- Faixa de KPIs resumidos (`AddSummaryItem`).
- Multiplas secoes tabulares (`AddSection`) com alinhamento por coluna e linha de totalizacao (`tfoot`).
- Filtro instantaneo em todas as secoes, suporte nativo a `@media print` (oculta barras/controles na impressao) e registro de auditoria via `TWebChannel` (`FWWEBEX_REPORT_ACTION`) recarregando o `WebExBrowse` de logs (`AddReloadTarget`).
