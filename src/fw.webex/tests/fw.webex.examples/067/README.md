# Example 067 - MVC Padrao Protheus (Browse Principal + Modal Transacional Master/Details)

Demonstra o fluxo classico de tela MVC no TOTVS Protheus (`FWExecView` sobre `FWMBrowse`), mantendo a tela principal limpa e intuitiva para o usuario final:

- **Tela Principal**: somente um `WebExFormBrowse` de **Clientes (`SA1`)** com Pesquisa (`AddSeekOrder`), Filtros (`AddFilter`), Legenda e menu `Acoes` fixo a direita.
- **Modal Transacional (`WebExModal` arrastavel e expansivel)**: ao acessar `Incluir`, `Alterar` ou `Visualizar`, exibe o `WebExFormView` do Cliente (`SA1`) com os grids embutidos de **Pedidos (`SC5`)** e **Itens do Pedido (`SC6`)** em buffer de edicao.
- **Gravacao Atomica**: todas as alteracoes de Master + Detail 1 + Detail 2 sao gravadas de uma unica vez ao clicar em **Confirmar** (ou totalmente descartadas ao clicar em **Cancelar**).

## Como executar

Compile `src/fw.webex/core/`, `src/fw.webex/contrib/fw.webex.totvs.features/` e `src/fw.webex/tests/fw.webex.examples/067/` e execute:

```advpl
u_FWWebExExample_067()
```

## Sobre o Buffer Transacional neste Exemplo

Para rodar de forma 100% autocontida (sem depender de tabelas fisicas `SA1`/`SC5`/`SC6` nem de um `ModelDef` compilado no RPO), este exemplo simula o buffer transacional em memoria nos arrays `jState["draftPedidos"]` e `jState["draftItens"]`:

- Ao abrir **Incluir** ou **Alterar**, o exemplo clona os registros relacionados para os arrays de rascunho.
- Ao clicar em **Confirmar**, `On067CommitAll()` persiste Master + Details atomicamente nos arrays principais.
- Ao clicar em **Cancelar**, `On067CancelDraft()` descarta os arrays de rascunho preservando a base original.

> **Uso com `MPFormModel` real como buffer:** em producao (e no **[Exemplo 069 — Pedidos de Venda MATA410](../069/README.md)**), o proprio objeto `oModel` (`MPFormModel`) atua diretamente como buffer transacional via `WebExMVCAdapter` (`ActivateModel`, `GetModel("SC6DETAIL")`, `VldData`, `CommitData` e `DeActivate`).

---

<img width="1357" height="722" alt="image" src="https://github.com/user-attachments/assets/66f83014-cf73-4136-9e97-fc44fb0dc0e4" />
<img width="1359" height="718" alt="image" src="https://github.com/user-attachments/assets/f2c0e0bf-26a8-4a59-ad3b-3d196324bc9e" />
<img width="1359" height="716" alt="image" src="https://github.com/user-attachments/assets/e380a474-5cad-4001-a4f7-2590bb7e4a4e" />
<img width="1359" height="716" alt="image" src="https://github.com/user-attachments/assets/d58d2ac3-255e-4a9d-b273-8a380bcb093d" />
