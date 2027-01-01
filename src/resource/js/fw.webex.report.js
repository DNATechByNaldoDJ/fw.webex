/*
 * FWWebEx :: WebExReport Runtime (Fase 17)
 * Compilar no RPO como resource: fw.webex.report.js
 * Released to Public Domain.
 */
window.FWWebEx = window.FWWebEx || {};
window.FWWebEx.Report = window.FWWebEx.Report || (function(){
    const instances = {};
    const objectURLs = [];
    let reqSeq = 0;
    const HTML_ENTITIES = {
        aacute:'\u00e1', agrave:'\u00e0', acirc:'\u00e2', atilde:'\u00e3', auml:'\u00e4',
        Aacute:'\u00c1', Agrave:'\u00c0', Acirc:'\u00c2', Atilde:'\u00c3', Auml:'\u00c4',
        eacute:'\u00e9', egrave:'\u00e8', ecirc:'\u00ea', euml:'\u00eb',
        Eacute:'\u00c9', Egrave:'\u00c8', Ecirc:'\u00ca', Euml:'\u00cb',
        iacute:'\u00ed', igrave:'\u00ec', icirc:'\u00ee', iuml:'\u00ef',
        Iacute:'\u00cd', Igrave:'\u00cc', Icirc:'\u00ce', Iuml:'\u00cf',
        oacute:'\u00f3', ograve:'\u00f2', ocirc:'\u00f4', otilde:'\u00f5', ouml:'\u00f6',
        Oacute:'\u00d3', Ograve:'\u00d2', Ocirc:'\u00d4', Otilde:'\u00d5', Ouml:'\u00d6',
        uacute:'\u00fa', ugrave:'\u00f9', ucirc:'\u00fb', uuml:'\u00fc',
        Uacute:'\u00da', Ugrave:'\u00d9', Ucirc:'\u00db', Uuml:'\u00dc',
        ccedil:'\u00e7', Ccedil:'\u00c7', ntilde:'\u00f1', Ntilde:'\u00d1',
        ordm:'\u00ba', ordf:'\u00aa', nbsp:' ', ndash:'\u2013', mdash:'\u2014',
        bull:'\u2022', copy:'\u00a9', reg:'\u00ae', amp:'&', lt:'<', gt:'>', quot:'"', apos:"'"
    };
    const FONT_FAMILIES = {
        system: 'system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif',
        arial: 'Arial, Helvetica, sans-serif',
        segoe: '"Segoe UI", Tahoma, Geneva, Verdana, sans-serif',
        courier: '"Courier New", Courier, monospace',
        georgia: 'Georgia, "Times New Roman", serif'
    };
    function decodeEntities(v){
        const s = String(v == null ? '' : v);
        if (s.indexOf('&') === -1) return s;
        return s.replace(/&(#x[0-9a-fA-F]+|#[0-9]+|[a-zA-Z]+);/g, function(m, code){
            if (code[0] === '#') {
                const cp = (code[1] === 'x' || code[1] === 'X') ? parseInt(code.slice(2), 16) : parseInt(code.slice(1), 10);
                return isFinite(cp) ? String.fromCodePoint(cp) : m;
            }
            return Object.prototype.hasOwnProperty.call(HTML_ENTITIES, code) ? HTML_ENTITIES[code] : m;
        });
    }
    function resolveFontFamily(key){
        const k = String(key || 'system').trim();
        return FONT_FAMILIES[k.toLowerCase()] || (k ? k : FONT_FAMILIES.system);
    }
    function resolveFontSize(sz){
        const s = String(sz || '10pt').trim();
        return /^\d+(?:\.\d+)?(?:pt|px|rem|em)$/i.test(s) ? s : '10pt';
    }
    function esc(v){ var d = decodeEntities(v); if (typeof window !== 'undefined' && window.FWWebEx && window.FWWebEx.Safe) return window.FWWebEx.Safe.escHtml(d); return d.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;'); }
    function paint(){
        return new Promise(function(resolve){
            if (typeof requestAnimationFrame === 'function') {
                requestAnimationFrame(function(){ requestAnimationFrame(resolve); });
            } else {
                setTimeout(resolve, 16);
            }
        });
    }
    function parseNum(v){
        if (typeof v === 'number') return isFinite(v) ? v : 0;
        const s = String(v == null ? '' : v).replace(/R\$/gi,'').replace(/\s+/g,'').trim();
        if (!s) return 0;
        const norm = (s.indexOf(',') !== -1 && s.indexOf('.') !== -1) ? s.replace(/\./g,'').replace(',','.') : (s.indexOf(',') !== -1 ? s.replace(',','.') : s);
        const n = Number(norm);
        return isFinite(n) ? n : 0;
    }
    function formatNumLike(sample, val){
        const raw = String(sample == null ? '' : sample);
        const isBRL = /R\$/i.test(raw);
        const hasDec = /[.,]\d{2}$/.test(raw.trim()) || Math.abs(val % 1) > 0.001;
        const formatted = Number(val || 0).toLocaleString('pt-BR', { minimumFractionDigits: hasDec ? 2 : 0, maximumFractionDigits: hasDec ? 2 : 0 });
        return isBRL ? ('R$ ' + formatted) : formatted;
    }
    function filterSectionRows(rows, query){
        const q = String(query || '').trim().toLowerCase();
        if (!q) return Array.isArray(rows) ? rows : [];
        return (Array.isArray(rows) ? rows : []).filter(function(r){
            return (Array.isArray(r) ? r : []).some(function(cell){
                return String(cell == null ? '' : cell).toLowerCase().indexOf(q) !== -1;
            });
        });
    }
    function renderCellContent(col, rawVal, cumVal){
        const t = String((col && col.type) || '').toUpperCase();
        if (t === 'IMAGE' && rawVal) {
            return '<img class="fwwebex-report-cell-img" src="' + esc(rawVal) + '" alt="Img">';
        }
        if (t === 'PROGBAR') {
            const pct = Math.max(0, Math.min(100, parseNum(rawVal)));
            return '<div class="fwwebex-report-prog"><div class="fwwebex-report-prog-bar" style="width:' + pct + '%;">' + Math.round(pct) + '%</div></div>';
        }
        if (col && col.badgeMap && typeof col.badgeMap === 'object') {
            const tone = col.badgeMap[String(rawVal || '').trim()] || col.badgeMap[String(rawVal || '').trim().toUpperCase()] || '';
            if (tone) {
                return '<span class="badge text-bg-' + esc(tone) + '">' + esc(rawVal) + '</span>';
            }
        }
        const base = esc(rawVal);
        if (col && col.cumTotal) {
            return base + ' <small class="text-body-secondary">(' + esc(formatNumLike(rawVal, cumVal)) + ')</small>';
        }
        return base;
    }
    function buildRowsAndTotals(sec, rows){
        const cols = Array.isArray(sec.columns) ? sec.columns : [];
        const hasAutoTotal = cols.some(function(c){ return !!(c && c.total); });
        const groupIdx = sec.groupBy != null ? cols.findIndex(function(c, i){ return (c && c.field === sec.groupBy) || String(i) === String(sec.groupBy); }) : -1;
        const grandAcc = cols.map(function(){ return 0; });
        const renderDataRow = function(r){
            return '<tr>' + cols.map(function(c, idx){
                const cls = (c && c.align === 'right') ? 'text-end' : ((c && c.align === 'center') ? 'text-center' : 'text-start');
                if (c && (c.total || c.cumTotal)) grandAcc[idx] += parseNum(r[idx]);
                return '<td class="' + cls + '">' + renderCellContent(c, r[idx], grandAcc[idx]) + '</td>';
            }).join('') + '</tr>';
        };
        let bodyHtml = '';
        if (!rows.length) {
            bodyHtml = '<tr><td colspan="' + Math.max(1, cols.length) + '" class="text-center text-body-secondary small">Nenhum registro para o filtro.</td></tr>';
        } else if (groupIdx >= 0) {
            const groups = [];
            const map = {};
            rows.forEach(function(r){
                const k = String(r[groupIdx] == null ? '' : r[groupIdx]);
                if (!map[k]) { map[k] = []; groups.push({ key: k, rows: map[k] }); }
                map[k].push(r);
            });
            groups.forEach(function(g, gi){
                const brkCls = (gi > 0 && sec.ejectOnGroup) ? ' fwwebex-report-group-break' : '';
                const gLabel = (sec.groupLabel || (cols[groupIdx] && cols[groupIdx].title + ': ') || '') + g.key;
                const grpAcc = cols.map(function(){ return 0; });
                bodyHtml += '<tr class="fwwebex-report-group-hdr' + brkCls + '"><td colspan="' + Math.max(1, cols.length) + '">' + esc(gLabel) + ' <span class="badge text-bg-secondary ms-1">' + g.rows.length + '</span></td></tr>';
                g.rows.forEach(function(r){
                    cols.forEach(function(c, idx){ if (c && c.total) grpAcc[idx] += parseNum(r[idx]); });
                    bodyHtml += renderDataRow(r);
                });
                if (hasAutoTotal) {
                    bodyHtml += '<tr class="fwwebex-report-group-tot">' + cols.map(function(c, idx){
                        const cls = (c && c.align === 'right') ? 'text-end' : ((c && c.align === 'center') ? 'text-center' : 'text-start');
                        if (idx === 0) return '<td class="' + cls + '">Subtotal (' + g.rows.length + ')</td>';
                        if (c && c.total) return '<td class="' + cls + '">' + esc(formatNumLike(g.rows[0][idx], grpAcc[idx])) + '</td>';
                        return '<td class="' + cls + '"></td>';
                    }).join('') + '</tr>';
                }
            });
        } else {
            bodyHtml = rows.map(renderDataRow).join('');
        }
        let totRow = '';
        if (sec.totals && typeof sec.totals === 'object') {
            totRow = '<tr class="fwwebex-report-totals">' + cols.map(function(c, idx){
                const cls = (c && c.align === 'right') ? 'text-end' : ((c && c.align === 'center') ? 'text-center' : 'text-start');
                const key = (c && c.field) || String(idx);
                const val = sec.totals[key] != null ? sec.totals[key] : (idx === 0 ? 'Total' : '');
                return '<td class="' + cls + '">' + esc(val) + '</td>';
            }).join('') + '</tr>';
        } else if (hasAutoTotal && rows.length) {
            totRow = '<tr class="fwwebex-report-totals">' + cols.map(function(c, idx){
                const cls = (c && c.align === 'right') ? 'text-end' : ((c && c.align === 'center') ? 'text-center' : 'text-start');
                if (idx === 0) return '<td class="' + cls + '">Total (' + rows.length + ')</td>';
                if (c && c.total) return '<td class="' + cls + '">' + esc(formatNumLike(rows[0][idx], grandAcc[idx])) + '</td>';
                return '<td class="' + cls + '"></td>';
            }).join('') + '</tr>';
        }
        return bodyHtml + totRow;
    }
    function buildReportMarkup(cfg, query){
        if (!cfg) return '';
        const fileLabel = cfg.reportFileName ? '<div>Arquivo: <strong>' + esc(cfg.reportFileName) + '</strong></div>' : '';
        const logoHtml = cfg.logoSrc ? '<img class="fwwebex-report-logo me-3" src="' + esc(cfg.logoSrc) + '" alt="Logo">' : '';
        const wmHtml = cfg.watermark ? '<div class="fwwebex-report-watermark"><span>' + esc(cfg.watermark) + '</span></div>' : '';
        const barHtml = cfg.barcodeValue
            ? '<div class="mt-1"><svg id="' + esc(cfg.id) + '_barcode" class="fwwebex-report-barcode"></svg><div class="small text-body-secondary font-monospace">' + esc(cfg.barcodeValue) + '</div></div>'
            : '';
        const sumHtml = (Array.isArray(cfg.summary) && cfg.summary.length)
            ? '<div class="row g-2 mb-3 fwwebex-report-kpis">' + cfg.summary.map(function(s){
                return '<div class="col-6 col-md-3"><div class="fwwebex-report-kpi" style="border-left: 4px solid ' + esc(s.color || '#0d6efd') + ';">' +
                    '<div class="small text-body-secondary">' + esc(s.label) + '</div>' +
                    '<div class="fw-bold">' + esc(s.value) + '</div>' +
                '</div></div>';
            }).join('') + '</div>'
            : '';
        const secsHtml = (Array.isArray(cfg.sections) ? cfg.sections : []).map(function(sec){
            const cols = Array.isArray(sec.columns) ? sec.columns : [];
            const rows = filterSectionRows(sec.rows, query);
            const ths = cols.map(function(c){
                const cls = (c && c.align === 'right') ? 'text-end' : ((c && c.align === 'center') ? 'text-center' : 'text-start');
                return '<th class="' + cls + '">' + esc(c && c.title || c) + '</th>';
            }).join('');
            return '<div class="mb-3 fwwebex-report-section">' +
                '<div class="fw-semibold small mb-2 fwwebex-report-section-title">' + esc(sec.title) + ' <span class="badge text-bg-secondary ms-1">' + rows.length + '</span></div>' +
                '<div class="table-responsive"><table class="fwwebex-report-table"><thead><tr>' + ths + '</tr></thead><tbody>' + buildRowsAndTotals(sec, rows) + '</tbody></table></div>' +
            '</div>';
        }).join('');
        return wmHtml + '<div class="fwwebex-report-content">' +
            '<div class="fwwebex-report-meta d-flex justify-content-between align-items-center gap-2">' +
                '<div class="d-flex align-items-center">' + logoHtml + '<div><div class="fw-bold">' + esc(cfg.company) + ' (Filial ' + esc(cfg.branch) + ')</div><div class="small text-body-secondary">' + esc(cfg.title) + '</div></div></div>' +
                '<div class="text-end small text-body-secondary"><div>C\u00f3digo: <strong>' + esc(cfg.reportCode) + '</strong></div>' + fileLabel + '<div>Usu\u00e1rio: ' + esc(cfg.user || '-') + ' | Orienta\u00e7\u00e3o: ' + esc(String(cfg.orientation || '').toUpperCase() === 'PORTRAIT' ? 'Retrato' : 'Paisagem') + '</div>' + barHtml + '</div>' +
            '</div>' + sumHtml + secsHtml + '<div class="small text-body-secondary border-top pt-2 mt-2">' + esc(cfg.footerText) + '</div>' +
        '</div>';
    }
    function renderBarcode(cfg){
        if (!cfg || !cfg.barcodeValue || typeof window.JsBarcode !== 'function') return;
        const svg = document.getElementById(cfg.id + '_barcode');
        if (!svg) return;
        try {
            window.JsBarcode(svg, cfg.barcodeValue, { format: cfg.barcodeFormat || 'CODE128', displayValue: false, height: 34, margin: 2, background: 'transparent', lineColor: '#111111' });
            if (typeof svg.getBBox === 'function') {
                const b = svg.getBBox();
                if (b && b.width > 0 && b.height > 0) {
                    svg.setAttribute('viewBox', b.x + ' ' + b.y + ' ' + b.width + ' ' + b.height);
                    svg.removeAttribute('width');
                    svg.removeAttribute('height');
                }
            }
        } catch(_) {}
    }
    function showFeedback(id, ok, msg){
        const slot = document.getElementById(id + '_feedback');
        if (!slot || !msg) return;
        const cls = ok ? 'alert-success' : 'alert-danger';
        slot.innerHTML = '<div class="alert ' + cls + ' alert-dismissible fade show py-2 px-3 small mb-2" role="alert">' + esc(msg) + '<button type="button" class="btn-close py-2" data-bs-dismiss="alert" aria-label="Fechar"></button></div>';
    }
    function sendAction(id, action, extra){
        const bridge = window.FWWebEx && window.FWWebEx.TWebChannel;
        if (!bridge) return Promise.resolve({ ok: false, error: 'TWebChannel indisponivel' });
        const reqId = 'rpt_' + (++reqSeq) + '_' + Date.now();
        const payload = Object.assign({ id: reqId, targetId: id, browseId: id, action: action }, extra || {});
        return new Promise(function(resolve){
            let settled = false;
            const unsub = bridge.onAdvplToJs(function(evt, raw){
                if (evt !== 'FWWEBEX_REPORT_ACTION_RESULT') return;
                let data = {};
                try { data = typeof raw === 'string' ? JSON.parse(raw) : (raw || {}); } catch(_) { return; }
                if (data.id !== reqId) return;
                settled = true;
                if (typeof unsub === 'function') unsub();
                resolve(data);
            });
            setTimeout(function(){ if (!settled) { settled = true; if (typeof unsub === 'function') unsub(); resolve({ ok: false, error: 'Timeout' }); } }, 15000);
            bridge.send('FWWEBEX_REPORT_ACTION', JSON.stringify(payload));
        });
    }
    function exportCsv(id){
        const inst = instances[id];
        if (!inst) return '';
        const searchEl = document.getElementById(id + '_search');
        const q = searchEl ? searchEl.value : '';
        const lines = [];
        const qCell = function(v){ return '"' + decodeEntities(v).replace(/"/g,'""') + '"'; };
        (inst.cfg.sections || []).forEach(function(sec){
            lines.push(qCell(sec.title));
            const cols = Array.isArray(sec.columns) ? sec.columns : [];
            lines.push(cols.map(function(c){ return qCell(c && c.title || c); }).join(';'));
            filterSectionRows(sec.rows, q).forEach(function(r){
                lines.push(cols.map(function(_, idx){ return qCell(r[idx]); }).join(';'));
            });
            lines.push('');
        });
        const csvText = '\uFEFF' + lines.join('\r\n');
        if (typeof Blob === 'function' && typeof URL !== 'undefined' && typeof URL.createObjectURL === 'function' && document.createElement) {
            const fileName = (inst.cfg.reportFileName || ('FWWebExReport_' + Date.now())) + '.csv';
            const blob = new Blob([csvText], { type: 'text/csv;charset=utf-8;' });
            const url = URL.createObjectURL(blob);
            objectURLs.push(url);
            setTimeout(function(){ try { URL.revokeObjectURL(url); } catch(_) {} }, 60000);
            const a = document.createElement('a');
            a.href = url;
            a.download = fileName;
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
            showFeedback(id, true, 'CSV exportado: ' + fileName);
        }
        return csvText;
    }
    function utf8Bytes(str){
        const s = String(str == null ? '' : str);
        if (typeof TextEncoder === 'function') {
            return new TextEncoder().encode(s);
        }
        const out = [];
        for (let i = 0; i < s.length; i++) {
            let code = s.charCodeAt(i);
            if (code < 0x80) {
                out.push(code);
            } else if (code < 0x800) {
                out.push(0xC0 | (code >> 6), 0x80 | (code & 0x3F));
            } else if (code < 0xD800 || code >= 0xE000) {
                out.push(0xE0 | (code >> 12), 0x80 | ((code >> 6) & 0x3F), 0x80 | (code & 0x3F));
            } else {
                i++;
                code = 0x10000 + (((code & 0x3FF) << 10) | (s.charCodeAt(i) & 0x3FF));
                out.push(0xF0 | (code >> 18), 0x80 | ((code >> 12) & 0x3F), 0x80 | ((code >> 6) & 0x3F), 0x80 | (code & 0x3F));
            }
        }
        return new Uint8Array(out);
    }
    function xmlEsc(v){
        return decodeEntities(v)
            .replace(/&/g,'&amp;')
            .replace(/</g,'&lt;')
            .replace(/>/g,'&gt;')
            .replace(/"/g,'&quot;')
            .replace(/'/g,'&apos;')
            .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F]/g,'');
    }
    function colRef(idx){
        let n = idx + 1;
        let ref = '';
        while (n > 0) {
            const rem = (n - 1) % 26;
            ref = String.fromCharCode(65 + rem) + ref;
            n = Math.floor((n - 1) / 26);
        }
        return ref;
    }
    function sanitizeSheetName(name, used, idx){
        let base = String(name || ('Planilha' + (idx + 1))).replace(/[\\/:*?\[\]]/g, ' ').trim();
        if (!base) base = 'Planilha' + (idx + 1);
        base = base.slice(0, 31);
        let cand = base;
        let seq = 2;
        while (used[cand.toLowerCase()]) {
            const suf = '_' + seq++;
            cand = base.slice(0, 31 - suf.length) + suf;
        }
        used[cand.toLowerCase()] = true;
        return cand;
    }
    function isNumericCell(val, col){
        if (typeof val === 'number') return isFinite(val);
        const s = String(val == null ? '' : val).trim();
        if (!s) return false;
        const t = String(col && col.type || '').toUpperCase();
        const a = String(col && col.align || '').toLowerCase();
        if (t !== 'N' && a !== 'right') return false;
        const cleaned = s.replace(/R\$/gi,'').replace(/\s+/g,'').trim();
        if (!/^[+-]?\d+(?:[.,]\d+)*$/.test(cleaned)) return false;
        return true;
    }
    const crcTable = (function(){
        const tbl = new Uint32Array(256);
        for (let n = 0; n < 256; n++) {
            let c = n;
            for (let k = 0; k < 8; k++) {
                c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1);
            }
            tbl[n] = c >>> 0;
        }
        return tbl;
    })();
    function crc32(bytes){
        let c = 0xFFFFFFFF;
        for (let i = 0; i < bytes.length; i++) {
            c = crcTable[(c ^ bytes[i]) & 0xFF] ^ (c >>> 8);
        }
        return (c ^ 0xFFFFFFFF) >>> 0;
    }
    function buildZipStore(entries){
        const localParts = [];
        const centralParts = [];
        let offset = 0;
        entries.forEach(function(entry){
            const nameBytes = utf8Bytes(entry.name);
            const dataBytes = entry.data instanceof Uint8Array ? entry.data : utf8Bytes(entry.data);
            const crc = crc32(dataBytes);
            const lh = new Uint8Array(30 + nameBytes.length);
            const lhv = new DataView(lh.buffer);
            lhv.setUint32(0, 0x04034B50, true);
            lhv.setUint16(4, 20, true);
            lhv.setUint16(6, 0x0800, true);
            lhv.setUint16(8, 0, true);
            lhv.setUint16(10, 0, true);
            lhv.setUint16(12, 0, true);
            lhv.setUint32(14, crc, true);
            lhv.setUint32(18, dataBytes.length, true);
            lhv.setUint32(22, dataBytes.length, true);
            lhv.setUint16(26, nameBytes.length, true);
            lhv.setUint16(28, 0, true);
            lh.set(nameBytes, 30);
            localParts.push(lh, dataBytes);

            const cd = new Uint8Array(46 + nameBytes.length);
            const cdv = new DataView(cd.buffer);
            cdv.setUint32(0, 0x02014B50, true);
            cdv.setUint16(4, 20, true);
            cdv.setUint16(6, 20, true);
            cdv.setUint16(8, 0x0800, true);
            cdv.setUint16(10, 0, true);
            cdv.setUint16(12, 0, true);
            cdv.setUint16(14, 0, true);
            cdv.setUint32(16, crc, true);
            cdv.setUint32(20, dataBytes.length, true);
            cdv.setUint32(24, dataBytes.length, true);
            cdv.setUint16(28, nameBytes.length, true);
            cdv.setUint16(30, 0, true);
            cdv.setUint16(32, 0, true);
            cdv.setUint16(34, 0, true);
            cdv.setUint16(36, 0, true);
            cdv.setUint32(38, 0, true);
            cdv.setUint32(42, offset, true);
            cd.set(nameBytes, 46);
            centralParts.push(cd);

            offset += lh.length + dataBytes.length;
        });
        let centralSize = 0;
        centralParts.forEach(function(p){ centralSize += p.length; });
        const eocd = new Uint8Array(22);
        const ev = new DataView(eocd.buffer);
        ev.setUint32(0, 0x06054B50, true);
        ev.setUint16(4, 0, true);
        ev.setUint16(6, 0, true);
        ev.setUint16(8, entries.length, true);
        ev.setUint16(10, entries.length, true);
        ev.setUint32(12, centralSize, true);
        ev.setUint32(16, offset, true);
        ev.setUint16(20, 0, true);

        const totalLen = offset + centralSize + eocd.length;
        const zip = new Uint8Array(totalLen);
        let pos = 0;
        localParts.forEach(function(p){ zip.set(p, pos); pos += p.length; });
        centralParts.forEach(function(p){ zip.set(p, pos); pos += p.length; });
        zip.set(eocd, pos);
        return zip;
    }
    function buildXlsxBytes(id){
        const inst = instances[id];
        if (!inst) return new Uint8Array(0);
        const searchEl = document.getElementById(id + '_search');
        const q = searchEl ? searchEl.value : '';
        const cfg = inst.cfg || {};
        const rawSections = Array.isArray(cfg.sections) && cfg.sections.length ? cfg.sections : [{ title: cfg.title || 'Dados', columns: [], rows: [] }];
        const usedNames = {};
        const sheetDefs = [];
        const files = [];

        rawSections.forEach(function(sec, sIdx){
            const sheetName = sanitizeSheetName(sec.title, usedNames, sIdx);
            const cols = Array.isArray(sec.columns) ? sec.columns : [];
            const rows = filterSectionRows(sec.rows, q);
            const widths = cols.map(function(c){ return Math.max(12, Math.min(48, String(c && c.title || c || '').length + 4)); });
            const rowXml = [];
            let rNum = 1;

            if (cfg.title) {
                rowXml.push('<row r="' + rNum + '"><c r="A' + rNum + '" s="2" t="inlineStr"><is><t>' + xmlEsc(cfg.title + (cfg.subtitle ? ' - ' + cfg.subtitle : '')) + '</t></is></c></row>');
                rNum++;
            }
            if (cols.length) {
                let hdr = '<row r="' + rNum + '">';
                cols.forEach(function(c, cIdx){
                    const title = String(c && c.title || c || '');
                    hdr += '<c r="' + colRef(cIdx) + rNum + '" s="1" t="inlineStr"><is><t>' + xmlEsc(title) + '</t></is></c>';
                });
                hdr += '</row>';
                rowXml.push(hdr);
                rNum++;
            }
            rows.forEach(function(r){
                let line = '<row r="' + rNum + '">';
                cols.forEach(function(c, cIdx){
                    const val = Array.isArray(r) ? r[cIdx] : '';
                    const strVal = String(val == null ? '' : val);
                    if (strVal.length + 3 > widths[cIdx]) widths[cIdx] = Math.min(54, strVal.length + 3);
                    if (isNumericCell(val, c)) {
                        const num = parseNum(val);
                        line += '<c r="' + colRef(cIdx) + rNum + '" s="3" t="n"><v>' + String(num) + '</v></c>';
                    } else {
                        line += '<c r="' + colRef(cIdx) + rNum + '" s="0" t="inlineStr"><is><t>' + xmlEsc(strVal) + '</t></is></c>';
                    }
                });
                line += '</row>';
                rowXml.push(line);
                rNum++;
            });
            if (sec.totals && typeof sec.totals === 'object' && Object.keys(sec.totals).length && cols.length) {
                let tot = '<row r="' + rNum + '">';
                cols.forEach(function(c, cIdx){
                    const key = String(cIdx);
                    const tVal = sec.totals[key] != null ? sec.totals[key] : (cIdx === 0 ? 'Totais' : '');
                    if (tVal !== '' && isNumericCell(tVal, c)) {
                        tot += '<c r="' + colRef(cIdx) + rNum + '" s="4" t="n"><v>' + String(parseNum(tVal)) + '</v></c>';
                    } else {
                        tot += '<c r="' + colRef(cIdx) + rNum + '" s="4" t="inlineStr"><is><t>' + xmlEsc(tVal) + '</t></is></c>';
                    }
                });
                tot += '</row>';
                rowXml.push(tot);
            }
            const colsXml = widths.length ? ('<cols>' + widths.map(function(w, i){ return '<col min="' + (i + 1) + '" max="' + (i + 1) + '" width="' + w + '" customWidth="1"/>'; }).join('') + '</cols>') : '';
            const sheetXml = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
                '<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">' +
                colsXml + '<sheetData>' + rowXml.join('') + '</sheetData></worksheet>';
            const sheetFile = 'xl/worksheets/sheet' + (sIdx + 1) + '.xml';
            sheetDefs.push({ idx: sIdx + 1, name: sheetName, file: sheetFile });
            files.push({ name: sheetFile, data: sheetXml });
        });

        const ctOverrides = sheetDefs.map(function(s){
            return '<Override PartName="/' + s.file + '" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>';
        }).join('');
        const contentTypes = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
            '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">' +
            '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>' +
            '<Default Extension="xml" ContentType="application/xml"/>' +
            '<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>' +
            '<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>' +
            ctOverrides + '</Types>';

        const rootRels = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
            '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
            '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>' +
            '</Relationships>';

        const wbSheets = sheetDefs.map(function(s){
            return '<sheet name="' + xmlEsc(s.name) + '" sheetId="' + s.idx + '" r:id="rId' + s.idx + '"/>';
        }).join('');
        const workbookXml = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
            '<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">' +
            '<sheets>' + wbSheets + '</sheets></workbook>';

        const wbRelsList = sheetDefs.map(function(s){
            return '<Relationship Id="rId' + s.idx + '" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet' + s.idx + '.xml"/>';
        }).join('') + '<Relationship Id="rId' + (sheetDefs.length + 1) + '" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>';
        const wbRels = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
            '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' + wbRelsList + '</Relationships>';

        const stylesXml = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
            '<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">' +
            '<fonts count="3">' +
            '<font><sz val="11"/><name val="Calibri"/></font>' +
            '<font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font>' +
            '<font><b/><sz val="12"/><color rgb="FF1E3A5F"/><name val="Calibri"/></font>' +
            '</fonts>' +
            '<fills count="4">' +
            '<fill><patternFill patternType="none"/></fill>' +
            '<fill><patternFill patternType="gray125"/></fill>' +
            '<fill><patternFill patternType="solid"><fgColor rgb="FF1E3A5F"/><bgColor indexed="64"/></patternFill></fill>' +
            '<fill><patternFill patternType="solid"><fgColor rgb="FFEDF2F7"/><bgColor indexed="64"/></patternFill></fill>' +
            '</fills>' +
            '<borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders>' +
            '<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>' +
            '<cellXfs count="5">' +
            '<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>' +
            '<xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1"/>' +
            '<xf numFmtId="0" fontId="2" fillId="0" borderId="0" xfId="0" applyFont="1"/>' +
            '<xf numFmtId="4" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/>' +
            '<xf numFmtId="4" fontId="2" fillId="3" borderId="0" xfId="0" applyFont="1" applyFill="1" applyNumberFormat="1"/>' +
            '</cellXfs></styleSheet>';

        const entries = [
            { name: '[Content_Types].xml', data: contentTypes },
            { name: '_rels/.rels', data: rootRels },
            { name: 'xl/workbook.xml', data: workbookXml },
            { name: 'xl/_rels/workbook.xml.rels', data: wbRels },
            { name: 'xl/styles.xml', data: stylesXml }
        ].concat(files);
        return buildZipStore(entries);
    }
    function exportXlsx(id){
        const inst = instances[id];
        if (!inst) return new Uint8Array(0);
        const bytes = buildXlsxBytes(id);
        if (bytes.length && typeof Blob === 'function' && typeof URL !== 'undefined' && typeof URL.createObjectURL === 'function' && document.createElement) {
            const fileName = (inst.cfg.reportFileName || ('FWWebExReport_' + Date.now())) + '.xlsx';
            const blob = new Blob([bytes], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
            const url = URL.createObjectURL(blob);
            objectURLs.push(url);
            setTimeout(function(){ try { URL.revokeObjectURL(url); } catch(_) {} }, 60000);
            const a = document.createElement('a');
            a.href = url;
            a.download = fileName;
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
            showFeedback(id, true, 'Excel exportado: ' + fileName);
        }
        return bytes;
    }
    function mdEsc(v){
        return decodeEntities(v).replace(/\r?\n/g, ' ').replace(/\|/g, '\\|').trim();
    }
    function buildMarkdown(id){
        const inst = instances[id];
        if (!inst) return '';
        const searchEl = document.getElementById(id + '_search');
        const q = searchEl ? searchEl.value : '';
        const cfg = inst.cfg || {};
        const lines = [];
        lines.push('# ' + mdEsc(cfg.title || 'Relat\u00f3rio'));
        if (cfg.subtitle) lines.push('', '_' + mdEsc(cfg.subtitle) + '_');
        const meta = [];
        if (cfg.company) meta.push('**Empresa:** ' + mdEsc(cfg.company));
        if (cfg.branch) meta.push('**Filial:** ' + mdEsc(cfg.branch));
        if (cfg.reportCode) meta.push('**C\u00f3digo:** ' + mdEsc(cfg.reportCode));
        if (cfg.user) meta.push('**Usu\u00e1rio:** ' + mdEsc(cfg.user));
        if (meta.length) lines.push('', meta.join(' | '));
        if (Array.isArray(cfg.summaryItems) && cfg.summaryItems.length) {
            lines.push('', '## Resumo', '');
            cfg.summaryItems.forEach(function(item){
                lines.push('- **' + mdEsc(item.label) + ':** ' + mdEsc(item.value));
            });
        }
        (cfg.sections || []).forEach(function(sec){
            const cols = Array.isArray(sec.columns) ? sec.columns : [];
            const rows = filterSectionRows(sec.rows, q);
            lines.push('', '## ' + mdEsc(sec.title || 'Se\u00e7\u00e3o'), '');
            if (!cols.length) return;
            lines.push('| ' + cols.map(function(c){ return mdEsc(c && c.title || c); }).join(' | ') + ' |');
            lines.push('| ' + cols.map(function(c){
                const a = String(c && c.align || '').toLowerCase();
                const t = String(c && c.type || '').toUpperCase();
                if (a === 'right' || t === 'N') return '---:';
                if (a === 'center') return ':---:';
                return ':---';
            }).join(' | ') + ' |');
            rows.forEach(function(r){
                lines.push('| ' + cols.map(function(_, idx){ return mdEsc(Array.isArray(r) ? r[idx] : ''); }).join(' | ') + ' |');
            });
            if (sec.totals && typeof sec.totals === 'object' && Object.keys(sec.totals).length) {
                lines.push('| ' + cols.map(function(_, idx){
                    const v = sec.totals[String(idx)];
                    if (v != null && String(v) !== '') return '**' + mdEsc(v) + '**';
                    return idx === 0 ? '**Totais**' : '';
                }).join(' | ') + ' |');
            }
        });
        return lines.join('\n') + '\n';
    }
    function exportMarkdown(id){
        const inst = instances[id];
        if (!inst) return '';
        const mdText = buildMarkdown(id);
        if (typeof Blob === 'function' && typeof URL !== 'undefined' && typeof URL.createObjectURL === 'function' && document.createElement) {
            const fileName = (inst.cfg.reportFileName || ('FWWebExReport_' + Date.now())) + '.md';
            const blob = new Blob([mdText], { type: 'text/markdown;charset=utf-8;' });
            const url = URL.createObjectURL(blob);
            objectURLs.push(url);
            setTimeout(function(){ try { URL.revokeObjectURL(url); } catch(_) {} }, 60000);
            const a = document.createElement('a');
            a.href = url;
            a.download = fileName;
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
            showFeedback(id, true, 'Markdown exportado: ' + fileName);
        }
        return mdText;
    }
    function ensureQuickReportStyle(){
        if (!document || !document.head || document.getElementById('fwwebex_qrep_style')) return;
        const st = document.createElement('style');
        st.id = 'fwwebex_qrep_style';
        st.textContent =
            '#fwwebex_quick_report_modal .fwwebex-report-sheet{position:relative;border:1px solid var(--bs-border-color,#dee2e6);border-radius:0.5rem;padding:1rem 1.25rem;background:var(--bs-body-bg,#ffffff);color:var(--bs-body-color,#111827);font-family:var(--fwwebex-rpt-font,inherit);font-size:var(--fwwebex-rpt-size,10pt);transform-origin:top left;}' +
            '#fwwebex_quick_report_modal .fwwebex-report-meta{border-bottom:2px solid var(--bs-border-color,#dee2e6);padding-bottom:0.75rem;margin-bottom:1rem;}' +
            '#fwwebex_quick_report_modal .fwwebex-report-table{width:100%;border-collapse:collapse;font-family:var(--fwwebex-rpt-font,inherit);font-size:var(--fwwebex-rpt-size,0.84rem);color:var(--bs-body-color,inherit);margin-bottom:1rem;}' +
            '#fwwebex_quick_report_modal .fwwebex-report-table thead th{background:var(--bs-tertiary-bg,#1e3a5f);color:var(--bs-emphasis-color,inherit);font-weight:700;padding:0.45rem 0.6rem;border:1px solid var(--bs-border-color,#dee2e6);}' +
            '#fwwebex_quick_report_modal .fwwebex-report-table td{padding:0.4rem 0.6rem;border:1px solid var(--bs-border-color,#dee2e6);color:var(--bs-body-color,inherit);background:transparent;}' +
            '#fwwebex_quick_report_modal .fwwebex-report-table tbody tr:nth-child(even):not(.fwwebex-report-totals):not(.fwwebex-report-group-hdr):not(.fwwebex-report-group-tot){background:rgba(128,128,128,0.06);}' +
            '#fwwebex_quick_report_modal .fwwebex-report-totals td{font-weight:700;background:var(--bs-tertiary-bg,rgba(128,128,128,0.14));}' +
            '#fwwebex_quick_report_modal .modal-header{cursor:move;user-select:none;-webkit-user-select:none;}' +
            '#fwwebex_quick_report_modal .modal-title{color:var(--bs-emphasis-color,var(--bs-body-color,#0f172a)) !important;}' +
            '[data-bs-theme="dark"] #fwwebex_quick_report_modal .modal-title,[data-bs-theme="dark"] #fwwebex_quick_report_modal .fwwebex-report-sheet h4,[data-bs-theme="dark"] #fwwebex_quick_report_modal .fwwebex-report-sheet h5,[data-bs-theme="dark"] #fwwebex_quick_report_modal .fwwebex-report-sheet h6{color:#f8fafc !important;}' +
            '[data-bs-theme="dark"] #fwwebex_quick_report_modal .btn-outline-secondary{color:#cbd5e1;border-color:rgba(148,163,184,0.45);}' +
            '[data-bs-theme="dark"] #fwwebex_quick_report_modal .btn-outline-secondary:hover{color:#f8fafc;background-color:rgba(148,163,184,0.22);border-color:rgba(148,163,184,0.65);}' +
            '#fwwebex_quick_report_modal .modal-header:active{cursor:grabbing;}' +
            '#fwwebex_quick_report_modal .modal-dialog:not(.modal-fullscreen) .modal-content{resize:both;overflow:hidden;min-width:520px;min-height:360px;max-width:98vw;max-height:96vh;}' +
            '#fwwebex_quick_report_modal .modal-dialog.modal-fullscreen .modal-content{resize:none !important;width:100% !important;height:100% !important;}' +
            '#fwwebex_quick_report_modal .fwwebex-modal-expand-btn{width:1.5rem;height:1.5rem;display:inline-flex;align-items:center;justify-content:center;font-size:0.85rem;padding:0;color:inherit;opacity:0.7;text-decoration:none;line-height:1;}' +
            '#fwwebex_quick_report_modal .btn-close{width:0.65rem;height:0.65rem;padding:0.42rem;background-size:0.65rem 0.65rem;opacity:0.65;}' +
            '#fwwebex_quick_report_modal .fwwebex-modal-expand-btn:hover,#fwwebex_quick_report_modal .btn-close:hover{opacity:1;}' +
            '#fwwebex_quick_report_modal{z-index:2120 !important;}' +
            '.modal-backdrop.fwwebex-qrep-backdrop{z-index:2115 !important;}' +
            '#fwwebex_rpt_carousel_overlay{position:fixed;inset:0;z-index:2170;background:rgba(10,14,22,.94);backdrop-filter:blur(8px);display:flex;flex-direction:column;color:#f1f5f9;}' +
        '#fwwebex_rpt_carousel_overlay .fwwebex-rpt-carousel-top{display:flex;align-items:center;justify-content:space-between;gap:1rem;padding:.85rem 1.5rem;border-bottom:1px solid rgba(255,255,255,.1);background:rgba(15,23,42,.85);}' +
        '#fwwebex_rpt_carousel_overlay .fwwebex-rpt-carousel-stage{flex:1;display:flex;align-items:center;justify-content:center;padding:1.5rem 4.25rem;position:relative;overflow:auto;}' +
        '#fwwebex_rpt_carousel_overlay .fwwebex-rpt-carousel-slide{width:100%;max-width:1180px;background:var(--bs-body-bg,#1e293b);color:var(--bs-body-color,#f1f5f9);border:1px solid var(--bs-border-color,rgba(148,163,184,.25));border-radius:1rem;padding:1.75rem 2rem;box-shadow:0 24px 60px rgba(0,0,0,.45);}' +
        '#fwwebex_rpt_carousel_overlay .fwwebex-rpt-carousel-nav{position:absolute;top:50%;transform:translateY(-50%);width:42px;height:42px;border-radius:50%;border:1px solid rgba(255,255,255,.2);background:rgba(30,41,59,.85);color:#fff;font-size:1.2rem;display:inline-flex;align-items:center;justify-content:center;cursor:pointer;}' +
        '#fwwebex_rpt_carousel_overlay .fwwebex-rpt-carousel-nav:hover{background:var(--bs-primary,#3b82f6);border-color:var(--bs-primary,#3b82f6);}' +
        '#fwwebex_rpt_carousel_overlay .fwwebex-rpt-carousel-nav.prev{left:1rem;}' +
        '#fwwebex_rpt_carousel_overlay .fwwebex-rpt-carousel-nav.next{right:1rem;}' +
        '#fwwebex_rpt_carousel_overlay .fwwebex-rpt-carousel-foot{display:flex;align-items:center;justify-content:center;gap:.5rem;padding:.85rem 1.5rem;border-top:1px solid rgba(255,255,255,.08);}' +
        '#fwwebex_rpt_carousel_overlay .fwwebex-rpt-carousel-dot{width:10px;height:10px;border-radius:999px;border:0;background:rgba(255,255,255,.28);cursor:pointer;padding:0;transition:width .18s,background .18s;}' +
        '#fwwebex_rpt_carousel_overlay .fwwebex-rpt-carousel-dot.active{width:28px;background:var(--bs-primary,#3b82f6);}' +
        '#fwwebex_rpt_carousel_overlay .btn-close{width:0.65rem;height:0.65rem;padding:0.42rem;background-size:0.65rem 0.65rem;opacity:0.7;}' +
        '#fwwebex_rpt_carousel_overlay .btn-close:hover{opacity:1;}' +
        '@media print{:root,html,body{color-scheme:light !important;background:#ffffff !important;color:#111111 !important;}}';
        document.head.appendChild(st);
    }
    function updatePageRule(orientation){
        if (!document || !document.head) return;
        let st = document.getElementById('fwwebex_rpt_page_style');
        if (!st) {
            st = document.createElement('style');
            st.id = 'fwwebex_rpt_page_style';
            document.head.appendChild(st);
        }
        const sz = String(orientation || '').toUpperCase() === 'PORTRAIT' ? 'A4 portrait' : 'A4 landscape';
        st.textContent = '@page { size: ' + sz + '; margin: 14mm 10mm 14mm 10mm; }';
    }
    function applyTypography(id){
        const inst = instances[id];
        if (!inst) return;
        const cfg = inst.cfg;
        const host = document.getElementById(id + '_host');
        const fontCss = resolveFontFamily(cfg.fontFamily);
        const sizeCss = resolveFontSize(cfg.fontSize);
        if (host && host.style) {
            if (typeof host.style.setProperty === 'function') {
                host.style.setProperty('--fwwebex-rpt-font', fontCss);
                host.style.setProperty('--fwwebex-rpt-size', sizeCss);
            }
            host.style.fontFamily = fontCss;
            host.style.fontSize = sizeCss;
        }
        updatePageRule(cfg.orientation);
    }
    function buildPrintDocumentHtml(cfg, bodyHtml){
        const isPortrait = String((cfg && cfg.orientation) || '').toUpperCase() === 'PORTRAIT';
        const fontCss = resolveFontFamily(cfg && cfg.fontFamily);
        const sizeCss = resolveFontSize(cfg && cfg.fontSize);
        const pageTitle = esc((cfg && cfg.reportFileName) || (cfg && cfg.title) || 'FWWebExReport');
        return '<!DOCTYPE html><html><head><meta charset="utf-8"><title>' + pageTitle + '</title><style>' +
            '@page{size:' + (isPortrait ? 'A4 portrait' : 'A4 landscape') + ';margin:14mm 10mm 14mm 10mm;}' +
            'html,body{margin:0;padding:10px;background:#ffffff !important;color:#111111 !important;font-family:' + fontCss + ';font-size:' + sizeCss + ';line-height:1.35;-webkit-print-color-adjust:exact;print-color-adjust:exact;}' +
            '.fwwebex-report-watermark{position:fixed;inset:0;display:flex;align-items:center;justify-content:center;pointer-events:none;z-index:0;}' +
            '.fwwebex-report-watermark span{font-size:48px;font-weight:800;opacity:0.06;transform:rotate(-28deg);text-transform:uppercase;color:#111111;}' +
            '.fwwebex-report-content{position:relative;z-index:1;}' +
            '.d-flex{display:flex;}.flex-wrap{flex-wrap:wrap;}.align-items-center{align-items:center;}.align-items-start{align-items:flex-start;}.justify-content-between{justify-content:space-between;}.gap-2{gap:8px;}.me-3{margin-right:12px;}.ms-1{margin-left:4px;}.mt-1{margin-top:4px;}.mt-2{margin-top:8px;}.mb-2{margin-bottom:8px;}.mb-3{margin-bottom:12px;}.pt-2{padding-top:8px;}.border-top{border-top:1px solid #dee2e6;}' +
            '.fwwebex-report-meta{display:flex;justify-content:space-between;align-items:center;border-bottom:2px solid #495057;padding-bottom:8px;margin-bottom:12px;break-inside:avoid;page-break-inside:avoid;}' +
            '.fwwebex-report-logo{max-height:46px;max-width:170px;object-fit:contain;margin-right:12px;}' +
            '.fwwebex-report-barcode{max-height:40px;max-width:180px;}' +
            '.row{display:flex;flex-wrap:wrap;gap:8px;margin-bottom:12px;}.col-6{flex:1 1 22%;min-width:140px;}' +
            '.fwwebex-report-kpi{border:1px solid #ced4da;border-radius:4px;padding:6px 10px;background:#ffffff;break-inside:avoid;page-break-inside:avoid;}' +
            '.fwwebex-report-table{width:100%;border-collapse:collapse;font-family:' + fontCss + ';font-size:' + sizeCss + ';margin-bottom:12px;color:#111111;}' +
            '.fwwebex-report-table thead{display:table-header-group;}' +
            '.fwwebex-report-table tr{break-inside:avoid;page-break-inside:avoid;}' +
            '.fwwebex-report-table th,.fwwebex-report-table td{border:1px solid #adb5bd;padding:4px 6px;color:#111111;background:#ffffff;}' +
            '.fwwebex-report-table thead th{background:#f1f3f5;font-weight:700;color:#111111;}' +
            '.fwwebex-report-table tbody tr:nth-child(even) td{background:#f8fafc;}' +
            '.fwwebex-report-group-hdr td{background:#e7f1ff !important;font-weight:700;}' +
            '.fwwebex-report-group-tot td{background:#f1f3f5 !important;font-weight:700;}' +
            '.fwwebex-report-totals td{background:#e9ecef !important;font-weight:700;border-top:2px solid #495057;}' +
            '.fwwebex-report-prog{width:100%;min-width:72px;height:14px;background:#e9ecef;border-radius:4px;overflow:hidden;}' +
            '.fwwebex-report-prog-bar{height:100%;background:#0d6efd;color:#ffffff;font-size:10px;line-height:14px;text-align:center;font-weight:700;}' +
            '.fwwebex-report-cell-img{max-height:28px;max-width:80px;object-fit:contain;}' +
            '.text-end{text-align:right;}.text-center{text-align:center;}.text-start{text-align:left;}' +
            '.small{font-size:0.88em;}.fw-bold,.fw-semibold{font-weight:700;}.text-body-secondary{color:#495057;}' +
            '.badge{display:inline-block;padding:2px 6px;border-radius:4px;background:#495057;color:#ffffff;font-size:0.82em;}' +
            '.badge.text-bg-success{background:#198754;color:#ffffff;}.badge.text-bg-warning{background:#ffc107;color:#111111;}.badge.text-bg-danger{background:#dc3545;color:#ffffff;}' +
            '</style></head><body>' + bodyHtml + '</body></html>';
    }
    function openQuickReport(cfg){
        if (!cfg || !cfg.id || !document || !document.body) return false;
        ensureQuickReportStyle();
        let modalEl = document.getElementById('fwwebex_quick_report_modal');
        if (!modalEl) {
            modalEl = document.createElement('div');
            modalEl.id = 'fwwebex_quick_report_modal';
            modalEl.className = 'modal fade fwwebex-modal';
            modalEl.setAttribute('tabindex', '-1');
            modalEl.setAttribute('aria-hidden', 'true');
            modalEl.setAttribute('data-fwwebex-draggable', 'true');
            modalEl.setAttribute('data-fwwebex-expandable', 'true');
            document.body.appendChild(modalEl);
        } else {
            modalEl.className = 'modal fade fwwebex-modal';
            modalEl.setAttribute('data-fwwebex-draggable', 'true');
            modalEl.setAttribute('data-fwwebex-expandable', 'true');
        }
        const safeId = esc(cfg.id);
        const isPort = String(cfg.orientation || '').toUpperCase() === 'PORTRAIT';
        const curFont = String(cfg.fontFamily || 'system').toLowerCase();
        const curSize = resolveFontSize(cfg.fontSize);
        const sizeOpts = ['8pt','9pt','10pt','11pt','12pt','14pt'].map(function(sz){
            return '<option value="' + sz + '"' + (curSize === sz ? ' selected' : '') + '>' + sz + '</option>';
        }).join('');
        modalEl.innerHTML =
            '<div class="modal-dialog modal-xl modal-dialog-scrollable">' +
              '<div class="modal-content bg-body text-body border-secondary-subtle">' +
                '<div class="modal-header py-2 d-flex flex-column align-items-stretch gap-2">' +
                  '<div class="d-flex justify-content-between align-items-start gap-2 w-100">' +
                    '<div class="min-w-0">' +
                      '<h5 class="modal-title mb-0">' + esc(cfg.title || 'Relat\u00f3rio') + '</h5>' +
                      (cfg.subtitle ? '<div class="small text-body-secondary">' + esc(cfg.subtitle) + '</div>' : '') +
                    '</div>' +
                    '<div class="d-flex align-items-center gap-1 flex-shrink-0 ms-auto">' +
                      '<button type="button" class="btn btn-sm btn-link p-1 fwwebex-modal-expand-btn" data-fwwebex-modal-expand="true" aria-label="Expandir" title="Expandir">&#x26F6;</button>' +
                      '<button type="button" class="btn-close m-0" data-bs-dismiss="modal" aria-label="Fechar"></button>' +
                    '</div>' +
                  '</div>' +
                  '<div class="d-flex flex-wrap align-items-center gap-2 w-100">' +
                    '<input id="' + safeId + '_search" type="search" class="form-control form-control-sm" style="width:155px;" placeholder="Filtrar..." aria-label="Filtrar relat\u00f3rio"/>' +
                    '<select id="' + safeId + '_zoom" class="form-select form-select-sm" style="width:94px;" aria-label="Zoom">' +
                      '<option value="0.75">75%</option><option value="1" selected>100%</option><option value="1.25">125%</option>' +
                    '</select>' +
                    '<select id="' + safeId + '_orient" class="form-select form-select-sm" style="width:116px;" aria-label="Orienta\u00e7\u00e3o">' +
                      '<option value="LANDSCAPE"' + (!isPort ? ' selected' : '') + '>Paisagem</option>' +
                      '<option value="PORTRAIT"' + (isPort ? ' selected' : '') + '>Retrato</option>' +
                    '</select>' +
                    '<select id="' + safeId + '_font" class="form-select form-select-sm" style="width:106px;" aria-label="Fonte">' +
                      '<option value="system"' + (curFont === 'system' ? ' selected' : '') + '>Sistema</option>' +
                      '<option value="arial"' + (curFont === 'arial' ? ' selected' : '') + '>Arial</option>' +
                      '<option value="segoe"' + (curFont === 'segoe' ? ' selected' : '') + '>Segoe UI</option>' +
                      '<option value="courier"' + (curFont === 'courier' ? ' selected' : '') + '>Courier</option>' +
                      '<option value="georgia"' + (curFont === 'georgia' ? ' selected' : '') + '>Georgia</option>' +
                    '</select>' +
                    '<select id="' + safeId + '_fsize" class="form-select form-select-sm" style="width:84px;" aria-label="Tamanho da fonte">' +
                      sizeOpts +
                    '</select>' +
                    '<div class="btn-group btn-group-sm">' +
                      '<button id="' + safeId + '_xlsx" type="button" class="btn btn-sm btn-outline-success" title="Exportar para Excel (.xlsx)">Excel</button>' +
                      '<button type="button" class="btn btn-sm btn-outline-success dropdown-toggle dropdown-toggle-split" data-bs-toggle="dropdown" aria-expanded="false" aria-label="Op\u00e7\u00f5es de Excel"><span class="visually-hidden">Op\u00e7\u00f5es</span></button>' +
                      '<ul class="dropdown-menu dropdown-menu-end">' +
                        '<li><button id="' + safeId + '_xlsx_item" type="button" class="dropdown-item">Excel (.xlsx)</button></li>' +
                        '<li><button id="' + safeId + '_csv" type="button" class="dropdown-item">CSV (.csv)</button></li>' +
                      '</ul>' +
                    '</div>' +
                    '<button id="' + safeId + '_md" type="button" class="btn btn-sm btn-outline-secondary" title="Exportar para Markdown (.md)">Markdown</button>' +
                '<div class="btn-group btn-group-sm">' +
                  '<button id="' + safeId + '_carousel" type="button" class="btn btn-sm btn-outline-info" title="Modo Apresentacao (Carrossel)">Carrossel</button>' +
                  '<button type="button" class="btn btn-sm btn-outline-info dropdown-toggle dropdown-toggle-split" data-bs-toggle="dropdown" aria-expanded="false" aria-label="Op\u00e7\u00f5es de Carrossel"><span class="visually-hidden">Op\u00e7\u00f5es</span></button>' +
                  '<ul class="dropdown-menu dropdown-menu-end">' +
                    '<li><button id="' + safeId + '_carousel_item" type="button" class="dropdown-item">Apresenta\u00e7\u00e3o (Carrossel)</button></li>' +
                    '<li><button id="' + safeId + '_carousel_html" type="button" class="dropdown-item">Exportar Carrossel (.html)</button></li>' +
                  '</ul>' +
                '</div>' +
                    '<div class="btn-group btn-group-sm">' +
                      '<button id="' + safeId + '_pdf" type="button" class="btn btn-sm btn-primary" title="Exportar PDF">PDF</button>' +
                      '<button type="button" class="btn btn-sm btn-primary dropdown-toggle dropdown-toggle-split" data-bs-toggle="dropdown" aria-expanded="false" aria-label="Op\u00e7\u00f5es de PDF e Impress\u00e3o"><span class="visually-hidden">Op\u00e7\u00f5es</span></button>' +
                      '<ul class="dropdown-menu dropdown-menu-end">' +
                        '<li><button id="' + safeId + '_pdf_item" type="button" class="dropdown-item">Exportar PDF</button></li>' +
                        '<li><button id="' + safeId + '_print" type="button" class="dropdown-item">Imprimir</button></li>' +
                      '</ul>' +
                    '</div>' +
                  '</div>' +
                '</div>' +
                '<div class="modal-body bg-body-tertiary">' +
                  '<div id="' + safeId + '_feedback" class="mb-2"></div>' +
                  '<div id="' + safeId + '_host" class="fwwebex-report-sheet"></div>' +
                '</div>' +
              '</div>' +
            '</div>';
        if (!modalEl.__fwQRepInteractive && !(window.FWWebEx && window.FWWebEx.Modal && typeof window.FWWebEx.Modal.toggleExpand === 'function')) {
            modalEl.__fwQRepInteractive = true;
            let dragDlg = null, sx = 0, sy = 0, bx = 0, by = 0;
            const toggleFull = function(){
                const d = modalEl.querySelector ? modalEl.querySelector('.modal-dialog') : null;
                if (!d || !d.classList) return;
                const full = d.classList.toggle('modal-fullscreen');
                if (full) {
                    d.__fwDragX = 0; d.__fwDragY = 0; d.style.transform = '';
                    const c = d.querySelector ? d.querySelector('.modal-content') : null;
                    if (c && c.style) { c.style.width = ''; c.style.height = ''; }
                }
            };
            modalEl.addEventListener('pointerdown', function(ev){
                if (ev.button !== 0 && ev.pointerType === 'mouse') return;
                const hdr = ev.target && ev.target.closest ? ev.target.closest('.modal-header') : null;
                if (!hdr || ev.target.closest('button, input, select, textarea, a, .btn-close')) return;
                const d = hdr.closest('.modal-dialog');
                if (!d || (d.classList && d.classList.contains('modal-fullscreen'))) return;
                dragDlg = d; sx = ev.clientX; sy = ev.clientY;
                bx = Number(d.__fwDragX || 0); by = Number(d.__fwDragY || 0);
            });
            if (typeof window.addEventListener === 'function') {
                window.addEventListener('pointermove', function(ev){
                    if (!dragDlg) return;
                    const nx = bx + (ev.clientX - sx), ny = by + (ev.clientY - sy);
                    dragDlg.__fwDragX = nx; dragDlg.__fwDragY = ny;
                    dragDlg.style.transform = 'translate3d(' + nx + 'px,' + ny + 'px,0)';
                });
                const stopDrag = function(){ dragDlg = null; };
                window.addEventListener('pointerup', stopDrag);
                window.addEventListener('pointercancel', stopDrag);
            }
            modalEl.addEventListener('click', function(ev){
                if (ev.target && ev.target.closest && ev.target.closest('[data-fwwebex-modal-expand="true"]')) toggleFull();
            });
            modalEl.addEventListener('dblclick', function(ev){
                const hdr = ev.target && ev.target.closest ? ev.target.closest('.modal-header') : null;
                if (hdr && !ev.target.closest('button, input, select, textarea, a, .btn-close')) toggleFull();
            });
        }
        mount(cfg);
        if (modalEl.style) modalEl.style.zIndex = '2120';
        const elevateBackdrop = function(){
            if (!document || !document.querySelectorAll) return;
            const backs = document.querySelectorAll('.modal-backdrop');
            if (backs && backs.length) {
                const topBack = backs[backs.length - 1];
                if (topBack.classList) topBack.classList.add('fwwebex-qrep-backdrop');
                if (topBack.style) topBack.style.zIndex = '2115';
            }
        };
        if (window.bootstrap && window.bootstrap.Modal && typeof window.bootstrap.Modal.getOrCreateInstance === 'function') {
            if (!modalEl.__fwQRepShownHook) {
                modalEl.__fwQRepShownHook = true;
                modalEl.addEventListener('shown.bs.modal', elevateBackdrop);
            }
            window.bootstrap.Modal.getOrCreateInstance(modalEl).show();
            elevateBackdrop();
            setTimeout(elevateBackdrop, 20);
        } else {
            if (modalEl.classList) { modalEl.classList.add('show'); }
            if (modalEl.style) modalEl.style.display = 'block';
            if (typeof modalEl.removeAttribute === 'function') modalEl.removeAttribute('aria-hidden');
        }
        return true;
    }
    async function printReport(id){
        const inst = instances[id];
        const cfg = inst && inst.cfg;
        const host = document.getElementById(id + '_host');
        if (document.fonts && document.fonts.ready) {
            try { await document.fonts.ready; } catch(_) {}
        }
        await paint();
        const prevTitle = document.title;
        if (cfg && cfg.reportFileName) {
            document.title = cfg.reportFileName;
        }
        const restore = function(){
            if (document.title !== prevTitle) document.title = prevTitle;
            if (typeof window.removeEventListener === 'function') {
                window.removeEventListener('afterprint', restore);
            }
        };
        if (host && document.body && typeof document.createElement === 'function') {
            const iframe = document.createElement('iframe');
            iframe.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0;visibility:hidden;';
            const htmlDoc = buildPrintDocumentHtml(cfg, host.innerHTML);
            document.body.appendChild(iframe);
            const cwin = iframe.contentWindow;
            const cdoc = iframe.contentDocument || (cwin && cwin.document);
            if (cwin && cdoc && typeof cwin.print === 'function') {
                try {
                    cdoc.open();
                    cdoc.write(htmlDoc);
                    cdoc.close();
                    await new Promise(function(resolve){ setTimeout(resolve, 120); });
                    cwin.focus();
                    cwin.print();
                } finally {
                    setTimeout(function(){
                        try { if (iframe.parentNode) iframe.parentNode.removeChild(iframe); } catch(_) {}
                        restore();
                    }, 1500);
                }
                return;
            }
            try { if (iframe.parentNode) iframe.parentNode.removeChild(iframe); } catch(_) {}
        }
        if (typeof window.addEventListener === 'function') {
            window.addEventListener('afterprint', restore);
        }
        if (typeof window.print === 'function') {
            window.print();
        }
        setTimeout(restore, 1500);
    }
    const pdfAssets = { canvasExt: '', jspdfExt: '', canvasLoc: '', jspdfLoc: '' };
    function setPdfAssetUrls(canvasExt, jspdfExt, canvasLoc, jspdfLoc){
        if (canvasExt) pdfAssets.canvasExt = String(canvasExt);
        if (jspdfExt) pdfAssets.jspdfExt = String(jspdfExt);
        if (canvasLoc) pdfAssets.canvasLoc = String(canvasLoc);
        if (jspdfLoc) pdfAssets.jspdfLoc = String(jspdfLoc);
    }
    function loadScriptOnce(src){
        return new Promise(function(resolve){
            if (!src || !document || !document.head) return resolve(false);
            let fullUrl = src;
            try { fullUrl = new URL(src, document.baseURI).href; } catch(_) {}
            const existing = document.querySelector && document.querySelector('script[data-fwwebex-lazy="' + src + '"]');
            if (existing) return resolve(true);
            const s = document.createElement('script');
            s.type = 'text/javascript';
            s.src = fullUrl;
            s.setAttribute('data-fwwebex-lazy', src);
            s.onload = function(){ resolve(true); };
            s.onerror = function(){ resolve(false); };
            document.head.appendChild(s);
        });
    }
    async function ensurePdfLibs(needCanvas){
        const requireCanvas = (needCanvas !== false);
        const hasJsPdf = !!(window.jspdf && typeof window.jspdf.jsPDF === 'function');
        const hasCanvas = (typeof window.html2canvas === 'function');
        if (hasJsPdf && (!requireCanvas || hasCanvas)) {
            return true;
        }
        const useLocal = (typeof location !== 'undefined' && location.protocol === 'file:');
        const cUrl = useLocal ? (pdfAssets.canvasLoc || pdfAssets.canvasExt) : (pdfAssets.canvasExt || pdfAssets.canvasLoc);
        const pUrl = useLocal ? (pdfAssets.jspdfLoc || pdfAssets.jspdfExt) : (pdfAssets.jspdfExt || pdfAssets.jspdfLoc);
        if (requireCanvas && cUrl && typeof window.html2canvas !== 'function') await loadScriptOnce(cUrl);
        if (pUrl && (!window.jspdf || typeof window.jspdf.jsPDF === 'function' === false)) await loadScriptOnce(pUrl);
        return (!!(window.jspdf && typeof window.jspdf.jsPDF === 'function') && (!requireCanvas || typeof window.html2canvas === 'function'));
    }
    function shouldUseVectorPdf(cfg){
        if (!cfg) return false;
        if (cfg.forceVectorPdf === true) return true;
        if (cfg.forceRasterPdf === true) return false;
        const sections = Array.isArray(cfg.sections) ? cfg.sections : [];
        let totalRows = 0;
        let hasRichVisual = !!(
            cfg.logoSrc || cfg.logoUrl ||
            cfg.barcodeValue || cfg.barcodeText ||
            cfg.watermark || cfg.watermarkText ||
            (Array.isArray(cfg.kpis) && cfg.kpis.length > 0)
        );
        for (let i = 0; i < sections.length; i++) {
            const sec = sections[i] || {};
            const rows = Array.isArray(sec.rows) ? sec.rows : [];
            totalRows += rows.length;
            if (sec.groupBy) hasRichVisual = true;
            const cols = Array.isArray(sec.columns) ? sec.columns : [];
            for (let c = 0; c < cols.length; c++) {
                const col = cols[c] || {};
                const fmt = String(col.type || col.format || '').toUpperCase();
                if (fmt === 'PROGBAR' || fmt === 'IMAGE' || (col.badgeMap && typeof col.badgeMap === 'object' && Object.keys(col.badgeMap).length > 0)) {
                    hasRichVisual = true;
                }
            }
        }
        if (totalRows > 60) return true;
        return !hasRichVisual;
    }
    function mapPdfFont(fontKey){
        const k = String(fontKey || '').toLowerCase();
        if (k === 'courier') return 'courier';
        if (k === 'georgia') return 'times';
        return 'helvetica';
    }
    function nextFrame(){
        return new Promise(function(resolve){
            if (typeof requestAnimationFrame === 'function') {
                requestAnimationFrame(function(){ setTimeout(resolve, 0); });
            } else {
                setTimeout(resolve, 0);
            }
        });
    }
    function setActionBusy(id, suffix, busy, busyLabel){
        const btn = document.getElementById(id + '_' + suffix);
        if (!btn) return;
        if (busy) {
            if (btn.dataset && !btn.dataset.fwOrigHtml) btn.dataset.fwOrigHtml = btn.innerHTML || '';
            btn.disabled = true;
            btn.innerHTML = '<span class="spinner-border spinner-border-sm me-1" role="status" aria-hidden="true"></span>' + esc(busyLabel || 'Processando...');
        } else {
            btn.disabled = false;
            if (btn.dataset && btn.dataset.fwOrigHtml) {
                btn.innerHTML = btn.dataset.fwOrigHtml;
                delete btn.dataset.fwOrigHtml;
            }
        }
    }
    function showBusyProgress(id, label, pct){
        const fb = document.getElementById(id + '_feedback');
        if (!fb) return;
        const safePct = Math.max(4, Math.min(100, Number(pct || 10)));
        fb.innerHTML = '<div class="alert alert-info py-2 px-3 mb-2 d-flex flex-column gap-1">' +
            '<div class="d-flex align-items-center gap-2 small">' +
                '<span class="spinner-border spinner-border-sm" role="status" aria-hidden="true"></span>' +
                '<span>' + esc(label) + '</span>' +
            '</div>' +
            '<div class="progress" style="height:4px;"><div class="progress-bar progress-bar-striped progress-bar-animated" style="width:' + safePct + '%;"></div></div>' +
        '</div>';
    }
    async function exportPdfVector(id, cfg){
        const searchEl = document.getElementById(id + '_search');
        const q = searchEl ? searchEl.value : '';
        const isPortrait = String(cfg.orientation || '').toUpperCase() === 'PORTRAIT';
        const pageW = isPortrait ? 210 : 297;
        const pageH = isPortrait ? 297 : 210;
        const margin = 10;
        const usableW = pageW - margin * 2;
        const basePt = Math.max(7, Math.min(13, parseFloat(String(cfg.fontSize || '9.5pt')) || 9.5));
        const bodyPt = Math.max(7, basePt - 1);
        const headPt = Math.max(7.5, bodyPt);
        const rowH = Math.max(5.2, bodyPt * 0.62);
        const headH = Math.max(6.4, headPt * 0.72);
        const pdfFont = mapPdfFont(cfg.fontFamily);
        const fileName = (cfg.reportFileName || ('FWWebExReport_' + Date.now())) + '.pdf';
        const pdf = new window.jspdf.jsPDF({ orientation: isPortrait ? 'portrait' : 'landscape', unit: 'mm', format: 'a4', compress: true });

        const drawHeader = function(yStart){
            let y = yStart;
            const company = decodeEntities(cfg.company || '');
            const branch = decodeEntities(cfg.branch || '');
            const title = decodeEntities(cfg.title || 'Relat\u00f3rio');
            const subtitle = decodeEntities(cfg.subtitle || '').replace(/\u2192/g,'->').replace(/\u2190/g,'<-').replace(/\u2022/g,'-');
            const compLine = company + (branch ? (' (Filial ' + branch + ')') : '');
            pdf.setFont(pdfFont, 'bold');
            pdf.setFontSize(Math.min(13, basePt + 2));
            pdf.setTextColor(20, 20, 20);
            pdf.text(compLine || title, margin, y);
            if (compLine && title && title !== compLine) {
                y += 4.5;
                pdf.setFont(pdfFont, 'normal');
                pdf.setFontSize(Math.max(8, basePt - 0.5));
                pdf.setTextColor(70, 70, 70);
                pdf.text(title, margin, y);
            }
            if (subtitle) {
                y += 4.0;
                pdf.setFont(pdfFont, 'normal');
                pdf.setFontSize(Math.max(7.5, basePt - 1.5));
                pdf.setTextColor(95, 95, 95);
                pdf.text(subtitle, margin, y);
            }
            const metaRight = [];
            if (cfg.reportCode) metaRight.push('C\u00f3digo: ' + decodeEntities(cfg.reportCode));
            if (cfg.reportFileName) metaRight.push('Arquivo: ' + decodeEntities(cfg.reportFileName));
            const orientLabel = isPortrait ? 'Retrato' : 'Paisagem';
            metaRight.push('Usu\u00e1rio: ' + decodeEntities(cfg.user || '-') + ' | Orienta\u00e7\u00e3o: ' + orientLabel);
            pdf.setFont(pdfFont, 'normal');
            pdf.setFontSize(7.5);
            pdf.setTextColor(85, 85, 85);
            let my = yStart;
            for (let m = 0; m < metaRight.length; m++) {
                pdf.text(metaRight[m], pageW - margin, my, { align: 'right' });
                my += 3.6;
            }
            y = Math.max(y + 2.5, my + 0.5);
            pdf.setDrawColor(190, 198, 210);
            pdf.setLineWidth(0.25);
            pdf.line(margin, y, pageW - margin, y);
            return y + 4;
        };

        let y = drawHeader(margin + 3);
        const kpisVec = (Array.isArray(cfg.summary) && cfg.summary.length) ? cfg.summary : (Array.isArray(cfg.kpis) ? cfg.kpis : []);
        if (kpisVec.length > 0) {
            const perRow = Math.min(4, kpisVec.length);
            const gap = 3;
            const cardW = (usableW - gap * (perRow - 1)) / perRow;
            const cardH = 12;
            for (let k = 0; k < kpisVec.length; k += perRow) {
                const slice = kpisVec.slice(k, k + perRow);
                for (let j = 0; j < slice.length; j++) {
                    const item = slice[j] || {};
                    const cx = margin + j * (cardW + gap);
                    pdf.setFillColor(246, 249, 253);
                    pdf.setDrawColor(206, 214, 224);
                    pdf.setLineWidth(0.2);
                    pdf.rect(cx, y, cardW, cardH, 'FD');
                    pdf.setFont(pdfFont, 'normal');
                    pdf.setFontSize(7);
                    pdf.setTextColor(95, 105, 120);
                    pdf.text(decodeEntities(item.label || item.title || '').slice(0, 28), cx + 2.5, y + 4.2);
                    pdf.setFont(pdfFont, 'bold');
                    pdf.setFontSize(9);
                    pdf.setTextColor(20, 30, 48);
                    pdf.text(decodeEntities(item.value != null ? String(item.value) : '').slice(0, 28), cx + 2.5, y + 9.5);
                }
                y += cardH + 3;
            }
        }
        const clipVec = function(text, maxW){
            const s = decodeEntities(text == null ? '' : String(text));
            if (typeof pdf.getTextWidth === 'function') {
                if (pdf.getTextWidth(s) <= maxW) return s;
                let out = s;
                while (out.length > 1 && pdf.getTextWidth(out + '...') > maxW) out = out.slice(0, -1);
                return out + '...';
            }
            const maxChars = Math.max(3, Math.floor(maxW / (bodyPt * 0.24)));
            return s.length > maxChars ? (s.slice(0, maxChars - 1) + '...') : s;
        };
        const sections = Array.isArray(cfg.sections) ? cfg.sections : [];
        const bottomLimit = pageH - margin - 6;

        for (let sIdx = 0; sIdx < sections.length; sIdx++) {
            const sec = sections[sIdx] || {};
            const cols = Array.isArray(sec.columns) ? sec.columns : [];
            const rows = filterSectionRows(sec.rows || [], q);
            if (!cols.length) continue;

            // Compute proportional column widths from header + sample rows
            const weights = cols.map(function(col, cIdx){
                let maxLen = Math.max(4, decodeEntities(col && col.title || col).length);
                const sampleMax = Math.min(rows.length, 40);
                for (let r = 0; r < sampleMax; r++) {
                    const v = decodeEntities(rows[r] && rows[r][cIdx] !== undefined ? rows[r][cIdx] : '');
                    if (v.length > maxLen) maxLen = v.length;
                }
                return Math.min(34, Math.max(6, maxLen));
            });
            const totalW = weights.reduce(function(acc, w){ return acc + w; }, 0) || 1;
            const colWidths = weights.map(function(w){ return (w / totalW) * usableW; });

            const drawSectionTitle = function(){
                if (y + 12 > bottomLimit) {
                    pdf.addPage();
                    y = margin + 4;
                }
                const pdfSafe = function(v){ return decodeEntities(v).replace(/\u2192/g,'->').replace(/\u2190/g,'<-').replace(/\u2022/g,'-').replace(/\u2014/g,'-').replace(/\u2013/g,'-'); };
            const secTitle = pdfSafe(sec.title || '') + ' (' + rows.length + ')';
                pdf.setFont(pdfFont, 'bold');
                pdf.setFontSize(Math.max(8.5, basePt));
                pdf.setTextColor(25, 42, 74);
                pdf.text(secTitle, margin, y);
                y += 3.5;
            };

            const drawTableHeader = function(){
                pdf.setFillColor(238, 242, 248);
                pdf.setDrawColor(180, 190, 204);
                pdf.setLineWidth(0.2);
                pdf.rect(margin, y, usableW, headH, 'FD');
                pdf.setFont(pdfFont, 'bold');
                pdf.setFontSize(headPt);
                pdf.setTextColor(20, 30, 48);
                let x = margin;
                for (let c = 0; c < cols.length; c++) {
                    const col = cols[c] || {};
                    const cw = colWidths[c];
                    const align = String(col.align || '').toLowerCase() === 'right' ? 'right' : (String(col.align || '').toLowerCase() === 'center' ? 'center' : 'left');
                    const txt = decodeEntities(col.title || col);
                    const clipped = clipVec(txt, Math.max(6, cw - 3));
                    const tx = align === 'right' ? (x + cw - 1.5) : (align === 'center' ? (x + cw / 2) : (x + 1.5));
                    pdf.text(clipped, tx, y + headH * 0.68, { align: align });
                    x += cw;
                }
                y += headH;
            };

            drawSectionTitle();
            drawTableHeader();

            pdf.setFont(pdfFont, 'normal');
            pdf.setFontSize(bodyPt);
            const totalRowsSec = rows.length || 1;
            for (let r = 0; r < rows.length; r++) {
                if (r > 0 && r % 120 === 0) {
                    const pct = Math.round((r / totalRowsSec) * 90);
                    showBusyProgress(id, 'Gerando PDF... ' + r + ' / ' + rows.length + ' (' + pct + '%)', pct);
                    await nextFrame();
                }
                if (y + rowH > bottomLimit) {
                    pdf.addPage();
                    y = margin + 3;
                    drawTableHeader();
                    pdf.setFont(pdfFont, 'normal');
                    pdf.setFontSize(bodyPt);
                }
                if (r % 2 === 1) {
                    pdf.setFillColor(248, 250, 252);
                    pdf.rect(margin, y, usableW, rowH, 'F');
                }
                pdf.setDrawColor(228, 232, 238);
                pdf.setLineWidth(0.12);
                pdf.line(margin, y + rowH, margin + usableW, y + rowH);
                pdf.setTextColor(28, 32, 38);
                let x = margin;
                const row = rows[r] || [];
                for (let c = 0; c < cols.length; c++) {
                    const col = cols[c] || {};
                    const cw = colWidths[c];
                    const align = String(col.align || '').toLowerCase() === 'right' ? 'right' : (String(col.align || '').toLowerCase() === 'center' ? 'center' : 'left');
                    const raw = row[c] !== undefined && row[c] !== null ? decodeEntities(row[c]) : '';
                    const clipped = clipVec(raw, Math.max(6, cw - 3));
                    const tx = align === 'right' ? (x + cw - 1.5) : (align === 'center' ? (x + cw / 2) : (x + 1.5));
                    pdf.text(clipped, tx, y + rowH * 0.68, { align: align });
                    x += cw;
                }
                y += rowH;
            }
            if (sec.totals && typeof sec.totals === 'object') {
                if (y + rowH > bottomLimit) { pdf.addPage(); y = margin + 3; }
                pdf.setFillColor(233, 236, 239);
                pdf.rect(margin, y, usableW, rowH, 'F');
                pdf.setFont(pdfFont, 'bold');
                pdf.setFontSize(bodyPt);
                pdf.setTextColor(20, 30, 48);
                let tx0 = margin;
                for (let c = 0; c < cols.length; c++) {
                    const col = cols[c] || {};
                    const cw = colWidths[c];
                    const key = col.field || String(c);
                    const val = sec.totals[key] != null ? sec.totals[key] : (c === 0 ? 'Total' : '');
                    const align = String(col.align || '').toLowerCase() === 'right' ? 'right' : (String(col.align || '').toLowerCase() === 'center' ? 'center' : 'left');
                    const tx = align === 'right' ? (tx0 + cw - 1.5) : (align === 'center' ? (tx0 + cw / 2) : (tx0 + 1.5));
                    pdf.text(clipVec(val, Math.max(6, cw - 3)), tx, y + rowH * 0.68, { align: align });
                    tx0 += cw;
                }
                y += rowH;
            }
            y += 4;
        }

        const totalPages = typeof pdf.getNumberOfPages === 'function' ? pdf.getNumberOfPages() : 1;
        for (let p = 1; p <= totalPages; p++) {
            pdf.setPage(p);
            pdf.setFont(pdfFont, 'normal');
            pdf.setFontSize(8);
            pdf.setTextColor(95, 95, 95);
            if (cfg.footerText) pdf.text(decodeEntities(cfg.footerText).slice(0, 120), margin, pageH - 4);
            pdf.text('P\u00e1g. ' + p + ' / ' + totalPages, pageW - margin, pageH - 4, { align: 'right' });
        }

        const blob = pdf.output('blob');
        if (typeof URL !== 'undefined' && typeof URL.createObjectURL === 'function' && document.createElement) {
            const url = URL.createObjectURL(blob);
            objectURLs.push(url);
            setTimeout(function(){ try { URL.revokeObjectURL(url); } catch(_) {} }, 60000);
            const a = document.createElement('a');
            a.href = url;
            a.download = fileName;
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
        }
        showFeedback(id, true, 'PDF gerado: ' + fileName);
        return blob;
    }

    function pdfWinAnsiBytes(str){
        const map = { 8364: 128, 8218: 130, 402: 131, 8222: 132, 8230: 133, 8224: 134, 8225: 135, 710: 136, 8240: 137, 352: 138, 8249: 139, 338: 140, 381: 142, 8216: 145, 8217: 146, 8220: 147, 8221: 148, 8226: 149, 8211: 150, 8212: 151, 732: 152, 8482: 153, 353: 154, 8250: 155, 339: 156, 382: 158, 376: 159 };
        const out = new Uint8Array(str.length);
        for (let i = 0; i < str.length; i++) {
            const c = str.charCodeAt(i);
            if (c < 256) out[i] = c;
            else if (map[c]) out[i] = map[c];
            else out[i] = 63;
        }
        return out;
    }
    function pdfEscText(val){
        return decodeEntities(val == null ? '' : String(val))
            .replace(/\r?\n/g, ' ')
            .replace(/\u2192/g, '->')
            .replace(/\u2190/g, '<-')
            .replace(/\u2022/g, '-')
            .replace(/\u2014/g, '-')
            .replace(/\u2013/g, '-')
            .replace(/\\/g, '\\\\')
            .replace(/\(/g, '\\(')
            .replace(/\)/g, '\\)');
    }
    function pdfMeasureWidth(str, fontSize, bold){
        const s = decodeEntities(str == null ? '' : String(str));
        const bFactor = bold ? 1.07 : 1.0;
        let units = 0;
        for (let i = 0; i < s.length; i++) {
            const ch = s.charAt(i);
            if (ch === ' ') units += 0.28;
            else if ('ilI1|!.,:;\'`'.indexOf(ch) >= 0) units += 0.28;
            else if ('ftjr()[]/\\-'.indexOf(ch) >= 0) units += 0.34;
            else if ('WMmw@%'.indexOf(ch) >= 0) units += 0.88;
            else if ('GOQDCHNRUV'.indexOf(ch) >= 0) units += 0.74;
            else if (ch >= 'A' && ch <= 'Z') units += 0.68;
            else if (ch >= '0' && ch <= '9') units += 0.56;
            else units += 0.52;
        }
        return units * fontSize * bFactor;
    }
    function pdfClipStr(txt, maxPt, fontSize, bold){
        const s = decodeEntities(txt == null ? '' : String(txt)).replace(/\r?\n/g, ' ').trim();
        if (pdfMeasureWidth(s, fontSize, bold) <= maxPt) return s;
        let out = s;
        while (out.length > 1 && pdfMeasureWidth(out + '..', fontSize, bold) > maxPt) {
            out = out.slice(0, -1);
        }
        return out + '..';
    }
    function pdfWrapLines(txt, maxPt, fontSize, bold, maxLines){
        const clean = decodeEntities(txt == null ? '' : String(txt)).replace(/\r?\n/g, ' ').replace(/\s+/g, ' ').trim();
        if (!clean) return [''];
        const limitW = Math.max(12, maxPt);
        if (pdfMeasureWidth(clean, fontSize, bold) <= limitW) return [clean];
        const words = clean.split(' ');
        const lines = [];
        let cur = '';
        const pushToken = function(tok){
            if (!tok) return;
            if (pdfMeasureWidth(tok, fontSize, bold) <= limitW) {
                if (!cur) {
                    cur = tok;
                } else if (pdfMeasureWidth(cur + ' ' + tok, fontSize, bold) <= limitW) {
                    cur += ' ' + tok;
                } else {
                    lines.push(cur);
                    cur = tok;
                }
                return;
            }
            if (cur) { lines.push(cur); cur = ''; }
            let part = '';
            for (let i = 0; i < tok.length; i++) {
                const ch = tok.charAt(i);
                if (part && pdfMeasureWidth(part + ch, fontSize, bold) > limitW) {
                    lines.push(part);
                    part = ch;
                } else {
                    part += ch;
                }
            }
            cur = part;
        };
        for (let w = 0; w < words.length; w++) pushToken(words[w]);
        if (cur) lines.push(cur);
        const cap = maxLines && maxLines > 0 ? maxLines : 6;
        if (lines.length > cap) {
            const kept = lines.slice(0, cap);
            kept[cap - 1] = pdfClipStr(kept[cap - 1], limitW, fontSize, bold);
            return kept;
        }
        return lines;
    }
    function buildOfflinePdfBytes(cfg, filterText){
        const isPortrait = String((cfg && cfg.orientation) || '').toUpperCase() === 'PORTRAIT';
        const pageW = isPortrait ? 595.28 : 841.89;
        const pageH = isPortrait ? 841.89 : 595.28;
        const margin = 28;
        const usableW = pageW - margin * 2;
        const fontKey = mapPdfFont(cfg && cfg.fontFamily);
        const fontBase = fontKey === 'times' ? 'Times-Roman' : (fontKey === 'courier' ? 'Courier' : 'Helvetica');
        const fontBold = fontKey === 'times' ? 'Times-Bold' : (fontKey === 'courier' ? 'Courier-Bold' : 'Helvetica-Bold');
        const basePt = Math.max(7.5, Math.min(11, parseFloat(String((cfg && cfg.fontSize) || '9.5').replace(/[^0-9.]/g, '')) || 9.5));

        const pageStreams = [];
        let ops = [];
        let y = pageH - margin;

        const fmt = function(n){ return Number(n).toFixed(2); };
        const pushText = function(txt, xPt, yPt, sz, bold, rgb, align, colW){
            const clean = pdfEscText(txt);
            let drawX = xPt;
            if ((align === 'right' || align === 'center') && colW > 0) {
                const estW = Math.min(colW - 2, pdfMeasureWidth(txt, sz, bold));
                drawX = align === 'right'
                    ? Math.max(xPt, xPt + colW - estW - 2)
                    : Math.max(xPt, xPt + (colW - estW) / 2);
            }
            const c = rgb || [0.10, 0.12, 0.16];
            ops.push(fmt(c[0]) + ' ' + fmt(c[1]) + ' ' + fmt(c[2]) + ' rg');
            ops.push('BT ' + (bold ? '/F2 ' : '/F1 ') + fmt(sz) + ' Tf ' + fmt(drawX) + ' ' + fmt(yPt) + ' Td (' + clean + ') Tj ET');
        };
        const pushRect = function(xPt, yPt, wPt, hPt, fillRgb, strokeRgb){
            ops.push('q');
            if (fillRgb) ops.push(fmt(fillRgb[0]) + ' ' + fmt(fillRgb[1]) + ' ' + fmt(fillRgb[2]) + ' rg');
            if (strokeRgb) ops.push('0.5 w ' + fmt(strokeRgb[0]) + ' ' + fmt(strokeRgb[1]) + ' ' + fmt(strokeRgb[2]) + ' RG');
            ops.push(fmt(xPt) + ' ' + fmt(yPt) + ' ' + fmt(wPt) + ' ' + fmt(hPt) + ' re ' + (fillRgb && strokeRgb ? 'B' : (fillRgb ? 'f' : 'S')));
            ops.push('Q');
        };
        const pushLine = function(x1, y1, x2, y2, rgb){
            const c = rgb || [0.75, 0.79, 0.85];
            ops.push('q 0.6 w ' + fmt(c[0]) + ' ' + fmt(c[1]) + ' ' + fmt(c[2]) + ' RG ' + fmt(x1) + ' ' + fmt(y1) + ' m ' + fmt(x2) + ' ' + fmt(y2) + ' l S Q');
        };

        const startPage = function(){
            if (ops.length > 0) pageStreams.push(ops);
            ops = [];
            y = pageH - margin;
            const compLine = [cfg && cfg.company, cfg && cfg.branch ? ('(' + cfg.branch + ')') : ''].filter(Boolean).join(' ');
            const title = (cfg && cfg.title) || 'Relatorio FWWebEx';
            const subtitle = (cfg && cfg.subtitle) || '';
            pushText(pdfClipStr(compLine || title, usableW * 0.66, basePt + 2.5, true), margin, y - 12, basePt + 2.5, true, [0.08, 0.14, 0.24]);
            let leftY = y - 24;
            if (compLine) {
                pushText(pdfClipStr(title, usableW * 0.66, basePt, false), margin, leftY, basePt, false, [0.25, 0.30, 0.38]);
                leftY -= 12;
            }
            if (subtitle) {
                pushText(pdfClipStr(subtitle, usableW * 0.66, basePt - 1, false), margin, leftY, basePt - 1, false, [0.38, 0.43, 0.50]);
                leftY -= 11;
            }
            const metaRight = [];
            if (cfg && cfg.reportCode) metaRight.push('Codigo: ' + cfg.reportCode);
            if (cfg && cfg.user) metaRight.push('Usuario: ' + cfg.user);
            metaRight.push('Orientacao: ' + (isPortrait ? 'Retrato' : 'Paisagem'));
            let my = y - 11;
            for (let m = 0; m < metaRight.length; m++) {
                pushText(pdfClipStr(metaRight[m], usableW * 0.33, 7.5, false), margin + usableW * 0.67, my, 7.5, false, [0.35, 0.40, 0.48], 'right', usableW * 0.33);
                my -= 10;
            }
            y = Math.min(leftY, my) - 4;
            pushLine(margin, y, pageW - margin, y, [0.22, 0.46, 0.78]);
            y -= 10;
        };

        startPage();

        // KPI / Summary cards
        const kpis = Array.isArray(cfg && cfg.summary) && cfg.summary.length > 0
            ? cfg.summary
            : (Array.isArray(cfg && cfg.kpis) ? cfg.kpis : []);
        if (kpis.length > 0) {
            const perRow = Math.min(4, kpis.length);
            const gap = 8;
            const cardW = (usableW - gap * (perRow - 1)) / perRow;
            const cardH = 34;
            for (let k = 0; k < kpis.length; k += perRow) {
                if (y - cardH < margin + 24) startPage();
                const slice = kpis.slice(k, k + perRow);
                for (let j = 0; j < slice.length; j++) {
                    const item = slice[j] || {};
                    const cx = margin + j * (cardW + gap);
                    const cy = y - cardH;
                    pushRect(cx, cy, cardW, cardH, [0.96, 0.975, 0.995], [0.80, 0.85, 0.92]);
                    pushText(pdfClipStr(item.label || item.title || '', cardW - 12, 7.5, false), cx + 6, cy + cardH - 11, 7.5, false, [0.36, 0.42, 0.50]);
                    pushText(pdfClipStr(item.value != null ? String(item.value) : '', cardW - 12, basePt + 1, true), cx + 6, cy + 9, basePt + 1, true, [0.08, 0.14, 0.24]);
                }
                y -= (cardH + 8);
            }
        }

        // Sections / Tables with dynamic word-wrap & uppercase-aware column width measurement
        const sections = Array.isArray(cfg && cfg.sections) ? cfg.sections : [];
        const fTxt = String(filterText || '').trim();
        for (let s = 0; s < sections.length; s++) {
            const sec = sections[s] || {};
            const cols = Array.isArray(sec.columns) ? sec.columns : [];
            const rawRows = Array.isArray(sec.rows) ? sec.rows : [];
            const rows = fTxt ? filterSectionRows(rawRows, fTxt) : rawRows;
            if (cols.length === 0 && rows.length === 0) continue;

            const secTitle = (sec.title || ('Secao ' + (s + 1))) + ' (' + rows.length + ')';
            const cellFont = Math.max(6.8, Math.min(8.5, basePt - 1));
            const lineH = cellFont + 2.8;
            const baseRowH = Math.max(14, lineH + 4.5);
            const headerH = Math.max(16, cellFont + 8);

            if (y - (headerH + baseRowH + 18) < margin + 20) startPage();
            pushText(pdfClipStr(secTitle, usableW, basePt, true), margin, y - 10, basePt, true, [0.10, 0.24, 0.46]);
            y -= 15;

            const colDefs = cols.map(function(c, idx){
                if (typeof c === 'string') return { label: c, key: idx, align: 'left' };
                return {
                    label: (c && (c.label || c.title || c.key)) || ('Col ' + (idx + 1)),
                    key: (c && c.key !== undefined) ? c.key : idx,
                    align: String((c && c.align) || 'left').toLowerCase()
                };
            });

            // Compute proportional column widths using uppercase-aware measurement
            const weights = colDefs.map(function(cd, ci){
                let w = Math.max(26, pdfMeasureWidth(cd.label, cellFont, true) + 10);
                const sampleMax = Math.min(rows.length, 30);
                for (let r = 0; r < sampleMax; r++) {
                    const row = rows[r];
                    const v = Array.isArray(row) ? row[ci] : (row && typeof row === 'object' ? row[cd.key] : '');
                    const measured = pdfMeasureWidth(v == null ? '' : String(v), cellFont, false) + 10;
                    w = Math.max(w, Math.min(220, measured));
                }
                return w;
            });
            const sumW = weights.reduce(function(a, b){ return a + b; }, 0) || 1;
            const colWidths = weights.map(function(w){ return (w / sumW) * usableW; });

            const drawTableHeader = function(){
                pushRect(margin, y - headerH, usableW, headerH, [0.90, 0.935, 0.98], [0.76, 0.82, 0.90]);
                let x = margin;
                for (let c = 0; c < colDefs.length; c++) {
                    const cw = colWidths[c];
                    pushText(pdfClipStr(colDefs[c].label, cw - 6, cellFont, true), x + 3, y - headerH + 4.5, cellFont, true, [0.12, 0.18, 0.28], colDefs[c].align, cw - 4);
                    x += cw;
                }
                y -= headerH;
            };

            drawTableHeader();

            for (let r = 0; r < rows.length; r++) {
                const row = rows[r];
                const wrappedCells = [];
                const cellAligns = [];
                let maxLinesInRow = 1;
                for (let c = 0; c < colDefs.length; c++) {
                    const cw = colWidths[c];
                    const rawVal = Array.isArray(row) ? row[c] : (row && typeof row === 'object' ? row[colDefs[c].key] : '');
                    const txtVal = decodeEntities(rawVal == null ? '' : String(rawVal)).replace(/\r?\n/g, ' ').trim();
                    let align = colDefs[c].align;
                    if (align === 'left' && (/^R\$\s*-?[\d.,]+$/.test(txtVal) || /^-?[\d.,]+\s*%$/.test(txtVal))) {
                        align = 'right';
                    }
                    const lines = pdfWrapLines(txtVal, cw - 6, cellFont, false, 5);
                    wrappedCells.push(lines);
                    cellAligns.push(align);
                    if (lines.length > maxLinesInRow) maxLinesInRow = lines.length;
                }
                const dynRowH = Math.max(baseRowH, maxLinesInRow * lineH + 4.5);

                if (y - dynRowH < margin + 18) {
                    startPage();
                    pushText(pdfClipStr(secTitle + ' (cont.)', usableW, basePt - 0.5, true), margin, y - 9, basePt - 0.5, true, [0.10, 0.24, 0.46]);
                    y -= 13;
                    drawTableHeader();
                }

                if (r % 2 === 1) {
                    pushRect(margin, y - dynRowH, usableW, dynRowH, [0.975, 0.982, 0.992], null);
                }
                pushLine(margin, y - dynRowH, pageW - margin, y - dynRowH, [0.90, 0.92, 0.95]);
                let x = margin;
                for (let c = 0; c < colDefs.length; c++) {
                    const cw = colWidths[c];
                    const lines = wrappedCells[c];
                    const align = cellAligns[c];
                    for (let li = 0; li < lines.length; li++) {
                        const lineY = y - 2.5 - cellFont - (li * lineH);
                        pushText(lines[li], x + 3, lineY, cellFont, false, [0.12, 0.14, 0.18], align, cw - 4);
                    }
                    x += cw;
                }
                y -= dynRowH;
            }
            y -= 10;
        }

        if (ops.length > 0) pageStreams.push(ops);
        const totalPages = pageStreams.length;

        // Add footer to each page
        for (let p = 0; p < totalPages; p++) {
            const pOps = pageStreams[p];
            pOps.push('q 0.4 w 0.82 0.85 0.90 RG ' + fmt(margin) + ' ' + fmt(margin - 6) + ' m ' + fmt(pageW - margin) + ' ' + fmt(margin - 6) + ' l S Q');
            pOps.push('0.40 0.45 0.52 rg BT /F1 7.50 Tf ' + fmt(margin) + ' ' + fmt(margin - 16) + ' Td (' + pdfEscText('FWWebEx Report') + ') Tj ET');
            const pLbl = 'Pag. ' + (p + 1) + ' / ' + totalPages;
            const pLblW = pdfMeasureWidth(pLbl, 7.5, false);
            pOps.push('0.40 0.45 0.52 rg BT /F1 7.50 Tf ' + fmt(pageW - margin - pLblW) + ' ' + fmt(margin - 16) + ' Td (' + pLbl + ') Tj ET');
        }

        // Assemble PDF 1.4 objects
        const objects = [];
        const pageObjNums = [];
        objects.push('1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n');
        objects.push('');
        objects.push('3 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /' + fontBase + ' /Encoding /WinAnsiEncoding >>\nendobj\n');
        objects.push('4 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /' + fontBold + ' /Encoding /WinAnsiEncoding >>\nendobj\n');

        for (let p = 0; p < totalPages; p++) {
            const pageNum = objects.length + 1;
            const contentNum = pageNum + 1;
            pageObjNums.push(pageNum + ' 0 R');
            const stream = pageStreams[p].join('\n');
            objects.push(pageNum + ' 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ' + fmt(pageW) + ' ' + fmt(pageH) + '] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ' + contentNum + ' 0 R >>\nendobj\n');
            objects.push(contentNum + ' 0 obj\n<< /Length ' + stream.length + ' >>\nstream\n' + stream + '\nendstream\nendobj\n');
        }
        objects[1] = '2 0 obj\n<< /Type /Pages /Kids [' + pageObjNums.join(' ') + '] /Count ' + totalPages + ' >>\nendobj\n';

        let body = '%PDF-1.4\n';
        const offsets = [0];
        for (let oi = 0; oi < objects.length; oi++) {
            offsets.push(body.length);
            body += objects[oi];
        }
        const xrefPos = body.length;
        body += 'xref\n0 ' + (objects.length + 1) + '\n';
        body += '0000000000 65535 f \n';
        for (let xi = 1; xi < offsets.length; xi++) {
            let off = String(offsets[xi]);
            while (off.length < 10) off = '0' + off;
            body += off + ' 00000 n \n';
        }
        body += 'trailer\n<< /Size ' + (objects.length + 1) + ' /Root 1 0 R >>\nstartxref\n' + xrefPos + '\n%%EOF';
        return pdfWinAnsiBytes(body);
    }
    function exportPdfOffline(id, cfg){
        const searchEl = document.getElementById(id + '_search');
        const filterText = searchEl ? searchEl.value : '';
        const fileName = ((cfg && cfg.reportFileName) || ('FWWebExReport_' + Date.now())) + '.pdf';
        const bytes = buildOfflinePdfBytes(cfg, filterText);
        const blob = new Blob([bytes], { type: 'application/pdf' });
        if (typeof URL !== 'undefined' && typeof URL.createObjectURL === 'function' && document && document.createElement) {
            const url = URL.createObjectURL(blob);
            objectURLs.push(url);
            setTimeout(function(){ try { URL.revokeObjectURL(url); } catch(_) {} }, 60000);
            const a = document.createElement('a');
            a.href = url;
            a.download = fileName;
            if (document.body) {
                document.body.appendChild(a);
                a.click();
                document.body.removeChild(a);
            }
        }
        showFeedback(id, true, 'PDF gerado: ' + fileName);
        return blob;
    }

    async function exportPdf(id){
        const inst = instances[id];
        const host = document.getElementById(id + '_host');
        if (!inst || !host) return;
        const cfg = inst.cfg;
        const useVector = shouldUseVectorPdf(cfg);
        setActionBusy(id, 'pdf', true, 'Gerando PDF...');
        showBusyProgress(id, 'Preparando PDF...', 12);
        await nextFrame();
        try {
            const libsReady = await ensurePdfLibs(!useVector);
            if (!libsReady) {
                const offlineBlob = exportPdfOffline(id, cfg);
                setActionBusy(id, 'pdf', false);
                return offlineBlob;
            }
            if (useVector) {
                const blob = await exportPdfVector(id, cfg);
                setActionBusy(id, 'pdf', false);
                return blob;
            }
        } catch (err) {
            try {
                const offlineBlob = exportPdfOffline(id, cfg);
                setActionBusy(id, 'pdf', false);
                return offlineBlob;
            } catch (_) {
                setActionBusy(id, 'pdf', false);
                showFeedback(id, false, 'Falha ao gerar PDF Blob; abrindo impress\u00e3o padr\u00e3o.');
                return printReport(id);
            }
        }
        const isPortrait = String(cfg.orientation || '').toUpperCase() === 'PORTRAIT';
        const pageW = isPortrait ? 210 : 297;
        const pageH = isPortrait ? 297 : 210;
        const margin = 10;
        const fileName = (cfg.reportFileName || ('FWWebExReport_' + Date.now())) + '.pdf';
        const iframe = document.createElement('iframe');
        iframe.style.cssText = 'position:fixed;left:-10000px;top:0;width:' + (isPortrait ? '794px' : '1122px') + ';height:10px;border:0;background:#fff;';
        iframe.srcdoc = buildPrintDocumentHtml(cfg, host.innerHTML);
        document.body.appendChild(iframe);
        await new Promise(function(resolve){ iframe.onload = resolve; setTimeout(resolve, 350); });
        try {
            const docH = Math.max(iframe.contentDocument.body.scrollHeight || 0, iframe.contentDocument.documentElement.scrollHeight || 0, 100);
            iframe.style.height = docH + 'px';
            const scale = docH > 6500 ? 1 : (docH > 3500 ? 1.5 : 2);
            const canvas = await window.html2canvas(iframe.contentDocument.body, { backgroundColor: '#ffffff', scale: scale, useCORS: false, height: docH, windowHeight: docH });
            const pdf = new window.jspdf.jsPDF({ orientation: isPortrait ? 'portrait' : 'landscape', unit: 'mm', format: 'a4', compress: true });
            const imgW = pageW - margin * 2;
            const imgH = (canvas.height * imgW) / canvas.width;
            const usableH = pageH - margin * 2 - 4;
            const imgData = canvas.toDataURL('image/png');
            if (imgH <= usableH * 1.08) {
                const fitScale = imgH > usableH ? (usableH / imgH) : 1;
                const drawW = imgW * fitScale;
                const drawH = imgH * fitScale;
                const drawX = margin + (imgW - drawW) / 2;
                pdf.addImage(imgData, 'PNG', drawX, margin, drawW, drawH);
            } else {
                let heightLeft = imgH;
                let pos = margin;
                pdf.addImage(imgData, 'PNG', margin, pos, imgW, imgH);
                heightLeft -= usableH;
                while (heightLeft > 4) {
                    pos = margin - (imgH - heightLeft);
                    pdf.addPage();
                    pdf.addImage(imgData, 'PNG', margin, pos, imgW, imgH);
                    heightLeft -= usableH;
                }
            }
            const totalPages = typeof pdf.getNumberOfPages === 'function' ? pdf.getNumberOfPages() : 1;
            for (let p = 1; p <= totalPages; p++) {
                pdf.setPage(p);
                pdf.setFillColor(255, 255, 255);
                pdf.rect(0, 0, pageW, margin, 'F');
                pdf.rect(0, pageH - margin - 4, pageW, margin + 4, 'F');
                pdf.setFontSize(8);
                pdf.setTextColor(90);
                pdf.text('P\u00e1g. ' + p + ' / ' + totalPages, pageW - margin, pageH - 4, { align: 'right' });
            }
            const blob = pdf.output('blob');
            const url = URL.createObjectURL(blob);
            objectURLs.push(url);
            setTimeout(function(){ try { URL.revokeObjectURL(url); } catch(_) {} }, 60000);
            const a = document.createElement('a');
            a.href = url;
            a.download = fileName;
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
            showFeedback(id, true, 'PDF gerado: ' + fileName);
        } catch (err) {
            showFeedback(id, false, 'Falha ao gerar PDF Blob; abrindo impress\u00e3o padr\u00e3o.');
            return printReport(id);
        } finally {
            setActionBusy(id, 'pdf', false);
            if (iframe.parentNode) iframe.parentNode.removeChild(iframe);
        }
    }
    function applyZoom(id, factor){
        const host = document.getElementById(id + '_host');
        if (!host) return;
        const z = Number(factor || 1);
        host.style.zoom = z === 1 ? '' : String(z);
    }
    function render(id){
        const inst = instances[id];
        const host = document.getElementById(id + '_host');
        const searchEl = document.getElementById(id + '_search');
        if (!inst || !host) return;
        host.innerHTML = buildReportMarkup(inst.cfg, searchEl ? searchEl.value : '');
        applyTypography(id);
        renderBarcode(inst.cfg);
    }
    function mount(cfg){
        if (!cfg || !cfg.id) return;
        instances[cfg.id] = { cfg: cfg };
        const searchEl = document.getElementById(cfg.id + '_search');
        const zoomEl = document.getElementById(cfg.id + '_zoom');
        const orientEl = document.getElementById(cfg.id + '_orient');
        const fontEl = document.getElementById(cfg.id + '_font');
        const fsizeEl = document.getElementById(cfg.id + '_fsize');
        const xlsxEl = document.getElementById(cfg.id + '_xlsx');
        const xlsxItemEl = document.getElementById(cfg.id + '_xlsx_item');
        const csvEl = document.getElementById(cfg.id + '_csv');
        const mdEl = document.getElementById(cfg.id + '_md');
    const carouselEl = document.getElementById(cfg.id + '_carousel');
    const carouselItemEl = document.getElementById(cfg.id + '_carousel_item');
    const carouselHtmlEl = document.getElementById(cfg.id + '_carousel_html');
        const printEl = document.getElementById(cfg.id + '_print');
        const pdfEl = document.getElementById(cfg.id + '_pdf');
        const pdfItemEl = document.getElementById(cfg.id + '_pdf_item');
        const syncEl = document.getElementById(cfg.id + '_sync');
        if (searchEl) searchEl.addEventListener('input', function(){ render(cfg.id); });
        if (zoomEl) zoomEl.addEventListener('change', function(){ applyZoom(cfg.id, zoomEl.value); });
        if (orientEl) orientEl.addEventListener('change', function(){ cfg.orientation = orientEl.value; render(cfg.id); });
        if (fontEl) fontEl.addEventListener('change', function(){ cfg.fontFamily = fontEl.value; applyTypography(cfg.id); });
        if (fsizeEl) fsizeEl.addEventListener('change', function(){ cfg.fontSize = fsizeEl.value; applyTypography(cfg.id); });
        if (xlsxEl) xlsxEl.addEventListener('click', function(){ exportXlsx(cfg.id); });
        if (xlsxItemEl) xlsxItemEl.addEventListener('click', function(){ exportXlsx(cfg.id); });
        if (csvEl) csvEl.addEventListener('click', function(){ exportCsv(cfg.id); });
        if (mdEl) mdEl.addEventListener('click', function(){ exportMarkdown(cfg.id); });
    if (carouselEl) carouselEl.addEventListener('click', function(){ openCarousel(cfg.id); });
    if (carouselItemEl) carouselItemEl.addEventListener('click', function(){ openCarousel(cfg.id); });
    if (carouselHtmlEl) carouselHtmlEl.addEventListener('click', function(){ exportCarouselHtml(cfg.id); });
        if (printEl) printEl.addEventListener('click', function(){ printReport(cfg.id); });
        if (pdfEl) pdfEl.addEventListener('click', function(){ exportPdf(cfg.id); });
        if (pdfItemEl) pdfItemEl.addEventListener('click', function(){ exportPdf(cfg.id); });
        if (syncEl) syncEl.addEventListener('click', function(){
            sendAction(cfg.id, 'LOG_PRINT', { reportCode: cfg.reportCode, reportFileName: cfg.reportFileName }).then(function(r){
                if (r && r.message) showFeedback(cfg.id, !!r.ok, r.message);
                const targets = (r && Array.isArray(r.reloadTargets) ? r.reloadTargets : cfg.reloadTargets) || [];
                if (targets.length && window.FWWebEx && window.FWWebEx.Browse && typeof window.FWWebEx.Browse.reloadTargets === 'function') {
                    window.FWWebEx.Browse.reloadTargets(targets);
                }
            });
        });
        render(cfg.id);
    }

function resolveCarouselCfg(idOrCfg){
    if (idOrCfg && typeof idOrCfg === 'object') return idOrCfg;
    const inst = instances[idOrCfg];
    return inst ? inst.cfg : null;
}
function buildCarouselSlides(idOrCfg, query){
    const cfg = resolveCarouselCfg(idOrCfg);
    if (!cfg) return [];
    if (Array.isArray(cfg.carouselSlides) && cfg.carouselSlides.length) {
        return cfg.carouselSlides;
    }
    const q = query != null ? query : ((cfg.id && document.getElementById(cfg.id + '_search')) ? document.getElementById(cfg.id + '_search').value : '');
    const slides = [];
    const title = decodeEntities(cfg.title || 'Relat\u00f3rio Executivo');
    const sub = decodeEntities(cfg.subtitle || '');
    const summary = Array.isArray(cfg.summary) ? cfg.summary : (Array.isArray(cfg.summaryItems) ? cfg.summaryItems : []);
    if (summary.length) {
        const kpiCards = summary.map(function(s){
            const c = esc(s.color || 'primary');
            const colorCss = /^#|^rgb|^var\(/i.test(c) ? c : ('var(--bs-' + c + ', #3b82f6)');
            return '<div class="fwwebex-dash-carousel-kpi">' +
                '<div class="fwwebex-dash-kpi-accent" style="background:' + colorCss + '"></div>' +
                '<div class="fwwebex-dash-carousel-kpi-body">' +
                    '<div class="fwwebex-dash-w-title-kpi">' + esc(s.label) + '</div>' +
                    '<div class="fwwebex-dash-kpi-val mt-2" style="color:' + colorCss + ';font-size:1.85rem;">' + esc(s.value) + '</div>' +
                '</div></div>';
        }).join('');
        slides.push({
            id: 'rpt_slide_summary',
            kind: 'KPI',
            title: title,
            subtitle: sub,
            html: '<div class="mb-2"><span class="badge text-bg-primary">Resumo Executivo</span></div>' +
                '<h3 class="fw-bold mb-1">' + esc(title) + '</h3>' +
                (sub ? '<div class="small text-body-secondary">' + esc(sub) + '</div>' : '') +
                '<div class="fwwebex-dash-carousel-kpis">' + kpiCards + '</div>'
        });
    }
    (Array.isArray(cfg.sections) ? cfg.sections : []).forEach(function(sec, idx){
        const cols = Array.isArray(sec.columns) ? sec.columns : [];
        const rows = filterSectionRows(sec.rows, q);
        const limited = rows.slice(0, 15);
        const ths = cols.map(function(c){
            const cls = (c && c.align === 'right') ? 'text-end' : ((c && c.align === 'center') ? 'text-center' : 'text-start');
            return '<th class="' + cls + '">' + esc(c && c.title || c) + '</th>';
        }).join('');
        const tblHtml = '<div class="table-responsive mt-3"><table class="fwwebex-dash-tbl"><thead><tr>' + ths + '</tr></thead><tbody>' +
            buildRowsAndTotals(sec, limited) + '</tbody></table></div>' +
            (rows.length > limited.length ? '<div class="small text-body-secondary mt-2">Exibindo ' + limited.length + ' de ' + rows.length + ' registros nesta se\u00e7\u00e3o.</div>' : '');
        const body = sec.chartSvg
            ? ('<div class="fwwebex-dash-carousel-split"><div>' + sec.chartSvg + '</div><div>' + tblHtml + '</div></div>')
            : tblHtml;
        slides.push({
            id: 'rpt_slide_sec_' + idx,
            kind: sec.chartSvg ? 'CHART' : 'SECTION',
            title: decodeEntities(sec.title || ('Se\u00e7\u00e3o ' + (idx + 1))),
            subtitle: sub,
            html: '<div class="d-flex justify-content-between align-items-baseline mb-1">' +
                '<h4 class="fw-bold mb-0">' + esc(sec.title || ('Se\u00e7\u00e3o ' + (idx + 1))) + '</h4>' +
                '<span class="badge text-bg-secondary">' + rows.length + ' registros</span></div>' +
                (sub ? '<div class="small text-body-secondary">' + esc(sub) + '</div>' : '') + body
        });
    });
    return slides;
}
function buildCarouselHtml(idOrCfg){
    const cfg = resolveCarouselCfg(idOrCfg);
    if (!cfg) return '';
    const slides = buildCarouselSlides(cfg);
    if (!slides.length) return '';
    const title = decodeEntities(cfg.title || 'Apresenta\u00e7\u00e3o Executiva');
    const slidesMarkup = slides.map(function(sl, i){
        return '<section class="slide' + (i === 0 ? ' active' : '') + '" data-slide="' + i + '">' + sl.html + '</section>';
    }).join('');
    const dotsMarkup = slides.map(function(_, i){
        return '<button type="button" class="dot' + (i === 0 ? ' active' : '') + '" data-dot="' + i + '" aria-label="Slide ' + (i + 1) + '"></button>';
    }).join('');
    return '<!DOCTYPE html><html lang="pt-BR" data-theme="dark"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1">' +
        '<title>' + esc(title) + ' - Apresenta\u00e7\u00e3o Executiva</title><style>' +
        ':root{--bg:#0f172a;--card:#1e293b;--card2:#0f172a;--fg:#f1f5f9;--muted:#94a3b8;--bd:rgba(148,163,184,.25);--bs-body-bg:#1e293b;--bs-tertiary-bg:#0f172a;--bs-body-color:#f1f5f9;--bs-secondary-color:#94a3b8;--bs-border-color:rgba(148,163,184,.25);--bs-primary:#3b82f6;--bs-success:#10b981;--bs-info:#06b6d4;--bs-warning:#f59e0b;}' +
        '[data-theme="light"]{--bg:#f1f5f9;--card:#ffffff;--card2:#f8fafc;--fg:#0f172a;--muted:#475569;--bd:#cbd5e1;--bs-body-bg:#ffffff;--bs-tertiary-bg:#f8fafc;--bs-body-color:#0f172a;--bs-secondary-color:#475569;--bs-border-color:#cbd5e1;}' +
        '*{box-sizing:border-box;}body{margin:0;min-height:100vh;display:flex;flex-direction:column;background:var(--bg);color:var(--fg);font-family:system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;}' +
        '.topbar{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:12px 24px;border-bottom:1px solid var(--bd);background:var(--card);}' +
        '.topbar-title{font-weight:700;font-size:15px;}.topbar-tools{display:flex;align-items:center;gap:8px;}' +
        '.btn{background:var(--card2);color:var(--fg);border:1px solid var(--bd);border-radius:8px;padding:6px 12px;font-size:13px;cursor:pointer;font-weight:500;}' +
        '.btn:hover{border-color:var(--bs-primary);color:var(--bs-primary);}.btn.on{background:var(--bs-primary);border-color:var(--bs-primary);color:#fff;}' +
        '.stage{flex:1;display:flex;align-items:center;justify-content:center;padding:24px 72px;position:relative;}' +
        '.slide{display:none;width:100%;max-width:1160px;background:var(--card);border:1px solid var(--bd);border-radius:16px;padding:28px 32px;box-shadow:0 20px 50px rgba(0,0,0,.28);}' +
        '.slide.active{display:block;animation:fadeIn .25s ease;}@keyframes fadeIn{from{opacity:0;transform:translateY(6px);}to{opacity:1;transform:none;}}' +
        '.nav{position:absolute;top:50%;transform:translateY(-50%);width:42px;height:42px;border-radius:50%;border:1px solid var(--bd);background:var(--card);color:var(--fg);font-size:20px;cursor:pointer;}' +
        '.nav:hover{background:var(--bs-primary);border-color:var(--bs-primary);color:#fff;}.nav.prev{left:16px;}.nav.next{right:16px;}' +
        '.dots{display:flex;justify-content:center;gap:8px;padding:14px;border-top:1px solid var(--bd);}' +
        '.dot{width:10px;height:10px;border-radius:999px;border:0;background:var(--muted);opacity:.4;cursor:pointer;padding:0;transition:all .18s;}' +
        '.dot.active{width:28px;background:var(--bs-primary);opacity:1;}' +
        '.badge{display:inline-block;padding:3px 10px;border-radius:999px;font-size:12px;font-weight:600;background:rgba(59,130,246,.18);color:var(--bs-primary);}' +
        '.fw-bold{font-weight:700;}.fw-semibold{font-weight:600;}.small{font-size:13px;}.text-body-secondary{color:var(--muted);}.mb-0{margin-bottom:0;}.mb-1{margin-bottom:4px;}.mb-2{margin-bottom:8px;}.mt-2{margin-top:8px;}.mt-3{margin-top:14px;}.me-2{margin-right:8px;}.text-end{text-align:right;}.text-center{text-align:center;}.d-flex{display:flex;}.justify-content-between{justify-content:space-between;}.align-items-baseline{align-items:baseline;}' +
        '.fwwebex-dash-carousel-kpis{display:grid;grid-template-columns:repeat(auto-fit,minmax(210px,1fr));gap:16px;margin-top:18px;}' +
        '.fwwebex-dash-carousel-kpi{background:var(--card2);border:1px solid var(--bd);border-radius:12px;overflow:hidden;}.fwwebex-dash-kpi-accent{height:3px;width:100%;}.fwwebex-dash-carousel-kpi-body{padding:16px 18px;}' +
        '.fwwebex-dash-w-title-kpi{text-transform:uppercase;font-size:12px;letter-spacing:.05em;color:var(--muted);font-weight:600;}.fwwebex-dash-kpi-val{font-weight:700;font-variant-numeric:tabular-nums;}.fwwebex-dash-kpi-sub{font-size:12px;color:var(--muted);margin-top:4px;}' +
        '.fwwebex-dash-carousel-split{display:grid;grid-template-columns:minmax(0,1.35fr) minmax(260px,1fr);gap:24px;align-items:center;margin-top:16px;}' +
        '.fwwebex-dash-svg{width:100%;height:auto;display:block;overflow:visible;}.fwwebex-dash-donut-wrap{display:flex;align-items:center;justify-content:center;gap:18px;flex-wrap:wrap;}.fwwebex-dash-legend{display:flex;flex-direction:column;gap:6px;font-size:13px;flex:1;min-width:150px;}.fwwebex-dash-leg-item{display:flex;justify-content:space-between;gap:8px;}.fwwebex-dash-leg-left{display:inline-flex;align-items:center;gap:6px;}.fwwebex-dash-leg-dot{width:9px;height:9px;border-radius:50%;flex-shrink:0;}' +
        '.fwwebex-dash-tbl{width:100%;font-size:13px;border-collapse:collapse;}.fwwebex-dash-tbl th,.fwwebex-dash-tbl td{padding:7px 10px;border-bottom:1px solid var(--bd);}.fwwebex-dash-tbl th{font-size:11px;text-transform:uppercase;color:var(--muted);text-align:left;}.fwwebex-report-totals td{font-weight:700;background:var(--card2);}' +
        '.fwwebex-dash-tree{display:flex;flex-direction:column;gap:8px;}.fwwebex-dash-tree-node{border:1px solid var(--bd);border-radius:10px;background:var(--card2);}.fwwebex-dash-tree-row{display:flex;justify-content:space-between;align-items:center;padding:10px 14px;gap:12px;}.fwwebex-dash-tree-left,.fwwebex-dash-tree-right{display:flex;align-items:center;gap:10px;}.fwwebex-dash-tree-bar{width:80px;height:6px;border-radius:999px;background:rgba(148,163,184,.25);overflow:hidden;}.fwwebex-dash-tree-bar>span{display:block;height:100%;background:var(--bs-primary);}.fwwebex-dash-tree-val{font-weight:700;min-width:120px;text-align:right;font-variant-numeric:tabular-nums;}.fwwebex-dash-tree-summary{display:flex;justify-content:space-between;padding:10px 14px;margin-top:8px;border-radius:10px;border:1px solid var(--bd);background:var(--card2);font-weight:700;}' +
        '@media(max-width:860px){.fwwebex-dash-carousel-split{grid-template-columns:1fr;}.stage{padding:16px;}}' +
        '@media print{.topbar,.nav,.dots{display:none!important;}.slide{display:block!important;box-shadow:none;page-break-after:always;margin:0 auto 20px;}}' +
        '</style></head><body>' +
        '<div class="topbar"><div class="topbar-title">' + esc(title) + '</div><div class="topbar-tools">' +
        '<span id="cnt" class="small text-body-secondary">1 / ' + slides.length + '</span>' +
        '<button id="btnAuto" type="button" class="btn">Auto-play (6s)</button>' +
        '<button id="btnTheme" type="button" class="btn">Tema</button>' +
        '<button type="button" class="btn" onclick="window.print()">Imprimir</button>' +
        '</div></div>' +
        '<div class="stage"><button id="btnPrev" type="button" class="nav prev" aria-label="Anterior">&#8249;</button>' +
        slidesMarkup +
        '<button id="btnNext" type="button" class="nav next" aria-label="Proximo">&#8250;</button></div>' +
        '<div class="dots">' + dotsMarkup + '</div>' +
        '<script>(function(){var idx=0,slides=document.querySelectorAll(".slide"),dots=document.querySelectorAll(".dot"),cnt=document.getElementById("cnt"),btnA=document.getElementById("btnAuto"),tmr=null;' +
        'function go(n){if(!slides.length)return;idx=(n+slides.length)%slides.length;slides.forEach(function(s,i){s.classList.toggle("active",i===idx);});dots.forEach(function(d,i){d.classList.toggle("active",i===idx);});if(cnt)cnt.textContent=(idx+1)+" / "+slides.length;}' +
        'function toggleAuto(){if(tmr){clearInterval(tmr);tmr=null;btnA.classList.remove("on");btnA.textContent="Auto-play (6s)";}else{tmr=setInterval(function(){go(idx+1);},6000);btnA.classList.add("on");btnA.textContent="Pausar";}}' +
        'document.getElementById("btnPrev").onclick=function(){go(idx-1);};document.getElementById("btnNext").onclick=function(){go(idx+1);};' +
        'btnA.onclick=toggleAuto;document.getElementById("btnTheme").onclick=function(){var h=document.documentElement;h.setAttribute("data-theme",h.getAttribute("data-theme")==="light"?"dark":"light");};' +
        'dots.forEach(function(d){d.onclick=function(){go(Number(d.getAttribute("data-dot")));};});' +
        'document.addEventListener("keydown",function(e){if(e.key==="ArrowRight")go(idx+1);else if(e.key==="ArrowLeft")go(idx-1);else if(e.key===" "){e.preventDefault();toggleAuto();}});' +
        '})();<\/script></body></html>';
}
function exportCarouselHtml(idOrCfg){
    const cfg = resolveCarouselCfg(idOrCfg);
    if (!cfg) return '';
    const html = buildCarouselHtml(cfg);
    if (!html) return '';
    if (typeof Blob === 'function' && typeof URL !== 'undefined' && typeof URL.createObjectURL === 'function' && document.createElement) {
        const baseName = cfg.reportFileName || ('FWWebEx_Carrossel_' + (cfg.id || Date.now()));
        const fileName = baseName.replace(/\.html$/i, '') + '_Carrossel.html';
        const blob = new Blob([html], { type: 'text/html;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        objectURLs.push(url);
        setTimeout(function(){ try { URL.revokeObjectURL(url); } catch(_) {} }, 60000);
        const a = document.createElement('a');
        a.href = url;
        a.download = fileName;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        if (cfg.id) showFeedback(cfg.id, true, 'Carrossel exportado: ' + fileName);
    }
    return html;
}
function openCarousel(idOrCfg){
    const cfg = resolveCarouselCfg(idOrCfg);
    if (!cfg || !document || !document.body) return false;
    ensureQuickReportStyle();
    const slides = buildCarouselSlides(cfg);
    if (!slides.length) return false;

    let overlay = document.getElementById('fwwebex_rpt_carousel_overlay');
    if (overlay) overlay.remove();

    overlay = document.createElement('div');
    overlay.id = 'fwwebex_rpt_carousel_overlay';
    overlay.className = 'fwwebex-rpt-carousel-overlay';
    let cur = 0;
    let autoTimer = null;

    const closeOverlay = function(){
        if (autoTimer) { clearInterval(autoTimer); autoTimer = null; }
        document.removeEventListener('keydown', onKey);
        if (overlay && overlay.parentNode) overlay.parentNode.removeChild(overlay);
    };
    const renderSlide = function(){
        const sl = slides[cur];
        const dots = slides.map(function(_, i){
            return '<button type="button" class="fwwebex-rpt-carousel-dot' + (i === cur ? ' active' : '') + '" data-rc-dot="' + i + '" aria-label="Slide ' + (i + 1) + '"></button>';
        }).join('');
        overlay.innerHTML = '<div class="fwwebex-rpt-carousel-top">' +
            '<div><strong>' + esc(decodeEntities(cfg.title || 'Apresenta\u00e7\u00e3o Executiva')) + '</strong> <span class="small opacity-75 ms-2">' + (cur + 1) + ' / ' + slides.length + '</span></div>' +
            '<div class="d-flex align-items-center gap-2">' +
                '<button type="button" class="btn btn-sm ' + (autoTimer ? 'btn-primary' : 'btn-outline-light') + '" data-rc-auto="1">' + (autoTimer ? 'Pausar' : 'Auto-play (6s)') + '</button>' +
                '<button type="button" class="btn btn-sm btn-outline-light" data-rc-export="1">Exportar .html</button>' +
                '<button type="button" class="btn-close btn-close-white ms-2" aria-label="Fechar" title="Fechar" data-rc-close="1"></button>' +
            '</div></div>' +
            '<div class="fwwebex-rpt-carousel-stage">' +
                '<button type="button" class="fwwebex-rpt-carousel-nav prev" aria-label="Anterior" data-rc-prev="1">&#8249;</button>' +
                '<div class="fwwebex-rpt-carousel-slide">' + sl.html + '</div>' +
                '<button type="button" class="fwwebex-rpt-carousel-nav next" aria-label="Proximo" data-rc-next="1">&#8250;</button>' +
            '</div>' +
            '<div class="fwwebex-rpt-carousel-foot">' + dots + '</div>';
    };
    const go = function(n){ cur = (n + slides.length) % slides.length; renderSlide(); };
    const toggleAuto = function(){
        if (autoTimer) { clearInterval(autoTimer); autoTimer = null; }
        else { autoTimer = setInterval(function(){ go(cur + 1); }, 6000); }
        renderSlide();
    };
    const onKey = function(ev){
        if (ev.key === 'Escape') closeOverlay();
        else if (ev.key === 'ArrowRight') go(cur + 1);
        else if (ev.key === 'ArrowLeft') go(cur - 1);
        else if (ev.key === ' ') { ev.preventDefault(); toggleAuto(); }
    };
    overlay.addEventListener('click', function(ev){
        const t = ev.target;
        if (!t || !t.closest) return;
        if (t.closest('[data-rc-close]')) { closeOverlay(); return; }
        if (t.closest('[data-rc-prev]')) { go(cur - 1); return; }
        if (t.closest('[data-rc-next]')) { go(cur + 1); return; }
        if (t.closest('[data-rc-auto]')) { toggleAuto(); return; }
        if (t.closest('[data-rc-export]')) { exportCarouselHtml(cfg); return; }
        const d = t.closest('[data-rc-dot]');
        if (d) go(Number(d.getAttribute('data-rc-dot') || 0));
    });
    document.addEventListener('keydown', onKey);
    document.body.appendChild(overlay);
    renderSlide();
    return true;
}

function exportDirect(cfg, mode){
        if (!cfg || !cfg.id) return false;
        const m = String(mode || 'preview').toLowerCase();
        if (m === 'carousel') { instances[cfg.id] = { cfg: cfg }; return openCarousel(cfg); }
    if (m === 'carousel-html') { instances[cfg.id] = { cfg: cfg }; return !!exportCarouselHtml(cfg); }
    if (m === 'xlsx' || m === 'csv' || m === 'md') {
            instances[cfg.id] = { cfg: cfg };
            if (m === 'xlsx') { exportXlsx(cfg.id); return true; }
            if (m === 'csv') { exportCsv(cfg.id); return true; }
            if (m === 'md') { exportMarkdown(cfg.id); return true; }
        }
        const ok = openQuickReport(cfg);
        if (ok && m === 'print') {
            setTimeout(function(){ printReport(cfg.id); }, 150);
        } else if (ok && m === 'pdf') {
            setTimeout(function(){ exportPdf(cfg.id); }, 150);
        }
        return ok;
    }
    return { mount, render, filterSectionRows, buildReportMarkup, sendAction, printReport, exportPdf, exportPdfVector, buildOfflinePdfBytes, exportPdfOffline, shouldUseVectorPdf, exportCsv, buildXlsxBytes, exportXlsx, buildMarkdown, exportMarkdown, openQuickReport, exportDirect, buildCarouselSlides, buildCarouselHtml, exportCarouselHtml, openCarousel, applyZoom, decodeEntities, applyTypography, buildPrintDocumentHtml, setPdfAssetUrls, ensurePdfLibs };
})();
