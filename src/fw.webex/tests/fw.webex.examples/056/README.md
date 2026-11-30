# Exemplo 056 — `WebExGantt` + Carteira SC2 em Abas (`WebExTabs`)

Variação do Exemplo 054 organizando o cronograma e o grid de Ordens de Produção em duas abas via **`WebExTabs`**:

1. **Cronograma (Gantt)**: `WebExGantt` com bolinha de cor por tarefa em **Tarefa / Grupo**, botão **Legenda** (`AddLegend`), escalas (`Dia`, `Semana`, `Mês`) e reagendamento `-1d` / `+1d` via `TWebChannel`.
2. **Carteira de Ordens (SC2)**: `WebExBrowse` com legenda sincronizada às cores do Gantt e ajuste automático de colunas ao alternar de aba.

## Execução no Protheus

```advpl
u_FWWebExExample_056()
```
