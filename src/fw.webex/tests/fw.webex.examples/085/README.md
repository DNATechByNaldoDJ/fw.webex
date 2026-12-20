# Example 085 — WebExMessaging + WebExFileLogger

Demonstração completa e executável (`U_FWWebExExample_085`) dos padrões de comunicação desacoplada e observabilidade nativa do `FWWebEx`, operando **100% com variáveis `local`** (zero `private` / `public`).

## Cenários demonstrados

1. **Push (Pub/Sub + wildcard `*`)**: `Subscribe` específico (`PedidoService` / `APROVADO`) e assinatura wildcard (`*`).
2. **Pull com consumo único (`lConsume := .T.`)**: `ReceiveMessage` lê o envelope uma única vez e remove da caixa de entrada.
3. **Pilha de contexto reentrante**: `PushContext`, `PeekContext` e `PopContext` trocam contratos entre rotinas aninhadas na mesma thread sem poluir escopo `private`.
4. **Eventos de diagnóstico e erro**: `PublishWarn`, `PublishDiag` e `PublishError` (capturando `ErrorStack` e `WebExStackTools`) com leitura do buffer em memória (`GetSessionEvents`) e gravação lazy-flush de arquivo único em `\fwwebex\logs\example085_YYYYMMDD_HH-MM-SS_<tid>_<hash8>.log`.
5. **Fast-path O(1)**: após `UnsubscribeAll`, `SendMessage` retorna `0` imediatamente sem alocar JSON.

## Como executar

- Pelo menu de exemplos (`U_FWWebExExample_000`): **FWWebEx -> Runtime -> U_FWWebExExample_085**.
- Diretamente: `U_FWWebExExample_085()`.
