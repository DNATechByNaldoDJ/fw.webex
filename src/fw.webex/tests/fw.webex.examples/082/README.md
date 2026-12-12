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

---

<img width="1359" height="767" alt="image" src="https://github.com/user-attachments/assets/3410f7cb-d128-4280-bb6a-1d8a4180cf36" />
<img width="1359" height="767" alt="image" src="https://github.com/user-attachments/assets/8a12f3e7-053b-471a-a643-215208a8303e" />
<img width="1359" height="767" alt="image" src="https://github.com/user-attachments/assets/226b6f43-76e1-4c81-b05c-8aa88d61270a" />
<img width="1359" height="763" alt="image" src="https://github.com/user-attachments/assets/a3b399ee-ce01-45fc-bd79-3fcdf053600c" />
<img width="1359" height="767" alt="image" src="https://github.com/user-attachments/assets/05cbeee6-2a4b-4f78-be9b-fff6b576e097" />
<img width="1359" height="767" alt="image" src="https://github.com/user-attachments/assets/2fbb5b18-a005-4807-bb77-8edc6a7f06f1" />
<img width="1359" height="767" alt="image" src="https://github.com/user-attachments/assets/cd18ff90-a626-4ee5-be56-405ede865c5e" />
<img width="1359" height="767" alt="image" src="https://github.com/user-attachments/assets/cdab0e35-95dc-49b9-bb08-0caa66d00891" />
