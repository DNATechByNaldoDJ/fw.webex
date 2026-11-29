# Exemplo 053 — `WebExUpload` (Dropzone Chunked Base64 via `TWebChannel`)

Demonstração do componente **`WebExUpload`** (`src/fw.webex/core/component/fw.webex.upload.tlpp`) integrado ao **`WebExBrowse`** para recebimento de arquivos diretamente no AppServer Protheus sem depender de servidor REST.

## Recursos Demonstrados

- **Dropzone 100% offline** com Drag & Drop HTML5, seleção múltipla e adaptação aos temas `Dark`, `Light` e `SUNSET`.
- **Validação client-side** de extensões (`SetAccept(".xml,.pdf,.csv,.txt")`), tamanho máximo (`SetMaxFileSizeMB`) e quantidade de arquivos (`SetMaxFiles`).
- **Envio em chunks Base64 via `FWWebEx.TWebChannel`** (`FWWEBEX_UPLOAD_CHUNK` / `FWWEBEX_UPLOAD_CHUNK_RESULT`) com barra de progresso em tempo real.
- **Montagem automática no servidor (`SetOnComplete`)** entregando o conteúdo Base64 completo ao callback TL++ e recarregando o `WebExBrowse` via `AddReloadTarget("brw_053_files")`.

## Execução no Protheus

```advpl
u_FWWebExExample_053()
```
