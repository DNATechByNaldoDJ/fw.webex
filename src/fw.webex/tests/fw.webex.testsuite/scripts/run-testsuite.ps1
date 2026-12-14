<#
.SYNOPSIS
    Orquestrador PowerShell completo da FWWebEx TestSuite (Node + Protheus CLI + Validador Python + Relatorios HTML/MD).

.DESCRIPTION
    Executa na sequencia:
      1) Analise estatica e testes JS (node scripts/check-fwwebex.mjs)
      2) Geracao e validacao headless no TOTVS Protheus (appserver.exe -run=U_FWWebExHtmlTestCli)
      3) Validacao profunda HTML5/DOM/JSON em Python (validate_html.py) lendo RootPath do appserver.ini
         + geracao automatica de relatorios consolidados (testsuite-report.html e testsuite-report.md)

.EXAMPLE
    .\run-testsuite.ps1 -UpdateSnapshots -SkipNode

.EXAMPLE
    .\run-testsuite.ps1 -CheckSnapshots -SkipNode -OpenReport

.EXAMPLE
    .\run-testsuite.ps1 -Suite Enterprise -Theme DARK -SkipNode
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
    [switch]$SkipNode,
    [switch]$SkipProtheus,
    [switch]$SkipPython,
    [switch]$UpdateSnapshots,
    [switch]$CheckSnapshots,
    [switch]$NoA11y,
    [switch]$NoReport,
    [switch]$OpenReport,
    [bool]$Strict = $true
)

$ErrorActionPreference = "Stop"
$FWWebExVersion   = "2026.12.14-fase21.2.5"
$TestSuiteVersion = "1.7.8"
Write-Host "FWWebEx TestSuite Runner v$TestSuiteVersion (FWWebEx $FWWebExVersion)" -ForegroundColor Cyan

$ScriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$SuiteRoot = Split-Path -Parent $ScriptDir
$RepoRoot  = (Resolve-Path (Join-Path $ScriptDir "..\..\..\..\..")).Path
$Validator = Join-Path $ScriptDir "validate_html.py"
$NodeCheck = Join-Path $RepoRoot "scripts\check-fwwebex.mjs"
$ReportDir  = Join-Path $SuiteRoot "reports"
$ReportHtml = Join-Path $ReportDir "testsuite-report.html"
$ReportMd   = Join-Path $ReportDir "testsuite-report.md"

# Remove relatorios previos para impedir falso-positivo caso a execucao atual falhe
if (-not $NoReport) {
    $removedStale = @()
    foreach ($staleFile in @($ReportHtml, $ReportMd)) {
        if (Test-Path $staleFile) {
            Remove-Item -Path $staleFile -Force -ErrorAction SilentlyContinue
            $removedStale += (Split-Path -Leaf $staleFile)
        }
    }
    if ($removedStale.Count -gt 0) {
        Write-Host ("Limpeza previa de relatorios anteriores: " + ($removedStale -join ", ")) -ForegroundColor DarkGray
    }
}

if ([string]::IsNullOrWhiteSpace($Ini)) {
    $AppDir = Split-Path -Parent $AppServer
    $Ini = Join-Path $AppDir "appserver.ini"
}

function Write-Step([string]$Title) {
    Write-Host ""
    Write-Host "======================================================================" -ForegroundColor Cyan
    Write-Host " $Title" -ForegroundColor Cyan
    Write-Host "======================================================================" -ForegroundColor Cyan
}

$swTotal = [System.Diagnostics.Stopwatch]::StartNew()
$failedSteps = @()
$totalSteps = 0
if (-not $SkipNode)     { $totalSteps++ }
if (-not $SkipProtheus) { $totalSteps++ }
if (-not $SkipPython)   { $totalSteps++ }
$curStep = 0

# ----------------------------------------------------------------------
# 1) Node Static Audit + Runtime Unit Tests
# ----------------------------------------------------------------------
if (-not $SkipNode) {
    $curStep++
    Write-Step "[$curStep/$totalSteps] FWWebEx Static Checks & Node Runtime Tests"
    if (-not (Test-Path $NodeCheck)) {
        Write-Warning "Arquivo nao encontrado: $NodeCheck (pulando etapa Node)."
    } else {
        Push-Location $RepoRoot
        try {
            & $NodeExe $NodeCheck
            if ($LASTEXITCODE -ne 0) {
                $failedSteps += "NodeCheck (exit=$LASTEXITCODE)"
                Write-Host "[FAIL] Etapa $curStep (Node) falhou com codigo $LASTEXITCODE." -ForegroundColor Red
            } else {
                Write-Host "[PASS] Etapa $curStep (Node) concluida com sucesso." -ForegroundColor Green
            }
        } finally {
            Pop-Location
        }
    }
}

