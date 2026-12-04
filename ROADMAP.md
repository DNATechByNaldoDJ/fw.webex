# ROADMAP.md — FWWebEx (Próxima Geração)

> **Status da linha v0:** congelada como baseline estável (`V0_FREEZE.md`, manutenção apenas corretiva/crítica).
>
> **Linha evolutiva ativa:** `main` única permanente, branches temporárias e releases por tags (`CONTRIBUTING.md`).
>
> **Qualidade atual:** `123/123` testes automatizados aprovados (`21` core + `102` features), `0 W0004`, `0 non-ASCII`, `0 RemoveClass`, todos os bridges operando sobre `FWWebEx.TWebChannel`.

## 1) Visão da Geração

Esta geração consolida o **FWWebEx** como plataforma completa de interface web moderna dentro do Protheus (WebApp e SmartClient), com foco em:

- inicializador de DOM configurável (`FWWebEx.init(config)`);
- bridge explícito, observável e 100% isolado sobre `FWWebEx.TWebChannel`;
- modelo produtivo para telas de ERP (`WebExBrowse`, `WebExFormView`, `WebExMVCAdapter`, `WebExExecAutoAdapter`, `WebExDictHelper`, `WebExBranchHelper`, `FWWebEx.MessageCenter`);
- modularização e externalização de JavaScript/CSS com build determinístico para RPO (`NX-009`), mantendo os `.tlpp` gerados versionados no Git (zero dependência de Node.js para quem compila no Protheus);
- escaping e sanitização centralizados no `core` (`NX-019`);
- política **Offline-First** e governança de assets sem dependência silenciosa de CDN (`NX-017`);
- encapsulamento de bibliotecas transversais em features independentes (`jsPDF` ≠ `PDF.js` ≠ domínios consumidores);
- integração normalizada com MVC padrão Protheus/TOTVS e `MSExecAuto`;
- exemplos reais de aplicações ERP ponta a ponta além dos exemplos isolados por componente;
- qualidade operacional contínua (CI, catálogo automático de exemplos e geração reproduzível de patches).

## 2) Entregas Consolidadas (`fw.webex.totvs.features` — Fases 1 a 13)

Antes da consolidação deste roadmap, foram entregues e validadas em WebApp real as **Fases 1 a 13**:

- **Grid & Navegação ERP:** `WebExBrowse` (server-side DataTables via `TWebChannel`, edição inline com F3 e `maxlength` SX3), `WebExMarkBrowse`, `WebExBrowseLegend` (Quick Filter por legenda), `WebExBrowseFilter`, `WebExFormBrowse` com árvore de filiais (`SetBranchTree` + `WebExBranchHelper` via `SM0`/`PswRet` e toggle *Ocultar Filiais*).
- **Formulários & Dicionário Nativo Protheus:** `WebExFormView` + `WebExDictHelper` com suporte a `X3_CONTEXT == "V"` (virtuais), `X3_VISUAL == "V"` (somente leitura), `X3_RELACAO`, `X3_INIBRW`, `X3_FOLDER`/`SXA`, `X3_TRIGGER`/`SX7`, `X3_TAMANHO` (`maxlength`), **F1 Ajuda/Validação** (`GetHlpSoluc`), máscaras Clipper/Protheus completas e barra de ações atracada automaticamente no cabeçalho do `WebExModal` (com agrupamento responsivo em **Outras Ações ▾**).
- **Persistência & Rotinas Padrão:** `WebExMVCAdapter` (`MPFormModel` / `MODEL_OPERATION_*`) e `WebExExecAutoAdapter` (`MSExecAuto`, `FWVetByDic` preservando `LINPOS`/`AUTDELETA`, transação atômica e parser estruturado de `GetAutoGRLog()`), demonstrados nos exemplos `065`, `066`, `067`, `069` e `071` (`MATA410` real).
- **Mensageria & Feedback:** `FWWebEx.Toast` (7 posições, temporizador configurável) e `FWWebEx.MessageCenter` (pill flutuante arrastável com persistência em `localStorage`, drawer de logs completos com *Ver detalhes* e *Copiar log*, e notificações opt-in da Central de Ações do sistema/Windows via `Notification API`), demonstrados no exemplo `070`.
- **Componentes Ricos Offline:** `WebExChart` (Chart.js/ApexCharts/SVG offline), `WebExWizard`, `WebExCalendar`, `WebExTree`, `WebExKanban`, `WebExLookup` (F3), `WebExParamBox`, `WebExTimeline`, `WebExUpload`, `WebExGantt`, `WebExPivot`, `WebExReport`, `WebExApproval`, `WebExSignature`, `WebExCommandPalette`, `WebExRichEditor` e `WebExNotificationCenter`.

