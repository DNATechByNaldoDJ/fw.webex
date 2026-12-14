/*
 * FWWebEx.FileConverter - Fase 19.5 (100% offline no navegador + SQLite nativo no Protheus)
 * Motor Tabular: .xlsx <-> .csv <-> .txt (delimitado/SPED/posicional) <-> .xml <-> .json/.jsonl <-> .dbf <-> .sqlite
 * Motor Documento: .md <-> .html <-> .txt <-> .pdf (PDF 1.4 vetorial puro offline + pdfjsLib opcional)
 * Conversao em lote com empacotamento .ZIP offline.
 */
(function (global) {
    "use strict";

    var FWWebEx = global.FWWebEx = global.FWWebEx || {};
    if (FWWebEx.FileConverter && FWWebEx.FileConverter.__version === "19.5") {
        return;
    }

    var instances = {};

    function escHtml(v) { if (typeof window !== 'undefined' && window.FWWebEx && window.FWWebEx.Safe) return window.FWWebEx.Safe.escHtml(v);
        return String(v === undefined || v === null ? "" : v)
            .replace(/&/g, "&amp;")
            .replace(/</g, "&lt;")
            .replace(/>/g, "&gt;")
            .replace(/"/g, "&quot;")
            .replace(/'/g, "&#39;");
    }

    function decodeEntities(v) {
        var s = String(v === undefined || v === null ? "" : v);
        if (s.indexOf("&") === -1) { return s; }
        if (typeof document !== "undefined" && document.createElement) {
            var ta = document.createElement("textarea");
            ta.innerHTML = s;
            return ta.value;
        }
        return s.replace(/&bull;/g, "-").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">");
    }

    function utf8Bytes(str) {
        if (typeof TextEncoder !== "undefined") {
            return new TextEncoder().encode(String(str || ""));
        }
        var s = unescape(encodeURIComponent(String(str || "")));
        var u8 = new Uint8Array(s.length);
        for (var i = 0; i < s.length; i++) { u8[i] = s.charCodeAt(i); }
        return u8;
    }

    function cp1252Bytes(str) {
        var s = String(str || "");
        var u8 = new Uint8Array(s.length);
        for (var i = 0; i < s.length; i++) {
            var c = s.charCodeAt(i);
            u8[i] = c <= 255 ? c : 63;
        }
        return u8;
    }

    function encodeTextBytes(str, encoding, withBom) {
        var enc = String(encoding || "utf-8").toLowerCase();
        if (enc === "windows-1252" || enc === "cp1252" || enc === "iso-8859-1") {
            return cp1252Bytes(str);
        }
        var raw = utf8Bytes(str);
        if (!withBom) { return raw; }
        var out = new Uint8Array(raw.length + 3);
        out[0] = 0xEF; out[1] = 0xBB; out[2] = 0xBF;
        out.set(raw, 3);
        return out;
    }

    function bytesToBase64(u8) {
        var bin = "";
        var chunk = 0x8000;
        for (var i = 0; i < u8.length; i += chunk) {
            bin += String.fromCharCode.apply(null, u8.subarray(i, i + chunk));
        }
        return btoa(bin);
    }

    function base64ToBytes(b64) {
        var bin = atob(String(b64 || ""));
        var u8 = new Uint8Array(bin.length);
        for (var i = 0; i < bin.length; i++) { u8[i] = bin.charCodeAt(i); }
        return u8;
    }

    // ------------------------------------------------------------------
    // ZIP Store offline (para download em lote)
    // ------------------------------------------------------------------
    var crcTable = null;
    function getCrcTable() {
        if (crcTable) { return crcTable; }
        crcTable = new Uint32Array(256);
        for (var n = 0; n < 256; n++) {
            var c = n;
            for (var k = 0; k < 8; k++) {
                c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1);
            }
            crcTable[n] = c >>> 0;
        }
        return crcTable;
    }

    function crc32(u8) {
        var tbl = getCrcTable();
        var c = 0xFFFFFFFF;
        for (var i = 0; i < u8.length; i++) {
            c = tbl[(c ^ u8[i]) & 0xFF] ^ (c >>> 8);
        }
        return (c ^ 0xFFFFFFFF) >>> 0;
    }

    function buildZipBytes(filesMap) {
        var names = Object.keys(filesMap || {});
        var locals = [];
        var centrals = [];
        var offset = 0;
        for (var i = 0; i < names.length; i++) {
            var name = names[i];
            var nb = utf8Bytes(name);
            var raw = filesMap[name];
            var db = (raw instanceof Uint8Array) ? raw : utf8Bytes(String(raw || ""));
            var crc = crc32(db);

            var lh = new Uint8Array(30 + nb.length);
            var lv = new DataView(lh.buffer);
            lv.setUint32(0, 0x04034b50, true);
            lv.setUint16(4, 20, true);
            lv.setUint16(6, 0x0800, true);
            lv.setUint16(8, 0, true);
            lv.setUint32(14, crc, true);
            lv.setUint32(18, db.length, true);
            lv.setUint32(22, db.length, true);
            lv.setUint16(26, nb.length, true);
            lh.set(nb, 30);
            locals.push(lh, db);

            var ch = new Uint8Array(46 + nb.length);
            var cv = new DataView(ch.buffer);
            cv.setUint32(0, 0x02014b50, true);
            cv.setUint16(4, 20, true);
            cv.setUint16(6, 20, true);
            cv.setUint16(8, 0x0800, true);
            cv.setUint16(10, 0, true);
            cv.setUint32(16, crc, true);
            cv.setUint32(20, db.length, true);
            cv.setUint32(24, db.length, true);
            cv.setUint16(28, nb.length, true);
            cv.setUint32(42, offset, true);
            ch.set(nb, 46);
            centrals.push(ch);

            offset += lh.length + db.length;
        }
        var cSize = centrals.reduce(function (a, b) { return a + b.length; }, 0);
        var eocd = new Uint8Array(22);
        var ev = new DataView(eocd.buffer);
        ev.setUint32(0, 0x06054b50, true);
        ev.setUint16(8, names.length, true);
        ev.setUint16(10, names.length, true);
        ev.setUint32(12, cSize, true);
        ev.setUint32(16, offset, true);

        var total = offset + cSize + 22;
        var out = new Uint8Array(total);
        var pos = 0;
        locals.forEach(function (b) { out.set(b, pos); pos += b.length; });
        centrals.forEach(function (b) { out.set(b, pos); pos += b.length; });
        out.set(eocd, pos);
        return out;
    }

    // ------------------------------------------------------------------
    // Motor de Documentos: Markdown <-> HTML <-> TXT <-> PDF 1.4 offline
    // ------------------------------------------------------------------
    function renderInlineMd(text) {
        var s = escHtml(text);
        s = s.replace(/`([^`]+)`/g, "<code>$1</code>");
        s = s.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
        s = s.replace(/\*([^*]+)\*/g, "<em>$1</em>");
        s = s.replace(/\[([^\]]+)\]\(([^)]+)\)/g, function (_m, lbl, url) {
            var safeUrl = /^\s*javascript:/i.test(url) ? "#" : url;
            return '<a href="' + safeUrl + '" target="_blank" rel="noopener">' + lbl + "</a>";
        });
        return s;
    }

    function markdownToHtmlBody(md) {
        var lines = String(md || "").replace(/\r\n/g, "\n").split("\n");
        var out = [];
        var inCode = false;
        var codeBuf = [];
        var inUl = false;
        var inOl = false;
        var i = 0;

        function closeLists() {
            if (inUl) { out.push("</ul>"); inUl = false; }
            if (inOl) { out.push("</ol>"); inOl = false; }
        }

        while (i < lines.length) {
            var line = lines[i];
            if (/^\s*```/.test(line)) {
                closeLists();
                if (!inCode) {
                    inCode = true;
                    codeBuf = [];
                } else {
                    out.push("<pre><code>" + escHtml(codeBuf.join("\n")) + "</code></pre>");
                    inCode = false;
                }
                i++;
                continue;
            }
            if (inCode) {
                codeBuf.push(line);
                i++;
                continue;
            }
            if (/^\s*$/.test(line)) {
                closeLists();
                i++;
                continue;
            }
            // Tabela GFM
            if (line.indexOf("|") >= 0 && i + 1 < lines.length && /^\s*\|?\s*[-:| ]+\s*\|?\s*$/.test(lines[i + 1])) {
                closeLists();
                var splitRow = function (r) {
                    var t = r.trim();
                    if (t.charAt(0) === "|") { t = t.slice(1); }
                    if (t.charAt(t.length - 1) === "|") { t = t.slice(0, -1); }
                    return t.split("|").map(function (c) { return c.trim(); });
                };
                var headers = splitRow(line);
                i += 2;
                var rowsHtml = [];
                while (i < lines.length && lines[i].indexOf("|") >= 0 && lines[i].trim() !== "") {
                    var cells = splitRow(lines[i]);
                    rowsHtml.push("<tr>" + cells.map(function (c) { return "<td>" + renderInlineMd(c) + "</td>"; }).join("") + "</tr>");
                    i++;
                }
                out.push("<table><thead><tr>" + headers.map(function (h) { return "<th>" + renderInlineMd(h) + "</th>"; }).join("") + "</tr></thead><tbody>" + rowsHtml.join("") + "</tbody></table>");
                continue;
            }
            var hm = /^(#{1,6})\s+(.*)$/.exec(line);
            if (hm) {
                closeLists();
                var lvl = hm[1].length;
                out.push("<h" + lvl + ">" + renderInlineMd(hm[2]) + "</h" + lvl + ">");
                i++;
                continue;
            }
            var bq = /^>\s?(.*)$/.exec(line);
            if (bq) {
                closeLists();
                out.push("<blockquote>" + renderInlineMd(bq[1]) + "</blockquote>");
                i++;
                continue;
            }
            var ul = /^\s*[-*+]\s+(.*)$/.exec(line);
            if (ul) {
                if (inOl) { out.push("</ol>"); inOl = false; }
                if (!inUl) { out.push("<ul>"); inUl = true; }
                out.push("<li>" + renderInlineMd(ul[1]) + "</li>");
                i++;
                continue;
            }
            var ol = /^\s*\d+\.\s+(.*)$/.exec(line);
            if (ol) {
                if (inUl) { out.push("</ul>"); inUl = false; }
                if (!inOl) { out.push("<ol>"); inOl = true; }
                out.push("<li>" + renderInlineMd(ol[1]) + "</li>");
                i++;
                continue;
            }
            closeLists();
            out.push("<p>" + renderInlineMd(line) + "</p>");
            i++;
        }
        closeLists();
        if (inCode) {
            out.push("<pre><code>" + escHtml(codeBuf.join("\n")) + "</code></pre>");
        }
        return out.join("\n");
    }

    function markdownToHtml(md, title) {
        var body = markdownToHtmlBody(md);
        return '<!DOCTYPE html>\n<html lang="pt-BR">\n<head>\n<meta charset="UTF-8">\n<title>' + escHtml(title || "Documento Convertido") + "</title>\n" +
            "<style>body{font-family:system-ui,-apple-system,sans-serif;max-width:960px;margin:24px auto;padding:0 16px;line-height:1.6;color:#1f2328}table{border-collapse:collapse;width:100%;margin:12px 0}th,td{border:1px solid #d0d7de;padding:6px 10px;text-align:left}th{background:#f6f8fa}pre{background:#f6f8fa;padding:12px;border-radius:6px;overflow:auto}code{font-family:ui-monospace,monospace;font-size:0.9em}blockquote{border-left:4px solid #d0d7de;margin:8px 0;padding:4px 12px;color:#57606a}</style>\n" +
            "</head>\n<body>\n" + body + "\n</body>\n</html>";
    }

    function htmlToMarkdown(html) {
        var s = String(html || "");
        var bodyM = /<body[^>]*>([\s\S]*?)<\/body>/i.exec(s);
        if (bodyM) { s = bodyM[1]; }
        s = s.replace(/<script[\s\S]*?<\/script>/gi, "");
        s = s.replace(/<style[\s\S]*?<\/style>/gi, "");
        s = s.replace(/<pre[^>]*>\s*<code[^>]*>([\s\S]*?)<\/code>\s*<\/pre>/gi, function (_m, c) {
            return "\n```\n" + decodeEntities(c).trim() + "\n```\n\n";
        });
        // Tabelas HTML -> Markdown GFM
        s = s.replace(/<table[^>]*>([\s\S]*?)<\/table>/gi, function (_m, inner) {
            var trMatches = inner.match(/<tr[^>]*>[\s\S]*?<\/tr>/gi) || [];
            if (!trMatches.length) { return ""; }
            var mdRows = trMatches.map(function (tr) {
                var cells = tr.match(/<t[hd][^>]*>[\s\S]*?<\/t[hd]>/gi) || [];
                return "| " + cells.map(function (c) {
                    return decodeEntities(c.replace(/<[^>]+>/g, "")).replace(/\s+/g, " ").trim();
                }).join(" | ") + " |";
            });
            if (mdRows.length >= 1) {
                var colCount = (mdRows[0].match(/\|/g) || []).length - 1;
                var sep = "| " + new Array(Math.max(1, colCount)).fill("---").join(" | ") + " |";
                mdRows.splice(1, 0, sep);
            }
            return "\n" + mdRows.join("\n") + "\n\n";
        });
        for (var h = 6; h >= 1; h--) {
            var reH = new RegExp("<h" + h + "[^>]*>([\\s\\S]*?)<\\/h" + h + ">", "gi");
            s = s.replace(reH, function (_m, c) {
                return "\n" + new Array(h + 1).join("#") + " " + decodeEntities(c.replace(/<[^>]+>/g, "")).trim() + "\n\n";
            });
        }
        s = s.replace(/<a[^>]*href=["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi, function (_m, href, txt) {
            return "[" + decodeEntities(txt.replace(/<[^>]+>/g, "")).trim() + "](" + href + ")";
        });
        s = s.replace(/<(?:strong|b)[^>]*>([\s\S]*?)<\/(?:strong|b)>/gi, "**$1**");
        s = s.replace(/<(?:em|i)[^>]*>([\s\S]*?)<\/(?:em|i)>/gi, "*$1*");
        s = s.replace(/<code[^>]*>([\s\S]*?)<\/code>/gi, "`$1`");
        s = s.replace(/<blockquote[^>]*>([\s\S]*?)<\/blockquote>/gi, function (_m, c) {
            return "\n> " + decodeEntities(c.replace(/<[^>]+>/g, "")).trim() + "\n\n";
        });
        s = s.replace(/<li[^>]*>([\s\S]*?)<\/li>/gi, function (_m, c) {
            return "- " + decodeEntities(c.replace(/<[^>]+>/g, "")).replace(/\s+/g, " ").trim() + "\n";
        });
        s = s.replace(/<br\s*\/?>/gi, "\n");
        s = s.replace(/<\/(?:p|div|ul|ol)>/gi, "\n\n");
        s = s.replace(/<[^>]+>/g, "");
        return decodeEntities(s).replace(/\n{3,}/g, "\n\n").trim();
    }

    function htmlToText(html) {
        return htmlToMarkdown(html)
            .replace(/^#{1,6}\s+/gm, "")
            .replace(/\*\*([^*]+)\*\*/g, "$1")
            .replace(/\*([^*]+)\*/g, "$1")
            .replace(/`([^`]+)`/g, "$1")
            .replace(/\[([^\]]+)\]\(([^)]+)\)/g, "$1 ($2)");
    }

    // Gerador PDF 1.4 vetorial puro 100% offline (WinAnsiEncoding, A4, paginacao automatica)
    function sanitizePdfLine(str) {
        var s = String(str || "")
            .replace(/[^\x20-\xFF]/g, " ")
            .replace(/\\/g, "\\\\")
            .replace(/\(/g, "\\(")
            .replace(/\)/g, "\\)");
        return s;
    }

    function wrapTextLines(text, maxChars) {
        var out = [];
        var raw = String(text || "").replace(/\r\n/g, "\n").split("\n");
        for (var i = 0; i < raw.length; i++) {
            var line = raw[i];
            if (line.length <= maxChars) {
                out.push(line);
                continue;
            }
            var cur = line;
            while (cur.length > maxChars) {
                var cut = cur.lastIndexOf(" ", maxChars);
                if (cut < 12) { cut = maxChars; }
                out.push(cur.slice(0, cut));
                cur = cur.slice(cut).trimLeft ? cur.slice(cut).trimLeft() : cur.slice(cut).replace(/^\s+/, "");
            }
            if (cur.length) { out.push(cur); }
        }
        return out;
    }

    function textToPdfBytes(text, title) {
        var lines = wrapTextLines(text, 92);
        var linesPerPage = 52;
        var pages = [];
        for (var i = 0; i < lines.length; i += linesPerPage) {
            pages.push(lines.slice(i, i + linesPerPage));
        }
        if (!pages.length) { pages.push([""]); }

        // Objetos PDF: 1=Catalog, 2=Pages, 3=Font, depois pares (Page, Content)
        var objects = [];
        objects.push("1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n");
        var pageKids = [];
        for (var p = 0; p < pages.length; p++) {
            pageKids.push((4 + p * 2) + " 0 R");
        }
        objects.push("2 0 obj\n<< /Type /Pages /Kids [ " + pageKids.join(" ") + " ] /Count " + pages.length + " >>\nendobj\n");
        objects.push("3 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Courier /Encoding /WinAnsiEncoding >>\nendobj\n");

        for (var pi = 0; pi < pages.length; pi++) {
            var pageObjNum = 4 + pi * 2;
            var contentObjNum = 5 + pi * 2;
            var streamLines = [
                "BT",
                "/F1 9 Tf",
                "40 806 Td",
                "(" + sanitizePdfLine((title || "FWWebEx FileConverter") + " - Pagina " + (pi + 1) + "/" + pages.length) + ") Tj",
                "0 -18 Td",
                "/F1 8.5 Tf"
            ];
            var pLines = pages[pi];
            for (var li = 0; li < pLines.length; li++) {
                streamLines.push("(" + sanitizePdfLine(pLines[li]) + ") Tj");
                streamLines.push("0 -13.8 Td");
            }
            streamLines.push("ET");
            var stream = streamLines.join("\n");
            objects.push(pageObjNum + " 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 3 0 R >> >> /Contents " + contentObjNum + " 0 R >>\nendobj\n");
            objects.push(contentObjNum + " 0 obj\n<< /Length " + stream.length + " >>\nstream\n" + stream + "\nendstream\nendobj\n");
        }

        var header = "%PDF-1.4\n";
        var offsets = [0];
        var body = header;
        for (var oi = 0; oi < objects.length; oi++) {
            offsets.push(body.length);
            body += objects[oi];
        }
        var xrefPos = body.length;
        body += "xref\n0 " + (objects.length + 1) + "\n";
        body += "0000000000 65535 f \n";
        for (var xi = 1; xi < offsets.length; xi++) {
            var off = String(offsets[xi]);
            while (off.length < 10) { off = "0" + off; }
            body += off + " 00000 n \n";
        }
        body += "trailer\n<< /Size " + (objects.length + 1) + " /Root 1 0 R >>\nstartxref\n" + xrefPos + "\n%%EOF";
        return cp1252Bytes(body);
    }

    function extractPdfTextAsync(u8) {
        if (global.pdfjsLib && typeof global.pdfjsLib.getDocument === "function") {
            return global.pdfjsLib.getDocument({ data: u8 }).promise.then(function (pdf) {
                var pagePromises = [];
                for (var p = 1; p <= pdf.numPages; p++) {
                    pagePromises.push(pdf.getPage(p).then(function (page) {
                        return page.getTextContent().then(function (tc) {
                            return tc.items.map(function (it) { return it.str; }).join(" ");
                        });
                    }));
                }
                return Promise.all(pagePromises).then(function (texts) {
                    return texts.map(function (t, idx) {
                        return "## Pagina " + (idx + 1) + "\n\n" + t;
                    }).join("\n\n");
                });
            });
        }
        // Fallback offline leve para PDFs de texto simples (ex: gerados pelo proprio FWWebEx)
        var raw = "";
        for (var i = 0; i < u8.length; i++) { raw += String.fromCharCode(u8[i]); }
        var extracted = [];
        var re = /\(([^()]*)\)\s*Tj/g;
        var m;
        while ((m = re.exec(raw)) !== null) {
            var txt = m[1].replace(/\\\(/g, "(").replace(/\\\)/g, ")").replace(/\\\\/g, "\\");
            if (txt.trim()) { extracted.push(txt); }
        }
        if (extracted.length > 0) {
            return Promise.resolve(extracted.join("\n"));
        }
        return Promise.resolve("[Aviso] Este PDF usa streams comprimidos ou imagem escaneada. Ative WebExFeaturePDFJS (PDF.js) para extracao completa de texto.");
    }

    // ------------------------------------------------------------------
    // Conversores Tabulares -> Todos os destinos
    // ------------------------------------------------------------------
    function tabularToMarkdown(columns, rows) {
        var cols = columns || [];
        if (!cols.length) { return ""; }
        var lines = [
            "| " + cols.join(" | ") + " |",
            "| " + cols.map(function () { return "---"; }).join(" | ") + " |"
        ];
        (rows || []).forEach(function (r) {
            lines.push("| " + cols.map(function (c) {
                return String(r && r[c] !== undefined && r[c] !== null ? r[c] : "").replace(/\|/g, "\\|").replace(/\r?\n/g, " ");
            }).join(" | ") + " |");
        });
        return lines.join("\n");
    }

    function tabularToXml(columns, rows, recordTag) {
        var tag = (recordTag || "record").replace(/[^a-zA-Z0-9_]/g, "") || "record";
        var cols = columns || [];
        var escXml = function (s) {
            return String(s === undefined || s === null ? "" : s)
                .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
        };
        var items = (rows || []).map(function (r) {
            return "  <" + tag + ">" + cols.map(function (c) {
                var cTag = String(c).replace(/[^a-zA-Z0-9_]/g, "_") || "col";
                return "<" + cTag + ">" + escXml(r[c]) + "</" + cTag + ">";
            }).join("") + "</" + tag + ">";
        }).join("\n");
        return '<?xml version="1.0" encoding="UTF-8"?>\n<records>\n' + items + "\n</records>";
    }

    function convertTabular(columns, rows, targetFmt, opts) {
        var options = opts || {};
        var fmt = String(targetFmt || "csv").toLowerCase();
        var cols = columns || [];
        var data = rows || [];
        var enc = options.encoding || "utf-8";
        var sep = options.delimiter || ";";
        var sheetName = options.sheetName || "Dados";

        if (fmt === "xlsx") {
            return {
                ext: "xlsx",
                mime: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
                bytes: FWWebEx.ImportParsers.buildXlsxBytes(cols, data, sheetName),
                previewText: "Arquivo binario OOXML (.xlsx) pronto: " + data.length + " linha(s), " + cols.length + " coluna(s)."
            };
        }
        if (fmt === "dbf") {
            return {
                ext: "dbf",
                mime: "application/octet-stream",
                bytes: FWWebEx.ImportParsers.buildDbfBytes(cols, data),
                previewText: "Arquivo binario dBase III (.dbf) pronto: " + data.length + " registro(s), " + cols.length + " campo(s)."
            };
        }
        if (fmt === "csv") {
            var csvStr = cols.join(sep) + "\r\n" + data.map(function (r) {
                return cols.map(function (c) {
                    var v = String(r && r[c] !== undefined && r[c] !== null ? r[c] : "");
                    if (v.indexOf(sep) >= 0 || v.indexOf('"') >= 0 || v.indexOf("\n") >= 0) {
                        v = '"' + v.replace(/"/g, '""') + '"';
                    }
                    return v;
                }).join(sep);
            }).join("\r\n");
            return {
                ext: "csv",
                mime: "text/csv;charset=" + enc,
                bytes: encodeTextBytes(csvStr, enc, enc === "utf-8"),
                previewText: csvStr.slice(0, 6000)
            };
        }
        if (fmt === "txt") {
            var txtStr = options.txtStyle === "fixed"
                ? FWWebEx.ImportParsers.buildTxtFixed(cols.map(function (c) { return { field: c, type: "C", size: 20 }; }), data)
                : FWWebEx.ImportParsers.buildTxtDelimited(cols, data, options.delimiter || "|");
            return {
                ext: "txt",
                mime: "text/plain;charset=" + enc,
                bytes: encodeTextBytes(txtStr, enc, false),
                previewText: txtStr.slice(0, 6000)
            };
        }
        if (fmt === "json") {
            var jsonStr = JSON.stringify(data, null, 2);
            return {
                ext: "json",
                mime: "application/json;charset=utf-8",
                bytes: utf8Bytes(jsonStr),
                previewText: jsonStr.slice(0, 6000)
            };
        }
        if (fmt === "jsonl") {
            var jlStr = data.map(function (r) { return JSON.stringify(r); }).join("\n");
            return {
                ext: "jsonl",
                mime: "application/x-ndjson;charset=utf-8",
                bytes: utf8Bytes(jlStr),
                previewText: jlStr.slice(0, 6000)
            };
        }
        if (fmt === "xml") {
            var xmlStr = tabularToXml(cols, data, options.recordTag || "record");
            return {
                ext: "xml",
                mime: "application/xml;charset=utf-8",
                bytes: utf8Bytes(xmlStr),
                previewText: xmlStr.slice(0, 6000)
            };
        }
        if (fmt === "md") {
            var mdStr = tabularToMarkdown(cols, data);
            return {
                ext: "md",
                mime: "text/markdown;charset=utf-8",
                bytes: utf8Bytes(mdStr),
                previewText: mdStr.slice(0, 6000)
            };
        }
        if (fmt === "html") {
            var htmlStr = markdownToHtml(tabularToMarkdown(cols, data), sheetName);
            return {
                ext: "html",
                mime: "text/html;charset=utf-8",
                bytes: utf8Bytes(htmlStr),
                previewHtml: markdownToHtmlBody(tabularToMarkdown(cols, data.slice(0, 40))),
                previewText: htmlStr.slice(0, 6000)
            };
        }
        if (fmt === "pdf") {
            var plainTbl = cols.join(" | ") + "\n" + new Array(80).join("-") + "\n" +
                data.map(function (r) {
                    return cols.map(function (c) { return String(r && r[c] !== undefined ? r[c] : ""); }).join(" | ");
                }).join("\n");
            return {
                ext: "pdf",
                mime: "application/pdf",
                bytes: textToPdfBytes(plainTbl, sheetName),
                previewText: "PDF vetorial pronto (" + data.length + " linhas)."
            };
        }
        throw new Error("Formato de destino tabular nao suportado: " + fmt);
    }

    function convertDocument(text, sourceFmt, targetFmt, title, encoding) {
        var src = String(sourceFmt || "md").toLowerCase();
        var dst = String(targetFmt || "html").toLowerCase();
        var enc = encoding || "utf-8";
        var md = src === "html" ? htmlToMarkdown(text) : String(text || "");

        if (dst === "md") {
            return {
                ext: "md",
                mime: "text/markdown;charset=utf-8",
                bytes: utf8Bytes(md),
                previewText: md.slice(0, 6000)
            };
        }
        if (dst === "html") {
            var html = src === "html" ? String(text || "") : markdownToHtml(md, title);
            return {
                ext: "html",
                mime: "text/html;charset=utf-8",
                bytes: utf8Bytes(html),
                previewHtml: markdownToHtmlBody(md),
                previewText: html.slice(0, 6000)
            };
        }
        if (dst === "txt") {
            var plain = src === "html" ? htmlToText(text) : htmlToText(markdownToHtmlBody(md));
            return {
                ext: "txt",
                mime: "text/plain;charset=" + enc,
                bytes: encodeTextBytes(plain, enc, false),
                previewText: plain.slice(0, 6000)
            };
        }
        if (dst === "pdf") {
            var pdfText = src === "html" ? htmlToText(text) : htmlToText(markdownToHtmlBody(md));
            return {
                ext: "pdf",
                mime: "application/pdf",
                bytes: textToPdfBytes(pdfText, title || "Documento"),
                previewText: "PDF vetorial 1.4 gerado offline (" + pdfText.length + " caracteres)."
            };
        }
        throw new Error("Formato de destino documento nao suportado: " + dst);
    }

    function detectKind(fileName, u8) {
        var ext = String(fileName || "").toLowerCase().split(".").pop();
        if (ext === "md" || ext === "markdown") { return { kind: "document", format: "md" }; }
        if (ext === "html" || ext === "htm") { return { kind: "document", format: "html" }; }
        if (ext === "pdf") { return { kind: "document", format: "pdf" }; }
        var fmt = FWWebEx.ImportParsers ? FWWebEx.ImportParsers.detectFormat(fileName, u8) : ext;
        return { kind: "tabular", format: fmt };
    }

    // ------------------------------------------------------------------
    // Ponte TWebChannel (para leitura e geracao de .SQLite no Protheus)
    // ------------------------------------------------------------------
    function sendAction(instanceId, payload) {
        var reqId = "conv_" + Date.now() + "_" + Math.floor(Math.random() * 100000);
        var req = Object.assign({ id: reqId, browseId: instanceId }, payload || {});
        if (!FWWebEx.TWebChannel || typeof FWWebEx.TWebChannel.send !== "function") {
            return Promise.resolve({ ok: false, offline: true, error: "TWebChannel indisponivel (modo offline)." });
        }
        return new Promise(function (resolve) {
            var settled = false;
            var timer = setTimeout(function () {
                if (!settled) { settled = true; resolve({ ok: false, error: "Timeout na comunicacao com o Protheus." }); }
            }, 30000);

            var unsub = FWWebEx.TWebChannel.onAdvplToJs(function (evName, content) {
                if (evName !== "FWWEBEX_CONVERTER_ACTION_RESULT") { return; }
                var data = content;
                if (typeof data === "string") {
                    try { data = JSON.parse(data); } catch (e) { return; }
                }
                if (data && data.id === reqId && !settled) {
                    settled = true;
                    clearTimeout(timer);
                    if (typeof unsub === "function") { unsub(); }
                    resolve(data);
                }
            });
            FWWebEx.TWebChannel.send("FWWEBEX_CONVERTER_ACTION", JSON.stringify(req));
        });
    }

    function uploadSqliteToServer(instanceId, fileName, u8, onProgress) {
        var sessionId = "csq_" + Date.now();
        var chunkSize = 48 * 1024;
        var totalChunks = Math.max(1, Math.ceil(u8.length / chunkSize));
        var idx = 0;
        if (typeof onProgress === "function") { onProgress(0, totalChunks); }
        function next() {
            var slice = u8.subarray(idx * chunkSize, (idx + 1) * chunkSize);
            return sendAction(instanceId, {
                op: "UPLOAD_CHUNK",
                sessionId: sessionId,
                fileName: fileName,
                chunkIndex: idx,
                totalChunks: totalChunks,
                dataBase64: bytesToBase64(slice)
            }).then(function (res) {
                if (!res || !res.ok) {
                    throw new Error((res && res.error) || "Falha no upload do arquivo SQLite.");
                }
                idx++;
                if (typeof onProgress === "function") { onProgress(idx, totalChunks); }
                if (idx < totalChunks) { return next(); }
                return sendAction(instanceId, {
                    op: "SQLITE_TABLES",
                    sessionId: sessionId,
                    serverPath: res.serverPath
                });
            });
        }
        return next();
    }

    function triggerDownload(data, fileName, mime) {
        if (typeof document === "undefined" || typeof Blob === "undefined") { return false; }
        var blob = new Blob([data], { type: mime || "application/octet-stream" });
        var url = URL.createObjectURL(blob);
        var a = document.createElement("a");
        a.href = url;
        a.download = fileName;
        document.body.appendChild(a);
        a.click();
        setTimeout(function () {
            document.body.removeChild(a);
            URL.revokeObjectURL(url);
        }, 250);
        return true;
    }

    function stripExt(name) {
        var s = String(name || "arquivo");
        var idx = s.lastIndexOf(".");
        return idx > 0 ? s.slice(0, idx) : s;
    }

    function getMsgCount() {
        try {
            if (FWWebEx.MessageCenter && typeof FWWebEx.MessageCenter.getMessages === "function") {
                return FWWebEx.MessageCenter.getMessages().length;
            }
        } catch (e) { /* ignora */ }
        return 0;
    }

    // ------------------------------------------------------------------
    // UI Interativa
    // ------------------------------------------------------------------
    function mount(hostId, cfg) {
        if (typeof document === "undefined") { return null; }
        var host = document.getElementById(hostId);
        if (!host) { return null; }

        var state = {
            id: hostId,
            cfg: cfg || {},
            items: [],
            activeIdx: 0,
            targetFormat: "xlsx",
            delimiter: ";",
            encoding: "utf-8",
            txtStyle: "delimited",
            sheetName: "Dados",
            busy: false,
            progress: null,
            notice: "",
            noticeLevel: "info"
        };
        instances[hostId] = state;

        function notify(msg, lvl) {
            state.notice = msg;
            state.noticeLevel = lvl || "info";
            try {
                if (FWWebEx.FormView && typeof FWWebEx.FormView.showFeedback === "function") {
                    FWWebEx.FormView.showFeedback(hostId, msg, lvl || "info", {
                        source: "FileConverter",
                        feedbackMode: "TOAST",
                        toastEnabled: true,
                        toastPosition: "top-center"
                    });
                }
            } catch (e) { /* ignora */ }
        }

        function setProgress(label, pct, detail) {
            state.progress = label ? { label: label, pct: Math.round(pct || 0), detail: detail || "" } : null;
        }

        function loadOneFile(fileName, u8) {
            var info = detectKind(fileName, u8);
            var item = {
                fileName: fileName,
                kind: info.kind,
                format: info.format,
                rawBytes: u8,
                columns: [],
                rows: [],
                sources: [],
                selectedSource: "",
                serverPath: "",
                docText: ""
            };

            if (info.kind === "document") {
                if (info.format === "pdf") {
                    return extractPdfTextAsync(u8).then(function (txt) {
                        item.docText = txt;
                        return item;
                    });
                }
                item.docText = FWWebEx.ImportParsers.decodeBytes(u8);
                return Promise.resolve(item);
            }

            if (info.format === "sqlite") {
                return uploadSqliteToServer(hostId, fileName, u8, function (done, total) {
                    setProgress("Enviando SQLite para o Protheus...", (done / total) * 100, "Bloco " + done + "/" + total);
                    render();
                }).then(function (tblRes) {
                    setProgress(null);
                    if (!tblRes || !tblRes.ok) {
                        throw new Error((tblRes && tblRes.error) || "Nao foi possivel abrir banco SQLite no servidor.");
                    }
                    item.serverPath = tblRes.serverPath || "";
                    item.sources = tblRes.tables || [];
                    item.selectedSource = item.sources[0] || "";
                    if (!item.selectedSource) { return item; }
                    return sendAction(hostId, {
                        op: "SQLITE_READ",
                        serverPath: item.serverPath,
                        table: item.selectedSource
                    }).then(function (rd) {
                        if (rd && rd.ok) {
                            item.columns = rd.columns || [];
                            item.rows = rd.rows || [];
                        }
                        return item;
                    });
                });
            }

            return FWWebEx.ImportParsers.parseFileAsync(fileName, u8).then(function (parsed) {
                item.columns = parsed.columns || [];
                item.rows = parsed.rows || [];
                item.sources = parsed.sources || [];
                item.selectedSource = parsed.sheetName || parsed.recordTag || (item.sources[0] || "");
                return item;
            });
        }

        function addFiles(fileList) {
            var arr = Array.prototype.slice.call(fileList || []);
            if (!arr.length) { return; }
            state.busy = true;
            setProgress("Lendo arquivo(s)...", 10, "0 / " + arr.length);
            render();

            var chain = Promise.resolve();
            var loaded = [];
            arr.forEach(function (file, idx) {
                chain = chain.then(function () {
                    return file.arrayBuffer().then(function (ab) {
                        return loadOneFile(file.name, new Uint8Array(ab));
                    }).then(function (item) {
                        loaded.push(item);
                        setProgress("Lendo arquivo(s)...", ((idx + 1) / arr.length) * 100, (idx + 1) + " / " + arr.length);
                        render();
                    });
                });
            });

            chain.then(function () {
                state.busy = false;
                setProgress(null);
                state.items = loaded;
                state.activeIdx = 0;
                var first = state.items[0];
                if (first) {
                    state.targetFormat = first.kind === "document"
                        ? (first.format === "md" ? "html" : (first.format === "html" ? "md" : "md"))
                        : (first.format === "xlsx" ? "csv" : "xlsx");
                }
                notify(loaded.length + " arquivo(s) carregado(s) e pronto(s) para conversao.", "success");
                render();
            }).catch(function (err) {
                state.busy = false;
                setProgress(null);
                notify("Erro ao carregar arquivo: " + (err && err.message ? err.message : String(err)), "danger");
                render();
            });
        }

        function convertItemAsync(item) {
            if (item.kind === "document") {
                return Promise.resolve(convertDocument(item.docText, item.format, state.targetFormat, stripExt(item.fileName), state.encoding));
            }
            if (state.targetFormat === "sqlite") {
                return sendAction(hostId, {
                    op: "SQLITE_EXPORT",
                    tableName: state.sheetName || stripExt(item.fileName),
                    columns: item.columns,
                    rows: item.rows
                }).then(function (res) {
                    if (!res || !res.ok || !res.dataBase64) {
                        throw new Error((res && res.error) || "Falha ao gerar banco SQLite no Protheus.");
                    }
                    return {
                        ext: "sqlite",
                        mime: "application/x-sqlite3",
                        bytes: base64ToBytes(res.dataBase64),
                        previewText: "Banco SQLite gerado no Protheus (" + item.rows.length + " linhas)."
                    };
                });
            }
            return Promise.resolve(convertTabular(item.columns, item.rows, state.targetFormat, {
                delimiter: state.delimiter,
                encoding: state.encoding,
                txtStyle: state.txtStyle,
                sheetName: state.sheetName || stripExt(item.fileName)
            }));
        }

        function downloadActive() {
            var item = state.items[state.activeIdx];
            if (!item) { return; }
            state.busy = true;
            setProgress("Convertendo " + item.fileName + "...", 50, state.targetFormat.toUpperCase());
            render();
            convertItemAsync(item).then(function (out) {
                state.busy = false;
                setProgress(null);
                var fname = stripExt(item.fileName) + "." + out.ext;
                triggerDownload(out.bytes, fname, out.mime);
                notify("Convertido com sucesso: " + fname, "success");
                render();
            }).catch(function (err) {
                state.busy = false;
                setProgress(null);
                notify("Erro na conversao: " + (err && err.message ? err.message : String(err)), "danger");
                render();
            });
        }

        function downloadBatchZip() {
            if (!state.items.length) { return; }
            state.busy = true;
            setProgress("Convertendo lote para .ZIP...", 5, "0 / " + state.items.length);
            render();
            var filesMap = {};
            var chain = Promise.resolve();
            state.items.forEach(function (item, idx) {
                chain = chain.then(function () {
                    return convertItemAsync(item).then(function (out) {
                        filesMap[stripExt(item.fileName) + "." + out.ext] = out.bytes;
                        setProgress("Convertendo lote para .ZIP...", ((idx + 1) / state.items.length) * 100, (idx + 1) + " / " + state.items.length);
                        render();
                    });
                });
            });
            chain.then(function () {
                state.busy = false;
                setProgress(null);
                var zipBytes = buildZipBytes(filesMap);
                triggerDownload(zipBytes, "fwwebex_convertidos_" + state.targetFormat + ".zip", "application/zip");
                notify("Lote convertido: " + Object.keys(filesMap).length + " arquivo(s) empacotados em .ZIP.", "success");
                render();
            }).catch(function (err) {
                state.busy = false;
                setProgress(null);
                notify("Erro no lote: " + (err && err.message ? err.message : String(err)), "danger");
                render();
            });
        }

        function loadSample(kind) {
            var rows = [
                { CODIGO: "PRD-001", DESCRICAO: "NOTEBOOK PRO 16", TIPO: "PA", PRECO: 6490.00 },
                { CODIGO: "PRD-002", DESCRICAO: "MONITOR 4K IPS", TIPO: "PA", PRECO: 2190.50 },
                { CODIGO: "PRD-003", DESCRICAO: "TECLADO MECANICO", TIPO: "PA", PRECO: 349.90 }
            ];
            var cols = ["CODIGO", "DESCRICAO", "TIPO", "PRECO"];
            if (kind === "csv") {
                var csv = cols.join(";") + "\n" + rows.map(function (r) { return cols.map(function (c) { return r[c]; }).join(";"); }).join("\n");
                loadOneFile("produtos_demo.csv", utf8Bytes(csv)).then(function (it) { state.items = [it]; state.activeIdx = 0; state.targetFormat = "xlsx"; notify("Exemplo .CSV carregado.", "info"); render(); });
            } else if (kind === "dbf") {
                var db = FWWebEx.ImportParsers.buildDbfBytes(cols, rows);
                loadOneFile("produtos_demo.dbf", db).then(function (it) { state.items = [it]; state.activeIdx = 0; state.targetFormat = "json"; notify("Exemplo .DBF carregado.", "info"); render(); });
            } else if (kind === "md") {
                var md = "# Relatorio FWWebEx\n\nConversor offline de documentos no **Protheus**.\n\n| Codigo | Produto | Preco |\n| --- | --- | --- |\n| PRD-001 | Notebook Pro 16 | 6490.00 |\n| PRD-002 | Monitor 4K IPS | 2190.50 |\n\n- Conversao 100% offline\n- Suporte a `.md`, `.html`, `.txt` e `.pdf`\n";
                loadOneFile("relatorio_demo.md", utf8Bytes(md)).then(function (it) { state.items = [it]; state.activeIdx = 0; state.targetFormat = "html"; notify("Exemplo .MD carregado.", "info"); render(); });
            } else if (kind === "html") {
                var html = markdownToHtml("# Documento HTML Demo\n\nExemplo pronto para converter em **Markdown** ou **PDF**.", "Demo");
                loadOneFile("documento_demo.html", utf8Bytes(html)).then(function (it) { state.items = [it]; state.activeIdx = 0; state.targetFormat = "md"; notify("Exemplo .HTML carregado.", "info"); render(); });
            }
        }

        function render() {
            var active = state.items[state.activeIdx] || null;
            var isDoc = active && active.kind === "document";
            var targetOpts = isDoc
                ? [
                    ["html", "HTML (.html)"],
                    ["md", "Markdown (.md)"],
                    ["pdf", "PDF Vetorial (.pdf)"],
                    ["txt", "Texto Puro (.txt)"]
                ]
                : [
                    ["xlsx", "Excel Nativo (.xlsx)"],
                    ["csv", "CSV (.csv)"],
                    ["txt", "TXT Protheus (.txt)"],
                    ["json", "JSON (.json)"],
                    ["jsonl", "JSON Lines (.jsonl)"],
                    ["xml", "XML (.xml)"],
                    ["dbf", "dBase III (.dbf)"],
                    ["sqlite", "SQLite Protheus (.sqlite)"],
                    ["md", "Tabela Markdown (.md)"],
                    ["html", "Documento HTML (.html)"],
                    ["pdf", "PDF Vetorial (.pdf)"]
                ];

            var previewHtml = "";
            if (active) {
                if (active.kind === "tabular") {
                    var cols = active.columns || [];
                    var sample = (active.rows || []).slice(0, 15);
                    if (state.targetFormat === "md" || state.targetFormat === "json" || state.targetFormat === "jsonl" || state.targetFormat === "xml" || state.targetFormat === "txt" || state.targetFormat === "csv") {
                        try {
                            var prevOut = convertTabular(cols, sample, state.targetFormat, {
                                delimiter: state.delimiter,
                                encoding: state.encoding,
                                txtStyle: state.txtStyle,
                                sheetName: state.sheetName
                            });
                            previewHtml = '<div class="fwwebex-conv-preview-wrap"><pre class="fwwebex-conv-code">' + escHtml(prevOut.previewText) + "</pre></div>";
                        } catch (e) { previewHtml = ""; }
                    } else {
                        previewHtml = '<div class="fwwebex-conv-preview-wrap"><table class="fwwebex-conv-table"><thead><tr>' +
                            cols.map(function (c) { return "<th>" + escHtml(c) + "</th>"; }).join("") +
                            "</tr></thead><tbody>" +
                            sample.map(function (r) {
                                return "<tr>" + cols.map(function (c) { return "<td>" + escHtml(r[c]) + "</td>"; }).join("") + "</tr>";
                            }).join("") +
                            "</tbody></table></div>";
                    }
                } else {
                    try {
                        var docOut = convertDocument(active.docText, active.format, state.targetFormat, stripExt(active.fileName), state.encoding);
                        previewHtml = docOut.previewHtml
                            ? '<div class="fwwebex-conv-preview-wrap"><div class="fwwebex-conv-html-prev">' + docOut.previewHtml + "</div></div>"
                            : '<div class="fwwebex-conv-preview-wrap"><pre class="fwwebex-conv-code">' + escHtml(docOut.previewText) + "</pre></div>";
                    } catch (e) { previewHtml = ""; }
                }
            }

            var filesHtml = state.items.length > 0
                ? '<div class="fwwebex-conv-filelist">' + state.items.map(function (it, idx) {
                    var meta = it.kind === "tabular" ? (it.rows.length + " linhas") : (it.format.toUpperCase());
                    return '<button type="button" class="fwwebex-conv-filepill' + (idx === state.activeIdx ? " is-active" : "") + '" data-conv-idx="' + idx + '">' +
                        '<strong>' + escHtml(it.fileName) + '</strong><span class="fwwebex-conv-sub">(' + escHtml(meta) + ')</span></button>';
                }).join("") + "</div>"
                : "";

            var controlsHtml = active
                ? '<div class="fwwebex-conv-panel">' +
                  '<div class="fwwebex-conv-grid">' +
                  '<div><label class="form-label small mb-1">Converter para</label><select class="form-select form-select-sm" data-conv-target="1">' +
                  targetOpts.map(function (p) { return '<option value="' + p[0] + '"' + (state.targetFormat === p[0] ? " selected" : "") + ">" + p[1] + "</option>"; }).join("") +
                  "</select></div>" +
                  (!isDoc && (state.targetFormat === "csv" || state.targetFormat === "txt")
                      ? '<div><label class="form-label small mb-1">Delimitador</label><select class="form-select form-select-sm" data-conv-delim="1">' +
                        [[";", "Ponto e virgula (;)"], ["|", "Pipe (|)"], [",", "Virgula (,)"], ["\t", "TAB"]].map(function (p) {
                            return '<option value="' + p[0] + '"' + (state.delimiter === p[0] ? " selected" : "") + ">" + p[1] + "</option>";
                        }).join("") + "</select></div>"
                      : "") +
                  (state.targetFormat === "csv" || state.targetFormat === "txt"
                      ? '<div><label class="form-label small mb-1">Encoding</label><select class="form-select form-select-sm" data-conv-enc="1">' +
                        [["utf-8", "UTF-8"], ["windows-1252", "Windows-1252 (ANSI)"]].map(function (p) {
                            return '<option value="' + p[0] + '"' + (state.encoding === p[0] ? " selected" : "") + ">" + p[1] + "</option>";
                        }).join("") + "</select></div>"
                      : "") +
                  (!isDoc && (state.targetFormat === "xlsx" || state.targetFormat === "sqlite")
                      ? '<div><label class="form-label small mb-1">Aba / Tabela</label><input type="text" class="form-control form-control-sm" data-conv-sheet="1" value="' + escHtml(state.sheetName) + '"></div>'
                      : "") +
                  "</div>" +
                  previewHtml +
                  "</div>"
                : "";

            var dis = state.busy || !active ? " disabled" : "";
            var brandSvg = '<svg width="34" height="34" viewBox="0 0 80 80" role="img" aria-label="FWWebEx" style="flex-shrink:0;">' +
                '<polygon points="40,5 70,22 70,58 40,75 10,58 10,22" fill="#0f172a" stroke="#1f7480" stroke-width="3.2"/>' +
                '<polygon points="40,11 64,25 64,55 40,69 16,55 16,25" fill="none" stroke="#38bdf8" stroke-width="1.2" stroke-opacity="0.55"/>' +
                '<text x="40" y="47" text-anchor="middle" font-family="system-ui,-apple-system,Segoe UI,sans-serif" font-size="22" font-weight="800" fill="#f8fafc">FW</text></svg>';
            host.innerHTML = '<div class="fwwebex-conv-shell">' +
                '<div class="fwwebex-conv-header">' +
                '<div class="d-flex align-items-center gap-2">' + brandSvg + '<div><h3 class="fwwebex-conv-title">' + escHtml(decodeEntities(state.cfg.title || "Conversor Universal de Arquivos")) + "</h3>" +
                '<div class="fwwebex-conv-sub">' + escHtml(decodeEntities(state.cfg.subtitle || "Tabular (.xlsx, .csv, .txt, .xml, .json, .dbf, .sqlite) + Documentos (.md, .html, .txt, .pdf)")) + "</div></div></div>" +
                '<div class="fwwebex-conv-hdr-actions">' +
                '<button type="button" class="fwwebex-conv-icon-btn" data-conv-msgcenter="1" aria-label="Central de Mensagens" title="Central de Mensagens"><svg width="14" height="14" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><path d="M8 16a2 2 0 0 0 2-2H6a2 2 0 0 0 2 2zm.995-14.901a1 1 0 1 0-1.99 0A5.002 5.002 0 0 0 3 6c0 1.098-.5 6-2 7h14c-1.5-1-2-5.902-2-7 0-2.42-1.72-4.44-4.005-4.901z"/></svg><span data-conv-msgcount="1"' + (getMsgCount() > 0 ? "" : ' style="display:none"') + ">" + (getMsgCount() > 0 ? getMsgCount() : "") + "</span></button>" +
                '<span class="fwwebex-conv-chip">CONVERTER</span>' +
                "</div></div>" +
                (state.notice ? '<div class="alert alert-' + state.noticeLevel + ' py-2 px-3 small mb-3">' + escHtml(state.notice) + "</div>" : "") +
                (state.progress
                    ? '<div class="fwwebex-conv-progress-box"><div class="fwwebex-conv-progress-top"><span>' + escHtml(state.progress.label) + '</span><span>' + escHtml(state.progress.detail) + '</span></div>' +
                      '<div class="fwwebex-conv-progress-track"><div class="fwwebex-conv-progress-bar" style="width:' + state.progress.pct + '%"></div></div></div>'
                    : "") +
                '<div class="fwwebex-conv-dropzone" data-conv-dropzone="1">' +
                '<input type="file" multiple class="d-none" data-conv-file="1" accept=".xlsx,.csv,.tsv,.txt,.xml,.json,.jsonl,.dbf,.sqlite,.sqlite3,.db,.md,.markdown,.html,.htm,.pdf">' +
                '<div class="fw-bold mb-1">Arraste 1 ou mais arquivos aqui ou clique para selecionar</div>' +
                '<div class="fwwebex-conv-sub">Conversao 100% offline no navegador + SQLite nativo no Protheus</div>' +
                '<div class="fwwebex-conv-formats">' +
                ["XLSX", "CSV", "TXT", "XML", "JSON", "DBF", "SQLite"].map(function (f) { return '<span class="fwwebex-conv-fmt">' + f + "</span>"; }).join("") +
                ["MD", "HTML", "PDF"].map(function (f) { return '<span class="fwwebex-conv-fmt is-doc">' + f + "</span>"; }).join("") +
                "</div></div>" +
                '<div class="mt-2 d-flex flex-wrap justify-content-center gap-2">' +
                '<span class="fwwebex-conv-sub align-self-center">Testar com exemplo:</span>' +
                [["csv", ".CSV"], ["dbf", ".DBF"], ["md", ".MD"], ["html", ".HTML"]].map(function (p) {
                    return '<button type="button" class="btn btn-sm btn-outline-secondary" data-conv-sample="' + p[0] + '">' + p[1] + "</button>";
                }).join("") + "</div>" +
                filesHtml +
                controlsHtml +
                '<div class="fwwebex-conv-footer">' +
                '<div class="fwwebex-conv-sub">' + (active ? ("Origem: " + active.format.toUpperCase() + " -> Destino: " + state.targetFormat.toUpperCase()) : "Pronto para converter (suporta multiplos arquivos em lote)") + "</div>" +
                '<div class="d-flex gap-2">' +
                (state.items.length > 1 ? '<button type="button" class="btn btn-sm btn-outline-info" data-conv-zip="1"' + dis + '>Converter Lote (.ZIP)</button>' : "") +
                '<button type="button" class="btn btn-sm btn-primary" data-conv-go="1"' + dis + '>Converter &amp; Baixar</button>' +
                "</div></div></div>";

            bindEvents();
        }

        function bindEvents() {
            var dz = host.querySelector("[data-conv-dropzone]");
            var fi = host.querySelector("[data-conv-file]");
            if (dz && fi) {
                dz.addEventListener("click", function () { fi.click(); });
                dz.addEventListener("dragover", function (e) { e.preventDefault(); dz.classList.add("is-dragover"); });
                dz.addEventListener("dragleave", function () { dz.classList.remove("is-dragover"); });
                dz.addEventListener("drop", function (e) {
                    e.preventDefault();
                    dz.classList.remove("is-dragover");
                    if (e.dataTransfer && e.dataTransfer.files) { addFiles(e.dataTransfer.files); }
                });
                fi.addEventListener("change", function () {
                    if (fi.files) { addFiles(fi.files); }
                });
            }
            host.querySelectorAll("[data-conv-sample]").forEach(function (b) {
                b.addEventListener("click", function () { loadSample(b.getAttribute("data-conv-sample")); });
            });
            host.querySelectorAll("[data-conv-idx]").forEach(function (b) {
                b.addEventListener("click", function () {
                    state.activeIdx = parseInt(b.getAttribute("data-conv-idx"), 10) || 0;
                    render();
                });
            });
            var tSel = host.querySelector("[data-conv-target]");
            if (tSel) { tSel.addEventListener("change", function () { state.targetFormat = tSel.value; render(); }); }
            var dSel = host.querySelector("[data-conv-delim]");
            if (dSel) { dSel.addEventListener("change", function () { state.delimiter = dSel.value; render(); }); }
            var eSel = host.querySelector("[data-conv-enc]");
            if (eSel) { eSel.addEventListener("change", function () { state.encoding = eSel.value; render(); }); }
            var sInp = host.querySelector("[data-conv-sheet]");
            if (sInp) { sInp.addEventListener("input", function () { state.sheetName = sInp.value; }); }

            var goBtn = host.querySelector("[data-conv-go]");
            if (goBtn) { goBtn.addEventListener("click", downloadActive); }
            var zipBtn = host.querySelector("[data-conv-zip]");
            if (zipBtn) { zipBtn.addEventListener("click", downloadBatchZip); }
            var mcBtn = host.querySelector("[data-conv-msgcenter]");
            if (mcBtn) {
                mcBtn.addEventListener("click", function () {
                    if (FWWebEx.MessageCenter && typeof FWWebEx.MessageCenter.open === "function") {
                        FWWebEx.MessageCenter.open(null);
                    }
                });
            }
        }

        if (typeof document !== "undefined" && typeof document.addEventListener === "function") {
            document.addEventListener("fwwebex:msgcenter:change", function (ev) {
                var cnt = (ev && ev.detail && typeof ev.detail.count === "number") ? ev.detail.count : getMsgCount();
                var badge = host.querySelector("[data-conv-msgcount]");
                if (badge) {
                    badge.textContent = cnt > 0 ? String(cnt) : "";
                    badge.style.display = cnt > 0 ? "" : "none";
                }
            });
        }

        render();
        return state;
    }

    function autoMountAll() {
        if (typeof document === "undefined") { return; }
        document.querySelectorAll('script[type="application/json"][data-fwwebex-converter-for]').forEach(function (sc) {
            var targetId = sc.getAttribute("data-fwwebex-converter-for");
            if (!targetId || instances[targetId]) { return; }
            try {
                mount(targetId, JSON.parse(sc.textContent || "{}"));
            } catch (e) { /* ignora */ }
        });
    }

    if (typeof document !== "undefined") {
        if (document.readyState === "loading") {
            document.addEventListener("DOMContentLoaded", autoMountAll);
        } else {
            autoMountAll();
        }
    }

    FWWebEx.FileConverter = {
        __version: "19.5",
        markdownToHtml: markdownToHtml,
        markdownToHtmlBody: markdownToHtmlBody,
        htmlToMarkdown: htmlToMarkdown,
        htmlToText: htmlToText,
        textToPdfBytes: textToPdfBytes,
        extractPdfTextAsync: extractPdfTextAsync,
        tabularToMarkdown: tabularToMarkdown,
        tabularToXml: tabularToXml,
        convertTabular: convertTabular,
        convertDocument: convertDocument,
        buildZipBytes: buildZipBytes,
        mount: mount,
        autoMountAll: autoMountAll
    };
})(typeof window !== "undefined" ? window : globalThis);
