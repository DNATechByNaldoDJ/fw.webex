# Exemplo 059 - WebExApproval (Alcada de Aprovacao SCR / MATA094)

Demonstracao do componente **WebExApproval** (Fase 10) integrado ao `WebExBrowse`:

- Exibicao visual dos niveis hierarquicos (`AddLevel`) com destaque para a alcada ativa (`SetCurrentLevel`).
- Botoes **Aprovar** e **Rejeitar** com campo `WebExLabel` + input de justificativa obrigatoria na rejeicao (`SetRequireRejectReason(.T.)`).
- Avanco automatico de nivel na aprovacao e registro imediato no `WebExBrowse` de historico via `AddReloadTarget` e `TWebChannel` (`FWWEBEX_APPROVAL_ACTION`).

--- 

<img width="1359" height="678" alt="image" src="https://github.com/user-attachments/assets/024cc3bc-4f1d-4a5a-b3f0-cbd384126b45" />
<img width="1359" height="675" alt="image" src="https://github.com/user-attachments/assets/06ba8493-9c1e-4b26-a8ec-b575c4538b0e" />
