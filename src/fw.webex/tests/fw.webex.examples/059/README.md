# Exemplo 059 - WebExApproval (Alcada de Aprovacao SCR / MATA094)

Demonstracao do componente **WebExApproval** (Fase 10) integrado ao `WebExBrowse`:

- Exibicao visual dos niveis hierarquicos (`AddLevel`) com destaque para a alcada ativa (`SetCurrentLevel`).
- Botoes **Aprovar** e **Rejeitar** com campo `WebExLabel` + input de justificativa obrigatoria na rejeicao (`SetRequireRejectReason(.T.)`).
- Avanco automatico de nivel na aprovacao e registro imediato no `WebExBrowse` de historico via `AddReloadTarget` e `TWebChannel` (`FWWEBEX_APPROVAL_ACTION`).
