#!/usr/bin/env node
/*
  FWWebEx Pre-Commit / Quality Guardrails Checker
  Validates:
    1. Zero W0004 (every `for` loop variable declared as `local` in .tlpp files)
    2. Strictly 7-bit ASCII in all .tlpp and .th files (prevents CP1252 mojibake)
    3. Zero forbidden `:RemoveClass(` calls on WebExControl/WebExDiv
    4. All interactive JS runtimes use `FWWebEx.TWebChannel` (`onAdvplToJs` + `send`)
    5. Full Node.js contract test suite (`node --test`)
  Usage:
    node scripts/check-fwwebex.mjs
    node scripts/check-fwwebex.mjs --fix-ascii
*/

import { readdir, readFile, writeFile } from "node:fs/promises";
import { resolve, relative, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";
import vm from "node:vm";

const __dirname = dirname(fileURLToPath(import.meta.url));
const rootDir = resolve(__dirname, "..");
const srcDir = resolve(rootDir, "src");
const incDir = resolve(rootDir, "include");
const fixAscii = process.argv.includes("--fix-ascii");

const IGNORED_DIRS = new Set([".vscode", ".advpl", ".git", "node_modules", "tmp"]);

function isIgnoredSegment(name) {
    const lower = String(name || "").toLowerCase();
    return lower.startsWith(".") || IGNORED_DIRS.has(lower);
}

function hasIgnoredPathSegment(relPath) {
    return String(relPath || "").split(/[\\/]+/).some((seg) => seg && isIgnoredSegment(seg));
}

function sanitizeAscii(text) {
    return text
        .replace(/[\u2014\u2013]/g, "-")
        .replace(/[\u00B7\u2022]/g, "|")
        .replace(/[\u201C\u201D]/g, "\"")
        .replace(/[\u2018\u2019]/g, "'")
        .replace(/\u2026/g, "...")
        .replace(/\u00A0/g, " ");
}

function extractDeclaredVars(declPart) {
    const vars = [];
    // Strip inline comments and split top-level comma-separated declarations
    const clean = declPart.replace(/\/\/.*$/, "").replace(/\/\*.*?\*\//g, "");
    let depth = 0;
    let cur = "";
    const parts = [];
    for (let i = 0; i < clean.length; i++) {
        const ch = clean[i];
        if (ch === "(" || ch === "[" || ch === "{") depth++;
        else if (ch === ")" || ch === "]" || ch === "}") depth = Math.max(0, depth - 1);
        else if (ch === "," && depth === 0) {
            parts.push(cur);
            cur = "";
            continue;
        }
        cur += ch;
    }
    if (cur.trim()) parts.push(cur);
    for (const part of parts) {
        const m = part.trim().match(/^@?([A-Za-z_][A-Za-z0-9_]*)/);
        if (m) vars.push(m[1].toLowerCase());
    }
    return vars;
}

async function walk(dir, exts) {
    let results = [];
    let entries = [];
    try {
        entries = await readdir(dir, { withFileTypes: true });
    } catch {
        return results;
    }
    for (const entry of entries) {
        // Ignore .vscode, .advpl, .git, hidden dot-entries, node_modules, tmp at any depth
        if (isIgnoredSegment(entry.name)) {
            continue;
        }
        const full = resolve(dir, entry.name);
        if (hasIgnoredPathSegment(relative(rootDir, full))) {
            continue;
        }
        if (entry.isDirectory()) {
            results = results.concat(await walk(full, exts));
        } else if (exts.some((ext) => entry.name.endsWith(ext))) {
            results.push(full);
        }
    }
    return results;
}

const errors = [];

// 1, 2, 3, 4: Static checks on .tlpp and .th
const tlppFiles = await walk(srcDir, [".tlpp"]);
const thFiles = await walk(incDir, [".th"]);

for (const file of [...tlppFiles, ...thFiles]) {
    const rel = relative(rootDir, file);
    if (hasIgnoredPathSegment(rel)) {
        continue;
    }
    let content = await readFile(file, "utf8");

    if (fixAscii && /[^\x00-\x7F]/.test(content)) {
        const fixed = sanitizeAscii(content);
        if (fixed !== content) {
            await writeFile(file, fixed, "utf8");
            content = fixed;
            console.log(`[FIXED ASCII] ${rel}`);
        }
    }

    // Check ASCII 7-bit
    const nonAscii = content.match(/[^\x00-\x7F]/);
    if (nonAscii) {
        errors.push(`[ASCII] ${rel}: non-ASCII character found (${JSON.stringify(nonAscii[0])})`);
    }

    if (!file.endsWith(".tlpp")) continue;

    // Check RemoveClass
    if (content.includes(":RemoveClass(")) {
        errors.push(`[API] ${rel}: forbidden :RemoveClass() call`);
    }

    // Check TWebChannel bridge usage: if a runtime calls jsToAdvpl, it MUST prioritize FWWebEx.TWebChannel
    if (content.includes("jsToAdvpl(") && !content.includes("FWWebEx.TWebChannel")) {
        errors.push(`[BRIDGE] ${rel}: calls jsToAdvpl() directly without using FWWebEx.TWebChannel bridge`);
    }

    // Check W0004 & W0003 (unused local variable in fw.webex.browse / core/component / examples 038+)
    const checkW0003 = rel.includes("fw.webex.totvs.features") || /fw\.webex\.(tabs|modal|wizard|calendar|tree|kanban|lookup|parambox)\.tlpp$/.test(rel) || /fw\.webex\.example\.0(3[89]|[45][0-9])\.tlpp$/.test(rel);
    const lines = content.split(/\r?\n/);
    let curFn = rel;
    let locals = new Set();
    let declaredLocals = new Map(); // varLower -> { name, line }
    let bodyLines = [];
    let inContent = false;

    const flushW0003 = () => {
        if (!checkW0003 || declaredLocals.size === 0) return;
        const bodyText = bodyLines.join("\n");
        for (const [vLower, meta] of declaredLocals.entries()) {
            const re = new RegExp(`\\b${vLower}\\b`, "i");
            if (!re.test(bodyText)) {
                errors.push(`[W0003] ${curFn} line ${meta.line}: local variable '${meta.name}' is never used`);
            }
        }
    };

    for (let i = 0; i < lines.length; i++) {
        const line = lines[i];
        if (/^\s*beginContent\b/i.test(line)) {
            inContent = true;
            bodyLines.push(line);
            continue;
        }
        if (/^\s*endContent\b/i.test(line)) {
            inContent = false;
            continue;
        }
        if (inContent) continue;

        const mFn = line.match(/^\s*(?:static\s+)?(?:user\s+)?(?:method|function|procedure)\s+([A-Za-z0-9_]+)\s*(?:\(([^)]*)\))?/i);
        if (mFn) {
            flushW0003();
            curFn = `${rel}:${mFn[1]}`;
            locals = new Set();
            declaredLocals = new Map();
            bodyLines = [];
            if (mFn[2]) {
                for (const v of extractDeclaredVars(mFn[2])) locals.add(v);
            }
            continue;
        }
        const mLoc = line.match(/^\s*local\s+(.+)$/i);
        if (mLoc) {
            for (const v of extractDeclaredVars(mLoc[1])) {
                locals.add(v);
                declaredLocals.set(v, { name: v, line: i + 1 });
            }
            const assignIdx = mLoc[1].indexOf(":=");
            if (assignIdx >= 0) {
                bodyLines.push(mLoc[1].slice(assignIdx + 2).replace(/\/\/.*$/, ""));
            }
            continue;
        }
        bodyLines.push(line.replace(/\/\/.*$/, ""));
        const mFor = line.match(/^\s*for\s+([A-Za-z0-9_]+)\s*:=/i);
        if (mFor && !locals.has(mFor[1].toLowerCase())) {
            errors.push(`[W0004] ${curFn} line ${i + 1}: loop variable '${mFor[1]}' is not declared local`);
        }
    }
    flushW0003();
}

// 4b: Cross-check JS event literals against include/fw.webex.totvs.features.th #defines
const browseTh = thFiles.find((f) => f.endsWith("fw.webex.totvs.features.th")) || thFiles.find((f) => f.endsWith("fw.webex.browse.th"));
if (browseTh) {
    const thText = await readFile(browseTh, "utf8");
    const definedEvents = new Set();
    for (const m of thText.matchAll(/^\s*#define\s+(FWWEBEX_[A-Z0-9_]+_EVT_[A-Z0-9_]+)\s+"([^"]+)"/gm)) {
        const [, macro, val] = m;
        definedEvents.add(val);
        if (val.includes("_EVT_")) {
            errors.push(`[EVENT] include/fw.webex.totvs.features.th: ${macro} value ${JSON.stringify(val)} should not contain '_EVT_'`);
        }
    }
    for (const file of tlppFiles) {
        const rel = relative(rootDir, file);
        const content = await readFile(file, "utf8");
        for (const m of content.matchAll(/['"](FWWEBEX_(?:BROWSE|FORMVIEW|CHART|WIZARD|CALENDAR|TREE|KANBAN|LOOKUP|PARAMBOX|TIMELINE|UPLOAD|GANTT|PIVOT|REPORT|APPROVAL|SIGNATURE|DASHBOARD)_[A-Z0-9_]+)['"]/g)) {
            const evt = m[1];
            if (!definedEvents.has(evt)) {
                errors.push(`[EVENT] ${rel}: JS event literal ${JSON.stringify(evt)} is not defined in include/fw.webex.totvs.features.th`);
            }
        }
        // Guard against invalid `user procedure` (Protheus only preprocesses `User Function`)
        if (/^\s*user\s+procedure\b/im.test(content)) {
            errors.push(`[SYNTAX] ${rel}: use 'Procedure U_<name>' or 'Function U_<name>' instead of 'user procedure' (causes C2051)`);
        }
        // Guard against WITH OBJECT without fw.webex.object.context.th
        if (/\bWITH\s+OBJECT\b/.test(content) && !/fw\.webex\.object\.context\.th|"fw\.webex\.th"/.test(content)) {
            errors.push(`[SYNTAX] ${rel}: WITH OBJECT requires #include "fw.webex.object.context.th"`);
        }
        // Guard against forceReconnect: true outside core fw.webex.page.tlpp
        if (!rel.endsWith("fw.webex.page.tlpp") && /forceReconnect\s*:\s*true/.test(content)) {
            errors.push(`[BRIDGE] ${rel}: do not pass forceReconnect: true by default (replaces preloader MessageChannel)`);
        }
        // Guard against 'as block' outside paramtype and 'paramtype ... as codeblock' without fw.webex.th / fw.webex.parmtype.th
        const hasParmtypeExt = /(?:"fw\.webex\.th"|"fw\.webex\.parmtype\.th")/i.test(content);
        const tlppLines = content.split(/\r?\n/);
        for (let ln = 0; ln < tlppLines.length; ln++) {
            const rawLine = tlppLines[ln].replace(/\/\/.*$/, "");
            if (/^\s*paramtype\b/i.test(rawLine)) {
                if (/\bas\s+codeblock\b/i.test(rawLine) && !hasParmtypeExt) {
                    errors.push(`[PARMTYPE-CODEBLOCK] ${rel}:${ln + 1}: 'paramtype ... as codeblock' requires #include "fw.webex.th" or "fw.webex.parmtype.th"`);
                }
                if (/\bas\s+variant\b/i.test(rawLine)) {
                    errors.push(`[PARMTYPE-VARIANT] ${rel}:${ln + 1}: paramtype nao suporta 'as variant'; listar tipos suportados (array,block,character,date,json,logical,numeric,object).`);
                }
            } else if (/\bas\s+block\b/i.test(rawLine)) {
                errors.push(`[TYPE-CODEBLOCK] ${rel}:${ln + 1}: use 'as codeblock' instead of 'as block' outside paramtype`);
            }
            if (!rel.endsWith("fw.webex.file.tools.tlpp") && /\b__copyfile\s*\(/i.test(rawLine)) {
                errors.push(`[INTERNAL-COPYFILE] ${rel}:${ln + 1}: nao chamar __CopyFile() diretamente (W9910); usar WebExSafeIO():CopyFile() ou WebFileTools():CopyFile().`);
            }
        }
    }
    // 4c: Verify every #define FWWEBEX_*_EVT_* macro in fw.webex.browse.th is routed in WebExBrowseDispatcher
    const dispatcherFile = tlppFiles.find((f) => f.endsWith("fw.webex.totvs.feature.dispatcher.tlpp"));
    if (dispatcherFile) {
        const dispText = await readFile(dispatcherFile, "utf8");
        for (const m of thText.matchAll(/^\s*#define\s+(FWWEBEX_[A-Z0-9_]+_EVT_[A-Z0-9_]+)\s+"([^"]+)"/gm)) {
            const macro = m[1];
            if (!dispText.includes(macro)) {
                errors.push(`[DISPATCHER] fw.webex.totvs.feature.dispatcher.tlpp: missing route for macro ${macro}`);
            }
        }
    }
}

// 4.5: Verify every numeric example folder has a README.md
const examplesDir = resolve(rootDir, "src/fw.webex/tests/fw.webex.examples");
try {
    const exEntries = await readdir(examplesDir, { withFileTypes: true });
    for (const ent of exEntries) {
        if (ent.isDirectory() && /^\d{3}$/.test(ent.name)) {
            const readmePath = join(examplesDir, ent.name, "README.md");
            try {
                await readFile(readmePath, "utf8");
            } catch {
                errors.push(`[README] ${relative(rootDir, join(examplesDir, ent.name))}: missing README.md`);
            }
        }
    }
} catch {
    // examplesDir not present
}


// 4.6: Verify every GetRequiredResources() declared in .tlpp exists in src/resource/**
const resourceRoot = resolve(rootDir, "src/resource");
const allResourceFiles = await walk(resourceRoot, [".js", ".css", ".png", ".svg", ".jpg", ".jpeg", ".gif", ".ico", ".woff", ".woff2", ".ttf"]);
const resourceBaseNames = new Set(allResourceFiles.map((f) => f.split(/[\\/]/).pop()));

for (const file of tlppFiles) {
    const rel = relative(rootDir, file);
    const content = await readFile(file, "utf8");
    const m = content.match(/method\s+GetRequiredResources\s*\(\s*\)\s+class\s+[A-Za-z0-9_]+[\s\S]*?return\s*\(([^\n]+)\)/i);
    if (!m) continue;
    for (const strMatch of m[1].matchAll(/"([^"]+\.[a-z0-9]+)"/gi)) {
        const resName = strMatch[1];
        if (!resourceBaseNames.has(resName)) {
            errors.push(`[RESOURCE] ${rel}: declared required resource "${resName}" not found under src/resource/`);
        }
    }
}


// 4.7: Validate syntax and structural integrity of all external JS and CSS assets under src/resource/
let validatedJsCount = 0;
let validatedCssCount = 0;
for (const resFile of allResourceFiles) {
    const rel = relative(rootDir, resFile);
    const base = resFile.split(/[\\/]/).pop();
    if (resFile.endsWith(".js")) {
        validatedJsCount++;
        const code = await readFile(resFile, "utf8");
        if (code.charCodeAt(0) === 0xFEFF) {
            errors.push(`[JS-BOM] ${rel}: UTF-8 BOM not allowed in JS resource`);
        }
        if (code.trim().length === 0) {
            errors.push(`[JS-EMPTY] ${rel}: JS resource is empty`);
            continue;
        }
        if (/^\s*(?:beginContent|endContent)\b/m.test(code)) {
            errors.push(`[JS-LEFTOVER] ${rel}: leftover TL++ beginContent/endContent marker`);
        }
        const noJsComments = code.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:])\/\/[^\r\n]*/g, "$1");
        if (base !== "fw.webex.page.js" && /forceReconnect\s*:\s*true/.test(noJsComments)) {
            errors.push(`[JS-BRIDGE] ${rel}: forbidden forceReconnect: true outside fw.webex.page.js`);
        }
        if (/\b(?:totvstec|fwprotheus)\.js\b/i.test(noJsComments)) {
            errors.push(`[JS-LEGACY] ${rel}: forbidden legacy script reference (totvstec.js/fwprotheus.js)`);
        }
        const sanitized = code
            .replace(/__[A-Za-z0-9_]+__/g, "__FWWEBEX_TPL__")
            .replace(/\{\{[A-Za-z0-9_]+\}\}/g, "__FWWEBEX_TPL__");
        try {
            new vm.Script(sanitized, { filename: rel });
        } catch (err) {
            try {
                new vm.Script(`(${sanitized})`, { filename: rel });
            } catch (_err2) {
                errors.push(`[JS-SYNTAX] ${rel}: ${err.message}`);
            }
        }
    } else if (resFile.endsWith(".css")) {
        validatedCssCount++;
        const css = await readFile(resFile, "utf8");
        if (css.charCodeAt(0) === 0xFEFF) {
            errors.push(`[CSS-BOM] ${rel}: UTF-8 BOM not allowed in CSS resource`);
        }
        if (css.trim().length === 0) {
            errors.push(`[CSS-EMPTY] ${rel}: CSS resource is empty`);
            continue;
        }
        const noComments = css.replace(/\/\*[\s\S]*?\*\//g, "");
        if (noComments.includes("/*")) {
            errors.push(`[CSS-COMMENT] ${rel}: unclosed /* comment`);
        }
        const noStrings = noComments.replace(/"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'/g, '""');
        const opens = (noStrings.match(/\{/g) || []).length;
        const closes = (noStrings.match(/\}/g) || []).length;
        if (opens !== closes) {
            errors.push(`[CSS-BRACES] ${rel}: unbalanced braces ({=${opens}, }=${closes})`);
        }
    }
}

// 4d: Verify include/fw.webex.th loads include/fw.webex.parmtype.th (AS CODEBLOCK -> AS BLOCK)
const fwWebExTh = thFiles.find((f) => f.endsWith("fw.webex.th"));
const fwParmtypeTh = thFiles.find((f) => f.endsWith("fw.webex.parmtype.th"));
if (!fwParmtypeTh) {
    errors.push("[HEADER-PARMTYPE] Missing include/fw.webex.parmtype.th");
} else {
    const ptContent = await readFile(fwParmtypeTh, "utf8");
    if (!ptContent.includes("AS CODEBLOCK") || !ptContent.includes("AS BLOCK")) {
        errors.push("[HEADER-PARMTYPE] include/fw.webex.parmtype.th must map PARAMTYPE AS CODEBLOCK -> AS BLOCK");
    }
}
if (fwWebExTh) {
    const wxContent = await readFile(fwWebExTh, "utf8");
    if (!wxContent.includes("fw.webex.parmtype.th")) {
        errors.push("[HEADER-PARMTYPE] include/fw.webex.th must include fw.webex.parmtype.th");
    }
}

if (errors.length > 0) {
    console.error("FWWebEx static checks FAILED:");
    for (const err of errors) {
        console.error("  -", err);
    }
    process.exit(1);
}

console.log(`Static checks PASSED (${tlppFiles.length} .tlpp, ${thFiles.length} .th, ${validatedJsCount} .js, ${validatedCssCount} .css): 0 W0004, 0 non-ASCII, 0 RemoveClass, 0 JS/CSS errors, all bridges use FWWebEx.TWebChannel.`);

// 5: Run Node.js contract test suites (core TWebChannel bridge + Browse/FormView/Chart/Wizard/Calendar)
const { existsSync } = await import("node:fs");
const testSuites = [
    resolve(rootDir, "src/fw.webex/core/tests/twebchannel-bridge.test.mjs"),
    resolve(rootDir, "src/fw.webex/contrib/fw.webex.totvs.features/tests/browse-runtime.test.mjs"),
    resolve(rootDir, "src/fw.webex/tests/fw.webex.testsuite/tests/enterprise-runtime.test.mjs")
].filter((p) => existsSync(p));

for (const suite of testSuites) {
    console.log(`\nRunning test suite: ${relative(rootDir, suite)}`);
    const res = spawnSync(process.execPath, ["--test", suite], { stdio: "inherit", cwd: rootDir });
    if ((res.status ?? 1) !== 0) {
        process.exit(res.status ?? 1);
    }
}
process.exit(0);
