# Example 070 - Laboratorio de Mensagens, Feedback & Toasts Temporizados

Laboratorio interativo dedicado a demonstracao de todos os modos de feedback e notificacao do **FWWebEx** (`WebExFormView`, `WebExBrowse` e `window.FWWebEx.Toast`):

- **Toast Flutuante Temporizado (`SetToastOptions` / `FWWebEx.Toast`):** teste ao vivo das 7 posicoes (`top-center`, `top-right`, `top-left`, `bottom-center`, `bottom-right`, `bottom-left`, `center`), 4 severidades (`success`, `info`, `warning`, `danger`), duracao configuravel (`2s`, `5s`, `8s` ou `0` persistente) e pausa automatica no hover.
- **Comparativo de Modos (`SetFeedbackMode`):** alternancia imediata entre `HEADER + Toast`, `Somente Toast`, `Somente Slot Fixo`, `Alerta Modal (POPUP)` e `Silencioso (NONE)`.
- **Auditoria em Tempo Real:** cada disparo e registrado no `WebExBrowse` inferior com legenda semaforo, hora, posicao, duracao e modo utilizado.

## Como executar

```advpl
u_FWWebExExample_070()
```
