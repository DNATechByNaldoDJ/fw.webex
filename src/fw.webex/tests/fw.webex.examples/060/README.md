# Exemplo 060 - WebExSignature (Assinatura Digital Offline em Canvas)

Demonstracao do componente **WebExSignature** (Fase 10) integrado ao `WebExBrowse`:

- Quadro `<canvas>` HTML5 100% offline com suporte a mouse, caneta e toque (`pointerdown`/`pointermove`/`pointerup`).
- Validacao automatica contra envio de assinatura em branco, botao **Limpar** e **Confirmar Assinatura**.
- Campo `WebExLabel` + input para identificacao do signatario e envio do PNG Base64 (`data:image/png;base64,...`) ao Protheus via `TWebChannel` (`FWWEBEX_SIGNATURE_SAVE`) com recarga automatica do `WebExBrowse` (`AddReloadTarget`).

---

<img width="1356" height="681" alt="image" src="https://github.com/user-attachments/assets/bc5d2dec-fed3-4697-93cf-658e8a882677" />
<img width="1359" height="681" alt="image" src="https://github.com/user-attachments/assets/4439eeeb-02d3-4d53-8ab4-41422b271dcd" />
<img width="1359" height="681" alt="image" src="https://github.com/user-attachments/assets/7b4d6199-ca31-4e55-ace0-bf8f37fce6bf" />
