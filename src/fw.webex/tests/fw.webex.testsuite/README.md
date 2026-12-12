# FWWebEx TestSuite (CLI Headless + Validador Python + Snapshots)

Suíte de validação headless de saída HTML para todas as **78 classes e componentes** do **FWWebEx** (`52` em `core/component` + `26` em `contrib/fw.webex.totvs.features`), executável diretamente pela linha de comando do TOTVS Application Server (`appserver.exe`) sem abrir SmartClient, WebApp ou qualquer janela gráfica.

O runner prepara o ambiente Protheus (`RpcSetEnv`), cria o diretório de saída no **RootPath do servidor** via `FWMakeDir(cOutDir, .F.)` (padrão `\fwwebex\testsuite\`), salva cada `.html` gerado junto com um `manifest.json` versionado (`FWWEBEX_VERSION` / `FWWEBEX_TESTSUITE_VERSION`), e integra-se ao validador Python (`validate_html.py`) com parser HTML5/DOM, auditoria de acessibilidade, contraste por tema (`Dark` / `Light` / `SUNSET`) e regressão por snapshots normalizados.

## Estrutura

```text
src/fw.webex/tests/fw.webex.testsuite/
├── README.md
├── runner/
│   ├── fw.webex.html.assert.tlpp       # FWWebEx.Testing.WebExHtmlAssert (motor de asserções TL++)
│   ├── fw.webex.html.test.runner.tlpp  # FWWebEx.Testing.WebExHtmlTestRunner (orquestrador + FWMakeDir)
│   └── fw.webex.html.test.cli.tlpp     # U_FWWebExHtmlTestCli (ponto de entrada -run=)
├── suites/
│   ├── fw.webex.suite.core.tlpp        # Core & Layout (17 classes)
│   ├── fw.webex.suite.forms.tlpp       # Forms & Inputs (10 classes)
│   ├── fw.webex.suite.nav.tlpp         # Navigation & DataTables (10 classes)
│   ├── fw.webex.suite.enterprise.tlpp  # Enterprise Components (15 classes)
│   ├── fw.webex.suite.totvs.tlpp       # TOTVS Features (26 classes)
│   └── fw.webex.suite.themes.tlpp      # Full Page & Themes (DARK / LIGHT / SUNSET)
├── snapshots/
│   └── snapshots.json                  # Baseline normalizada gerada via -UpdateSnapshots
└── scripts/
    ├── run-testsuite.ps1               # Orquestrador PowerShell único (Node + Protheus + Python)
    └── validate_html.py                # Validador HTML5/DOM/JSON/A11y/Temas/Snapshots (Python 3 stdlib)
```

## Versionamento Unificado

As constantes `FWWEBEX_VERSION` e `FWWEBEX_TESTSUITE_VERSION` (definidas em `include/fw.webex.th` e espelhadas em `run-testsuite.ps1` e `validate_html.py`) garantem que o RPO compilado corresponde exatamente à versão dos scripts em execução. O `validate_html.py` alerta automaticamente se a versão gravada no `manifest.json` pelo RPO divergir da versão do script.

## Execução Unificada via PowerShell (`run-testsuite.ps1`)

Executa as 3 etapas em sequência: **Node (`check-fwwebex.mjs`) → Protheus CLI (`U_FWWebExHtmlTestCli`) → Python Validator (`validate_html.py`)**:

```powershell
# Execução completa com defaults (PROTHEUS, Emp 99, Fil 01, appserver.ini na pasta do AppServer)
pwsh -executionPolicy bypass -file .\src\fw.webex\tests\fw.webex.testsuite\scripts\run-testsuite.ps1

# 1) Gerar ou atualizar a baseline de snapshots de regressão
pwsh -executionPolicy bypass -file .\src\fw.webex\tests\fw.webex.testsuite\scripts\run-testsuite.ps1 -UpdateSnapshots

# 2) Validar todas as etapas + regressão estrutural contra a baseline de snapshots
pwsh -executionPolicy bypass -file .\src\fw.webex\tests\fw.webex.testsuite\scripts\run-testsuite.ps1 -CheckSnapshots

# Customizando AppServer, INI, Empresa/Filial, Suíte e Tema
pwsh -executionPolicy bypass -file .\src\fw.webex\tests\fw.webex.testsuite\scripts\run-testsuite.ps1 `
    -AppServer "C:\totvs\protheus1212410\protheus\bin\appserver_hbbridge\appserver.exe" `
    -Ini "C:\totvs\protheus1212410\protheus\bin\appserver_hbbridge\appserver.ini" `
    -Env PROTHEUS -Emp 99 -Fil 01 -Out "\fwwebex\testsuite\" -Suite Themes -Theme DARK -SkipNode
```

### Parâmetros do `run-testsuite.ps1`
| Parâmetro | Padrão | Descrição |
|---|---|---|
| `-AppServer` | `C:\totvs\...\appserver.exe` | Caminho do executável `appserver.exe` |
| `-Ini` | `<pasta do AppServer>\appserver.ini` | Caminho do `appserver.ini` para resolver o `RootPath` |
| `-Env` | `PROTHEUS` | Ambiente Protheus (`-env=` e seção no `appserver.ini`) |
| `-Emp` / `-Fil` | `99` / `01` | Empresa e filial para `RpcSetEnv` |
| `-Out` | `\fwwebex\testsuite\` | Subdiretório criado via `FWMakeDir` no `RootPath` |
| `-Suite` / `-Theme` | *(todos)* | Filtra suíte/componente e tema (`DARK`, `LIGHT`, `SUNSET`) |
| `-UpdateSnapshots` | `$false` | Gera/atualiza `snapshots/snapshots.json` |
| `-CheckSnapshots` | `$false` | Compara a saída atual contra `snapshots/snapshots.json` |
| `-NoA11y` | `$false` | Desabilita auditoria de acessibilidade e contraste por tema |
| `-SkipNode` / `-SkipProtheus` / `-SkipPython` | `$false` | Pula etapas específicas do pipeline |

## Execução Manual por Etapa

```powershell
# 1) Protheus CLI headless
.\appserver.exe -env=PROTHEUS -run=U_FWWebExHtmlTestCli --emp=99 --fil=01 --out=\fwwebex\testsuite\

# 2) Validador Python resolvendo RootPath pelo appserver.ini
python src\fw.webex\tests\fw.webex.testsuite\scripts\validate_html.py `
    --ini C:\totvs\protheus1212410\protheus\bin\appserver_hbbridge\appserver.ini `
    --env PROTHEUS --out \fwwebex\testsuite\ --strict --check-snapshots
```

## O que é validado
- **TL++ (`WebExHtmlAssert`)**: HTML não vazio, presença de classes/atributos, balanceamento de tags, IDs únicos, `JSONObject():FromJSON()` em chamadas `mount(...)`, ausência de tags `<script>` legadas (`totvstec.js`/`fwprotheus.js`) e ciclo `:Clean()` + `FreeObj()`.
- **Python (`validate_html.py`)**:
  - Parser HTML5 real de árvore DOM (tags não fechadas, fechamentos órfãos, aninhamento incorreto) e unicidade global de `id`.
  - Validação de todos os JSONs embutidos em `FWWebEx.*.mount({...})` via `json.loads`.
  - Auditoria de acessibilidade (`<img>` sem `alt`, `<button>` sem texto nem `aria-label`/`title`) e contraste por tema (`Dark`, `Light`, `SUNSET`).
  - Regressão estrutural via snapshots normalizados (abstrai `webex_*`, `FWWebExReport_*`, UUIDs, datas e horários para evitar falsos positivos entre execuções).

## Resources RPO (`.js`, `.css`, `.svg`, `.png`)

Componentes com assets externos (como `WebExDashboard`) declaram seus arquivos via `GetRequiredResources()` e são validados automaticamente pela TestSuite (`HasCompiledResources()` / `GetMissingResources()`). Se um teste acusar resource ausente no RPO, confirme no VS Code (`settings.json`) que `".JS"`, `".CSS"`, `".SVG"` e `".PNG"` estão habilitados em `totvsLanguageServer.folder.extensionsAllowed` e recompile `src/resource/` (veja `src/resource/README.md`).
