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

---

<img width="1359" height="677" alt="image" src="https://github.com/user-attachments/assets/82b832e6-a816-4c67-acef-d369282d5be2" />
<img width="1358" height="681" alt="image" src="https://github.com/user-attachments/assets/12c2f4e5-11ab-4c65-b0ec-57f5b927452c" />
<img width="1359" height="681" alt="image" src="https://github.com/user-attachments/assets/d9244024-0a27-4f1f-a530-90e684371db5" />
<img width="1359" height="678" alt="image" src="https://github.com/user-attachments/assets/b8f6c28b-994d-428e-aaf5-15a028dcc36b" />
<img width="1359" height="673" alt="image" src="https://github.com/user-attachments/assets/64560e27-0bb1-4097-b37e-e1ab8e9b9934" />
<img width="1359" height="679" alt="image" src="https://github.com/user-attachments/assets/159afaaf-7bf1-4ae0-818f-8384d5e78c3a" />
