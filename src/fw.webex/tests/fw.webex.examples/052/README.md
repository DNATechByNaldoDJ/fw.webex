# Exemplo 052 — `WebExTimeline` (`Linha do Tempo` | `Árvore + Dados` em Abas)

Demonstração do componente **`WebExTimeline`** (`src/fw.webex/core/component/fw.webex.timeline.tlpp`) organizado em duas abas via **`WebExTabs`**:

1. **Linha do Tempo (`WebExTimeline`)**: fluxo cronológico com `SetMaxHeight("440px")`, filtros por texto/status e clique sincronizado via `TWebChannel`.
2. **Árvore + Dados (`WebExTree` + `WebExBrowse` lado a lado)**: árvore hierárquica à esquerda com legendas Protheus (`BR_BRANCO`, `BR_AZUL`, `BR_VERDE`, `BR_AMARELO`, `BR_VERMELHO`) que filtra e recarrega automaticamente o `WebExBrowse` à direita ao clicar em qualquer grupo ou evento.

## Execução no Protheus

```advpl
u_FWWebExExample_052()
```
