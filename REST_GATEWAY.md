# REST_GATEWAY.md — Especificação do Single-EntryPoint REST Gateway (`NX-036`)

> **Status:** Planejado (prioridade **P0** — próximo ciclo imediato)
> **Inspiração legada:** `dna.tech.UserRestCrudTLPP` / `ExecIn` (`naldodj-tlpp`)
> **Objetivo:** Evoluir o modelo de **um único entrypoint REST** no Protheus/TL++ para um gateway **stateless, auditável, baseado em RBAC e livre de execução arbitrária de código (RCE)**.

## 1) Motivação e Problemas Eliminados do Legado

Comparado ao fluxo legado (`callProcRestCrudTLPP` / `JSONCoreFunction` / `ExecIn`), o `FWWebEx.WebExRestGateway` corrige cinco vulnerabilidades estruturais:

| Ponto no legado (`dna.tech`) | Risco | Solução no `FWWebEx.WebExRestGateway` |
| :--- | :--- | :--- |
| `Eval`, `__ExecMacro`, `CodeBlock` (`type: "B"`), expressões `type: "F"`, `MemoRead`, `Directory`, `adir`, `SuperGetMV` | **RCE** e vazamento de disco/parâmetros | Allowlist explícita (`WebExRestRegistry`); nenhum eval/macro/IO livre |
| Tokens (`Authorization`, `setAuthorization`, `X-DNATech-Auth-Token`) em query string | Vazamento em logs de proxy/HTTP/AppServer | Somente headers (`Authorization: Bearer` ou `X-FWWebEx-Token`); token na URL rejeitado (`400`) |
| `Filter` como string SQL livre | **SQL Injection** | AST estruturada (`field`, `op`, `value`) com validação SX3 + bind/escape |
| Instância estática global mutável (`static __oUserRestCrudTLPP`) | Contaminação de resposta/parâmetros sob concorrência | Contexto 100% local e stateless por requisição |
| `cEmp` / `cFil` aceitos direto do body sem checagem | Acesso cruzado entre empresas/filiais | Validação obrigatória de tenant contra política `WebExPermissions` |

## 2) Endpoints

- **`POST /rest/fwwebex/v1/rpc`** — Entrypoint único para todas as operações autorizadas.
- **`GET /rest/fwwebex/v1/health`** — Healthcheck leve (opcional, sem exposição de dados sensíveis).

## 3) Arquitetura MVC (`src/fw.webex/mvc/restgateway/`)

Seguindo o padrão estabelecido no `NX-007` (`mvc/<modulo>/{model,view,controller}/`), o Gateway adota a definição clássica de **View** como camada de **representação/projeção** do estado do Model (não restrita a HTML/GUI):

- **`model/` (`WebExRestGatewayModel`, `WebExRestPolicy`, `WebExRestRegistry`):**
  - 100% independente de formato de saída e reutilizável fora do REST (TestSuite CLI, `TWebChannel`, `Job`).
  - `WebExRestPolicy`: integração direta com `FWWebEx.WebExPermissions` (`Can`, `IsResourceAllowed`, wildcards por tabela/campo/action, presets `READONLY`/`ANALYST`/`OPERATOR`/`DBA` e checagem de tenant `cEmp`/`cFil`).
  - `WebExRestRegistry`: catálogo/allowlist explícito de `actions` e serviços `rpc.call` permitidos (com cache de `FindClass`/`FindFunction` via `WebExHelper`).
  - Execução dos handlers com AST de filtro estruturado, limites de paginação e contexto local sem `static` mutável.
- **`controller/` (`WebExRestGatewayController` / endpoint TL++):**
  - Camada fina com `@Post("/fwwebex/v1/rpc")` e `@Get("/fwwebex/v1/health")` (`tlpp-rest.th`).
  - Parsing seguro, rejeição de token em query string (`400`), limite de payload, invocação do Model, seleção da View (*content negotiation*) e definição do HTTP status semântico.
- **`view/` (múltiplas representações sobre o mesmo Model):**
  - `WebExRestJsonView` (**Fase 1**): projeta o resultado no envelope JSON padronizado (`ok`, `requestId`, `durationMs`, `status`, `data`, `error`, `meta`). Zero HTML/GUI no hot-path REST.
  - `WebExRestCsvView` / `WebExRestXmlView` (*sob demanda*): projeções alternativas de dados via header `Accept` ou parâmetro `format`, sem alterar o Model.
  - `WebExRestConsoleView` (**Fase 2**): View HTML interativa (Playground / Console administrativo no Protheus, estilo `WebExDBStudio` / `WebExAccessAdmin`) para listar `actions`, disparar requests via Model e inspecionar auditoria (`requestId`, `durationMs`, usuário, status e erro).
