# Example 065 - Persistencia Nativa MVC (WebExMVCAdapter + WebExFormView)

Demonstra o fluxo completo de persistencia MVC no **FWWebEx** usando `WebExMVCAdapter`, `WebExFormView`, `WebExModal` e `WebExBrowse`:

- **Adaptador `WebExMVCAdapter`** (`src/fw.webex/contrib/fw.webex.totvs.features/fw.webex.totvs.feature.mvc.adapter.tlpp`): encapsula `FWLoadModel()`, `SetOperation()`, `Activate()`, `SyncFromModel()`, `SyncGridFromModel()`, `SyncGridToModel()`, `CommitFromForm()` (`VldData()`/`CommitData()`) e `ExtractError()` (`GetErrorMessage()`).
- **Destaque automatico de campo invalido (`errorField`)**: quando uma regra de negocio do `MPFormModel` (ou validacao de commit) falha, o servidor retorna `errorField` + `message` via `TWebChannel`, e o `WebExFormView` aplica `is-invalid` e foca diretamente o campo com erro.
- **CRUD integrado via `WebExBrowse`**: inclusao, alteracao em `WebExModal`, exclusao e recarga automatica do grid via `reloadTargets`.

## Como executar

Compile `src/fw.webex/core/`, `src/fw.webex/contrib/fw.webex.totvs.features/` e `src/fw.webex/tests/fw.webex.examples/065/` e execute:

```advpl
u_FWWebExExample_065()
```
