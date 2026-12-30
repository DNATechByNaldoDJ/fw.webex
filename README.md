# ✨FWWebEx✨ :: Framework Web Extensível para TOTVS (Microsiga) Protheus :: ADVPL/TLPP 🌟

## ⭐Gostou do projeto? Deixa uma estrelinha(⭐) aí no topo! Isso ajuda muito!

[![Stars](https://img.shields.io/github/stars/DNATechByNaldoDJ/fw.webex?style=social)](https://github.com/DNATechByNaldoDJ/fw.webex)
![Clones](https://img.shields.io/endpoint?url=https://raw.githubusercontent.com/DNATechByNaldoDJ/fw.webex/main/clone-badge.json)

![fwwebex_banner](https://github.com/user-attachments/assets/64a542a9-97f3-47b0-81f9-1655374a1a90)

**FWWebEx** é um framework open-source escrito em **ADVPL/TL++** que permite construir interfaces web responsivas, modernas e interativas **diretamente de dentro do TOTVS (Microsiga) Protheus**, usando a própria infraestrutura oficial da plataforma (`TWebEngine`, `WebApp` e `TWebChannel`), sem precisar manter uma pilha separada de Angular, React ou APIs REST paralelas para cada tela.

> **Do TOTVS (Microsiga) Protheus para o browser. Simples. Direto. Web.**

## 🧠 O que é (e o que NÃO é) o FWWebEx?

Muita gente olha o FWWebEx pela primeira vez e pergunta se ele tenta "substituir" as tecnologias oficiais da TOTVS ou criar um novo servidor web por fora do ERP. **A resposta é não.**

O FWWebEx nasce com uma premissa clara: **somar ao ecossistema Protheus utilizando o próprio ecossistema Protheus.**

Na engenharia de software, plataformas maduras sempre evoluem também a partir de ferramentas criadas pela comunidade sobre as próprias APIs oficiais do fornecedor:

* **Harbour / xHarbour:** utiliza o próprio compilador e runtime Harbour para evoluir a linguagem e expandir o ecossistema xBase.

* **Windows:** ganhou décadas de produtividade com ferramentas como *PowerToys*, *Sysinternals* e *Shell Extensions* construídas sobre as APIs oficiais da Microsoft — somando, nunca substituindo o sistema operacional.

* **Notepad++ e VS Code:** multiplicam suas capacidades por meio de plugins e extensões criados sobre a própria arquitetura de cada editor.

* **PostgreSQL:** extensões da comunidade (como *PostGIS* ou *pg_stat_statements*) ampliam o banco usando os próprios mecanismos internos do motor oficial.

No **TOTVS Protheus**, o **FWWebEx** segue exatamente a mesma filosofia: ele não compete com o AppServer, com o WebApp, com o SmartClient, com o PO UI ou com o MVC da TOTVS — ele **se apoia neles** (`ADVPL/TL++`, `TWebEngine`, `TWebChannel`, `SX3/SIX`, `MPFormModel`) para entregar produtividade web nativa para quem já programa no ERP.

| O que o FWWebEx **É** | O que o FWWebEx **NÃO é** | 
| ----- | ----- | 
| Uma biblioteca open-source em **TL++/ADVPL** compilada no seu RPO | Um substituto do Protheus, do WebApp ou das tecnologias oficiais da TOTVS | 
| Um gerador orientado a objetos de UI Web (HTML5 + Bootstrap 5 + PO UI opcional) rodando dentro do `TWebEngine` / `WebApp` | Um servidor HTTP paralelo ou uma camada própria de login/sessão fora do ERP | 
| Uma ponte bidirecional segura via `TWebChannel` (`JSToAdvPL`) dentro da sessão autenticada do usuário | Uma exigência de abrir APIs REST extras para cada rotina operacional | 
| Um acelerador para modernizar grids, cadastros MVC, dashboards, relatórios e fluxos operacionais sem sair do TL++ | Um bloqueio ao uso de Angular, PO UI ou REST quando o projeto exigir portais externos desacoplados | 

> 🌐 **Portal Oficial (GitHub Pages):** [dnatechbynaldodj.github.io/fw.webex](https://dnatechbynaldodj.github.io/fw.webex/) &nbsp;|&nbsp; 📖 **Filosofia:** [PT-BR](docs/PHILOSOPHY.pt-BR.md) · [EN](docs/PHILOSOPHY.md) · [PDF PT-BR](docs/FWWebEx_Philosophy_Whitepaper_PT-BR.pdf) · [PDF EN](docs/FWWebEx_Philosophy_Whitepaper_EN.pdf)

## 🔐 Segurança, Autenticação, Sessão e Infraestrutura

Uma dúvida muito comum de gestores de TI, arquitetos e times de infraestrutura é: *"como ficam autenticação, sessão e publicação externa com o FWWebEx?"*

* **Autenticação e sessão 100% nativas do Protheus:** o FWWebEx não cria login próprio nem sessão paralela. O HTML é renderizado dentro do `TWebEngine` (SmartClient ou WebApp), e toda chamada via `TWebChannel` trafega exclusivamente dentro da thread/sessão já autenticada do usuário (`cEmpAnt`, `cFilAnt`, permissões de menu e auditoria do AppServer permanecem intactos).

* **Sem superfície REST adicional:** os componentes interativos (`WebExBrowse`, `WebExFormView`, `WebExChart`, `WebExLookup`, `WebExMVCAdapter`, etc.) conversam diretamente com o AppServer via `FWWebEx.TWebChannel`, sem precisar expor endpoints REST extras para cada tela.

* **Governança de borda continua na infraestrutura:** caso a empresa publique o WebApp fora da rede interna, os controles tradicionais de infraestrutura continuam obrigatórios — certificado **TLS/HTTPS**, **Reverse Proxy / WAF**, controle de acesso de borda (**VPN / Zero Trust / MFA**) e **log centralizado** somado aos logs do AppServer.

## 🚀 Por que FWWebEx?

A TOTVS avança continuamente para a web, mas muitas equipes ADVPL/TL++ precisam entregar telas modernas, responsivas e integradas ao dicionário/regras do ERP com a mesma agilidade que sempre tiveram no Protheus.

**FWWebEx** mantém o espírito do desenvolvimento Protheus:

* **Rápido:** escreva a interface e a regra de negócio no mesmo fonte TL++.

* **Sem burocracia:** zero build separado de frontend para telas internas no `TWebEngine`/`WebApp`.

* **Produtivo e familiar:** sintaxe orientada a objetos, DSL `WITH WEBEXOBJECT ... END WEBEXOBJECT` e camada `fw.webex.totvs.features` inspirada nas classes que o desenvolvedor Protheus já conhece (`FWBrowse`, `FWMBrowse`, `FWMarkBrowse`, `FWLayer`, `FWFormView`, `FWChart`, `DBTree`, `ConPad1`, `ParamBox`, `TReport`, `MPFormModel`).


### 🐧 Múltiplas Interfaces como Vantagem (o "Efeito Linux")

Quem questiona *"mas não fica com uma interface diferente do padrão do ERP?"* costuma esquecer de um exemplo clássico que funciona há décadas: **o Linux**.

No ecossistema Linux, o mesmo núcleo robusto convive harmoniosamente com diversas interfaces gráficas — **GNOME, KDE Plasma, XFCE, Cinnamon, Hyprland** — cada uma otimizada para um perfil de uso, sem nunca comprometer o sistema por baixo.

No TOTVS Protheus com **FWWebEx**, essa diversidade de UI deixa de ser um problema e vira uma **vantagem estratégica real**:

* **Identidade visual da própria empresa:** rotinas específicas, portais e painéis operacionais podem carregar as cores, a estética e a ergonomia da sua organização, em vez de ficarem engessados em um único molde visual.
* **Identificação rápida de processos customizados:** tanto o usuário final quanto o time de suporte batem o olho e reconhecem imediatamente que se trata de uma **rotina customizada** (e não padrão de fábrica), agilizando treinamentos, atendimento e manutenção.
* **Liberdade de interface sobre o mesmo núcleo:** por baixo da UI web moderna continuam rodando o mesmo AppServer, as mesmas regras de negócio, `MPFormModel`, validações e segurança do Protheus.

## ⚙️ O que ele oferece hoje?

* **Núcleo Web Orientado a Objetos (`src/fw.webex/core/`):**

  * `WebExPage`, `WebExControl`, `WebExDiv`, `WebExTable`, `WebExDataTable`, `WebExForm`, `WebExModal`, `WebExTabs`, `WebExLabel`, `WebExScript`, `WebExStyle`.

  * Suporte multi-tema automático (**Dark**, **Light** e **SUNSET**) com **Bootstrap 5** e **PO UI CSS (opcional)**.

  * Encadeamento estilo `WITH OBJECT ... END` (`fw.webex.object.context.th`) e DSL `WITH WEBEXOBJECT ... END WEBEXOBJECT`.

* **Camada TOTVS Features & Enterprise (`src/fw.webex/contrib/fw.webex.totvs.features/` + componentes core, Fases 1 a 21.2):**

  * **Grids, Browses & Árvore de Filiais:** `WebExBrowse`, `WebExFormBrowse` (com `SetBranchTree` via `SM0`/`PswRet` + `WebExBranchHelper` e toggle *Ocultar Filiais*), `WebExMBrowse`, `WebExMarkBrowse`, `WebExBrowseRelation`, `WebExLayer`, `WebExBrowseFilter`, `WebExBrowseSeek`, `WebExBrowseLegend` (Quick Filter por legenda), menu de preferências da grade (engrenagem), precisão PT-BR em edição inline, menu dropdown `Acoes` fixado à direita e proteção automática contra overflow numérico (`***`).

  * **Formulários, Dicionário SX3, MVC & ExecAuto:** `WebExFormView`, `WebExFormViewStruct`, `WebExDictHelper` (`X3_CONTEXT`, `X3_VISUAL`, `X3_RELACAO`, `X3_INIBRW`, `X3_FOLDER`/`SXA`, `X3_TRIGGER`/`SX7`, `X3_TAMANHO` e **F1 Ajuda/Validação** via `GetHlpSoluc`), `WebExMVCAdapter` (`MPFormModel` / `FWLoadModel` / `FWFormGridModel`, `MODEL_OPERATION_*`, 25/25 Clipper 5.3 Picture Codes + SX3 real, grade editável inline com F3 e barra de ações atracada no modal), `WebExExecAutoAdapter` (`MSExecAuto`, `FWVetByDic` preservando `LINPOS`/`AUTDELETA`, transação atômica e parser de `GetAutoGRLog()`), `WebExLookup` (F3 / `ConPad1` com `seekValue`), `WebExParamBox` (`SX1` / `F12`) e `WebExWizard`.

  * **BI, Analytics & Relatórios 100% Offline:** `WebExGroupGrid` (DataGrid/Tree-Grid analítico multinível com subtotais `SUM`/`AVG`/`MIN`/`MAX`/`COUNT`, reagrupamento drag-and-drop, seleção em cascata e ações em lote), `WebExDashboard` (Dashboard Builder com widgets KPI, SVG, tabela e árvore hierárquica, Cross-Filtering e Carrossel Executivo), `WebExReport` (`TReport` Web com exportação nativa OOXML `.xlsx`, Markdown `.md`, CSV BOM, **PDF vetorial via jsPDF** e Carrossel Executivo), `WebExChart` (Chart.js, ApexCharts e SVG 100% offline), `WebExCalendar`, `WebExGantt` e `WebExPivot`.

  * **Importação, Conciliação & Conversão Universal de Arquivos (Fases 19 e 19.5):**
    * `WebExImportWizard` & `WebExReconciler` (Exemplos `076` SB1/MATA010, `077` SC5/SC6/SC7 e `078` GPE RGB): importador complementar ao MILE para `.xlsx`, `.csv`/`.tsv`, `.txt` (delimitado `|` / `;` / `TAB` / `,` / SPED e posicional), `.xml`, `.json`/`.jsonl`, `.dbf` e `.sqlite` nativo no Protheus (`SQLITE_SYS`), com mapeamento SX3, Conciliação Visual (**Diff Antes x Depois**), edição inline com revalidação automática, barra de progresso em lotes, `Dry-Run`, auditoria JSONL no servidor e **Nova Conciliação (Pós-Importação)**.
    * `WebExDataStudio` (Exemplos `080` e `081`): leitura universal com Auto-Schema, alternância entre **Dados Reais** e **Homologação (Anonimizado)**, Auto-Dashboard interativo (`WebExDashboard` + `WebExReport` + Carrossel Executivo), exportação em lote `.zip`/`.sqlite` e **Gerador de Fonte TL++**.
    * `WebExFileConverter` (Exemplo `079`): conversor universal 100% offline + SQLite nativo Protheus entre formatos tabulares (`.xlsx`, `.csv`, `.txt`, `.xml`, `.json`/`.jsonl`, `.dbf`, `.sqlite`) e documentos (`.md` ↔ `.html` ↔ `.txt` ↔ `.pdf` vetorial offline), além de conversão em lote com download em `.zip`.

  * **Estado, Mensageria, Workflow & Produtividade:** `WebExStateStore` (persistência no Protheus via `TWebChannel` com Optimistic UI e fallback `localStorage`), `FWWebEx.Toast` e `FWWebEx.MessageCenter` (central de logs/mensagens com pill arrastável, drawer de `GetAutoGRLog()` e notificações OS opt-in), `WebExTree` (`DBTree`), `WebExKanban`, `WebExTimeline`, `WebExUpload` (Base64 chunked), `WebExApproval` (`SCR`), `WebExSignature` (canvas PNG), `WebExCommandPalette` (`Ctrl+K`), `WebExRichEditor` e `WebExNotificationCenter`.

  * **Suíte de Apps de Produção (`src/fw.webex/apps/` — Fases 20 a 21.2):**
    * **`WebExDataStudio` (`fw.webex.datastudio.app.tlpp` — `FWWebEx.U_FWWebExDataStudio`), `WebExFileConverter` (`fw.webex.fileconverter.app.tlpp`), `WebExLabelStudio` (`fw.webex.labelstudio.app.tlpp` unificando Designer + Gerador PDF em `WebExTabs`), `WebExImport` (`fw.webex.import.app.tlpp` — importador universal SX2/SX3/SIX) e `WebExPictureLab` (`fw.webex.picturelab.app.tlpp`):** prontos para menu Protheus via `WebExAppRunner`, integrados ao `WebExPermissions`, com os exemplos `031`, `032`, `068`, `079` e `081` convertidos em wrappers finos (e `WebExDataStudio` com **Wizard BI de 3 passos**, presets em `localStorage`, abas `GroupGrid`/`Pivot` e `FWWebEx.Loading`).
    * **`WebExDBStudio` (`src/fw.webex/apps/fw.webex.dbstudio.app.tlpp` — `FWWebEx.U_FWWebExDBStudio` / `WebExDBStudioApp`):** workbench de banco de dados 100% web para `TOPCONN` (SGBD), `hb.Bridge` (TCP/HTTP com timeout customizável de `30s` a `30m`) e `SQLITE_SYS`/`SQLITE`, com workspaces fixos (`TOP_FILES`, `Files`, `Console SQL`), dicionário `SX2`/`SX3`/`SIX`, navegação por célula, `Set Deleted: OFF`, `DeleteWhere`/`RecallWhere`, `BatchReplace` multi-campo atômico, tempo de execução das consultas no rodapé e na Central de Mensagens, **BI Instantâneo com Wizard 3 passos** (heurística Protheus + presets por tabela) e overlay global **`FWWebEx.Loading`**.
    * **`WebExPermissions` Global (`src/fw.webex/core/tools/fw.webex.permissions.tlpp` + `FWWebEx.Permissions` em `fw.webex.page.js`):** motor global de permissões JSON/RBAC herdado por `WebExControl` (`SetPermissions`, `GetPermissions`, `Can`, `SetRequiredPermission` em modo `hide`/`disable`), com presets (`READONLY`, `ANALYST`, `OPERATOR`, `DBA`/`ADMIN`), integração com grupos Protheus (`FromProtheusUser`), filtro por wildcard (`allowedTables`/`blockedTables`), conectores por workspace (`TOP_FILES`, `Files`, `Console SQL`) e modo `Somente Leitura / Manutenção` isolado por tabela no `WebExDBStudio`.
    * **`WebExAppRunner` & `WebExCustomDispatcher` (Exemplo `083`):** orquestração padronizada de aplicações `FWWebEx` em produção e roteamento customizado sobre `TWebChannel`.

    * **`WebExOptionPicker` (`src/fw.webex/core/component/fw.webex.option.picker.tlpp` + `FWWebEx.OptionPicker` — Exemplo `084`):** componente core reutilizável de seleção única, múltipla e reversível (equivalente moderno do `f_Opcoes()` / MarkList Protheus) com busca/paginação local ou server-side, controle auxiliar por item, `Marcar`/`Limpar`/`Inverter`/`Reverter`, modo modal e navegação por setas/célula (usado também no Gerador de JOINs SX9 do `WebExDBStudio`).
    * **Core Tools Suite (`src/fw.webex/core/tools/`):** `WebExSafeIO` (gateway seguro de I/O com bloqueio de pastas sensíveis e `RunElevated`), `WebExTableTools` (`DBI_FULLPATH`, `SX*`, `FWBulk`, DML fatiado por `R_E_C_N_O_`), `WebExMutex`, `WebExCache`, `WebExSX1Tools`, `WebExFileStream` e `WebExExecTools`.

  * **Base 100% Externalizada em Resources RPO (Fase 17):** todo o JS/CSS cliente (`70 .js` e `34 .css`) vive em `src/resource/` e é carregado via `GetRequiredResources()` / `GetResourceContent()`, com zero dependência de Node.js para compilação no Protheus.

  * **Labels & PDF:** `WebExLabelDesigner`, `WebExLabelGeneratorPanel` e `WebExLabelPDFGenerator`.

  * **Integração externa de alta performance:** exemplo real com [hb.bridge](https://github.com/naldodj/hb.bridge) (Exemplo `064` — Turnover Real com KPIs, gráficos e drill-down em 3 níveis) e integração opcional no menu de exemplos (`fw.webex.example.000.tlpp`) com o satélite [fw.webex.tax.studio](https://github.com/DNATechByNaldoDJ/fw.webex.tax.studio) (`U_WebExTaxStudio` sob `FindFunction`).

* **FWWebEx Games Arcade MVC (`src/fw.webex/extras/games/`):** recriação 100% Web em MVC dos clássicos [Game 15](src/fw.webex/extras/games/game15/README.md) (tema completo em madeira + `Tone(3000,1)` + DBFCDX Top 10), [SapuReCa](src/fw.webex/extras/games/sapureca/README.md) (saltos animados com GIFs e áudio do RPO) [Sudoku](src/fw.webex/extras/games/sudoku/README.md) (8 níveis, digitação *keyboard-first* e DBFCDX Top 10) e [Pac-Man](src/fw.webex/extras/games/pacman/README.md) (baseado em `daleharvey/pacman` / `naldodj-html5-pacman`, Web Audio API, Tema Arcade Neon e DBFCDX Top 10), reunidos no Hub `U_FWWebExGames()` com Modo Foco e isolamento de abas — veja [extras/games/README.md](src/fw.webex/extras/games/README.md).

* **Qualidade automatizada (`FWWebEx 2026.12.30-fase22.6` / TestSuite `v1.8.15` / Tag `fw.webex-v2026.12.30-22.6.1.8.15`):**
  * `node scripts/check-fwwebex.mjs`: valida `100%` ASCII 7-bit nos fontes `.tlpp`/`.th`, `0` warnings `W0003`/`W0004`, limite `<= 4096 bytes/linha`, uso correto do bridge `FWWebEx.TWebChannel` e **219/219 testes automatizados em Node.js**.
  * **TestSuite Headless Protheus + Python (`src/fw.webex/tests/fw.webex.testsuite/`):** `73` casos CLI headless (`U_FWWebExHtmlTestCli`), `53` HTMLs validados (HTML5/DOM/JSON/Snapshots) e `0` avisos de acessibilidade (A11y).

## 💡 Exemplo de uso (1)

```xBase
#include "fw.webex.th"

using namespace FWWebEx

procedure u_FWWebExExample_001()
    local bExecute as codeblock
    local cHTMLFile as character
    local cProcName:=ProcName() as character
    bExecute:={||FWMsgRun(nil,{||cHTMLFile:=FWWebExExample_001()},"Aguarde",cProcName)}
    FWExampleTools():Execute(bExecute,cProcName,.T.)
    if (!Empty(cHTMLFile).and.File(cHTMLFile))
        ShellExecute("open",cHTMLFile,"","",1)
    endif
return

static function FWWebExExample_001() as character

    local cHTML as character
    local cProcName:=ProcName() as character
    local cHTMLFile:=cProcName as character
    local cSX5TableName:=RetSQLName("SX5") as character

    local oFWWebExPage as object

    WITH WEBEXOBJECT oFWWebExPage CLASS WebExPage ARGS cProcName
        WITH WEBEXOBJECT CLASS WebExBody
            WITH WEBEXOBJECT CLASS WebExMain
                WITH WEBEXOBJECT CLASS WebExTemplateBulkActionTable ARGS cProcName+" (Tabela 32)"
                    .:FromSQL("SELECT * FROM "+cSX5TableName+" WHERE X5_TABELA='32' AND D_E_L_E_T_<>'*'")
                END WEBEXOBJECT
                WITH WEBEXOBJECT CLASS WebExHR
                END WEBEXOBJECT
                WITH WEBEXOBJECT CLASS WebExTemplateBulkActionTable ARGS cProcName+" (Tabela 35)"
                    .:FromSQL("SELECT * FROM "+cSX5TableName+" WHERE X5_TABELA='35' AND D_E_L_E_T_<>'*'")
                END WEBEXOBJECT
            END WEBEXOBJECT
        END WEBEXOBJECT
    END WEBEXOBJECT

    WebFileTools():HTMLFromControl(oFWWebExPage,GetTempPath(),@cHTMLFile,@cHTML,.T.)

    WEBEXOBJECT CLEAN

return(cHTMLFile)

```

## 💡 Exemplo de uso (3)

```xBase
#include "fw.webex.th"

using namespace FWWebEx

procedure u_FWWebExExample_003()
    local bExecute as codeblock
    local cHTML as character
    local cHTMLFile as character
    local cProcName:=ProcName() as character
    bExecute:={||FWMsgRun(nil,{||cHTMLFile:=FWWebExExample_003(@cHTML)},"Aguarde",cProcName)}
    FWExampleTools():Execute(bExecute,cProcName,.T.)
    if (!Empty(cHTMLFile).and.File(cHTMLFile))
        FWExampleTools():htmlFileShow(cHTML,cProcName,cHTMLFile)
        fErase(cHTMLFile)
    endif
return

static function FWWebExExample_003(cHTML as character) as character

    local cScript as character
    local cProcName:=ProcName() as character
    local cHTMLFile:=cProcName as character

    local oFWWebExPage as object

    WITH WEBEXOBJECT oFWWebExPage CLASS WebExPage ARGS cProcName
        WITH WEBEXOBJECT CLASS WebExBody
            WITH WEBEXOBJECT CLASS WebExMain
                WITH WEBEXOBJECT CLASS WebExForm ARGS "Consulta CEP"
                    .:SetFormMethod("get")
                    .:SetFormAction("javascript:buscarCEP()")
                    .:AddField("CEP","cep","text","Digite o CEP")
                    .:AddButton(WebExButton():New("Buscar CEP"))
                END WEBEXOBJECT
                WITH WEBEXOBJECT CLASS WebExScript
                    beginContent var cScript

                        function buscarCEP() {

                        const cep = document.querySelector("input[name='cep']").value.trim();
                        const url = `https://viacep.com.br/ws/${cep}/json/`;

                        fetch(url)
                            .then(response => response.json())
                            .then(data => {
                            if (data.erro) {
                                document.getElementById("resultadoCEP").innerHTML = "<div class='alert alert-danger'>CEP n&atilde;o encontrado.</div>";
                            } else {
                                document.getElementById("resultadoCEP").innerHTML = `
                                <div class='card'>
                                    <div class='card-body'>
                                    <h5 class='card-title'>Endere&ccedil;o</h5>
                                    <p class='card-text'>
                                        <strong>CEP:</strong> ${data.cep}<br/>
                                        <strong>Logradouro:</strong> ${data.logradouro} -
                                        <strong>Complemento:</strong> ${data.complemento} -
                                        <strong>Unidade:</strong> ${data.unidade}<br/>
                                        <strong>Bairro:</strong> ${data.bairro} -
                                        <strong>Localidade:</strong> ${data.localidade}<br/>
                                        <strong>UF:</strong> ${data.uf} -
                                        <strong>Estado:</strong> ${data.estado}<br/>
                                        <strong>Regi&atilde;o:</strong> ${data.regiao} -
                                        <strong>IBGE:</strong> ${data.ibge}<br/>
                                        <strong>GIA:</strong> ${data.gia} -
                                        <strong>DDD:</strong> ${data.ddd}<br/>
                                        <strong>SIAFI:</strong> ${data.siafi}<br/>
                                    </p>
                                    </div>
                                </div>
                                `;
                            }
                            })
                            .catch(() => {
                            document.getElementById("resultadoCEP").innerHTML = "<div class='alert alert-danger'>Erro ao consultar o CEP.</div>";
                            });
                        }

                    endContent
                    .:SetContent(cScript)
                END WEBEXOBJECT
                WITH WEBEXOBJECT CLASS WebExControl TYPE div
                    .:SetFixedID("resultadoCEP")
                    .:SetAttr("class","mt-4")
                END WEBEXOBJECT
            END WEBEXOBJECT
        END WEBEXOBJECT
    END WEBEXOBJECT

    WebFileTools():HTMLFromControl(oFWWebExPage,oFWWebExPage:GetFWWebExTmpPath(),@cHTMLFile,@cHTML,.T.)

    WEBEXOBJECT CLEAN

return(cHTMLFile)

```

## 🧩 Dependências

* Nenhuma no backend (ADVPL/TL++ puro no RPO)

* Frontend usa:

  * [Bootstrap 5.n](https://getbootstrap.com)

  * (opcional) [PO UI CSS](https://po-ui.io)

  * (quando `WebExFeatureJsPDF` é habilitada) jsPDF 4.2.1

  * (quando `WebExFeaturePDFJS` é habilitada) PDF.js 3.11.174

  * (quando `WebExFeatureExifReader` é habilitada) ExifReader 4.42.0

  * (quando Labels/Report é habilitado) JsBarcode 3.11.6

  * (quando há comunicação JavaScript -> ADVPL) `@totvs/twebchannel-js` 1.0.3, carregado sob demanda pelo bridge `FWWebEx.TWebChannel`

  * (opcional, para HTML -> PDF) html2canvas 1.4.1 e DOMPurify 3.4.7

As bibliotecas encapsuladas pelas features acima e o TWebChannel usam versões fixadas nos respectivos fontes. Bootstrap e PO UI seguem os assets e a configuração da página/tema e não estão abrangidos por essa garantia. O TWebChannel prioriza a origem configurada e o asset da própria plataforma antes do CDN. Fallback local, SRI e modo offline estão acompanhados pelo item `NX-017`.

## 🏷️ Labels e PDF

`WebExLabelDesigner` e `WebExLabelGeneratorPanel` são produtos FWWebEx autocontidos para desenhar, validar, visualizar, baixar e imprimir rótulos. O `WebExLabelPDFGenerator` permanece disponível para integração headless.
No Designer, o modo Impressão rasteriza o PDF real em canvas com `WebExFeaturePDFJS` e mantém as caixas editáveis alinhadas ao viewport nas quatro rotações ortogonais.
Na importação da arte, `WebExFeatureExifReader` lê PNG `pHYs`, EXIF ou JFIF e permite ajustar automaticamente a página em milímetros sem incorporar regras de rótulos à biblioteca genérica.

jsPDF é fornecido pela feature genérica `WebExFeatureJsPDF`; contrato, layout, textos e códigos de barras permanecem no domínio Labels. Consulte:

* [documentação de Labels](https://www.google.com/search?q=src/fw.webex/contrib/fw.webex.labels/README.md);

* [features genéricas jsPDF, PDF.js e ExifReader](https://www.google.com/search?q=src/fw.webex/contrib/fw.webex.features/README.md);

* [exemplo 031 — designer](https://www.google.com/search?q=src/fw.webex/tests/fw.webex.examples/031/README.md);

* [exemplo 032 — gerador](https://www.google.com/search?q=src/fw.webex/tests/fw.webex.examples/032/README.md).

## 🧭 Bootstrap do Runtime

A partir da nova geração, o runtime possui inicialização configurável:

```js
window.FWWebEx.config = {
    hooks: {
        beforeInit: function(config, state, FWWebEx) {},
        afterInit: function(config, state, FWWebEx) {},
        onError: function(payload, state, FWWebEx) {}
    }
};

FWWebEx.ready(function(state, FWWebEx) {
    // DOM pronto.
});

```

O exemplo `u_FWWebExExample_027()` demonstra `FWWebEx.init(config)`, `FWWebEx.ready(fn)`, hooks e actions declarativas.

## 🔌 Comunicação com ADVPL via TWebChannel

O HTML gerado pelo FWWebEx é exibido pelo WebApp em um `iframe`. Mesmo que o TWebEngine já tenha preparado o TWebChannel no documento pai, objetos JavaScript não são compartilhados automaticamente com o documento filho. Por isso, a presença dos scripts no WebApp não garante que `window.twebchannel` exista dentro da página FWWebEx.

`FWWebEx.TWebChannel` resolve essa fronteira sem copiar o bootstrap privado da plataforma:

1. reutiliza `window.twebchannel` quando um provider compatível já existe no documento atual;

2. caso contrário, carrega somente `twebchannel.js`, sob demanda e uma única vez;

3. tenta, nesta ordem, `FWWebEx.config.twebchannel.src`, o asset publicado pelo ambiente Protheus e a versão fixada no CDN;

4. serializa `load()`/`connect()` e expõe um `EventTarget` estável para as respostas ADVPL.

O FWWebEx não depende nem injeta `totvstec.js` ou `fwprotheus.js`. Eventual uso desses arquivos é interno ao WebApp/TWebEngine e não constitui a API do documento FWWebEx.

Para uma instalação sem acesso ao CDN, indique uma cópia confiável do script antes da primeira conexão:

```js
FWWebEx.config = FWWebEx.config || {};
FWWebEx.config.twebchannel = {
    src: '/webapp/meus-assets/twebchannel.js',
    loadTimeout: 5000,
    connectTimeout: 5000
};

```

`loadTimeout` e `connectTimeout` são os budgets internos das operações compartilhadas de carga e conexão; ambos usam 5 segundos por padrão. Eles são distintos de `timeout` passado a `load()`, `connect()` ou `send()`, que limita a espera daquele consumidor. Assim, um consumidor com prazo curto pode expirar sem cancelar a tentativa compartilhada que ainda atende outros consumidores.

Uso recomendado:

```js
FWWebEx.TWebChannel.onAdvplToJs(function (codeType, codeContent) {
    if (codeType !== 'CALLBACK_RESPONSE') {
        return false; // delega a mensagem ao receptor anterior da plataforma
    }
    console.debug('Resposta ADVPL:', codeType, codeContent);
    return true; // declara que este receptor tratou a mensagem
});

FWWebEx.TWebChannel.send('CALLBACK_EXEC', JSON.stringify({ action: 'teste' }))
    .catch(function (error) {
        console.error(error.code, error.message);
    });

```

O retorno do receptor faz parte do contrato: retorne `true` somente quando a mensagem tiver sido tratada. `false` (ou qualquer valor diferente de `true`) preserva a delegação ao `advplToJs` que já existia no provider da plataforma.

Para chamadas com resposta, prefira `FWWebEx.RequestHandler`:

```js
FWWebEx.RequestHandler.execute({
    requestData: { action: 'teste' },
    execEvent: 'CALLBACK_EXEC',
    callbackEvent: 'CALLBACK_DATA_RESPONSE',
    responseTimeout: 30000,
    onResponse: function (data) {
        console.log(data);
    },
    onError: function (error) {
        console.error(error.code, error.message);
    }
});

```

Requisições que usam o mesmo `callbackEvent` são serializadas para impedir que uma resposta seja entregue ao consumidor errado; eventos de resposta distintos podem continuar em paralelo. `responseTimeout` tem padrão de 30 segundos. Ao receber resposta, falhar ou expirar, o handler remove listener, timer e estado de espera. A expiração é informada como `FWWEBEX_TWEBCHANNEL_RESPONSE_TIMEOUT`.

`forceReconnect` é uma recuperação explícita para um canal comprovadamente obsoleto, e não deve ser usado em toda chamada:

```
FWWebEx.TWebChannel.connect({ timeout: 5000, forceReconnect: true });

```

Sem essa opção, o bridge preserva a conexão existente ou aguarda o transporte que o preloader da plataforma já estiver estabelecendo.

Para diagnóstico no console do frame FWWebEx:

```js
window.twebchannel                         // provider efetivamente visível
FWWebEx.TWebChannel.getState()             // load, conexão e último erro
document.querySelectorAll(
    'script[data-fwwebex-twebchannel]'
)                                          // fontes tentadas/injetadas

```

Os eventos `FWWebEx:twebchannel:ready` e `FWWebEx:twebchannel:error` permitem instrumentar a conexão. Os códigos de erro distinguem falha de download, provider incompatível, dependência ausente, falha de conexão e timeout.
O [exemplo 023](https://www.google.com/search?q=src/fw.webex/tests/fw.webex.examples/023/README.md) demonstra o fluxo completo com `FWWebEx.RequestHandler`.

## 🧾 DataTable Form

`WebExDataTableForm` gera formulários de visualização/edição a partir da mesma configuração de campos usada por `WebExDataTable`.

Fluxo básico:

```xBase
oForm:=WebExDataTableForm():New("Editar usuario",jTableFields,"edit",{"ID"})
oForm:SetFormConfig(jFormConfig)
oForm:SetDataTableID("minha-tabela")
oForm:SetUpdateFunction("MinhaFuncaoJSDeUpdate")
oForm:LoadFromDataTableRow(jRowData)
oForm:BuildFormLayout(2)
cModalHTML:=oForm:RenderHTMLWithModal()

```

Exemplos:

* `u_FWWebExExample_028()` mostra o uso mínimo com modal `view`/`edit`.

* `u_FWWebExExample_029()` integra o formulário com uma `WebExDataTable` client-side.

## 🔡 ASCII Page Loader

`u_FWWebExExample_030()` demonstra um overlay de carregamento de página com `WebExAsciiLoader`, `FWWebEx.ready()` e liberação gradual do conteúdo.

## 📦 Como usar

1. Clone o repositório (`git clone https://github.com/DNATechByNaldoDJ/fw.webex.git`)

2. Compile no seu RPO Protheus (incluindo `include/` no path de includes e os resources de `src/resource/{js,css,img}/`).

   > **Importante (VS Code / TOTVS Language Server):** se `totvsLanguageServer.folder.enableExtensionsFilter` estiver ativo, adicione `".JS"`, `".CSS"`, `".SVG"` e `".PNG"` em `totvsLanguageServer.folder.extensionsAllowed` no `settings.json` para que os assets de `src/resource/` sejam compilados no RPO. Veja detalhes em [`src/resource/README.md`](src/resource/README.md).

3. Execute o menu central `u_FWWeb000()` (ou `u_FWWebExExample_000()`) para explorar todos os exemplos (`001` a `081`)

## 🤝 Quer contribuir?

Toda ajuda é bem-vinda! A ideia aqui é **evoluir juntos** como comunidade Protheus:

* Criar novos componentes (`fw.webex.form`, `fw.webex.chart`, etc.)

* Melhorar o renderizador

* Adicionar eventos dinâmicos

* Documentar com mais exemplos

## 🛠️ Como Participar

Contribuições são bem-vindas! Siga estas diretrizes para garantir a consistência do código:

Consulte o [guia de contribuição e publicação de versões](CONTRIBUTING.md) e as diretrizes técnicas em [AGENTS.pt-BR.md](https://www.google.com/search?q=AGENTS.pt-BR.md) / [AGENTS.md](AGENTS.md):
`main` é a única branch permanente, cada tarefa usa uma branch temporária integrada por PR, e as versões são publicadas por tags.

🧾 Estilo de Codificação

* Indentação: use 4 espaços por nível de indentação.

* Parênteses, chaves, colchetes: sempre com espaçamento correto e estilo claro.

* `return`: deve sempre iniciar na mesma coluna do nível atual (sem recuo adicional).

* Funções e procedures públicas: prefira `Function U_<nome>` e `Procedure U_<nome>` (evite `user procedure`).

* Nomes de métodos e variáveis: utilize nomes descritivos em inglês, com camelCase para métodos e prefixos tipados nas variáveis locais (`a`, `b`, `c`, `d`, `j`, `l`, `n`, `o`, `x`).

* Classes: o nome deve ser prefixado por `WebEx` e descrever a função do componente (ex.: `WebExForm`, `WebExTable`, `WebExMVCAdapter`).

* Fontes `.tlpp` e `.th`: mantenha estritamente em ASCII 7-bit puro e valide com `node scripts/check-fwwebex.mjs` antes de commitar.

🧪 Contribuindo com Novos Exemplos

* Consulte a [Filosofia do FWWebEx](docs/PHILOSOPHY.pt-BR.md) ([English](docs/PHILOSOPHY.md)), o [Catálogo Completo de Exemplos (000 a 081)](src/fw.webex/tests/fw.webex.examples/README.md), o [ROADMAP.md](ROADMAP.md) e a documentação de [FWWebEx TOTVS Features](src/fw.webex/contrib/fw.webex.totvs.features/README.md).

* Crie uma nova procedure `Procedure U_FWWebExExample_XXX()` onde `XXX` é o próximo número disponível.

* Armazene o exemplo em `src/fw.webex/tests/fw.webex.examples/XXX/` acompanhado de um `README.md` explicando o uso (validado por `node scripts/check-fwwebex.mjs`).

* Mantenha a estrutura padrão dos exemplos existentes: página HTML gerada via TL++, uso de objetos `WebEx*` e interface limpa e responsiva.

📎 Convenções de Commit

Utilizamos padrão Harbour: [How to Participate](https://www.google.com/search?q=https://github.com/naldodj/naldodj-harbour-core%23how-to-participate)

```
2025-07-01 HH:MM UTC seu_nome (contexto)
  + src/...      ; Adição
  - src/...      ; Remoção
  * src/...      ; Alteração
  ! src/...      ; Correção
  % src/...      ; Otimização

```

## ✨ Visão

> Acreditamos que dá pra evoluir mantendo o que o Protheus tem de melhor: a produtividade.
> O FWWebEx não substitui a plataforma oficial — ele soma ao ecossistema, usando o próprio Protheus para ir pra web **sem perder a alma ADVPL/TL++**.

## ⭐ Gostou do projeto? Deixa uma estrelinha(⭐) aí no topo! Isso ajuda muito!

### ✅ Configuration: `[FWWEBEX_<ENVIRONMENT>]` Section in `appserver.ini`

To enable integration with the FWWebEx REST services, create a section whose suffix is the exact environment returned by `GetEnvServer()`. For example, when `GetEnvServer()` returns `PROTHEUS`, use `[FWWEBEX_PROTHEUS]`:

```
[FWWEBEX_PROTHEUS]
RestURL=<e.g.:https://localhost:8091/app-root/>
OAuth2URL=<e.g.:https://localhost:8091/rest/tlpp/oauth2/token>
AppRootURI=<e.g.:https://localhost:8091/app-root/>
ClientID=<e.g.:000000>
ClientSecret=<e.g.:admin>
UserName=<e.g.:admin>
Password=<e.g.:admin>

```

⚠️ **Note:** `WebApp():GetAPPRoot()` and the authorization helpers read `FWWEBEX_` + `GetEnvServer()`, not a generic `[FWWEBEX]` section. If the suffix does not match, `AppRootURI` and the credentials are read as empty. An empty `AppRootURI` is normalized to `/`; the TWebChannel bridge therefore still tries the environment asset at the site root, where it may return 404 before the bridge proceeds to its remaining configured/CDN sources. `AppRootURI` is currently a manual setting; its automatic discovery remains a future improvement.

[História do FWWebEx](https://www.youtube.com/embed/kh3CIL0gkoA)

## 📄 Licença

[MIT](https://www.google.com/search?q=LICENSE)

## 💼 Suporte Corporativo & Consultoria Especializada

O **fw.webex** é mantido como uma ferramenta open-source para a comunidade. Se a sua empresa utiliza esta biblioteca ou opera em grande escala com **ERP TOTVS Protheus** e precisa de apoio especializado, a **DNA Tech** oferece serviços corporativos dedicados:

* **Sustentação N3 & Arquitetura:** Resolução de incidentes complexos em customizações legadas e suporte arquitetural de alto nível.

* **Tuning de Banco e Rotinas:** Otimização de consultas, redução de *locks* e melhoria de performance em rotinas críticas (SQL Server, Oracle, PostgreSQL).

* **Integrações REST & Modernização:** Construção de APIs seguras, automações e modernização de bases legadas para TL++.

* **Modelos de Contratação:** Pacotes mensais de horas dedicadas (retainer com SLA) ou projetos de escopo fechado.

Precisa de apoio técnico sênior para o seu time ou para o ecossistema Protheus da sua operação?

📫 **Entre em contato para demandas B2B / PJ:**

[Conectar no LinkedIn](https://www.linkedin.com/in/naldodj/) • [Enviar E-mail](mailto:marinaldo.jesus@gmail.com) • [Visitar BlackTDN](https://blacktdn.com.br)

<img width="1024" height="1024" alt="dna_tech_logo_black_panter" src="https://github.com/user-attachments/assets/9b39a407-31ca-4a86-a1df-f76790e2036a" />
