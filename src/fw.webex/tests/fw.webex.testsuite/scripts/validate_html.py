#!/usr/bin/env python3
"""
FWWebEx HTML Validator (CLI Headless Companion)
------------------------------------------------
Valida os arquivos .html e o manifest.json gerados por U_FWWebExHtmlTestCli
no RootPath do servidor TOTVS Protheus (criado via FWMakeDir).

Recursos:
  - Parser HTML5/DOM (balanceamento de tags, fechamentos orfaos, IDs unicos)
  - Validacao de JSON embutido em FWWebEx.*.mount({...})
  - Auditoria de acessibilidade basica e contraste por tema (Dark / Light / SUNSET)
  - Regressao estrutural via snapshots normalizados (--update-snapshots / --check-snapshots)
  - Resolucao automatica de RootPath via appserver.ini (--ini --env --out)
"""

import argparse
import hashlib
import html as html_lib
from datetime import datetime
import json
import re
import sys
from html.parser import HTMLParser
from pathlib import Path

FWWEBEX_VERSION = "2026.12.26-fase22.2"
TESTSUITE_VERSION = "1.8.10"
FORBIDDEN_TOKENS = ("totvstec.js", "fwprotheus.js")

VOID_TAGS = {
    "area", "base", "br", "col", "embed", "hr", "img", "input",
    "link", "meta", "param", "source", "track", "wbr",
}


def read_rootpath_from_ini(ini_path: Path, env_name: str) -> str:
    """Le RootPath da secao [env_name] de um appserver.ini do Protheus (tolerante a ; # e ==)."""
    if not ini_path.is_file():
        raise FileNotFoundError(f"appserver.ini nao encontrado: {ini_path}")

    target_section = env_name.strip().lower()
    in_section = False
    for raw_line in ini_path.read_text(encoding="utf-8", errors="replace").splitlines():
        line = raw_line.strip()
        if not line or line.startswith(";") or line.startswith("#"):
            continue
        if line.startswith("[") and "]" in line:
            sec = line[1 : line.index("]")].strip().lower()
            in_section = (sec == target_section)
            continue
        if in_section and "=" in line:
            key, val = line.split("=", 1)
            if key.strip().lower() == "rootpath":
                return val.strip().strip('"').strip("'")

    raise ValueError(f"Chave RootPath nao encontrada na secao [{env_name}] de {ini_path}")


def resolve_target_dir(directory: str | None, ini_file: str | None, env_name: str, out_sub: str) -> Path:
    if directory:
        return Path(directory)
    if ini_file:
        root_path = read_rootpath_from_ini(Path(ini_file), env_name)
        rel = out_sub.strip().lstrip("\\/").replace("\\", "/")
        return Path(root_path) / rel if rel else Path(root_path)
    raise ValueError("Informe o diretorio de saida ou --ini <caminho_do_appserver.ini>.")


