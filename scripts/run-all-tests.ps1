<#
.SYNOPSIS
    Executor unificado de todos os testes da FWWebEx (Node.js + Protheus CLI + Validador Python).

.DESCRIPTION
    Centraliza em um unico comando toda a rotina de validacao da FWWebEx:
      1) Suites Node.js de contrato/runtime:
         - src/fw.webex/tests/fw.webex.testsuite/tests/enterprise-runtime.test.mjs
         - src/fw.webex/contrib/fw.webex.totvs.features/tests/browse-runtime.test.mjs
         - src/fw.webex/core/tests/twebchannel-bridge.test.mjs
         - src/fw.webex/tests/fw.webex.examples/037/tests/cep-return.test.mjs
      2) (Opcional: -StaticChecks) Auditoria estatica (scripts/check-fwwebex.mjs)
      3) (Opcional: -UpdateSnapshots) Protheus CLI + Python Validator atualizando snapshots
      4) Protheus CLI + Python Validator validando snapshots (-CheckSnapshots)

.EXAMPLE
    # Execucao padrao: todos os testes Node.js + TestSuite Protheus/Python (-CheckSnapshots)
    pwsh -ExecutionPolicy Bypass -File .\scripts\run-all-tests.ps1

.EXAMPLE
    # Fluxo completo de release: atualiza snapshots, valida snapshots, abre relatorio e roda todo Node.js
    pwsh -ExecutionPolicy Bypass -File .\scripts\run-all-tests.ps1 -UpdateSnapshots -OpenReport

.EXAMPLE
    # Execucao rapida apenas das suites Node.js (~2s)
    pwsh -ExecutionPolicy Bypass -File .\scripts\run-all-tests.ps1 -NodeOnly
#>

[CmdletBinding()]
param(
    [string]$AppServer = "C:\totvs\protheus1212410\protheus\bin\appserver_hbbridge\appserver.exe",
    [string]$Ini = "",
    [string]$Env = "PROTHEUS",
    [string]$Emp = "99",
    [string]$Fil = "01",
    [string]$Out = "\fwwebex\testsuite\",
    [string]$Suite = "",
    [string]$Theme = "",
    [string]$PythonExe = "python",
    [string]$NodeExe = "node",
    [switch]$NoEnv,
    [switch]$NoA11y,
    [switch]$NoReport,
    [switch]$OpenReport,
    [switch]$UpdateSnapshots,
    [switch]$DoubleProtheusPass,
    [switch]$NodeOnly,
    [switch]$SkipNode,
    [switch]$StaticChecks,
    [switch]$StopOnFirstError
)

$ErrorActionPreference = "Stop"

$ScriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$RepoRoot  = (Resolve-Path (Join-Path $ScriptDir "..")).Path
$RunSuite  = Join-Path $RepoRoot "src\fw.webex\tests\fw.webex.testsuite\scripts\run-testsuite.ps1"
$NodeCheck = Join-Path $RepoRoot "scripts\check-fwwebex.mjs"

$NodeSuites = @(
    "src\fw.webex\tests\fw.webex.testsuite\tests\enterprise-runtime.test.mjs",
    "src\fw.webex\contrib\fw.webex.totvs.features\tests\browse-runtime.test.mjs",
    "src\fw.webex\core\tests\twebchannel-bridge.test.mjs",
    "src\fw.webex\tests\fw.webex.examples\037\tests\cep-return.test.mjs"
)

$results = New-Object System.Collections.Generic.List[object]
$swAll   = [System.Diagnostics.Stopwatch]::StartNew()

function Write-Banner([string]$Title) {
    Write-Host ""
    Write-Host "======================================================================" -ForegroundColor Cyan
    Write-Host " $Title" -ForegroundColor Cyan
    Write-Host "======================================================================" -ForegroundColor Cyan
}

function Invoke-Step {
    param(
        [string]$Name,
        [scriptblock]$Action
    )
    Write-Banner $Name
    $sw = [System.Diagnostics.Stopwatch]::StartNew()
    $exitCode = 0
    try {
        & $Action
        if ($null -ne $LASTEXITCODE) {
            $exitCode = [int]$LASTEXITCODE
        }
    } catch {
        Write-Host "[ERROR] $($_.Exception.Message)" -ForegroundColor Red
        $exitCode = 1
    }
    $sw.Stop()

    $status = if ($exitCode -eq 0) { "PASS" } else { "FAIL" }
    $color  = if ($exitCode -eq 0) { "Green" } else { "Red" }
    Write-Host ("[{0}] {1} ({2:N2}s)" -f $status, $Name, $sw.Elapsed.TotalSeconds) -ForegroundColor $color

    $results.Add([PSCustomObject]@{
        Step     = $Name
        Status   = $status
        ExitCode = $exitCode
        Seconds  = [Math]::Round($sw.Elapsed.TotalSeconds, 2)
    })

    if ($exitCode -ne 0 -and $StopOnFirstError) {
        throw "Execucao interrompida por -StopOnFirstError na etapa: $Name"
    }
}

