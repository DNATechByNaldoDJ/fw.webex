# Exemplo 052 — `WebExTimeline` (`Linha do Tempo` | `Árvore + Dados` em Abas)

Demonstração do componente **`WebExTimeline`** (`src/fw.webex/core/component/fw.webex.timeline.tlpp`) organizado em duas abas via **`WebExTabs`**:

1. **Linha do Tempo (`WebExTimeline`)**: fluxo cronológico com `SetMaxHeight("440px")`, filtros por texto/status e clique sincronizado via `TWebChannel`.
2. **Árvore + Dados (`WebExTree` + `WebExBrowse` lado a lado)**: árvore hierárquica à esquerda com legendas Protheus (`BR_BRANCO`, `BR_AZUL`, `BR_VERDE`, `BR_AMARELO`, `BR_VERMELHO`) que filtra e recarrega automaticamente o `WebExBrowse` à direita ao clicar em qualquer grupo ou evento.

## Execução no Protheus

```advpl
u_FWWebExExample_052()
```

---

<img width="1356" height="676" alt="image" src="https://github.com/user-attachments/assets/98667dbf-0f60-4e5d-9fef-8af9272f3ffb" />
<img width="1357" height="664" alt="image" src="https://github.com/user-attachments/assets/40c70ca2-927e-4548-ab4c-ab77ca0157f0" />
<img width="1359" height="677" alt="image" src="https://github.com/user-attachments/assets/7ffd6e45-80ce-432e-b2f2-6419f0057597" />
<img width="1359" height="675" alt="image" src="https://github.com/user-attachments/assets/329a3e2b-6e35-46ad-b1e2-fb8bf4620166" />