## 3) Próxima Entrega de Produto — Fase 14 (`WebExGroupGrid`)

- **Objetivo:** construir o componente analítico **DataGrid / Tree-Grid Agrupado** (`WebExGroupGrid`) 100% offline + `TWebChannel`, voltado a telas de conferência fiscal, financeira e operacional (agrupamento multinível, subtotais por grupo, expansão/recolhimento e ações contextuais).
- **Ritmo adotado:** cadência equilibrada **2 por 1** — alternar entregas de produto de alto valor com etapas focadas do Plano de Hardening abaixo, mantendo o projeto produtivo e sustentável.

## 4) Plano de Profissionalização e Hardening Arquitetural

Quatro pilares estruturais para elevar o **FWWebEx** de projeto autoral a plataforma pronta para escala e contribuidores externos:

### 4.1) Modularização de JavaScript/CSS com Build para RPO (`NX-009`)

- **Diagnóstico:** componentes complexos (como `fw.webex.totvs.feature.form.view.tlpp`, hoje acima de 3.600 linhas) misturam TL++, CSS e >1.000 linhas de JS inline em `beginContent`, dificultando debug no DevTools, lint/typecheck nativo e PRs externos.
- **Arquitetura alvo:**
  - Separar código cliente em módulos sob `src/web/` (`src/web/core/twebchannel.js`, `src/web/features/form-view.js`, `src/web/features/message-center.js`, `src/web/features/browse.js` e CSS correspondentes).
  - Criar `scripts/build-web-assets.mjs` determinístico (valida sintaxe JS, garante saída 7-bit ASCII e gera artefatos `.tlpp` embutíveis no RPO mantendo **deploy único e 100% offline**).
  - **Regra zero-atrito:** os `.tlpp` gerados permanecem **versionados no Git**, de modo que o desenvolvedor Protheus que apenas compila o framework no RPO nunca precise instalar Node.js (Node fica restrito a quem edita o código-fonte do próprio framework).
  - Migrar testes Node para importar diretamente os módulos `.js` reais.
- **Aceite:** `form.view.tlpp` focado apenas em TL++; build idempotente (diff zero em reexecução); `check-fwwebex.mjs` 100% verde.

### 4.2) Escaping e Sanitização Centralizados (`NX-019`)

- **Diagnóstico:** implementações locais duplicadas de `escHtml` no JS e concatenações manuais no TL++ aumentam risco de quebra de DOM e XSS com dados reais de ERP (`&`, `"`, `'`, `<`, `>`).
- **Arquitetura alvo:**
  - **TL++ (`core/control`):** `WebExEscape():Html(cText)`, `WebExEscape():Attr(cText)`, `WebExEscape():JsString(cText)` e `WebExEscape():Url(cUrl)` (bloqueando `javascript:`).
  - **JS (`FWWebEx.Safe`):** `escHtml`, `escAttr` e sanitizador único reutilizado por todos os componentes.
- **Aceite:** zero `escHtml` duplicado nos runtimes JS; testes automatizados cobrindo payloads especiais/maliciosos em todos os componentes.

### 4.3) Política 100% Offline e Governança de Assets (`NX-017`)

- **Diagnóstico:** `totvs.features` já opera 100% offline, mas features legadas em `contrib/fw.webex.features` ainda dependem de CDNs externas — ponto de falha frequente em ambientes Protheus sob firewall restrito.
- **Arquitetura alvo:**
  - Política explícita **Offline-First** para todo o `core` e `contrib`.
  - Carregamento local/embutido por padrão para libs de terceiros; quando CDN for opt-in, exigir versão fixa (pinned) + `SRI`.
  - Checagem em `scripts/check-fwwebex.mjs` bloqueando URLs externas não declaradas no manifesto de assets.
- **Aceite:** exemplos principais validados com rede bloqueada no DevTools; manifesto único de assets auditável.

### 4.4) Consolidação de Catálogo, CI e Empacotamento (`NX-013`, `NX-015`, `NX-016`)

- Remover contadores manuais hardcoded no catálogo de exemplos (`000/fw.webex.example.000.tlpp`) e validar links/READMEs automaticamente na esteira de CI.
- Automatizar a geração de `bin/patches/makepatch.lst` a partir da árvore real de arquivos.

### Ordem Recomendada de Execução (Hardening)

