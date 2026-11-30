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
---

<img width="1359" height="679" alt="image" src="https://github.com/user-attachments/assets/1d85de4d-df5f-4bbc-8f85-75fee0915367" />
<img width="1359" height="682" alt="image" src="https://github.com/user-attachments/assets/f2016f8e-939a-45be-a1e6-eaffe22315dd" />
<img width="1359" height="676" alt="image" src="https://github.com/user-attachments/assets/50ac153b-5961-40b4-b50b-421bb9314b1a" />
<img width="1359" height="677" alt="image" src="https://github.com/user-attachments/assets/8be2626d-d5ad-4b65-8f69-bcb40a5e7c7f" />
