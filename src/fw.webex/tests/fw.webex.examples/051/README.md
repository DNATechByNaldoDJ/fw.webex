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

--- 

<img width="1355" height="673" alt="image" src="https://github.com/user-attachments/assets/516b6d11-ddc0-49f1-aa71-bca9f76f689a" />
<img width="1355" height="672" alt="image" src="https://github.com/user-attachments/assets/549acb74-56f6-4bd1-8d21-7c1fe7a23ff3" />
<img width="1359" height="679" alt="image" src="https://github.com/user-attachments/assets/febfd492-5289-4f6a-8d66-611c1f37d394" />
<img width="1359" height="677" alt="image" src="https://github.com/user-attachments/assets/141763a9-b4d9-4bd1-a9a0-a2f5479b2cf4" />
<img width="1356" height="682" alt="image" src="https://github.com/user-attachments/assets/dda121b9-4905-470f-a55e-9ba39dfeaff5" />
