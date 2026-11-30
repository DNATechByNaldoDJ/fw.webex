# Exemplo 063 — WebExNotificationCenter (Central de Notificações & Toasts) + WebExBrowse

Demonstra o componente core **`WebExNotificationCenter`** (`src/fw.webex/core/component/fw.webex.notifications.tlpp`) integrado ao `WebExBrowse` via `FWWebEx.TWebChannel`.

## Recursos Demonstrados
- Badge dinâmico de notificações não lidas e filtro instantâneo por severidade (`INFO`, `SUCCESS`, `WARN`, `ERROR`).
- Leitura individual (`MARK_READ`), em lote (`MARK_ALL_READ`), disparo de toasts em tempo real e sincronização (`SYNC`) via `FWWEBEX_NOTIFY_ACTION`.
- Auditoria em tempo real no `WebExBrowse` via `AddReloadTarget`.

## Como Executar
- Menu centralizador: `u_FWWebExExample_000()` → `FWWebEx` → `TOTVSFeatures` → `Workflow & Tree` → `u_FWWebExExample_063`
- Chamada direta: `u_FWWebExExample_063()`