| Etapa | Item | Objetivo Principal | Impacto |
| :--- | :--- | :--- | :--- |
| **1** | `ROADMAP.md` + `NX-013` / `NX-015` | Alinhar backlog real, catálogo automático e CI | Clareza para mantenedor e contribuidores |
| **2** | `NX-019` (Escaping Centralizado) | `WebExEscape` (TL++) + `FWWebEx.Safe` (JS) | Segurança contra XSS e fim de duplicação |
| **3** | `NX-009` (Extração JS/CSS + Build RPO) | Módulos `.js`/`.css` com `.tlpp` gerados commitados | Manutenibilidade, lint e debug profissional |
| **4** | `NX-017` (Offline-First & Manifesto) | Eliminar dependência silenciosa de CDN | Confiabilidade em 100% dos ambientes ERP |

## 5) Backlog Priorizado (Enxuto e Focado)

Legenda: **Prioridade** `P0` (crítico), `P1` (alto), `P2` (médio) · **Status** `TODO` | `IN_PROGRESS` | `DONE`.

| ID | Prioridade | Módulo | Item | Exemplo obrigatório | Status |
| :--- | :--- | :--- | :--- | :--- | :--- |
| NX-000 | P0 | governança/release | Main única permanente, branches temporárias e releases por tags; preservar registro v0 | Não | DONE |
| NX-002 | P0 | contrib/datatable | Finalizar fluxo do datatable form e estabilizar uso | Sim | DONE |
| NX-005 | P0 | core/bootstrap | Criar inicializador de DOM configurável com hooks (`FWWebEx.init`) | Sim | DONE |
| NX-023 | P0 | core/twebchannel | Isolar `FWWebEx.TWebChannel`, remover scripts privados do WebApp e validar em WebApp real | Sim | DONE |
| NX-007 | P1 | architecture/mvc | Modelo MVC para WebEx (base entregue em `WebExFormView`/`WebExFormBrowse`; formalizar contrato) | Sim | IN_PROGRESS |
| NX-008 | P1 | integrations/protheus-mvc | Suporte a MVC padrão Protheus (`WebExMVCAdapter` + Exemplos `065`–`069` validados; consolidar docs) | Sim | IN_PROGRESS |
| NX-015 | P1 | quality/ci | Consolidar esteira de CI (validação de roadmap/catálogo, checagem estática e testes Node) | Não | IN_PROGRESS |
| NX-022 | P1 | features/pdf | Feature genérica `WebExFeatureJsPDF` e `WebExFeaturePDFJS` desacopladas de Labels/Markdown | Sim | IN_PROGRESS |
| NX-019 | P1 | security/render | Centralizar escaping/sanitização (`WebExEscape` + `FWWebEx.Safe`) | Não | TODO |
| NX-009 | P1 | core/assets | Externalizar JavaScript/CSS inline crítico em módulos sob `src/web/` com build para RPO | Não | TODO |
| NX-017 | P1 | core/assets | Política Offline-First e governança de assets externos/CDN (versões fixas, fallback local e SRI) | Não | TODO |
| NX-014 | P1 | examples/real-app | Aplicação ERP real ponta a ponta: Cockpit de Pedidos/Faturamento (`SetBranchTree` + `WebExBrowse` + `MATA410` + `WebExGroupGrid` + `WebExReport` + `MessageCenter`) | Sim | TODO |
| NX-018 | P1 | integrations/datatable | Padronizar contrato server-side de DataTable para Protheus REST | Sim | TODO |
| NX-011 | P1 | core/webapp | Automatizar descoberta de `AppRootURI`/remote origin e reduzir config manual em `appserver.ini` | Não | TODO |
| NX-003 | P2 | features/markdown | Revisar TODOs de plugins markdown e avaliar adaptador Markdown -> PDF | Sim | TODO |
| NX-004 | P2 | tests/md | Corrigir cenário PageHeader/PageFooter (`testemd.tlpp`) | Não | TODO |
| NX-013 | P2 | docs/examples | Auditar catálogo de exemplos e eliminar contador manual hardcoded (`000`) | Não | TODO |
| NX-016 | P2 | release/patch | Automatizar geração de `bin/patches/makepatch.lst` a partir da árvore atual | Não | TODO |
| NX-020 | P2 | ux/i18n/a11y | Revisar acessibilidade, ARIA, mensagens e consistência PT-BR/EN | Não | TODO |

## 6) Sub-Roadmaps de Módulos Especializados

Módulos de grande porte mantêm seu detalhamento tático próprio em `TODO.md` local, vinculados a este `ROADMAP.md` central:

