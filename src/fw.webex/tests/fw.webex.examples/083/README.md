# Exemplo 083 — `WebExCustomDispatcher` (Rotas Customizadas JS ↔ TL++)

Recriação do **Exemplo 033** utilizando **`FWWebEx.WebExCustomDispatcher`** integrado ao **`FWWebEx.WebExBrowseDispatcher`**, permitindo registrar rotas customizadas no canal `TWebChannel` sem precisar escrever manualmente um `bJSToAdvPL` com `do case` gigante.

---

## Por que usar o `WebExCustomDispatcher`?

No fluxo padrão do `totvs.features`, o `WebExBrowseDispatcher():BindChannel(oTWebChannel)` assume o `oTWebChannel:bJSToAdvPL` e roteia automaticamente todos os eventos nativos (`FWWEBEX_BROWSE_*`, `FWWEBEX_FORMVIEW_*`, `FWWEBEX_DBSTUDIO_*`, etc.).

Quando uma página ou componente precisa de **eventos próprios** (por exemplo `CUSTOM_083_PING` ou `MINHA_ROTINA_CALCULAR`):
- Sem `WebExCustomDispatcher`, você teria que interceptar ou sobrescrever `oTWebChannel:bJSToAdvPL` manualmente.
- Com `WebExCustomDispatcher`, qualquer evento não nativo cai no `otherwise` do `WebExBrowseDispatcher:Callback(...)` e é entregue automaticamente ao `WebExCustomDispatcher():Dispatch(...)`, mantendo **100% de compatibilidade** com todos os componentes `totvs.features` na mesma tela.

### Fluxo de Roteamento

```text
[JavaScript]
   FWWebEx.TWebChannel.send("CUSTOM_083_PING", JSON.stringify({ id: "req_1", targetId: "EX083", message: "Oi" }))
        │
        ▼
[AdvPL / TL++] WebExBrowseDispatcher():Callback(oTWebChannel, cCodeType, cCodeContent)
        ├─ Evento nativo (FWWEBEX_*) ──► Handler nativo do componente
        └─ Evento customizado (otherwise)
                │
                ▼
           WebExCustomDispatcher():Dispatch(...)
                ├─ 1. Busca rota específica:  EVENTO@TARGETID  (ex: CUSTOM_083_PING@EX083)
                ├─ 2. Busca rota global:      EVENTO           (ex: CUSTOM_083_PING)
                └─ 3. Executa fallback:       __bCustomFallback (se configurado)
                │
                ▼
           oTWebChannel:AdvPLToJS(cReplyEvent, jResponse:ToJSON())
                │  (padrão de cReplyEvent: "<EVENTO>_RESULT", preservando id, browseId e targetId)
                ▼
[JavaScript]
   FWWebEx.TWebChannel.onAdvplToJs((ev, rawJson) => { ... })
```

---

## API do `WebExCustomDispatcher`

| Método | Assinatura | Descrição |
| :--- | :--- | :--- |
| `RegisterRoute` | `(cEvent, xHandler, cReplyEvent, cTargetId) -> logical` | Registra uma rota customizada. `xHandler` aceita `block`, `character` (nome de função) ou `object`. `cReplyEvent` padrão é `cEvent + "_RESULT"`. |
| `UnregisterRoute` | `(cEvent, cTargetId) -> logical` | Remove uma rota registrada (global ou vinculada a `cTargetId`). |
| `HasRoute` | `(cEvent, cTargetId) -> logical` | Verifica se existe rota para `cEvent` (ou `cEvent@cTargetId`). |
| `ListRoutes` | `() -> array` | Lista todas as chaves de rotas ativas. |
| `Clear` | `() -> logical` | Remove todas as rotas e o fallback handler. |
| `SetFallbackHandler` | `(bFallback) -> logical` | Define um codeblock global para eventos não encontrados em nenhuma rota. |

> Atalhos equivalentes também estão disponíveis diretamente no `WebExBrowseDispatcher`:
> `RegisterCustomRoute(...)`, `UnregisterCustomRoute(...)` e `SetCustomFallback(...)`.

---

## Exemplos Práticos em TL++

### 1. Rota com Codeblock (usado no Exemplo 083)

```tlpp
oTWebChannel := WebApp():GetTWebChannel(.T.)

// Rota simples: o retorno JSON (ou lógico) é enviado em CUSTOM_083_PING_RESULT
WebExCustomDispatcher():RegisterRoute("CUSTOM_083_PING", {|jReq, oTarget, oChan, cEvt| Ex083HandlePing(jReq) })

bPrevious := WebExBrowseDispatcher():BindChannel(oTWebChannel)
FWExampleTools():HtmlFileShow(cHTML, cProcName, cHTMLFile, oTWebChannel, oTWebChannel:bJSToAdvPL)
oTWebChannel:bJSToAdvPL := bPrevious

// Sempre limpe as rotas ao encerrar a tela/rotina
WebExCustomDispatcher():UnregisterRoute("CUSTOM_083_PING")
```

