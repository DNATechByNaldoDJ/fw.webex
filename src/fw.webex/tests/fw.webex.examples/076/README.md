# Example 076 - WebExImportWizard & WebExReconciler: Cadastro de Produtos (SB1)

Exemplo interativo da **Fase 19** demonstrando a importação, conciliação visual e gravação de produtos no TOTVS Protheus (`SB1` / `MATA010`) utilizando `WebExImportWizard` e `WebExReconciler`.

## Recursos Demonstrados
- **Leitura multi-formato 100% offline**: `.xlsx`, `.csv`, `.txt`, `.xml`, `.json`, `.dbf` e `.sqlite` diretamente no navegador (ou via `SQLite` nativo no Protheus).
- **Mapeamento assistido SX3**: `B1_COD`, `B1_DESC`, `B1_TIPO`, `B1_UM`, `B1_LOCPAD`, `B1_GRUPO`, `B1_POSIPI` e `B1_PRV1`, com templates de mapeamento persistidos em `WebExStateStore`.
- **Conciliação Visual (Diff Antes × Depois)**: cruzamento contra a tabela real `SB1` (com catálogo demonstrativo automático quando os códigos de exemplo não existirem na filial atual).
- **Simulação e Commit Seguro**: modo **Dry-Run** (simulação sem gravação), commit transacional via `MATA010` e exportação em `.xlsx` somente das linhas rejeitadas com a coluna `MOTIVO_ERRO`.

---

<img width="1351" height="678" alt="image" src="https://github.com/user-attachments/assets/3c5c0351-e1f1-464c-a1ce-afc91814996d" />
<img width="1359" height="683" alt="image" src="https://github.com/user-attachments/assets/acefe233-32c9-4ce1-8382-2897d928783a" />