| Módulo | Escopo | Documento Local | Status |
| :--- | :--- | :--- | :--- |
| **`fw.webex.labels`** | Designer visual de etiquetas, barcode e geração PDF (`WebExFeatureJsPDF`) | [`src/fw.webex/contrib/fw.webex.labels/TODO.md`](./src/fw.webex/contrib/fw.webex.labels/TODO.md) | IN_PROGRESS |
| **`fw.webex.feature.chat`** | Arquitetura de chat interno corporativo sobre `FWWebEx` | [`src/fw.webex/contrib/fw.webex.features/features/fw.webex.feature.chat/TODO.md`](./src/fw.webex/contrib/fw.webex.features/features/fw.webex.feature.chat/TODO.md) | PLANNED |
| **`fw.webex.feature.dictionary`** | Gerador/validador de pacotes SDF/UPDDISTR (`DICT-000` a `DICT-024`) | [`src/fw.webex/contrib/fw.webex.features/features/fw.webex.feature.dictionary/TODO.md`](./src/fw.webex/contrib/fw.webex.features/features/fw.webex.feature.dictionary/TODO.md) | PLANNED |

## 7) Detalhamentos Técnicos Ativos

### 7.1) `NX-022` — Infraestrutura Genérica de PDF (`jsPDF` e `PDF.js`)

- **Concluído:** `WebExFeatureJsPDF` (autoria) e `WebExFeaturePDFJS` (visualização) isoladas, carregamento idempotente, `WebExFeatureLabels` consumindo `WebExFeatureJsPDF` sem duplicar URL/versão.
- **Pendente:** exemplo mínimo direto de `WebExFeatureJsPDF`, política offline/SRI vinculada a `NX-017` e adaptador opcional `Markdown -> PDF` (fora da feature genérica, vinculado a `NX-003`).

### 7.2) `NX-023` — Bridge `FWWebEx.TWebChannel` (Concluído)

- Remoção da injeção incondicional de scripts privados do WebApp; `FWWebEx.TWebChannel` com `load`, `connect`, `send`, receptor aditivo multiplexado, `responseTimeout` de 30s, `21/21` testes de bridge + validação real em WebApp nas Fases 1–13.

## 8) Governança, DoR e DoD

- **Compatibilidade:** a linha **v0** permanece congelada como referência estável (`V0_FREEZE.md`); mudanças estruturais com breaking changes devem ser documentadas em `MIGRATION.md`.
- **Definition of Ready (DoR):** critério funcional objetivo, impacto mapeado (`core`, `contrib`, docs e testes), estratégia de teste local definida e plano de exemplo quando alterar comportamento.
- **Definition of Done (DoD):** implementação concluída (`0 W0004`, estritamente 7-bit ASCII, sem menções a fontes internos de terceiros), `node scripts/check-fwwebex.mjs` 100% verde, `README.md`/`ROADMAP.md`/`ChangeLog.txt` atualizados e exemplo executável validado.

### 8.1) Padrão Oficial de Excelência UI/UX e Acentuação ASCII-Safe

Todos os novos componentes e revisões do **FWWebEx** devem seguir este contrato de usabilidade:

- **Código 100% 7-bit ASCII, UI 100% acentuada:** nunca gravar caracteres não-ASCII brutos em arquivos `.tlpp`/`.th` (preservando compatibilidade com o encode do Protheus), mas sempre acentuar corretamente todos os textos exibidos ao usuário via entidades HTML (`&ccedil;`, `&atilde;`, `&aacute;`, `&eacute;`, `&iacute;`, `&oacute;`, `&uacute;`), `__Accentuation()` ou `WebExHelper():AsciiToWebAccentuation()`.
- **Respeito ao case real do dicionário e do usuário:** proibido `text-transform: uppercase` forçado em cabeçalhos de tabela (`thead th`), grupos ou grades, e proibida transformação de dados (`Upper()`/`Lower()`/`"@!"` hardcoded) fora da `X3_PICTURE` real do `SX3`.
- **Ergonomia de teclado ERP:** `Ctrl+S` / `Ctrl+Enter` confirma formulários, `Enter` / `Shift+Enter` navega entre campos e células editáveis, `F1` abre Ajuda/Validação, `F3` aciona Consulta Padrão direto da célula da grade e `Esc` fecha popovers/drawers sem perder o contexto.
- **Fluidez e densidade limpa:** barra de ações atracada no cabeçalho do modal (com agrupamento em *Outras Ações*), toolbar compacta em 1 linha com botão `Exportar`, scrollbar dark discreta, spinner `Gravando...` no submit e rolagem/foco automático no campo com erro.
