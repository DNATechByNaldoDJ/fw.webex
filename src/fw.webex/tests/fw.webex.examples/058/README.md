# Exemplo 058 - WebExReport (Relatorio Corporativo Offline / TReport)

Demonstracao do componente **WebExReport** (Fase 10), equivalente web offline para relatorios `TReport` / `FWMsPrinter`:

- Cabecalho corporativo com empresa, filial, codigo do relatorio (`MATR110`), usuario e orientacao.
- Faixa de KPIs resumidos (`AddSummaryItem`).
- Multiplas secoes tabulares (`AddSection`) com alinhamento por coluna e linha de totalizacao (`tfoot`).
- Filtro instantaneo em todas as secoes, suporte nativo a `@media print` (oculta barras/controles na impressao) e registro de auditoria via `TWebChannel` (`FWWEBEX_REPORT_ACTION`) recarregando o `WebExBrowse` de logs (`AddReloadTarget`).

--- 

<img width="1359" height="682" alt="image" src="https://github.com/user-attachments/assets/dd62e042-949f-4e70-9e5a-38f09f5d48a0" />
<img width="1359" height="680" alt="image" src="https://github.com/user-attachments/assets/88190cdb-e032-44e9-91d0-7c4d4e6e3af4" />
<img width="1359" height="681" alt="image" src="https://github.com/user-attachments/assets/dfdfcc8b-0f61-4ace-ab75-dc7a7cbb2e3f" />
<img width="1359" height="686" alt="image" src="https://github.com/user-attachments/assets/f3537b4a-5cf9-41d7-8385-e9af6fbe3f87" />
<img width="1359" height="681" alt="image" src="https://github.com/user-attachments/assets/9e175811-1a59-44e5-bdca-fdc22f82d98e" />