# ----------------------------------------------------------------------
# 2) Protheus Headless CLI (appserver.exe -run=U_FWWebExHtmlTestCli)
# ----------------------------------------------------------------------
if (-not $SkipProtheus) {
    $curStep++
    Write-Step "[$curStep/$totalSteps] Protheus Headless CLI (U_FWWebExHtmlTestCli)"
    if (-not (Test-Path $AppServer)) {
        Write-Host "[FAIL] AppServer nao encontrado: $AppServer" -ForegroundColor Red
        exit 2
    }

    $cliArgs = @(
        "-env=$Env",
        "-run=U_FWWebExHtmlTestCli",
        "--emp=$Emp",
        "--fil=$Fil",
        "--out=$Out"
    )
    if ($NoEnv) { $cliArgs += "--noenv" }
    if (-not [string]::IsNullOrWhiteSpace($Suite)) { $cliArgs += "--suite=$Suite" }
    if (-not [string]::IsNullOrWhiteSpace($Theme)) { $cliArgs += "--theme=$Theme" }

    $escapedArgs = ($cliArgs | ForEach-Object {
        if ($_ -match '\s') { '"' + ($_ -replace '"', '\"') + '"' } else { $_ }
    }) -join ' '
    Write-Host "Executando: $AppServer $escapedArgs" -ForegroundColor DarkGray
    $AppDir = Split-Path -Parent $AppServer
    Push-Location $AppDir
    try {
        $allLines      = New-Object System.Collections.Generic.List[string]
        $protheusExit  = 0
        $expectedCases = if ([string]::IsNullOrWhiteSpace($Suite) -and [string]::IsNullOrWhiteSpace($Theme)) { 67 } else { 0 }

        $protheusElapsed = Measure-Command {
            $psi = New-Object System.Diagnostics.ProcessStartInfo
            $psi.FileName               = $AppServer
            $psi.Arguments              = $escapedArgs
            $psi.WorkingDirectory       = $AppDir
            $psi.UseShellExecute        = $false
            $psi.RedirectStandardOutput = $true
            $psi.RedirectStandardError  = $true
            $psi.CreateNoWindow         = $true

            $proc = New-Object System.Diagnostics.Process
            $proc.StartInfo = $psi

            $swStep    = [System.Diagnostics.Stopwatch]::StartNew()
            $spinner   = @("|", "/", "-", "\")
            $spinIdx   = 0
            $doneCases = 0
            $lastCase  = "Executando suite de testes..."

            [void]$proc.Start()
            # Leitura via ReadLineAsync() na thread principal (100% seguro em pwsh 7 e PowerShell 5.1, sem ThreadPool ScriptBlock)
            $outTask = $proc.StandardOutput.ReadLineAsync()
            $errTask = $proc.StandardError.ReadLineAsync()

            try {
                while ((-not $proc.HasExited) -or ($null -ne $outTask) -or ($null -ne $errTask)) {
                    $gotLine = $false

                    while ($null -ne $outTask -and $outTask.IsCompleted) {
                        $line = $outTask.GetAwaiter().GetResult()
                        if ($null -ne $line) {
                            $gotLine = $true
                            $allLines.Add($line)
                            Write-Host $line
                            if ($line -match 'FWWebEx HTML check\s+([^\s:]+):\s*(PASS|FAIL)') {
                                $doneCases++
                                $lastCase = "$($Matches[1]) [$($Matches[2])]"
                            } elseif ($line -match 'FWWebEx HTML env=') {
                                $lastCase = "Executando suite de testes..."
                            }
                            $outTask = $proc.StandardOutput.ReadLineAsync()
                        } else {
                            $outTask = $null
                        }
                    }

                    while ($null -ne $errTask -and $errTask.IsCompleted) {
                        $eline = $errTask.GetAwaiter().GetResult()
                        if ($null -ne $eline) {
                            $gotLine = $true
                            $allLines.Add($eline)
                            Write-Host $eline
                            $errTask = $proc.StandardError.ReadLineAsync()
                        } else {
                            $errTask = $null
                        }
                    }

                    $elStr = "{0:mm\:ss}" -f $swStep.Elapsed
                    $ch    = $spinner[$spinIdx % $spinner.Length]
                    $spinIdx++

                    if ($expectedCases -gt 0 -and $doneCases -gt 0) {
                        $pct = [Math]::Min(99, [int][Math]::Floor(($doneCases / [double]$expectedCases) * 100))
                        $status = "[$ch] $elStr | $doneCases/$expectedCases casos | $lastCase"
                        Write-Progress -Id 1 -Activity "Protheus Headless CLI (U_FWWebExHtmlTestCli)" -Status $status -PercentComplete $pct
                    } else {
                        $pulse = (($spinIdx * 2) % 90) + 5
                        $status = "[$ch] $elStr | $lastCase"
                        Write-Progress -Id 1 -Activity "Protheus Headless CLI (U_FWWebExHtmlTestCli)" -Status $status -PercentComplete $pulse
                    }

                    if (-not $gotLine -and ((-not $proc.HasExited) -or ($null -ne $outTask) -or ($null -ne $errTask))) {
                        Start-Sleep -Milliseconds 500
                    }
                }
                $proc.WaitForExit()
                $protheusExit = $proc.ExitCode
            } finally {
                Write-Progress -Id 1 -Activity "Protheus Headless CLI (U_FWWebExHtmlTestCli)" -Completed
                $proc.Dispose()
            }
        }

        Write-Host ("Tempo Protheus CLI (Measure-Command): {0:N2}s ({1:hh\:mm\:ss\.fff})" -f $protheusElapsed.TotalSeconds, $protheusElapsed) -ForegroundColor Cyan

        $joined = ($allLines -join "`n")
        if ($joined -match "FWWebEx HTML Protheus FAIL" -or $joined -match "THREAD ERROR") {
            $failedSteps += "ProtheusCLI (exit=$protheusExit)"
            Write-Host "[FAIL] Etapa $curStep (Protheus CLI) reportou falhas." -ForegroundColor Red
        } elseif ($joined -match "FWWebEx HTML Protheus OK") {
            Write-Host "[PASS] Etapa $curStep (Protheus CLI) concluida com sucesso." -ForegroundColor Green
        } else {
            $failedSteps += "ProtheusCLI (no OK marker)"
            Write-Host "[FAIL] Etapa $curStep (Protheus CLI) nao retornou marcador OK." -ForegroundColor Red
        }
    } finally {
        Pop-Location
    }
}

# ----------------------------------------------------------------------
# 3) Python HTML5 / DOM / JSON Validator (RootPath via appserver.ini)
# ----------------------------------------------------------------------
if (-not $SkipPython) {
    $curStep++
    Write-Step "[$curStep/$totalSteps] Python HTML5 / DOM / JSON Validator (validate_html.py)"
    if (-not (Test-Path $Validator)) {
        Write-Host "[FAIL] Validador Python nao encontrado: $Validator" -ForegroundColor Red
        exit 2
    }
    if (-not (Test-Path $Ini)) {
        Write-Host "[FAIL] appserver.ini nao encontrado: $Ini" -ForegroundColor Red
        exit 2
    }

    $pyArgs = @(
        $Validator,
        "--ini", $Ini,
        "--env", $Env,
        "--out", $Out
    )
    if ($Strict) { $pyArgs += "--strict" }
    if ($NoA11y) { $pyArgs += "--no-a11y" }
    if ($UpdateSnapshots) { $pyArgs += "--update-snapshots" }
    if ($CheckSnapshots) { $pyArgs += "--check-snapshots" }
    if (-not $NoReport) { $pyArgs += @("--report-dir", $ReportDir) }
    foreach ($extFail in $failedSteps) {
        $pyArgs += @("--external-failure", $extFail)
    }

    Write-Host "Executando: $PythonExe $($pyArgs -join ' ')" -ForegroundColor DarkGray
    & $PythonExe @pyArgs
    if ($LASTEXITCODE -ne 0) {
        $failedSteps += "PythonValidator (exit=$LASTEXITCODE)"
        Write-Host "[FAIL] Etapa $curStep (Python Validator) falhou com codigo $LASTEXITCODE." -ForegroundColor Red
    } else {
        Write-Host "[PASS] Etapa $curStep (Python Validator) concluida com sucesso." -ForegroundColor Green
    }
}

$swTotal.Stop()
if ((-not $SkipPython) -and (-not $NoReport) -and $OpenReport -and (Test-Path $ReportHtml)) {
    Start-Process $ReportHtml
}

Write-Host ""
Write-Host "======================================================================" -ForegroundColor Cyan
if ($failedSteps.Count -eq 0) {
    Write-Host (" FWWebEx TestSuite ALL GREEN in {0:N1}s" -f $swTotal.Elapsed.TotalSeconds) -ForegroundColor Green
    Write-Host "======================================================================" -ForegroundColor Cyan
    exit 0
} else {
    Write-Host (" FWWebEx TestSuite FAILED ({0}) in {1:N1}s" -f ($failedSteps -join ", "), $swTotal.Elapsed.TotalSeconds) -ForegroundColor Red
    Write-Host "======================================================================" -ForegroundColor Cyan
    exit 1
}
