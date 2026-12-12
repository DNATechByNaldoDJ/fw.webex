# Resources RPO do FWWebEx (`src/resource/`)

Esta pasta concentra os assets externos (JavaScript, CSS e imagens) compilados como **resources no RPO** e carregados em tempo de execução via `GetApoRes(...)` através do contrato polimórfico da classe base `WebExControl`.

## Estrutura de Pastas

```text
src/resource/
  ├── css/   # Folhas de estilo dos componentes (ex.: fw.webex.dashboard.css)
  ├── img/   # Imagens e SVGs (ex.: fwwebex_report_logo.png, fwwebex_loading_lockup.svg)
  └── js/    # Runtimes JavaScript dos componentes (ex.: fw.webex.dashboard.js)
```

> **Nota Protheus:** `GetApoRes("<nome_arquivo>")` resolve o resource pelo **nome do arquivo** no RPO, independentemente da subpasta onde ele está organizado no repositório.

## Configuração Obrigatória no VS Code (TOTVS Language Server)

Por padrão, quando a opção **`Totvs Language Server > Folder: Enable Extensions Filter`** (`totvsLanguageServer.folder.enableExtensionsFilter`) está habilitada no VS Code, o compilador ignora extensões que não estejam listadas em **`totvsLanguageServer.folder.extensionsAllowed`** — em especial `.CSS` (e, dependendo da configuração local, `.JS` e `.SVG`).

Para garantir que **todos** os resources de `src/resource/` sejam compilados no RPO ao compilar a pasta do projeto, abra o seu `settings.json` (Usuário ou Workspace) e inclua `.JS`, `.CSS`, `.SVG` e `.PNG` na lista `totvsLanguageServer.folder.extensionsAllowed`:

```json
{
    "totvsLanguageServer.folder.enableExtensionsFilter": true,
    "totvsLanguageServer.folder.extensionsAllowed": [
        ".PRW",
        ".PRX",
        ".PPX",
        ".PPP",
        ".TLPP",
        ".APW",
        ".APH",
        ".APL",
        ".AHU",
        ".TRES",
        ".PNG",
        ".BMP",
        ".SVG",
        ".RES",
        ".4GL",
        ".PER",
        ".JS",
        ".CSS"
    ]
}
```

## Contrato Polimórfico (`WebExControl`)

Todo componente FWWebEx herda de `WebExControl` os seguintes métodos para gerenciamento e validação de resources RPO:

- `GetRequiredResources() as array`: retorna `{}` por padrão; componentes com assets externos sobrescrevem este método retornando os nomes dos arquivos (ex.: `{"fw.webex.dashboard.js","fw.webex.dashboard.css"}`).
- `HasRequiredResources() as logical`: indica se o componente declara resources obrigatórios.
- `GetResourceContent(cResName as character) as character`: carrega o resource via `GetApoRes()` com cache `static` em memória.
- `GetMissingResources() as array`: retorna apenas os resources declarados que não foram encontrados no RPO.
- `HasCompiledResources() as logical`: retorna `.T.` quando todos os resources obrigatórios estão compilados no RPO (ou quando o componente não declara assets externos).

## Validação Automática nos Testes

- **Repositório (Node):** `node scripts/check-fwwebex.mjs` verifica automaticamente (regra 4.6) que todo arquivo declarado em `GetRequiredResources()` existe fisicamente em `src/resource/`.
- **RPO (Protheus CLI):** a TestSuite (`Enterprise.WebExDashboardResources`) valida via `GetMissingResources()` / `HasCompiledResources()` se cada resource foi realmente compilado no RPO.
