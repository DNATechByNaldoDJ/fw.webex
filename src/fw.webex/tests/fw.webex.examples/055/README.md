# Exemplo 055 — `WebExPivot` (Tabela Dinâmica / Cubo BI Offline)

Demonstração do componente **`WebExPivot`** (`src/fw.webex/core/component/fw.webex.pivot.tlpp`) integrado ao **`WebExBrowse`** para análise gerencial e *drill-down* 100% offline.

## Recursos Demonstrados

- **Tabela Dinâmica 100% offline** com troca dinâmica de **Linhas**, **Colunas**, **Medidas** (`Faturamento`, `Quantidade`) e **Agregadores** (`SUM`, `COUNT`, `AVG`, `MIN`, `MAX`).
- **Totais por linha, coluna e total geral**, exportação direta em **CSV** e adaptação automática aos temas `Dark`, `Light` e `SUNSET`.
- **Drill-down via `TWebChannel`**: clicar em qualquer célula do cubo filtra e recarrega automaticamente o `WebExBrowse` analítico abaixo.

## Execução no Protheus

```advpl
u_FWWebExExample_055()
```
