# Example 069 — Pedidos de Venda (MATA410) com Buffer Transacional Real no `MPFormModel`

Evolução do [Exemplo 067](../067/README.md) modelada sobre as telas de **Pedidos de Venda (`MATA410`)** do TOTVS Protheus, onde o **próprio objeto `MPFormModel` (`EX069PV`)** atua diretamente como buffer transacional em memória via `WebExMVCAdapter`.

## O que este exemplo demonstra

- **Browse Principal (`WebExFormBrowse`):** listagem de Pedidos de Venda (`SC5`) com legendas de status (`Aberto` / `Liberado` / `Faturado`), pesquisa por ordem e filtros rápidos.
- **Buffer Real no `MPFormModel`:**
  - `SC5MASTER` (`FWFormFieldsModel`) + `SC6DETAIL` (`FWFormGridModel`) com `SetRelation()` e `bLoad` em memória (seguro para testes sem tocar nas tabelas físicas `SC5`/`SC6`).
  - Todas as edições de itens (`+ Novo Item`, `+1 Qtd`, `Desc. 5%`, `Excluir`) operam diretamente sobre `oModel:GetModel("SC6DETAIL")` (`AddLine`, `SetValue`, `DeleteLine`).
  - Ao clicar em **Confirmar**, `WebExMVCAdapter:CommitFromForm()` executa `oModel:VldData()` (com destaque automático de `errorField` via `SetErrorMessage`) e `oModel:CommitData()` gravando cabeçalho + itens atomicamente.
  - Ao clicar em **Cancelar**, `oAdapter:DeActivate()` descarta todo o buffer do `MPFormModel`.
- **Consultas Padrão F3 (`WebExLookup`):** lookup de Cliente (`SA1_069`) com preenchimento automático de Loja, Cliente/Loja de Entrega e Tipo de Cliente, e lookup de Condição de Pagamento (`SE4_069`).
- **Outras Ações (`Simulação / Totais`):** calcula e exibe Total Bruto, Desc./Acrés. e Total Líquido diretamente a partir das linhas ativas no `MPFormModel`.

## Como executar

```advpl
u_FWWebExExample_069()
```

--- 

<img width="1359" height="714" alt="image" src="https://github.com/user-attachments/assets/f29a6c54-b867-4dfd-95a3-2b524ac1357b" />
<img width="1355" height="713" alt="image" src="https://github.com/user-attachments/assets/aaa5de23-8475-4f29-affb-8fc9adc82493" />
<img width="1359" height="713" alt="image" src="https://github.com/user-attachments/assets/2e3d3c54-f833-41c1-ac76-69aa715b8dc5" />
<img width="1358" height="714" alt="image" src="https://github.com/user-attachments/assets/43d6e860-e74d-450f-b0f8-2a9996c3d6b3" />
<img width="1359" height="715" alt="image" src="https://github.com/user-attachments/assets/5c0ac292-c1e9-4f6e-bb06-74d73869f53a" />
<img width="1353" height="713" alt="image" src="https://github.com/user-attachments/assets/a2e5274e-21c0-4b75-8160-9dbff6b907c8" />
<img width="1359" height="715" alt="image" src="https://github.com/user-attachments/assets/35998602-735f-4c06-b9cd-6a18bcd41f21" />
<img width="1359" height="716" alt="image" src="https://github.com/user-attachments/assets/88fe04a9-9017-45ef-9956-2bce6f87a568" />
<img width="1359" height="716" alt="image" src="https://github.com/user-attachments/assets/7afd3793-ad8e-4993-ac49-0a410f0dfe27" />
<img width="1359" height="712" alt="image" src="https://github.com/user-attachments/assets/bbb417ab-c9e9-4027-873a-d81a96c1c4ee" />
<img width="1359" height="709" alt="image" src="https://github.com/user-attachments/assets/4850ad13-1a5e-44d6-a567-8e614c6ae657" />
