#!/usr/bin/env node
/**
 * FWWebEx :: Gerador/Validador de bin/patches/makepatch.lst e makepatch.txt (NX-016)
 * Uso:
 *   node scripts/sync-makepatch.mjs         -> regenera makepatch.lst e makepatch.txt
 *   node scripts/sync-makepatch.mjs --check -> valida se estao sincronizados (exit 1 se divergir)
 */
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { extname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = fileURLToPath(new URL(".", import.meta.url));
const repoRoot = resolve(__dirname, "..");
const patchesDir = join(repoRoot, "bin", "patches");
const extFile = join(patchesDir, "ext.txt");
const lstFile = join(patchesDir, "makepatch.lst");
const txtFile = join(patchesDir, "makepatch.txt");
const srcDir = join(repoRoot, "src");

function wildcardToRegex(pattern) {
    const clean = pattern.trim().replace(/^\*+/, "*");
    const escaped = clean.replace(/[.+^${}()|[\]\\]/g, "\\$&").replace(/\*/g, ".*").replace(/\?/g, ".");
    return new RegExp(`^${escaped}$`, "i");
}

function loadPatterns() {
    const raw = readFileSync(extFile, "utf8");
    return raw
        .split(/\r?\n/)
        .map((line) => line.trim())
        .filter((line) => line.length > 0 && !line.startsWith("#"))
        .map(wildcardToRegex);
}

const IGNORED_SEGMENTS = new Set([
    "__rpo-legacy-cleanup",
    ".vscode",
    "node_modules",
    ".git",
    "reports",
    "snapshots",
    "fixtures"
]);

function walk(dir, patterns, collected) {
    const entries = readdirSync(dir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name));
    for (const entry of entries) {
        if (IGNORED_SEGMENTS.has(entry.name)) {
            continue;
        }
        const full = join(dir, entry.name);
        if (entry.isDirectory()) {
            walk(full, patterns, collected);
            continue;
        }
        if (!entry.isFile() || !extname(entry.name)) {
            continue;
        }
        if (patterns.some((rx) => rx.test(entry.name))) {
            collected.push({ name: entry.name, rel: relative(repoRoot, full) });
        }
    }
}

const patterns = loadPatterns();
const found = [];
walk(srcDir, patterns, found);

const seen = new Set();
const uniqueNames = [];
for (const item of found) {
    const key = item.name.toLowerCase();
    if (!seen.has(key)) {
        seen.add(key);
        uniqueNames.push(item.name);
    }
}
uniqueNames.sort((a, b) => a.localeCompare(b));

const expectedLst = uniqueNames.map((n) => `${n};`).join("") + "\n";
const expectedTxt = uniqueNames.join("\n") + "\n";

const isCheck = process.argv.includes("--check");
if (isCheck) {
    const curLst = readFileSync(lstFile, "utf8").replace(/\r\n/g, "\n");
    const curTxt = readFileSync(txtFile, "utf8").replace(/\r\n/g, "\n");
    if (curLst !== expectedLst || curTxt !== expectedTxt) {
        console.error(`makepatch.lst/txt desatualizados (esperado ${uniqueNames.length} arquivos). Execute: node scripts/sync-makepatch.mjs`);
        process.exit(1);
    }
    console.log(`makepatch.lst/txt sincronizados (${uniqueNames.length} arquivos).`);
    process.exit(0);
}

writeFileSync(lstFile, expectedLst, "utf8");
writeFileSync(txtFile, expectedTxt, "utf8");
console.log(`makepatch.lst e makepatch.txt atualizados com ${uniqueNames.length} arquivos.`);
