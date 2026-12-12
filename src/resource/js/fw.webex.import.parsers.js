/*
 * FWWebEx.ImportParsers — Fase 19 (100% offline, zero CDN)
 * Suporta: .xlsx (OOXML nativo), .csv/.tsv (auto-delimitador + UTF-8/CP1252),
 *          .xml (DOMParser + seletor de no repetidor), .json/.jsonl,
 *          .dbf (dBase III/IV/Clipper/VFP binario) e deteccao de .sqlite/.db.
 */
(function (global) {
    "use strict";

    var FWWebEx = global.FWWebEx = global.FWWebEx || {};
    if (FWWebEx.ImportParsers && FWWebEx.ImportParsers.__version === "19.1") {
        return;
    }

    function decodeBytes(u8, forceEncoding) {
        var bytes = u8 instanceof Uint8Array ? u8 : new Uint8Array(u8 || 0);
        if (forceEncoding) {
            try {
                return new TextDecoder(forceEncoding).decode(bytes);
            } catch (e) { /* fallback */ }
        }
        // UTF-8 BOM
        if (bytes.length >= 3 && bytes[0] === 0xEF && bytes[1] === 0xBB && bytes[2] === 0xBF) {
            return new TextDecoder("utf-8").decode(bytes.subarray(3));
        }
        try {
            return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
        } catch (eUtf8) {
            try {
                return new TextDecoder("windows-1252").decode(bytes);
            } catch (e1252) {
                var out = "";
                for (var i = 0; i < bytes.length; i++) {
                    out += String.fromCharCode(bytes[i]);
                }
                return out;
            }
        }
    }

    function detectFormat(fileName, u8) {
        var bytes = u8 instanceof Uint8Array ? u8 : new Uint8Array(u8 || 0);
        var ext = String(fileName || "").toLowerCase().split(".").pop();
        if (bytes.length >= 16) {
            var sig = "";
            for (var i = 0; i < 15; i++) { sig += String.fromCharCode(bytes[i]); }
            if (sig === "SQLite format 3") {
                return "sqlite";
            }
        }
        if (ext === "sqlite" || ext === "sqlite3" || ext === "db") {
            return "sqlite";
        }
        if (ext === "xlsx" || (bytes.length >= 4 && bytes[0] === 0x50 && bytes[1] === 0x4B && bytes[2] === 0x03 && bytes[3] === 0x04)) {
            return "xlsx";
        }
        if (ext === "dbf") {
            return "dbf";
        }
        if (ext === "xml") {
            return "xml";
        }
        if (ext === "json" || ext === "jsonl" || ext === "ndjson") {
            return ext === "json" ? "json" : "jsonl";
        }
        if (ext === "txt") {
            return "txt";
        }
        return "csv";
    }

    // ------------------------------------------------------------------
    // 1) CSV / TSV (auto-delimitador + aspas + encoding UTF-8 / CP1252)
    // ------------------------------------------------------------------
    function detectDelimiter(text) {
        var firstLine = String(text || "").split(/\r?\n/)[0] || "";
        var candidates = [";", ",", "\t", "|"];
        var best = ";";
        var bestCount = -1;
        for (var i = 0; i < candidates.length; i++) {
            var c = candidates[i];
            var count = 0;
            var inQ = false;
            for (var j = 0; j < firstLine.length; j++) {
                var ch = firstLine[j];
                if (ch === '"') { inQ = !inQ; }
                else if (!inQ && ch === c) { count++; }
            }
            if (count > bestCount) {
                bestCount = count;
                best = c;
            }
        }
        return bestCount > 0 ? best : ";";
    }

    function parseCsv(input, opts) {
        var options = opts || {};
        var text = (input instanceof Uint8Array || input instanceof ArrayBuffer)
            ? decodeBytes(input instanceof ArrayBuffer ? new Uint8Array(input) : input, options.encoding)
            : String(input || "");
        if (text.charCodeAt(0) === 0xFEFF) {
            text = text.slice(1);
        }
        var delim = options.delimiter || detectDelimiter(text);
        var matrix = [];
        var row = [];
        var cur = "";
        var inQuotes = false;

        for (var i = 0; i < text.length; i++) {
            var ch = text[i];
            if (inQuotes) {
                if (ch === '"') {
                    if (text[i + 1] === '"') {
                        cur += '"';
                        i++;
                    } else {
                        inQuotes = false;
                    }
                } else {
                    cur += ch;
                }
            } else {
                if (ch === '"') {
                    inQuotes = true;
                } else if (ch === delim) {
                    row.push(cur);
                    cur = "";
                } else if (ch === "\r") {
                    if (text[i + 1] === "\n") { i++; }
                    row.push(cur);
                    if (row.some(function (v) { return String(v).trim() !== ""; })) {
                        matrix.push(row);
                    }
                    row = [];
                    cur = "";
                } else if (ch === "\n") {
                    row.push(cur);
                    if (row.some(function (v) { return String(v).trim() !== ""; })) {
                        matrix.push(row);
                    }
                    row = [];
                    cur = "";
                } else {
                    cur += ch;
                }
            }
        }
        row.push(cur);
        if (row.some(function (v) { return String(v).trim() !== ""; })) {
            matrix.push(row);
        }

        if (matrix.length === 0) {
            return { format: "csv", delimiter: delim, columns: [], rows: [], sources: [] };
        }

        var headers = matrix[0].map(function (h, idx) {
            var clean = String(h || "").trim();
            return clean || ("COL_" + (idx + 1));
        });
        var rows = [];
        for (var r = 1; r < matrix.length; r++) {
            var obj = {};
            for (var c = 0; c < headers.length; c++) {
                obj[headers[c]] = matrix[r][c] !== undefined ? String(matrix[r][c]).trim() : "";
            }
            rows.push(obj);
        }
        return { format: "csv", delimiter: delim, columns: headers, rows: rows, sources: [] };
    }

    // ------------------------------------------------------------------
    // 2) JSON / JSONL (achata objetos aninhados com notacao de ponto)
    // ------------------------------------------------------------------
    function flattenObject(obj, prefix, out) {
        var res = out || {};
        if (!obj || typeof obj !== "object") {
            return res;
        }
        var keys = Object.keys(obj);
        for (var i = 0; i < keys.length; i++) {
            var k = keys[i];
            var fullKey = prefix ? (prefix + "." + k) : k;
            var val = obj[k];
            if (val !== null && typeof val === "object" && !Array.isArray(val)) {
                flattenObject(val, fullKey, res);
            } else if (Array.isArray(val)) {
                res[fullKey] = JSON.stringify(val);
            } else {
                res[fullKey] = val === null || val === undefined ? "" : val;
            }
        }
        return res;
    }

    function parseJson(input) {
        var text = (input instanceof Uint8Array || input instanceof ArrayBuffer)
            ? decodeBytes(input instanceof ArrayBuffer ? new Uint8Array(input) : input)
            : String(input || "");
        text = text.trim();
        if (!text) {
            return { format: "json", columns: [], rows: [], sources: [] };
        }
        var items = [];
        try {
            var parsed = JSON.parse(text);
            if (Array.isArray(parsed)) {
                items = parsed;
            } else if (parsed && typeof parsed === "object") {
                var arrKeys = Object.keys(parsed).filter(function (k) { return Array.isArray(parsed[k]); });
                if (arrKeys.length > 0) {
                    items = parsed[arrKeys[0]];
                } else {
                    items = [parsed];
                }
            }
        } catch (eJson) {
            // Tenta JSONL / NDJSON
            var lines = text.split(/\r?\n/);
            for (var i = 0; i < lines.length; i++) {
                var ln = lines[i].trim();
                if (ln) {
                    items.push(JSON.parse(ln));
                }
            }
        }
        var colSet = {};
        var cols = [];
        var rows = items.map(function (it) {
            var flat = flattenObject(it, "", {});
            Object.keys(flat).forEach(function (k) {
                if (!colSet[k]) {
                    colSet[k] = true;
                    cols.push(k);
                }
            });
            return flat;
        });
        return { format: "json", columns: cols, rows: rows, sources: [] };
    }

    // ------------------------------------------------------------------
    // 3) XML (suporta DOMParser no browser e fallback regex em Node)
    // ------------------------------------------------------------------
    function parseXmlFallback(text, recordTag) {
        var clean = String(text || "").replace(/<\?xml[\s\S]*?\?>/gi, "").replace(/<!--[\s\S]*?-->/g, "");
        var tagCounts = {};
        var tagRe = /<([A-Za-z_][\w:.-]*)(?:\s[^>]*)?>/g;
        var m;
        while ((m = tagRe.exec(clean)) !== null) {
            var tn = m[1];
            tagCounts[tn] = (tagCounts[tn] || 0) + 1;
        }
        var candidates = Object.keys(tagCounts).filter(function (t) { return tagCounts[t] >= 2; });
        var chosen = recordTag || (candidates.length > 0 ? candidates[0] : Object.keys(tagCounts)[1] || "");
        if (!chosen) {
            return { format: "xml", recordTag: "", columns: [], rows: [], sources: candidates };
        }
        var recRe = new RegExp("<" + chosen + "(?:\\s[^>]*)?>([\\s\\S]*?)<\\/" + chosen + ">", "gi");
        var leafRe = /<([A-Za-z_][\w:.-]*)(?:\s[^>]*)?>([^<]*)<\/\1>/g;
        var colSet = {};
        var cols = [];
        var rows = [];
        var rm;
        while ((rm = recRe.exec(clean)) !== null) {
            var body = rm[1];
            var obj = {};
            var lm;
            leafRe.lastIndex = 0;
            while ((lm = leafRe.exec(body)) !== null) {
                var k = lm[1];
                var v = lm[2].trim();
                obj[k] = v;
                if (!colSet[k]) {
                    colSet[k] = true;
                    cols.push(k);
                }
            }
            if (Object.keys(obj).length > 0) {
                rows.push(obj);
            }
        }
        return { format: "xml", recordTag: chosen, columns: cols, rows: rows, sources: candidates };
    }

    function flattenXmlElement(el, prefix, out) {
        var res = out || {};
        var children = el.children || [];
        if (children.length === 0) {
            var k = prefix || el.tagName;
            res[k] = (el.textContent || "").trim();
            return res;
        }
        for (var i = 0; i < children.length; i++) {
            var child = children[i];
            var nextPrefix = prefix ? (prefix + "." + child.tagName) : child.tagName;
            flattenXmlElement(child, nextPrefix, res);
        }
        return res;
    }

    function parseXml(input, opts) {
        var options = opts || {};
        var text = (input instanceof Uint8Array || input instanceof ArrayBuffer)
            ? decodeBytes(input instanceof ArrayBuffer ? new Uint8Array(input) : input)
            : String(input || "");
        if (typeof global.DOMParser !== "function") {
            return parseXmlFallback(text, options.recordTag);
        }
        var doc = new global.DOMParser().parseFromString(text, "application/xml");
        if (doc.getElementsByTagName("parsererror").length > 0) {
            return parseXmlFallback(text, options.recordTag);
        }
        var all = doc.getElementsByTagName("*");
        var counts = {};
        var candidateList = [];
        for (var i = 1; i < all.length; i++) {
            var el = all[i];
            if (el.children && el.children.length > 0) {
                counts[el.tagName] = (counts[el.tagName] || 0) + 1;
            }
        }
        Object.keys(counts).forEach(function (k) {
            if (counts[k] >= 1) { candidateList.push(k); }
        });
        candidateList.sort(function (a, b) { return counts[b] - counts[a]; });
        var chosen = options.recordTag || candidateList[0] || "";
        if (!chosen) {
            return { format: "xml", recordTag: "", columns: [], rows: [], sources: candidateList };
        }
        var nodes = doc.getElementsByTagName(chosen);
        var colSet = {};
        var cols = [];
        var rows = [];
        for (var n = 0; n < nodes.length; n++) {
            var flat = flattenXmlElement(nodes[n], "", {});
            Object.keys(flat).forEach(function (k) {
                if (!colSet[k]) { colSet[k] = true; cols.push(k); }
            });
            rows.push(flat);
        }
        return { format: "xml", recordTag: chosen, columns: cols, rows: rows, sources: candidateList };
    }

    // ------------------------------------------------------------------
    // 4) DBF (dBase III/IV/Clipper/VFP binario puro via DataView)
    // ------------------------------------------------------------------
    function parseDbf(input) {
        var bytes = input instanceof Uint8Array ? input : new Uint8Array(input || 0);
        if (bytes.length < 33) {
            throw new Error("Arquivo DBF invalido ou truncado.");
        }
        var dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
        var numRecords = dv.getUint32(4, true);
        var headerLen = dv.getUint16(8, true);
        var recordLen = dv.getUint16(10, true);
        if (headerLen < 33 || recordLen <= 1) {
            throw new Error("Cabecalho DBF invalido.");
        }
        var fields = [];
        var pos = 32;
        while (pos + 32 <= headerLen && bytes[pos] !== 0x0D) {
            var nameBytes = bytes.subarray(pos, pos + 11);
            var endZero = nameBytes.indexOf(0);
            var rawName = decodeBytes(endZero >= 0 ? nameBytes.subarray(0, endZero) : nameBytes, "windows-1252").trim();
            var fType = String.fromCharCode(bytes[pos + 11]);
            var fLen = bytes[pos + 16];
            var fDec = bytes[pos + 17];
            if (rawName) {
                fields.push({ name: rawName, type: fType, length: fLen, decimals: fDec });
            }
            pos += 32;
        }

        var cols = fields.map(function (f) { return f.name; });
        var rows = [];
        var recOffset = headerLen;
        for (var r = 0; r < numRecords; r++) {
            if (recOffset + recordLen > bytes.length) { break; }
            var flag = bytes[recOffset];
            if (flag === 0x1A) { break; } // EOF marker
            if (flag !== 0x2A) { // 0x2A = '*' deletado
                var obj = {};
                var fPos = recOffset + 1;
                for (var f = 0; f < fields.length; f++) {
                    var fld = fields[f];
                    var raw = decodeBytes(bytes.subarray(fPos, fPos + fld.length), "windows-1252").trim();
                    if (fld.type === "N" || fld.type === "F") {
                        var num = parseFloat(raw.replace(",", "."));
                        obj[fld.name] = isNaN(num) ? 0 : num;
                    } else if (fld.type === "L") {
                        obj[fld.name] = (raw === "T" || raw === "t" || raw === "Y" || raw === "y" || raw === "S" || raw === "1");
                    } else if (fld.type === "D" && raw.length === 8) {
                        obj[fld.name] = raw.slice(6, 8) + "/" + raw.slice(4, 6) + "/" + raw.slice(0, 4);
                    } else {
                        obj[fld.name] = raw;
                    }
                    fPos += fld.length;
                }
                rows.push(obj);
            }
            recOffset += recordLen;
        }
        return { format: "dbf", columns: cols, rows: rows, fields: fields, sources: [] };
    }

    // ------------------------------------------------------------------
    // 5) XLSX (Leitor OOXML nativo 100% offline via ZIP + DecompressionStream)
    // ------------------------------------------------------------------
    function inflateRawAsync(u8) {
        if (typeof global.DecompressionStream === "function") {
            var ds = new global.DecompressionStream("deflate-raw");
            var writer = ds.writable.getWriter();
            writer.write(u8);
            writer.close();
            return new Response(ds.readable).arrayBuffer().then(function (ab) {
                return new Uint8Array(ab);
            });
        }
        return Promise.reject(new Error("DecompressionStream indisponivel neste ambiente."));
    }

    function readZipEntriesAsync(u8) {
        var bytes = u8 instanceof Uint8Array ? u8 : new Uint8Array(u8 || 0);
        var dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
        // Procura End of Central Directory (0x06054b50)
        var eocd = -1;
        for (var i = bytes.length - 22; i >= Math.max(0, bytes.length - 65558); i--) {
            if (dv.getUint32(i, true) === 0x06054b50) {
                eocd = i;
                break;
            }
        }
        if (eocd < 0) {
            return Promise.reject(new Error("Arquivo XLSX invalido (assinatura ZIP ausente)."));
        }
        var totalEntries = dv.getUint16(eocd + 10, true);
        var cdOffset = dv.getUint32(eocd + 16, true);
        var entries = {};
        var tasks = [];
        var pos = cdOffset;

        for (var e = 0; e < totalEntries; e++) {
            if (dv.getUint32(pos, true) !== 0x02014b50) { break; }
            var method = dv.getUint16(pos + 10, true);
            var compSize = dv.getUint32(pos + 20, true);
            var nameLen = dv.getUint16(pos + 28, true);
            var extraLen = dv.getUint16(pos + 30, true);
            var commLen = dv.getUint16(pos + 32, true);
            var localOffset = dv.getUint32(pos + 42, true);
            var name = decodeBytes(bytes.subarray(pos + 46, pos + 46 + nameLen), "utf-8");
            pos += 46 + nameLen + extraLen + commLen;

            var lNameLen = dv.getUint16(localOffset + 26, true);
            var lExtraLen = dv.getUint16(localOffset + 28, true);
            var dataStart = localOffset + 30 + lNameLen + lExtraLen;
            var rawSlice = bytes.subarray(dataStart, dataStart + compSize);

            (function (entryName, compMethod, slice) {
                if (compMethod === 0) {
                    entries[entryName] = slice;
                } else if (compMethod === 8) {
                    tasks.push(inflateRawAsync(slice).then(function (inflated) {
                        entries[entryName] = inflated;
                    }));
                }
            })(name, method, rawSlice);
        }
        return Promise.all(tasks).then(function () { return entries; });
    }

    function colLettersToIndex(letters) {
        var idx = 0;
        for (var i = 0; i < letters.length; i++) {
            idx = idx * 26 + (letters.charCodeAt(i) - 64);
        }
        return idx - 1;
    }

    function decodeXmlEntities(s) {
        return String(s || "")
            .replace(/&#x([0-9a-fA-F]+);/g, function (_m, hex) { return String.fromCharCode(parseInt(hex, 16)); })
            .replace(/&#(\d+);/g, function (_m, dec) { return String.fromCharCode(parseInt(dec, 10)); })
            .replace(/&lt;/g, "<")
            .replace(/&gt;/g, ">")
            .replace(/&quot;/g, '"')
            .replace(/&apos;/g, "'")
            .replace(/&amp;/g, "&");
    }

    function parseXlsxAsync(input, opts) {
        var options = opts || {};
        var bytes = input instanceof Uint8Array ? input : new Uint8Array(input || 0);
        return readZipEntriesAsync(bytes).then(function (entries) {
            // Shared strings
            var shared = [];
            if (entries["xl/sharedStrings.xml"]) {
                var ssXml = decodeBytes(entries["xl/sharedStrings.xml"], "utf-8");
                var siRe = /<si\b[^>]*>([\s\S]*?)<\/si>/gi;
                var tRe = /<t\b[^>]*>([\s\S]*?)<\/t>/gi;
                var sm;
                while ((sm = siRe.exec(ssXml)) !== null) {
                    var combined = "";
                    var tm;
                    tRe.lastIndex = 0;
                    while ((tm = tRe.exec(sm[1])) !== null) {
                        combined += decodeXmlEntities(tm[1]);
                    }
                    shared.push(combined);
                }
            }

            // Descobrir abas no workbook.xml
            var sheets = [];
            if (entries["xl/workbook.xml"]) {
                var wbXml = decodeBytes(entries["xl/workbook.xml"], "utf-8");
                var shRe = /<sheet\b[^>]*name="([^"]+)"[^>]*sheetId="(\d+)"[^>]*>/gi;
                var shM;
                var shIdx = 1;
                while ((shM = shRe.exec(wbXml)) !== null) {
                    var targetPath = "xl/worksheets/sheet" + shIdx + ".xml";
                    if (entries[targetPath]) {
                        sheets.push({ name: decodeXmlEntities(shM[1]), path: targetPath });
                    }
                    shIdx++;
                }
            }
            if (sheets.length === 0) {
                Object.keys(entries).sort().forEach(function (k) {
                    if (/^xl\/worksheets\/sheet\d+\.xml$/i.test(k)) {
                        sheets.push({ name: k.split("/").pop().replace(".xml", ""), path: k });
                    }
                });
            }
            if (sheets.length === 0) {
                return { format: "xlsx", sheetName: "", columns: [], rows: [], sources: [] };
            }

            var chosen = sheets[0];
            if (options.sheetName) {
                for (var s = 0; s < sheets.length; s++) {
                    if (sheets[s].name === options.sheetName) { chosen = sheets[s]; break; }
                }
            }

            var sheetXml = decodeBytes(entries[chosen.path], "utf-8");
            var matrix = [];
            var rowRe = /<row\b[^>]*>([\s\S]*?)<\/row>/gi;
            var cellRe = /<c\b([^>]*)>([\s\S]*?)<\/c>/gi;
            var rm;
            while ((rm = rowRe.exec(sheetXml)) !== null) {
                var rowArr = [];
                var cm;
                cellRe.lastIndex = 0;
                while ((cm = cellRe.exec(rm[1])) !== null) {
                    var attrs = cm[1];
                    var cBody = cm[2];
                    var refM = /r="([A-Z]+)\d+"/i.exec(attrs);
                    var typeM = /t="([^"]+)"/i.exec(attrs);
                    var cType = typeM ? typeM[1] : "";
                    var colIdx = refM ? colLettersToIndex(refM[1].toUpperCase()) : rowArr.length;
                    var val = "";
                    if (cType === "inlineStr") {
                        var isM = /<t\b[^>]*>([\s\S]*?)<\/t>/i.exec(cBody);
                        val = isM ? decodeXmlEntities(isM[1]) : "";
                    } else {
                        var vM = /<v\b[^>]*>([\s\S]*?)<\/v>/i.exec(cBody);
                        var rawV = vM ? decodeXmlEntities(vM[1]) : "";
                        if (cType === "s") {
                            val = shared[parseInt(rawV, 10)] || "";
                        } else if (cType === "b") {
                            val = rawV === "1";
                        } else if (cType === "str") {
                            val = rawV;
                        } else if (rawV !== "") {
                            var numV = Number(rawV);
                            val = isNaN(numV) ? rawV : numV;
                        }
                    }
                    rowArr[colIdx] = val;
                }
                if (rowArr.some(function (v) { return v !== undefined && String(v).trim() !== ""; })) {
                    matrix.push(rowArr);
                }
            }

            if (matrix.length === 0) {
                return {
                    format: "xlsx",
                    sheetName: chosen.name,
                    columns: [],
                    rows: [],
                    sources: sheets.map(function (sh) { return sh.name; })
                };
            }

            var headers = [];
            for (var h = 0; h < matrix[0].length; h++) {
                var hText = matrix[0][h] !== undefined ? String(matrix[0][h]).trim() : "";
                headers.push(hText || ("COL_" + (h + 1)));
            }
            var rows = [];
            for (var r = 1; r < matrix.length; r++) {
                var obj = {};
                for (var c = 0; c < headers.length; c++) {
                    obj[headers[c]] = matrix[r][c] !== undefined ? matrix[r][c] : "";
                }
                rows.push(obj);
            }
            return {
                format: "xlsx",
                sheetName: chosen.name,
                columns: headers,
                rows: rows,
                matrix: matrix,
                sources: sheets.map(function (sh) { return sh.name; })
            };
        });
    }

    // ------------------------------------------------------------------
    // 6) Geradores de arquivos de amostra offline (CSV, JSON, XML, DBF, XLSX)
    // ------------------------------------------------------------------
    function buildDbfBytes(columns, rows) {
        var fDefs = columns.map(function (col) {
            var isNum = rows.length > 0 && rows.every(function (r) { return typeof r[col] === "number"; });
            return {
                name: String(col).slice(0, 10),
                type: isNum ? "N" : "C",
                length: isNum ? 14 : 40,
                decimals: isNum ? 2 : 0
            };
        });
        var headerLen = 32 + fDefs.length * 32 + 1;
        var recLen = 1 + fDefs.reduce(function (acc, f) { return acc + f.length; }, 0);
        var buf = new Uint8Array(headerLen + rows.length * recLen + 1);
        var dv = new DataView(buf.buffer);
        buf[0] = 0x03; // dBase III
        buf[1] = 26; buf[2] = 12; buf[3] = 9;
        dv.setUint32(4, rows.length, true);
        dv.setUint16(8, headerLen, true);
        dv.setUint16(10, recLen, true);

        var pos = 32;
        fDefs.forEach(function (f) {
            for (var i = 0; i < f.name.length && i < 11; i++) {
                buf[pos + i] = f.name.charCodeAt(i) & 0xFF;
            }
            buf[pos + 11] = f.type.charCodeAt(0);
            buf[pos + 16] = f.length;
            buf[pos + 17] = f.decimals;
            pos += 32;
        });
        buf[pos] = 0x0D;

        var rPos = headerLen;
        rows.forEach(function (row) {
            buf[rPos] = 0x20; // ativo
            var cPos = rPos + 1;
            fDefs.forEach(function (f) {
                var val = row[f.name];
                var str = "";
                if (f.type === "N") {
                    str = (typeof val === "number" ? val.toFixed(f.decimals) : String(val || "0")).padStart(f.length, " ");
                } else {
                    str = String(val === undefined || val === null ? "" : val).slice(0, f.length).padEnd(f.length, " ");
                }
                for (var k = 0; k < f.length; k++) {
                    buf[cPos + k] = (str.charCodeAt(k) || 0x20) & 0xFF;
                }
                cPos += f.length;
            });
            rPos += recLen;
        });
        buf[rPos] = 0x1A;
        return buf;
    }

    function crc32(u8) {
        var c = 0xFFFFFFFF;
        for (var i = 0; i < u8.length; i++) {
            c ^= u8[i];
            for (var k = 0; k < 8; k++) {
                c = (c >>> 1) ^ (0xEDB88320 & -(c & 1));
            }
        }
        return (c ^ 0xFFFFFFFF) >>> 0;
    }

    function strToUtf8(s) {
        return new TextEncoder().encode(String(s || ""));
    }

    function buildSimpleZip(filesMap) {
        var names = Object.keys(filesMap);
        var localParts = [];
        var centralParts = [];
        var offset = 0;

        names.forEach(function (name) {
            var nameB = strToUtf8(name);
            var dataB = filesMap[name] instanceof Uint8Array ? filesMap[name] : strToUtf8(filesMap[name]);
            var crc = crc32(dataB);

            var lh = new Uint8Array(30 + nameB.length);
            var ldv = new DataView(lh.buffer);
            ldv.setUint32(0, 0x04034b50, true);
            ldv.setUint16(4, 20, true);
            ldv.setUint16(8, 0, true); // stored (sem compressao -> 100% deterministico)
            ldv.setUint32(14, crc, true);
            ldv.setUint32(18, dataB.length, true);
            ldv.setUint32(22, dataB.length, true);
            ldv.setUint16(26, nameB.length, true);
            lh.set(nameB, 30);

            localParts.push(lh, dataB);

            var ch = new Uint8Array(46 + nameB.length);
            var cdv = new DataView(ch.buffer);
            cdv.setUint32(0, 0x02014b50, true);
            cdv.setUint16(4, 20, true);
            cdv.setUint16(6, 20, true);
            cdv.setUint16(10, 0, true);
            cdv.setUint32(16, crc, true);
            cdv.setUint32(20, dataB.length, true);
            cdv.setUint32(24, dataB.length, true);
            cdv.setUint16(28, nameB.length, true);
            cdv.setUint32(42, offset, true);
            ch.set(nameB, 46);
            centralParts.push(ch);

            offset += lh.length + dataB.length;
        });

        var cdSize = centralParts.reduce(function (a, b) { return a + b.length; }, 0);
        var eocd = new Uint8Array(22);
        var edv = new DataView(eocd.buffer);
        edv.setUint32(0, 0x06054b50, true);
        edv.setUint16(8, names.length, true);
        edv.setUint16(10, names.length, true);
        edv.setUint32(12, cdSize, true);
        edv.setUint32(16, offset, true);

        var total = offset + cdSize + 22;
        var out = new Uint8Array(total);
        var cur = 0;
        localParts.concat(centralParts, [eocd]).forEach(function (part) {
            out.set(part, cur);
            cur += part.length;
        });
        return out;
    }

    function escXml(v) {
        return String(v === undefined || v === null ? "" : v)
            .replace(/&/g, "&amp;")
            .replace(/</g, "&lt;")
            .replace(/>/g, "&gt;")
            .replace(/"/g, "&quot;");
    }

    function colIndexToLetters(idx) {
        var n = idx + 1;
        var s = "";
        while (n > 0) {
            var rem = (n - 1) % 26;
            s = String.fromCharCode(65 + rem) + s;
            n = Math.floor((n - 1) / 26);
        }
        return s;
    }

    function buildXlsxBytes(columns, rows, sheetName) {
        var sName = sheetName || "Dados";
        var sheetRows = [];
        var hCells = columns.map(function (c, i) {
            return '<c r="' + colIndexToLetters(i) + '1" t="inlineStr"><is><t>' + escXml(c) + "</t></is></c>";
        }).join("");
        sheetRows.push('<row r="1">' + hCells + "</row>");

        rows.forEach(function (rObj, rIdx) {
            var rNum = rIdx + 2;
            var cells = columns.map(function (c, cIdx) {
                var val = rObj[c];
                var ref = colIndexToLetters(cIdx) + rNum;
                if (typeof val === "number" && !isNaN(val)) {
                    return '<c r="' + ref + '"><v>' + String(val) + "</v></c>";
                }
                return '<c r="' + ref + '" t="inlineStr"><is><t>' + escXml(val) + "</t></is></c>";
            }).join("");
            sheetRows.push('<row r="' + rNum + '">' + cells + "</row>");
        });

        var files = {
            "[Content_Types].xml":
                '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
                '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">' +
                '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>' +
                '<Default Extension="xml" ContentType="application/xml"/>' +
                '<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>' +
                '<Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>' +
                "</Types>",
            "_rels/.rels":
                '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
                '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
                '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>' +
                "</Relationships>",
            "xl/workbook.xml":
                '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
                '<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">' +
                '<sheets><sheet name="' + escXml(sName) + '" sheetId="1" r:id="rId1"/></sheets></workbook>',
            "xl/_rels/workbook.xml.rels":
                '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
                '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
                '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/>' +
                "</Relationships>",
            "xl/worksheets/sheet1.xml":
                '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
                '<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData>' +
                sheetRows.join("") +
                "</sheetData></worksheet>"
        };
        return buildSimpleZip(files);
    }


    // ------------------------------------------------------------------
    // 1b) TXT Protheus (Delimitado | ; TAB , ou Posicional / Largura Fixa SX3)
    // ------------------------------------------------------------------
    function hasConsistentDelimiter(text) {
        var lines = String(text || "").split(/\r?\n/).filter(function (l) { return l.trim() !== ""; }).slice(0, 5);
        if (!lines.length) { return false; }
        var candidates = ["|", ";", "\t", ","];
        for (var i = 0; i < candidates.length; i++) {
            var ch = candidates[i];
            var firstCnt = (lines[0].split(ch).length - 1);
            if (firstCnt >= 1) {
                var ok = true;
                for (var j = 1; j < lines.length; j++) {
                    if ((lines[j].split(ch).length - 1) === 0) { ok = false; break; }
                }
                if (ok) { return true; }
            }
        }
        return false;
    }

    function parseTxt(input, opts) {
        var options = opts || {};
        var text = (input instanceof Uint8Array || input instanceof ArrayBuffer)
            ? decodeBytes(input instanceof ArrayBuffer ? new Uint8Array(input) : input, options.encoding)
            : String(input || "");
        if (text.charCodeAt(0) === 0xFEFF) {
            text = text.slice(1);
        }
        var fields = Array.isArray(options.targetFields) ? options.targetFields : [];
        var mode = options.txtMode || "auto";
        var useFixed = (mode === "fixed") || (mode === "auto" && fields.length > 0 && !hasConsistentDelimiter(text));

        if (useFixed && fields.length > 0) {
            var lines = text.split(/\r?\n/).filter(function (l) { return l.trim() !== ""; });
            var cols = fields.map(function (f) { return f.field || f.name; });
            var widths = fields.map(function (f) { return Math.max(1, parseInt(f.size, 10) || 15); });
            var rows = [];
            for (var li = 0; li < lines.length; li++) {
                var line = lines[li];
                var pos = 0;
                var obj = {};
                var matchesHeader = true;
                for (var ci = 0; ci < cols.length; ci++) {
                    var slice = line.slice(pos, pos + widths[ci]).trim();
                    pos += widths[ci];
                    obj[cols[ci]] = slice;
                    if (slice.toUpperCase() !== String(cols[ci]).toUpperCase()) {
                        matchesHeader = false;
                    }
                }
                if (li === 0 && matchesHeader) { continue; }
                rows.push(obj);
            }
            return {
                format: "txt",
                txtMode: "fixed",
                delimiter: "",
                columns: cols,
                rows: rows,
                sources: ["TXT (Posicional SX3)"]
            };
        }

        // Normaliza linhas no padrao SPED (|campo1|campo2|) removendo pipes vazios nas extremidades
        var rawLines = text.split(/\r?\n/);
        var spedLike = rawLines.some(function (l) {
            var t = l.trim();
            return t.length >= 2 && t.charAt(0) === "|" && t.charAt(t.length - 1) === "|";
        });
        var normText = spedLike
            ? rawLines.map(function (l) {
                var t = l.trim();
                if (t.length >= 2 && t.charAt(0) === "|" && t.charAt(t.length - 1) === "|") {
                    return t.slice(1, -1);
                }
                return l;
            }).join("\n")
            : text;

        var res = parseCsv(normText, options);
        res.format = "txt";
        res.txtMode = "delimited";
        res.sources = ["TXT (Delimitado)"];
        return res;
    }

    function buildTxtDelimited(columns, rows, sep) {
        var d = sep || "|";
        var cols = columns || [];
        var lines = [cols.join(d)];
        (rows || []).forEach(function (r) {
            lines.push(cols.map(function (c) {
                var v = r && r[c] !== undefined && r[c] !== null ? String(r[c]) : "";
                return v.replace(/\r?\n/g, " ");
            }).join(d));
        });
        return lines.join("\r\n");
    }

    function buildTxtFixed(targetFields, rows) {
        var fields = targetFields || [];
        var lines = [];
        (rows || []).forEach(function (r) {
            var line = "";
            fields.forEach(function (f) {
                var fName = f.field || f.name;
                var w = Math.max(1, parseInt(f.size, 10) || 15);
                var raw = (r && r[fName] !== undefined && r[fName] !== null) ? String(r[fName]) : "";
                if (raw.length > w) { raw = raw.slice(0, w); }
                if (f.type === "N") {
                    while (raw.length < w) { raw = " " + raw; }
                } else {
                    while (raw.length < w) { raw = raw + " "; }
                }
                line += raw;
            });
            lines.push(line);
        });
        return lines.join("\r\n");
    }

    function parseFileAsync(fileName, inputBytes, opts) {
        var bytes = inputBytes instanceof Uint8Array ? inputBytes : new Uint8Array(inputBytes || 0);
        var fmt = (opts && opts.format) || detectFormat(fileName, bytes);
        if (fmt === "sqlite") {
            return Promise.resolve({
                format: "sqlite",
                requiresServer: true,
                columns: [],
                rows: [],
                sources: []
            });
        }
        if (fmt === "xlsx") {
            return parseXlsxAsync(bytes, opts);
        }
        try {
            if (fmt === "dbf") {
                return Promise.resolve(parseDbf(bytes));
            }
            if (fmt === "xml") {
                return Promise.resolve(parseXml(bytes, opts));
            }
            if (fmt === "json" || fmt === "jsonl") {
                return Promise.resolve(parseJson(bytes));
            }
            if (fmt === "txt") {
                return Promise.resolve(parseTxt(bytes, opts));
            }
            return Promise.resolve(parseCsv(bytes, opts));
        } catch (err) {
            return Promise.reject(err);
        }
    }

    FWWebEx.ImportParsers = {
        __version: "19.1",
        decodeBytes: decodeBytes,
        detectFormat: detectFormat,
        detectDelimiter: detectDelimiter,
        parseCsv: parseCsv,
        parseTxt: parseTxt,
        parseJson: parseJson,
        parseXml: parseXml,
        parseDbf: parseDbf,
        parseXlsxAsync: parseXlsxAsync,
        parseFileAsync: parseFileAsync,
        buildTxtDelimited: buildTxtDelimited,
        buildTxtFixed: buildTxtFixed,
        buildDbfBytes: buildDbfBytes,
        buildXlsxBytes: buildXlsxBytes
    };
})(typeof window !== "undefined" ? window : globalThis);