class DOMValidator(HTMLParser):
    """Parser HTML5 baseado na stdlib para validar DOM, IDs unicos e acessibilidade."""

    def __init__(self, check_a11y: bool = True) -> None:
        super().__init__(convert_charrefs=False)
        self.check_a11y = check_a11y
        self.stack: list[tuple[str, int]] = []
        self.errors: list[str] = []
        self.a11y_warnings: list[str] = []
        self.ids: dict[str, int] = {}
        self.duplicate_ids: list[str] = []
        self.in_raw_tag: str | None = None
        self.tag_count = 0
        self.script_count = 0
        self.html_attrs: dict[str, str] = {}
        self._btn_stack: list[dict] = []

    def handle_starttag(self, tag: str, attrs: list[tuple[str, str | None]]) -> None:
        t = tag.lower()
        attr_map = {k.lower(): (v or "") for k, v in attrs}
        self.tag_count += 1
        if t == "script":
            self.script_count += 1
        if t == "html":
            self.html_attrs = attr_map
        if t in ("script", "style"):
            self.in_raw_tag = t
        if self.in_raw_tag is None or t in ("script", "style"):
            id_val = attr_map.get("id", "")
            if id_val:
                if id_val in self.ids:
                    if id_val not in self.duplicate_ids:
                        self.duplicate_ids.append(id_val)
                else:
                    self.ids[id_val] = self.getpos()[0]

        if self.check_a11y and self.in_raw_tag is None:
            if t == "img" and "alt" not in attr_map:
                self.a11y_warnings.append(f"<img> sem atributo alt na linha {self.getpos()[0]}")
            if t == "button":
                self._btn_stack.append({
                    "line": self.getpos()[0],
                    "has_label": bool(attr_map.get("aria-label") or attr_map.get("title")),
                    "text": "",
                })

        if t not in VOID_TAGS:
            self.stack.append((t, self.getpos()[0]))

    def handle_startendtag(self, tag: str, attrs: list[tuple[str, str | None]]) -> None:
        t = tag.lower()
        attr_map = {k.lower(): (v or "") for k, v in attrs}
        self.tag_count += 1
        if self.in_raw_tag is None:
            id_val = attr_map.get("id", "")
            if id_val:
                if id_val in self.ids:
                    if id_val not in self.duplicate_ids:
                        self.duplicate_ids.append(id_val)
                else:
                    self.ids[id_val] = self.getpos()[0]
            if self.check_a11y and t == "img" and "alt" not in attr_map:
                self.a11y_warnings.append(f"<img> sem atributo alt na linha {self.getpos()[0]}")

    def handle_data(self, data: str) -> None:
        if self._btn_stack and self.in_raw_tag is None:
            self._btn_stack[-1]["text"] += data.strip()

    def handle_endtag(self, tag: str) -> None:
        t = tag.lower()
        if t == self.in_raw_tag:
            self.in_raw_tag = None
        if t == "button" and self._btn_stack:
            btn = self._btn_stack.pop()
            if self.check_a11y and not btn["has_label"] and not btn["text"]:
                self.a11y_warnings.append(f"<button> sem texto nem aria-label na linha {btn['line']}")
        if t in VOID_TAGS:
            return
        if not self.stack:
            self.errors.append(f"Fechamento orfao </{t}> na linha {self.getpos()[0]}")
            return
        top_tag, top_line = self.stack[-1]
        if top_tag == t:
            self.stack.pop()
        else:
            names = [s[0] for s in self.stack]
            if t in names:
                while self.stack and self.stack[-1][0] != t:
                    unclosed, uline = self.stack.pop()
                    self.errors.append(f"Tag <{unclosed}> (linha {uline}) nao fechada antes de </{t}>")
                if self.stack:
                    self.stack.pop()
            else:
                self.errors.append(
                    f"Fechamento inesperado </{t}> na linha {self.getpos()[0]} (esperado </{top_tag}> aberto na linha {top_line})"
                )

    def finalize(self) -> None:
        for unclosed, uline in reversed(self.stack):
            self.errors.append(f"Tag <{unclosed}> aberta na linha {uline} sem fechamento")
        if self.duplicate_ids:
            self.errors.append(f"IDs duplicados: {', '.join(self.duplicate_ids[:10])}")


def extract_mount_jsons(html_text: str) -> list[tuple[str, str]]:
    """Extrai objetos JSON passados para FWWebEx.*.mount({...})."""
    found: list[tuple[str, str]] = []
    for m in re.finditer(r"(FWWebEx\.[A-Za-z0-9_]+\.mount\s*\()\s*\{", html_text):
        marker = m.group(1)
        start = m.end() - 1
        depth = 0
        in_str = False
        esc = False
        for i in range(start, len(html_text)):
            ch = html_text[i]
            if in_str:
                if esc:
                    esc = False
                elif ch == "\\":
                    esc = True
                elif ch == '"':
                    in_str = False
            else:
                if ch == '"':
                    in_str = True
                elif ch == "{":
                    depth += 1
                elif ch == "}":
                    depth -= 1
                    if depth == 0:
                        found.append((marker, html_text[start : i + 1]))
                        break
    return found


def check_theme_and_contrast(file_name: str, text: str, html_attrs: dict[str, str]) -> list[str]:
    """Valida regras de tema e contraste em paginas completas e componentes tematicos."""
    errs: list[str] = []
    fn = file_name.lower()

    if fn == "themes_fullpagedark.html":
        if html_attrs.get("data-bs-theme", "").lower() != "dark":
            errs.append('ThemeDark: tag <html> deve possuir data-bs-theme="dark"')
        if '[data-bs-theme="dark"] .fwwebex-groupgrid' not in text:
            errs.append("ThemeDark: ausente override [data-bs-theme=\"dark\"] .fwwebex-groupgrid")
        if '[data-bs-theme="dark"] #fwwebex_gg_detail_modal .modal-title' not in text:
            errs.append("ThemeDark: ausente contraste de titulo no modal de detalhes")
        if ".fwwebex-groupgrid .card-header h6" not in text:
            errs.append("ThemeDark: ausente contraste de .card-header h6")

    elif fn == "themes_fullpagelight.html":
        if html_attrs.get("data-bs-theme", "").lower() == "dark":
            errs.append('ThemeLight: tag <html> nao deve possuir data-bs-theme="dark"')
        if "--fwwebex-gg-accent" not in text:
            errs.append("ThemeLight: token --fwwebex-gg-accent ausente")

    elif fn == "themes_fullpagesunset.html":
        if "--totvs-red" not in text or "var(--totvs-red" not in text:
            errs.append("ThemeSunset: token --totvs-red nao propagado para o componente")

    return errs


