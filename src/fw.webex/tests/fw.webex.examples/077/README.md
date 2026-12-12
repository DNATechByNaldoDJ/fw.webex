# Example 077 - WebExImportWizard & WebExReconciler: Pedidos de Venda (MATA410) e Compras (SC7)

Exemplo interativo da **Fase 19** para importação de planilhas planas de itens de **Pedido de Venda** (`MATA410` / `SC5` + `SC6`) e **Pedido de Compra** (`MATA120` / `SC7`) com conciliação prévia.

## Recursos Demonstrados
- **Importação multi-formato**: `.xlsx`, `.csv`, `.txt`, `.xml`, `.json`, `.dbf` e `.sqlite`, distinguindo `TIPO_PED = PV` (Venda) e `TIPO_PED = PC` (Compra).
- **Validação cruzada no ERP**: verificação de Cliente (`SA1`) / Fornecedor (`SA2`), Produto (`SB1`), Condição de Pagamento (`SE4`), `TES`, quantidade (`QTD > 0`) e preço unitário (`PRCVEN > 0`).
- **Diff Antes × Depois**: destaque visual de inconsistências antes da efetivação, com suporte a massa demonstrativa automática para testes.
- **Dry-Run & Rejeitados**: simulação segura e exportação `.xlsx` dos itens rejeitados com motivo detalhado na coluna `MOTIVO_ERRO`.

---

<img width="1359" height="677" alt="image" src="https://github.com/user-attachments/assets/287d0361-c323-4333-a357-5e3a9f7d32a8" />
<img width="1359" height="678" alt="image" src="https://github.com/user-attachments/assets/abf7bf3c-36c7-4954-86da-a47c6dc84678" />
