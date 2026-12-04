# Example 071 - Pedidos de Venda (MATA410) com `WebExExecAutoAdapter`

Demonstração completa da **Fase 13 (`WebExExecAutoAdapter`)** integrando `WebExFormBrowse`, `WebExModal`, `WebExFormView`, `WebExLookup` (F3) e `WebExBrowse` editável com a execução automática de rotinas legadas do Protheus (`MSExecAuto`), modelada sobre o **`MATA410` (Pedidos de Venda — `SC5` + `SC6`)**.

## O que este exemplo demonstra

0. **Dados Reais do Banco Protheus via `TCSQLToArr()`:** carrega `SC5`, `SC6`, `SA1`, `SE4`, `SB1`, `SF4` e `SX5` (tabela `13`/CFOP) em arrays tipados usando `TCSQLToArr()` + `beginContent`/`endContent` + `WebExHelper():StrReplace()`, incluindo `R_E_C_N_O_` real da `SC5` para posicionamento em alterações/exclusões e recarga automática do banco após o `MSExecAuto`.

1. **Normalização tipada via SX3 + Normalizadores Customizados:**
   - `WebExExecAutoAdapter:NormalizeValue()` consulta `GetSX3Cache(cField, "X3_TIPO")` / `"X3_TAMANHO"` (`PadR`, conversão numérica pt-BR, datas ISO/`DD/MM/YYYY` e lógicos) e aceita normalizadores por campo via `SetFieldNormalizer()`.
2. **Ordenação pelo Dicionário (`FWVetByDic`) preservando `LINPOS` e `AUTDELETA`:**
   - `BuildHeaderArray()` e `BuildItemsArray()` aplicam `FWVetByDic()` nos campos SX3 **antes** de injetar `{"LINPOS", "C6_ITEM", cItem}` (ou chave composta `"C6_ITEM+C6_PRODUTO"`) no início do item e `{"AUTDELETA", "S", Nil}` no final — exatamente conforme a especificação oficial do `PROTHEUS/msautopr.prw`.
3. **Execução Atômica e Segura (`MSExecAuto`):**
   - Declara `private lMsErroAuto := .F.`, `lMsHelpAuto := .T.` e `lAutoErrNoFile := .T.` (mantendo 100% do log em memória para `GetAutoGRLog()` sem bloquear o WebApp).
   - Delega a chamada de `MSExecAuto` ao bloco `bExecAuto` informado pelo desenvolvedor (`Eval(::bExecAuto, self, ::aHeader, ::aItems, nOp)`), prepara `::aHeader`/`::aItems` via `PrepareHeader()`/`PrepareItems()`, e posiciona via método próprio `PutFileInEof()` na inclusão (`nOp == 3`) ou `MsGoTo(nRecNo)` na alteração/exclusão.
   - Protege a gravação com `Begin Transaction` / `DisarmTransaction()`.
4. **Parser Oficial do `msautopr.prw` (`ParseAutoGRLog()`):**
   - Extrai automaticamente `errorField` (a partir do marcador oficial `" < -- Invalido"` de `MsLogEnch`/`MsLogGetD`), `errorItem` (`"Erro no Item "`) e mensagem limpa (`"Erro -->"`), destacando o campo inválido (`is-invalid`) e exibindo toast temporizado no `WebExFormView`.
5. **Modo Duplo na Tela (`SIM` vs. `REAL`):**
   - **Simulação Segura (`SIM`, padrão):** executa toda a montagem real de `aCabec`/`aItens` e validação via `ParseAutoGRLog()` sem gravar no banco.
   - **MSExecAuto Real (`REAL`):** dispara `MSExecAuto({|a,b,c| MATA410(a,b,c)}, aCabec, aItens, nOp)` diretamente no Protheus.
   - Botões auxiliares no rodapé do modal: **Inspecionar Vetores** (exibe `aCabec`/`aItens` já ordenados com `LINPOS`/`AUTDELETA`) e **Simular Erro msautopr** (testa o destaque automático de `C5_CONDPAG`).

## Como executar

Compile `fw.webex.totvs.feature.execauto.adapter.tlpp` e `fw.webex.example.071.tlpp` e execute:

```advpl
U_FWWebExExample_071()
```
