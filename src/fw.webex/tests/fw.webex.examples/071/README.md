# Example 071 - Pedidos de Venda (MATA410) com `WebExExecAutoAdapter`

Demonstração completa da **Fase 13 (`WebExExecAutoAdapter`)** integrando `WebExFormBrowse`, `WebExModal`, `WebExFormView`, `WebExLookup` (F3) e `WebExBrowse` editável com a execução automática de rotinas legadas do Protheus (`MSExecAuto`), modelada sobre o **`MATA410` (Pedidos de Venda — `SC5` + `SC6`)**.

## O que este exemplo demonstra

0. **Dados Reais do Banco Protheus via `TCSQLToArr()`:** carrega `SC5`, `SC6`, `SA1`, `SE4`, `SB1`, `SF4` e `SX5` (tabela `13`/CFOP) em arrays tipados usando `TCSQLToArr()` + `beginContent`/`endContent` + `WebExHelper():StrReplace()`, incluindo `R_E_C_N_O_` real da `SC5` para posicionamento em alterações/exclusões e recarga automática do banco após o `MSExecAuto`.

1. **Normalização tipada via SX3 + Normalizadores Customizados:**
   - `WebExExecAutoAdapter:NormalizeValue()` consulta `GetSX3Cache(cField, "X3_TIPO")` / `"X3_TAMANHO"` (`PadR`, conversão numérica pt-BR, datas ISO/`DD/MM/YYYY` e lógicos) e aceita normalizadores por campo via `SetFieldNormalizer()`.
2. **Ordenação pelo Dicionário (`FWVetByDic`) preservando `LINPOS` e `AUTDELETA`:**
   - `BuildHeaderArray()` e `BuildItemsArray()` aplicam `FWVetByDic()` nos campos SX3 **antes** de injetar `{"LINPOS", "C6_ITEM", cItem}` (ou chave composta `"C6_ITEM+C6_PRODUTO"`) no início do item e `{"AUTDELETA", "S", Nil}` no final — seguindo a convenção padrão do `MSExecAuto`.
3. **Execução Atômica e Segura (`MSExecAuto`):**
   - Declara `private lMsErroAuto := .F.`, `lMsHelpAuto := .T.` e `lAutoErrNoFile := .T.` (mantendo 100% do log em memória para `GetAutoGRLog()` sem bloquear o WebApp).
   - Delega a chamada de `MSExecAuto` ao bloco `bExecAuto` informado pelo desenvolvedor (`Eval(::bExecAuto, self, ::aHeader, ::aItems, nOp)`), prepara `::aHeader`/`::aItems` via `PrepareHeader()`/`PrepareItems()`, e posiciona via método próprio `PutFileInEof()` na inclusão (`nOp == 3`) ou `MsGoTo(nRecNo)` na alteração/exclusão.
   - Protege a gravação com `Begin Transaction` / `DisarmTransaction()`.
4. **Parser Estruturado de `GetAutoGRLog()` (`ParseAutoGRLog()`):**
   - Extrai automaticamente `errorField` (a partir do marcador `" < -- Invalido"`), `errorItem` (`"Erro no Item "`) e mensagem limpa (`"AJUDA:`/`HELP:`/`Erro -->"`), destacando o campo inválido (`is-invalid`) e exibindo toast temporizado no `WebExFormView`.
5. **Modo Duplo na Tela (`SIM` vs. `REAL`):**
   - **Simulação Segura (`SIM`, padrão):** executa toda a montagem real de `aCabec`/`aItens` e validação via `ParseAutoGRLog()` sem gravar no banco.
   - **MSExecAuto Real (`REAL`):** dispara `MSExecAuto({|a,b,c| MATA410(a,b,c)}, aCabec, aItens, nOp)` diretamente no Protheus.
   - Botões auxiliares no rodapé do modal: **Inspecionar Vetores** (exibe `aCabec`/`aItens` já ordenados com `LINPOS`/`AUTDELETA`) e **Simular Erro ExecAuto** (testa o destaque automático de `C5_CONDPAG`).

## Como executar

Compile `fw.webex.totvs.feature.execauto.adapter.tlpp` e `fw.webex.example.071.tlpp` e execute:

```advpl
U_FWWebExExample_071()
```

--- 

<img width="1359" height="680" alt="image" src="https://github.com/user-attachments/assets/40897a9b-2f42-40db-91e5-f768a51a6cd1" />
<img width="1358" height="682" alt="image" src="https://github.com/user-attachments/assets/6b45c403-5ead-421d-bce2-292d3b288706" />
<img width="1358" height="683" alt="image" src="https://github.com/user-attachments/assets/3bdf9f4a-2eee-42d7-8bb4-bad360eca0e0" />
<img width="1359" height="719" alt="image" src="https://github.com/user-attachments/assets/58e9797d-35f3-4611-9ab0-22d790f2ebf3" />
<img width="1355" height="686" alt="image" src="https://github.com/user-attachments/assets/0a22e4fe-4c62-4a0e-a0ed-fcfdc0fe9b71" />
<img width="1359" height="682" alt="image" src="https://github.com/user-attachments/assets/5162712f-e8e2-450d-ab76-9324b5d0b4f8" />
<img width="1359" height="683" alt="image" src="https://github.com/user-attachments/assets/5cd39e48-4777-4474-abff-67293ad2f615" />
<img width="1358" height="680" alt="image" src="https://github.com/user-attachments/assets/7bb32323-f135-4e80-92b3-cb414cc51ed2" />
<img width="1359" height="678" alt="image" src="https://github.com/user-attachments/assets/4fa380e4-601b-47b3-987d-8dd592d1efc4" />
<img width="1359" height="685" alt="image" src="https://github.com/user-attachments/assets/27bc981e-51da-4f3a-a486-6ae8b96942d2" />
<img width="1359" height="678" alt="image" src="https://github.com/user-attachments/assets/e03a8117-8aeb-404b-80d7-8f4375b0598b" />
<img width="1359" height="684" alt="image" src="https://github.com/user-attachments/assets/28faae56-257c-4e4f-a5d3-1e7d6deb0918" />
<img width="1359" height="681" alt="image" src="https://github.com/user-attachments/assets/5645aaff-fb7a-4c8a-8d1d-44fac2d15485" />
<img width="1359" height="681" alt="image" src="https://github.com/user-attachments/assets/91a07a7d-37f8-4113-8e9a-0ca86eab7229" />
<img width="1359" height="682" alt="image" src="https://github.com/user-attachments/assets/8882a3f0-9a9a-444a-8932-5a449369710b" />
<img width="1359" height="679" alt="image" src="https://github.com/user-attachments/assets/2cc0b8d4-e07b-40bb-bbd8-115a16a08714" />
<img width="1359" height="682" alt="image" src="https://github.com/user-attachments/assets/55cdabb4-2515-4eac-9d37-8b3337c99877" />
<img width="1359" height="693" alt="image" src="https://github.com/user-attachments/assets/97bc7fef-21b9-4ee2-af22-d93042337672" />