### 2. Rota usando Nome de Função (`character`)

Ideal quando o handler está em uma `User Function` ou função pública separada:

```tlpp
// A função receberá (jReq, oTarget, oChan, cEvt) e deve retornar um JSONObject (ou valor lógico/escalar)
WebExCustomDispatcher():RegisterRoute("CUSTOM_BUSCAR_SALDO", "U_MeuHandlerSaldo", "CUSTOM_BUSCAR_SALDO_OK")

User Function MeuHandlerSaldo(jReq as json, oTarget as object, oChan as object, cEvt as character) as json
    local jRes := JSONObject():New() as json
    jRes["ok"]      := .T.
    jRes["produto"] := jReq["codigo"]
    jRes["saldo"]   := 42
return(jRes)
```

### 3. Rota usando Objeto (`object`)

Se você já encapsula sua regra em uma classe de serviço/controller, basta implementar `HandleCustomRequest(jReq, cEvent, oTarget)` (ou `HandleRequest(jReq)`):

```tlpp
oMeuController := MeuPainelController():New()
WebExCustomDispatcher():RegisterRoute("PAINEL_ATUALIZAR", oMeuController)
```

### 4. Rota com Escopo por `targetId` (múltiplas instâncias na mesma página)

Quando duas áreas/componentes na mesma página disparam o mesmo evento, informe `cTargetId` no registro (4º parâmetro) e envie `targetId` (ou `browseId`) no JSON do JS:

```tlpp
WebExCustomDispatcher():RegisterRoute("CUSTOM_CALC", {|jReq| CalcAba1(jReq) }, "", "ABA_FINANCEIRO")
WebExCustomDispatcher():RegisterRoute("CUSTOM_CALC", {|jReq| CalcAba2(jReq) }, "", "ABA_FISCAL")
```

A resolução prioriza `EVENTO@TARGETID` e só recorre à rota global `EVENTO` se não houver rota específica para o `targetId`.

### 5. Fallback Global para Eventos Não Mapeados

```tlpp
WebExCustomDispatcher():SetFallbackHandler({|cEvt, jReq, oTarget, oChan| ;
    ConOut("Evento customizado sem rota fixa: " + cEvt), ;
    JSONObject():FromJSON('{"ok":false,"error":"Rota nao tratada: ' + cEvt + '"}') ;
})
```

---

## Exemplo do Lado JavaScript

No navegador, envie via `FWWebEx.TWebChannel.send` e aguarde `<EVENTO>_RESULT` filtrando pelo `id` da requisição para evitar colisões em chamadas concorrentes:

```javascript
function sendCustomRoute(eventName, payload) {
    return new Promise(function (resolve) {
        const reqId = 'req_' + Date.now() + '_' + Math.floor(Math.random() * 10000);
        const replyEvent = eventName + '_RESULT';
        const off = FWWebEx.TWebChannel.onAdvplToJs(function (ev, rawJson) {
            if (ev !== replyEvent) return;
            try {
                const data = typeof rawJson === 'string' ? JSON.parse(rawJson) : rawJson;
                if (data && data.id === reqId) {
                    if (typeof off === 'function') off();
                    resolve(data);
                }
            } catch (_e) {}
        });
        const body = Object.assign({ id: reqId, targetId: 'EX083' }, payload || {});
        FWWebEx.TWebChannel.send(eventName, JSON.stringify(body));
    });
}

// Uso:
const resp = await sendCustomRoute('CUSTOM_083_PING', { message: 'Ola WebExCustomDispatcher!' });
console.log(resp.echo, resp.serverDate, resp.serverTime, resp.empFil);
```

---

## O que o Exemplo 083 executa na prática

1. Gera um arquivo SVG temporário (`fwwebex-example-083-probe.svg`) e publica via `CpyF2Web`.
2. No carregamento da página (`DOMContentLoaded`), testa o `fetch` do SVG pelas três variações de URL (`raw`, `document.baseURI`, relativo `./`).
3. Envia o relatório dos testes automaticamente para o Protheus pela rota **`CUSTOM_083_PROBE_REPORT`** e exibe o resumo retornado pelo TL++.
4. Disponibiliza o botão **Testar Rota CUSTOM_083_PING**, que dispara **`CUSTOM_083_PING`** e exibe data, hora e empresa/filial retornadas pelo servidor.

## Execução

Chame `U_FWWebExExample_083()` no SmartClient/WebApp ou selecione **Example 083** no catálogo (`U_FWWebExExample_000()`).

---

<img width="1359" height="754" alt="image" src="https://github.com/user-attachments/assets/3829fc08-418a-4c3d-be0d-6abfe2c55a8a" />
<img width="1359" height="763" alt="image" src="https://github.com/user-attachments/assets/228538a6-a895-46df-9e69-5a5dfc96e87b" />
