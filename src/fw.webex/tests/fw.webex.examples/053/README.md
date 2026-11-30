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

---

<img width="1359" height="684" alt="image" src="https://github.com/user-attachments/assets/1afc0dbd-2c5b-4001-a86c-3a195eb2c4a8" />
<img width="1359" height="680" alt="image" src="https://github.com/user-attachments/assets/eb2e587d-b7be-482e-8f44-2b0d5c4c00a5" />
<img width="1359" height="680" alt="image" src="https://github.com/user-attachments/assets/d288cb12-414f-4d51-9873-0a47d2dbcb5d" />
<img width="1359" height="675" alt="image" src="https://github.com/user-attachments/assets/06be4b8b-b1ba-44a7-9fb4-b1e21a31d701" />
<img width="1353" height="678" alt="image" src="https://github.com/user-attachments/assets/861ca89f-cf81-4b2c-9e3c-f6faa5b3f128" />
