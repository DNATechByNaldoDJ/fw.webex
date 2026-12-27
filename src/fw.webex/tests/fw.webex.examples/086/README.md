# Example 086 — FWWebEx REST Gateway (Single-EntryPoint Playground)

Demonstração completa e interativa (`U_FWWebExExample_086`) do **FWWebEx REST Gateway (`NX-036`)**, consumindo o EntryPoint único (`POST /fwwebex/v1/rpc` e `GET /fwwebex/v1/health`) em modo duplo:

- **In-Process (`TWebChannel` -> `WebExCustomDispatcher` -> `WebExRestGatewayController():DispatchRaw()`):** executa diretamente dentro do SmartClient sem depender de servidor HTTP externo.
- **HTTP REST Real (`fetch`):** detecta automaticamente a URL base a partir do `appserver.ini` (`GetSrvIniName()` + `GetPvProfString("HTTPREST", ...)` / `[HTTPURI]`) e dispara chamadas reais com botão **Copiar cURL**.

## Cenários demonstrados

1. **`GET /fwwebex/v1/health`** — Healthcheck do Gateway com envelope JSON e headers de segurança (`Cache-Control: no-store`, `X-Content-Type-Options: nosniff`, `X-Request-Id`).
2. **`system.info`** — Metadados seguros do ambiente Protheus (sem credenciais ou caminhos sensíveis).
3. **`sm0.companies` e `sm0.branches`** — Empresas e filiais filtradas pelo tenant autorizado em `WebExRestPolicy`.
4. **`sx3.struct` e `sx3.fields`** — Dicionário SX3 com remoção automática de campos sensíveis bloqueados (`RA_SALARIO`, `A2_CGC`, `USR_PSW`).
5. **`alias.query` e `record.get`** — Consulta paginada com compilador AST de filtros estruturados (`BuildFilterSQL`) e leitura por `RecNo`.
6. **`rpc.call` (allowlist `WebExRestRegistry`)** — Invocação exclusiva de serviços registrados (`DEMO.ECHO`, `DEMO.SERVER_TIME`, `DEMO.SOMA`).
7. **Segurança ao vivo** — Rejeição de token na query string (`400 TOKEN_IN_QUERY_FORBIDDEN`), exigência de header `Authorization` (`401 AUTH_REQUIRED`) e bloqueio de RPC não registrado / identificador perigoso (`404` para `__EXECMACRO`).
8. **Auditoria em tempo real** — Assinatura de `WebExMessaging("WebExRestGateway")` exibida na aba **Auditoria** da interface.

## Como executar

- Pelo menu de exemplos (`U_FWWebExExample_000`): **FWWebEx -> Runtime -> u_FWWebExExample_086**.
- Diretamente: `U_FWWebExExample_086()`.