def normalize_for_snapshot(text: str) -> str:
    """Normaliza IDs dinamicos, UUIDs e timestamps para hash deterministico de regressao."""
    norm = text.replace("\r\n", "\n")
    norm = re.sub(r"webex_[0-9a-fA-F]{6,32}", "webex___ID__", norm)
    norm = re.sub(r"FWWebExReport_[0-9a-fA-F-]{8,36}", "FWWebExReport___UUID__", norm)
    norm = re.sub(r"[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}", "__UUID__", norm)
    norm = re.sub(r"\b20\d{6}[T/]\d{2}:\d{2}:\d{2}\b", "__TS__", norm)
    norm = re.sub(r"\b\d{2}/\d{2}/20\d{2}\b", "__DATE__", norm)
    norm = re.sub(r"\b\d{2}:\d{2}:\d{2}\b", "__TIME__", norm)
    norm = re.sub(r"fwwebex_[a-z0-9_]+_[0-9a-fA-F]{6,}", "fwwebex___ASSET__", norm)
    return norm


def build_snapshot_entry(text: str, parser: DOMValidator, mount_count: int) -> dict:
    norm = normalize_for_snapshot(text)
    return {
        "sha256": hashlib.sha256(norm.encode("utf-8")).hexdigest()[:16],
        "tagCount": parser.tag_count,
        "idCount": len(parser.ids),
        "scriptCount": parser.script_count,
        "mountCount": mount_count,
    }


def validate_html_file(path: Path, check_a11y: bool = True) -> tuple[list[str], list[str], dict]:
    errors: list[str] = []
    text = path.read_text(encoding="utf-8", errors="replace")
    if not text.strip():
        return ["Arquivo HTML vazio"], [], {}

    for token in FORBIDDEN_TOKENS:
        if re.search(rf"<script[^>]+src=[\"'][^\"']*{re.escape(token)}", text, re.I):
            errors.append(f"Script legado proibido encontrado: {token}")

    parser = DOMValidator(check_a11y=check_a11y)
    try:
        parser.feed(text)
        parser.close()
        parser.finalize()
    except Exception as exc:
        errors.append(f"Erro no parser HTML: {exc}")
    errors.extend(parser.errors)

    mounts = extract_mount_jsons(text)
    for marker, raw_json in mounts:
        try:
            json.loads(raw_json)
        except json.JSONDecodeError as exc:
            errors.append(f"JSON invalido em {marker}: {exc}")

    if check_a11y:
        errors.extend(check_theme_and_contrast(path.name, text, parser.html_attrs))

    snap = build_snapshot_entry(text, parser, len(mounts))
    return errors, parser.a11y_warnings, snap



def infer_suite_from_filename(fname: str) -> str:
    prefix = fname.split("_", 1)[0].lower() if "_" in fname else "other"
    mapping = {
        "core": "Core",
        "forms": "Forms",
        "nav": "Nav",
        "enterprise": "Enterprise",
        "totvs": "Totvs",
        "themes": "Themes",
        "helpers": "Helpers",
    }
    return mapping.get(prefix, prefix.capitalize())


def clear_stale_reports(report_dir: Path) -> None:
    for fname in ("testsuite-report.html", "testsuite-report.md"):
        fpath = report_dir / fname
        if fpath.is_file():
            try:
                fpath.unlink()
            except OSError:
                pass