- **Observabilidade:** `WebExFileLogger` + `WebExMessaging` com ownership por profundidade (`nLogSessionDepth` + `EndSessionTo`) e correlação por `requestId`.
- **Resiliência:** rate limiting e idempotência opcional via `WebExMutex` / `WebExCache`.

## 4) Contrato de Requisição e Resposta

### Requisição (`POST /rest/fwwebex/v1/rpc`)

```json
{
  "version": "1.0",
  "requestId": "req-9f2a1c",
  "tenant": { "emp": "99", "fil": "01" },
  "action": "alias.query",
  "params": {
    "alias": "SRA",
    "fields": ["RA_FILIAL", "RA_MAT", "RA_NOME", "RA_SALARIO"],
    "filter": [
      { "field": "RA_SEXO", "op": "eq", "value": "M" }
    ],
    "page": 1,
    "pageSize": 20,
    "orderBy": ["RA_FILIAL", "RA_MAT"]
  }
}
```

### Resposta (Envelope Único)

```json
{
  "ok": true,
  "requestId": "req-9f2a1c",
  "durationMs": 42,
  "status": 200,
  "data": { "items": [], "page": 1, "pageSize": 20, "hasNext": false },
  "error": null,
  "meta": { "version": "1.0", "action": "alias.query" }
}
```

Códigos HTTP semânticos: `200`, `400`, `401`, `403`, `404`, `422`, `429`, `500`.

## 5) Actions Iniciais (Fase 1 — MVP Seguro)

- `system.info` — Metadados seguros do serviço (sem credenciais ou caminhos sensíveis).
- `sm0.companies` / `sm0.branches` — Listagem de empresas e filiais permitidas ao usuário.
- `sx3.struct` / `sx3.fields` — Estrutura e dicionário de campos de um alias autorizado.
- `alias.query` — Consulta paginada com AST de filtro, `fields` allowlisted e teto de `pageSize`.
- `record.get` — Leitura de registro por chave/RecNo com filtragem de campos.
- `rpc.call` — Execução de rotina/método **estritamente registrado** no `WebExRestRegistry`.

## 6) Compatibilidade Legada (Opcional — Fase 2)

Adaptador desligado por padrão (`lLegacyCompat := .F.`) para traduzir gradualmente chamadas legadas (`codAliasPost`, `codModelPost`, `aUtils():RegToJSON`) para as `actions` seguras acima, **mantendo bloqueio total** a `Eval`, `CodeBlock`, `type: "F"`, `MemoRead`, `Directory` e `adir`.

## 7) Fases de Entrega

1. **Fase 1 (MVP Seguro — MVC com `JsonView`):** `src/fw.webex/mvc/restgateway/{model,view,controller}/` (`WebExRestGatewayModel`, `WebExRestPolicy`, `WebExRestRegistry`, `WebExRestJsonView`, `WebExRestGatewayController`), handlers iniciais, TestSuite CLI + testes Node.js e Collection Postman v2.1 sem tokens chumbados.
2. **Fase 2 (Hardening, Content Negotiation & `ConsoleView`):** `WebExRestConsoleView` (Playground/Console HTML administrativo), Views opcionais de dados (`WebExRestCsvView`/`WebExRestXmlView`), adaptador legado opcional (`lLegacyCompat := .F.`), HMAC/nonce anti-replay, rate limit por token/IP, OpenAPI 3.0 gerado pelo catálogo e painel de auditoria integrado ao `WebExAccessAdmin`.

## 8) Critérios de Aceite

- Zero `static` mutável compartilhado entre requisições.
- Zero aceitação de token via query string (`400`).
- Zero execução de `Eval`/`__ExecMacro`/`CodeBlock`/`MemoRead`/IO livre.
- Validação de tenant (`cEmp`/`cFil`), RBAC (`WebExPermissions`) e filtros estruturados.
- Fontes TL++ em 100% ASCII 7-bit, `<= 4096 bytes/linha` e cobertura na suíte Node.js + Protheus CLI.
