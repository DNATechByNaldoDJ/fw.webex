/*
  FWWebEx DBStudio Governance, SX9 Parent->Child Navigation & Data Profiling (Fase 21.5 / NX-034)
  100% offline:
    1. Visualizador da Trilha de Auditoria JSONL + Rollback Assistido (nunca executa automaticamente)
    2. Navegacao Pai <-> Filho via SX9 a partir do registro selecionado (abre aba ja filtrada + Master-Detail auto-sync)
    3. Data Profiling por Coluna (Total, Distintos, Nulos/Vazios, Min/Max, Media/Soma, Top 10)
  Reutiliza o padrao de janela modal fwwebex-dev-* + FWWebEx.DBStudioDev.attachModalWindow (drag + expandir + X).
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

    function cleanIdent(name) {
        return String(name == null ? '' : name).trim().toUpperCase().replace(/[^A-Z0-9_]/g, '');
    }

    function sqlQuote(val) {
        return "'" + String(val == null ? '' : val).replace(/'/g, "''") + "'";
    }

    function deriveAlias(tableName) {
        var c = cleanIdent(tableName);
        return c.length >= 3 ? c.slice(0, 3) : (c || 'TAB');
    }

    function invokeAction(sendFn, action, payload) {
        if (typeof sendFn !== 'function') return Promise.resolve({ ok: false, error: 'sendAction indisponivel.' });
        var data = Object.assign({}, payload || {});
        if (sendFn.length >= 2) {
            return sendFn(action, data);
        }
        data.action = action;
        return sendFn(data);
    }

    function copyText(text) {
        if (typeof navigator !== 'undefined' && navigator.clipboard && navigator.clipboard.writeText) {
            return navigator.clipboard.writeText(String(text || '')).catch(function () {});
        }
        try {
            var ta = document.createElement('textarea');
            ta.value = String(text || '');
            ta.style.position = 'fixed';
            ta.style.opacity = '0';
            document.body.appendChild(ta);
            ta.select();
            document.execCommand('copy');
            document.body.removeChild(ta);
        } catch (e) {}
        return Promise.resolve();
    }

    function splitPlusParts(expr) {
        var raw = String(expr || '').trim();
        if (!raw) return [];
        var parts = [];
        var buf = '';
        var depth = 0;
        var inStr = false;
        var quote = '';
        for (var i = 0; i < raw.length; i++) {
            var ch = raw.charAt(i);
            if (inStr) {
                buf += ch;
                if (ch === quote) inStr = false;
            } else if (ch === "'" || ch === '"') {
                inStr = true;
                quote = ch;
                buf += ch;
            } else if (ch === '(') {
                depth++;
                buf += ch;
            } else if (ch === ')') {
                depth = Math.max(0, depth - 1);
                buf += ch;
            } else if (ch === '+' && depth === 0) {
                if (buf.trim()) parts.push(buf.trim());
                buf = '';
            } else {
                buf += ch;
            }
        }
        if (buf.trim()) parts.push(buf.trim());
        return parts;
    }

    function extractFieldName(part) {
        var p = String(part || '').trim();
        if (!p) return '';
        if (/^[A-Za-z0-9_]+$/.test(p)) return p.toUpperCase();
        var m = p.match(/\b([A-Za-z][A-Za-z0-9]{0,2}_[A-Za-z0-9_]+)\b/);
        return m ? m[1].toUpperCase() : '';
    }

    function getRowValueCI(row, fieldName) {
        if (!row || typeof row !== 'object' || !fieldName) return { found: false, value: '' };
        if (Object.prototype.hasOwnProperty.call(row, fieldName)) {
            return { found: true, value: row[fieldName] };
        }
        var target = String(fieldName).toUpperCase();
        var keys = Object.keys(row);
        for (var i = 0; i < keys.length; i++) {
            if (String(keys[i]).toUpperCase() === target) {
                return { found: true, value: row[keys[i]] };
            }
        }
        return { found: false, value: '' };
    }

    // -------------------------------------------------------------------------
    // 1. Pure Helper: Rollback Assistido a partir de entrada JSONL de auditoria
    // -------------------------------------------------------------------------
    function buildRollbackScript(entry, opts) {
        var e = entry || {};
        var action = String(e.action || '').trim().toUpperCase();
        var target = cleanIdent(e.target || (opts && opts.fallbackTable) || '');
        var detail = String(e.detail || '').trim();
        var ts = String(e.ts || '');
        var user = String(e.user || '');

        var header = [
            '-- ==========================================================================',
            '-- FWWebEx DBStudio :: Rollback Assistido (REVISAR ANTES DE EXECUTAR)',
            '-- Evento : ' + (action || 'DESCONHECIDO') + ' | Alvo: ' + (target || '(nao informado)'),
            '-- Data   : ' + (ts || '-') + ' | Usuario: ' + (user || '-') + ' | Status: ' + (e.ok === false ? 'ERRO' : 'OK'),
            '-- Detalhe: ' + (detail || '-'),
            '-- =========================================================================='
        ];

        var recMatch = detail.match(/R_E_C_N_O_\s*=\s*(\d+)/i) || detail.match(/RECNO\s*[:=]\s*(\d+)/i) || detail.match(/REC\s*[:=]\s*(\d+)/i);
        var recNo = recMatch ? Number(recMatch[1]) : 0;
        var whereMatch = detail.match(/WHERE\s+(.+?)(?:\s*\|\s*|$)/i);
        var whereExpr = whereMatch ? whereMatch[1].trim() : '';

        var risk = 'MEDIUM';
        var summary = 'Script de conferencia / rollback assistido gerado para revisao.';
        var body = [];

        if (!target) {
            risk = 'LOW';
            summary = 'Tabela alvo nao identificada no log; revise o detalhe original.';
            body.push('-- Nenhuma tabela fisica identificada no registro de auditoria.');
            body.push('-- Verifique manualmente o detalhe: ' + detail);
        } else if (action === 'DELETE_ROW' || (action === 'TOGGLE_DELETE' && /DELETE/i.test(detail))) {
            risk = 'LOW';
            summary = 'Reversao de exclusao logica (RECALL) via R_E_C_N_O_.';
            if (recNo > 0) {
                body.push('-- 1. Conferir registro antes de restaurar:');
                body.push('SELECT R_E_C_N_O_, D_E_L_E_T_, R_E_C_D_E_L_, * FROM ' + target + ' WHERE R_E_C_N_O_ = ' + recNo + ';');
                body.push('');
                body.push('-- 2. Rollback (restaurar registro deletado logicamente):');
                body.push("UPDATE " + target + " SET D_E_L_E_T_ = ' ', R_E_C_D_E_L_ = 0 WHERE R_E_C_N_O_ = " + recNo + ";");
            } else {
                body.push('-- Informe o R_E_C_N_O_ do registro excluido:');
                body.push("UPDATE " + target + " SET D_E_L_E_T_ = ' ', R_E_C_D_E_L_ = 0 WHERE R_E_C_N_O_ = /* RECNO */ 0;");
            }
        } else if (action === 'RECALL_ROW' || (action === 'TOGGLE_DELETE' && /RECALL/i.test(detail))) {
            risk = 'LOW';
            summary = 'Reversao de RECALL (voltar registro para deletado logicamente).';
            if (recNo > 0) {
                body.push('SELECT R_E_C_N_O_, D_E_L_E_T_, R_E_C_D_E_L_ FROM ' + target + ' WHERE R_E_C_N_O_ = ' + recNo + ';');
                body.push("UPDATE " + target + " SET D_E_L_E_T_ = '*', R_E_C_D_E_L_ = R_E_C_N_O_ WHERE R_E_C_N_O_ = " + recNo + ";");
            } else {
                body.push("UPDATE " + target + " SET D_E_L_E_T_ = '*', R_E_C_D_E_L_ = R_E_C_N_O_ WHERE R_E_C_N_O_ = /* RECNO */ 0;");
            }
        } else if (action === 'BATCH_DELETE') {
            risk = 'MEDIUM';
            summary = 'Reversao em lote de exclusao logica (RECALL com mesmo filtro WHERE).';
            var condDel = whereExpr || '/* INFORME_O_MESMO_WHERE_DO_LOTE */ 1 = 0';
            body.push('-- 1. Conferir quantos registros serao restaurados:');
            body.push("SELECT COUNT(*) AS QTD_RESTAURAR FROM " + target + " WHERE D_E_L_E_T_ = '*' AND (" + condDel + ");");
            body.push('');
            body.push('-- 2. Rollback em lote:');
            body.push("UPDATE " + target + " SET D_E_L_E_T_ = ' ', R_E_C_D_E_L_ = 0 WHERE D_E_L_E_T_ = '*' AND (" + condDel + ");");
        } else if (action === 'BATCH_RECALL') {
            risk = 'MEDIUM';
            summary = 'Reversao em lote de RECALL (reaplicar exclusao logica).';
            var condRec = whereExpr || '/* INFORME_O_MESMO_WHERE_DO_LOTE */ 1 = 0';
            body.push("SELECT COUNT(*) AS QTD_DELETAR FROM " + target + " WHERE D_E_L_E_T_ = ' ' AND (" + condRec + ");");
            body.push("UPDATE " + target + " SET D_E_L_E_T_ = '*', R_E_C_D_E_L_ = R_E_C_N_O_ WHERE D_E_L_E_T_ = ' ' AND (" + condRec + ");");
        } else if (action === 'SAVE_ROW' || action === 'INSERT_ROW') {
            risk = 'MEDIUM';
            summary = 'Inspecao do registro alterado/inserido e template de reversao.';
            var recClause = recNo > 0 ? ('R_E_C_N_O_ = ' + recNo) : 'R_E_C_N_O_ = /* RECNO */ 0';
            body.push('-- 1. Inspecionar estado atual do registro:');
            body.push('SELECT * FROM ' + target + ' WHERE ' + recClause + ';');
            body.push('');
            body.push('-- 2. Se foi inclusao indevida, marque como deletado logicamente:');
            body.push("-- UPDATE " + target + " SET D_E_L_E_T_ = '*', R_E_C_D_E_L_ = R_E_C_N_O_ WHERE " + recClause + ";");
            body.push('-- 3. Se foi alteracao de campo, restaure o valor anterior:');
            body.push('-- UPDATE ' + target + " SET CAMPO = 'VALOR_ANTERIOR' WHERE " + recClause + ';');
        } else if (action === 'PACK_TABLE' || action === 'ZAP_TABLE') {
            risk = 'HIGH';
            summary = 'Operacao fisica destrutiva (' + action + '): requer restauracao via backup do SGBD.';
            body.push('-- ATENCAO: ' + action + ' remove fisicamente os registros da tabela ' + target + '.');
            body.push('-- Nao existe rollback SQL automatico. Restaure a partir do backup/snapshot do SGBD.');
            body.push('SELECT COUNT(*) AS TOTAL_ATUAL FROM ' + target + ';');
        } else {
            risk = 'MEDIUM';
            summary = 'Consulta de conferencia gerada para auditoria da operacao ' + (action || 'SQL') + '.';
            body.push('-- Conferir tabela afetada:');
            body.push('SELECT * FROM ' + target + (whereExpr ? (' WHERE ' + whereExpr) : '') + ';');
        }

        return {
            action: action,
            target: target,
            recno: recNo,
            risk: risk,
            summary: summary,
            sql: header.concat([''], body).join('\n')
        };
    }

    // -------------------------------------------------------------------------
    // 2. Pure Helper: Construcao de filtro WHERE Pai <-> Filho via SX9
    //    Aceita tanto expCdom/domFilialField/cdomFilialField (retorno real TL++)
    //    quanto expCDom/domFilial/cdomFilial.
    // -------------------------------------------------------------------------
    function buildSx9DrillDownFilter(rel, row, sourceAlias) {
        var r = rel || {};
        var srcAlias = deriveAlias(sourceAlias || r.dom || '');
        var dom = deriveAlias(r.dom || '');
        var cdom = deriveAlias(r.cdom || '');
        var isParentToChild = (srcAlias === dom) || (String(r.direction || '').toUpperCase() === 'CHILD');

        var expDomRaw = r.expDom || r.X9_EXPDOM || '';
        var expCdomRaw = r.expCdom || r.expCDom || r.X9_EXPCDOM || '';
        var domFilRaw = r.domFilialField || r.domFilial || ((dom.charAt(0) === 'S' ? dom.slice(1, 3) : dom) + '_FILIAL');
        var cdomFilRaw = r.cdomFilialField || r.cdomFilial || ((cdom.charAt(0) === 'S' ? cdom.slice(1, 3) : cdom) + '_FILIAL');

        var targetAlias = isParentToChild ? cdom : dom;
        var targetTable = isParentToChild ? (r.cdomTable || cdom) : (r.domTable || dom);
        var srcExpr = isParentToChild ? expDomRaw : expCdomRaw;
        var tgtExpr = isParentToChild ? expCdomRaw : expDomRaw;
        var srcFilial = isParentToChild ? domFilRaw : cdomFilRaw;
        var tgtFilial = isParentToChild ? cdomFilRaw : domFilRaw;

        var srcParts = splitPlusParts(srcExpr);
        var tgtParts = splitPlusParts(tgtExpr);
        var clauses = [];
        var matchedFields = [];
        var missingFields = [];
        var usedTgtFields = {};

        var pairCount = Math.min(srcParts.length, tgtParts.length);
        for (var i = 0; i < pairCount; i++) {
            var sFld = extractFieldName(srcParts[i]);
            var tFld = extractFieldName(tgtParts[i]);
            if (!sFld || !tFld) continue;
            var hit = getRowValueCI(row, sFld);
            if (hit.found) {
                var val = hit.value;
                var isNum = (typeof val === 'number' && !isNaN(val));
                var rhs = isNum ? String(val) : sqlQuote(String(val == null ? '' : val).trim());
                clauses.push(tFld + ' = ' + rhs);
                matchedFields.push({ sourceField: sFld, targetField: tFld, value: val });
                usedTgtFields[tFld] = true;
            } else {
                missingFields.push({ sourceField: sFld, targetField: tFld });
            }
        }

        if (srcFilial && tgtFilial && !usedTgtFields[tgtFilial.toUpperCase()]) {
            var filHit = getRowValueCI(row, srcFilial);
            if (filHit.found) {
                var filVal = String(filHit.value == null ? '' : filHit.value).trim();
                clauses.unshift(tgtFilial.toUpperCase() + ' = ' + sqlQuote(filVal));
                matchedFields.unshift({ sourceField: srcFilial.toUpperCase(), targetField: tgtFilial.toUpperCase(), value: filVal });
            }
        }

        return {
            direction: isParentToChild ? 'CHILD' : 'PARENT',
            sourceAlias: srcAlias,
            targetAlias: targetAlias,
            targetTable: cleanIdent(targetTable) || targetAlias,
            expDom: expDomRaw,
            expCdom: expCdomRaw,
            where: clauses.join(' AND '),
            matchedFields: matchedFields,
            missingFields: missingFields
        };
    }

    // -------------------------------------------------------------------------
    // 3. Pure Helper: Data Profiling client-side (fallback e testes Node.js)
    // -------------------------------------------------------------------------
    function computeLocalProfile(rows, colName, topN) {
        var list = Array.isArray(rows) ? rows : [];
        var col = String(colName || '').trim();
        var limitTop = Math.max(1, Math.min(50, Number(topN) || 10));
        var total = list.length;
        var nullCount = 0;
        var nonNull = 0;
        var freq = {};
        var distinct = 0;
        var numericCount = 0;
        var numSum = 0;
        var numMin = null;
        var numMax = null;
        var strMin = null;
        var strMax = null;

        for (var i = 0; i < total; i++) {
            var hit = getRowValueCI(list[i], col);
            var raw = hit.found ? hit.value : null;
            var str = raw == null ? '' : String(raw).trim();
            if (raw === null || raw === undefined || str === '') {
                nullCount++;
                continue;
            }
            nonNull++;
            if (!Object.prototype.hasOwnProperty.call(freq, str)) {
                freq[str] = 1;
                distinct++;
            } else {
                freq[str] += 1;
            }
            if (strMin === null || str < strMin) strMin = str;
            if (strMax === null || str > strMax) strMax = str;

            var num = (typeof raw === 'number') ? raw : (/^-?\d+(?:\.\d+)?$/.test(str) ? Number(str) : NaN);
            if (!isNaN(num) && isFinite(num)) {
                numericCount++;
                numSum += num;
                if (numMin === null || num < numMin) numMin = num;
                if (numMax === null || num > numMax) numMax = num;
            }
        }

        var isNumeric = (nonNull > 0 && numericCount === nonNull);
        var topValues = Object.keys(freq)
            .map(function (k) {
                var cnt = freq[k];
                return {
                    value: k,
                    count: cnt,
                    pct: total > 0 ? Math.round((cnt * 10000) / total) / 100 : 0
                };
            })
            .sort(function (a, b) {
                if (b.count !== a.count) return b.count - a.count;
                return a.value < b.value ? -1 : (a.value > b.value ? 1 : 0);
            })
            .slice(0, limitTop);

        return {
            ok: true,
            source: 'CLIENT_PAGE',
            column: col,
            totalRows: total,
            nonNullCount: nonNull,
            nullCount: nullCount,
            nullPct: total > 0 ? Math.round((nullCount * 10000) / total) / 100 : 0,
            distinctCount: distinct,
            distinctPct: total > 0 ? Math.round((distinct * 10000) / total) / 100 : 0,
            isNumeric: isNumeric,
            minVal: isNumeric ? (numMin != null ? String(numMin) : '') : (strMin || ''),
            maxVal: isNumeric ? (numMax != null ? String(numMax) : '') : (strMax || ''),
            sumVal: isNumeric ? Math.round(numSum * 10000) / 10000 : null,
            avgVal: (isNumeric && nonNull > 0) ? Math.round((numSum / nonNull) * 10000) / 10000 : null,
            topValues: topValues
        };
    }

    // -------------------------------------------------------------------------
    // Padrao oficial de janela modal (identico ao Gerador de JOINs / DBStudioDev)
    // -------------------------------------------------------------------------
    function createStandardModal(titleText, subHtml, bodyHtml, footLeftHtml, footRightHtml, ariaLabel) {
        var backdrop = document.createElement('div');
        backdrop.className = 'fwwebex-dev-backdrop';
        backdrop.innerHTML = [
            '<div class="fwwebex-dev-modal" role="dialog" aria-modal="true" aria-label="' + esc(ariaLabel || titleText) + '">',
            '  <div class="fwwebex-dev-header">',
            '    <div>',
            '      <h5 class="fwwebex-dev-title">' + esc(titleText) + '</h5>',
            '      <div class="fwwebex-dev-sub">' + subHtml + '</div>',
            '    </div>',
            '    <button type="button" class="btn btn-sm btn-outline-secondary" data-dev-close>&times;</button>',
            '  </div>',
            '  <div class="fwwebex-dev-body">' + bodyHtml + '</div>',
            '  <div class="fwwebex-dev-footer">',
            '    <span class="fwwebex-dev-sub" data-gov-foot-status>' + footLeftHtml + '</span>',
            '    <div class="fwwebex-dev-bar">' + footRightHtml + '<button type="button" class="btn btn-sm btn-outline-secondary" data-dev-close>Fechar</button></div>',
            '  </div>',
            '</div>'
        ].join('');

        function close() {
            if (backdrop && backdrop.parentNode) backdrop.parentNode.removeChild(backdrop);
            document.removeEventListener('keydown', onEsc);
        }
        function onEsc(ev) {
            if (ev.key === 'Escape') close();
        }
        var _mdOnBg = false;
        backdrop.addEventListener('mousedown', function (ev) { _mdOnBg = (ev.target === backdrop); });
        backdrop.addEventListener('click', function (ev) { if (_mdOnBg && ev.target === backdrop) close(); _mdOnBg = false; });
        backdrop.querySelectorAll('[data-dev-close]').forEach(function (b) {
            b.addEventListener('click', close);
        });
        document.addEventListener('keydown', onEsc);
        document.body.appendChild(backdrop);

        var modalEl = backdrop.querySelector('.fwwebex-dev-modal');
        var headerEl = backdrop.querySelector('.fwwebex-dev-header');
        if (root.DBStudioDev && typeof root.DBStudioDev.attachModalWindow === 'function' && modalEl && headerEl) {
            root.DBStudioDev.attachModalWindow(modalEl, headerEl);
        }

        return { backdrop: backdrop, close: close };
    }

    // -------------------------------------------------------------------------
    // Modal 1: Visualizador de Auditoria JSONL + Rollback Assistido
    // -------------------------------------------------------------------------
    function openAuditModal(opts) {
        if (typeof document === 'undefined') return;
        var o = opts || {};
        var sendAction = o.sendAction;
        var onOpenSql = typeof o.onOpenSql === 'function' ? o.onOpenSql : null;
        var currentTable = cleanIdent(o.currentTable || '');

        var bodyHtml = [
            '<div class="fwwebex-dbsdu-gov-filters">',
            '  <div><label>Arquivo JSONL</label><select class="form-select form-select-sm" data-gov-aud-file><option value="">Todos os arquivos</option></select></div>',
            '  <div><label>Data Inicial (YYYYMMDD)</label><input type="text" class="form-control form-control-sm" data-gov-aud-from placeholder="20261201"></div>',
            '  <div><label>Data Final (YYYYMMDD)</label><input type="text" class="form-control form-control-sm" data-gov-aud-to placeholder="20261231"></div>',
            '  <div><label>Usuario</label><input type="text" class="form-control form-control-sm" data-gov-aud-user placeholder="000000"></div>',
            '  <div><label>Tabela / Alvo</label><input type="text" class="form-control form-control-sm" data-gov-aud-target value="' + esc(currentTable) + '" placeholder="SA1990"></div>',
            '  <div><label>Status</label><select class="form-select form-select-sm" data-gov-aud-status><option value="ALL">Todos</option><option value="OK">Sucesso (OK)</option><option value="ERR">Erro</option></select></div>',
            '  <div><label>Busca Livre</label><input type="text" class="form-control form-control-sm" data-gov-aud-search placeholder="DELETE, RECNO, WHERE..."></div>',
            '  <div><button type="button" class="btn btn-sm btn-primary w-100" data-gov-aud-load>Filtrar Auditoria</button></div>',
            '</div>',
            '<div class="fwwebex-dev-split">',
            '  <div class="fwwebex-dev-panel">',
            '    <div class="d-flex justify-content-between align-items-center mb-1"><span class="fwwebex-dev-sub">Eventos Registrados (JSONL)</span><span class="badge text-bg-secondary" data-gov-aud-count>0</span></div>',
            '    <div class="fwwebex-dbsdu-gov-table-wrap">',
            '      <table class="fwwebex-dbsdu-gov-table"><thead><tr><th>Data/Hora</th><th>Usuario</th><th>Acao</th><th>Alvo</th><th>Status</th><th>Detalhe</th></tr></thead><tbody data-gov-aud-rows><tr><td colspan="6" class="text-muted">Carregando trilha de auditoria...</td></tr></tbody></table>',
            '    </div>',
            '  </div>',
            '  <div class="fwwebex-dev-panel">',
            '    <div class="d-flex justify-content-between align-items-center mb-1"><span class="fwwebex-dev-sub">Rollback Assistido (Revisar antes de executar)</span><span class="badge text-bg-warning" data-gov-aud-risk>Revisar</span></div>',
            '    <div class="small text-muted mb-1" data-gov-aud-summary>Selecione um evento na tabela ao lado para gerar o script de conferencia e rollback assistido.</div>',
            '    <textarea class="fwwebex-dev-code" style="min-height:280px;" data-gov-aud-sql spellcheck="false" placeholder="-- Selecione uma linha da auditoria..."></textarea>',
            '  </div>',
            '</div>'
        ].join('');

        var footRight = '<button type="button" class="btn btn-sm btn-outline-secondary" data-gov-aud-copy>Copiar Script</button>' +
            '<button type="button" class="btn btn-sm btn-primary" data-gov-aud-send-sql>Abrir no Console SQL</button>';

        var shell = createStandardModal(
            'Auditoria JSONL & Rollback Assistido',
            'Trilha persistida em <code>\\fwwebex\\webexdbengine\\&lt;emp&gt;\\&lt;fil&gt;\\audit\\</code> (NX-034)',
            bodyHtml,
            'Consultando diretorio de auditoria...',
            footRight,
            'Auditoria JSONL e Rollback Assistido'
        );
        var el = shell.backdrop;
        var entries = [];

        function selectEntry(idx) {
            el.querySelectorAll('[data-gov-aud-rows] tr').forEach(function (tr, i) {
                tr.classList.toggle('is-selected', i === idx);
            });
            var item = entries[idx];
            if (!item) return;
            var rb = buildRollbackScript(item, { fallbackTable: currentTable });
            var sqlBox = el.querySelector('[data-gov-aud-sql]');
            var sumBox = el.querySelector('[data-gov-aud-summary]');
            var riskBadge = el.querySelector('[data-gov-aud-risk]');
            if (sqlBox) sqlBox.value = rb.sql;
            if (sumBox) sumBox.textContent = rb.summary;
            if (riskBadge) {
                riskBadge.textContent = 'Risco: ' + rb.risk;
                riskBadge.className = 'badge ' + (rb.risk === 'HIGH' ? 'text-bg-danger' : (rb.risk === 'LOW' ? 'text-bg-success' : 'text-bg-warning'));
            }
        }

        function loadAudit() {
            var payload = {
                file: (el.querySelector('[data-gov-aud-file]') || {}).value || '',
                dateFrom: (el.querySelector('[data-gov-aud-from]') || {}).value || '',
                dateTo: (el.querySelector('[data-gov-aud-to]') || {}).value || '',
                user: (el.querySelector('[data-gov-aud-user]') || {}).value || '',
                target: (el.querySelector('[data-gov-aud-target]') || {}).value || '',
                status: (el.querySelector('[data-gov-aud-status]') || {}).value || 'ALL',
                search: (el.querySelector('[data-gov-aud-search]') || {}).value || '',
                limit: 300
            };
            var tbody = el.querySelector('[data-gov-aud-rows]');
            if (tbody) tbody.innerHTML = '<tr><td colspan="6" class="text-muted">Consultando logs JSONL no servidor...</td></tr>';

            invokeAction(sendAction, 'AUDIT_LIST', payload).then(function (res) {
                if (!res || !res.ok) {
                    if (tbody) tbody.innerHTML = '<tr><td colspan="6" class="text-danger">' + esc((res && res.error) || 'Falha ao carregar auditoria.') + '</td></tr>';
                    return;
                }
                entries = Array.isArray(res.entries) ? res.entries : [];
                var dirEl = el.querySelector('[data-gov-foot-status]');
                if (dirEl && res.auditDir) dirEl.textContent = 'Diretorio: ' + res.auditDir;
                var cntEl = el.querySelector('[data-gov-aud-count]');
                if (cntEl) cntEl.textContent = String(res.returned || entries.length) + ' / ' + String(res.totalMatched || entries.length);

                var fileSel = el.querySelector('[data-gov-aud-file]');
                if (fileSel && Array.isArray(res.files) && fileSel.options.length <= 1) {
                    res.files.forEach(function (f) {
                        var opt = document.createElement('option');
                        opt.value = f.name || '';
                        opt.textContent = (f.name || '') + (f.size != null ? (' (' + f.size + ' B)') : '');
                        fileSel.appendChild(opt);
                    });
                }

                if (!entries.length) {
                    if (tbody) tbody.innerHTML = '<tr><td colspan="6" class="text-muted">Nenhum evento encontrado para os filtros informados.</td></tr>';
                    return;
                }

                if (tbody) {
                    tbody.innerHTML = entries.map(function (it, idx) {
                        var badge = it.ok === false
                            ? '<span class="badge text-bg-danger">ERRO</span>'
                            : '<span class="badge text-bg-success">OK</span>';
                        return '<tr data-aud-idx="' + idx + '">' +
                            '<td class="text-nowrap">' + esc(it.ts || '') + '</td>' +
                            '<td>' + esc(it.user || '') + '</td>' +
                            '<td><code>' + esc(it.action || '') + '</code></td>' +
                            '<td><strong>' + esc(it.target || '') + '</strong></td>' +
                            '<td>' + badge + '</td>' +
                            '<td>' + esc(it.detail || '') + '</td>' +
                        '</tr>';
                    }).join('');
                    tbody.querySelectorAll('tr[data-aud-idx]').forEach(function (tr) {
                        tr.addEventListener('click', function () {
                            selectEntry(Number(tr.getAttribute('data-aud-idx')));
                        });
                    });
                    selectEntry(0);
                }
            });
        }

        el.querySelector('[data-gov-aud-load]').addEventListener('click', loadAudit);
        el.querySelector('[data-gov-aud-copy]').addEventListener('click', function () {
            var sql = (el.querySelector('[data-gov-aud-sql]') || {}).value || '';
            if (sql) copyText(sql);
        });
        el.querySelector('[data-gov-aud-send-sql]').addEventListener('click', function () {
            var sql = (el.querySelector('[data-gov-aud-sql]') || {}).value || '';
            if (sql && onOpenSql) {
                shell.close();
                onOpenSql(sql);
            }
        });

        loadAudit();
    }

    // -------------------------------------------------------------------------
    // Modal 2: Navegacao Pai <-> Filho via SX9 (padrao Gerador de JOINs)
    // -------------------------------------------------------------------------
    function openSx9NavigateModal(opts) {
        if (typeof document === 'undefined') return;
        var o = opts || {};
        var table = cleanIdent(o.table || '');
        var alias = deriveAlias(o.alias || table);
        var row = o.row || {};
        var sendAction = o.sendAction;
        var onOpenTableWithWhere = typeof o.onOpenTableWithWhere === 'function' ? o.onOpenTableWithWhere : null;
        var onOpenSql = typeof o.onOpenSql === 'function' ? o.onOpenSql : null;

        var recVal = row.R_E_C_N_O_ != null ? row.R_E_C_N_O_ : (row.r_e_c_n_o_ != null ? row.r_e_c_n_o_ : '');
        var previewKeys = Object.keys(row).filter(function (k) {
            var u = k.toUpperCase();
            return u !== 'R_E_C_N_O_' && u !== 'D_E_L_E_T_' && u !== 'R_E_C_D_E_L_' && String(row[k] == null ? '' : row[k]).trim() !== '';
        }).slice(0, 6);

        var pillsHtml = previewKeys.map(function (k) {
            return '<span class="fwwebex-dbsdu-gov-row-pill"><strong>' + esc(k) + '</strong>=' + esc(String(row[k]).trim()) + '</span>';
        }).join(' ');

        var bodyHtml = [
            '<div class="fwwebex-dev-bar">',
            '  <select class="form-select form-select-sm" style="width:auto;min-width:210px;" data-gov-sx9-dir>',
            '    <option value="CHILD" selected>Filhas (Pai -&gt; Filho)</option>',
            '    <option value="PARENT">Pais (Filho -&gt; Pai)</option>',
            '    <option value="ALL">Todas direcoes</option>',
            '  </select>',
            '  <input type="text" class="form-control form-control-sm" style="max-width:260px;" data-gov-sx9-search placeholder="Filtrar SX9 (ex: SRB, SC6, MAT)...">',
            '  <button type="button" class="btn btn-sm btn-outline-primary" data-gov-sx9-load>Consultar SX9</button>',
            '  <label class="small d-flex align-items-center gap-1 ms-auto"><input type="checkbox" checked data-gov-sx9-autosync> Auto-sync ao navegar no Pai</label>',
            '</div>',
            '<div class="d-flex flex-wrap align-items-center gap-1">' + pillsHtml + '</div>',
            '<div class="fwwebex-dev-split">',
            '  <div class="fwwebex-dev-panel">',
            '    <div class="fwwebex-dev-sub mb-1" data-gov-sx9-count>Relacionamentos SX9</div>',
            '    <div class="fwwebex-dbsdu-gov-rel-list" data-gov-sx9-list><div class="text-muted small">Consultando relacionamentos SX9...</div></div>',
            '  </div>',
            '  <div class="fwwebex-dev-panel">',
            '    <div class="fwwebex-dev-sub mb-1">Preview do filtro WHERE &amp; SQL da tabela relacionada</div>',
            '    <textarea class="fwwebex-dev-code" style="min-height:280px;" data-gov-sx9-preview spellcheck="false" readonly></textarea>',
            '  </div>',
            '</div>'
        ].join('');

        var footRight = '<button type="button" class="btn btn-sm btn-outline-secondary" data-gov-sx9-open-sql disabled>Abrir no Console SQL</button>' +
            '<button type="button" class="btn btn-sm btn-primary" data-gov-sx9-open-tab disabled>Abrir Aba Filtrada</button>';

        var shell = createStandardModal(
            'Navegacao Pai -> Filho (Dicionario SX9)',
            'Tabela origem: <strong>' + esc(table || alias) + '</strong> (' + esc(alias) + ')' + (recVal ? (' &middot; R_E_C_N_O_ ' + esc(recVal)) : ''),
            bodyHtml,
            'Selecione um relacionamento SX9 para abrir a aba filtrada.',
            footRight,
            'Navegacao Pai para Filho via SX9'
        );
        var el = shell.backdrop;
        var plans = [];
        var selectedIdx = -1;

        function selectPlan(idx) {
            selectedIdx = idx;
            el.querySelectorAll('.fwwebex-dbsdu-gov-rel-card').forEach(function (card, i) {
                card.classList.toggle('is-selected', i === idx);
            });
            var item = plans[idx];
            var prevEl = el.querySelector('[data-gov-sx9-preview]');
            var btnTab = el.querySelector('[data-gov-sx9-open-tab]');
            var btnSql = el.querySelector('[data-gov-sx9-open-sql]');
            var stEl = el.querySelector('[data-gov-foot-status]');
            if (!item) {
                if (prevEl) prevEl.value = '';
                if (btnTab) btnTab.disabled = true;
                if (btnSql) btnSql.disabled = true;
                return;
            }
            var pl = item.plan;
            var sqlText = '-- Relacionamento SX9: ' + (item.rel.dom || '') + '.' + (pl.expDom || '') + ' <-> ' + (item.rel.cdom || '') + '.' + (pl.expCdom || '') + '\n' +
                'SELECT *\nFROM ' + pl.targetTable + '\n' +
                (pl.where ? ('WHERE ' + pl.where + ';') : '-- (nenhum campo correspondente na linha atual)');
            if (prevEl) prevEl.value = sqlText;
            if (btnTab) btnTab.disabled = false;
            if (btnSql) btnSql.disabled = false;
            if (stEl) {
                stEl.textContent = pl.where
                    ? ('Filtro pronto para ' + pl.targetTable + ': WHERE ' + pl.where)
                    : ('Atencao: nenhum campo chave encontrado na linha atual para ' + pl.targetTable + '.');
            }
        }

        function openSelectedTab() {
            var item = plans[selectedIdx];
            if (!item || !onOpenTableWithWhere) return;
            var autoSync = !!(el.querySelector('[data-gov-sx9-autosync]') && el.querySelector('[data-gov-sx9-autosync]').checked);
            shell.close();
            onOpenTableWithWhere(item.plan.targetTable, item.plan.where, {
                autoSync: autoSync,
                rel: item.rel,
                parentTable: table || alias,
                parentAlias: alias
            });
        }

        function loadRelations() {
            var dir = (el.querySelector('[data-gov-sx9-dir]') || {}).value || 'CHILD';
            var search = (el.querySelector('[data-gov-sx9-search]') || {}).value || '';
            var listEl = el.querySelector('[data-gov-sx9-list]');
            var cntEl = el.querySelector('[data-gov-sx9-count]');
            if (listEl) listEl.innerHTML = '<div class="text-muted small">Consultando dicionario SX9...</div>';

            invokeAction(sendAction, 'TABLE_RELATIONS', {
                table: table || alias,
                direction: dir,
                search: search,
                limit: 80,
                offset: 0
            }).then(function (res) {
                if (!res || !res.ok) {
                    if (listEl) listEl.innerHTML = '<div class="text-danger small">' + esc((res && res.error) || 'Falha ao consultar SX9.') + '</div>';
                    return;
                }
                var rels = Array.isArray(res.relations) ? res.relations : [];
                if (cntEl) cntEl.textContent = 'Exibindo ' + rels.length + ' de ' + (res.total || rels.length) + ' relacionamento(s)';
                if (!rels.length) {
                    plans = [];
                    selectPlan(-1);
                    if (listEl) listEl.innerHTML = '<div class="text-muted small">' + esc(res.notice || 'Nenhum relacionamento SX9 encontrado para este filtro.') + '</div>';
                    return;
                }

                plans = rels.map(function (rel) {
                    return { rel: rel, plan: buildSx9DrillDownFilter(rel, row, alias) };
                });

                listEl.innerHTML = plans.map(function (item, idx) {
                    var rel = item.rel;
                    var pl = item.plan;
                    var dirBadge = pl.direction === 'CHILD'
                        ? '<span class="badge text-bg-success">Filha</span>'
                        : '<span class="badge text-bg-info">Pai</span>';
                    var desc = rel.targetDesc || rel.description || '';
                    return '<div class="fwwebex-dbsdu-gov-rel-card" data-sx9-card="' + idx + '">' +
                        '<div class="d-flex justify-content-between align-items-center gap-2">' +
                            '<div><strong>' + esc(pl.targetAlias) + '</strong> ' + dirBadge + ' <span class="small text-muted">' + esc(pl.targetTable) + (desc ? (' &middot; ' + esc(desc)) : '') + '</span></div>' +
                            '<button type="button" class="btn btn-sm btn-outline-primary py-0 px-2" data-sx9-quick-open="' + idx + '">Abrir</button>' +
                        '</div>' +
                        '<div class="small text-muted"><code>' + esc(rel.dom || '') + '.' + esc(pl.expDom || '') + '</code> &#8596; <code>' + esc(rel.cdom || '') + '.' + esc(pl.expCdom || '') + '</code></div>' +
                        '<div class="fwwebex-dbsdu-gov-rel-where">WHERE ' + esc(pl.where || '(sem campos correspondentes na linha atual)') + '</div>' +
                    '</div>';
                }).join('');

                listEl.querySelectorAll('[data-sx9-card]').forEach(function (card) {
                    card.addEventListener('click', function (ev) {
                        if (ev.target && ev.target.closest && ev.target.closest('button')) return;
                        selectPlan(Number(card.getAttribute('data-sx9-card')));
                    });
                    card.addEventListener('dblclick', function () {
                        selectPlan(Number(card.getAttribute('data-sx9-card')));
                        openSelectedTab();
                    });
                });
                listEl.querySelectorAll('[data-sx9-quick-open]').forEach(function (btn) {
                    btn.addEventListener('click', function () {
                        selectPlan(Number(btn.getAttribute('data-sx9-quick-open')));
                        openSelectedTab();
                    });
                });
                selectPlan(0);
            });
        }

        el.querySelector('[data-gov-sx9-load]').addEventListener('click', loadRelations);
        el.querySelector('[data-gov-sx9-dir]').addEventListener('change', loadRelations);
        el.querySelector('[data-gov-sx9-search]').addEventListener('keydown', function (ev) {
            if (ev.key === 'Enter') loadRelations();
        });
        el.querySelector('[data-gov-sx9-open-tab]').addEventListener('click', openSelectedTab);
        el.querySelector('[data-gov-sx9-open-sql]').addEventListener('click', function () {
            var item = plans[selectedIdx];
            if (!item || !onOpenSql) return;
            var pl = item.plan;
            var sql = 'SELECT * FROM ' + pl.targetTable + (pl.where ? ('\nWHERE ' + pl.where) : '') + ';';
            shell.close();
            onOpenSql(sql);
        });

        loadRelations();
    }

    // -------------------------------------------------------------------------
    // Modal 3: Data Profiling por Coluna (padrao Gerador de JOINs)
    // -------------------------------------------------------------------------
    function openDataProfilingModal(opts) {
        if (typeof document === 'undefined') return;
        var o = opts || {};
        var table = cleanIdent(o.table || '');
        var connector = o.connector || 'TOPCONN';
        var sqliteFile = o.sqliteFile || '';
        var where = o.where || '';
        var delMode = o.delMode || 'ACTIVE';
        var rows = Array.isArray(o.rows) ? o.rows : [];
        var sendAction = o.sendAction;
        var onApplyWhere = typeof o.onApplyWhere === 'function' ? o.onApplyWhere : null;
        var onOpenSql = typeof o.onOpenSql === 'function' ? o.onOpenSql : null;

        var colSet = [];
        var seen = {};
        (Array.isArray(o.columns) ? o.columns : []).forEach(function (c) {
            var nm = typeof c === 'string' ? c : (c && (c.name || c.field));
            if (nm && !seen[nm]) { seen[nm] = true; colSet.push(nm); }
        });
        (Array.isArray(o.metaFields) ? o.metaFields : []).forEach(function (f) {
            var nm = f && (f.name || f.field);
            if (nm && !seen[nm]) { seen[nm] = true; colSet.push(nm); }
        });

        var initialCol = o.initialColumn || colSet.find(function (c) {
            var u = c.toUpperCase();
            return u !== 'R_E_C_N_O_' && u !== 'D_E_L_E_T_' && u !== 'R_E_C_D_E_L_';
        }) || colSet[0] || '';

        var colOptions = colSet.map(function (c) {
            return '<option value="' + esc(c) + '"' + (c === initialCol ? ' selected' : '') + '>' + esc(c) + '</option>';
        }).join('');

        var bodyHtml = [
            '<div class="fwwebex-dbsdu-gov-filters">',
            '  <div><label>Coluna</label><select class="form-select form-select-sm" data-gov-prof-col>' + colOptions + '</select></div>',
            '  <div><label>Escopo da Analise</label><select class="form-select form-select-sm" data-gov-prof-mode><option value="SERVER">Tabela Completa (Servidor SQL)</option><option value="LOCAL">Pagina Atual (Instantaneo - ' + rows.length + ' linhas)</option></select></div>',
            '  <div><label>Top N Valores</label><select class="form-select form-select-sm" data-gov-prof-top><option value="10" selected>Top 10</option><option value="20">Top 20</option><option value="30">Top 30</option></select></div>',
            '  <div><button type="button" class="btn btn-sm btn-primary w-100" data-gov-prof-run>Analisar Coluna</button></div>',
            '</div>',
            '<div class="fwwebex-dbsdu-gov-kpis" data-gov-prof-kpis></div>',
            '<div class="fwwebex-dev-panel">',
            '  <div class="d-flex justify-content-between align-items-center mb-1"><span class="fwwebex-dev-sub">Distribuicao de Frequencia (Top Valores)</span><span class="badge text-bg-secondary" data-gov-prof-src>-</span></div>',
            '  <div class="fwwebex-dbsdu-gov-bars" data-gov-prof-bars><div class="text-muted small">Selecione uma coluna para iniciar o Data Profiling.</div></div>',
            '</div>'
        ].join('');

        var footRight = '<button type="button" class="btn btn-sm btn-outline-primary" data-gov-prof-sql>Abrir Query no Console SQL</button>';

        var shell = createStandardModal(
            'Data Profiling por Coluna',
            'Tabela: <strong>' + esc(table || '-') + '</strong>' + (where ? (' &middot; WHERE: <code>' + esc(where) + '</code>') : ''),
            bodyHtml,
            'Clique em Filtrar em qualquer valor do Top N para filtrar a tabela ativa.',
            footRight,
            'Data Profiling por Coluna'
        );
        var el = shell.backdrop;

        function renderProfile(prof, col) {
            var kpiEl = el.querySelector('[data-gov-prof-kpis]');
            var barsEl = el.querySelector('[data-gov-prof-bars]');
            var srcEl = el.querySelector('[data-gov-prof-src]');
            if (srcEl) srcEl.textContent = prof.source || 'SERVER';

            var kpis = [
                { lbl: 'Total de Linhas', val: String(prof.totalRows || 0), sub: 'Escopo analisado' },
                { lbl: 'Valores Distintos', val: String(prof.distinctCount || 0), sub: (prof.distinctPct || 0) + '% cardinalidade' },
                { lbl: 'Nulos / Vazios', val: String(prof.nullCount || 0), sub: (prof.nullPct || 0) + '% do total' },
                { lbl: 'Minimo', val: prof.minVal !== '' && prof.minVal != null ? String(prof.minVal) : '-', sub: 'Menor valor' },
                { lbl: 'Maximo', val: prof.maxVal !== '' && prof.maxVal != null ? String(prof.maxVal) : '-', sub: 'Maior valor' }
            ];
            if (prof.isNumeric) {
                kpis.push({ lbl: 'Media', val: prof.avgVal != null ? String(prof.avgVal) : '-', sub: 'Numerico' });
                kpis.push({ lbl: 'Soma', val: prof.sumVal != null ? String(prof.sumVal) : '-', sub: 'Acumulado' });
            }

            if (kpiEl) {
                kpiEl.innerHTML = kpis.map(function (k) {
                    return '<div class="fwwebex-dbsdu-gov-kpi">' +
                        '<div class="fwwebex-dbsdu-gov-kpi-lbl">' + esc(k.lbl) + '</div>' +
                        '<div class="fwwebex-dbsdu-gov-kpi-val">' + esc(k.val) + '</div>' +
                        '<div class="fwwebex-dbsdu-gov-kpi-sub">' + esc(k.sub) + '</div>' +
                    '</div>';
                }).join('');
            }

            var top = Array.isArray(prof.topValues) ? prof.topValues : [];
            if (!top.length) {
                if (barsEl) barsEl.innerHTML = '<div class="text-muted small">Nenhum valor frequente encontrado para esta coluna.</div>';
                return;
            }
            var maxCnt = Math.max.apply(null, top.map(function (t) { return Number(t.count) || 1; })) || 1;
            if (barsEl) {
                barsEl.innerHTML = top.map(function (t, idx) {
                    var widthPct = Math.max(2, Math.round(((Number(t.count) || 0) * 100) / maxCnt));
                    return '<div class="fwwebex-dbsdu-gov-bar-row">' +
                        '<div class="fwwebex-dbsdu-gov-bar-val" title="' + esc(t.value) + '">' + esc(t.value) + '</div>' +
                        '<div class="fwwebex-dbsdu-gov-bar-track"><div class="fwwebex-dbsdu-gov-bar-fill" style="width:' + widthPct + '%"></div></div>' +
                        '<div class="fwwebex-dbsdu-gov-bar-num">' + esc(t.count) + ' (' + esc(t.pct) + '%)</div>' +
                        (onApplyWhere && t.value !== '(vazio/nulo)' ? '<button type="button" class="btn btn-sm btn-outline-secondary py-0 px-2" data-prof-flt="' + idx + '">Filtrar</button>' : '<span></span>') +
                    '</div>';
                }).join('');

                barsEl.querySelectorAll('[data-prof-flt]').forEach(function (btn) {
                    btn.addEventListener('click', function () {
                        var item = top[Number(btn.getAttribute('data-prof-flt'))];
                        if (!item || !onApplyWhere) return;
                        var rhs = prof.isNumeric ? String(item.value) : sqlQuote(item.value);
                        shell.close();
                        onApplyWhere(cleanIdent(col) + ' = ' + rhs);
                    });
                });
            }
        }

        function runProfile() {
            var col = (el.querySelector('[data-gov-prof-col]') || {}).value || '';
            var mode = (el.querySelector('[data-gov-prof-mode]') || {}).value || 'SERVER';
            var topN = Number((el.querySelector('[data-gov-prof-top]') || {}).value) || 10;
            if (!col) return;

            if (mode === 'LOCAL' || !sendAction || !table) {
                renderProfile(computeLocalProfile(rows, col, topN), col);
                return;
            }
            var barsEl = el.querySelector('[data-gov-prof-bars]');
            if (barsEl) barsEl.innerHTML = '<div class="text-muted small">Calculando estatisticas no servidor...</div>';

            invokeAction(sendAction, 'PROFILE_COLUMN', {
                table: table,
                column: col,
                connector: connector,
                sqliteFile: sqliteFile,
                where: where,
                delMode: delMode,
                topN: topN
            }).then(function (res) {
                if (res && res.ok) {
                    renderProfile(res, col);
                } else {
                    var fallback = computeLocalProfile(rows, col, topN);
                    fallback.source = 'CLIENT_FALLBACK';
                    renderProfile(fallback, col);
                }
            });
        }

        el.querySelector('[data-gov-prof-run]').addEventListener('click', runProfile);
        el.querySelector('[data-gov-prof-col]').addEventListener('change', runProfile);
        el.querySelector('[data-gov-prof-mode]').addEventListener('change', runProfile);
        el.querySelector('[data-gov-prof-sql]').addEventListener('click', function () {
            var col = cleanIdent((el.querySelector('[data-gov-prof-col]') || {}).value || '');
            if (!col || !table || !onOpenSql) return;
            var sql = 'SELECT ' + col + ', COUNT(*) AS QTD\nFROM ' + table + (where ? ('\nWHERE ' + where) : '') + '\nGROUP BY ' + col + '\nORDER BY QTD DESC;';
            shell.close();
            onOpenSql(sql);
        });

        if (initialCol) runProfile();
    }


    // -------------------------------------------------------------------------
    // 4. Delegacao ao componente generico de Core FWWebEx.FilterBuilder
    // -------------------------------------------------------------------------
    function combineWhereClauses(baseWhere, extraWhere) {
        if (root.FilterBuilder && typeof root.FilterBuilder.combineWhereClauses === 'function') {
            return root.FilterBuilder.combineWhereClauses(baseWhere, extraWhere);
        }
        var b = String(baseWhere || '').trim();
        var e = String(extraWhere || '').trim();
        return (b && e) ? (b + ' AND (' + e + ')') : (b || e || '');
    }

    function buildFilterExpression(nodes, fieldsMeta) {
        if (root.FilterBuilder && typeof root.FilterBuilder.buildExpression === 'function') {
            return root.FilterBuilder.buildExpression(nodes, fieldsMeta);
        }
        return '';
    }

    function openFilterBuilderModal(opts) {
        if (root.FilterBuilder && typeof root.FilterBuilder.openModal === 'function') {
            return root.FilterBuilder.openModal(opts || {});
        }
        return null;
    }

    root.DBStudioGov = {
        buildRollbackScript: buildRollbackScript,
        buildSx9DrillDownFilter: buildSx9DrillDownFilter,
        computeLocalProfile: computeLocalProfile,
        combineWhereClauses: combineWhereClauses,
        buildFilterExpression: buildFilterExpression,
        openAuditModal: openAuditModal,
        openSx9NavigateModal: openSx9NavigateModal,
        openDataProfilingModal: openDataProfilingModal,
        openFilterBuilderModal: openFilterBuilderModal
    };
})(typeof window !== 'undefined' ? window : globalThis);