function New-SuiteArgs {
    param(
        [switch]$DoUpdate,
        [switch]$DoCheck,
        [switch]$DoOpenReport,
        [switch]$DoSkipProtheus
    )
    $argsList = @(
        "-ExecutionPolicy", "Bypass",
        "-File", $RunSuite,
        "-AppServer", $AppServer,
        "-Env", $Env,
        "-Emp", $Emp,
        "-Fil", $Fil,
        "-Out", $Out,
        "-PythonExe", $PythonExe,
        "-NodeExe", $NodeExe,
        "-SkipNode"
    )
    if (-not [string]::IsNullOrWhiteSpace($Ini))   { $argsList += @("-Ini", $Ini) }
    if (-not [string]::IsNullOrWhiteSpace($Suite)) { $argsList += @("-Suite", $Suite) }
    if (-not [string]::IsNullOrWhiteSpace($Theme)) { $argsList += @("-Theme", $Theme) }
    if ($NoEnv)          { $argsList += "-NoEnv" }
    if ($NoA11y)         { $argsList += "-NoA11y" }
    if ($NoReport)       { $argsList += "-NoReport" }
    if ($DoUpdate)       { $argsList += "-UpdateSnapshots" }
    if ($DoCheck)        { $argsList += "-CheckSnapshots" }
    if ($DoOpenReport)   { $argsList += "-OpenReport" }
    if ($DoSkipProtheus) { $argsList += "-SkipProtheus" }
    return ,$argsList
}

Write-Host "FWWebEx Unified Test Runner" -ForegroundColor Cyan
Write-Host "RepoRoot: $RepoRoot" -ForegroundColor DarkGray

$pwshExe = (Get-Process -Id $PID).Path
if ([string]::IsNullOrWhiteSpace($pwshExe)) {
    $pwshExe = "pwsh"
}

try {
    # ------------------------------------------------------------------
    # 1) Protheus CLI + Python HTML5/DOM/JSON Validator
    # ------------------------------------------------------------------
    if (-not $NodeOnly) {
        if (-not (Test-Path $RunSuite)) {
            throw "Script nao encontrado: $RunSuite"
        }

        if ($UpdateSnapshots) {
            Invoke-Step -Name "TestSuite (Protheus + Python: UpdateSnapshots)" -Action {
                $suiteArgs = New-SuiteArgs -DoUpdate
                & $pwshExe @suiteArgs
            }

            # Na validacao imediatamente apos -UpdateSnapshots, reaproveita o HTML ja gerado
            # a menos que -DoubleProtheusPass seja explicitamente informado.
            $skipSecondProtheus = -not $DoubleProtheusPass
            $checkLabel = if ($skipSecondProtheus) {
                "TestSuite (Python: CheckSnapshots)"
            } else {
                "TestSuite (Protheus + Python: CheckSnapshots)"
            }
            Invoke-Step -Name $checkLabel -Action {
                $suiteArgs = New-SuiteArgs -DoCheck -DoOpenReport:$OpenReport -DoSkipProtheus:$skipSecondProtheus
                & $pwshExe @suiteArgs
            }
        } else {
            Invoke-Step -Name "TestSuite (Protheus + Python: CheckSnapshots)" -Action {
                $suiteArgs = New-SuiteArgs -DoCheck -DoOpenReport:$OpenReport
                & $pwshExe @suiteArgs
            }
        }
    }

    # ------------------------------------------------------------------
    # 2) Auditoria Estatica Opcional (check-fwwebex.mjs)
    # ------------------------------------------------------------------
    if ($StaticChecks -and (-not $SkipNode)) {
        Invoke-Step -Name "Node Static Audit (scripts/check-fwwebex.mjs)" -Action {
            Push-Location $RepoRoot
            try {
                & $NodeExe $NodeCheck
            } finally {
                Pop-Location
            }
        }
    }

    # ------------------------------------------------------------------
    # 3) Suites Node.js de Runtime e Contrato
    # ------------------------------------------------------------------
    if (-not $SkipNode) {
        Push-Location $RepoRoot
        try {
            foreach ($relSuite in $NodeSuites) {
                $fullSuite = Join-Path $RepoRoot $relSuite
                if (-not (Test-Path $fullSuite)) {
                    Write-Warning "Suite Node nao encontrada (pulando): $relSuite"
                    continue
                }
                $leaf = Split-Path -Leaf $relSuite
                Invoke-Step -Name "Node Test ($leaf)" -Action {
                    & $NodeExe "--test" $fullSuite
                }
            }
        } finally {
            Pop-Location
        }
    }
} catch {
    Write-Host ""
    Write-Host "[ABORTED] $($_.Exception.Message)" -ForegroundColor Red
}

$swAll.Stop()
$failed = @($results | Where-Object { $_.Status -ne "PASS" })

Write-Host ""
Write-Host "======================================================================" -ForegroundColor Cyan
Write-Host " RESUMO CONSOLIDADO - FWWebEx Unified Test Runner" -ForegroundColor Cyan
Write-Host "======================================================================" -ForegroundColor Cyan
$results | Format-Table -AutoSize Step, Status, ExitCode, Seconds

if ($failed.Count -eq 0 -and $results.Count -gt 0) {
    Write-Host ("ALL GREEN: {0}/{0} etapas aprovadas em {1:N1}s" -f $results.Count, $swAll.Elapsed.TotalSeconds) -ForegroundColor Green
    exit 0
} else {
    Write-Host ("FAILED: {0} de {1} etapas falharam em {2:N1}s" -f $failed.Count, $results.Count, $swAll.Elapsed.TotalSeconds) -ForegroundColor Red
    exit 1
}
