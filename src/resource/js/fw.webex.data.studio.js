/*
  FWWebEx.DataStudio - Fase 19.6
  Analise Instantanea, Auto-Schema, Modo Real vs Homologacao (Anonimizacao),
  Conversao Multi-Formato e Auto-Dashboard + Relatorio + Carrossel + Gerador TL++.
*/
(function (global) {
    'use strict';
    const root = global.FWWebEx = global.FWWebEx || {};

    function esc(v) {
        return String(v == null ? '' : v)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#39;');
    }

    function notify(type, title, detail) {
        try {
            if (root.MessageCenter && typeof root.MessageCenter.push === 'function') {
                const mcType = type === 'error' ? 'danger' : (type || 'info');
                root.MessageCenter.push({
                    type: mcType,
                    message: String(title || 'DataStudio') + (detail ? ': ' + String(detail) : ''),
                    source: 'WebExDataStudio'
                });
            }
        } catch (e) {}
    }

    function sendTWebChannel(op, payload) {
        return new Promise(function (resolve, reject) {
            if (!root.TWebChannel || typeof root.TWebChannel.send !== 'function') {
                reject(new Error('FWWebEx.TWebChannel indisponivel.'));
                return;
            }
            const reqId = 'ds_' + Date.now() + '_' + Math.random().toString(36).slice(2, 7);
            let done = false;
            const timer = setTimeout(function () {
                if (done) return;
                done = true;
                reject(new Error('Timeout na comunicacao com Protheus (' + op + ').'));
            }, 30000);

            const off = root.TWebChannel.onAdvplToJs(function (evt, raw) {
                if (evt !== 'FWWEBEX_DATASTUDIO_ACTION_RESULT') return false;
                let data = raw;
                try { if (typeof raw === 'string') data = JSON.parse(raw); } catch (e) {}
                if (!data || (data.reqId && data.reqId !== reqId)) return false;
                if (done) return true;
                done = true;
                clearTimeout(timer);
                if (typeof off === 'function') off();
                resolve(data);
                return true;
            });

            const body = Object.assign({}, payload || {}, { op: op, reqId: reqId });
            root.TWebChannel.send('FWWEBEX_DATASTUDIO_ACTION', JSON.stringify(body)).catch(function (err) {
                if (done) return;
                done = true;
                clearTimeout(timer);
                if (typeof off === 'function') off();
                reject(err);
            });
        });
    }

    function parseNum(v) {
        if (typeof v === 'number' && !isNaN(v)) return v;
        let s = String(v == null ? '' : v).trim();
        if (!s) return NaN;
        if (/^-?\d{1,3}(\.\d{3})*,\d+$/.test(s)) s = s.replace(/\./g, '').replace(',', '.');
        else if (/^-?\d+,\d+$/.test(s)) s = s.replace(',', '.');
        else if (/^-?\d{1,3}(,\d{3})*\.\d+$/.test(s)) s = s.replace(/,/g, '');
        if (!/^-?\d+(\.\d+)?$/.test(s)) return NaN;
        return Number(s);
    }

    function isDateLike(v) {
        const s = String(v == null ? '' : v).trim();
        return /^\d{4}-\d{2}-\d{2}/.test(s) || /^\d{2}\/\d{2}\/\d{4}$/.test(s);
    }

    // 1) Auto-Schema: classifica colunas em metric | dimension | date | key
    function inferSchema(columns, rows) {
        const cols = Array.isArray(columns) ? columns : [];
        const list = Array.isArray(rows) ? rows : [];
        const n = list.length || 1;
        return cols.map(function (col) {
            let numCount = 0;
            let dateCount = 0;
            let nonEmpty = 0;
            const distinct = new Set();
            let sample = '';
            for (let i = 0; i < list.length; i++) {
                const raw = list[i] ? list[i][col] : null;
                if (raw == null || String(raw).trim() === '') continue;
                const s = String(raw).trim();
                if (!sample) sample = s;
                nonEmpty++;
                distinct.add(s);
                if (!isNaN(parseNum(raw))) numCount++;
                else if (isDateLike(s)) dateCount++;
            }
            const colU = String(col).toUpperCase();
            let role = 'dimension';
            let agg = 'COUNT';
            if (nonEmpty > 0 && numCount / nonEmpty >= 0.75) {
                if (/^(ITEM|ID|SEQ|COD|NUM)$/.test(colU) && distinct.size === nonEmpty && n > 3) {
                    role = 'key';
                    agg = 'COUNT';
                } else {
                    role = 'metric';
                    agg = /FATOR|MEDIA|AVG|TAXA|PERC/.test(colU) ? 'AVG' : 'SUM';
                }
            } else if (nonEmpty > 0 && dateCount / nonEmpty >= 0.75) {
                role = 'date';
                agg = 'COUNT';
            } else if (distinct.size >= n * 0.85 && n >= 5) {
                role = /MODULO|CATEG|TIPO|COMPLEX|STATUS|OPERAD|GRUPO|FILIAL/.test(colU) ? 'dimension' : 'key';
            }
            return {
                name: col,
                role: role,
                agg: agg,
                enabled: distinct.size > 0 && (role !== 'key' || /CHAMADO|CODIGO|PEDIDO|ID/.test(colU)),
                distinctCount: distinct.size,
                sample: sample.slice(0, 36)
            };
        });
    }

    // 2) Anonimizacao para Modo Homologacao (preserva estrutura e distribuicao)
    function anonymizeRows(columns, rows, schema) {
        const cols = Array.isArray(columns) ? columns : [];
        const list = Array.isArray(rows) ? rows : [];
        const schMap = {};
        (schema || []).forEach(function (s) { schMap[s.name] = s; });

        const dimMaps = {};
        const letters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';

        return list.map(function (row, idx) {
            const out = {};
            cols.forEach(function (col) {
                const val = row ? row[col] : '';
                const info = schMap[col] || { role: 'dimension' };
                if (val == null || String(val).trim() === '') {
                    out[col] = val;
                    return;
                }
                if (info.role === 'metric') {
                    const num = parseNum(val);
                    if (!isNaN(num)) {
                        const factor = 0.85 + ((idx * 7) % 31) / 100;
                        out[col] = Math.round(num * factor * 100) / 100;
                    } else {
                        out[col] = val;
                    }
                } else if (info.role === 'date') {
                    out[col] = '2026-11-' + String((idx % 28) + 1).padStart(2, '0');
                } else if (info.role === 'key') {
                    out[col] = 'HOM-' + String(9001 + idx);
                } else {
                    if (!dimMaps[col]) dimMaps[col] = new Map();
                    const k = String(val);
                    if (!dimMaps[col].has(k)) {
                        const pos = dimMaps[col].size;
                        const tag = pos < letters.length ? letters[pos] : 'G' + (pos + 1);
                        dimMaps[col].set(k, col.slice(0, 4).toUpperCase() + ' ' + tag);
                    }
                    out[col] = dimMaps[col].get(k);
                }
            });
            return out;
        });
    }

    function scoreMetricDefault(s) {
        const u = String((s && s.name) || '').toUpperCase();
        let sc = 0;
        if (/SALAR|REMUN|PROVENT|LIQ|BRUT|VALOR|VLR|TOTAL|PRECO|CUSTO|SALDO|FATUR|RECEIT|DESPES|LUCRO|MARGEM/.test(u)) sc += 100;
        else if (/QTD|QUANT|QTDE|PESO|VOLUM|COMIS|DESC|ACRES|IMPOST|ICMS|IPI|PIS|COFINS|IRRF|INSS|FGTS/.test(u)) sc += 50;
        if (/(^|_)(PERC|PERFGTS|HRSMES|HRSEMAN|HRSDIA|FATOR|INDICE|VERSAO|SEQ|ITEM|ORDEM|NIVEL|TAMANHO|DECIMAL|ANO|MES|DIA)$/.test(u)) sc -= 35;
        if (s && typeof s.nonEmptyPct === 'number') sc += Math.round(s.nonEmptyPct * 0.25);
        if (s && s.distinctCount > 1) sc += 15;
        else if (s && s.distinctCount <= 1) sc -= 25;
        return sc;
    }

    function scoreDimDefault(s) {
        const u = String((s && s.name) || '').toUpperCase();
        const dist = Number((s && s.distinctCount) || 0);
        const pct = (s && typeof s.nonEmptyPct === 'number') ? s.nonEmptyPct : 100;
        let sc = 0;
        if (dist <= 1) sc -= 100;
        else if (dist >= 2 && dist <= 15) sc += 35;
        else if (dist <= 40) sc += 15;
        else if (dist > 60) sc -= 25;
        if (pct < 20) sc -= 80;
        else if (pct < 50) sc -= 25;
        else sc += Math.round(pct * 0.2);
        if (/(^|_)(FILIAL|SITFOLH|SITUAC|STATUS|FASE|ETAPA|CC|CUSTO|CODFUNC|FUNC|CARGO|DEPTO|SETOR|AREA|SEXO|CATFUNC|TIPO|GRUPO|CATEG|CLASSE|UF|EST|MUN|CIDADE|LOJA|VEND|REGIAO|CANAL|ORIGEM|MODULO)$/.test(u)) sc += 90;
        if (/ALTNASC|BRNASEX|EMAIL|FONE|TEL|OBS|MEMO|BITMAP|FOTO|SENHA|HASH|TOKEN|UUID|GUID|RECNO|USERLG|USERGI|USERGA/.test(u)) sc -= 75;
        return sc;
    }

    function resolveDashMask(maskCode) {
        const m = String(maskCode || '').toUpperCase();
        if (m === 'R$' || m === 'BRL') return '@E R$ 999,999.99';
        if (m === '%' || m === 'PCT') return '@E 999.99%';
        if (m === 'INT') return '@E 999,999';
        if (m && m.indexOf('@') === 0) return m;
        return '@E 999,999.99';
    }

    // 3) Monta configuracao nativa para FWWebEx.Dashboard.mount(cfg)
    function buildDashboardConfig(opts) {
        const o = opts || {};
        const id = o.id || 'fwwebex_studio_dash';
        const title = o.title || 'Painel Analitico Automatico';
        const rows = Array.isArray(o.rows) ? o.rows : [];
        const schema = Array.isArray(o.schema) ? o.schema : inferSchema(o.columns || [], rows);
        const active = schema.filter(function (s) { return s.enabled !== false; });
        const schemaByName = {};
        schema.forEach(function (s) { if (s && s.name) schemaByName[s.name] = s; });

        const biCfg = (o.biConfig && typeof o.biConfig === 'object') ? o.biConfig : null;
        const keys = active.filter(function (s) { return s.role === 'key'; });

        let selectedMetrics;
        if (biCfg && Array.isArray(biCfg.metrics)) {
            selectedMetrics = biCfg.metrics
                .filter(function (m) { return m && m.field && schemaByName[m.field]; })
                .map(function (m) {
                    const sc = schemaByName[m.field];
                    return {
                        name: m.field,
                        label: m.label || (sc.title ? (sc.title + ' (' + m.field + ')') : m.field),
                        agg: m.agg || sc.agg || 'SUM',
                        mask: resolveDashMask(m.mask || sc.mask)
                    };
                });
        } else {
            selectedMetrics = active.filter(function (s) { return s.role === 'metric'; })
                .slice(0)
                .sort(function (a, b) { return scoreMetricDefault(b) - scoreMetricDefault(a); })
                .slice(0, 3)
                .map(function (m) {
                    return {
                        name: m.name,
                        label: m.title ? (m.title + ' (' + m.name + ')') : m.name,
                        agg: m.agg || 'SUM',
                        mask: resolveDashMask(m.mask)
                    };
                });
        }

        let selectedDims;
        if (biCfg && Array.isArray(biCfg.dimensions)) {
            selectedDims = biCfg.dimensions
                .filter(function (f) { return f && schemaByName[f]; })
                .map(function (f) { return schemaByName[f]; });
        } else {
            selectedDims = active.filter(function (s) { return s.role === 'dimension' && s.distinctCount > 0; })
                .slice(0)
                .sort(function (a, b) {
                    const diff = scoreDimDefault(b) - scoreDimDefault(a);
                    if (diff !== 0) return diff;
                    return a.distinctCount - b.distinctCount;
                })
                .slice(0, 3);
        }

        let selectedFilters;
        if (biCfg && Array.isArray(biCfg.filters)) {
            selectedFilters = biCfg.filters
                .filter(function (f) { return f && schemaByName[f]; })
                .map(function (f) { return schemaByName[f]; });
        } else {
            selectedFilters = selectedDims.slice(0, 3);
        }

        const widgets = [];
        const colors = ['primary', 'success', 'info', 'warning'];

        // KPI 1: Contagem total (opcional via biConfig.includeCountKpi)
        const countField = (keys[0] || selectedDims[0] || selectedMetrics[0] || { name: (o.columns || [])[0] || 'ID' }).name;
        const includeCount = !(biCfg && biCfg.includeCountKpi === false);
        const totalKpis = (includeCount ? 1 : 0) + selectedMetrics.length;
        const kpiSpan = totalKpis <= 2 ? 6 : (totalKpis === 3 ? 4 : 3);

        if (includeCount) {
            widgets.push({
                id: 'kpi_count',
                kind: 'KPI',
                title: 'Total de Registros',
                field: countField,
                agg: 'COUNT',
                mask: '@E 999,999',
                color: colors[0],
                colSpan: kpiSpan
            });
        }

        selectedMetrics.forEach(function (m, idx) {
            widgets.push({
                id: 'kpi_m_' + idx,
                kind: 'KPI',
                title: m.label + ' (' + m.agg + ')',
                field: m.name,
                agg: m.agg || 'SUM',
                mask: m.mask || '@E 999,999.99',
                color: colors[(idx + (includeCount ? 1 : 0)) % colors.length],
                colSpan: kpiSpan
            });
        });

        const primaryMetric = selectedMetrics[0] ? selectedMetrics[0].name : countField;
        const primaryMetricLabel = selectedMetrics[0] ? selectedMetrics[0].label : 'Registros';
        const primaryAgg = selectedMetrics[0] ? (selectedMetrics[0].agg || 'SUM') : 'COUNT';
        const primaryMask = selectedMetrics[0] ? (selectedMetrics[0].mask || '@E 999,999.99') : '@E 999,999';

        const chartDims = selectedDims.slice(0, 6);
        chartDims.forEach(function (d, idx) {
            const dimLbl = d.title ? (d.title + ' (' + d.name + ')') : d.name;
            const isOddLast = (idx === chartDims.length - 1) && (chartDims.length % 2 === 1);
            widgets.push({
                id: 'ch_dim_' + idx,
                kind: 'CHART',
                title: primaryMetricLabel + ' por ' + dimLbl,
                chartType: (idx % 2 === 1) ? 'DONUT' : 'BAR',
                dimField: d.name,
                valField: primaryMetric,
                agg: primaryAgg,
                mask: primaryMask,
                colSpan: isOddLast ? 12 : 6,
                topN: 8
            });
        });

        if (selectedDims.length >= 2) {
            const treeCols = [
                { field: countField, agg: 'COUNT', label: 'Qtd' }
            ];
            selectedMetrics.slice(0, 3).forEach(function (m) {
                treeCols.push({ field: m.name, agg: m.agg || 'SUM', label: m.name });
            });
            widgets.push({
                id: 'tr_hier',
                kind: 'TREE',
                title: 'Arvore ' + selectedDims[0].name + ' > ' + selectedDims[1].name,
                groupFields: [selectedDims[0].name, selectedDims[1].name],
                columns: treeCols,
                colSpan: 12,
                expandedDepth: 1
            });
        }

        let detailSchemaList;
        if (biCfg && Array.isArray(biCfg.detailCols)) {
            detailSchemaList = biCfg.detailCols
                .filter(function (f) { return f && schemaByName[f]; })
                .map(function (f) { return schemaByName[f]; });
        } else {
            detailSchemaList = active.slice(0, 8);
        }

        const tableCols = detailSchemaList.map(function (s) {
            return {
                field: s.name,
                label: s.title ? (s.name + ' - ' + s.title) : s.name,
                type: s.role === 'metric' ? 'N' : 'C',
                align: s.role === 'metric' ? 'right' : 'left'
            };
        });
        if (tableCols.length) {
            widgets.push({
                id: 'tb_detail',
                kind: 'TABLE',
                title: 'Detalhamento (' + (o.homolog ? 'Modo Homologacao' : 'Dados Reais') + ' - ' + tableCols.length + ' colunas)',
                columns: tableCols,
                colSpan: 12,
                maxRows: 25
            });
        }

        return {
            id: id,
            title: title,
            subtitle: (o.homolog ? 'Massa Anonimizada (Homologacao)' : 'Dados Reais') + ' - ' + rows.length + ' registro(s)',
            widgets: widgets,
            globalFilters: selectedFilters.map(function (d) {
                return { field: d.name, label: d.title ? (d.title + ' (' + d.name + ')') : d.name };
            }),
            presets: [],
            data: rows,
            editable: true,
            persistLayout: false
        };
    }

    // 4) Gerador de Fonte TL++ pronto para o RPO
    function generateTlppSource(opts) {
        const cfg = buildDashboardConfig(opts);
        const fnName = String(opts && opts.fnName ? opts.fnName : 'U_FWWebExAutoDash').replace(/[^A-Za-z0-9_]/g, '');
        const lines = [];
        lines.push('using namespace FWWebEx');
        lines.push('using namespace FWWebEx.Tools');
        lines.push('');
        lines.push('#include "fw.webex.totvs.features.th"');
        lines.push('#include "fw.webex.object.context.th"');
        lines.push('');
        lines.push('procedure ' + fnName + '()');
        lines.push('    local bExecute := {|| FWMsgRun(nil,{|| AutoDashRun() },"Dashboard","Montando painel...") } as codeblock');
        lines.push('    FWExampleTools():Execute(bExecute,"' + fnName + '",.T.)');
        lines.push('return');
        lines.push('');
        lines.push('static procedure AutoDashRun()');
        lines.push('    local oDash as object');
        lines.push('    local oPage as object');
        lines.push('    oDash := WebExDashboard():New("' + String(cfg.title).replace(/"/g, '') + '","Gerado via WebExDataStudio")');
        cfg.widgets.forEach(function (w) {
            if (w.kind === 'KPI') {
                lines.push('    oDash:AddKPIWidget("' + w.id + '","' + w.title + '","' + w.field + '","' + w.agg + '","' + (w.mask || '') + '","' + (w.color || 'primary') + '",' + (w.colSpan || 3) + ')');
            } else if (w.kind === 'CHART') {
                lines.push('    oDash:AddChartWidget("' + w.id + '","' + w.title + '","' + w.chartType + '","' + w.dimField + '","' + w.valField + '","' + w.agg + '","' + (w.mask || '') + '",' + (w.colSpan || 6) + ',' + (w.topN || 8) + ')');
            } else if (w.kind === 'TABLE') {
                lines.push('    // Defina aCols com JSONObject {field, label, type, align} para "' + w.id + '"');
                lines.push('    oDash:AddTableWidget("' + w.id + '","' + w.title + '",aCols,12,20)');
            }
        });
        lines.push('    // Popule oDash:SetData(aRows) com sua query/arquivo e chame oDash:Activate()');
        lines.push('return');
        return lines.join('\n');
    }

    // Helper para detectar melhor linha de cabecalho (ex: planilhas com titulo no topo)
    function normalizeSheetRows(rawMatrix, headerRowIdx) {
        if (!Array.isArray(rawMatrix) || !rawMatrix.length) return { columns: [], rows: [], headerRow: 1 };
        let hIdx = typeof headerRowIdx === 'number' && headerRowIdx >= 0 ? headerRowIdx : -1;
        if (hIdx < 0) {
            let bestScore = -1;
            for (let r = 0; r < Math.min(10, rawMatrix.length); r++) {
                const row = rawMatrix[r] || [];
                const nonEmpty = row.filter(function (c) { return c != null && String(c).trim() !== ''; }).length;
                if (nonEmpty > bestScore && nonEmpty >= 2) {
                    bestScore = nonEmpty;
                    hIdx = r;
                }
            }
            if (hIdx < 0) hIdx = 0;
        }
        const rawHdr = rawMatrix[hIdx] || [];
        const cols = [];
        const used = new Set();
        rawHdr.forEach(function (h, idx) {
            let name = String(h == null ? '' : h).trim() || ('COL_' + (idx + 1));
            if (used.has(name)) name = name + '_' + (idx + 1);
            used.add(name);
            cols.push(name);
        });
        const rows = [];
        for (let r = hIdx + 1; r < rawMatrix.length; r++) {
            const arr = rawMatrix[r] || [];
            const nonEmptyCells = arr.filter(function (v) { return v != null && String(v).trim() !== ''; });
            if (nonEmptyCells.length === 0) continue;
            if (cols.length >= 4 && nonEmptyCells.length === 1 && /^(totais|total\b|subtotal)/i.test(String(nonEmptyCells[0]).trim())) continue;
            const obj = {};
            cols.forEach(function (c, i) { obj[c] = arr[i] != null ? arr[i] : ''; });
            rows.push(obj);
        }
        return { columns: cols, rows: rows, headerRow: hIdx + 1 };
    }

    function downloadBytes(bytes, fileName, mime) {
        const blob = new Blob([bytes], { type: mime || 'application/octet-stream' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = fileName;
        document.body.appendChild(a);
        a.click();
        setTimeout(function () { URL.revokeObjectURL(url); a.remove(); }, 1500);
    }

    function mount(cfg) {
        const host = document.getElementById(cfg.id);
        if (!host) return;

        const state = {
            fileName: '',
            rawBytes: null,
            sheets: [],
            activeSheet: '',
            rawMatrix: [],
            headerRow: -1,
            columns: [],
            realRows: [],
            homologRows: [],
            schema: [],
            homolog: false,
            notice: null,
            dashId: cfg.id + '_live_dash'
        };

        function activeRows() {
            return state.homolog ? state.homologRows : state.realRows;
        }

        function setNotice(type, text) {
            state.notice = text ? { type: type === 'error' ? 'danger' : (type || 'info'), text: text } : null;
        }

        function applyParsedData(parsed, headerRowIdx) {
            if (parsed && Array.isArray(parsed.matrix) && parsed.matrix.length > 0) {
                state.rawMatrix = parsed.matrix;
                const norm = normalizeSheetRows(parsed.matrix, headerRowIdx);
                state.columns = norm.columns || [];
                state.realRows = norm.rows || [];
                state.headerRow = norm.headerRow - 1;
            } else {
                state.rawMatrix = [];
                state.columns = (parsed && parsed.columns) || [];
                state.realRows = (parsed && parsed.rows) || [];
                state.headerRow = 0;
            }
            state.schema = inferSchema(state.columns, state.realRows);
            state.homologRows = anonymizeRows(state.columns, state.realRows, state.schema);
        }

        function render() {
            const rows = activeRows();
            const hasData = state.columns.length > 0 && rows.length > 0;
            let html = '<div class="fwwebex-studio-card">';
            html += '<div class="fwwebex-studio-header">';
            html += '<div><h4 class="mb-1">' + esc(cfg.title || 'WebExDataStudio') + '</h4>';
            html += '<div class="fwwebex-studio-sub">' + esc(cfg.subtitle || '') + '</div></div>';
            html += '<div class="d-flex flex-wrap gap-2 align-items-center">';
            html += '<div class="fwwebex-studio-mode-pill">';
            html += '<button type="button" data-ds-mode="real" class="' + (!state.homolog ? 'active' : '') + '">Dados Reais</button>';
            html += '<button type="button" data-ds-mode="homolog" class="' + (state.homolog ? 'active-homolog' : '') + '">Homologacao (Anonimizar)</button>';
            html += '</div>';
            if (hasData) {
                html += '<button type="button" class="btn btn-sm btn-outline-info" data-ds-export="json">.JSON</button>';
                html += '<button type="button" class="btn btn-sm btn-outline-info" data-ds-export="csv">.CSV</button>';
                html += '<button type="button" class="btn btn-sm btn-outline-info" data-ds-export="xlsx">.XLSX</button>';
                html += '<button type="button" class="btn btn-sm btn-outline-warning" data-ds-export="sqlite">.SQLite (Protheus)</button>';
                html += '<button type="button" class="btn btn-sm btn-outline-success" data-ds-export="zip">Lote .ZIP</button>';
                html += '<button type="button" class="btn btn-sm btn-outline-secondary" data-ds-action="tlpp">Gerar Fonte TL++</button>';
            }
            html += '</div></div></div>';

            if (state.notice && state.notice.text) {
                html += '<div class="alert alert-' + esc(state.notice.type) + ' alert-dismissible py-2 px-3 small mb-3 d-flex justify-content-between align-items-center" role="alert">';
                html += '<span>' + esc(state.notice.text) + '</span>';
                html += '<button type="button" class="btn-close" style="font-size:0.65rem;" data-ds-action="close-notice" aria-label="Fechar"></button>';
                html += '</div>';
            }

            html += '<div class="fwwebex-studio-card">';
            html += '<div id="' + cfg.id + '_drop" class="fwwebex-studio-drop">';
            html += '<div class="fw-semibold mb-1">Arraste qualquer arquivo (.xlsx, .csv, .txt, .json, .xml, .dbf ou .sqlite)</div>';
            html += '<div class="fwwebex-studio-sub">ou clique para selecionar &bull; Dados reais para BI/Apresentacao ou modo Homologacao anonimizado</div>';
            html += '<input id="' + cfg.id + '_file" type="file" accept=".xlsx,.csv,.tsv,.txt,.json,.jsonl,.xml,.dbf,.sqlite,.db" style="display:none">';
            html += '</div>';
            if (state.fileName) {
                html += '<div class="mt-2 d-flex flex-wrap align-items-center justify-content-between gap-2">';
                html += '<div class="small text-info">Arquivo ativo: <strong>' + esc(state.fileName) + '</strong> (' + rows.length + ' registros, ' + state.columns.length + ' colunas)</div>';
                html += '<div class="d-flex flex-wrap align-items-center gap-2">';
                if (state.sheets.length > 1) {
                    html += '<label class="small fwwebex-studio-sub mb-0">Aba:</label>';
                    html += '<select class="form-select form-select-sm" style="width:auto;" data-ds-sheet="1">';
                    state.sheets.forEach(function (sh) {
                        html += '<option value="' + esc(sh) + '"' + (sh === state.activeSheet ? ' selected' : '') + '>' + esc(sh) + '</option>';
                    });
                    html += '</select>';
                }
                if (state.rawMatrix.length > 1) {
                    html += '<label class="small fwwebex-studio-sub mb-0">Cabecalho:</label>';
                    html += '<select class="form-select form-select-sm" style="width:auto;" data-ds-hdr="1">';
                    const maxHdr = Math.min(10, state.rawMatrix.length);
                    for (let r = 0; r < maxHdr; r++) {
                        const nonEmpty = (state.rawMatrix[r] || []).filter(function (c) { return c != null && String(c).trim() !== ''; }).length;
                        html += '<option value="' + r + '"' + (r === state.headerRow ? ' selected' : '') + '>Linha ' + (r + 1) + ' (' + nonEmpty + ' cols)</option>';
                    }
                    html += '</select>';
                }
                html += '</div></div>';
            }
            html += '</div>';

            if (hasData) {
                html += '<div class="fwwebex-studio-card">';
                html += '<div class="d-flex justify-content-between align-items-center mb-2">';
                html += '<strong class="small text-uppercase">Auto-Schema Detectado (Ajuste Papeis e Agregacoes)</strong>';
                html += '<button type="button" class="btn btn-sm btn-primary" data-ds-action="rebuild">Atualizar Dashboard</button>';
                html += '</div>';
                html += '<div class="fwwebex-studio-schema-grid"><table class="table table-sm table-hover align-middle mb-0"><thead><tr><th>Ativo</th><th>Coluna</th><th>Papel</th><th>Agregacao</th><th>Distintos</th><th>Exemplo</th></tr></thead><tbody>';
                state.schema.forEach(function (s, idx) {
                    html += '<tr>';
                    html += '<td><input type="checkbox" data-ds-sch-en="' + idx + '"' + (s.enabled ? ' checked' : '') + '></td>';
                    html += '<td><code>' + esc(s.name) + '</code></td>';
                    html += '<td><select class="form-select form-select-sm" data-ds-sch-role="' + idx + '">' +
                        ['metric', 'dimension', 'date', 'key'].map(function (r) {
                            return '<option value="' + r + '"' + (s.role === r ? ' selected' : '') + '>' + r + '</option>';
                        }).join('') + '</select></td>';
                    html += '<td><select class="form-select form-select-sm" data-ds-sch-agg="' + idx + '">' +
                        ['SUM', 'AVG', 'COUNT', 'MIN', 'MAX'].map(function (a) {
                            return '<option value="' + a + '"' + (s.agg === a ? ' selected' : '') + '>' + a + '</option>';
                        }).join('') + '</select></td>';
                    html += '<td>' + s.distinctCount + '</td>';
                    html += '<td class="fwwebex-studio-sub">' + esc(s.sample) + '</td>';
                    html += '</tr>';
                });
                html += '</tbody></table></div></div>';

                html += '<div class="fwwebex-studio-card">';
                html += '<div id="' + state.dashId + '" class="fwwebex-dash-host">';
                html += '<div class="fwwebex-dash-header d-flex flex-wrap justify-content-between align-items-center gap-2 p-2">';
                html += '<div><strong>Dashboard Automatico</strong> <span id="' + state.dashId + '_meta" class="badge text-bg-secondary">' + rows.length + ' registros</span></div>';
                html += '<div class="d-flex gap-2">';
                html += '<button type="button" class="btn btn-sm btn-outline-primary" data-dash-export="preview">Relatorio (QuickReport)</button>';
                html += '<button type="button" class="btn btn-sm btn-outline-primary" data-dash-export="pdf">PDF</button>';
                html += '<button type="button" class="btn btn-sm btn-outline-primary" data-dash-export="carousel">Carrossel</button>';
                html += '<button type="button" class="btn btn-sm btn-outline-secondary" data-dash-export="carousel-html">Carrossel .HTML</button>';
                html += '</div></div>';
                html += '<div id="' + state.dashId + '_feedback" class="px-2"></div>';
                html += '<div id="' + state.dashId + '_filters" class="fwwebex-dash-filters"></div>';
                html += '<div id="' + state.dashId + '_activebar" class="fwwebex-dash-activebar"></div>';
                html += '<div id="' + state.dashId + '_grid" class="fwwebex-dash-grid"></div>';
                html += '</div></div>';
            }

            html += '<div id="' + cfg.id + '_tlpp_box" class="fwwebex-studio-card d-none">';
            html += '<div class="d-flex justify-content-between align-items-center mb-2"><strong>Codigo TL++ Gerado (Pronto para RPO)</strong>';
            html += '<button type="button" class="btn btn-sm btn-outline-secondary" data-ds-action="close-tlpp">Fechar</button></div>';
            html += '<pre id="' + cfg.id + '_tlpp_pre" class="fwwebex-studio-code"></pre></div>';

            host.innerHTML = html;
            bindEvents();
            if (hasData) mountDashboard();
        }

        function mountDashboard() {
            const dashRoot = document.getElementById(state.dashId);
            if (dashRoot) dashRoot.__dashMounted = false;
            if (!root.Dashboard || typeof root.Dashboard.mount !== 'function') return;
            const dCfg = buildDashboardConfig({
                id: state.dashId,
                title: (state.fileName || 'Dashboard Automatico') + (state.activeSheet ? ' - ' + state.activeSheet : ''),
                columns: state.columns,
                rows: activeRows(),
                schema: state.schema,
                homolog: state.homolog
            });
            root.Dashboard.mount(dCfg);
        }

        async function switchSheet(sheetName) {
            if (!state.rawBytes || !root.ImportParsers || typeof root.ImportParsers.parseFileAsync !== 'function') return;
            try {
                const parsed = await root.ImportParsers.parseFileAsync(state.fileName, state.rawBytes, { sheetName: sheetName });
                state.activeSheet = parsed.sheetName || sheetName;
                applyParsedData(parsed, -1);
                setNotice('info', 'Aba "' + state.activeSheet + '" carregada (' + state.realRows.length + ' registros).');
                render();
            } catch (err) {
                setNotice('error', 'Erro ao trocar aba: ' + (err && err.message ? err.message : String(err)));
                render();
            }
        }

        async function loadFile(file) {
            if (!file) return;
            try {
                const ext = (file.name.split('.').pop() || '').toLowerCase();
                state.fileName = file.name;
                state.sheets = [];
                state.activeSheet = '';
                state.rawMatrix = [];
                state.headerRow = -1;
                setNotice(null, '');

                const buf = await file.arrayBuffer();
                const u8 = new Uint8Array(buf);
                state.rawBytes = u8;

                if (ext === 'sqlite' || ext === 'db') {
                    let bin = '';
                    for (let i = 0; i < u8.length; i++) bin += String.fromCharCode(u8[i]);
                    const b64 = btoa(bin);
                    const up = await sendTWebChannel('UPLOAD_CHUNK', {
                        sessionId: 'ds_' + Date.now(),
                        fileName: file.name,
                        chunkIndex: 0,
                        dataBase64: b64
                    });
                    if (!up || !up.ok) throw new Error((up && up.error) || 'Falha upload SQLite');
                    const tbls = await sendTWebChannel('SQLITE_TABLES', { serverPath: up.serverPath });
                    const firstTbl = (tbls && tbls.tables && tbls.tables[0]) || '';
                    if (!firstTbl) throw new Error('Nenhuma tabela encontrada no SQLite.');
                    state.sheets = tbls.tables || [];
                    state.activeSheet = firstTbl;
                    const rd = await sendTWebChannel('SQLITE_READ', { serverPath: up.serverPath, table: firstTbl });
                    applyParsedData({ columns: rd.columns || [], rows: rd.rows || [] }, 0);
                } else if (root.ImportParsers && typeof root.ImportParsers.parseFileAsync === 'function') {
                    let parsed = await root.ImportParsers.parseFileAsync(file.name, u8);
                    state.sheets = Array.isArray(parsed.sources) ? parsed.sources : [];
                    state.activeSheet = parsed.sheetName || '';
                    applyParsedData(parsed, -1);

                    // Em planilhas multi-aba onde a primeira aba e capa/resumo, seleciona automaticamente a aba tabular mais rica
                    if (state.sheets.length > 1 && (state.realRows.length < 6 || state.columns.length < 4)) {
                        let bestParsed = parsed;
                        let bestScore = state.realRows.length * Math.max(1, state.columns.length);
                        for (let s = 0; s < state.sheets.length; s++) {
                            const sName = state.sheets[s];
                            if (sName === state.activeSheet) continue;
                            const cand = await root.ImportParsers.parseFileAsync(file.name, u8, { sheetName: sName });
                            const candNorm = Array.isArray(cand.matrix) && cand.matrix.length
                                ? normalizeSheetRows(cand.matrix, -1)
                                : { columns: cand.columns || [], rows: cand.rows || [] };
                            const score = (candNorm.rows ? candNorm.rows.length : 0) * Math.max(1, candNorm.columns ? candNorm.columns.length : 0);
                            if (score > bestScore) {
                                bestScore = score;
                                bestParsed = cand;
                            }
                        }
                        if (bestParsed !== parsed) {
                            state.activeSheet = bestParsed.sheetName || '';
                            applyParsedData(bestParsed, -1);
                        }
                    }
                } else {
                    throw new Error('FWWebEx.ImportParsers.parseFileAsync indisponivel.');
                }

                if (state.realRows.length === 0 || state.columns.length === 0) {
                    setNotice('warning', 'Nenhum registro tabular encontrado em "' + file.name + '".');
                } else {
                    setNotice('success', 'Arquivo "' + file.name + '" carregado: ' + state.realRows.length + ' registros e ' + state.columns.length + ' colunas.');
                }
                notify('info', 'Arquivo carregado no DataStudio', file.name + ' (' + state.realRows.length + ' linhas)');
                render();
            } catch (err) {
                const msg = err && err.message ? err.message : String(err);
                setNotice('error', 'Erro ao importar "' + file.name + '": ' + msg);
                notify('error', 'Erro ao ler arquivo', msg);
                render();
            }
        }

        function exportFmt(fmt) {
            const rows = activeRows();
            const base = (state.fileName || 'dataset').replace(/\.[^.]+$/, '') + (state.homolog ? '_homolog' : '');
            if (fmt === 'sqlite') {
                sendTWebChannel('SQLITE_EXPORT', {
                    tableName: base.slice(0, 12) || 'DADOS',
                    columns: state.columns,
                    rows: rows
                }).then(function (res) {
                    if (!res || !res.ok) throw new Error((res && res.error) || 'Falha SQLite');
                    const bin = atob(res.dataBase64);
                    const u8 = new Uint8Array(bin.length);
                    for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
                    downloadBytes(u8, base + '.sqlite', 'application/x-sqlite3');
                    notify('info', 'SQLite gerado no Protheus', base + '.sqlite');
                }).catch(function (e) { notify('error', 'Erro SQLite', e.message); });
                return;
            }
            if (!root.FileConverter || typeof root.FileConverter.convertTabular !== 'function') return;
            if (fmt === 'zip') {
                const map = {};
                ['json', 'csv', 'xlsx', 'md'].forEach(function (t) {
                    const out = root.FileConverter.convertTabular(state.columns, rows, t, { title: base });
                    map[base + '.' + t] = out.bytes;
                });
                const zipBytes = root.FileConverter.buildZipBytes(map);
                downloadBytes(zipBytes, base + '_pack.zip', 'application/zip');
                return;
            }
            const res = root.FileConverter.convertTabular(state.columns, rows, fmt, { title: base });
            downloadBytes(res.bytes, base + '.' + fmt, res.mime);
        }

        function bindEvents() {
            const drop = document.getElementById(cfg.id + '_drop');
            const inp = document.getElementById(cfg.id + '_file');
            if (drop && inp) {
                drop.onclick = function () { inp.click(); };
                inp.onchange = function () {
                    if (inp.files && inp.files[0]) {
                        loadFile(inp.files[0]);
                        inp.value = '';
                    }
                };
                drop.ondragover = function (e) { e.preventDefault(); drop.classList.add('is-drag'); };
                drop.ondragleave = function () { drop.classList.remove('is-drag'); };
                drop.ondrop = function (e) {
                    e.preventDefault();
                    drop.classList.remove('is-drag');
                    if (e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0]) loadFile(e.dataTransfer.files[0]);
                };
            }
            const closeNotice = host.querySelector('[data-ds-action="close-notice"]');
            if (closeNotice) {
                closeNotice.onclick = function () { setNotice(null, ''); render(); };
            }
            const sheetSel = host.querySelector('[data-ds-sheet]');
            if (sheetSel) {
                sheetSel.onchange = function () { switchSheet(sheetSel.value); };
            }
            const hdrSel = host.querySelector('[data-ds-hdr]');
            if (hdrSel) {
                hdrSel.onchange = function () {
                    if (state.rawMatrix.length) {
                        applyParsedData({ matrix: state.rawMatrix }, Number(hdrSel.value));
                        render();
                    }
                };
            }
            host.querySelectorAll('[data-ds-mode]').forEach(function (btn) {
                btn.onclick = function () {
                    state.homolog = btn.getAttribute('data-ds-mode') === 'homolog';
                    render();
                };
            });
            host.querySelectorAll('[data-ds-export]').forEach(function (btn) {
                btn.onclick = function () { exportFmt(btn.getAttribute('data-ds-export')); };
            });
            host.querySelectorAll('[data-ds-sch-en]').forEach(function (el) {
                el.onchange = function () { state.schema[Number(el.getAttribute('data-ds-sch-en'))].enabled = el.checked; };
            });
            host.querySelectorAll('[data-ds-sch-role]').forEach(function (el) {
                el.onchange = function () { state.schema[Number(el.getAttribute('data-ds-sch-role'))].role = el.value; };
            });
            host.querySelectorAll('[data-ds-sch-agg]').forEach(function (el) {
                el.onchange = function () { state.schema[Number(el.getAttribute('data-ds-sch-agg'))].agg = el.value; };
            });
            const rebuild = host.querySelector('[data-ds-action="rebuild"]');
            if (rebuild) rebuild.onclick = mountDashboard;
            const tlppBtn = host.querySelector('[data-ds-action="tlpp"]');
            if (tlppBtn) {
                tlppBtn.onclick = function () {
                    const box = document.getElementById(cfg.id + '_tlpp_box');
                    const pre = document.getElementById(cfg.id + '_tlpp_pre');
                    if (box && pre) {
                        pre.textContent = generateTlppSource({
                            title: state.fileName || 'Dashboard Automatico',
                            columns: state.columns,
                            rows: activeRows(),
                            schema: state.schema,
                            homolog: state.homolog
                        });
                        box.classList.remove('d-none');
                    }
                };
            }
            const closeTlpp = host.querySelector('[data-ds-action="close-tlpp"]');
            if (closeTlpp) {
                closeTlpp.onclick = function () {
                    const box = document.getElementById(cfg.id + '_tlpp_box');
                    if (box) box.classList.add('d-none');
                };
            }
        }

        render();
    }

    if (typeof document !== 'undefined') {
        document.addEventListener('DOMContentLoaded', function () {
            document.querySelectorAll('script[data-fwwebex-studio-for]').forEach(function (s) {
                try { mount(JSON.parse(s.textContent || '{}')); } catch (e) {}
            });
        });
    }

    root.DataStudio = {
        inferSchema: inferSchema,
        anonymizeRows: anonymizeRows,
        buildDashboardConfig: buildDashboardConfig,
        generateTlppSource: generateTlppSource,
        normalizeSheetRows: normalizeSheetRows,
        mount: mount
    };
})(typeof window !== 'undefined' ? window : globalThis);
