# Exemplo 082 — `WebExDBStudio` (MPSDU / APSDU Web para SGBD)

Utilitário Web completo de consulta, dicionário e manutenção de banco de dados para o **FWWebEx** (`WebExDBStudio` + `WebExDBEngine`), inspirado no **MPSDU / APSDU** do Protheus e nos utilitários `dna.tech.*`.

## Recursos Disponíveis

- **Conectores Duais:**
  - `TOPCONN`: usa a conexão SGBD nativa já aberta pelo Protheus (`TCGetDB`, `FWGetTopInfo`, `TCSQLToArr`, `TCSQLExec`, `TCGenQry`).
  - `hb.Bridge`: roteia queries e comandos para o endpoint HTTP/REST do `hb.Bridge` configurado em `[hbBridge]` (`HTTPURL` / `HTTPToken`) no `appserver.ini`.
- **Catálogo & Dicionário:** listagem e busca de tabelas (`SX2` + catálogo nativo SGBD), visualização de estrutura (`SX3` + `DBStruct`) e índices (`SIX`).
- **Browse SGBD Paginado:** paginação por `R_E_C_N_O_`, filtro `D_E_L_E_T_` (`ACTIVE`, `DELETED`, `ALL`), filtro `WHERE`, `GoTo RecNo`, `Count/Sum`, `Replace` em lote com pré-visualização e `Delete/Recall`.
- **Console SQL:** editor SQL com formatação offline (`FormatSQL`), sanitização `StripHTML`, validação de parênteses e histórico persistido via `WebExStateStore` (`PROFILE`).
- **Segurança & Exportação:** modo **Somente Leitura** ativo por padrão (trava DML/DDL até liberação explícita do **Modo Manutenção** com auditoria JSONL em `\fwwebex\sdu\<emp>\<fil>\audit\`) e exportação direta para `CSV`, `JSON`, `XML`, `SDF` e `QuickReport`.

## Execução

Chame `U_FWWebExExample_082()` no SmartClient/WebApp ou selecione **Example 082** no catálogo (`U_FWWebExExample_000()` em **SDU & SGBD**).
