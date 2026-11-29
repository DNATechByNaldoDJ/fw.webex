# Exemplo 046 — WebExWizard (Assistente em 4 Etapas com Validação e Grid) (Fase 5)

Demonstra o componente reutilizável `WebExWizard` (`src/fw.webex/core/component/fw.webex.wizard.tlpp`), equivalente web ao `APWizard`/`FWStepWiz`, aplicado a um fluxo de Faturamento em Lote em 4 etapas.

## Recursos demonstrados

* Barra de progresso em pills clicáveis/indicadoras de etapa (`1..4`) com alternância automática dos botões **Voltar**, **Avançar** e **Finalizar**.
* Validação *server-side* de transição entre etapas (`SetOnStep`) via `FWWEBEX_WIZARD_STEP` no `TWebChannel`.
* Etapa com `WebExBrowse` embutido para revisão dos pedidos elegíveis antes da confirmação final.
* Conclusão assíncrona (`SetOnFinish`) com resumo de processamento e feedback contextual.

## Execução no Protheus

Compile `src/fw.webex/core/component/`, `src/fw.webex/contrib/fw.webex.totvs.features/` e `src/fw.webex/tests/fw.webex.examples/046/` e execute:

```advpl
u_FWWebExExample_046()
```

Código-fonte: [`fw.webex.example.046.tlpp`](./fw.webex.example.046.tlpp)
