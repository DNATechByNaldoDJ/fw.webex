# Exemplo 057 — `WebExPivot` + Detalhamento em Abas (`WebExTabs`)

Variação do Exemplo 055 organizando o cubo Pivot e o grid de detalhamento analítico em duas abas via **`WebExTabs`**:

1. **Cubo Pivot (BI)**: `WebExPivot` com troca dinâmica de dimensões, medidas, agregadores (`SUM`, `COUNT`, `AVG`, `MIN`, `MAX`), exportação CSV e *drill-down* via `TWebChannel`.
2. **Detalhamento (Browse)**: `WebExBrowse` atualizado automaticamente após o *drill-down*, com ajuste automático de colunas ao alternar de aba.

## Execução no Protheus

```advpl
u_FWWebExExample_057()
```
