# Exemplo 061 — WebExCommandPalette (Paleta de Comandos `Ctrl+K`) + WebExBrowse

Demonstra o componente core **`WebExCommandPalette`** (`src/fw.webex/core/component/fw.webex.commandpalette.tlpp`) integrado ao `WebExBrowse` via `FWWebEx.TWebChannel`.

## Recursos Demonstrados
- Abertura rápida por atalho global **`Ctrl+K`** (ou clique no botão **Abrir Paleta**) e busca *fuzzy* instantânea inline.
- Navegação por teclado (`ArrowUp`, `ArrowDown`, `Enter`, `Escape`) e histórico de comandos recentes.
- Execução *server-side* via `FWWEBEX_CMDPALETTE_ACTION` com recarga automática do grid `WebExBrowse` (`AddReloadTarget`).

## Como Executar
- Menu centralizador: `u_FWWebExExample_000()` → `FWWebEx` → `TOTVSFeatures` → `Workflow & Tree` → `u_FWWebExExample_061`
- Chamada direta: `u_FWWebExExample_061()`
