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
---

<img width="1359" height="678" alt="image" src="https://github.com/user-attachments/assets/3b87d308-3573-40a8-855c-eed74e339adc" />
<img width="1359" height="682" alt="image" src="https://github.com/user-attachments/assets/9fe04e65-ecc0-47fe-84e5-0dcb9b0e518c" />
<img width="1358" height="675" alt="image" src="https://github.com/user-attachments/assets/4ea76c76-8ed3-4e42-a23f-35a13980ad21" />
<img width="1359" height="678" alt="image" src="https://github.com/user-attachments/assets/8681fe33-faab-4df3-861c-08ae62f56864" />
<img width="1359" height="629" alt="image" src="https://github.com/user-attachments/assets/c7a3afd1-1a84-46d0-8bc1-f68d06a88787" />
<img width="1357" height="679" alt="image" src="https://github.com/user-attachments/assets/1f575d31-8207-41f1-9b85-2d23ee2a7228" />
