# Exemplo 060 - WebExSignature (Assinatura Digital Offline em Canvas)

Demonstracao do componente **WebExSignature** (Fase 10) integrado ao `WebExBrowse`:

- Quadro `<canvas>` HTML5 100% offline com suporte a mouse, caneta e toque (`pointerdown`/`pointermove`/`pointerup`).
- Validacao automatica contra envio de assinatura em branco, botao **Limpar** e **Confirmar Assinatura**.
- Campo `WebExLabel` + input para identificacao do signatario e envio do PNG Base64 (`data:image/png;base64,...`) ao Protheus via `TWebChannel` (`FWWEBEX_SIGNATURE_SAVE`) com recarga automatica do `WebExBrowse` (`AddReloadTarget`).
