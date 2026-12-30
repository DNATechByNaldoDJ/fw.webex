/*
  FWWebEx DBStudio ETL & Diff Multi-Conector (Fase 21.3 / NX-032)
  100% offline: Importacao direta (Auto-Match + Diff Antes x Depois),
  Comparador Visual Multi-Conector (TOPCONN x SQLite x hb.Bridge) com
  gerador SQL INSERT/UPDATE, e Exportacao Multi-Tabela em Lote (.ZIP).
  Released to Public Domain.
*/
(function (global) {
    'use strict';

    var root = global.FWWebEx = global.FWWebEx || {};

    function esc(v) {
        if (typeof window !== 'undefined' && window.FWWebEx && window.FWWebEx.Safe) {
            return window.FWWebEx.Safe.escHtml(v);
        }
        return String(v == null ? '' : v)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#39;');
    }

    function normKey(s) {
        return String(s == null ? '' : s)
            .trim()
            .toUpperCase()
            .replace(/[^A-Z0-9]/g, '');
    }

    function autoMatchColumns(sourceCols, metaFields) {
        var cols = Array.isArray(sourceCols) ? sourceCols : [];
        var fields = Array.isArray(metaFields) ? metaFields : [];
        var fieldMap = {};
        var exactMap = {};
        for (var i = 0; i < fields.length; i += 1) {
            var fn = String(fields[i].name || fields[i].field || '').trim().toUpperCase();
            if (!fn) continue;
            exactMap[fn] = fn;
            fieldMap[normKey(fn)] = fn;
            if (fields[i].title) {
                var nt = normKey(fields[i].title);
                if (nt && !fieldMap[nt]) fieldMap[nt] = fn;
            }
        }
        var mapping = {};
        for (var j = 0; j < cols.length; j += 1) {
            var col = String(cols[j] || '').trim();
            if (!col) continue;
            var up = col.toUpperCase();
            if (exactMap[up]) {
                mapping[col] = exactMap[up];
            } else {
                var nk = normKey(col);
                mapping[col] = fieldMap[nk] || '';
            }
        }
        return mapping;
    }

    function coerceValue(rawVal, fieldMeta) {
        if (rawVal == null) return { ok: true, value: '' };
        var tp = String((fieldMeta && fieldMeta.type) || 'C').toUpperCase();
        var s = String(rawVal).trim();
        if (tp === 'N') {
            if (!s) return { ok: true, value: 0 };
            var norm = s;
            if (norm.indexOf(',') >= 0 && norm.indexOf('.') >= 0) {
                norm = norm.replace(/\./g, '').replace(',', '.');
            } else if (norm.indexOf(',') >= 0) {
                norm = norm.replace(',', '.');
            }
            var num = Number(norm);
            if (isNaN(num)) return { ok: false, error: 'Valor numerico invalido: ' + s };
            return { ok: true, value: num };
        }
        if (tp === 'L') {
            var u = s.toUpperCase();
            return { ok: true, value: (u === 'T' || u === 'TRUE' || u === 'S' || u === 'SIM' || u === '1' || u === '.T.') };
        }
        if (tp === 'D') {
            if (!s) return { ok: true, value: '' };
            var br = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(s);
            if (br) return { ok: true, value: br[3] + br[2] + br[1] };
            var iso = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s);
            if (iso) return { ok: true, value: iso[1] + iso[2] + iso[3] };
            if (/^\d{8}$/.test(s)) return { ok: true, value: s };
            return { ok: false, error: 'Data invalida: ' + s };
        }
        var maxLen = Number((fieldMeta && (fieldMeta.len || fieldMeta.size)) || 0);
        if (tp === 'C' && maxLen > 0 && s.length > maxLen) {
            return { ok: true, value: s.slice(0, maxLen), truncated: true };
        }
        return { ok: true, value: String(rawVal) };
    }

    function reconcileImport(sourceRows, targetRows, mapping, keyField, metaFields) {
        var sRows = Array.isArray(sourceRows) ? sourceRows : [];
        var tRows = Array.isArray(targetRows) ? targetRows : [];
        var map = mapping || {};
        var kf = String(keyField || '').trim().toUpperCase();
        var metaByName = {};
        (metaFields || []).forEach(function (f) {
            var n = String(f.name || f.field || '').trim().toUpperCase();
            if (n) metaByName[n] = f;
        });

        var targetByKey = {};
        if (kf) {
            for (var i = 0; i < tRows.length; i += 1) {
                var tr = tRows[i] || {};
                var kv = String(tr[kf] == null ? '' : tr[kf]).trim();
                if (kv && !targetByKey[kv]) targetByKey[kv] = tr;
            }
        }

        var summary = { total: sRows.length, newCount: 0, updateCount: 0, unchangedCount: 0, errorCount: 0 };
        var items = [];

        for (var r = 0; r < sRows.length; r += 1) {
            var src = sRows[r] || {};
            var values = {};
            var errs = [];
            Object.keys(map).forEach(function (srcCol) {
                var dstCol = String(map[srcCol] || '').trim().toUpperCase();
                if (!dstCol) return;
                var res = coerceValue(src[srcCol], metaByName[dstCol]);
                if (!res.ok) {
                    errs.push(dstCol + ': ' + res.error);
                } else {
                    values[dstCol] = res.value;
                }
            });

            if (errs.length > 0) {
                summary.errorCount += 1;
                items.push({ index: r, status: 'ERROR', op: 'SKIP', recno: 0, values: values, diffs: [], errors: errs });
                continue;
            }

            var keyVal = kf ? String(values[kf] == null ? '' : values[kf]).trim() : '';
            var existing = (kf && keyVal && targetByKey[keyVal]) ? targetByKey[keyVal] : null;
            if (!existing) {
                summary.newCount += 1;
                items.push({ index: r, status: 'NEW', op: 'INSERT', recno: 0, key: keyVal, values: values, diffs: [], errors: [] });
            } else {
                var diffs = [];
                Object.keys(values).forEach(function (col) {
                    var before = existing[col] == null ? '' : String(existing[col]).trim();
                    var after = values[col] == null ? '' : String(values[col]).trim();
                    if (before !== after) {
                        diffs.push({ field: col, before: before, after: after });
                    }
                });
                var recno = Number(existing.__recno || existing.R_E_C_N_O_ || 0);
                if (diffs.length === 0) {
                    summary.unchangedCount += 1;
                    items.push({ index: r, status: 'UNCHANGED', op: 'SKIP', recno: recno, key: keyVal, values: values, diffs: [], errors: [] });
                } else {
                    summary.updateCount += 1;
                    items.push({ index: r, status: 'UPDATE', op: 'UPDATE', recno: recno, key: keyVal, values: values, diffs: diffs, errors: [] });
                }
            }
        }

        return { summary: summary, items: items };
    }

    function compareSchemas(leftFields, rightFields) {
        var lf = Array.isArray(leftFields) ? leftFields : [];
        var rf = Array.isArray(rightFields) ? rightFields : [];
        var lMap = {};
        var rMap = {};
        var order = [];

        lf.forEach(function (f) {
            var n = String(f.name || f.field || '').trim().toUpperCase();
            if (!n) return;
            lMap[n] = { name: n, type: String(f.type || 'C').toUpperCase(), len: Number(f.len || f.size || 0), dec: Number(f.dec || 0) };
            order.push(n);
        });
        rf.forEach(function (f) {
            var n = String(f.name || f.field || '').trim().toUpperCase();
            if (!n) return;
            rMap[n] = { name: n, type: String(f.type || 'C').toUpperCase(), len: Number(f.len || f.size || 0), dec: Number(f.dec || 0) };
            if (!lMap[n]) order.push(n);
        });

        var rows = [];
        var stats = { match: 0, onlyLeft: 0, onlyRight: 0, diffType: 0 };
        order.forEach(function (n) {
            var a = lMap[n] || null;
            var b = rMap[n] || null;
            var status = 'MATCH';
            if (a && !b) {
                status = 'ONLY_LEFT';
                stats.onlyLeft += 1;
            } else if (!a && b) {
                status = 'ONLY_RIGHT';
                stats.onlyRight += 1;
            } else if (a.type !== b.type || a.len !== b.len || a.dec !== b.dec) {
                status = 'DIFF_TYPE';
                stats.diffType += 1;
            } else {
                stats.match += 1;
            }
            rows.push({ name: n, left: a, right: b, status: status });
        });

        return { stats: stats, rows: rows };
    }

    function makeCompositeKey(row, keyFields) {
        var parts = [];
        for (var i = 0; i < keyFields.length; i += 1) {
            var k = keyFields[i];
            parts.push(String(row && row[k] != null ? row[k] : '').trim());
        }
        return parts.join('|');
    }

    function compareDatasets(leftRows, rightRows, keyFields, compareFields) {
        var lRows = Array.isArray(leftRows) ? leftRows : [];
        var rRows = Array.isArray(rightRows) ? rightRows : [];
        var keys = (Array.isArray(keyFields) ? keyFields : [keyFields])
            .map(function (k) { return String(k || '').trim().toUpperCase(); })
            .filter(Boolean);

        var cols = Array.isArray(compareFields) && compareFields.length
            ? compareFields.map(function (c) { return String(c || '').trim().toUpperCase(); }).filter(Boolean)
            : [];
        if (!cols.length && lRows.length) {
            cols = Object.keys(lRows[0]).filter(function (c) { return c.indexOf('__') !== 0; });
        }

        var lMap = {};
        var rMap = {};
        var allKeys = [];
        var seen = {};

        lRows.forEach(function (row, idx) {
            var kv = keys.length ? makeCompositeKey(row, keys) : ('ROW_' + (idx + 1));
            if (!lMap[kv]) lMap[kv] = row;
            if (!seen[kv]) { seen[kv] = true; allKeys.push(kv); }
        });
        rRows.forEach(function (row, idx) {
            var kv = keys.length ? makeCompositeKey(row, keys) : ('ROW_' + (idx + 1));
            if (!rMap[kv]) rMap[kv] = row;
            if (!seen[kv]) { seen[kv] = true; allKeys.push(kv); }
        });

        var stats = { equal: 0, onlyLeft: 0, onlyRight: 0, changed: 0 };
        var rows = [];

        allKeys.forEach(function (kv) {
            var a = lMap[kv] || null;
            var b = rMap[kv] || null;
            if (a && !b) {
                stats.onlyLeft += 1;
                rows.push({ key: kv, status: 'ONLY_LEFT', left: a, right: null, diffs: [] });
            } else if (!a && b) {
                stats.onlyRight += 1;
                rows.push({ key: kv, status: 'ONLY_RIGHT', left: null, right: b, diffs: [] });
            } else {
                var diffs = [];
                cols.forEach(function (c) {
                    if (c === 'R_E_C_N_O_' || c === 'R_E_C_D_E_L_' || c.indexOf('__') === 0) return;
                    var lv = a[c] == null ? '' : String(a[c]).trim();
                    var rv = b[c] == null ? '' : String(b[c]).trim();
                    if (lv !== rv) {
                        diffs.push({ field: c, leftVal: lv, rightVal: rv });
                    }
                });
                if (diffs.length === 0) {
                    stats.equal += 1;
                    rows.push({ key: kv, status: 'EQUAL', left: a, right: b, diffs: [] });
                } else {
                    stats.changed += 1;
                    rows.push({ key: kv, status: 'CHANGED', left: a, right: b, diffs: diffs });
                }
            }
        });

        return { stats: stats, keyFields: keys, compareFields: cols, rows: rows };
    }

    function sqlLiteral(val) {
        if (val == null) return "''";
        if (typeof val === 'number' && !isNaN(val)) return String(val);
        if (typeof val === 'boolean') return val ? "'T'" : "'F'";
        return "'" + String(val).replace(/'/g, "''") + "'";
    }

    function generateSyncSql(tableName, diffResult, options) {
        var opts = options || {};
        var tbl = String(tableName || 'TABELA').trim().toUpperCase().replace(/[^A-Z0-9_]/g, '');
        var rows = (diffResult && Array.isArray(diffResult.rows)) ? diffResult.rows : [];
        var keyFields = (diffResult && Array.isArray(diffResult.keyFields)) ? diffResult.keyFields : [];
        var includeInsert = opts.includeInsert !== false;
        var includeUpdate = opts.includeUpdate !== false;
        var lines = [
            '-- FWWebEx DBStudio Diff Sync Script (NX-032)',
            '-- Tabela destino: ' + tbl,
            '-- Gerado offline em ' + new Date().toISOString()
        ];

        var countIns = 0;
        var countUpd = 0;

        rows.forEach(function (item) {
            if (item.status === 'ONLY_LEFT' && includeInsert && item.left) {
                var cols = Object.keys(item.left).filter(function (c) {
                    return c.indexOf('__') !== 0 && c !== 'R_E_C_N_O_' && c !== 'R_E_C_D_E_L_' && c !== 'D_E_L_E_T_';
                });
                if (!cols.length) return;
                var vals = cols.map(function (c) { return sqlLiteral(item.left[c]); });
                lines.push('INSERT INTO ' + tbl + ' (' + cols.join(', ') + ') VALUES (' + vals.join(', ') + ');');
                countIns += 1;
            } else if (item.status === 'CHANGED' && includeUpdate && item.left && item.diffs && item.diffs.length) {
                var sets = item.diffs.map(function (d) {
                    return d.field + ' = ' + sqlLiteral(item.left[d.field]);
                });
                var whereParts = keyFields.map(function (kf) {
                    return kf + ' = ' + sqlLiteral(item.left[kf]);
                });
                if (!whereParts.length) return;
                lines.push('UPDATE ' + tbl + ' SET ' + sets.join(', ') + ' WHERE ' + whereParts.join(' AND ') + ';');
                countUpd += 1;
            }
        });

        if (countIns === 0 && countUpd === 0) {
            lines.push('-- Nenhuma divergencia selecionada para sincronizacao.');
        } else {
            lines.push('-- Resumo: ' + countIns + ' INSERT(s), ' + countUpd + ' UPDATE(s).');
        }
        return lines.join('\n');
    }

    function serializeTable(entry, format) {
        var fmt = String(format || 'CSV').toUpperCase();
        var cols = (entry.columns || []).map(function (c) {
            return typeof c === 'string' ? c : String(c.name || c.field || '');
        }).filter(function (c) { return c && c.indexOf('__') !== 0; });
        var rows = Array.isArray(entry.rows) ? entry.rows : [];

        if (fmt === 'JSON') {
            return { ext: 'json', content: JSON.stringify(rows, null, 2) };
        }
        if (fmt === 'XML') {
            var xml = ['<?xml version="1.0" encoding="UTF-8"?>', '<table name="' + esc(entry.name || 'DATA') + '">'];
            rows.forEach(function (r) {
                xml.push('  <row>');
                cols.forEach(function (c) {
                    xml.push('    <' + c + '>' + esc(r[c] == null ? '' : r[c]) + '</' + c + '>');
                });
                xml.push('  </row>');
            });
            xml.push('</table>');
            return { ext: 'xml', content: xml.join('\n') };
        }
        if (fmt === 'SDF') {
            var widths = cols.map(function (c) {
                var max = c.length;
                rows.forEach(function (r) {
                    var l = String(r[c] == null ? '' : r[c]).length;
                    if (l > max) max = l;
                });
                return Math.min(max + 1, 60);
            });
            var sdfLines = rows.map(function (r) {
                return cols.map(function (c, i) {
                    var s = String(r[c] == null ? '' : r[c]);
                    return s.length >= widths[i] ? s.slice(0, widths[i]) : s + new Array(widths[i] - s.length + 1).join(' ');
                }).join('');
            });
            return { ext: 'txt', content: sdfLines.join('\r\n') };
        }
        // Default CSV (; PT-BR)
        var csvLines = [cols.join(';')];
        rows.forEach(function (r) {
            csvLines.push(cols.map(function (c) {
                var s = String(r[c] == null ? '' : r[c]);
                if (s.indexOf(';') >= 0 || s.indexOf('"') >= 0 || s.indexOf('\n') >= 0) {
                    return '"' + s.replace(/"/g, '""') + '"';
                }
                return s;
            }).join(';'));
        });
        return { ext: 'csv', content: csvLines.join('\r\n') };
    }

    function strToUtf8Bytes(str) {
        if (typeof TextEncoder !== 'undefined') {
            return new TextEncoder().encode(String(str));
        }
        var s = unescape(encodeURIComponent(String(str)));
        var out = new Uint8Array(s.length);
        for (var i = 0; i < s.length; i += 1) out[i] = s.charCodeAt(i);
        return out;
    }

    var CRC_TABLE = null;
    function crc32(bytes) {
        if (!CRC_TABLE) {
            CRC_TABLE = new Uint32Array(256);
            for (var n = 0; n < 256; n += 1) {
                var c = n;
                for (var k = 0; k < 8; k += 1) {
                    c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1);
                }
                CRC_TABLE[n] = c >>> 0;
            }
        }
        var crc = 0xFFFFFFFF;
        for (var i = 0; i < bytes.length; i += 1) {
            crc = CRC_TABLE[(crc ^ bytes[i]) & 0xFF] ^ (crc >>> 8);
        }
        return (crc ^ 0xFFFFFFFF) >>> 0;
    }

    function buildZipArchive(fileEntries) {
        var localParts = [];
        var centralParts = [];
        var offset = 0;

        fileEntries.forEach(function (fe) {
            var nameBytes = strToUtf8Bytes(fe.name);
            var dataBytes = fe.bytes instanceof Uint8Array ? fe.bytes : strToUtf8Bytes(fe.content || '');
            var crc = crc32(dataBytes);

            var lh = new Uint8Array(30 + nameBytes.length);
            var lv = new DataView(lh.buffer);
            lv.setUint32(0, 0x04034B50, true);
            lv.setUint16(4, 20, true);
            lv.setUint16(6, 0, true);
            lv.setUint16(8, 0, true);
            lv.setUint16(10, 0, true);
            lv.setUint16(12, 0, true);
            lv.setUint32(14, crc, true);
            lv.setUint32(18, dataBytes.length, true);
            lv.setUint32(22, dataBytes.length, true);
            lv.setUint16(26, nameBytes.length, true);
            lv.setUint16(28, 0, true);
            lh.set(nameBytes, 30);

            var ch = new Uint8Array(46 + nameBytes.length);
            var cv = new DataView(ch.buffer);
            cv.setUint32(0, 0x02014B50, true);
            cv.setUint16(4, 20, true);
            cv.setUint16(6, 20, true);
            cv.setUint16(8, 0, true);
            cv.setUint16(10, 0, true);
            cv.setUint16(12, 0, true);
            cv.setUint16(14, 0, true);
            cv.setUint32(16, crc, true);
            cv.setUint32(20, dataBytes.length, true);
            cv.setUint32(24, dataBytes.length, true);
            cv.setUint16(28, nameBytes.length, true);
            cv.setUint16(30, 0, true);
            cv.setUint16(32, 0, true);
            cv.setUint16(34, 0, true);
            cv.setUint16(36, 0, true);
            cv.setUint32(38, 0, true);
            cv.setUint32(42, offset, true);
            ch.set(nameBytes, 46);

            localParts.push(lh, dataBytes);
            centralParts.push(ch);
            offset += lh.length + dataBytes.length;
        });

        var centralSize = centralParts.reduce(function (acc, p) { return acc + p.length; }, 0);
        var eocd = new Uint8Array(22);
        var ev = new DataView(eocd.buffer);
        ev.setUint32(0, 0x06054B50, true);
        ev.setUint16(4, 0, true);
        ev.setUint16(6, 0, true);
        ev.setUint16(8, fileEntries.length, true);
        ev.setUint16(10, fileEntries.length, true);
        ev.setUint32(12, centralSize, true);
        ev.setUint32(16, offset, true);
        ev.setUint16(20, 0, true);

        var totalLen = offset + centralSize + eocd.length;
        var out = new Uint8Array(totalLen);
        var pos = 0;
        localParts.forEach(function (p) { out.set(p, pos); pos += p.length; });
        centralParts.forEach(function (p) { out.set(p, pos); pos += p.length; });
        out.set(eocd, pos);
        return out;
    }

    function buildMultiTableZip(entries, format) {
        var list = Array.isArray(entries) ? entries : [];
        var fmt = String(format || 'CSV').toUpperCase();
        var files = [];
        var manifest = [
            'FWWebEx DBStudio Multi-Table Export (.ZIP) - NX-032',
            'Formato: ' + fmt,
            'Gerado em: ' + new Date().toISOString(),
            '----------------------------------------'
        ];
        list.forEach(function (entry, idx) {
            var safeName = String(entry.name || ('TABLE_' + (idx + 1))).replace(/[^A-Za-z0-9_.-]/g, '_');
            var ser = serializeTable(entry, fmt);
            var fname = safeName + '.' + ser.ext;
            files.push({ name: fname, content: ser.content });
            manifest.push(fname + ' | Conector: ' + (entry.connector || 'TOPCONN') + ' | Registros: ' + ((entry.rows || []).length));
        });
        files.push({ name: 'MANIFEST.txt', content: manifest.join('\r\n') });
        return {
            bytes: buildZipArchive(files),
            fileNames: files.map(function (f) { return f.name; }),
            count: list.length
        };
    }

    function bytesToBase64(bytes) {
        var u8 = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes || []);
        var chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
        var out = [];
        for (var i = 0; i < u8.length; i += 3) {
            var b0 = u8[i];
            var has1 = (i + 1) < u8.length;
            var has2 = (i + 2) < u8.length;
            var b1 = has1 ? u8[i + 1] : 0;
            var b2 = has2 ? u8[i + 2] : 0;
            var trip = (b0 << 16) | (b1 << 8) | b2;
            out.push(chars[(trip >> 18) & 63]);
            out.push(chars[(trip >> 12) & 63]);
            out.push(has1 ? chars[(trip >> 6) & 63] : '=');
            out.push(has2 ? chars[trip & 63] : '=');
        }
        return out.join('');
    }

    function base64ToBytes(b64) {
        var clean = String(b64 || '').replace(/[^A-Za-z0-9+/=]/g, '');
        var chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
        var out = [];
        for (var i = 0; i < clean.length; i += 4) {
            var c0 = chars.indexOf(clean.charAt(i));
            var c1 = chars.indexOf(clean.charAt(i + 1));
            var ch2 = clean.charAt(i + 2);
            var ch3 = clean.charAt(i + 3);
            var c2 = ch2 && ch2 !== '=' ? chars.indexOf(ch2) : 0;
            var c3 = ch3 && ch3 !== '=' ? chars.indexOf(ch3) : 0;
            if (c0 < 0 || c1 < 0) continue;
            var trip = (c0 << 18) | (c1 << 12) | (c2 << 6) | c3;
            out.push((trip >> 16) & 255);
            if (ch2 && ch2 !== '=') out.push((trip >> 8) & 255);
            if (ch3 && ch3 !== '=') out.push(trip & 255);
        }
        return new Uint8Array(out);
    }

    function downloadBytes(bytes, filename, mime) {
        if (typeof Blob === 'undefined' || typeof URL === 'undefined' || typeof document === 'undefined') return false;
        var blob = new Blob([bytes], { type: mime || 'application/octet-stream' });
        var url = URL.createObjectURL(blob);
        var a = document.createElement('a');
        a.href = url;
        a.download = filename;
        document.body.appendChild(a);
        a.click();
        setTimeout(function () {
            try { document.body.removeChild(a); URL.revokeObjectURL(url); } catch (_e) {}
        }, 250);
        return true;
    }

    function parseSimpleCsv(text) {
        var lines = String(text || '').replace(/\r\n/g, '\n').replace(/\r/g, '\n').split('\n').filter(function (l) { return l.trim() !== ''; });
        if (!lines.length) return { columns: [], rows: [] };
        var delim = lines[0].indexOf(';') >= 0 ? ';' : (lines[0].indexOf('\t') >= 0 ? '\t' : ',');
        var cols = lines[0].split(delim).map(function (c) { return c.replace(/^"|"$/g, '').trim(); });
        var rows = [];
        for (var i = 1; i < lines.length; i += 1) {
            var parts = lines[i].split(delim);
            var obj = {};
            for (var c = 0; c < cols.length; c += 1) {
                obj[cols[c]] = (parts[c] == null ? '' : parts[c].replace(/^"|"$/g, '').trim());
            }
            rows.push(obj);
        }
        return { columns: cols, rows: rows };
    }

    function mountOverlay(id, title, subtitle, bodyHtml, footerHtml) {
        var existing = document.getElementById(id);
        if (existing && existing.parentNode) existing.parentNode.removeChild(existing);
        var wrap = document.createElement('div');
        wrap.id = id;
        wrap.className = 'fwwebex-etl-backdrop';
        wrap.innerHTML =
            '<div class="fwwebex-etl-modal" role="dialog" aria-modal="true" aria-label="' + esc(title) + '">' +
                '<div class="fwwebex-etl-header">' +
                    '<div><h5 class="fwwebex-etl-title">' + esc(title) + '</h5>' +
                    (subtitle ? '<div class="fwwebex-etl-sub">' + esc(subtitle) + '</div>' : '') + '</div>' +
                    '<button type="button" class="btn-close fwwebex-etl-close" aria-label="Fechar"></button>' +
                '</div>' +
                '<div class="fwwebex-etl-body">' + bodyHtml + '</div>' +
                '<div class="fwwebex-etl-footer">' + (footerHtml || '') + '</div>' +
            '</div>';
        document.body.appendChild(wrap);
        function close() {
            if (wrap.parentNode) wrap.parentNode.removeChild(wrap);
        }
        var closeBtn = wrap.querySelector('.fwwebex-etl-close');
        if (closeBtn) closeBtn.addEventListener('click', close);
        var _mdOnBg = false;
        wrap.addEventListener('mousedown', function (ev) { _mdOnBg = (ev.target === wrap); });
        wrap.addEventListener('click', function (ev) { if (_mdOnBg && ev.target === wrap) close(); _mdOnBg = false; });
        return { wrap: wrap, close: close };
    }

    function openImportModal(ctx) {
        var tableName = ctx.table || 'TABELA';
        var metaFields = Array.isArray(ctx.metaFields) ? ctx.metaFields : [];
        var targetRows = Array.isArray(ctx.rows) ? ctx.rows : [];
        var state = { fileName: '', sourceCols: [], sourceRows: [], mapping: {}, keyField: metaFields[0] ? String(metaFields[0].name || '').toUpperCase() : '', recon: null };

        var bodyHtml =
            '<div class="fwwebex-etl-bar">' +
                '<label class="btn btn-sm btn-primary mb-0">Arquivo Local (.csv, .json, .xml, .xlsx, .dbf)<input type="file" class="d-none" data-etl-file accept=".csv,.tsv,.txt,.json,.jsonl,.xml,.xlsx,.dbf"></label>' +
                '<div class="input-group input-group-sm" style="max-width:460px;">' +
                    '<input type="text" class="form-control" data-etl-srv-path placeholder="\\fwwebex\\imports\\arquivo.csv" title="Opcional: caminho do arquivo no RootPath do servidor Protheus">' +
                    '<button type="button" class="btn btn-outline-secondary" data-etl-srv-browse title="Navegar e pesquisar arquivos no servidor">Procurar...</button>' +
                    '<button type="button" class="btn btn-outline-primary" data-etl-srv-load>Do Servidor</button>' +
                '</div>' +
                '<span class="fwwebex-etl-muted" data-etl-file-info>Nenhum arquivo carregado.</span>' +
            '</div>' +
            '<div class="fwwebex-etl-stage" data-etl-stage>Selecione um arquivo para iniciar o Auto-Match com o schema de <strong>' + esc(tableName) + '</strong> (' + metaFields.length + ' campos).</div>';
        var footerHtml =
            '<div class="fwwebex-etl-muted" data-etl-status></div>' +
            '<div class="d-flex gap-2">' +
                '<button type="button" class="btn btn-sm btn-outline-info" data-etl-dryrun disabled>Simular (Dry-Run)</button>' +
                '<button type="button" class="btn btn-sm btn-success" data-etl-commit disabled>Efetivar Importacao</button>' +
                '<button type="button" class="btn btn-sm btn-outline-secondary" data-etl-cancel>Fechar</button>' +
            '</div>';

        var dlg = mountOverlay('fwwebex_dbs_etl_import', 'Importar para ' + tableName + ' (ETL)', 'Auto-Match SX3/DbStruct + Diff Antes x Depois (' + (ctx.connector || 'TOPCONN') + ')', bodyHtml, footerHtml);
        var fileInput = dlg.wrap.querySelector('[data-etl-file]');
        var fileInfo = dlg.wrap.querySelector('[data-etl-file-info]');
        var stage = dlg.wrap.querySelector('[data-etl-stage]');
        var statusEl = dlg.wrap.querySelector('[data-etl-status]');
        var btnDry = dlg.wrap.querySelector('[data-etl-dryrun]');
        var btnCommit = dlg.wrap.querySelector('[data-etl-commit]');
        var btnCancel = dlg.wrap.querySelector('[data-etl-cancel]');
        if (btnCancel) btnCancel.addEventListener('click', dlg.close);

        function renderStage() {
            state.recon = reconcileImport(state.sourceRows, targetRows, state.mapping, state.keyField, metaFields);
            var sum = state.recon.summary;
            var optsHtml = '<option value="">(Ignorar)</option>' + metaFields.map(function (f) {
                var n = String(f.name || '').toUpperCase();
                return '<option value="' + esc(n) + '">' + esc(n) + ' (' + esc(f.type || 'C') + ')</option>';
            }).join('');

            var mapRows = state.sourceCols.map(function (col) {
                var cur = state.mapping[col] || '';
                var sel = optsHtml.replace('value="' + esc(cur) + '"', 'value="' + esc(cur) + '" selected');
                return '<tr><td><code>' + esc(col) + '</code></td><td><select class="form-select form-select-sm" data-etl-map="' + esc(col) + '">' + sel + '</select></td></tr>';
            }).join('');

            var previewRows = state.recon.items.slice(0, 30).map(function (it) {
                var badgeCls = it.status === 'NEW' ? 'bg-success' : (it.status === 'UPDATE' ? 'bg-warning text-dark' : (it.status === 'ERROR' ? 'bg-danger' : 'bg-secondary'));
                var detail = it.status === 'ERROR'
                    ? it.errors.join('; ')
                    : (it.diffs.length ? it.diffs.map(function (d) { return d.field + ': ' + d.before + ' -> ' + d.after; }).join(' | ') : (it.key || 'Novo registro'));
                return '<tr><td>' + (it.index + 1) + '</td><td><span class="badge ' + badgeCls + '">' + esc(it.status) + '</span></td><td>' + esc(detail) + '</td></tr>';
            }).join('');

            stage.innerHTML =
                '<div class="fwwebex-etl-kpis">' +
                    '<span class="badge bg-primary">Total: ' + sum.total + '</span>' +
                    '<span class="badge bg-success">Novos: ' + sum.newCount + '</span>' +
                    '<span class="badge bg-warning text-dark">Alterados: ' + sum.updateCount + '</span>' +
                    '<span class="badge bg-secondary">Iguais: ' + sum.unchangedCount + '</span>' +
                    '<span class="badge bg-danger">Erros: ' + sum.errorCount + '</span>' +
                    '<label class="ms-auto d-flex align-items-center gap-1 small">Chave:<select class="form-select form-select-sm" style="width:auto;" data-etl-key>' +
                        optsHtml.replace('value="' + esc(state.keyField) + '"', 'value="' + esc(state.keyField) + '" selected') +
                    '</select></label>' +
                '</div>' +
                '<div class="fwwebex-etl-split">' +
                    '<div class="fwwebex-etl-pane"><h6>Mapeamento (Auto-Match)</h6><table class="table table-sm"><thead><tr><th>Origem</th><th>Destino (' + esc(tableName) + ')</th></tr></thead><tbody>' + mapRows + '</tbody></table></div>' +
                    '<div class="fwwebex-etl-pane"><h6>Diff Antes x Depois (amostra 30)</h6><table class="table table-sm"><thead><tr><th>#</th><th>Status</th><th>Detalhes</th></tr></thead><tbody>' + previewRows + '</tbody></table></div>' +
                '</div>';

            var actionable = (sum.newCount + sum.updateCount) > 0;
            btnDry.disabled = !actionable;
            btnCommit.disabled = !actionable || !ctx.allowWrite;
            statusEl.textContent = ctx.allowWrite ? '' : 'Modo Somente Leitura ativo: ative Manutencao para gravar.';

            stage.querySelectorAll('[data-etl-map]').forEach(function (sel) {
                sel.addEventListener('change', function () {
                    state.mapping[sel.getAttribute('data-etl-map')] = sel.value;
                    renderStage();
                });
            });
            var keySel = stage.querySelector('[data-etl-key]');
            if (keySel) {
                keySel.addEventListener('change', function () {
                    state.keyField = keySel.value;
                    renderStage();
                });
            }
        }

        function executeBatch(dryRun) {
            if (!state.recon || typeof ctx.sendAction !== 'function') return;
            var payloadRows = state.recon.items
                .filter(function (it) { return it.op === 'INSERT' || it.op === 'UPDATE'; })
                .map(function (it) { return { op: it.op, recno: it.recno || 0, values: it.values }; });
            statusEl.textContent = (dryRun ? 'Simulando ' : 'Importando ') + payloadRows.length + ' registro(s)...';
            btnDry.disabled = true;
            btnCommit.disabled = true;
            ctx.sendAction('BATCH_IMPORT', {
                table: tableName,
                connector: ctx.connector,
                sqliteFile: ctx.sqliteFile || '',
                dryRun: !!dryRun,
                rows: payloadRows
            }).then(function (res) {
                if (res && res.ok) {
                    statusEl.textContent = (dryRun ? '[Dry-Run] ' : '[Concluido] ') + 'Inseridos: ' + (res.inserted || 0) + ' | Alterados: ' + (res.updated || 0) + ' | Erros: ' + (res.failed || 0);
                    if (!dryRun && typeof ctx.onImported === 'function') ctx.onImported(res);
                } else {
                    statusEl.textContent = 'Erro: ' + ((res && res.error) || 'Falha no BATCH_IMPORT.');
                }
                btnDry.disabled = false;
                btnCommit.disabled = !ctx.allowWrite;
            });
        }

        btnDry.addEventListener('click', function () { executeBatch(true); });
        btnCommit.addEventListener('click', function () { executeBatch(false); });

        fileInput.addEventListener('change', function () {
            var file = fileInput.files && fileInput.files[0];
            if (!file) return;
            state.fileName = file.name;
            fileInfo.textContent = file.name + ' (' + file.size + ' bytes)';
            var finish = function (parsed) {
                state.sourceCols = parsed.columns || (parsed.rows && parsed.rows[0] ? Object.keys(parsed.rows[0]) : []);
                state.sourceRows = parsed.rows || [];
                state.mapping = autoMatchColumns(state.sourceCols, metaFields);
                renderStage();
            };
            if (root.ImportParsers && typeof root.ImportParsers.parseFile === 'function') {
                Promise.resolve(root.ImportParsers.parseFile(file)).then(finish).catch(function (err) {
                    statusEl.textContent = 'Erro ao ler arquivo: ' + (err && err.message ? err.message : String(err));
                });
            } else {
                var reader = new FileReader();
                reader.onload = function () {
                    var txt = String(reader.result || '');
                    if (/\.json$/i.test(file.name)) {
                        try {
                            var arr = JSON.parse(txt);
                            finish({ rows: Array.isArray(arr) ? arr : [] });
                        } catch (e) { statusEl.textContent = 'JSON invalido.'; }
                    } else {
                        finish(parseSimpleCsv(txt));
                    }
                };
                reader.readAsText(file);
            }
        });

        var srvBrowseBtn = dlg.wrap.querySelector('[data-etl-srv-browse]');
        var srvBtn = dlg.wrap.querySelector('[data-etl-srv-load]');
        var srvPathEl = dlg.wrap.querySelector('[data-etl-srv-path]');
        if (srvBrowseBtn && srvPathEl) {
            srvBrowseBtn.addEventListener('click', function () {
                if (!root.FileBrowser || typeof root.FileBrowser.open !== 'function' || typeof ctx.sendAction !== 'function') {
                    statusEl.textContent = 'Navegador de arquivos do servidor indisponivel neste contexto.';
                    return;
                }
                root.FileBrowser.open({
                    title: 'Selecionar Arquivo no Servidor (Importacao ETL)',
                    subtitle: 'Pesquise, ordene e selecione o arquivo para importar em ' + tableName,
                    initialDir: ctx.exportServerDir || '\\',
                    filter: '*.csv;*.json;*.xml;*.txt;*.zip',
                    fetchDir: function (targetDir, mask) {
                        return ctx.sendAction('LIST_SERVER_FILES', { dir: targetDir || '\\', filter: mask || '*.*' });
                    },
                    onSelect: function (chosenPath) {
                        if (!chosenPath) return;
                        srvPathEl.value = chosenPath;
                        if (srvBtn) srvBtn.click();
                    }
                });
            });
        }
        if (srvBtn && srvPathEl) {
            srvBtn.addEventListener('click', function () {
                var srvPath = String(srvPathEl.value || '').trim();
                if (!srvPath || typeof ctx.sendAction !== 'function') {
                    statusEl.textContent = 'Informe o caminho do arquivo no servidor (ex: \\fwwebex\\imports\\dados.csv).';
                    return;
                }
                statusEl.textContent = 'Lendo arquivo do servidor...';
                ctx.sendAction('READ_SERVER_FILE', { path: srvPath }).then(function (res) {
                    if (!res || !res.ok) {
                        statusEl.textContent = 'Erro ao ler do servidor: ' + ((res && res.error) || 'Arquivo indisponivel.');
                        return;
                    }
                    var bytes = base64ToBytes(res.contentBase64 || '');
                    var fname = res.fileName || srvPath.split(/[\\/]/).pop() || 'server_import.csv';
                    state.fileName = fname;
                    fileInfo.textContent = '[Servidor] ' + (res.path || srvPath) + ' (' + bytes.length + ' bytes)';
                    var finish = function (parsed) {
                        state.sourceCols = parsed.columns || (parsed.rows && parsed.rows[0] ? Object.keys(parsed.rows[0]) : []);
                        state.sourceRows = parsed.rows || [];
                        state.mapping = autoMatchColumns(state.sourceCols, metaFields);
                        statusEl.textContent = 'Arquivo do servidor carregado com sucesso.';
                        renderStage();
                    };
                    if (root.ImportParsers && typeof root.ImportParsers.parseFile === 'function' && typeof Blob !== 'undefined') {
                        var blob = new Blob([bytes]);
                        blob.name = fname;
                        Promise.resolve(root.ImportParsers.parseFile(blob)).then(finish).catch(function (err) {
                            statusEl.textContent = 'Erro ao interpretar arquivo: ' + (err && err.message ? err.message : String(err));
                        });
                    } else {
                        var txt = (typeof TextDecoder !== 'undefined') ? new TextDecoder('utf-8').decode(bytes) : '';
                        if (/\.json$/i.test(fname)) {
                            try { var arr = JSON.parse(txt); finish({ rows: Array.isArray(arr) ? arr : [] }); }
                            catch (e) { statusEl.textContent = 'JSON invalido.'; }
                        } else {
                            finish(parseSimpleCsv(txt));
                        }
                    }
                });
            });
        }
        return dlg;
    }

    function openDiffModal(ctx) {
        var leftTab = ctx.leftTab;
        var otherTabs = Array.isArray(ctx.otherTabs) ? ctx.otherTabs : [];
        if (!otherTabs.length) {
            var emptyDlg = mountOverlay('fwwebex_dbs_etl_diff', 'Comparador Multi-Conector (Diff)', 'TOPCONN x SQLite x hb.Bridge', '<p class="mb-0">Abra pelo menos <strong>duas abas de tabelas</strong> no DBStudio (inclusive de conectores diferentes) para comparar estrutura, registros e gerar script SQL.</p>', '<button type="button" class="btn btn-sm btn-primary" data-etl-ok>Entendi</button>');
            var okBtn = emptyDlg.wrap.querySelector('[data-etl-ok]');
            if (okBtn) okBtn.addEventListener('click', emptyDlg.close);
            return emptyDlg;
        }

        var rightIdx = 0;
        var activeSubTab = 'data';
        var keyField = (leftTab.metaFields && leftTab.metaFields[0]) ? String(leftTab.metaFields[0].name || '').toUpperCase() : '';
        var filterStatus = 'ALL';

        var targetOptions = otherTabs.map(function (t, i) {
            return '<option value="' + i + '">' + esc(t.name) + ' [' + esc(t.connector || 'TOPCONN') + '] (' + (t.rows || []).length + ' reg.)</option>';
        }).join('');

        var bodyHtml =
            '<div class="fwwebex-etl-bar">' +
                '<span class="badge bg-info text-dark">Origem: ' + esc(leftTab.name) + ' [' + esc(leftTab.connector || 'TOPCONN') + ']</span>' +
                '<label class="d-flex align-items-center gap-1 small mb-0">Destino:<select class="form-select form-select-sm" style="width:auto;" data-diff-target>' + targetOptions + '</select></label>' +
                '<label class="d-flex align-items-center gap-1 small mb-0">Chave:<select class="form-select form-select-sm" style="width:auto;" data-diff-key></select></label>' +
                '<div class="btn-group btn-group-sm ms-auto">' +
                    '<button type="button" class="btn btn-outline-primary active" data-diff-view="data">Registros</button>' +
                    '<button type="button" class="btn btn-outline-primary" data-diff-view="schema">Estrutura</button>' +
                    '<button type="button" class="btn btn-outline-primary" data-diff-view="sql">Script SQL</button>' +
                '</div>' +
            '</div>' +
            '<div class="fwwebex-etl-stage" data-diff-stage></div>';

        var footerHtml =
            '<div class="fwwebex-etl-muted" data-diff-status></div>' +
            '<div class="d-flex gap-2">' +
                '<button type="button" class="btn btn-sm btn-outline-info" data-diff-copy-sql>Copiar SQL</button>' +
                '<button type="button" class="btn btn-sm btn-primary" data-diff-open-sql>Abrir no Console SQL</button>' +
                '<button type="button" class="btn btn-sm btn-outline-secondary" data-diff-close>Fechar</button>' +
            '</div>';

        var dlg = mountOverlay('fwwebex_dbs_etl_diff', 'Comparador Visual Multi-Conector (Diff)', 'Compara estrutura e registros entre conectores e gera script INSERT/UPDATE', bodyHtml, footerHtml);
        var selTarget = dlg.wrap.querySelector('[data-diff-target]');
        var selKey = dlg.wrap.querySelector('[data-diff-key]');
        var stage = dlg.wrap.querySelector('[data-diff-stage]');
        var statusEl = dlg.wrap.querySelector('[data-diff-status]');
        var lastSql = '';

        function populateKeys() {
            var cols = (leftTab.metaFields && leftTab.metaFields.length)
                ? leftTab.metaFields.map(function (f) { return String(f.name || '').toUpperCase(); })
                : (leftTab.columns || []).map(function (c) { return typeof c === 'string' ? c : String(c.name || ''); });
            cols = cols.filter(function (c) { return c && c.indexOf('__') !== 0; });
            if (!keyField && cols.length) keyField = cols[0];
            selKey.innerHTML = cols.map(function (c) {
                return '<option value="' + esc(c) + '"' + (c === keyField ? ' selected' : '') + '>' + esc(c) + '</option>';
            }).join('');
        }

        function renderDiff() {
            var rightTab = otherTabs[rightIdx] || otherTabs[0];
            var sch = compareSchemas(leftTab.metaFields || [], rightTab.metaFields || []);
            var dat = compareDatasets(leftTab.rows || [], rightTab.rows || [], keyField ? [keyField] : []);
            lastSql = generateSyncSql(rightTab.name || leftTab.name, dat);
            statusEl.textContent = 'Schema: ' + sch.stats.match + ' iguais, ' + sch.stats.diffType + ' diverg. | Dados: ' + dat.stats.onlyLeft + ' inserir, ' + dat.stats.changed + ' alterar, ' + dat.stats.onlyRight + ' excedentes.';

            if (activeSubTab === 'schema') {
                var sRows = sch.rows.map(function (r) {
                    var bCls = r.status === 'MATCH' ? 'bg-success' : (r.status === 'DIFF_TYPE' ? 'bg-warning text-dark' : 'bg-info text-dark');
                    return '<tr><td><code>' + esc(r.name) + '</code></td><td>' + (r.left ? esc(r.left.type + '(' + r.left.len + ',' + r.left.dec + ')') : '-') + '</td><td>' + (r.right ? esc(r.right.type + '(' + r.right.len + ',' + r.right.dec + ')') : '-') + '</td><td><span class="badge ' + bCls + '">' + esc(r.status) + '</span></td></tr>';
                }).join('');
                stage.innerHTML = '<table class="table table-sm"><thead><tr><th>Campo</th><th>Origem</th><th>Destino</th><th>Status</th></tr></thead><tbody>' + sRows + '</tbody></table>';
            } else if (activeSubTab === 'sql') {
                stage.innerHTML = '<pre class="fwwebex-etl-sql">' + esc(lastSql) + '</pre>';
            } else {
                var filtered = dat.rows.filter(function (r) { return filterStatus === 'ALL' || r.status === filterStatus; });
                var dRows = filtered.slice(0, 80).map(function (r) {
                    var bCls = r.status === 'EQUAL' ? 'bg-secondary' : (r.status === 'ONLY_LEFT' ? 'bg-success' : (r.status === 'CHANGED' ? 'bg-warning text-dark' : 'bg-danger'));
                    var det = r.diffs.length ? r.diffs.map(function (d) { return d.field + ': ' + d.rightVal + ' -> ' + d.leftVal; }).join(' | ') : (r.status === 'ONLY_LEFT' ? 'Presente apenas na Origem (INSERT)' : (r.status === 'ONLY_RIGHT' ? 'Presente apenas no Destino' : 'Identico'));
                    return '<tr><td><code>' + esc(r.key) + '</code></td><td><span class="badge ' + bCls + '">' + esc(r.status) + '</span></td><td>' + esc(det) + '</td></tr>';
                }).join('');
                stage.innerHTML =
                    '<div class="fwwebex-etl-kpis mb-2">' +
                        '<button type="button" class="btn btn-xs ' + (filterStatus === 'ALL' ? 'btn-primary' : 'btn-outline-secondary') + '" data-df="ALL">Todos (' + dat.rows.length + ')</button>' +
                        '<button type="button" class="btn btn-xs ' + (filterStatus === 'ONLY_LEFT' ? 'btn-success' : 'btn-outline-success') + '" data-df="ONLY_LEFT">Inserir (' + dat.stats.onlyLeft + ')</button>' +
                        '<button type="button" class="btn btn-xs ' + (filterStatus === 'CHANGED' ? 'btn-warning' : 'btn-outline-warning') + '" data-df="CHANGED">Divergentes (' + dat.stats.changed + ')</button>' +
                        '<button type="button" class="btn btn-xs ' + (filterStatus === 'ONLY_RIGHT' ? 'btn-danger' : 'btn-outline-danger') + '" data-df="ONLY_RIGHT">So Destino (' + dat.stats.onlyRight + ')</button>' +
                    '</div>' +
                    '<table class="table table-sm"><thead><tr><th>Chave (' + esc(keyField || '#') + ')</th><th>Status</th><th>Diferencas</th></tr></thead><tbody>' + dRows + '</tbody></table>';
                stage.querySelectorAll('[data-df]').forEach(function (b) {
                    b.addEventListener('click', function () { filterStatus = b.getAttribute('data-df'); renderDiff(); });
                });
            }
        }

        populateKeys();
        renderDiff();

        selTarget.addEventListener('change', function () { rightIdx = Number(selTarget.value) || 0; renderDiff(); });
        selKey.addEventListener('change', function () { keyField = selKey.value; renderDiff(); });
        dlg.wrap.querySelectorAll('[data-diff-view]').forEach(function (b) {
            b.addEventListener('click', function () {
                activeSubTab = b.getAttribute('data-diff-view');
                dlg.wrap.querySelectorAll('[data-diff-view]').forEach(function (x) { x.classList.toggle('active', x === b); });
                renderDiff();
            });
        });
        dlg.wrap.querySelector('[data-diff-close]').addEventListener('click', dlg.close);
        dlg.wrap.querySelector('[data-diff-copy-sql]').addEventListener('click', function () {
            if (navigator && navigator.clipboard && navigator.clipboard.writeText) {
                navigator.clipboard.writeText(lastSql).then(function () { statusEl.textContent = 'Script SQL copiado para a area de transferencia.'; });
            }
        });
        dlg.wrap.querySelector('[data-diff-open-sql]').addEventListener('click', function () {
            if (typeof ctx.onOpenSql === 'function') ctx.onOpenSql(lastSql);
            dlg.close();
        });
        return dlg;
    }

    function openBatchZipModal(ctx) {
        var tabs = Array.isArray(ctx.tabs) ? ctx.tabs : [];
        var defaultDir = ctx.exportServerDir || '\\fwwebex\\exports\\';
        var canServer = typeof ctx.sendAction === 'function';
        var stampInit = new Date().toISOString().replace(/[-:T]/g, '').slice(0, 14);
        var defaultZipName = 'FWWebEx_DBStudio_Batch_' + stampInit + '.zip';
        var listHtml = tabs.map(function (t, i) {
            return '<label class="fwwebex-etl-check"><input type="checkbox" data-zip-idx="' + i + '" checked> <strong>' + esc(t.name) + '</strong> <span class="badge bg-secondary">' + esc(t.connector || 'TOPCONN') + '</span> <span class="fwwebex-etl-muted">(' + (t.rows || []).length + ' registros)</span></label>';
        }).join('');

        var bodyHtml =
            '<div class="fwwebex-etl-bar">' +
                '<label class="d-flex align-items-center gap-2 small mb-0">Formato:<select class="form-select form-select-sm" style="width:auto;" data-zip-fmt>' +
                    '<option value="CSV" selected>CSV (.csv)</option>' +
                    '<option value="JSON">JSON</option>' +
                    '<option value="XML">XML</option>' +
                    '<option value="SDF">SDF (Posicional)</option>' +
                '</select></label>' +
                '<label class="d-flex align-items-center gap-2 small mb-0">Salvar em:<select class="form-select form-select-sm" style="width:auto;" data-zip-target>' +
                    '<option value="local" selected>Local (Download)</option>' +
                    (canServer ? '<option value="server">Servidor (RootPath Protheus)</option><option value="both">Ambos (Local + Servidor)</option>' : '') +
                '</select></label>' +
                '<label class="d-flex align-items-center gap-2 small mb-0">Nome:<input type="text" class="form-control form-control-sm" style="width:240px;" data-zip-name value="' + esc(defaultZipName) + '" placeholder="lote_exportacao.zip"></label>' +
                '<div class="d-flex align-items-center gap-1 small mb-0 d-none" data-zip-dir-wrap>' +
                    '<span>Pasta Servidor:</span>' +
                    '<input type="text" class="form-control form-control-sm" style="width:200px;" data-zip-dir value="' + esc(defaultDir) + '">' +
                    (canServer ? '<button type="button" class="btn btn-sm btn-outline-secondary" data-zip-browse title="Escolher pasta e nome no servidor com pesquisa e ordenacao">Procurar...</button>' : '') +
                '</div>' +
            '</div>' +
            '<div class="fwwebex-etl-checklist">' + (listHtml || '<div class="fwwebex-etl-muted">Nenhuma tabela aberta para exportacao em lote.</div>') + '</div>';

        var footerHtml =
            '<div class="fwwebex-etl-muted" data-zip-status>Inclui MANIFEST.txt automaticamente.</div>' +
            '<div class="d-flex gap-2">' +
                '<button type="button" class="btn btn-sm btn-success" data-zip-go' + (tabs.length ? '' : ' disabled') + '>Gerar .ZIP</button>' +
                '<button type="button" class="btn btn-sm btn-outline-secondary" data-zip-close>Fechar</button>' +
            '</div>';

        var dlg = mountOverlay('fwwebex_dbs_etl_zip', 'Exportacao Multi-Tabela em Lote (.ZIP)', 'Empacotamento 100% offline - destino Local ou Servidor (opcional)', bodyHtml, footerHtml);
        var targetSel = dlg.wrap.querySelector('[data-zip-target]');
        var nameInput = dlg.wrap.querySelector('[data-zip-name]');
        var dirWrap = dlg.wrap.querySelector('[data-zip-dir-wrap]');
        var dirInput = dlg.wrap.querySelector('[data-zip-dir]');
        var browseBtn = dlg.wrap.querySelector('[data-zip-browse]');
        var statusEl = dlg.wrap.querySelector('[data-zip-status]');

        function syncDirVisibility() {
            if (dirWrap && targetSel) {
                dirWrap.classList.toggle('d-none', targetSel.value === 'local');
            }
        }
        if (targetSel) targetSel.addEventListener('change', syncDirVisibility);
        if (browseBtn && canServer) {
            browseBtn.addEventListener('click', function () {
                if (!root.FileBrowser || typeof root.FileBrowser.openSaveDialog !== 'function') {
                    statusEl.textContent = 'Dialogo Salvar Como indisponivel neste contexto.';
                    return;
                }
                root.FileBrowser.openSaveDialog({
                    title: 'Salvar Lote .ZIP - Escolher Pasta e Nome',
                    subtitle: 'Pesquise ou navegue nas pastas do servidor e defina o nome do arquivo .ZIP',
                    initialDir: (dirInput && dirInput.value) ? dirInput.value.trim() : defaultDir,
                    defaultFileName: (nameInput && nameInput.value) ? nameInput.value.trim() : defaultZipName,
                    filter: '*.csv;*.json;*.xml;*.txt;*.zip',
                    allowLocalChoice: true,
                    defaultTarget: targetSel ? targetSel.value : 'server',
                    fetchDir: function (targetDir, mask) {
                        return ctx.sendAction('LIST_SERVER_FILES', { dir: targetDir || '\\', filter: mask || '*.*' });
                    },
                    onSave: function (sel) {
                        if (!sel) return;
                        if (dirInput && sel.dir) dirInput.value = sel.dir;
                        if (nameInput && sel.fileName) nameInput.value = sel.fileName;
                        if (targetSel && sel.target) targetSel.value = sel.target;
                        if (typeof ctx.onExportDirChange === 'function' && sel.dir) ctx.onExportDirChange(sel.dir);
                        syncDirVisibility();
                        statusEl.textContent = 'Destino configurado: ' + (sel.target === 'local' ? 'Local (' + sel.fileName + ')' : (sel.path || sel.fileName));
                    }
                });
            });
        }
        dlg.wrap.querySelector('[data-zip-close]').addEventListener('click', dlg.close);
        dlg.wrap.querySelector('[data-zip-go]').addEventListener('click', function () {
            var fmt = dlg.wrap.querySelector('[data-zip-fmt]').value || 'CSV';
            var target = targetSel ? targetSel.value : 'local';
            var chosen = [];
            dlg.wrap.querySelectorAll('[data-zip-idx]').forEach(function (chk) {
                if (chk.checked) chosen.push(tabs[Number(chk.getAttribute('data-zip-idx'))]);
            });
            if (!chosen.length) {
                statusEl.textContent = 'Selecione ao menos uma tabela.';
                return;
            }
            var zip = buildMultiTableZip(chosen, fmt);
            var rawName = (nameInput && nameInput.value) ? nameInput.value.trim() : defaultZipName;
            var fileName = rawName.replace(/[\\/:*?"<>|]/g, '_') || defaultZipName;
            if (!/\.zip$/i.test(fileName)) fileName += '.zip';

            if (target === 'local' || target === 'both') {
                downloadBytes(zip.bytes, fileName, 'application/zip');
            }
            if ((target === 'server' || target === 'both') && canServer) {
                var srvDir = (dirInput && dirInput.value) ? dirInput.value.trim() : defaultDir;
                if (typeof ctx.onExportDirChange === 'function' && srvDir) ctx.onExportDirChange(srvDir);
                statusEl.textContent = 'Salvando ' + fileName + ' no servidor (' + srvDir + ')...';
                ctx.sendAction('SAVE_SERVER_FILE', {
                    dir: srvDir,
                    fileName: fileName,
                    contentBase64: bytesToBase64(zip.bytes)
                }).then(function (res) {
                    if (res && res.ok) {
                        statusEl.textContent = (target === 'both' ? 'Baixado local e salvo no servidor: ' : 'Salvo no servidor: ') + (res.path || (srvDir + fileName)) + ' (' + zip.bytes.length + ' bytes).';
                    } else {
                        statusEl.textContent = 'Erro ao salvar no servidor: ' + ((res && res.error) || 'Falha na gravacao.');
                    }
                });
            } else {
                statusEl.textContent = 'ZIP baixado localmente com ' + zip.count + ' tabela(s) + MANIFEST.txt (' + zip.bytes.length + ' bytes).';
            }
        });
        return dlg;
    }

    function xlsxColRef(idx) {
        var s = '';
        var n = idx + 1;
        while (n > 0) {
            var r = (n - 1) % 26;
            s = String.fromCharCode(65 + r) + s;
            n = Math.floor((n - 1) / 26);
        }
        return s;
    }

    function xmlEsc(v) {
        return String(v == null ? '' : v)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F]/g, '');
    }

    function buildXlsxBytes(columns, rows, sheetName) {
        var cols = (Array.isArray(columns) ? columns : []).map(function (c) { return typeof c === 'string' ? c : (c && c.name ? c.name : ''); });
        var data = Array.isArray(rows) ? rows : [];
        var sName = xmlEsc(String(sheetName || 'Dados').replace(/[\\/?*\[\]:]/g, '_').slice(0, 31) || 'Dados');
        var sheetRows = [];
        var hdrCells = cols.map(function (c, i) {
            return '<c r="' + xlsxColRef(i) + '1" t="inlineStr"><is><t>' + xmlEsc(c) + '</t></is></c>';
        }).join('');
        sheetRows.push('<row r="1">' + hdrCells + '</row>');
        for (var r = 0; r < data.length; r++) {
            var row = data[r] || {};
            var cells = [];
            for (var c = 0; c < cols.length; c++) {
                var val = row[cols[c]];
                if (val == null || val === '') continue;
                var ref = xlsxColRef(c) + (r + 2);
                if (typeof val === 'number' && isFinite(val)) {
                    cells.push('<c r="' + ref + '"><v>' + String(val) + '</v></c>');
                } else {
                    cells.push('<c r="' + ref + '" t="inlineStr"><is><t>' + xmlEsc(val) + '</t></is></c>');
                }
            }
            sheetRows.push('<row r="' + (r + 2) + '">' + cells.join('') + '</row>');
        }
        var sheetXml = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
            '<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData>' +
            sheetRows.join('') + '</sheetData></worksheet>';
        var wbXml = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
            '<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">' +
            '<sheets><sheet name="' + sName + '" sheetId="1" r:id="rId1"/></sheets></workbook>';
        var wbRels = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
            '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
            '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/></Relationships>';
        var rootRels = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
            '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
            '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>';
        var contentTypes = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
            '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">' +
            '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>' +
            '<Default Extension="xml" ContentType="application/xml"/>' +
            '<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>' +
            '<Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/></Types>';
        return buildStoredZip([
            { name: '[Content_Types].xml', data: strToBytes(contentTypes) },
            { name: '_rels/.rels', data: strToBytes(rootRels) },
            { name: 'xl/workbook.xml', data: strToBytes(wbXml) },
            { name: 'xl/_rels/workbook.xml.rels', data: strToBytes(wbRels) },
            { name: 'xl/worksheets/sheet1.xml', data: strToBytes(sheetXml) }
        ]);
    }

    root.DBStudioETL = {
        autoMatchColumns: autoMatchColumns,
        coerceValue: coerceValue,
        reconcileImport: reconcileImport,
        compareSchemas: compareSchemas,
        compareDatasets: compareDatasets,
        generateSyncSql: generateSyncSql,
        buildMultiTableZip: buildMultiTableZip,
        buildXlsxBytes: buildXlsxBytes,
        bytesToBase64: bytesToBase64,
        base64ToBytes: base64ToBytes,
        openImportModal: openImportModal,
        openDiffModal: openDiffModal,
        openBatchZipModal: openBatchZipModal
    };
})(typeof window !== 'undefined' ? window : globalThis);
