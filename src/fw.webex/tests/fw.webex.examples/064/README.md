# Example 064 - Turnover Real (HBBridge + FWWebEx TOTVS Features)

Demonstra a integracao real entre o projeto [hb.bridge](https://github.com/naldodj/hb.bridge) e os componentes `totvs.feature` do **FWWebEx**, reproduzindo o fluxo de dados do exemplo `HBBridgeTurnoverReal` em um painel executivo responsivo e interativo:

- **Protecao de RPO (`FindClass`)**: verifica em runtime se `HBBridgeClient`, `HBBridgeConfig`, `HBBridgeSQLExecutor` e `HBBridgeTurnoverReal` estao compilados antes de executar, evitando falhas caso o `hb.bridge` nao esteja no RPO.
- **KPIs e Graficos (`WebExLayer` + `WebExChartLine` + `WebExChartBar`)**: faixa de KPIs do periodo, grafico de evolucao mensal (`Turnover Geral %` vs `Turnover c/ Mov. %`) e grafico de movimentacoes (`Admissoes`, `Demissoes`, `Transf. Entrada/Saida`) conectados via `reloadTargets`.
- **Grids e Drill-Down (`WebExBrowse` + `WebExBrowseLegend` + `TWebChannel`)**: visao consolidada mensal, visao por filial e drill-down hierarquico em tempo real (`Centro de Custo -> Funcao -> Colaborador`) usando `HBBridgeTurnoverReal():DetailRows()`.

## Como executar

Compile `src/fw.webex/core/`, `src/fw.webex/contrib/fw.webex.totvs.features/` e `src/fw.webex/tests/fw.webex.examples/064/` (junto ao `hb.bridge` no RPO com ambiente MSSQL e tabelas `ZZ_`/`ZX_` GEP configuradas) e execute:

```advpl
u_FWWebExExample_064()
```