def write_consolidated_reports(
    report_dir: Path,
    manifest: dict | None,
    records: list[dict],
    snap_mode: str,
    snap_failures: list[str],
    total_a11y_warn: int,
    overall_ok: bool,
    fatal_errors: list[str] | None = None,
    protheus_failures: list[dict] | None = None,
) -> tuple[Path, Path]:
    fatal_errors = fatal_errors or []
    protheus_failures = protheus_failures or []
    report_dir.mkdir(parents=True, exist_ok=True)
    now_str = datetime.now().strftime("%Y-%m-%d %H:%M:%S")
    m = manifest or {}
    protheus_passed = int(m.get("passed", 0))
    protheus_failed = int(m.get("failed", 0))
    protheus_cases = protheus_passed + protheus_failed
    protheus_asserts = int(m.get("assertions", 0))
    html_total = len(records)
    html_passed = sum(1 for r in records if r["ok"])
    html_failed = html_total - html_passed

    suite_stats: dict[str, dict] = {}
    for r in records:
        s = r["suite"]
        st = suite_stats.setdefault(s, {"total": 0, "passed": 0, "a11y": 0, "mounts": 0})
        st["total"] += 1
        if r["ok"]:
            st["passed"] += 1
        st["a11y"] += r["a11y_warnings"]
        st["mounts"] += r["mounts"]

    status_label = "ALL GREEN" if overall_ok else "FAILED"
    snap_summary = (
        f"UPDATED ({html_total} arquivos)" if snap_mode == "update"
        else (f"PASS ({html_total}/{html_total} identicos)" if (snap_mode == "check" and not snap_failures)
              else (f"FAIL ({len(snap_failures)} divergencias)" if snap_mode == "check" else "N/A"))
    )

    # 1. Markdown report
    md_lines = [
        f"# FWWebEx TestSuite Report — v{TESTSUITE_VERSION}",
        "",
        f"- **Status**: **{status_label}**",
        f"- **FWWebEx**: `{FWWEBEX_VERSION}` | **TestSuite**: `{TESTSUITE_VERSION}`",
        f"- **Gerado em**: `{now_str}`",
        "",
        "## Resumo Executivo",
        "",
        "| Camada / Metrica | Resultado |",
        "| :--- | :--- |",
        f"| Protheus Headless CLI | **{protheus_passed}/{protheus_cases}** casos PASS ({protheus_asserts} assercoes, {protheus_failed} falhas) |",
        f"| Python HTML5/DOM/JSON | **{html_passed}/{html_total}** arquivos PASS ({html_failed} falhas) |",
        f"| Acessibilidade (A11y) | **{total_a11y_warn}** avisos |",
        f"| Snapshots Estruturais | **{snap_summary}** |",
        "",
        "## Cobertura por Suite",
        "",
        "| Suite | Arquivos PASS | Mounts JSON | Avisos A11y |",
        "| :--- | :---: | :---: | :---: |",
    ]
    for sname, st in sorted(suite_stats.items()):
        md_lines.append(f"| {sname} | {st['passed']}/{st['total']} | {st['mounts']} | {st['a11y']} |")

    if fatal_errors:
        md_lines.extend(["", "## Falhas de Execucao / Etapas", ""])
        for fe in fatal_errors:
            md_lines.append(f"- {fe}")

    if protheus_failures:
        md_lines.extend(["", "## Falhas no Protheus Headless CLI", ""])
        for pf in protheus_failures:
            pf_key = pf.get("key", "desconhecido")
            pf_err = pf.get("error", "") or "Falha sem detalhe"
            md_lines.append(f"- `{pf_key}`: {pf_err}")

    if snap_failures:
        md_lines.extend(["", "## Divergencias de Snapshot", ""])
        for sf in snap_failures:
            md_lines.append(f"- {sf}")

    md_lines.extend([
        "",
        "## Detalhamento dos Arquivos HTML Validados",
        "",
        "| Arquivo | Suite | Status | Tags | Scripts | Mounts | A11y |",
        "| :--- | :--- | :---: | :---: | :---: | :---: | :---: |",
    ])
    for r in records:
        st_txt = "PASS" if r["ok"] else "FAIL"
        md_lines.append(
            f"| `{r['file']}` | {r['suite']} | **{st_txt}** | {r['tags']} | {r['scripts']} | {r['mounts']} | {r['a11y_warnings']} |"
        )
    md_path = report_dir / "testsuite-report.md"
    md_path.write_text("\n".join(md_lines) + "\n", encoding="utf-8")

    # 2. Standalone Dark-Mode HTML Dashboard (100% offline, zero external CDNs)
    suite_bars_html = []
    for sname, st in sorted(suite_stats.items()):
        pct = int((st["passed"] / st["total"]) * 100) if st["total"] else 100
        bar_cls = "ok" if st["passed"] == st["total"] else "fail"
        suite_bars_html.append(
            f'<div class="suite-row">'
            f'<div class="suite-head"><span>{html_lib.escape(sname)}</span>'
            f'<span class="muted">{st["passed"]}/{st["total"]} ({pct}%) &middot; {st["mounts"]} mounts</span></div>'
            f'<div class="bar-track"><div class="bar-fill {bar_cls}" style="width:{pct}%"></div></div>'
            f'</div>'
        )

    table_rows_html = []
    for r in records:
        pill = '<span class="pill pass">PASS</span>' if r["ok"] else '<span class="pill fail">FAIL</span>'
        err_note = f'<div class="err-msg">{html_lib.escape(" | ".join(r["errors"]))}</div>' if r["errors"] else ""
        table_rows_html.append(
            f'<tr data-search="{html_lib.escape((r["file"] + " " + r["suite"] + " " + ("pass" if r["ok"] else "fail")).lower())}">'
            f'<td><code>{html_lib.escape(r["file"])}</code>{err_note}</td>'
            f'<td><span class="tag">{html_lib.escape(r["suite"])}</span></td>'
            f'<td>{pill}</td>'
            f'<td class="num">{r["tags"]}</td>'
            f'<td class="num">{r["scripts"]}</td>'
            f'<td class="num">{r["mounts"]}</td>'
            f'<td class="num">{r["a11y_warnings"]}</td>'
            f'</tr>'
        )

    fatal_err_block = ""
    if fatal_errors:
        items = "".join(f"<li>{html_lib.escape(fe)}</li>" for fe in fatal_errors)
        fatal_err_block = f'<section class="card err-card"><h2>Falhas de Execucao / Etapas ({len(fatal_errors)})</h2><ul>{items}</ul></section>'

    protheus_err_block = ""
    if protheus_failures:
        items = "".join(
            f'<li><code>{html_lib.escape(str(pf.get("key", "desconhecido")))}</code>: '
            f'{html_lib.escape(str(pf.get("error", "") or "Falha sem detalhe"))}</li>'
            for pf in protheus_failures
        )
        protheus_err_block = f'<section class="card err-card"><h2>Falhas no Protheus Headless CLI ({len(protheus_failures)})</h2><ul>{items}</ul></section>'

    snap_err_block = ""
    if snap_failures:
        items = "".join(f"<li>{html_lib.escape(sf)}</li>" for sf in snap_failures)
        snap_err_block = f'<section class="card err-card"><h2>Divergencias de Snapshot</h2><ul>{items}</ul></section>'

    html_doc = f"""<!DOCTYPE html>
<html lang="pt-BR">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>FWWebEx TestSuite Report v{html_lib.escape(TESTSUITE_VERSION)}</title>
<style>
  :root {{
    --bg: #0d1117; --surface: #161b22; --border: #30363d;
    --text: #e6edf3; --muted: #8b949e; --accent: #58a6ff;
    --ok: #3fb950; --ok-bg: rgba(63,185,80,.15);
    --fail: #f85149; --fail-bg: rgba(248,81,73,.15);
  }}
  * {{ box-sizing: border-box; }}
  body {{ margin: 0; font-family: system-ui, -apple-system, Segoe UI, Roboto, sans-serif; background: var(--bg); color: var(--text); line-height: 1.5; }}
  .wrap {{ max-width: 1180px; margin: 0 auto; padding: 28px 20px 48px; }}
  header {{ display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center; gap: 12px; margin-bottom: 24px; border-bottom: 1px solid var(--border); padding-bottom: 16px; }}
  h1 {{ margin: 0; font-size: 1.45rem; letter-spacing: -.01em; }}
  h2 {{ margin: 0 0 12px; font-size: 1.02rem; color: var(--text); }}
  .meta {{ font-size: .85rem; color: var(--muted); }}
  .badge-main {{ padding: 6px 14px; border-radius: 999px; font-weight: 700; font-size: .85rem; letter-spacing: .04em; }}
  .badge-main.ok {{ background: var(--ok-bg); color: var(--ok); border: 1px solid rgba(63,185,80,.4); }}
  .badge-main.fail {{ background: var(--fail-bg); color: var(--fail); border: 1px solid rgba(248,81,73,.4); }}
  .kpis {{ display: grid; grid-template-columns: repeat(auto-fit, minmax(210px, 1fr)); gap: 14px; margin-bottom: 22px; }}
  .kpi {{ background: var(--surface); border: 1px solid var(--border); border-radius: 10px; padding: 14px 16px; }}
  .kpi-label {{ font-size: .78rem; text-transform: uppercase; letter-spacing: .04em; color: var(--muted); }}
  .kpi-val {{ font-size: 1.55rem; font-weight: 700; margin-top: 4px; }}
  .kpi-sub {{ font-size: .8rem; color: var(--muted); margin-top: 2px; }}
  .card {{ background: var(--surface); border: 1px solid var(--border); border-radius: 10px; padding: 18px; margin-bottom: 20px; }}
  .err-card {{ border-color: rgba(248,81,73,.5); }}
  .suite-row {{ margin-bottom: 12px; }}
  .suite-head {{ display: flex; justify-content: space-between; font-size: .88rem; margin-bottom: 4px; }}
  .muted {{ color: var(--muted); }}
  .bar-track {{ height: 8px; background: #21262d; border-radius: 999px; overflow: hidden; }}
  .bar-fill.ok {{ height: 100%; background: linear-gradient(90deg, #2ea043, #3fb950); }}
  .bar-fill.fail {{ height: 100%; background: linear-gradient(90deg, #da3633, #f85149); }}
  .toolbar {{ display: flex; justify-content: space-between; align-items: center; gap: 12px; margin-bottom: 12px; flex-wrap: wrap; }}
  input[type=search] {{ background: var(--bg); border: 1px solid var(--border); color: var(--text); border-radius: 8px; padding: 7px 12px; min-width: 260px; font-size: .88rem; }}
  input[type=search]:focus {{ outline: 1px solid var(--accent); border-color: var(--accent); }}
  .table-wrap {{ overflow-x: auto; }}
  table {{ width: 100%; border-collapse: collapse; font-size: .86rem; }}
  th, td {{ padding: 9px 10px; border-bottom: 1px solid var(--border); text-align: left; }}
  th {{ color: var(--muted); font-weight: 600; font-size: .78rem; text-transform: uppercase; letter-spacing: .04em; }}
  td.num, th.num {{ text-align: right; font-variant-numeric: tabular-nums; }}
  code {{ font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; font-size: .83rem; color: #c9d1d9; }}
  .pill {{ display: inline-block; padding: 2px 9px; border-radius: 999px; font-size: .74rem; font-weight: 700; }}
  .pill.pass {{ background: var(--ok-bg); color: var(--ok); }}
  .pill.fail {{ background: var(--fail-bg); color: var(--fail); }}
  .tag {{ background: #21262d; color: var(--accent); padding: 2px 8px; border-radius: 6px; font-size: .76rem; }}
  .err-msg {{ color: var(--fail); font-size: .78rem; margin-top: 3px; }}
</style>
</head>
<body>
<div class="wrap">
  <header>
    <div>
      <h1>FWWebEx TestSuite Report</h1>
      <div class="meta">FWWebEx <strong>{html_lib.escape(FWWEBEX_VERSION)}</strong> &middot; TestSuite <strong>v{html_lib.escape(TESTSUITE_VERSION)}</strong> &middot; {html_lib.escape(now_str)}</div>
    </div>
    <span class="badge-main {'ok' if overall_ok else 'fail'}">{status_label}</span>
  </header>

  <section class="kpis">
    <div class="kpi"><div class="kpi-label">Protheus Headless CLI</div><div class="kpi-val">{protheus_passed}/{protheus_cases}</div><div class="kpi-sub">{protheus_asserts} assercoes &middot; {protheus_failed} falhas</div></div>
    <div class="kpi"><div class="kpi-label">HTML5 / DOM / JSON</div><div class="kpi-val">{html_passed}/{html_total}</div><div class="kpi-sub">{html_failed} falhas estruturais</div></div>
    <div class="kpi"><div class="kpi-label">Acessibilidade (A11y)</div><div class="kpi-val">{total_a11y_warn}</div><div class="kpi-sub">Avisos detectados</div></div>
    <div class="kpi"><div class="kpi-label">Snapshots</div><div class="kpi-val">{'OK' if not snap_failures else 'FAIL'}</div><div class="kpi-sub">{html_lib.escape(snap_summary)}</div></div>
  </section>

  {fatal_err_block}
  {protheus_err_block}

  <section class="card">
    <h2>Cobertura por Suite</h2>
    {"".join(suite_bars_html) if suite_bars_html else '<div class="muted">Nenhum arquivo HTML validado nesta execucao.</div>'}
  </section>

  {snap_err_block}

  <section class="card">
    <div class="toolbar">
      <h2 style="margin:0">Arquivos HTML Validados ({html_total})</h2>
      <input id="q" type="search" placeholder="Filtrar por arquivo, suite ou status..." oninput="filterRows()">
    </div>
    <div class="table-wrap">
      <table>
        <thead><tr><th>Arquivo</th><th>Suite</th><th>Status</th><th class="num">Tags</th><th class="num">Scripts</th><th class="num">Mounts</th><th class="num">A11y</th></tr></thead>
        <tbody id="rows">{"".join(table_rows_html)}</tbody>
      </table>
    </div>
  </section>
</div>
<script>
function filterRows(){{
  const q = (document.getElementById('q').value || '').trim().toLowerCase();
  document.querySelectorAll('#rows tr').forEach(tr => {{
    tr.style.display = !q || (tr.getAttribute('data-search') || '').includes(q) ? '' : 'none';
  }});
}}
</script>
</body>
</html>
"""
    html_path = report_dir / "testsuite-report.html"
    html_clean = "\n".join(line.rstrip(" \t") for line in html_doc.splitlines()) + "\n"
    html_path.write_text(html_clean, encoding="utf-8")
    return html_path, md_path


