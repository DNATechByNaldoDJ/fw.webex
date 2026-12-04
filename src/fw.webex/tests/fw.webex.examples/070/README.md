# Example 070 - Laboratorio de Mensagens, Feedback, Toasts & Mensageria

Laboratorio interativo dedicado a demonstracao de todos os modos de feedback, notificacao e mensageria do **FWWebEx** (`WebExFormView`, `WebExBrowse`, `window.FWWebEx.Toast` e `window.FWWebEx.MessageCenter`):

- **Toast Flutuante Temporizado (`SetToastOptions` / `FWWebEx.Toast`):** teste ao vivo das 7 posicoes (`top-center`, `top-right`, `top-left`, `bottom-center`, `bottom-right`, `bottom-left`, `center`), 4 severidades (`success`, `info`, `warning`, `danger`), duracao configuravel (`2s`, `5s`, `8s` ou `0` persistente) e pausa automatica no hover.
- **Comparativo de Modos (`SetFeedbackMode`):** alternancia imediata entre `HEADER + Toast`, `Somente Toast`, `Somente Slot Fixo`, `Alerta Modal (POPUP)` e `Silencioso (NONE)`.
- **Central de Mensageria (`FWWebEx.MessageCenter`):**
  - Botao **Simular Log ExecAuto** dispara uma mensagem com log completo no formato `GetAutoGRLog()` (`AJUDA:A410NATCLI` + cabecalho `SC5` + itens `SC6`), exibindo o botao **Ver detalhes** no alerta e alimentando o pill flutuante **Mensagens [N]**.
  - Botao **Abrir Mensageria** abre o drawer lateral com filtros por severidade, `<pre>` expansivel, **Copiar log** em 1 clique e o toggle opt-in **Alertas OS: ON / OFF** (Central de Acoes do Windows via `Notification API`).
  - Seletor **Alerta OS/Windows** permite testar tanto o modo padrao (`AUTO` — dispara apenas quando a janela esta em segundo plano) quanto `FORCE` (forca o envio imediato para testar na hora).
- **Auditoria em Tempo Real:** cada disparo e registrado no `WebExBrowse` inferior com legenda semaforo, hora, posicao, duracao e modo utilizado.

## Como executar

```advpl
u_FWWebExExample_070()
```

---

<img width="1358" height="676" alt="image" src="https://github.com/user-attachments/assets/ec2ef4ce-0206-4cd4-a634-5f24a3f16edb" />
<img width="1356" height="708" alt="image" src="https://github.com/user-attachments/assets/f740423b-06fc-46c4-853b-cd8aaf4290fe" />
<img width="1359" height="713" alt="image" src="https://github.com/user-attachments/assets/da247992-2342-4f11-84dc-89ef12716634" />
<img width="1350" height="716" alt="image" src="https://github.com/user-attachments/assets/ebf5b0f1-c0b9-42c3-810d-2eb98bb4918d" />
<img width="1355" height="713" alt="image" src="https://github.com/user-attachments/assets/f408c26f-f5e8-4d60-a7f3-919a408e5c0e" />
<img width="1359" height="712" alt="image" src="https://github.com/user-attachments/assets/5a2e8b74-3c55-445e-8b19-a8853d08457e" />
