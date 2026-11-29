# Exemplo 051 — WebExParamBox (`ParamBox` / `Pergunte` `SX1` Web) + `WebExBrowse` (Fase 7)

Demonstra o componente reutilizável `WebExParamBox` (`src/fw.webex/core/component/fw.webex.parambox.tlpp`), equivalente web ao `ParamBox` / `Pergunte` (`SX1`) do Protheus, filtrando e ordenando uma carteira de Títulos a Receber (`SE1`) em um `WebExBrowse`.

## Recursos demonstrados

* Tipos de parâmetro nativos: **Faixa De/Até** (`AddRange`) com consulta F3 (`WebExLookup` `SA1`), **Combo** (`AddCombo`), **Número** (`AddNumber`), **Radio** (`AddRadio`) e **CheckBox** (`AddCheck`).
* Suporte aos modos `INLINE` (painel fixo no topo da consulta) e `MODAL` (com botão gatilho e atalho de teclado **F12**).
* Callback *server-side* `SetOnConfirm` e `SetOnReset` via `FWWebEx.TWebChannel`, atualizando o `WebExBrowse` automaticamente por `AddReloadTarget`.
* Feedback contextual com contagem de títulos e somatório financeiro em tempo real.

## Exemplo de uso (TL++)

```tlpp
oParamBox := WebExParamBox():New("Parametros da Consulta (SE1)", "INLINE")
oParamBox:AddRange("CLIENTE", "Cliente (De / Ate)", "", "", "C", "SA1", 6)
oParamBox:AddCombo("STATUS", "Status", {"TODOS=Todos", "ABERTO=Em Aberto", "VENCIDO=Vencido"}, "TODOS", 3)
oParamBox:AddCheck("SOMENTE_VENC", "Apenas vencidos", .F., 3)
oParamBox:AddReloadTarget(oBrowse:GetFixedID())
oParamBox:SetOnConfirm({|jParams| FiltrarTitulos(jParams) })
```

## Execução no Protheus

Compile `src/fw.webex/core/component/`, `src/fw.webex/contrib/fw.webex.totvs.features/` e `src/fw.webex/tests/fw.webex.examples/051/` e execute:

```advpl
u_FWWebExExample_051()
```

Código-fonte: [`fw.webex.example.051.tlpp`](./fw.webex.example.051.tlpp)