def main() -> int:
    ap = argparse.ArgumentParser(description="Valida saidas HTML geradas por U_FWWebExHtmlTestCli.")
    ap.add_argument("directory", nargs="?", default=None, help="Diretorio direto onde os .html foram salvos (opcional se usar --ini).")
    ap.add_argument("--ini", dest="ini_file", default=None, help="Caminho do appserver.ini para resolver o RootPath.")
    ap.add_argument("--env", dest="env_name", default="PROTHEUS", help="Secao do ambiente no appserver.ini (padrao: PROTHEUS).")
    ap.add_argument("--out", dest="out_sub", default="\\fwwebex\\testsuite\\", help="Subdiretorio relativo ao RootPath (padrao: \\fwwebex\\testsuite\\).")
    ap.add_argument("--strict", action="store_true", help="Falha tambem se manifest.json nao existir.")
    ap.add_argument("--no-a11y", action="store_true", help="Desabilita validacao de acessibilidade e contraste por tema.")
    ap.add_argument("--snapshots-file", default=None, help="Arquivo JSON de snapshots de referencia.")
    ap.add_argument("--update-snapshots", action="store_true", help="Grava/atualiza o arquivo de snapshots de referencia.")
    ap.add_argument("--check-snapshots", action="store_true", help="Compara a saida atual contra o arquivo de snapshots e falha em regressoes.")
    ap.add_argument("--report-dir", default=None, help="Diretorio para gravar relatorios consolidados (testsuite-report.html e testsuite-report.md).")
    ap.add_argument("--external-failure", action="append", default=[], help="Falha reportada por etapa anterior do orquestrador (ex: Node ou Protheus CLI).")
    args = ap.parse_args()

    snap_mode = "update" if args.update_snapshots else ("check" if args.check_snapshots else "none")
    fatal_errors: list[str] = [f"Etapa anterior falhou: {ef}" for ef in (args.external_failure or [])]
    protheus_failures: list[dict] = []

    if args.report_dir:
        clear_stale_reports(Path(args.report_dir))

    try:
        out_dir = resolve_target_dir(args.directory, args.ini_file, args.env_name, args.out_sub)
    except Exception as exc:
        msg = f"Erro ao resolver diretorio de saida: {exc}"
        print(f"FWWebEx Python Validator ERROR: {exc}")
        fatal_errors.append(msg)
        if args.report_dir:
            rpt_html, rpt_md = write_consolidated_reports(
                Path(args.report_dir), None, [], snap_mode, [], 0,
                overall_ok=False, fatal_errors=fatal_errors, protheus_failures=[]
            )
            print(f"FWWebEx Report HTML: {rpt_html}")
            print(f"FWWebEx Report MD:   {rpt_md}")
        return 2

    print(f"FWWebEx Python Validator v{TESTSUITE_VERSION} (FWWebEx {FWWEBEX_VERSION}) | targetDir={out_dir}")
    if not out_dir.is_dir():
        msg = f"Diretorio de saida nao encontrado: {out_dir}"
        print(f"FWWebEx Python Validator ERROR: diretorio nao encontrado: {out_dir}")
        fatal_errors.append(msg)
        if args.report_dir:
            rpt_html, rpt_md = write_consolidated_reports(
                Path(args.report_dir), None, [], snap_mode, [], 0,
                overall_ok=False, fatal_errors=fatal_errors, protheus_failures=[]
            )
            print(f"FWWebEx Report HTML: {rpt_html}")
            print(f"FWWebEx Report MD:   {rpt_md}")
        return 2

    manifest = None
    manifest_path = out_dir / "manifest.json"
    if manifest_path.is_file():
        manifest = json.loads(manifest_path.read_text(encoding="utf-8", errors="replace"))
        m_ver = manifest.get("testSuiteVersion", "")
        m_fw = manifest.get("fwWebExVersion", "")
        if m_ver and m_ver != TESTSUITE_VERSION:
            print(f"FWWebEx WARNING: RPO TestSuite={m_ver} difere do script={TESTSUITE_VERSION} (recompile o RPO!)")
        print(
            f"FWWebEx Manifest: fwWebEx={m_fw} testSuite={m_ver} generatedAt={manifest.get('generatedAt')} "
            f"passed={manifest.get('passed')} failed={manifest.get('failed')} "
            f"savedFiles={manifest.get('savedFiles')}"
        )
        if int(manifest.get("failed", 0)) > 0:
            msg = f"manifest.json reportou {manifest.get('failed')} falha(s) no Protheus Headless CLI."
            print(f"FWWebEx Python Validator FAIL: {msg}")
            fatal_errors.append(msg)
            for c_entry in (manifest.get("cases") or []):
                if isinstance(c_entry, dict) and not c_entry.get("ok", True):
                    protheus_failures.append(c_entry)
    elif args.strict:
        msg = f"manifest.json ausente em {out_dir} (Protheus CLI pode ter abortado antes de concluir)."
        print(f"FWWebEx Python Validator FAIL: {msg}")
        fatal_errors.append(msg)

    html_files = sorted(out_dir.glob("*.html"))
    if not html_files:
        msg = f"Nenhum arquivo .html encontrado em {out_dir}"
        print(f"FWWebEx Python Validator FAIL: {msg}")
        fatal_errors.append(msg)
        if args.report_dir:
            rpt_html, rpt_md = write_consolidated_reports(
                Path(args.report_dir), manifest, [], snap_mode, [], 0,
                overall_ok=False, fatal_errors=fatal_errors, protheus_failures=protheus_failures
            )
            print(f"FWWebEx Report HTML: {rpt_html}")
            print(f"FWWebEx Report MD:   {rpt_md}")
        return 1

    default_snap_path = Path(__file__).resolve().parent.parent / "snapshots" / "snapshots.json"
    snap_path = Path(args.snapshots_file) if args.snapshots_file else default_snap_path

    total = 0
    failed = 0
    total_a11y_warn = 0
    summary: dict[str, bool] = {}
    current_snaps: dict[str, dict] = {}
    records: list[dict] = []

    for html_file in html_files:
        total += 1
        errs, warns, snap = validate_html_file(html_file, check_a11y=not args.no_a11y)
        current_snaps[html_file.name] = snap
        total_a11y_warn += len(warns)
        ok = len(errs) == 0
        summary[html_file.name] = ok
        records.append({
            'file': html_file.name,
            'suite': infer_suite_from_filename(html_file.name),
            'ok': ok,
            'tags': snap.get('tagCount', 0),
            'scripts': snap.get('scriptCount', 0),
            'mounts': snap.get('mountCount', 0),
            'a11y_warnings': len(warns),
            'errors': errs,
        })
        if ok:
            w_note = f" (a11y warnings={len(warns)})" if warns else ""
            print(f"FWWebEx HTML validate {html_file.name}: PASS{w_note}")
        else:
            failed += 1
            print(f"FWWebEx HTML validate {html_file.name}: FAIL -> {' | '.join(errs)}")

    # Snapshot update or regression check
    snap_failures: list[str] = []
    if args.update_snapshots:
        snap_path.parent.mkdir(parents=True, exist_ok=True)
        payload = {
            "fwWebExVersion": FWWEBEX_VERSION,
            "testSuiteVersion": TESTSUITE_VERSION,
            "files": current_snaps,
        }
        snap_path.write_text(json.dumps(payload, indent=2, sort_keys=True) + "\n", encoding="utf-8")
        print(f"FWWebEx Snapshots UPDATED: {snap_path} ({len(current_snaps)} files)")
    elif args.check_snapshots:
        if not snap_path.is_file():
            snap_failures.append(f"Arquivo de snapshot nao encontrado: {snap_path} (rode com --update-snapshots primeiro)")
        else:
            baseline = json.loads(snap_path.read_text(encoding="utf-8", errors="replace")).get("files", {})
            for fname, b_entry in sorted(baseline.items()):
                if fname not in current_snaps:
                    snap_failures.append(f"Snapshot removido: {fname}")
                elif current_snaps[fname] != b_entry:
                    snap_failures.append(
                        f"Regressao em {fname}: atual={current_snaps[fname]} != esperado={b_entry}"
                    )
            for fname in sorted(current_snaps):
                if fname not in baseline:
                    snap_failures.append(f"Novo arquivo fora do snapshot: {fname}")
            if not snap_failures:
                print(f"FWWebEx Snapshots CHECK: PASS ({len(current_snaps)}/{len(baseline)} identicos)")
            else:
                for sf in snap_failures:
                    print(f"FWWebEx Snapshots CHECK: FAIL -> {sf}")

    print(f"FWWebEx HTML summary: {json.dumps(summary, ensure_ascii=True)}")

    overall_ok = (
        failed == 0
        and not snap_failures
        and not fatal_errors
        and not protheus_failures
    )
    if args.report_dir:
        rpt_html, rpt_md = write_consolidated_reports(
            Path(args.report_dir),
            manifest,
            records,
            snap_mode,
            snap_failures,
            total_a11y_warn,
            overall_ok=overall_ok,
            fatal_errors=fatal_errors,
            protheus_failures=protheus_failures,
        )
        print(f"FWWebEx Report HTML: {rpt_html}")
        print(f"FWWebEx Report MD:   {rpt_md}")
    if overall_ok:
        print(
            f"FWWebEx Python HTML Validation OK; files={total}; a11yWarnings={total_a11y_warn}; failures=0"
        )
        return 0

    print(
        f"FWWebEx Python HTML Validation FAIL; files={total}; htmlFailures={failed}; "
        f"snapshotFailures={len(snap_failures)}; protheusFailures={len(protheus_failures)}; "
        f"fatalErrors={len(fatal_errors)}"
    )
    return 1


if __name__ == "__main__":
    sys.exit(main())
