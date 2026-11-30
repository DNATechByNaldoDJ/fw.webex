# Exemplo 062 — WebExRichEditor (Editor Rich Text Corporativo) + WebExBrowse

Demonstra o componente core **`WebExRichEditor`** (`src/fw.webex/core/component/fw.webex.richeditor.tlpp`) integrado ao `WebExBrowse` via `FWWebEx.TWebChannel`.

## Recursos Demonstrados
- Barra de formatação 100% offline (negrito, itálico, sublinhado, listas e limpeza de formato).
- Inserção rápida de variáveis dinâmicas (`{{pedido}}`, `{{fornecedor}}`, `{{valor}}`, `{{comprador}}`) e seletor de modelos prontos.
- Sanitização HTML automática antes do envio (`FWWEBEX_RICHEDITOR_ACTION`) e atualização imediata do histórico no `WebExBrowse`.

## Como Executar
- Menu centralizador: `u_FWWebExExample_000()` → `FWWebEx` → `TOTVSFeatures` → `Forms & Lookups` → `u_FWWebExExample_062`
- Chamada direta: `u_FWWebExExample_062()`
