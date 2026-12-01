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
