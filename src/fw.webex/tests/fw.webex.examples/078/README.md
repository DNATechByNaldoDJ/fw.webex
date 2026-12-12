# Example 078 - WebExImportWizard & WebExReconciler: RH / GPE Benefícios e Verbas (RGB)

Exemplo interativo da **Fase 19** voltado ao módulo **SIGAGPE** para importação de benefícios e verbas complementares (Vale Refeição, Plano de Saúde, Coparticipação, Convênio Farmácia, Horas Extras) na tabela `RGB`.

## Recursos Demonstrados
- **Leitura multi-formato offline**: `.xlsx`, `.csv`, `.txt`, `.xml`, `.json`, `.dbf` e `.sqlite` com mapeamento para `RGB_MAT`, `RGB_PD`, `RGB_PERIODO`, `RGB_TIPO1`, `RGB_HORAS`, `RGB_VALOR` e `RGB_CC`.
- **Bloqueio automático de inconsistências**: cruzamento com `SRA` (rejeita matrícula inexistente ou colaborador demitido com `RA_SITFOLH = 'D'`) e `SRV` (valida existência da verba).
- **Diff Antes × Depois contra `RGB`**: comparação visual com os lançamentos já existentes no período (`AAAAMM`) antes de gravar.
- **Dry-Run & Exportação de Erros**: simulação sem efeitos colaterais e download em `.xlsx` apenas dos registros rejeitados com a coluna `MOTIVO_ERRO`.

---

<img width="1359" height="670" alt="image" src="https://github.com/user-attachments/assets/3e025153-790b-4e25-8e2e-c45ac1c744ec" />
<img width="1358" height="685" alt="image" src="https://github.com/user-attachments/assets/c79b3c69-f487-45b0-afe6-a1e7f4fc876f" />
