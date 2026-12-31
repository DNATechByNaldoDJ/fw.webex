(function (global) {
    'use strict';

    var root = global.FWWebEx || (global.FWWebEx = {});
    if (root.DBStudio && root.DBStudio.__loaded) return;

    if (!root.Loading) {
        (function () {
            var _asset = '';
            var _depth = 0;
            var _el = null;
            function ensureEl() {
                if (typeof document === 'undefined' || !document.body) return null;
                if (_el && document.body.contains(_el)) return _el;
                var existing = document.getElementById('fwwebex_loading_overlay');
                if (existing) { _el = existing; return _el; }
                _el = document.createElement('div');
                _el.id = 'fwwebex_loading_overlay';
                _el.className = 'fwwebex-loading-overlay';
                _el.setAttribute('role', 'status');
                _el.setAttribute('aria-live', 'polite');
                _el.style.display = 'none';
                document.body.appendChild(_el);
                return _el;
            }
            function show(title, subtitle) {
                _depth++;
                var el = ensureEl();
                if (!el) return;
                var imgHtml = _asset
                    ? '<img class="fwwebex-loading-svg" src="' + _asset + '" alt="FWWebEx - Carregando" />'
                    : '<div class="spinner-border text-info" role="status" aria-hidden="true"></div>';
                el.innerHTML =
                    '<div class="fwwebex-loading-card">' +
                        imgHtml +
                        '<div class="fwwebex-loading-title">' + esc(title || 'Processando...') + '</div>' +
                        (subtitle ? '<div class="fwwebex-loading-sub">' + esc(subtitle) + '</div>' : '') +
                    '</div>';
                el.style.display = 'flex';
            }
            function hide(force) {
                _depth = force ? 0 : Math.max(0, _depth - 1);
                if (_depth > 0) return;
                if (_el) _el.style.display = 'none';
            }
            function runAsync(title, subtitle, fn) {
                if (typeof fn !== 'function') return Promise.resolve(false);
                show(title, subtitle);
                return new Promise(function (resolve) {
                    var go = function () {
                        setTimeout(function () {
                            try {
                                var res = fn();
                                if (res && typeof res.then === 'function') {
                                    res.then(function (v) { hide(); resolve(v); }, function () { hide(); resolve(false); });
                                } else {
                                    hide();
                                    resolve(res);
                                }
                            } catch (e) {
                                hide();
                                resolve(false);
                            }
                        }, 24);
                    };
                    if (typeof global.requestAnimationFrame === 'function') {
                        global.requestAnimationFrame(go);
                    } else {
                        go();
                    }
                });
            }
            function update(title, subtitle) {
                if (!_el || _el.style.display === 'none') return;
                var tEl = _el.querySelector('.fwwebex-loading-title');
                if (tEl && title != null) tEl.textContent = String(title);
                var sEl = _el.querySelector('.fwwebex-loading-sub');
                if (subtitle != null) {
                    if (sEl) {
                        sEl.textContent = String(subtitle);
                    } else {
                        var card = _el.querySelector('.fwwebex-loading-card');
                        if (card) {
                            var subDiv = document.createElement('div');
                            subDiv.className = 'fwwebex-loading-sub';
                            subDiv.textContent = String(subtitle);
                            card.appendChild(subDiv);
                        }
                    }
                }
            }
            root.Loading = {
                setAsset: function (uri) { if (uri) _asset = String(uri); },
                getAsset: function () { return _asset; },
                show: show,
                update: update,
                hide: hide,
                runAsync: runAsync
            };
        })();
    }

    function esc(v) { if (typeof window !== 'undefined' && window.FWWebEx && window.FWWebEx.Safe) return window.FWWebEx.Safe.escHtml(v);
        return String(v == null ? '' : v)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;');
    }

    function formatElapsedMs(ms, verbose) {
        var n = Number(ms);
        if (!isFinite(n) || n < 0) return '';
        var rounded = Math.round(n);
        var shortTxt;
        if (rounded < 1000) {
            shortTxt = rounded + ' ms';
        } else if (rounded < 60000) {
            shortTxt = (rounded / 1000).toFixed(2) + 's';
        } else {
            var mins = Math.floor(rounded / 60000);
            var secs = ((rounded % 60000) / 1000).toFixed(1);
            shortTxt = mins + 'm ' + secs + 's';
        }
        if (verbose && rounded >= 1000) return shortTxt + ' (' + rounded + ' ms)';
        return shortTxt;
    }

    function validParentheses(s) {
        var depth = 0;
        var str = String(s || '');
        for (var i = 0; i < str.length; i++) {
            if (str[i] === '(') depth++;
            else if (str[i] === ')') {
                depth--;
                if (depth < 0) return false;
            }
        }
        return depth === 0;
    }

    function normalizeReplaceAssignments(list) {
        var out = [];
        (Array.isArray(list) ? list : []).forEach(function (it) {
            if (!it) return;
            var fld = String(it.field || '').trim();
            if (!fld) return;
            out.push({
                field: fld,
                value: it.value == null ? '' : String(it.value),
                isExpr: !!it.isExpr
            });
        });
        return out;
    }

    function validateReplaceAssignments(list) {
        var norm = normalizeReplaceAssignments(list);
        if (!norm.length) return { ok: false, error: 'Informe ao menos um campo para Replace.', assignments: [] };
        var seen = {};
        for (var i = 0; i < norm.length; i++) {
            var up = norm[i].field.toUpperCase();
            if (up === 'R_E_C_N_O_' || up === 'R_E_C_D_E_L_' || up === 'D_E_L_E_T_') {
                return { ok: false, error: 'Campo de sistema nao permitido: ' + up, assignments: norm };
            }
            if (seen[up]) {
                return { ok: false, error: 'Campo duplicado na lista de Replace: ' + up, assignments: norm };
            }
            if (norm[i].isExpr) {
                var expr = String(norm[i].value || '').trim();
                if (!expr || expr.indexOf(';') !== -1 || expr.indexOf('--') !== -1 || expr.indexOf('/*') !== -1) {
                    return { ok: false, error: 'Expressao invalida para o campo: ' + up, assignments: norm };
                }
            }
            seen[up] = true;
        }
        return { ok: true, error: '', assignments: norm };
    }

    function buildMultiReplaceSql(table, list, where) {
        var norm = normalizeReplaceAssignments(list);
        if (!table || !norm.length) return '';
        var sets = norm.map(function (it) {
            if (it.isExpr) return it.field + ' = ' + String(it.value || '').trim();
            return it.field + " = '" + String(it.value || '').replace(/'/g, "''") + "'";
        });
        var w = String(where || '').trim();
        return 'UPDATE ' + table + ' SET ' + sets.join(', ') + (w ? (' WHERE ' + w) : '');
    }

    function isReadOnlySql(sql) {
        var norm = String(sql || '').trim().replace(/^(--[^\n]*\n)+/gm, '').trim().toUpperCase();
        return /^(SELECT|WITH|SHOW|PRAGMA|EXPLAIN)\b/.test(norm);
    }

    function splitSqlStatements(sql) {
        var s = String(sql || '');
        var out = [];
        var cur = '';
        var inStr = false;
        var inLineComment = false;
        var inBlockComment = false;
        for (var i = 0; i < s.length; i++) {
            var ch = s[i];
            var nxt = i + 1 < s.length ? s[i + 1] : '';
            if (inLineComment) {
                cur += ch;
                if (ch === '\n') inLineComment = false;
                continue;
            }
            if (inBlockComment) {
                cur += ch;
                if (ch === '*' && nxt === '/') {
                    cur += '/';
                    i++;
                    inBlockComment = false;
                }
                continue;
            }
            if (inStr) {
                cur += ch;
                if (ch === "'") {
                    if (nxt === "'") {
                        cur += "'";
                        i++;
                    } else {
                        inStr = false;
                    }
                }
                continue;
            }
            if (ch === '-' && nxt === '-') {
                cur += '--';
                i++;
                inLineComment = true;
                continue;
            }
            if (ch === '/' && nxt === '*') {
                cur += '/*';
                i++;
                inBlockComment = true;
                continue;
            }
            if (ch === "'") {
                cur += ch;
                inStr = true;
                continue;
            }
            if (ch === ';') {
                if (cur.trim()) out.push(cur.trim());
                cur = '';
                continue;
            }
            cur += ch;
        }
        if (cur.trim()) out.push(cur.trim());
        return out;
    }

    function inferSqlTabTitle(stmt, idx) {
        var m = String(stmt || '').match(/\b(?:FROM|INTO|UPDATE)\s+([A-Za-z0-9_."\[\]]+)/i);
        if (m && m[1]) {
            var tbl = m[1].replace(/["\[\]]/g, '').split('.').pop();
            return 'Q' + (idx + 1) + ': ' + tbl;
        }
        return 'Query ' + (idx + 1);
    }

    var SQL_KW_RE = /^\b(SELECT|FROM|WHERE|AND|OR|NOT|IN|IS|NULL|LIKE|BETWEEN|INNER|LEFT|RIGHT|FULL|OUTER|CROSS|JOIN|ON|GROUP|BY|HAVING|ORDER|ASC|DESC|UNION|ALL|DISTINCT|TOP|LIMIT|OFFSET|AS|CASE|WHEN|THEN|ELSE|END|INSERT|INTO|VALUES|UPDATE|SET|DELETE|CREATE|ALTER|DROP|TABLE|INDEX|VIEW|COUNT|SUM|AVG|MIN|MAX|COALESCE|CAST|CONVERT)\b/i;

    function highlightSqlLocal(sql) {
        if (root.CodeHighlight && typeof root.CodeHighlight.highlightSql === 'function') {
            return root.CodeHighlight.highlightSql(sql);
        }
        var s = String(sql || '');
        var out = '';
        var i = 0;
        while (i < s.length) {
            if (s[i] === '-' && s[i + 1] === '-') {
                var nl = s.indexOf('\n', i);
                var endC = nl < 0 ? s.length : nl;
                out += '<span class="fwwebex-sql-cmt">' + esc(s.slice(i, endC)) + '</span>';
                i = endC;
                continue;
            }
            if (s[i] === '/' && s[i + 1] === '*') {
                var endB = s.indexOf('*/', i + 2);
                var stopB = endB < 0 ? s.length : endB + 2;
                out += '<span class="fwwebex-sql-cmt">' + esc(s.slice(i, stopB)) + '</span>';
                i = stopB;
                continue;
            }
            if (s[i] === "'") {
                var j = i + 1;
                while (j < s.length) {
                    if (s[j] === "'" && s[j + 1] === "'") { j += 2; continue; }
                    if (s[j] === "'") { j++; break; }
                    j++;
                }
                out += '<span class="fwwebex-sql-str">' + esc(s.slice(i, j)) + '</span>';
                i = j;
                continue;
            }
            if (/[A-Za-z_]/.test(s[i])) {
                var wEnd = i + 1;
                while (wEnd < s.length && /[A-Za-z0-9_$]/.test(s[wEnd])) wEnd++;
                var word = s.slice(i, wEnd);
                if (SQL_KW_RE.test(word)) {
                    out += '<span class="fwwebex-sql-kw">' + esc(word) + '</span>';
                } else {
                    out += esc(word);
                }
                i = wEnd;
                continue;
            }
            if (/[0-9]/.test(s[i]) && (i === 0 || !/[A-Za-z0-9_]/.test(s[i - 1]))) {
                var nEnd = i + 1;
                while (nEnd < s.length && /[0-9.]/.test(s[nEnd])) nEnd++;
                out += '<span class="fwwebex-sql-num">' + esc(s.slice(i, nEnd)) + '</span>';
                i = nEnd;
                continue;
            }
            out += esc(s[i]);
            i++;
        }
        return out;
    }

    function formatSqlLocal(sql) {
        var src = String(sql || '').trim();
        if (!src) return '';

        // 1. Tokenizer preservando strings, identificadores entre aspas/colchetes e comentarios
        var tokens = [];
        var i = 0;
        var len = src.length;
        while (i < len) {
            var ch = src[i];
            if (/\s/.test(ch)) {
                i++;
                continue;
            }
            if (ch === '-' && src[i + 1] === '-') {
                var eol = src.indexOf('\n', i);
                if (eol < 0) eol = len;
                tokens.push({ type: 'comment', val: src.slice(i, eol).trim() });
                i = eol;
                continue;
            }
            if (ch === '/' && src[i + 1] === '*') {
                var endC = src.indexOf('*/', i + 2);
                if (endC < 0) endC = len - 2;
                tokens.push({ type: 'comment', val: src.slice(i, endC + 2) });
                i = endC + 2;
                continue;
            }
            if (ch === "'" || ch === '"' || ch === '[') {
                var closeCh = ch === '[' ? ']' : ch;
                var j = i + 1;
                while (j < len) {
                    if (src[j] === closeCh) {
                        if (closeCh !== ']' && src[j + 1] === closeCh) { j += 2; continue; }
                        j++;
                        break;
                    }
                    j++;
                }
                tokens.push({ type: 'literal', val: src.slice(i, j) });
                i = j;
                continue;
            }
            if (ch === '(' || ch === ')' || ch === ',' || ch === ';') {
                tokens.push({ type: 'punct', val: ch });
                i++;
                continue;
            }
            var two = src.slice(i, i + 2);
            if (two === '<=' || two === '>=' || two === '<>' || two === '!=' || two === '||') {
                tokens.push({ type: 'op', val: two });
                i += 2;
                continue;
            }
            if ('=<>+-*/%'.indexOf(ch) >= 0) {
                tokens.push({ type: 'op', val: ch });
                i++;
                continue;
            }
            var m = src.slice(i).match(/^[A-Za-z0-9_$.@#]+/);
            if (m) {
                tokens.push({ type: 'word', val: m[0] });
                i += m[0].length;
                continue;
            }
            tokens.push({ type: 'other', val: ch });
            i++;
        }

        // 2. Normaliza palavras-chave e agrupa clausulas compostas
        var upperKws = {
            SELECT: 1, DISTINCT: 1, TOP: 1, FROM: 1, WHERE: 1, AS: 1, ON: 1, AND: 1, OR: 1, NOT: 1,
            IN: 1, IS: 1, NULL: 1, LIKE: 1, BETWEEN: 1, EXISTS: 1, CASE: 1, WHEN: 1, THEN: 1, ELSE: 1, END: 1,
            INNER: 1, LEFT: 1, RIGHT: 1, FULL: 1, OUTER: 1, CROSS: 1, JOIN: 1,
            GROUP: 1, BY: 1, HAVING: 1, ORDER: 1, ASC: 1, DESC: 1,
            UNION: 1, ALL: 1, EXCEPT: 1, INTERSECT: 1,
            LIMIT: 1, OFFSET: 1, FETCH: 1, NEXT: 1, ROWS: 1, ONLY: 1, WITH: 1,
            INSERT: 1, INTO: 1, VALUES: 1, UPDATE: 1, SET: 1, DELETE: 1,
            COALESCE: 1, COUNT: 1, SUM: 1, AVG: 1, MIN: 1, MAX: 1,
            RTRIM: 1, LTRIM: 1, TRIM: 1, UPPER: 1, LOWER: 1, SUBSTRING: 1, CAST: 1, CONVERT: 1
        };
        tokens.forEach(function (t) {
            if (t.type === 'word' && upperKws[t.val.toUpperCase()]) {
                t.val = t.val.toUpperCase();
                t.isKw = true;
            }
        });

        var merged = [];
        for (i = 0; i < tokens.length; i++) {
            var a = tokens[i];
            var b = tokens[i + 1];
            var c = tokens[i + 2];
            if (a.type === 'word' && b && b.type === 'word') {
                var ab = a.val + ' ' + b.val;
                var abc = c && c.type === 'word' ? (ab + ' ' + c.val) : '';
                if (abc === 'LEFT OUTER JOIN' || abc === 'RIGHT OUTER JOIN' || abc === 'FULL OUTER JOIN') {
                    merged.push({ type: 'clause', val: abc });
                    i += 2;
                    continue;
                }
                if (ab === 'LEFT JOIN' || ab === 'RIGHT JOIN' || ab === 'INNER JOIN' || ab === 'FULL JOIN' || ab === 'CROSS JOIN' ||
                    ab === 'GROUP BY' || ab === 'ORDER BY' || ab === 'UNION ALL' || ab === 'INSERT INTO' || ab === 'DELETE FROM' ||
                    ab === 'SELECT DISTINCT') {
                    merged.push({ type: 'clause', val: ab });
                    i += 1;
                    continue;
                }
            }
            if (a.type === 'word' && (a.val === 'SELECT' || a.val === 'FROM' || a.val === 'WHERE' || a.val === 'HAVING' ||
                a.val === 'JOIN' || a.val === 'UNION' || a.val === 'EXCEPT' || a.val === 'INTERSECT' ||
                a.val === 'SET' || a.val === 'VALUES' || a.val === 'LIMIT' || a.val === 'OFFSET')) {
                merged.push({ type: 'clause', val: a.val });
                continue;
            }
            merged.push(a);
        }

        // 3. Emissao formatada com indentacao hierarquica
        var IND = '    ';
        function ind(n) { return new Array(Math.max(0, n) + 1).join(IND); }
        var lines = [];
        var cur = '';
        var indent = 0;
        var clauseStack = [''];
        var parenStack = []; // 'subquery' | 'expr'
        var caseDepth = 0;
        var inBetween = false;
        var fnCallJustClosed = false;

        function pushLine() {
            var t = cur.replace(/[ \t]+$/g, '');
            if (t.length) lines.push(t);
            cur = '';
        }
        function startLine(lvl, text) {
            pushLine();
            cur = ind(lvl) + (text || '');
        }
        function appendToken(text, noSpaceBefore) {
            if (!cur) {
                cur = ind(indent) + text;
                return;
            }
            var last = cur[cur.length - 1];
            if (noSpaceBefore || last === '(' || last === '.' || last === ' ' || last === '\t') {
                cur += text;
            } else {
                cur += ' ' + text;
            }
        }
        function curClause() {
            return clauseStack[clauseStack.length - 1] || '';
        }
        function setCurClause(cl) {
            clauseStack[clauseStack.length - 1] = cl;
        }
        function exprParenDepth() {
            var d = 0;
            for (var k = parenStack.length - 1; k >= 0; k--) {
                if (parenStack[k] === 'subquery') break;
                d++;
            }
            return d;
        }

        for (i = 0; i < merged.length; i++) {
            var tk = merged[i];
            var prev = merged[i - 1];
            var next = merged[i + 1];
            fnCallJustClosed = false;

            if (tk.type === 'comment') {
                startLine(indent, tk.val);
                pushLine();
                continue;
            }
            if (tk.val === ';') {
                cur = cur.replace(/[ \t]+$/g, '') + ';';
                pushLine();
                if (next) lines.push('');
                indent = 0;
                clauseStack = [''];
                parenStack = [];
                caseDepth = 0;
                inBetween = false;
                continue;
            }
            if (tk.type === 'clause') {
                inBetween = false;
                if (tk.val === 'UNION' || tk.val === 'UNION ALL' || tk.val === 'EXCEPT' || tk.val === 'INTERSECT') {
                    pushLine();
                    lines.push(ind(indent) + tk.val);
                    cur = '';
                    setCurClause(tk.val);
                    continue;
                }
                if (tk.val === 'SELECT' || tk.val === 'SELECT DISTINCT') {
                    startLine(indent, tk.val);
                    setCurClause('SELECT');
                    // Quebra para a primeira coluna indentada quando houver multiplas colunas no SELECT
                    var hasCommaInSelect = false;
                    var scanDepth = 0;
                    for (var s = i + 1; s < merged.length; s++) {
                        var st = merged[s];
                        if (st.val === '(') scanDepth++;
                        else if (st.val === ')') { if (scanDepth === 0) break; scanDepth--; }
                        else if (scanDepth === 0 && st.type === 'clause' && (st.val === 'FROM' || st.val === 'WHERE' || st.val === 'UNION' || st.val === 'UNION ALL')) break;
                        else if (scanDepth === 0 && st.val === ',') { hasCommaInSelect = true; break; }
                    }
                    if (hasCommaInSelect) {
                        startLine(indent + 1, '');
                    }
                    continue;
                }
                if (tk.val === 'FROM' || tk.val === 'WHERE' || tk.val === 'HAVING' ||
                    tk.val === 'GROUP BY' || tk.val === 'ORDER BY' ||
                    tk.val === 'LEFT JOIN' || tk.val === 'RIGHT JOIN' || tk.val === 'INNER JOIN' ||
                    tk.val === 'FULL JOIN' || tk.val === 'CROSS JOIN' || tk.val === 'JOIN' ||
                    tk.val === 'LEFT OUTER JOIN' || tk.val === 'RIGHT OUTER JOIN' || tk.val === 'FULL OUTER JOIN' ||
                    tk.val === 'SET' || tk.val === 'VALUES' || tk.val === 'LIMIT' || tk.val === 'OFFSET') {
                    startLine(indent, tk.val);
                    setCurClause(tk.val);
                    continue;
                }
                startLine(indent, tk.val);
                setCurClause(tk.val);
                continue;
            }

            // Subquery "(" seguido de SELECT
            if (tk.val === '(') {
                var isSubquery = !!(next && next.type === 'clause' && (next.val === 'SELECT' || next.val === 'SELECT DISTINCT'));
                if (isSubquery) {
                    appendToken('(');
                    parenStack.push('subquery');
                    clauseStack.push('');
                    indent++;
                    pushLine();
                } else {
                    var isFnCall = !!(prev && prev.type === 'word' && !prev.isKw) ||
                        !!(prev && prev.type === 'word' && /^(COALESCE|COUNT|SUM|AVG|MIN|MAX|RTRIM|LTRIM|TRIM|UPPER|LOWER|SUBSTRING|CAST|CONVERT)$/.test(prev.val));
                    appendToken('(', isFnCall);
                    parenStack.push('expr');
                }
                continue;
            }

            if (tk.val === ')') {
                var pType = parenStack.length ? parenStack.pop() : 'expr';
                if (pType === 'subquery') {
                    clauseStack.pop();
                    indent = Math.max(0, indent - 1);
                    startLine(indent, ')');
                } else {
                    cur = cur.replace(/[ \t]+$/g, '') + ')';
                    fnCallJustClosed = true;
                }
                continue;
            }

            if (tk.val === ',') {
                cur = cur.replace(/[ \t]+$/g, '') + ',';
                var cl = curClause();
                if (exprParenDepth() === 0 && caseDepth === 0 && (cl === 'SELECT' || cl === 'GROUP BY' || cl === 'ORDER BY' || cl === 'SET')) {
                    startLine(indent + 1, '');
                }
                continue;
            }

            if (tk.type === 'word' && tk.val === 'CASE') {
                appendToken('CASE');
                caseDepth++;
                continue;
            }
            if (tk.type === 'word' && (tk.val === 'WHEN' || tk.val === 'ELSE') && caseDepth > 0) {
                if (exprParenDepth() === 0) {
                    startLine(indent + 1 + caseDepth, tk.val);
                } else {
                    appendToken(tk.val);
                }
                continue;
            }
            if (tk.type === 'word' && tk.val === 'END' && caseDepth > 0) {
                if (exprParenDepth() === 0) {
                    startLine(indent + caseDepth, 'END');
                } else {
                    appendToken('END');
                }
                caseDepth = Math.max(0, caseDepth - 1);
                continue;
            }
            if (tk.type === 'word' && tk.val === 'BETWEEN') {
                inBetween = true;
                appendToken('BETWEEN');
                continue;
            }
            if (tk.type === 'word' && tk.val === 'ON' && curClause().indexOf('JOIN') >= 0 && exprParenDepth() === 0) {
                startLine(indent + 1, 'ON');
                continue;
            }
            if (tk.type === 'word' && (tk.val === 'AND' || tk.val === 'OR')) {
                if (tk.val === 'AND' && inBetween) {
                    inBetween = false;
                    appendToken('AND');
                    continue;
                }
                var cCl = curClause();
                if (exprParenDepth() === 0 && caseDepth === 0 && (cCl === 'WHERE' || cCl === 'HAVING' || cCl.indexOf('JOIN') >= 0)) {
                    startLine(indent + 1, tk.val);
                    continue;
                }
            }

            appendToken(tk.val, false);
        }
        pushLine();
        return lines.join('\n').replace(/\n{3,}/g, '\n\n').trim();
    }

    function stripHtmlLocal(txt) {
        return String(txt || '')
            .replace(/<[^>]+>/g, '')
            .replace(/&nbsp;/gi, ' ')
            .replace(/&amp;/gi, '&')
            .replace(/&lt;/gi, '<')
            .replace(/&gt;/gi, '>')
            .replace(/&quot;/gi, '"')
            .trim();
    }

    function toDelim(columns, rows, sep) {
        var d = sep || ';';
        var cols = (columns || []).map(function (c) { return typeof c === 'string' ? c : c.name; });
        var lines = [cols.join(d)];
        (rows || []).forEach(function (r) {
            lines.push(cols.map(function (c) {
                var val = r && r[c] != null ? String(r[c]) : '';
                if (val.indexOf(d) >= 0 || val.indexOf('"') >= 0 || val.indexOf('\n') >= 0) {
                    return '"' + val.replace(/"/g, '""') + '"';
                }
                return val;
            }).join(d));
        });
        return '\uFEFF' + lines.join('\r\n');
    }

    function toXml(columns, rows, rootTag) {
        var cols = (columns || []).map(function (c) { return typeof c === 'string' ? c : c.name; });
        var tag = rootTag || 'table';
        var out = ['<?xml version="1.0" encoding="UTF-8"?>', '<' + tag + '>'];
        (rows || []).forEach(function (r) {
            out.push('  <row>');
            cols.forEach(function (c) {
                var safeTag = String(c).replace(/[^a-zA-Z0-9_]/g, '_') || 'col';
                out.push('    <' + safeTag + '>' + esc(r && r[c] != null ? r[c] : '') + '</' + safeTag + '>');
            });
            out.push('  </row>');
        });
        out.push('</' + tag + '>');
        return out.join('\n');
    }

    function toSdf(columns, rows) {
        var cols = (columns || []).map(function (c) {
            return typeof c === 'string' ? { name: c, size: 20 } : { name: c.name, size: Math.max(8, Math.min(60, Number(c.size) || 20)) };
        });
        return (rows || []).map(function (r) {
            return cols.map(function (c) {
                var s = String(r && r[c.name] != null ? r[c.name] : '');
                while (s.length < c.size) s += ' ';
                return s.slice(0, c.size);
            }).join('');
        }).join('\r\n');
    }

    function downloadText(text, fileName, mime) {
        if (typeof document === 'undefined' || typeof Blob === 'undefined') return;
        var blob = new Blob([text], { type: mime || 'text/plain;charset=utf-8' });
        var url = URL.createObjectURL(blob);
        var a = document.createElement('a');
        a.href = url;
        a.download = fileName;
        document.body.appendChild(a);
        a.click();
        setTimeout(function () { URL.revokeObjectURL(url); a.remove(); }, 1200);
    }


    function parseBiNum(v) {
        if (typeof v === 'number') return isFinite(v) ? v : NaN;
        var s = String(v == null ? '' : v).trim().replace(/^R\$\s*/i, '');
        if (!s) return NaN;
        if (/^-?\d{1,3}(\.\d{3})*,\d+$/.test(s)) s = s.replace(/\./g, '').replace(',', '.');
        else if (/^-?\d+,\d+$/.test(s)) s = s.replace(',', '.');
        else if (/^-?\d{1,3}(,\d{3})*\.\d+$/.test(s)) s = s.replace(/,/g, '');
        if (!/^-?\d+(\.\d+)?$/.test(s)) return NaN;
        var n = Number(s);
        return isFinite(n) ? n : NaN;
    }

    function parseProtheusDate(v) {
        var s = String(v == null ? '' : v).trim();
        if (!s) return '';
        if (/^(19|20)\d{2}(0[1-9]|1[0-2])(0[1-9]|[12]\d|3[01])$/.test(s)) {
            return s.slice(0, 4) + '-' + s.slice(4, 6) + '-' + s.slice(6, 8);
        }
        if (/^(19|20)\d{2}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])/.test(s)) {
            return s.slice(0, 10);
        }
        var br = s.match(/^(0[1-9]|[12]\d|3[01])\/(0[1-9]|1[0-2])\/((19|20)\d{2})$/);
        if (br) return br[3] + '-' + br[2] + '-' + br[1];
        return '';
    }

    function normalizeColNames(columns) {
        return (Array.isArray(columns) ? columns : []).map(function (c) {
            return typeof c === 'string' ? c : (c && c.name ? String(c.name) : '');
        }).filter(function (c) { return !!c; });
    }

    function suggestBiMask(colName) {
        var u = String(colName || '').toUpperCase();
        if (/SALAR|REMUN|PROVENT|VALOR|VLR|TOTAL|PRECO|CUSTO|SALDO|LIQ|BRUT|FATUR|RECEIT|DESPES|LUCRO/.test(u)) return 'R$';
        if (/PERC|TAXA|ALIQ/.test(u)) return '%';
        if (/QTD|QUANT|QTDE|COUNT|DIAS|DEPEN/.test(u)) return 'INT';
        return 'N';
    }

    function scoreBiMetric(s) {
        var u = String((s && s.name) || '').toUpperCase();
        var sc = 0;
        if (/SALAR|REMUN|PROVENT|LIQ|BRUT|VALOR|VLR|TOTAL|PRECO|CUSTO|SALDO|FATUR|RECEIT|DESPES|LUCRO|MARGEM/.test(u)) sc += 100;
        else if (/QTD|QUANT|QTDE|PESO|VOLUM|COMIS|DESC|ACRES|IMPOST|ICMS|IPI|PIS|COFINS|IRRF|INSS|FGTS/.test(u)) sc += 50;
        if (/(^|_)(PERC|PERFGTS|HRSMES|HRSEMAN|HRSDIA|FATOR|INDICE|VERSAO|SEQ|ITEM|ORDEM|NIVEL|TAMANHO|DECIMAL|ANO|MES|DIA)$/.test(u)) sc -= 35;
        var pct = (s && typeof s.nonEmptyPct === 'number') ? s.nonEmptyPct : 100;
        sc += Math.round(pct * 0.25);
        if (s && s.distinctCount > 1) sc += 15;
        else if (s && s.distinctCount <= 1) sc -= 25;
        return sc;
    }

    function scoreBiDim(s) {
        var u = String((s && s.name) || '').toUpperCase();
        var dist = Number((s && s.distinctCount) || 0);
        var pct = (s && typeof s.nonEmptyPct === 'number') ? s.nonEmptyPct : 100;
        var sc = 0;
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

    function inferBiSchema(columns, rows, metaFields) {
        var colNames = normalizeColNames(columns);
        var list = Array.isArray(rows) ? rows : [];
        var totalRows = list.length;
        var colMetaMap = {};
        (Array.isArray(columns) ? columns : []).forEach(function (c) {
            if (c && typeof c === 'object' && c.name) colMetaMap[c.name] = c;
        });
        (Array.isArray(metaFields) ? metaFields : []).forEach(function (mf) {
            if (mf && mf.name) {
                var prev = colMetaMap[mf.name] || {};
                colMetaMap[mf.name] = {
                    name: mf.name,
                    type: mf.type || prev.type || '',
                    size: mf.size != null ? mf.size : prev.size,
                    dec: mf.dec != null ? mf.dec : prev.dec,
                    title: mf.title || prev.title || ''
                };
            }
        });

        var baseSchema = (root.DataStudio && typeof root.DataStudio.inferSchema === 'function')
            ? root.DataStudio.inferSchema(colNames, list)
            : colNames.map(function (col) {
                var numCnt = 0, dtCnt = 0, nonEmpty = 0, sample = '';
                var dist = new Set();
                for (var i = 0; i < list.length; i++) {
                    var raw = list[i] ? list[i][col] : null;
                    if (raw == null || String(raw).trim() === '') continue;
                    var s = String(raw).trim();
                    if (!sample) sample = s;
                    nonEmpty++;
                    dist.add(s);
                    if (parseProtheusDate(s)) dtCnt++;
                    else if (!isNaN(parseBiNum(raw))) numCnt++;
                }
                var role = 'dimension';
                var agg = 'COUNT';
                var colU = col.toUpperCase();
                if (nonEmpty > 0 && dtCnt / nonEmpty >= 0.75) {
                    role = 'date';
                } else if (nonEmpty > 0 && numCnt / nonEmpty >= 0.75) {
                    role = 'metric';
                    agg = /FATOR|MEDIA|AVG|TAXA|PERC/.test(colU) ? 'AVG' : 'SUM';
                } else if (dist.size >= Math.max(5, list.length * 0.85)) {
                    role = 'key';
                }
                return { name: col, role: role, agg: agg, enabled: dist.size > 0, distinctCount: dist.size, sample: sample.slice(0, 36) };
            });

        return baseSchema.map(function (s) {
            var colU = String(s.name || '').toUpperCase();
            var meta = colMetaMap[s.name] || {};
            var mType = String(meta.type || '').toUpperCase();
            var mTitle = String(meta.title || '').trim();
            var isTech = (colU === 'R_E_C_N_O_' || colU === 'R_E_C_D_E_L_' || colU === 'D_E_L_E_T_');
            var role = s.role;
            var agg = s.agg || 'COUNT';
            var enabled = isTech ? false : (s.enabled !== false);

            var nonEmptyCount = 0;
            var dtHits = 0;
            var sampleLen = Math.min(totalRows, 500);
            for (var i = 0; i < sampleLen; i++) {
                var rv = list[i] ? list[i][s.name] : null;
                if (rv == null || String(rv).trim() === '') continue;
                nonEmptyCount++;
                if (parseProtheusDate(rv)) dtHits++;
            }
            var nonEmptyPct = sampleLen > 0 ? Math.round((nonEmptyCount / sampleLen) * 100) : 0;

            if (!isTech && (mType === 'D' || (role !== 'date' && nonEmptyCount > 0 && dtHits / nonEmptyCount >= 0.75))) {
                role = 'date';
                agg = 'COUNT';
            }
            if (!isTech && mType === 'C' && role === 'metric') {
                role = (s.distinctCount > 0 && s.distinctCount <= 24) ? 'dimension' : 'key';
                agg = 'COUNT';
            }
            if (!isTech && role === 'metric' && /(^|_)(FILIAL|MAT|COD|CC|CPF|CGC|CNPJ|CEP|TEL|FONE|SERIE|ITEM|SEQ|LOTE)$/.test(colU)) {
                role = (s.distinctCount > 0 && s.distinctCount <= 24) ? 'dimension' : 'key';
                agg = 'COUNT';
            }
            if (!isTech && mType === 'N' && role !== 'metric' && !/(^|_)(ITEM|ID|SEQ|COD|NUM|RECNO)$/.test(colU)) {
                role = 'metric';
                agg = /FATOR|MEDIA|AVG|TAXA|PERC/.test(colU) ? 'AVG' : 'SUM';
            }
            if (!isTech && role === 'key' && s.distinctCount > 0 && s.distinctCount <= 12) {
                role = 'dimension';
            }
            return {
                name: s.name,
                title: mTitle,
                role: role,
                agg: agg,
                mask: role === 'metric' ? suggestBiMask(s.name) : '',
                enabled: enabled,
                distinctCount: Number(s.distinctCount || 0),
                nonEmptyCount: nonEmptyCount,
                nonEmptyPct: nonEmptyPct,
                sample: String(s.sample || ''),
                type: mType || (role === 'metric' ? 'N' : (role === 'date' ? 'D' : 'C'))
            };
        });
    }

    function biPresetStorageKey(tableKey) {
        var clean = String(tableKey || 'DEFAULT').toUpperCase().replace(/[^A-Z0-9_]/g, '_').slice(0, 64);
        return 'fwwebex_bi_preset_' + clean;
    }

    function buildDefaultBiConfig(schema, rows) {
        var sch = Array.isArray(schema) ? schema : [];
        var active = sch.filter(function (s) { return s && s.enabled !== false; });
        var pool = active.length ? active : sch;

        var metricCandidates = pool.filter(function (s) { return s.role === 'metric'; })
            .slice(0)
            .sort(function (a, b) { return scoreBiMetric(b) - scoreBiMetric(a); });
        var topMetrics = metricCandidates.slice(0, 3).map(function (m) {
            return {
                field: m.name,
                agg: m.agg || 'SUM',
                mask: m.mask || suggestBiMask(m.name)
            };
        });

        var dimCandidates = pool.filter(function (s) { return (s.role === 'dimension' || s.role === 'date') && s.distinctCount > 0; })
            .slice(0)
            .sort(function (a, b) {
                var diff = scoreBiDim(b) - scoreBiDim(a);
                if (diff !== 0) return diff;
                return a.distinctCount - b.distinctCount;
            });
        var topDims = dimCandidates.slice(0, 3).map(function (d) { return d.name; });
        var topFilters = dimCandidates.filter(function (d) { return d.distinctCount >= 2 && d.nonEmptyPct >= 20; }).slice(0, 3).map(function (d) { return d.name; });
        if (!topFilters.length) topFilters = topDims.slice(0, 3);

        var detailSet = {};
        var detailCols = [];
        function addDetail(name) {
            if (!name || detailSet[name]) return;
            detailSet[name] = true;
            detailCols.push(name);
        }
        pool.forEach(function (s) {
            var u = String(s.name || '').toUpperCase();
            if (/(^|_)(FILIAL|MAT|CODIGO|COD|NOME|DESC|RAZAO|NUM|DOC)$/.test(u) && s.nonEmptyPct > 0) {
                addDetail(s.name);
            }
        });
        topDims.forEach(addDetail);
        topMetrics.forEach(function (m) { addDetail(m.field); });
        pool.forEach(function (s) {
            if (detailCols.length < 15 && s.nonEmptyPct >= 20) addDetail(s.name);
        });
        if (!detailCols.length) {
            pool.slice(0, 10).forEach(function (s) { addDetail(s.name); });
        }

        return {
            includeCountKpi: true,
            metrics: topMetrics,
            dimensions: topDims,
            filters: topFilters,
            detailCols: detailCols
        };
    }

    function loadBiPreset(tableKey, schema) {
        if (typeof global.localStorage === 'undefined' || !tableKey) return null;
        try {
            var raw = global.localStorage.getItem(biPresetStorageKey(tableKey));
            if (!raw) return null;
            var parsed = JSON.parse(raw);
            if (!parsed || typeof parsed !== 'object') return null;
            var validSet = {};
            (Array.isArray(schema) ? schema : []).forEach(function (s) { if (s && s.name) validSet[s.name] = s; });
            var metrics = (Array.isArray(parsed.metrics) ? parsed.metrics : [])
                .filter(function (m) { return m && m.field && validSet[m.field]; })
                .map(function (m) {
                    return {
                        field: m.field,
                        agg: String(m.agg || 'SUM').toUpperCase(),
                        mask: String(m.mask || suggestBiMask(m.field))
                    };
                });
            var dimensions = (Array.isArray(parsed.dimensions) ? parsed.dimensions : [])
                .filter(function (f) { return f && validSet[f]; });
            var filters = (Array.isArray(parsed.filters) ? parsed.filters : [])
                .filter(function (f) { return f && validSet[f]; });
            var detailCols = (Array.isArray(parsed.detailCols) ? parsed.detailCols : [])
                .filter(function (f) { return f && validSet[f]; });
            if (!metrics.length && !dimensions.length && !detailCols.length) return null;
            return {
                includeCountKpi: parsed.includeCountKpi !== false,
                metrics: metrics,
                dimensions: dimensions,
                filters: filters,
                detailCols: detailCols
            };
        } catch (_e) {
            return null;
        }
    }

    function saveBiPreset(tableKey, biConfig) {
        if (typeof global.localStorage === 'undefined' || !tableKey || !biConfig) return false;
        try {
            global.localStorage.setItem(biPresetStorageKey(tableKey), JSON.stringify({
                includeCountKpi: biConfig.includeCountKpi !== false,
                metrics: Array.isArray(biConfig.metrics) ? biConfig.metrics : [],
                dimensions: Array.isArray(biConfig.dimensions) ? biConfig.dimensions : [],
                filters: Array.isArray(biConfig.filters) ? biConfig.filters : [],
                detailCols: Array.isArray(biConfig.detailCols) ? biConfig.detailCols : []
            }));
            return true;
        } catch (_e) {
            return false;
        }
    }

    function clearBiPreset(tableKey) {
        if (typeof global.localStorage === 'undefined' || !tableKey) return false;
        try {
            global.localStorage.removeItem(biPresetStorageKey(tableKey));
            return true;
        } catch (_e) {
            return false;
        }
    }

    function buildGroupGridConfig(id, title, subtitle, columns, rows, schema, biConfig) {
        var sch = Array.isArray(schema) && schema.length ? schema : inferBiSchema(columns, rows);
        var active = sch.filter(function (s) { return s.enabled !== false; });
        var colsPool = active.length ? active : sch;
        var byName = {};
        sch.forEach(function (s) { if (s && s.name) byName[s.name] = s; });
        var bCfg = (biConfig && typeof biConfig === 'object') ? biConfig : null;

        var dims = colsPool.filter(function (s) { return s.role === 'dimension' && s.distinctCount > 0; })
            .slice(0)
            .sort(function (a, b) {
                var diff = scoreBiDim(b) - scoreBiDim(a);
                if (diff !== 0) return diff;
                return a.distinctCount - b.distinctCount;
            });
        var dates = colsPool.filter(function (s) { return s.role === 'date' && s.distinctCount > 0; });
        var metrics = colsPool.filter(function (s) { return s.role === 'metric'; })
            .slice(0)
            .sort(function (a, b) { return scoreBiMetric(b) - scoreBiMetric(a); });

        var groupLevels;
        if (bCfg && Array.isArray(bCfg.dimensions) && bCfg.dimensions.length) {
            groupLevels = bCfg.dimensions.filter(function (f) { return !!byName[f]; }).slice(0, 2);
        } else {
            var groupCandidates = dims.concat(dates);
            groupLevels = groupCandidates.slice(0, 2).map(function (d) { return d.name; });
        }

        var optSet = {};
        var groupOptions = [];
        function addOpt(name) {
            if (!name || optSet[name] || !byName[name]) return;
            optSet[name] = true;
            groupOptions.push({ field: name, label: byName[name].title ? (name + ' - ' + byName[name].title) : name });
        }
        groupLevels.forEach(addOpt);
        if (bCfg && Array.isArray(bCfg.dimensions)) bCfg.dimensions.forEach(addOpt);
        dims.slice(0, 15).forEach(function (d) { addOpt(d.name); });
        colsPool.filter(function (s) { return s.role !== 'metric'; }).slice(0, 15).forEach(function (s) { addOpt(s.name); });

        var quickFilters;
        if (bCfg && Array.isArray(bCfg.filters) && bCfg.filters.length) {
            quickFilters = bCfg.filters.filter(function (f) { return !!byName[f]; }).slice(0, 4).map(function (f) {
                return { field: f, label: byName[f].title ? (byName[f].title + ' (' + f + ')') : f };
            });
        } else {
            quickFilters = dims.filter(function (d) { return d.distinctCount >= 2 && d.distinctCount <= 12; }).slice(0, 3).map(function (d) {
                return { field: d.name, label: d.title ? (d.title + ' (' + d.name + ')') : d.name };
            });
        }

        var presets = [];
        if (groupLevels.length >= 2) {
            presets.push({ label: groupLevels[0] + ' > ' + groupLevels[1], levels: [groupLevels[0], groupLevels[1]] });
            presets.push({ label: groupLevels[1] + ' > ' + groupLevels[0], levels: [groupLevels[1], groupLevels[0]] });
        }
        if (groupLevels.length >= 1) {
            presets.push({ label: 'Somente ' + groupLevels[0], levels: [groupLevels[0]] });
        }

        var metricCfgMap = {};
        if (bCfg && Array.isArray(bCfg.metrics)) {
            bCfg.metrics.forEach(function (m) { if (m && m.field) metricCfgMap[m.field] = m; });
        }

        var selectedColNames = [];
        if (bCfg && Array.isArray(bCfg.detailCols) && bCfg.detailCols.length) {
            var seenC = {};
            var pushC = function (f) { if (f && byName[f] && !seenC[f]) { seenC[f] = true; selectedColNames.push(f); } };
            groupLevels.forEach(pushC);
            bCfg.detailCols.forEach(pushC);
            if (Array.isArray(bCfg.metrics)) bCfg.metrics.forEach(function (m) { pushC(m.field); });
        } else {
            selectedColNames = colsPool.slice(0, 14).map(function (s) { return s.name; });
        }

        var ggCols = selectedColNames.map(function (colName) {
            var s = byName[colName];
            var mCfg = metricCfgMap[colName];
            var isNum = !!mCfg || s.role === 'metric';
            var mask = '';
            if (isNum) {
                var mk = (mCfg && mCfg.mask) || s.mask || suggestBiMask(s.name);
                mask = (mk === 'N') ? '' : mk;
            }
            return {
                field: s.name,
                label: s.name,
                type: isNum ? 'N' : 'C',
                agg: isNum ? ((mCfg && mCfg.agg) || s.agg || 'SUM') : '',
                mask: mask
            };
        });
        if (ggCols.length && !ggCols.some(function (c) { return !!c.agg; })) {
            ggCols[0].agg = 'COUNT';
        }

        return {
            id: id,
            title: title || 'Analise Agrupada',
            subtitle: subtitle || '',
            columns: ggCols,
            groupLevels: groupLevels,
            groupOptions: groupOptions,
            groupPresets: presets,
            quickFilters: quickFilters,
            data: Array.isArray(rows) ? rows : [],
            expandedDepth: 1,
            pageSize: 100,
            persistState: false
        };
    }

    function buildPivotDefaults(columns, rows, schema, biConfig) {
        var sch = Array.isArray(schema) && schema.length ? schema : inferBiSchema(columns, rows);
        var active = sch.filter(function (s) { return s.enabled !== false; });
        var pool = active.length ? active : sch;
        var bCfg = (biConfig && typeof biConfig === 'object') ? biConfig : null;
        var dims = pool.filter(function (s) { return (s.role === 'dimension' || s.role === 'date') && s.distinctCount > 0; })
            .slice(0)
            .sort(function (a, b) {
                var diff = scoreBiDim(b) - scoreBiDim(a);
                if (diff !== 0) return diff;
                return a.distinctCount - b.distinctCount;
            });
        var metrics = pool.filter(function (s) { return s.role === 'metric'; })
            .slice(0)
            .sort(function (a, b) { return scoreBiMetric(b) - scoreBiMetric(a); });
        var allNames = pool.map(function (s) { return s.name; });

        var rowField = (bCfg && bCfg.dimensions && bCfg.dimensions[0]) || (dims[0] && dims[0].name) || allNames[0] || '';
        var colField = (bCfg && bCfg.dimensions && bCfg.dimensions[1]) || (dims[1] && dims[1].name) || (dims[0] && dims[0].name) || allNames[1] || rowField;
        var primaryM = (bCfg && bCfg.metrics && bCfg.metrics[0]) || null;
        var valueField = (primaryM && primaryM.field) || (metrics[0] && metrics[0].name) || rowField;
        var agg = (primaryM && primaryM.agg) || (metrics.length ? (metrics[0].agg || 'SUM') : 'COUNT');
        var rawMask = (primaryM && primaryM.mask) || suggestBiMask(valueField);
        var measureMask = agg === 'COUNT' ? 'INT' : (rawMask === 'R$' ? 'BRL' : (rawMask === 'INT' ? 'INT' : 'NUMBER'));

        return {
            rowField: rowField,
            colField: colField,
            valueField: valueField,
            agg: agg,
            measureMask: measureMask,
            dimOptions: allNames,
            metricOptions: metrics.length ? metrics.map(function (m) { return m.name; }) : allNames
        };
    }

    function detectContextualViews(schema, rows, biConfig) {
        var sch = Array.isArray(schema) ? schema : [];
        var list = Array.isArray(rows) ? rows : [];
        var active = sch.filter(function (s) { return s.enabled !== false; });
        var bCfg = (biConfig && typeof biConfig === 'object') ? biConfig : null;
        var dims = active.filter(function (s) { return s.role === 'dimension' && s.distinctCount >= 2 && s.distinctCount <= 16; });
        var dates = active.filter(function (s) { return s.role === 'date' && s.distinctCount > 0; });
        var metrics = active.filter(function (s) { return s.role === 'metric'; })
            .slice(0)
            .sort(function (a, b) { return scoreBiMetric(b) - scoreBiMetric(a); });

        function kanbanRank(name) {
            var u = String(name || '').toUpperCase();
            if (/SIT|STATUS|FASE|ETAPA/.test(u)) return 0;
            if (/TIPO|GRUPO|CATEG/.test(u)) return 1;
            if (/FILIAL/.test(u)) return 2;
            return 3;
        }
        var kanbanCandidates = dims.slice(0).sort(function (a, b) {
            var pA = kanbanRank(a.name);
            var pB = kanbanRank(b.name);
            if (pA !== pB) return pA - pB;
            return scoreBiDim(b) - scoreBiDim(a);
        });

        var titleCol = (active.find(function (s) { return /NOME|DESC|RAZAO|TITULO/.test(s.name.toUpperCase()); }) || active.find(function (s) { return s.role === 'key'; }) || active[0] || {}).name || '';
        var subCol = (active.find(function (s) { return s.name !== titleCol && (s.role === 'dimension' || s.role === 'key'); }) || {}).name || '';
        var metricCol = (bCfg && bCfg.metrics && bCfg.metrics[0] && bCfg.metrics[0].field) || (metrics[0] && metrics[0].name) || '';
        var preferredKanban = (bCfg && bCfg.dimensions && bCfg.dimensions[0]) || (kanbanCandidates.length ? kanbanCandidates[0].name : ((active[0] && active[0].name) || ''));

        var kanbanOpts = [];
        var kSeen = {};
        var pushK = function (n) { if (n && !kSeen[n]) { kSeen[n] = true; kanbanOpts.push(n); } };
        if (bCfg && Array.isArray(bCfg.dimensions)) bCfg.dimensions.forEach(pushK);
        kanbanCandidates.slice(0, 15).forEach(function (d) { pushK(d.name); });
        active.filter(function (s) { return s.role !== 'metric'; }).slice(0, 15).forEach(function (s) { pushK(s.name); });

        return {
            hasKanban: kanbanCandidates.length > 0 || !!(bCfg && bCfg.dimensions && bCfg.dimensions.length),
            kanbanField: preferredKanban,
            kanbanOptions: kanbanOpts,
            titleField: titleCol,
            subField: subCol,
            metricField: metricCol,
            hasTimeline: dates.length > 0,
            dateField: dates.length ? dates[0].name : '',
            dateOptions: dates.map(function (d) { return d.name; }),
            rowCount: list.length
        };
    }

    function mount(cfg) {
        var host = typeof document !== 'undefined' ? document.getElementById(cfg.id) : null;
        if (!host) return;
        if (cfg && cfg.loadingLogoDataUri && root.Loading && typeof root.Loading.setAsset === 'function') {
            root.Loading.setAsset(cfg.loadingLogoDataUri);
        }
        if (cfg && cfg.globalPermissions && root.Permissions && typeof root.Permissions.setPolicy === 'function') {
            root.Permissions.setPolicy(cfg.globalPermissions);
        }

        if (cfg && cfg.accessAllowed === false && !cfg.isSuperAdmin) {
            if (root.AccessAdmin && typeof root.AccessAdmin.renderAccessDenied === 'function') {
                root.AccessAdmin.renderAccessDenied(host, {
                    currentUserId: cfg.currentUserId,
                    accessSource: cfg.accessSource || 'DEFAULT_DENY',
                    appTitle: 'WebExDBStudio'
                });
            } else {
                host.innerHTML = '<div class="alert alert-danger m-4">Acesso ao WebExDBStudio nao autorizado para este usuario/grupo. Solicite liberacao ao Administrador (000000).</div>';
            }
            return;
        }

        function defaultDbStudioPerms() {
            return {
                topFiles: {
                    enabled: true, viewData: true, viewStruct: true, viewIndexes: true,
                    allowWrite: true, insert: true, edit: true, delete: true, recall: true,
                    replace: true, pack: true, zap: true
                },
                files: { enabled: true, browseServer: true, allowWrite: true },
                sqlConsole: { enabled: true, select: true, allowDml: true },
                connectors: { topconn: true, hbBridgeTcp: true, hbBridgeHttp: true, sqlite: true, sqliteSys: true },
                tools: { export: true, bi: true, countSum: true, setDeleted: true },
                allowedTables: [],
                blockedTables: []
            };
        }

        function mergePermObj(base, over) {
            if (root.Permissions && typeof root.Permissions.mergePolicy === 'function') {
                return root.Permissions.mergePolicy(base, over);
            }
            var out = {};
            Object.keys(base || {}).forEach(function (k) { out[k] = base[k]; });
            Object.keys(over || {}).forEach(function (k) {
                if (over[k] && typeof over[k] === 'object' && !Array.isArray(over[k]) && out[k] && typeof out[k] === 'object' && !Array.isArray(out[k])) {
                    out[k] = mergePermObj(out[k], over[k]);
                } else {
                    out[k] = over[k];
                }
            });
            return out;
        }

        var perms = mergePermObj(defaultDbStudioPerms(), (cfg && cfg.permissions) ? cfg.permissions : {});

        function canPerm(path, defVal) {
            if (root.Permissions && typeof root.Permissions.can === 'function') {
                return root.Permissions.can(path, defVal !== false, perms);
            }
            var parts = String(path || '').split('.');
            var cur = perms;
            for (var i = 0; i < parts.length; i++) {
                if (!cur || typeof cur !== 'object' || !Object.prototype.hasOwnProperty.call(cur, parts[i])) {
                    return defVal !== false;
                }
                cur = cur[parts[i]];
            }
            return typeof cur === 'boolean' ? cur : (defVal !== false);
        }

        function isTablePermitted(tbl) {
            if (root.Permissions && typeof root.Permissions.isResourceAllowed === 'function') {
                return root.Permissions.isResourceAllowed(tbl, perms.allowedTables, perms.blockedTables);
            }
            return true;
        }

        function isConnectorPermitted(conn) {
            var c = String(conn || '').trim().toUpperCase();
            if (c === 'TOPCONN') return canPerm('connectors.topconn', true);
            if (c === 'HBBRIDGE_TCP' || c === 'HBBRIDGE') return canPerm('connectors.hbBridgeTcp', true);
            if (c === 'HBBRIDGE_HTTP') return canPerm('connectors.hbBridgeHttp', true);
            if (c === 'SQLITE') return canPerm('connectors.sqlite', true);
            if (c === 'SQLITE_SYS') return canPerm('connectors.sqliteSys', true);
            return true;
        }

        function canWriteWorkspace(ws) {
            if (ws === 'sql') return canPerm('sqlConsole.allowDml', true);
            if (ws === 'files') return canPerm('files.allowWrite', true);
            return canPerm('topFiles.allowWrite', true);
        }

        function firstPermittedWorkspace() {
            if (canPerm('topFiles.enabled', true)) return 'topfiles';
            if (canPerm('files.enabled', true)) return 'files';
            if (canPerm('sqlConsole.enabled', true)) return 'sql';
            return 'topfiles';
        }

        var initWs = firstPermittedWorkspace();
        var initDefaultWrite = !!(cfg.allowWrite && canWriteWorkspace('topfiles'));
        var initSqlWrite = !!(cfg.allowWrite && canWriteWorkspace('sql'));

        var state = {
            connector: cfg.connector || 'TOPCONN',
            sx2Connector: (cfg.connector && cfg.connector.indexOf('SQLITE') !== 0) ? cfg.connector : 'TOPCONN',
            sqliteFile: cfg.sqliteFile || '',
            rootLabel: '[SERVIDOR]\\',
            defaultAllowWrite: initDefaultWrite,
            allowWrite: initDefaultWrite,
            sqlAllowWrite: initSqlWrite,
            dbType: 'TOPCONN',
            topconnReady: false,
            hbBridgeReady: false,
            hbBridgeTimeoutMs: 120000,
            sqliteReady: false,
            savedColumnsMap: {},
            tables: [],
            tableCatalogCache: [],
            tablePageSize: 150,
            tableTotal: 0,
            tableHasMore: false,
            tableLoadingMore: false,
            sidebarSelectedTable: '',
            sidebarSelectedIndex: -1,
            draggingTable: null,
            tableSearch: '',
            searchingTables: false,
            openTabs: [],
            activeWorkspace: initWs,
            topConnector: 'TOPCONN',
            sqlConnector: 'TOPCONN',
            fileConnector: 'SQLITE',
            activeTopTab: '',
            activeFileTab: '',
            activeSqlSubTab: 'editor',
            activeMainTab: cfg.defaultTable || '',
            pageSize: 50,
            sqlText: cfg.defaultTable ? ('SELECT * FROM ' + cfg.defaultTable) : 'SELECT * FROM SX2010',
            sqlResults: [],
            activeSqlResultIdx: 0,
            sqlHistory: [],
            verticalGrid: true,
            setDeleted: false,
            sidebarHidden: !canPerm('topFiles.enabled', true),
            editingRow: null,
            replaceModal: null,
            batchDelModal: null,
            biModal: null,
            notice: null,
            loading: false,
            loadingLabel: '',
            loadingStartedAt: 0
        };
        var elapsedTimer = null;
        try {
            if (typeof global.localStorage !== 'undefined') {
                var savedHbTo = Number(global.localStorage.getItem('fwwebex_dbsdu_hb_timeout') || 0);
                if (savedHbTo >= 5000 && savedHbTo <= 1800000) {
                    state.hbBridgeTimeoutMs = savedHbTo;
                }
                var savedTopConn = String(global.localStorage.getItem('fwwebex_dbsdu_top_connector') || '');
                if (savedTopConn === 'TOPCONN' || savedTopConn === 'HBBRIDGE_TCP' || savedTopConn === 'HBBRIDGE_HTTP') {
                    state.topConnector = savedTopConn;
                    state.sx2Connector = savedTopConn;
                }
                var savedSqlConn = String(global.localStorage.getItem('fwwebex_dbsdu_sql_connector') || '');
                if (savedSqlConn === 'TOPCONN' || savedSqlConn === 'HBBRIDGE_TCP' || savedSqlConn === 'HBBRIDGE_HTTP') {
                    state.sqlConnector = savedSqlConn;
                }
                var savedFileConn = String(global.localStorage.getItem('fwwebex_dbsdu_file_connector') || '');
                if (savedFileConn === 'SQLITE' || savedFileConn === 'SQLITE_SYS') {
                    state.fileConnector = savedFileConn;
                }
            }
        } catch (_hbToErr) {}

        var loadingOverlayActive = false;

        function setLoading(flag, label) {
            state.loading = !!flag;
            state.loadingLabel = flag ? (label || 'Processando consulta...') : '';
            if (elapsedTimer) {
                clearInterval(elapsedTimer);
                elapsedTimer = null;
            }
            if (flag) {
                state.loadingStartedAt = Date.now();
                if (root.Loading && typeof root.Loading.show === 'function') {
                    var subTxt = 'Tempo decorrido: 0.0s';
                    if (!loadingOverlayActive) {
                        loadingOverlayActive = true;
                        root.Loading.show(state.loadingLabel, subTxt);
                    } else if (typeof root.Loading.update === 'function') {
                        root.Loading.update(state.loadingLabel, subTxt);
                    }
                }
                elapsedTimer = setInterval(function () {
                    var secStr = ((Date.now() - state.loadingStartedAt) / 1000).toFixed(1) + 's';
                    var el = host.querySelector('[data-sdu-elapsed]');
                    if (el) el.textContent = secStr;
                    if (loadingOverlayActive && root.Loading && typeof root.Loading.update === 'function') {
                        root.Loading.update(state.loadingLabel, 'Tempo decorrido: ' + secStr);
                    }
                }, 200);
            } else if (loadingOverlayActive) {
                loadingOverlayActive = false;
                if (root.Loading && typeof root.Loading.hide === 'function') {
                    root.Loading.hide();
                }
            }
        }

        function getMsgMeta() {
            try {
                if (root.MessageCenter && typeof root.MessageCenter.getMessages === 'function') {
                    var msgs = root.MessageCenter.getMessages() || [];
                    var lastType = msgs.length && msgs[0] && msgs[0].type ? String(msgs[0].type) : 'info';
                    if (lastType === 'error') lastType = 'danger';
                    if (lastType !== 'success' && lastType !== 'warning' && lastType !== 'danger' && lastType !== 'info') {
                        lastType = 'info';
                    }
                    return { count: msgs.length, lastType: lastType };
                }
            } catch (_e) {}
            return { count: 0, lastType: 'info' };
        }

        function dispatchToastAndCenter(raw, lvl, opts) {
            var msg = String(raw || '').trim();
            if (!msg) return;
            var o = opts || {};
            var bsType = lvl === 'error' ? 'danger' : (lvl || 'info');
            var srcLabel = o.source || ('WebExDBStudio (' + state.connector + ')');
            var useToast = o.toast === true;
            try {
                if (root.FormView && typeof root.FormView.showFeedback === 'function') {
                    root.FormView.showFeedback(cfg.id, msg, bsType, {
                        source: srcLabel,
                        details: o.details || '',
                        feedbackMode: useToast ? 'TOAST' : 'NONE',
                        toastEnabled: useToast,
                        toastPosition: 'top-center',
                        openMessageCenter: !!o.openDrawer
                    });
                    if (!useToast && root.MessageCenter && typeof root.MessageCenter.push === 'function' && o.openDrawer) {
                        root.MessageCenter.open(null);
                    }
                    return;
                }
                if (root.MessageCenter && typeof root.MessageCenter.push === 'function') {
                    var rec = root.MessageCenter.push({
                        type: bsType,
                        message: msg,
                        details: o.details || '',
                        source: srcLabel
                    });
                    if (useToast && root.Toast && typeof root.Toast.show === 'function') {
                        root.Toast.show(msg, bsType, { position: 'top-center' });
                    }
                    if (o.openDrawer && rec && typeof root.MessageCenter.open === 'function') {
                        root.MessageCenter.open(rec.id);
                    }
                }
            } catch (_e) {}
        }

        function buildErrorDetails(op, res, extra) {
            var r = res && typeof res === 'object' ? res : {};
            if (r.details && String(r.details).trim()) {
                return String(r.details).trim();
            }
            var lines = [];
            lines.push('Operacao   : ' + String(op || 'WebExDBStudio'));
            lines.push('Conector   : ' + String((extra && extra.connector) || state.connector || ''));
            var fPath = (extra && extra.sqliteFile) || state.sqliteFile || '';
            if (fPath) lines.push('Arquivo    : ' + String(fPath));
            var tbl = (extra && extra.table) || r.table || '';
            if (tbl) lines.push('Tabela     : ' + String(tbl));
            if (extra && extra.where) lines.push('WHERE      : ' + String(extra.where));
            var errMs = (r.elapsedMs != null) ? r.elapsedMs : r.__elapsedMs;
            if (errMs != null && isFinite(Number(errMs))) {
                lines.push('Tempo      : ' + formatElapsedMs(errMs, true));
            }
            if (r.error) lines.push('Erro       : ' + String(r.error));
            var sqlTxt = r.sql || (extra && extra.sql) || '';
            if (sqlTxt) lines.push('', 'SQL Executado:', String(sqlTxt));
            if (extra && extra.info) lines.push('', String(extra.info));
            return lines.join('\n');
        }

        function setNotice(type, text, opts) {
            var normType = type === 'error' ? 'danger' : (type || 'info');
            state.notice = text ? { type: normType, text: text } : null;
            if (text && (!opts || opts.silent !== true)) {
                var o = opts ? Object.assign({}, opts) : {};
                if (normType === 'danger' && !o.details) {
                    o.details = buildErrorDetails(o.op || 'WebExDBStudio', { error: text }, o);
                }
                dispatchToastAndCenter(text, normType, o);
            }
        }

        function normalizeTableColKey(tbl) {
            return String(tbl || '').trim().toUpperCase();
        }

        function loadLocalSavedColumnsMap() {
            try {
                if (typeof global.localStorage !== 'undefined') {
                    var raw = global.localStorage.getItem('fwwebex.dbstudio.columns.v1');
                    if (raw) {
                        var parsed = JSON.parse(raw);
                        if (parsed && typeof parsed === 'object') return parsed;
                    }
                }
            } catch (_e) {}
            return {};
        }

        function saveLocalSavedColumnsMap(mapObj) {
            try {
                if (typeof global.localStorage !== 'undefined') {
                    global.localStorage.setItem('fwwebex.dbstudio.columns.v1', JSON.stringify(mapObj || {}));
                }
            } catch (_e) {}
        }

        state.savedColumnsMap = loadLocalSavedColumnsMap();

        function getVisibleColumns(tab) {
            if (!tab) return [];
            var allCols = Array.isArray(tab.columns) ? tab.columns : [];
            if (!Array.isArray(tab.visibleColumns) || !tab.visibleColumns.length) return allCols;
            var allow = {};
            tab.visibleColumns.forEach(function (c) { allow[String(c || '').toUpperCase()] = true; });
            var filtered = allCols.filter(function (c) {
                var nm = typeof c === 'string' ? c : (c && c.name ? c.name : '');
                return !!allow[String(nm).toUpperCase()];
            });
            return filtered.length ? filtered : allCols;
        }

        function persistSavedColumnsForTable(tbl, colsOrNull) {
            var key = normalizeTableColKey(tbl);
            if (!key) return;
            var nextMap = Object.assign({}, state.savedColumnsMap || {});
            if (Array.isArray(colsOrNull) && colsOrNull.length) {
                nextMap[key] = colsOrNull.slice();
            } else {
                delete nextMap[key];
            }
            state.savedColumnsMap = nextMap;
            saveLocalSavedColumnsMap(nextMap);
            try {
                sendAction('SAVE_COLUMNS', { state: { tables: nextMap } });
            } catch (_e) {}
        }

        function openColumnPickerForTab(tab) {
            if (!tab) return;
            if (!root.OptionPicker || typeof root.OptionPicker.openModal !== 'function') {
                setNotice('warning', 'Componente WebExOptionPicker indisponivel.');
                render();
                return;
            }
            var rawCols = (Array.isArray(tab.columns) && tab.columns.length)
                ? tab.columns
                : (Array.isArray(tab.metaFields) ? tab.metaFields : []);
            var allColNames = rawCols.map(function (c) {
                return typeof c === 'string' ? c : String((c && (c.name || c.field)) || '');
            }).filter(Boolean);
            if (!allColNames.length) {
                setNotice('warning', 'Nenhuma coluna carregada para selecionar.');
                render();
                return;
            }
            var metaMap = {};
            (tab.metaFields || []).forEach(function (mf) {
                if (mf && (mf.name || mf.field)) {
                    metaMap[String(mf.name || mf.field).toUpperCase()] = mf;
                }
            });
            var activeSet = null;
            if (Array.isArray(tab.visibleColumns) && tab.visibleColumns.length) {
                activeSet = {};
                tab.visibleColumns.forEach(function (c) { activeSet[String(c || '').toUpperCase()] = true; });
            }
            var opts = allColNames.map(function (nm) {
                var mf = metaMap[String(nm).toUpperCase()] || null;
                var desc = mf ? String(mf.title || mf.desc || mf.description || '') : '';
                var badge = '';
                if (mf && mf.type) {
                    badge = String(mf.type) + (mf.size ? '(' + mf.size + (mf.dec ? ',' + mf.dec : '') + ')' : '');
                }
                return {
                    key: nm,
                    label: nm,
                    description: desc,
                    badge: badge,
                    selected: activeSet ? !!activeSet[String(nm).toUpperCase()] : true
                };
            });
            root.OptionPicker.openModal({
                title: 'Colunas Visiveis - ' + String(tab.table || ''),
                subtitle: 'Marque os campos exibidos na grade (salvo no Profile do usuario)',
                mode: 'multiple',
                reversible: true,
                searchPlaceholder: 'Filtrar campo por nome, titulo ou tipo...',
                options: opts,
                onConfirm: function (sel) {
                    var chosen = (Array.isArray(sel) ? sel : []).map(function (it) {
                        return typeof it === 'string' ? it : String((it && it.key) || '');
                    }).filter(Boolean);
                    if (!chosen.length || chosen.length >= allColNames.length) {
                        tab.visibleColumns = null;
                        persistSavedColumnsForTable(tab.table, null);
                        dispatchToastAndCenter('Todas as colunas de ' + tab.table + ' visiveis (salvo no Profile).', 'info', { toast: true });
                    } else {
                        tab.visibleColumns = chosen;
                        persistSavedColumnsForTable(tab.table, chosen);
                        dispatchToastAndCenter('Colunas de ' + tab.table + ' atualizadas (' + chosen.length + '/' + allColNames.length + ') e salvas no Profile.', 'success', { toast: true });
                    }
                    render();
                }
            });
        }

        function createTabObj(tbl, conn, sqlFile) {
            var useConn = conn || state.connector || 'TOPCONN';
            var useFile = sqlFile != null ? sqlFile : (useConn.indexOf('SQLITE') === 0 ? (state.sqliteFile || '') : '');
            return {
                table: tbl,
                connector: useConn,
                sqliteFile: useFile,
                allowWrite: !!(state.defaultAllowWrite && canWriteWorkspace((conn && String(conn).indexOf('SQLITE') === 0) ? 'files' : 'topfiles')),
                subTab: 'data',
                delMode: state.setDeleted ? 'ACTIVE' : 'ALL',
                where: '',
                orderBy: 'R_E_C_N_O_',
                activeIndexOrder: '',
                activeIndexKey: '',
                elapsedMs: null,
                recnoSearch: '',
                page: 1,
                totalRows: 0,
                columns: [],
                rows: [],
                metaFields: [],
                metaIndexes: [],
                activeRowIdx: 0,
                parentLink: null,
                filterNodes: [],
                visibleColumns: (state.savedColumnsMap && Array.isArray(state.savedColumnsMap[normalizeTableColKey(tbl)])) ? state.savedColumnsMap[normalizeTableColKey(tbl)].slice() : null
            };
        }

        function syncChildTabsFromParent(parentTab, rowIdx) {
            if (!parentTab || !root.DBStudioGov || typeof root.DBStudioGov.buildSx9DrillDownFilter !== 'function') return 0;
            var rows = Array.isArray(parentTab.rows) ? parentTab.rows : [];
            var idx = (typeof rowIdx === 'number' && rowIdx >= 0 && rowIdx < rows.length) ? rowIdx : 0;
            parentTab.activeRowIdx = idx;
            var curRow = rows[idx];
            if (!curRow) return 0;
            var synced = 0;
            (state.openTabs || []).forEach(function (childTab) {
                if (!childTab || !childTab.parentLink || !childTab.parentLink.active) return;
                if (childTab.parentLink.parentTable !== parentTab.table) return;
                var plan = root.DBStudioGov.buildSx9DrillDownFilter(childTab.parentLink.rel, curRow, parentTab.alias || parentTab.table);
                var newBase = (plan && plan.where) ? plan.where : '';
                childTab.parentLink.baseWhere = newBase;
                var combined = (typeof root.DBStudioGov.combineWhereClauses === 'function')
                    ? root.DBStudioGov.combineWhereClauses(newBase, childTab.parentLink.extraWhere || '')
                    : newBase;
                if (combined !== childTab.where) {
                    childTab.where = combined;
                    childTab.page = 1;
                    childTab.parentLink.dirty = true;
                    synced++;
                }
            });
            return synced;
        }

        function isFileTab(tab) {
            if (!tab) return false;
            var conn = String(tab.connector || '').toUpperCase();
            return conn.indexOf('SQLITE') === 0 || !!tab.sqliteFile;
        }

        function getWorkspaceTabs(ws) {
            return state.openTabs.filter(function (t) {
                return ws === 'files' ? isFileTab(t) : !isFileTab(t);
            });
        }

        function applyContextConnector(targetConn, targetFile, opts) {
            if (!targetConn) return false;
            var prevConn = String(state.connector || '');
            var nextConn = String(targetConn);
            var nextFile = targetFile !== undefined ? String(targetFile || '') : String(state.sqliteFile || '');
            var connChanged = (nextConn !== prevConn);
            var fileChanged = (nextConn.indexOf('SQLITE') === 0 && nextFile !== String(state.sqliteFile || ''));
            if (!connChanged && !fileChanged) return false;
            state.connector = nextConn;
            if (nextConn.indexOf('SQLITE') === 0) {
                state.sqliteFile = nextFile;
            } else {
                state.sx2Connector = nextConn;
            }
            if (opts && opts.syncDom) {
                var sel = host.querySelector('[data-sdu-connector]');
                if (sel && sel.value !== nextConn) {
                    sel.value = nextConn;
                }
            }
            var payload = { connector: nextConn };
            if (nextConn.indexOf('SQLITE') === 0 && nextFile) {
                payload.sqliteFile = nextFile;
            }
            sendAction('SET_CONNECTOR', payload);
            return true;
        }

        function isSgbdConnector(c) {
            var u = String(c || '').toUpperCase();
            return u === 'TOPCONN' || u === 'HBBRIDGE' || u === 'HBBRIDGE_TCP' || u === 'HBBRIDGE_HTTP';
        }

        function isHbConnector(c) {
            var u = String(c || '').toUpperCase();
            return u === 'HBBRIDGE' || u === 'HBBRIDGE_TCP' || u === 'HBBRIDGE_HTTP';
        }

        function getWorkspaceConnector(ws) {
            var w = ws || state.activeWorkspace;
            if (w === 'files') {
                return (state.fileConnector === 'SQLITE_SYS' || state.fileConnector === 'SQLITE') ? state.fileConnector : 'SQLITE';
            }
            if (w === 'sql') {
                return isSgbdConnector(state.sqlConnector) ? state.sqlConnector : 'TOPCONN';
            }
            return isSgbdConnector(state.topConnector) ? state.topConnector : (isSgbdConnector(state.sx2Connector) ? state.sx2Connector : 'TOPCONN');
        }

        function syncConnectorFromActiveContext() {
            var targetConn = '';
            var targetFile = state.sqliteFile || '';
            if (state.activeWorkspace === 'files') {
                var fTab = findTab(state.activeFileTab);
                if (fTab) {
                    targetConn = fTab.connector || getWorkspaceConnector('files');
                    targetFile = fTab.sqliteFile !== undefined ? fTab.sqliteFile : (fTab.table || state.sqliteFile || '');
                } else {
                    targetConn = getWorkspaceConnector('files');
                }
            } else if (state.activeWorkspace === 'topfiles') {
                var tTab = findTab(state.activeTopTab);
                if (tTab && isSgbdConnector(tTab.connector)) {
                    targetConn = tTab.connector;
                    targetFile = '';
                } else {
                    targetConn = getWorkspaceConnector('topfiles');
                    targetFile = '';
                }
            } else if (state.activeWorkspace === 'sql') {
                var sIdx = activeSqlResIdx();
                if (sIdx >= 0 && state.sqlResults[sIdx] && isSgbdConnector(state.sqlResults[sIdx].connector)) {
                    targetConn = state.sqlResults[sIdx].connector;
                    targetFile = '';
                } else {
                    targetConn = getWorkspaceConnector('sql');
                    targetFile = '';
                }
            }
            applyContextConnector(targetConn, targetFile, { syncDom: true });
        }

        function isActiveWriteAllowed(tabObj) {
            if (tabObj) return !!tabObj.allowWrite;
            if (state.activeWorkspace === 'sql') return !!state.sqlAllowWrite;
            var cur = activeTabObj();
            return cur ? !!cur.allowWrite : !!state.defaultAllowWrite;
        }

        function syncAllowWriteFromActiveContext() {
            var targetWrite = isActiveWriteAllowed();
            if (targetWrite === !!state.allowWrite) return false;
            state.allowWrite = targetWrite;
            sendAction('SET_ALLOW_WRITE', { allowWrite: targetWrite });
            return true;
        }

        function syncActiveMainTab() {
            if (state.activeWorkspace === 'sql') {
                state.activeMainTab = state.activeSqlSubTab === 'editor' ? 'sql' : state.activeSqlSubTab;
            } else if (state.activeWorkspace === 'files') {
                state.activeMainTab = state.activeFileTab || '';
            } else {
                state.activeMainTab = state.activeTopTab || '';
            }
            syncConnectorFromActiveContext();
            syncAllowWriteFromActiveContext();
        }

        function setWorkspace(ws) {
            if (ws !== 'topfiles' && ws !== 'files' && ws !== 'sql') ws = 'topfiles';
            state.activeWorkspace = ws;
            if (ws === 'topfiles') {
                var topTabs = getWorkspaceTabs('topfiles');
                if (!findTab(state.activeTopTab) || isFileTab(findTab(state.activeTopTab))) {
                    state.activeTopTab = topTabs.length ? topTabs[0].table : '';
                }
            } else if (ws === 'files') {
                var fileTabs = getWorkspaceTabs('files');
                if (!findTab(state.activeFileTab) || !isFileTab(findTab(state.activeFileTab))) {
                    state.activeFileTab = fileTabs.length ? fileTabs[0].table : '';
                }
            }
            syncActiveMainTab();
        }

        function findTab(tbl) {
            for (var i = 0; i < state.openTabs.length; i++) {
                if (state.openTabs[i].table === tbl) return state.openTabs[i];
            }
            return null;
        }

        function activeTabObj() {
            if (state.activeWorkspace === 'sql') return null;
            var key = state.activeWorkspace === 'files' ? state.activeFileTab : state.activeTopTab;
            if (!key) return null;
            return findTab(key);
        }

        function closeTab(tbl) {
            var idx = -1;
            for (var i = 0; i < state.openTabs.length; i++) {
                if (state.openTabs[i].table === tbl) { idx = i; break; }
            }
            if (idx < 0) return;
            var removed = state.openTabs[idx];
            var wasFile = isFileTab(removed);
            var wsKey = wasFile ? 'files' : 'topfiles';
            var beforeGroup = getWorkspaceTabs(wsKey);
            var gIdx = -1;
            for (var g = 0; g < beforeGroup.length; g++) {
                if (beforeGroup[g].table === tbl) { gIdx = g; break; }
            }
            state.openTabs.splice(idx, 1);
            var afterGroup = getWorkspaceTabs(wsKey);
            if (wasFile) {
                if (state.activeFileTab === tbl) {
                    state.activeFileTab = afterGroup.length ? afterGroup[Math.min(Math.max(gIdx, 0), afterGroup.length - 1)].table : '';
                }
            } else {
                if (state.activeTopTab === tbl) {
                    state.activeTopTab = afterGroup.length ? afterGroup[Math.min(Math.max(gIdx, 0), afterGroup.length - 1)].table : '';
                }
            }
            syncActiveMainTab();
        }

        function activeSqlResIdx() {
            if (state.activeWorkspace === 'sql' && state.activeSqlSubTab && state.activeSqlSubTab.indexOf('sqlres:') === 0) {
                return Number(state.activeSqlSubTab.slice(7));
            }
            return -1;
        }

        function closeSqlTab(idx) {
            if (idx < 0 || idx >= state.sqlResults.length) return;
            state.sqlResults.splice(idx, 1);
            var curIdx = activeSqlResIdx();
            if (curIdx === idx) {
                if (state.sqlResults.length) {
                    var nextIdx = Math.min(idx, state.sqlResults.length - 1);
                    state.activeSqlSubTab = 'sqlres:' + nextIdx;
                } else {
                    state.activeSqlSubTab = 'editor';
                }
            } else if (curIdx > idx) {
                state.activeSqlSubTab = 'sqlres:' + (curIdx - 1);
            }
            syncActiveMainTab();
        }

        function sendAction(action, payload) {
            var ch = root.TWebChannel;
            if (!ch || typeof ch.send !== 'function') {
                return Promise.resolve({ ok: false, error: 'Bridge FWWebEx.TWebChannel indisponivel (modo offline).' });
            }
            var reqId = 'dbsdu_' + Date.now() + '_' + Math.floor(Math.random() * 10000);
            var hbToMs = Number(state.hbBridgeTimeoutMs || 120000);
            var body = Object.assign({}, payload || {}, {
                id: reqId,
                browseId: cfg.id,
                targetId: cfg.id,
                requestId: reqId,
                action: action,
                hbBridgeTimeoutMs: hbToMs
            });
            var reqTimeoutMs = Math.max(120000, hbToMs + 30000);
            var reqStartedAt = Date.now();
            return new Promise(function (resolve) {
                var done = false;
                var off = null;
                var finish = function (resObj) {
                    var elMs = Math.max(0, Date.now() - reqStartedAt);
                    if (resObj && typeof resObj === 'object') {
                        resObj.__elapsedMs = elMs;
                    }
                    resolve(resObj);
                };
                var timer = setTimeout(function () {
                    if (done) return;
                    done = true;
                    if (typeof off === 'function') off();
                    finish({ ok: false, error: 'Timeout aguardando resposta WebExDBEngine (' + action + ' / ' + Math.round(reqTimeoutMs / 1000) + 's).' });
                }, reqTimeoutMs);

                var handler = function (evt, raw) {
                    if (evt !== 'FWWEBEX_DBSTUDIO_ACTION_RESULT') return false;
                    var msg = raw;
                    if (typeof raw === 'string') {
                        try { msg = JSON.parse(raw); } catch (e) { msg = null; }
                    }
                    if (!msg) return false;
                    var msgId = msg.id || msg.requestId;
                    if (msgId && msgId !== reqId) return false;
                    if (done) return true;
                    done = true;
                    clearTimeout(timer);
                    if (typeof off === 'function') off();
                    finish(msg.payload || msg);
                    return true;
                };

                if (typeof ch.onAdvplToJs === 'function') {
                    off = ch.onAdvplToJs(handler);
                }
                Promise.resolve(ch.send('FWWEBEX_DBSTUDIO_ACTION', JSON.stringify(body))).catch(function (err) {
                    if (done) return;
                    done = true;
                    clearTimeout(timer);
                    if (typeof off === 'function') off();
                    resolve({ ok: false, error: (err && err.message) ? err.message : String(err) });
                });
            });
        }

        function emitExportOutput(fmt, g) {
            if (!g || !g.rows || !g.rows.length) {
                setNotice('warning', 'Nenhum registro para exportar.');
                render();
                return;
            }
            var base = (g.title || 'webexdbengine_export').replace(/[^a-zA-Z0-9_-]/g, '_');
            var filterNote = g.filterLabel ? (' | filtro: ' + g.filterLabel) : '';
            var truncNote = g.truncated ? (' [teto de seguranca: ' + g.rows.length + ' de ' + (g.total || g.rows.length) + ' registros; use WHERE para refinar]') : '';
            var countInfo = g.rows.length + ' registros de ' + g.title + filterNote + truncNote;
            var deliverText = function (label, text, fname, mime) {
                var saveToServer = function (dir, fileName, alsoLocal) {
                    sendAction('SAVE_SERVER_FILE', { dir: dir, fileName: fileName, content: text }).then(function (res) {
                        if (res && res.ok) {
                            var prefix = alsoLocal ? ('Exportacao ' + label + ' baixada local e salva no servidor: ') : ('Exportacao ' + label + ' salva no servidor: ');
                            dispatchToastAndCenter(prefix + (res.path || fileName), g.truncated ? 'warning' : 'success', { details: (res.path || fileName) + ' (' + countInfo + ')' });
                        } else {
                            dispatchToastAndCenter('Falha ao salvar ' + label + ' no servidor: ' + ((res && res.error) || 'erro'), 'danger');
                        }
                    });
                };
                if (state.exportTarget === 'server') {
                    if (root.FileBrowser && typeof root.FileBrowser.openSaveDialog === 'function') {
                        root.FileBrowser.openSaveDialog({
                            title: 'Salvar Exportacao ' + label + ' (' + (g.title || 'Dados') + ')',
                            subtitle: 'Pesquise ou navegue nas pastas do servidor, defina o nome e escolha Servidor, Local ou Ambos',
                            initialDir: state.exportServerDir || '\\fwwebex\\exports\\',
                            defaultFileName: fname,
                            filter: '*.csv;*.json;*.xml;*.txt;*.zip',
                            allowLocalChoice: true,
                            defaultTarget: 'server',
                            fetchDir: function (targetDir, mask) {
                                return sendAction('LIST_SERVER_FILES', { dir: targetDir || '\\', filter: mask || '*.*' });
                            },
                            onSave: function (sel) {
                                var chosenName = (sel && sel.fileName) ? sel.fileName : fname;
                                var chosenDir = (sel && sel.dir) ? sel.dir : state.exportServerDir;
                                var chosenTarget = (sel && sel.target) ? sel.target : 'server';
                                if (chosenDir) state.exportServerDir = chosenDir;
                                if (chosenTarget === 'local' || chosenTarget === 'both') {
                                    downloadText(text, chosenName, mime);
                                }
                                if (chosenTarget === 'server' || chosenTarget === 'both') {
                                    saveToServer(chosenDir, chosenName, chosenTarget === 'both');
                                } else {
                                    dispatchToastAndCenter('Exportacao ' + label + ' gerada (' + countInfo + ').', g.truncated ? 'warning' : 'success', { details: chosenName + filterNote + truncNote });
                                }
                            }
                        });
                    } else {
                        saveToServer(state.exportServerDir, fname, false);
                    }
                } else {
                    downloadText(text, fname, mime);
                    dispatchToastAndCenter('Exportacao ' + label + ' gerada (' + countInfo + ').', g.truncated ? 'warning' : 'success', { details: fname + filterNote + truncNote });
                }
            };
            if (fmt === 'csv') {
                deliverText('CSV', toDelim(g.columns, g.rows, ';'), base + '.csv', 'text/csv;charset=utf-8');
            } else if (fmt === 'json') {
                deliverText('JSON', JSON.stringify(g.rows, null, 2), base + '.json', 'application/json;charset=utf-8');
            } else if (fmt === 'xml') {
                deliverText('XML', toXml(g.columns, g.rows, base), base + '.xml', 'application/xml;charset=utf-8');
            } else if (fmt === 'sdf') {
                deliverText('SDF', toSdf(g.columns, g.rows), base + '.txt', 'text/plain;charset=utf-8');
            } else if (fmt === 'xlsx') {
                var colNames = g.columns.map(function (c) { return typeof c === 'string' ? c : c.name; });
                var xlsxBuilder = (root.ImportParsers && typeof root.ImportParsers.buildXlsxBytes === 'function')
                    ? root.ImportParsers.buildXlsxBytes
                    : ((root.DBStudioETL && typeof root.DBStudioETL.buildXlsxBytes === 'function') ? root.DBStudioETL.buildXlsxBytes : null);
                var xlsxBytes = xlsxBuilder ? xlsxBuilder(colNames, g.rows, base.slice(0, 31) || 'Dados') : null;
                if (!xlsxBytes) {
                    setNotice('warning', 'Motor OOXML (.xlsx) indisponivel; utilize Relatorio (Report) -> Excel.');
                    render();
                    return;
                }
                var xlsxMime = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
                var xlsxName = base + '.xlsx';
                var dlXlsxLocal = function (fn) {
                    var blob = new Blob([xlsxBytes], { type: xlsxMime });
                    var url = URL.createObjectURL(blob);
                    var a = document.createElement('a');
                    a.href = url;
                    a.download = fn;
                    document.body.appendChild(a);
                    a.click();
                    document.body.removeChild(a);
                    setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
                };
                var saveXlsxSrv = function (dir, fn, alsoLocal) {
                    var b64 = (root.DBStudioETL && typeof root.DBStudioETL.bytesToBase64 === 'function')
                        ? root.DBStudioETL.bytesToBase64(xlsxBytes)
                        : '';
                    if (!b64 && typeof btoa === 'function') {
                        var chunks = [];
                        for (var i = 0; i < xlsxBytes.length; i += 8192) {
                            chunks.push(String.fromCharCode.apply(null, xlsxBytes.subarray(i, i + 8192)));
                        }
                        b64 = btoa(chunks.join(''));
                    }
                    sendAction('SAVE_SERVER_FILE', { dir: dir, fileName: fn, contentBase64: b64 }).then(function (res) {
                        if (res && res.ok) {
                            var prefix = alsoLocal ? 'Exportacao XLSX baixada local e salva no servidor: ' : 'Exportacao XLSX salva no servidor: ';
                            dispatchToastAndCenter(prefix + (res.path || fn), g.truncated ? 'warning' : 'success', { details: (res.path || fn) + ' (' + countInfo + ')' });
                        } else {
                            dispatchToastAndCenter('Falha ao salvar XLSX no servidor: ' + ((res && res.error) || 'erro'), 'danger');
                        }
                    });
                };
                if (state.exportTarget === 'server') {
                    if (root.FileBrowser && typeof root.FileBrowser.openSaveDialog === 'function') {
                        root.FileBrowser.openSaveDialog({
                            title: 'Salvar Exportacao Excel (.xlsx) - ' + (g.title || 'Dados'),
                            subtitle: 'Escolha pasta no servidor, nome do arquivo .xlsx e destino (Servidor, Local ou Ambos)',
                            initialDir: state.exportServerDir || '\\fwwebex\\exports\\',
                            defaultFileName: xlsxName,
                            filter: '*.*',
                            allowLocalChoice: true,
                            defaultTarget: 'server',
                            fetchDir: function (targetDir, mask) {
                                return sendAction('LIST_SERVER_FILES', { dir: targetDir || '\\', filter: mask || '*.*' });
                            },
                            onSave: function (sel) {
                                var fn = (sel && sel.fileName) ? sel.fileName : xlsxName;
                                if (!/\.xlsx$/i.test(fn)) fn += '.xlsx';
                                var d = (sel && sel.dir) ? sel.dir : state.exportServerDir;
                                var tgt = (sel && sel.target) ? sel.target : 'server';
                                if (d) state.exportServerDir = d;
                                if (tgt === 'local' || tgt === 'both') dlXlsxLocal(fn);
                                if (tgt === 'server' || tgt === 'both') saveXlsxSrv(d, fn, tgt === 'both');
                                else dispatchToastAndCenter('Exportacao XLSX gerada (' + countInfo + ').', g.truncated ? 'warning' : 'success', { details: fn + filterNote + truncNote });
                            }
                        });
                    } else {
                        saveXlsxSrv(state.exportServerDir, xlsxName, false);
                    }
                } else {
                    dlXlsxLocal(xlsxName);
                    dispatchToastAndCenter('Exportacao XLSX gerada (' + countInfo + ').', g.truncated ? 'warning' : 'success', { details: xlsxName + filterNote + truncNote });
                }
            } else if (fmt === 'report') {
                if (root.Report && typeof root.Report.openQuickReport === 'function') {
                    var cols = g.columns.map(function (c) {
                        var n = typeof c === 'string' ? c : c.name;
                        var t = typeof c === 'object' && c && c.type ? String(c.type).toUpperCase() : 'C';
                        return { field: n, title: n, align: t === 'N' ? 'right' : 'left' };
                    });
                    var matrixRows = g.rows.map(function (row) {
                        return cols.map(function (c) {
                            var v = row && row[c.field] != null ? row[c.field] : '';
                            return v;
                        });
                    });
                    var sub = g.rows.length + ' registros' + filterNote + (g.truncated ? (' (teto de exportacao: ' + g.rows.length + ' de ' + (g.total || g.rows.length) + ')') : '');
                    var repOk = root.Report.openQuickReport({
                        id: 'webexdbengine_report_' + (base || 'grid'),
                        title: 'WebExDBEngine - ' + g.title,
                        subtitle: sub,
                        sections: [{ title: g.title || 'Dados', columns: cols, rows: matrixRows }]
                    });
                    if (!repOk) {
                        setNotice('warning', 'Nao foi possivel abrir o modal de relatorio.');
                        render();
                    } else {
                        dispatchToastAndCenter('QuickReport aberto para ' + g.title + ' (' + countInfo + ').', g.truncated ? 'warning' : 'info', { toast: !!g.truncated });
                    }
                } else {
                    setNotice('warning', 'Modulo WebExReport nao carregado neste ambiente.');
                    render();
                }
            }
        }

        function fetchActiveDataset(actionLabel, exportLimit) {
            var maxLim = Number(exportLimit) || 10000;
            var sIdx = activeSqlResIdx();
            if (sIdx >= 0 || state.activeMainTab === 'sql') {
                var r = state.sqlResults[sIdx >= 0 ? sIdx : 0];
                if (!r || !r.rows || !r.rows.length) {
                    setNotice('warning', 'Nenhum registro carregado para ' + actionLabel + '.');
                    render();
                    return Promise.resolve(null);
                }
                var sqlNeedAll = !!(r.sql && (r.hasNext || (r.total && r.total > r.rows.length) || (r.page && r.page > 1)));
                if (!sqlNeedAll) {
                    return Promise.resolve({
                        columns: r.columns,
                        rows: r.rows,
                        title: r.title || 'Consulta SQL',
                        total: r.total || r.rows.length,
                        truncated: false,
                        filterLabel: '',
                        connector: r.connector || state.connector
                    });
                }
                setLoading(true, 'Carregando registros da consulta SQL para ' + actionLabel + '...');
                render();
                return sendAction('EXEC_SQL', {
                    sql: r.sql,
                    page: 1,
                    pageSize: maxLim,
                    limit: maxLim,
                    exportAll: true,
                    exportLimit: maxLim,
                    connector: r.connector || state.connector,
                    sqliteFile: r.sqliteFile !== undefined ? r.sqliteFile : state.sqliteFile
                }).then(function (res) {
                    setLoading(false);
                    if (!res || !res.ok) {
                        var errMsg = (res && res.error) ? res.error : 'Falha ao carregar registros completos da consulta SQL.';
                        setNotice('error', errMsg, { details: buildErrorDetails('LOAD_DATASET_' + String(actionLabel || '').toUpperCase(), res || { error: errMsg }, { table: r.title || 'Consulta SQL', sql: r.sql, connector: r.connector || state.connector, sqliteFile: r.sqliteFile !== undefined ? r.sqliteFile : state.sqliteFile }) });
                        render();
                        return null;
                    }
                    render();
                    return {
                        columns: (res.columns && res.columns.length) ? res.columns : r.columns,
                        rows: res.rows || [],
                        title: r.title || 'Consulta SQL',
                        total: res.total || (res.rows ? res.rows.length : 0),
                        truncated: !!(res.truncated || res.hasNext),
                        filterLabel: '',
                        connector: r.connector || state.connector
                    };
                }).catch(function (err) {
                    setLoading(false);
                    setNotice('error', (err && err.message) ? err.message : String(err || 'Erro ao carregar consulta SQL.'));
                    render();
                    return null;
                });
            }

            var tab = activeTabObj();
            if (!tab || !tab.rows || !tab.rows.length) {
                setNotice('warning', 'Nenhum registro carregado para ' + actionLabel + '. Abra uma tabela ou execute uma query SQL primeiro.');
                render();
                return Promise.resolve(null);
            }
            var filterParts = [];
            if (tab.where && String(tab.where).trim()) filterParts.push(String(tab.where).trim());
            if (tab.goRec && Number(tab.goRec) > 0) filterParts.push('RecNo=' + Number(tab.goRec));
            if (tab.delMode && tab.delMode !== 'ALL') filterParts.push(tab.delMode);
            var filterLabel = filterParts.join(' | ');

            var knownTotal = Number(tab.totalRows || 0);
            var alreadyComplete = (tab.page === 1 && tab.hasNext === false && knownTotal > 0 && tab.rows.length >= knownTotal);
            if (alreadyComplete) {
                return Promise.resolve({
                    columns: tab.columns,
                    rows: tab.rows,
                    title: tab.table,
                    total: knownTotal,
                    truncated: false,
                    filterLabel: filterLabel,
                    connector: tab.connector || state.connector
                });
            }

            setLoading(true, 'Carregando registros de ' + tab.table + ' para ' + actionLabel + '...');
            render();
            return sendAction('QUERY_PAGE', {
                table: tab.table,
                where: tab.where || '',
                orderBy: tab.orderBy || 'R_E_C_N_O_',
                indexOrder: Number(tab.activeIndexOrder || 0) || 0,
                delMode: tab.delMode || 'ALL',
                page: 1,
                pageSize: maxLim,
                exportAll: true,
                exportLimit: maxLim,
                recno: tab.goRec ? Number(tab.goRec) : 0,
                connector: tab.connector || state.connector,
                sqliteFile: tab.sqliteFile !== undefined ? tab.sqliteFile : state.sqliteFile
            }).then(function (res) {
                setLoading(false);
                if (!res || !res.ok) {
                    var errMsg = (res && res.error) ? res.error : 'Falha ao carregar registros completos.';
                    setNotice('error', errMsg, { details: buildErrorDetails('LOAD_DATASET_' + String(actionLabel || '').toUpperCase(), res || { error: errMsg }, { table: tab.table, where: tab.where || '', connector: tab.connector || state.connector, sqliteFile: tab.sqliteFile !== undefined ? tab.sqliteFile : state.sqliteFile }) });
                    render();
                    return null;
                }
                render();
                return {
                    columns: (res.columns && res.columns.length) ? res.columns : tab.columns,
                    rows: res.rows || [],
                    title: tab.table,
                    total: res.total || (res.rows ? res.rows.length : 0),
                    truncated: !!(res.truncated || res.hasNext || (res.total && res.rows && res.total > res.rows.length)),
                    filterLabel: filterLabel,
                    connector: tab.connector || state.connector
                };
            }).catch(function (err) {
                setLoading(false);
                setNotice('error', (err && err.message) ? err.message : String(err || 'Erro ao carregar tabela.'));
                render();
                return null;
            });
        }

        function downloadBase64Bytes(b64, fileName, mime) {
            if (!b64) return;
            var bytes = null;
            if (root.DBStudioETL && typeof root.DBStudioETL.base64ToBytes === 'function') {
                bytes = root.DBStudioETL.base64ToBytes(b64);
            } else if (typeof atob === 'function') {
                var bin = atob(b64);
                bytes = new Uint8Array(bin.length);
                for (var i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
            }
            if (!bytes) return;
            var blob = new Blob([bytes], { type: mime || 'application/octet-stream' });
            var url = URL.createObjectURL(blob);
            var a = document.createElement('a');
            a.href = url;
            a.download = fileName;
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
            setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
        }

        function exportToSqliteActive() {
            var isSqlRes = (state.activeWorkspace === 'sql' && activeSqlResIdx() >= 0);
            var curTab = !isSqlRes ? activeTabObj() : null;
            var curSqlRes = isSqlRes ? (state.sqlResults[activeSqlResIdx()] || null) : null;
            if (!curTab && !curSqlRes) {
                setNotice('warning', 'Abra uma tabela ou execute uma consulta SQL para exportar para SQLite.');
                render();
                return;
            }
            var rawTitle = curSqlRes ? (curSqlRes.title || 'QUERY_RESULT') : (curTab.table || 'TABELA');
            var cleanTbl = String(rawTitle).replace(/[^a-zA-Z0-9_]+/g, '_').replace(/^_+|_+$/g, '') || 'DADOS';
            var defaultFname = cleanTbl.toLowerCase() + '.sqlite';

            var runExport = function (sel) {
                var chosenDir = (sel && sel.dir) ? sel.dir : (state.exportServerDir || '\\fwwebex\\exports\\');
                var chosenName = (sel && sel.fileName) ? sel.fileName : defaultFname;
                var chosenTarget = (sel && sel.target) ? sel.target : (state.exportTarget === 'server' ? 'server' : 'local');
                if (chosenDir) state.exportServerDir = chosenDir;

                var conn = curSqlRes ? getWorkspaceConnector('sql') : (curTab.connector || state.connector);
                var useRowsFallback = isHbConnector(conn) || (curSqlRes && !curSqlRes.sql);
                var payload = {
                    sourceType: useRowsFallback ? 'ROWS' : (curSqlRes ? 'SQL' : 'TABLE'),
                    table: curTab ? curTab.table : '',
                    sql: curSqlRes ? (curSqlRes.sql || '') : '',
                    where: curTab ? (curTab.where || '') : '',
                    orderBy: curTab ? (curTab.orderBy || '') : '',
                    delMode: curTab ? (curTab.delMode || 'ACTIVE') : 'ACTIVE',
                    connector: conn,
                    sqliteFile: curTab ? (curTab.sqliteFile || '') : '',
                    dir: chosenDir,
                    fileName: chosenName,
                    tableName: cleanTbl,
                    driver: 'SQLITE',
                    keepOnServer: (chosenTarget === 'server' || chosenTarget === 'both'),
                    returnBase64: (chosenTarget === 'local' || chosenTarget === 'both')
                };
                if (useRowsFallback) {
                    payload.columns = curSqlRes ? (curSqlRes.columns || []) : ((curTab.metaFields && curTab.metaFields.length) ? curTab.metaFields : (curTab.columns || []));
                    payload.rows = curSqlRes ? (curSqlRes.rows || []) : (curTab.rows || []);
                }
                if (root.Loading) root.Loading.show('Exportando para SQLite...', useRowsFallback ? 'Gravando registros tipados' : 'Copiando dados via DBTblCopy (nativo)');
                sendAction('EXPORT_SQLITE', payload).then(function (res) {
                    if (root.Loading) root.Loading.hide();
                    if (res && res.ok) {
                        if ((chosenTarget === 'local' || chosenTarget === 'both') && res.contentBase64) {
                            downloadBase64Bytes(res.contentBase64, res.fileName || chosenName, 'application/x-sqlite3');
                        }
                        var msg = 'SQLite gerado (' + (res.rowCount || 0) + ' regs, ' + (res.mode || 'DBTBLCOPY') + ')';
                        if (chosenTarget === 'server' || chosenTarget === 'both' || res.downloadSkipped) {
                            msg += ': ' + (res.path || chosenName);
                        }
                        if (res.downloadWarning) {
                            dispatchToastAndCenter(res.downloadWarning, 'warning', { details: msg });
                        } else {
                            dispatchToastAndCenter(msg, 'success', { details: (res.path || chosenName) + ' | tabela: ' + (res.tableName || cleanTbl) });
                        }
                    } else {
                        dispatchToastAndCenter('Falha ao exportar para SQLite: ' + ((res && res.error) || 'erro'), 'danger');
                    }
                }).catch(function (err) {
                    if (root.Loading) root.Loading.hide();
                    dispatchToastAndCenter('Erro ao exportar para SQLite: ' + ((err && err.message) || String(err)), 'danger');
                });
            };

            if (root.FileBrowser && typeof root.FileBrowser.openSaveDialog === 'function') {
                root.FileBrowser.openSaveDialog({
                    title: 'Exportar para SQLite (' + rawTitle + ')',
                    subtitle: 'Escolha pasta no servidor, nome do arquivo .sqlite/.sdb e destino (Servidor, Local ou Ambos)',
                    initialDir: state.exportServerDir || '\\fwwebex\\exports\\',
                    defaultFileName: defaultFname,
                    filter: 'DATABASE',
                    allowLocalChoice: true,
                    defaultTarget: state.exportTarget === 'server' ? 'server' : 'both',
                    fetchDir: function (targetDir, mask) {
                        return sendAction('LIST_SERVER_FILES', { dir: targetDir || '\\', filter: mask || 'DATABASE' });
                    },
                    onSave: runExport
                });
            } else {
                runExport({ dir: state.exportServerDir, fileName: defaultFname, target: state.exportTarget || 'local' });
            }
        }

        function isReservedTopconnName(name) {
            var n = String(name || '').trim().toUpperCase();
            if (!n) return true;
            var pref = ['SX', 'SIX', 'SM0', 'SM2', 'SM4', 'SYS_', 'MP_', 'TOP_', 'XX', 'H_'];
            for (var i = 0; i < pref.length; i++) {
                if (n.indexOf(pref[i]) === 0) return true;
            }
            return false;
        }

        function exportToTopconnActive() {
            var isSqlRes = (state.activeWorkspace === 'sql' && activeSqlResIdx() >= 0);
            var curTab = !isSqlRes ? activeTabObj() : null;
            var curSqlRes = isSqlRes ? (state.sqlResults[activeSqlResIdx()] || null) : null;
            if (!curTab && !curSqlRes) {
                setNotice('warning', 'Abra uma tabela ou execute uma consulta SQL para exportar para TOPCONN.');
                render();
                return;
            }
            var rawTitle = curSqlRes ? (curSqlRes.title || 'QUERY') : (curTab.table || 'TABELA');
            var cleanBase = String(rawTitle).split(/[\\/]/).pop().replace(/\.[a-z0-9]+$/i, '').replace(/[^a-zA-Z0-9_]+/g, '_').replace(/^_+|_+$/g, '').toUpperCase() || 'DADOS';
            var suggested = cleanBase.indexOf('FWX_') === 0 ? (cleanBase + '_COPY').slice(0, 24) : ('FWX_' + cleanBase).slice(0, 24);
            var sameTableSource = (curTab && !isFileTab(curTab) && !isHbConnector(curTab.connector || state.connector)) ? String(curTab.table || '').trim().toUpperCase() : '';

            var oldModal = document.getElementById('fwwebex_dbsdu_exp_topconn_modal');
            if (oldModal) oldModal.remove();
            var wrap = document.createElement('div');
            wrap.id = 'fwwebex_dbsdu_exp_topconn_modal';
            wrap.className = 'fwwebex-dbsdu-modal-backdrop';
            wrap.innerHTML =
                '<div class="fwwebex-dbsdu-modal" style="max-width:520px;">' +
                    '<div class="fwwebex-dbsdu-modal-header">' +
                        '<div><strong>Exportar para TOPCONN (Nova Tabela)</strong><div class="fwwebex-dbsdu-sub">Origem: ' + esc(rawTitle) + '</div></div>' +
                        '<button type="button" class="btn-close" data-sdu-topexp-close aria-label="Fechar"></button>' +
                    '</div>' +
                    '<div class="fwwebex-dbsdu-modal-body">' +
                        '<div class="mb-3">' +
                            '<label class="form-label small mb-1"><strong>Nome da tabela destino (TOP_FILES)</strong></label>' +
                            '<input type="text" class="form-control form-control-sm" maxlength="30" data-sdu-topexp-name value="' + esc(suggested) + '" placeholder="Ex: FWX_SX5990">' +
                            '<div class="form-text small" data-sdu-topexp-hint>Criada via DBCreate(..., "TOPCONN") e populada via INSERT/DBTblCopy. Tabelas do SX2 e prefixos reservados (SX, SIX, SM0, SYS_, TOP_, MP_) sao protegidos.</div>' +
                        '</div>' +
                        '<div class="form-check form-check-sm mb-2">' +
                            '<input class="form-check-input" type="checkbox" id="fwxTopExpOverwrite" data-sdu-topexp-overwrite>' +
                            '<label class="form-check-label small" for="fwxTopExpOverwrite">Substituir se ja existir (somente tabelas nao-sistema)</label>' +
                        '</div>' +
                        '<div class="form-check form-check-sm mb-2">' +
                            '<input class="form-check-input" type="checkbox" id="fwxTopExpOpen" data-sdu-topexp-open checked>' +
                            '<label class="form-check-label small" for="fwxTopExpOpen">Abrir nova tabela automaticamente apos exportar</label>' +
                        '</div>' +
                        '<div class="small text-danger d-none" data-sdu-topexp-err></div>' +
                    '</div>' +
                    '<div class="fwwebex-dbsdu-modal-footer">' +
                        '<button type="button" class="btn btn-sm btn-outline-secondary" data-sdu-topexp-close>Cancelar</button>' +
                        '<button type="button" class="btn btn-sm btn-primary" data-sdu-topexp-go>Criar e Exportar</button>' +
                    '</div>' +
                '</div>';
            document.body.appendChild(wrap);

            var nameEl = wrap.querySelector('[data-sdu-topexp-name]');
            var ovwEl = wrap.querySelector('[data-sdu-topexp-overwrite]');
            var openEl = wrap.querySelector('[data-sdu-topexp-open]');
            var errEl = wrap.querySelector('[data-sdu-topexp-err]');
            var goBtn = wrap.querySelector('[data-sdu-topexp-go]');
            var closeModal = function () { if (wrap && wrap.parentNode) wrap.parentNode.removeChild(wrap); };

            wrap.querySelectorAll('[data-sdu-topexp-close]').forEach(function (b) { b.addEventListener('click', closeModal); });
            var validateInput = function () {
                var val = String(nameEl.value || '').trim().toUpperCase().replace(/[^A-Z0-9_]/g, '');
                if (!val || !/^[A-Z]/.test(val)) {
                    errEl.textContent = 'Informe um nome iniciando por letra (A-Z, 0-9, _).';
                    errEl.classList.remove('d-none');
                    goBtn.disabled = true;
                    return '';
                }
                if (isReservedTopconnName(val)) {
                    errEl.textContent = 'Nome bloqueado: prefixo reservado do sistema Protheus/DBAccess. Use ex: FWX_' + val;
                    errEl.classList.remove('d-none');
                    goBtn.disabled = true;
                    return '';
                }
                if (sameTableSource && val === sameTableSource) {
                    errEl.textContent = 'Operacao bloqueada: nao e permitido exportar a tabela para ela mesma (' + val + ').';
                    errEl.classList.remove('d-none');
                    goBtn.disabled = true;
                    return '';
                }
                errEl.classList.add('d-none');
                goBtn.disabled = false;
                return val;
            };
            nameEl.addEventListener('input', validateInput);
            validateInput();
            nameEl.focus();
            nameEl.select();

            goBtn.addEventListener('click', function () {
                var targetName = validateInput();
                if (!targetName) return;
                var overwrite = !!(ovwEl && ovwEl.checked);
                var openAfter = !!(openEl && openEl.checked);
                closeModal();

                var conn = curSqlRes ? getWorkspaceConnector('sql') : (curTab.connector || state.connector);
                var useRowsFallback = isHbConnector(conn) || (curSqlRes && !curSqlRes.sql);
                var payload = {
                    sourceType: useRowsFallback ? 'ROWS' : (curSqlRes ? 'SQL' : 'TABLE'),
                    table: curTab ? curTab.table : '',
                    sql: curSqlRes ? (curSqlRes.sql || '') : '',
                    where: curTab ? (curTab.where || '') : '',
                    orderBy: curTab ? (curTab.orderBy || '') : '',
                    delMode: curTab ? (curTab.delMode || 'ACTIVE') : 'ACTIVE',
                    connector: conn,
                    sqliteFile: curTab ? (curTab.sqliteFile || '') : '',
                    targetTable: targetName,
                    overwrite: overwrite
                };
                if (useRowsFallback) {
                    payload.columns = curSqlRes ? (curSqlRes.columns || []) : ((curTab.metaFields && curTab.metaFields.length) ? curTab.metaFields : (curTab.columns || []));
                    payload.rows = curSqlRes ? (curSqlRes.rows || []) : (curTab.rows || []);
                }
                if (root.Loading) root.Loading.show('Exportando para TOPCONN (' + targetName + ')...', 'Criando via DBCreate e populando dados');
                sendAction('EXPORT_TOPCONN', payload).then(function (res) {
                    if (root.Loading) root.Loading.hide();
                    if (res && res.ok) {
                        var createdTbl = res.table || targetName;
                        dispatchToastAndCenter('Tabela TOPCONN criada: ' + createdTbl + ' (' + (res.rowCount || 0) + ' regs, ' + (res.mode || 'DBTBLCOPY') + ').', 'success', { details: 'Tabela ' + createdTbl + ' registrada em TOP_FILES.' });
                        state.activeWorkspace = 'topfiles';
                        state.connector = 'TOPCONN';
                        state.sqliteFile = '';
                        refreshTableList();
                        if (openAfter) {
                            openTable(createdTbl, true, 'TOPCONN', '');
                        }
                    } else {
                        dispatchToastAndCenter('Falha ao exportar para TOPCONN: ' + ((res && res.error) || 'erro'), 'danger');
                    }
                }).catch(function (err) {
                    if (root.Loading) root.Loading.hide();
                    dispatchToastAndCenter('Erro ao exportar para TOPCONN: ' + ((err && err.message) || String(err)), 'danger');
                });
            });
        }

        function exportData(fmt) {
            if (fmt === 'sqlite') {
                exportToSqliteActive();
                return Promise.resolve(true);
            }
            if (fmt === 'topconn') {
                exportToTopconnActive();
                return Promise.resolve(true);
            }
            return fetchActiveDataset(String(fmt || '').toUpperCase(), 10000).then(function (ds) {
                if (!ds) return false;
                emitExportOutput(fmt, ds);
                return true;
            });
        }

        function openBiModal(initialTab) {
            var mode = initialTab || 'dashboard';
            if (root.Loading) root.Loading.show('Preparando BI Instantaneo...', 'Carregando dados e inferindo schema');
            return fetchActiveDataset('BI Instantaneo', 10000).then(function (ds) {
                if (root.Loading) root.Loading.hide();
                if (!ds || !ds.rows || !ds.rows.length) return false;
                var activeTab = (state.activeMainTab !== 'sql') ? activeTabObj() : null;
                var metaFields = (activeTab && Array.isArray(activeTab.metaFields)) ? activeTab.metaFields : [];
                var schema = inferBiSchema(ds.columns, ds.rows, metaFields);
                var tableKey = String(ds.title || 'QUERY').trim();
                var savedPreset = loadBiPreset(tableKey, schema);
                var biConfig = savedPreset || buildDefaultBiConfig(schema, ds.rows);
                var pivDef = buildPivotDefaults(ds.columns, ds.rows, schema, biConfig);
                var ctx = detectContextualViews(schema, ds.rows, biConfig);
                var uid = cfg.id + '_bi_' + Date.now();
                var autoWizard = (!savedPreset && schema.length > 12);
                state.biModal = {
                    uid: uid,
                    tab: mode,
                    title: ds.title || 'Dados',
                    tableKey: tableKey,
                    connector: ds.connector || state.connector,
                    filterLabel: ds.filterLabel || '',
                    total: ds.total || ds.rows.length,
                    truncated: !!ds.truncated,
                    columns: ds.columns,
                    colNames: normalizeColNames(ds.columns),
                    realRows: ds.rows,
                    homologRows: null,
                    homolog: false,
                    showSchema: false,
                    wizardOpen: autoWizard,
                    wizardStep: 1,
                    wizardSearch: '',
                    wizardShowAllMetrics: false,
                    hasSavedPreset: !!savedPreset,
                    savePreset: true,
                    biConfig: biConfig,
                    schema: schema,
                    pivotCfg: pivDef,
                    ctxCfg: ctx,
                    ctxMode: ctx.hasKanban ? 'kanban' : (ctx.hasTimeline ? 'timeline' : 'kanban'),
                    maximized: true,
                    dx: 0,
                    dy: 0
                };
                dispatchToastAndCenter('BI Instantaneo aberto para ' + ds.title + ' (' + ds.rows.length + ' registros' + (savedPreset ? ', preset carregado' : '') + ').', ds.truncated ? 'warning' : 'info', { toast: false });
                render();
                return true;
            });
        }

        function loadStatusAndTables() {
            setLoading(true, 'Carregando status e catalogo...');
            render();
            Promise.all([
                sendAction('STATUS', {}),
                sendAction('LIST_TABLES', { search: state.tableSearch, limit: state.tablePageSize, offset: 0, loadAll: false }),
                sendAction('LOAD_HISTORY', {}),
                sendAction('LOAD_COLUMNS', {})
            ]).then(function (all) {
                var st = all[0] || {};
                var tb = all[1] || {};
                var hs = all[2] || {};
                var cm = all[3] || {};
                if (st.ok) {
                    state.connector = st.connector || state.connector;
                    state.sqliteFile = st.sqliteFile || state.sqliteFile || '';
                    state.rootLabel = st.rootLabel || state.rootLabel || '[SERVIDOR]\\';
                    state.defaultAllowWrite = !!st.allowWrite;
                    state.allowWrite = !!st.allowWrite;
                    state.sqlAllowWrite = !!st.allowWrite;
                    state.dbType = st.dbType || 'TOPCONN';
                    state.topconnReady = !!st.topconnReady;
                    state.hbBridgeReady = !!st.hbBridgeReady;
                    if (st.hbBridgeTimeoutMs && Number(st.hbBridgeTimeoutMs) >= 5000) {
                        var hasSaved = false;
                        try { hasSaved = !!(typeof global.localStorage !== 'undefined' && global.localStorage.getItem('fwwebex_dbsdu_hb_timeout')); } catch (_e) {}
                        if (!hasSaved) state.hbBridgeTimeoutMs = Number(st.hbBridgeTimeoutMs);
                    }
                    state.sqliteReady = !!st.sqliteReady;
                }
                var initialTable = state.activeMainTab && state.activeMainTab !== 'sql' ? state.activeMainTab : '';
                if (tb.ok && Array.isArray(tb.tables)) {
                    applyTableListResponse(tb, { append: false });
                }
                if (hs.ok && hs.state && Array.isArray(hs.state.items)) {
                    state.sqlHistory = hs.state.items;
                }
                var cmState = (cm && (cm.state || cm.data || cm.value)) || null;
                if (cm && cm.ok && cmState && cmState.tables && typeof cmState.tables === 'object') {
                    state.savedColumnsMap = Object.assign({}, state.savedColumnsMap || {}, cmState.tables);
                    saveLocalSavedColumnsMap(state.savedColumnsMap);
                    (state.openTabs || []).forEach(function (ot) {
                        var k = normalizeTableColKey(ot.table);
                        if (!ot.visibleColumns && Array.isArray(state.savedColumnsMap[k]) && state.savedColumnsMap[k].length) {
                            ot.visibleColumns = state.savedColumnsMap[k].slice();
                        }
                    });
                }
                if (tb.ok && Array.isArray(tb.tables)) {
                    var totalLbl = state.tableTotal > state.tables.length ? (state.tables.length + '/' + state.tableTotal) : String(state.tables.length);
                    dispatchToastAndCenter('WebExDBStudio pronto (' + state.connector + ' | ' + totalLbl + ' tabelas).', 'info', { toast: false });
                } else if (tb.error) {
                    setNotice('error', tb.error, { details: buildErrorDetails('LIST_TABLES', tb, { connector: state.connector, sqliteFile: state.sqliteFile }) });
                }
                setLoading(false);
                if (initialTable) {
                    openTable(initialTable);
                } else {
                    if (!state.activeMainTab) {
                        state.activeWorkspace = (state.connector && state.connector.indexOf('SQLITE') === 0) ? 'files' : 'topfiles';
                        syncActiveMainTab();
                    }
                    render();
                }
            });
        }

        function openTable(tbl, forceReload, conn, sqlFile, opts) {
            if (!tbl) return;
            var hasInitWhere = !!(opts && typeof opts.where === 'string');
            if (hasInitWhere) forceReload = true;
            var isFileReq = !!(conn && String(conn).toUpperCase().indexOf('SQLITE') === 0);
            if (!isFileReq && !canPerm('topFiles.enabled', true)) {
                setNotice('warning', 'Acesso a TOP_FILES bloqueado pela politica de permissoes.');
                render();
                return;
            }
            if (isFileReq && !canPerm('files.enabled', true)) {
                setNotice('warning', 'Acesso a Files bloqueado pela politica de permissoes.');
                render();
                return;
            }
            if (!isFileReq && !isTablePermitted(tbl)) {
                setNotice('warning', 'Tabela ' + tbl + ' nao permitida pela politica de permissoes.');
                render();
                return;
            }
            var tab = findTab(tbl);
            if (tab && !forceReload && (tab.columns.length > 0 || tab.metaFields.length > 0)) {
                if (isFileTab(tab)) {
                    state.activeWorkspace = 'files';
                    state.activeFileTab = tbl;
                } else {
                    state.activeWorkspace = 'topfiles';
                    state.activeTopTab = tbl;
                }
                syncActiveMainTab();
                render();
                return;
            }
            if (!tab) {
                tab = createTabObj(tbl, conn, sqlFile);
                state.openTabs.push(tab);
            } else if (conn) {
                tab.connector = conn;
                tab.sqliteFile = sqlFile != null ? sqlFile : '';
            }
            if (hasInitWhere) {
                tab.where = opts.where;
                tab.page = 1;
            }
            if (opts && opts.parentLink) {
                tab.parentLink = Object.assign({ active: true, dirty: false }, opts.parentLink);
            }
            if (isFileTab(tab)) {
                state.activeWorkspace = 'files';
                state.activeFileTab = tbl;
            } else {
                state.activeWorkspace = 'topfiles';
                state.activeTopTab = tbl;
            }
            syncActiveMainTab();
            setLoading(true, 'Abrindo tabela ' + tbl + '...');
            render();
            Promise.all([
                sendAction('TABLE_META', { table: tbl, connector: tab.connector, sqliteFile: tab.sqliteFile }),
                sendAction('QUERY_PAGE', {
                    table: tbl,
                    connector: tab.connector,
                    sqliteFile: tab.sqliteFile,
                    where: tab.where,
                    orderBy: tab.orderBy,
                    indexOrder: Number(tab.activeIndexOrder || 0) || 0,
                    delMode: tab.delMode,
                    page: tab.page,
                    pageSize: state.pageSize,
                    recno: Number(tab.recnoSearch) || 0
                })
            ]).then(function (res) {
                var meta = res[0] || {};
                var page = res[1] || {};
                if (meta.ok) {
                    tab.metaFields = meta.fields || [];
                    tab.metaIndexes = meta.indexes || [];
                }
                if (page.ok) {
                    tab.columns = page.columns || [];
                    tab.rows = page.rows || [];
                    tab.activeRowIdx = 0;
                    syncChildTabsFromParent(tab, 0);
                    tab.totalRows = page.total || tab.rows.length;
                    tab.hasNext = (typeof page.hasNext === 'boolean') ? page.hasNext : (tab.totalRows > (tab.page * tab.pageSize));
                    tab.elapsedMs = (page.elapsedMs != null) ? page.elapsedMs : page.__elapsedMs;
                    var openMsTxt = formatElapsedMs(tab.elapsedMs, false);
                    var openLogLines = [
                        'Operacao : OPEN_TABLE / QUERY_PAGE',
                        'Conector : ' + (tab.connector || state.connector || 'TOPCONN') + (tab.sqliteFile ? (' | Arquivo: ' + tab.sqliteFile) : ''),
                        'Tabela   : ' + tbl,
                        'Pagina   : ' + tab.page + ' (' + tab.rows.length + ' exibidas | total estimado: ' + tab.totalRows + ')'
                    ];
                    if (tab.elapsedMs != null) openLogLines.push('Tempo    : ' + formatElapsedMs(tab.elapsedMs, true));
                    if (tab.where) openLogLines.push('WHERE    : ' + tab.where);
                    setNotice(null, '');
                    dispatchToastAndCenter('Tabela ' + tbl + ' aberta (' + tab.rows.length + ' registros, pag. ' + tab.page + (openMsTxt ? (', ' + openMsTxt) : '') + ').', 'info', { toast: false, details: openLogLines.join('\n') });
                } else if (page.error) {
                    setNotice('error', page.error, { details: buildErrorDetails('QUERY_PAGE', page, { table: tbl, connector: tab.connector, sqliteFile: tab.sqliteFile, where: tab.where }) });
                }
                setLoading(false);
                render();
            });
        }

        function runQueryPage(targetTab) {
            var tab = targetTab || activeTabObj();
            if (!tab) return;
            setLoading(true, 'Consultando ' + tab.table + ' (pag. ' + tab.page + ', ' + state.pageSize + ' reg/pag)...');
            render();
            sendAction('QUERY_PAGE', {
                table: tab.table,
                connector: tab.connector || state.connector,
                sqliteFile: tab.sqliteFile || '',
                where: tab.where,
                orderBy: tab.orderBy,
                indexOrder: Number(tab.activeIndexOrder || 0) || 0,
                delMode: tab.delMode,
                page: tab.page,
                pageSize: state.pageSize,
                recno: Number(tab.recnoSearch) || 0
            }).then(function (page) {
                setLoading(false);
                if (page.ok) {
                    tab.columns = page.columns || [];
                    tab.rows = page.rows || [];
                    tab.totalRows = page.total || tab.rows.length;
                    tab.hasNext = (typeof page.hasNext === 'boolean') ? page.hasNext : (tab.totalRows > (tab.page * tab.pageSize));
                    tab.elapsedMs = (page.elapsedMs != null) ? page.elapsedMs : page.__elapsedMs;
                    var qpMsTxt = formatElapsedMs(tab.elapsedMs, false);
                    var qpLogLines = [
                        'Operacao : QUERY_PAGE',
                        'Conector : ' + (tab.connector || state.connector || 'TOPCONN') + (tab.sqliteFile ? (' | Arquivo: ' + tab.sqliteFile) : ''),
                        'Tabela   : ' + tab.table,
                        'Pagina   : ' + tab.page + ' (' + tab.rows.length + ' exibidas | total estimado: ' + tab.totalRows + ')'
                    ];
                    if (tab.elapsedMs != null) qpLogLines.push('Tempo    : ' + formatElapsedMs(tab.elapsedMs, true));
                    if (tab.where) qpLogLines.push('WHERE    : ' + tab.where);
                    setNotice(null, '');
                    dispatchToastAndCenter('Consulta ' + tab.table + ': ' + tab.rows.length + ' registros (pag. ' + tab.page + (qpMsTxt ? (', ' + qpMsTxt) : '') + ').', 'info', { toast: false, details: qpLogLines.join('\n') });
                } else {
                    setNotice('error', page.error || 'Falha ao consultar pagina.', { details: buildErrorDetails('QUERY_PAGE', page, { table: tab.table, connector: tab.connector, sqliteFile: tab.sqliteFile, where: tab.where }) });
                }
                render();
            });
        }

        function runSql(targetPage, onlyActiveIdx) {
            if (typeof onlyActiveIdx === 'number' && state.sqlResults[onlyActiveIdx]) {
                var single = state.sqlResults[onlyActiveIdx];
                if (typeof targetPage === 'number' && targetPage >= 1) single.page = targetPage;
                setLoading(true, 'Executando ' + single.title + ' (pagina ' + single.page + ', ' + state.pageSize + ' reg/pag)...');
                render();
                sendAction('EXEC_SQL', { sql: single.sql, page: single.page, pageSize: state.pageSize, limit: state.pageSize, connector: single.connector || state.connector, sqliteFile: single.sqliteFile !== undefined ? single.sqliteFile : state.sqliteFile }).then(function (res) {
                    setLoading(false);
                    if (res.ok) {
                        single.columns = res.columns || [];
                        single.rows = res.rows || [];
                        single.total = res.total != null ? res.total : single.rows.length;
                        single.hasNext = !!res.hasNext || (single.rows.length >= state.pageSize);
                        single.elapsedMs = (res.elapsedMs != null) ? res.elapsedMs : res.__elapsedMs;
                        single.error = '';
                        var sMsTxt = formatElapsedMs(single.elapsedMs, false);
                        setNotice('success', single.title + ': ' + single.rows.length + ' exibidas | pag. ' + single.page + (sMsTxt ? (' | ' + sMsTxt) : '') + '.', {
                            details: [
                                'Operacao : EXEC_SQL',
                                'Conector : ' + (single.connector || state.connector || 'TOPCONN'),
                                'Aba      : ' + single.title,
                                'Pagina   : ' + single.page + ' (' + single.rows.length + ' exibidas)',
                                'Tempo    : ' + (single.elapsedMs != null ? formatElapsedMs(single.elapsedMs, true) : '-'),
                                '',
                                'SQL Executado:',
                                single.sql
                            ].join('\n')
                        });
                    } else {
                        single.error = res.error || 'Erro ao executar SQL.';
                        setNotice('error', single.error, { details: buildErrorDetails('EXEC_SQL', res || single, { sql: single.sql || state.sqlText, connector: state.connector, sqliteFile: state.sqliteFile }) });
                    }
                    render();
                });
                return;
            }

            var rawSql = String(state.sqlText || '').trim();
            var stmts = splitSqlStatements(rawSql);
            if (!stmts.length) return;
            for (var i = 0; i < stmts.length; i++) {
                if (!isReadOnlySql(stmts[i]) && !state.sqlAllowWrite) {
                    setNotice('error', 'Modo Somente Leitura ativo. Destrave o Modo Manutencao para executar DDL/DML.');
                    render();
                    return;
                }
            }

            state.sqlResults = stmts.map(function (stmt, idx) {
                return {
                    id: idx,
                    title: inferSqlTabTitle(stmt, idx),
                    sql: stmt,
                    connector: getWorkspaceConnector('sql'),
                    sqliteFile: state.sqliteFile || '',
                    columns: [],
                    rows: [],
                    page: 1,
                    total: 0,
                    hasNext: false,
                    elapsedMs: null,
                    error: ''
                };
            });
            state.activeSqlResultIdx = 0;
            if (state.sqlHistory.indexOf(rawSql) < 0) {
                state.sqlHistory.unshift(rawSql);
                state.sqlHistory = state.sqlHistory.slice(0, 15);
                sendAction('SAVE_HISTORY', { state: { items: state.sqlHistory } });
            }

            var okCount = 0;
            var errCount = 0;
            function execNext(idx) {
                if (idx >= state.sqlResults.length) {
                    setLoading(false);
                    if (state.sqlResults.length) {
                        state.activeWorkspace = 'sql';
                        state.activeSqlSubTab = 'sqlres:0';
                        syncActiveMainTab();
                    }
                    var totalSqlMs = 0;
                    var sqlLogBlocks = state.sqlResults.map(function (it, i) {
                        if (it.elapsedMs != null && isFinite(Number(it.elapsedMs))) totalSqlMs += Number(it.elapsedMs);
                        var itMs = formatElapsedMs(it.elapsedMs, false);
                        var hdr = '[' + (i + 1) + '] ' + it.title + ' | ' + (it.error ? ('ERRO: ' + it.error) : (it.rows.length + ' reg. (pag. ' + it.page + ')')) + (itMs ? (' | ' + itMs) : '');
                        return hdr + '\n' + it.sql;
                    });
                    var totalMsShort = formatElapsedMs(totalSqlMs, false);
                    var sqlDetails = [
                        'Operacao : EXEC_SQL',
                        'Conector : ' + (state.connector || 'TOPCONN') + (state.sqliteFile ? (' | Arquivo: ' + state.sqliteFile) : ''),
                        'Resumo   : ' + okCount + ' OK, ' + errCount + ' com erro',
                        'Tempo    : ' + formatElapsedMs(totalSqlMs, true),
                        '',
                        'SQL Executado:',
                        sqlLogBlocks.join('\n\n----------------------------------------\n\n')
                    ].join('\n');
                    if (errCount > 0) {
                        setNotice('warning', 'Executadas ' + state.sqlResults.length + ' queries (' + okCount + ' OK, ' + errCount + ' com erro' + (totalMsShort ? (', ' + totalMsShort) : '') + ').', { details: sqlDetails });
                    } else {
                        setNotice('success', state.sqlResults.length + (state.sqlResults.length === 1 ? ' query executada' : ' queries executadas em abas') + (totalMsShort ? (' (' + totalMsShort + ').') : '.'), { details: sqlDetails });
                    }
                    render();
                    return;
                }
                var item = state.sqlResults[idx];
                setLoading(true, 'Executando ' + item.title + ' (' + (idx + 1) + '/' + state.sqlResults.length + ')...');
                render();
                sendAction('EXEC_SQL', { sql: item.sql, page: item.page, pageSize: state.pageSize, limit: state.pageSize }).then(function (res) {
                    item.elapsedMs = (res && res.elapsedMs != null) ? res.elapsedMs : (res ? res.__elapsedMs : null);
                    if (res.ok) {
                        item.columns = res.columns || [];
                        item.rows = res.rows || [];
                        item.total = res.total != null ? res.total : item.rows.length;
                        item.hasNext = !!res.hasNext || (item.rows.length >= state.pageSize);
                        item.error = '';
                        okCount++;
                    } else {
                        item.error = res.error || 'Erro ao executar SQL.';
                        errCount++;
                    }
                    execNext(idx + 1);
                });
            }
            execNext(0);
        }

        function renderGridTable(columns, rows, allowActions, allowWriteFlag) {
            var canWrite = allowWriteFlag !== undefined ? !!allowWriteFlag : isActiveWriteAllowed();
            if (!rows || !rows.length) {
                return '<div class="p-3 fwwebex-dbsdu-sub">Nenhum registro carregado.</div>';
            }
            var isViewOnly = allowActions === 'view-only';
            var isFullActions = allowActions === true;
            var hasActionsCol = isFullActions || isViewOnly;
            var cols = columns.map(function (c) { return typeof c === 'string' ? c : c.name; });
            var html = '<table class="table table-sm table-hover align-middle mb-0' + (state.verticalGrid ? ' fwwebex-dbsdu-vgrid' : '') + '"><thead><tr>';
            if (hasActionsCol) html += '<th>Acoes</th>';
            cols.forEach(function (c) { html += '<th>' + esc(c) + '</th>'; });
            html += '</tr></thead><tbody>';
            rows.forEach(function (r, idx) {
                var delRaw = r ? (r.D_E_L_E_T_ != null ? r.D_E_L_E_T_ : (r.d_e_l_e_t_ != null ? r.d_e_l_e_t_ : '')) : '';
                var isDel = String(delRaw).trim() === '*';
                html += '<tr class="' + (isDel ? 'fwwebex-dbsdu-row-del' : '') + '">';
                if (isFullActions) {
                    var recRaw = r ? (r.R_E_C_N_O_ != null ? r.R_E_C_N_O_ : (r.r_e_c_n_o_ != null ? r.r_e_c_n_o_ : 0)) : 0;
                    var rec = Number(recRaw) || 0;
                    html += '<td><div class="btn-group btn-group-sm">';
                    if (canWrite) {
                        html += '<button type="button" class="btn btn-outline-primary" data-sdu-row-edit="' + idx + '">Edit</button>';
                    } else {
                        html += '<button type="button" class="btn btn-outline-info" data-sdu-row-edit="' + idx + '" data-sdu-row-view="1" title="Visualizar registro em formulario (Somente Leitura)">View</button>';
                    }
                    if (rec > 0) {
                        html += '<button type="button" class="btn btn-outline-' + (isDel ? 'success' : 'danger') + '" data-sdu-row-del="' + rec + '" data-sdu-del-act="' + (isDel ? 'RECALL' : 'DELETE') + '" ' + (canWrite ? '' : 'disabled') + '>' + (isDel ? 'Recall' : 'Del') + '</button>';
                    }
                    if (root.DBStudioGov && state.activeWorkspace !== 'files') {
                        html += '<button type="button" class="btn btn-outline-secondary" data-sdu-row-sx9="' + idx + '" title="Navegar tabelas relacionadas via SX9 (Pai -> Filho)">SX9</button>';
                    }
                    html += '</div></td>';
                } else if (isViewOnly) {
                    html += '<td><button type="button" class="btn btn-sm btn-outline-info" data-sdu-sql-view="' + idx + '" title="Visualizar registro em formulario (Somente Leitura)">View</button></td>';
                }
                cols.forEach(function (c) {
                    var val = r && r[c] != null ? String(r[c]) : '';
                    var canInline = isFullActions && canWrite && c !== 'R_E_C_N_O_' && c !== 'D_E_L_E_T_';
                    if (canInline) {
                        html += '<td class="fwwebex-dbsdu-cell-editable" data-sdu-cell-row="' + idx + '" data-sdu-cell-col="' + esc(c) + '" title="' + esc(val) + ' (Duplo clique para editar)">' + esc(val) + '</td>';
                    } else {
                        html += '<td title="' + esc(val) + '">' + esc(val) + '</td>';
                    }
                });
                html += '</tr>';
            });
            html += '</tbody></table>';
            return html;
        }

        function toggleSetDeleted() {
            state.setDeleted = !state.setDeleted;
            var newMode = state.setDeleted ? 'ACTIVE' : 'ALL';
            state.openTabs.forEach(function (tb) { tb.delMode = newMode; });
            setNotice('info', 'Set Deleted ' + (state.setDeleted ? 'ON (ocultando deletados)' : 'OFF (exibindo deletados destacados)'));
            var cur = activeTabObj();
            if (cur) {
                cur.page = 1;
                runQueryPage(cur);
            } else {
                render();
            }
        }

        function runPackTable(tab) {
            if (!tab) return;
            if (!isActiveWriteAllowed(tab)) {
                setNotice('warning', 'Habilite o Modo Manutencao para executar Pack.');
                render();
                return;
            }
            if (typeof global.confirm === 'function' && !global.confirm('Executar PACK em ' + tab.table + '? Registros marcados como deletados serao removidos fisicamente.')) {
                return;
            }
            sendAction('PACK_TABLE', {
                table: tab.table,
                connector: tab.connector || state.connector,
                sqliteFile: tab.sqliteFile || ''
            }).then(function (r) {
                if (r.ok) {
                    setNotice('success', r.message || ('Pack concluido em ' + tab.table + '.'), { toast: true });
                    tab.page = 1;
                    runQueryPage(tab);
                } else {
                    setNotice('error', r.error || 'Falha ao executar Pack.');
                    render();
                }
            });
        }

        function runZapTable(tab) {
            if (!tab) return;
            if (!isActiveWriteAllowed(tab)) {
                setNotice('warning', 'Habilite o Modo Manutencao para executar Zap.');
                render();
                return;
            }
            if (typeof global.confirm === 'function' && !global.confirm('ATENCAO: Executar ZAP em ' + tab.table + '? TODOS os registros serao apagados!')) {
                return;
            }
            sendAction('ZAP_TABLE', {
                table: tab.table,
                connector: tab.connector || state.connector,
                sqliteFile: tab.sqliteFile || ''
            }).then(function (r) {
                if (r.ok) {
                    setNotice('success', r.message || ('Zap concluido em ' + tab.table + '.'), { toast: true });
                    tab.page = 1;
                    runQueryPage(tab);
                } else {
                    setNotice('error', r.error || 'Falha ao executar Zap.');
                    render();
                }
            });
        }

        function renderContextActionBar(scope, targetObj) {
            var isTable = (scope === 'table' && !!targetObj);
            var isSql = (scope === 'sql' && !!targetObj);
            if (!isTable && !isSql) return '';

            var hasRows = isSql
                ? (Array.isArray(targetObj.rows) && targetObj.rows.length > 0)
                : (Array.isArray(targetObj.rows) && targetObj.rows.length > 0);
            var isSrvExp = state.exportTarget === 'server';
            var html = '<div class="fwwebex-dbsdu-ctxbar-menus">';

            // 1. Exportar (valido em TOP_FILES, Files e Resultado SQL)
            if (canPerm('tools.export', true)) {
                html += '<div class="fwwebex-dbsdu-menu-wrap" data-sdu-menu="exportar">';
                html += '<button type="button" class="btn btn-sm btn-outline-primary fwwebex-dbsdu-ctx-btn" data-sdu-menu-toggle="exportar">Exportar &#x25BE;</button>';
                html += '<div class="fwwebex-dbsdu-menu-drop fwwebex-dbsdu-menu-drop-end">';
                html += '<button type="button" class="fwwebex-dbsdu-menu-item" data-sdu-menu-act="export-csv"' + (isSql && !hasRows ? ' disabled' : '') + '><span>CSV (.csv)</span><span class="fwwebex-dbsdu-menu-kbd">' + (isSrvExp ? 'Srv...' : 'Local') + '</span></button>';
                html += '<button type="button" class="fwwebex-dbsdu-menu-item" data-sdu-menu-act="export-xlsx"' + (isSql && !hasRows ? ' disabled' : '') + '><span>Excel (.xlsx)</span><span class="fwwebex-dbsdu-menu-kbd">' + (isSrvExp ? 'Srv...' : 'Local') + '</span></button>';
                html += '<button type="button" class="fwwebex-dbsdu-menu-item" data-sdu-menu-act="export-json"' + (isSql && !hasRows ? ' disabled' : '') + '><span>JSON</span><span class="fwwebex-dbsdu-menu-kbd">' + (isSrvExp ? 'Srv...' : 'Local') + '</span></button>';
                html += '<button type="button" class="fwwebex-dbsdu-menu-item" data-sdu-menu-act="export-xml"' + (isSql && !hasRows ? ' disabled' : '') + '><span>XML</span><span class="fwwebex-dbsdu-menu-kbd">' + (isSrvExp ? 'Srv...' : 'Local') + '</span></button>';
                html += '<button type="button" class="fwwebex-dbsdu-menu-item" data-sdu-menu-act="export-sdf"' + (isSql && !hasRows ? ' disabled' : '') + '><span>SDF (Posicional)</span><span class="fwwebex-dbsdu-menu-kbd">' + (isSrvExp ? 'Srv...' : 'Local') + '</span></button>';
                html += '<button type="button" class="fwwebex-dbsdu-menu-item" data-sdu-menu-act="export-sqlite"' + (isSql && !hasRows ? ' disabled' : '') + '><span><strong>SQLite (.sqlite / .sdb)</strong></span><span class="fwwebex-dbsdu-menu-kbd">DBTblCopy</span></button>';
                if (canPerm('topFiles.allowWrite', true)) {
                    html += '<button type="button" class="fwwebex-dbsdu-menu-item" data-sdu-menu-act="export-topconn"' + (isSql && !hasRows ? ' disabled' : '') + '><span><strong>TOPCONN (Nova Tabela)</strong></span><span class="fwwebex-dbsdu-menu-kbd">DBCreate</span></button>';
                }
                html += '<div class="fwwebex-dbsdu-menu-sep"></div>';
                html += '<button type="button" class="fwwebex-dbsdu-menu-item" data-sdu-menu-act="export-report"' + (isSql && !hasRows ? ' disabled' : '') + '><span>Relatorio (Report)</span></button>';
                if (root.DBStudioETL) {
                    html += '<button type="button" class="fwwebex-dbsdu-menu-item" data-sdu-etl-zip><span>Lote .ZIP (Multi-Tabela)</span></button>';
                }
                html += '<div class="fwwebex-dbsdu-menu-sep"></div>';
                html += '<button type="button" class="fwwebex-dbsdu-menu-item" data-sdu-export-target><span>Destino: ' + (isSrvExp ? 'Salvar Como (Srv/Local)' : 'Local (Download 1-clique)') + '</span><span class="fwwebex-dbsdu-menu-kbd">Alternar</span></button>';
                html += '</div></div>';
            }

            // 2. ETL (somente em TOP_FILES e Files - nao aplicavel ao Console SQL)
            if (isTable && (root.DBStudioETL || canPerm('tools.countSum', true))) {
                html += '<div class="fwwebex-dbsdu-menu-wrap" data-sdu-menu="etl">';
                html += '<button type="button" class="btn btn-sm btn-outline-info fwwebex-dbsdu-ctx-btn" data-sdu-menu-toggle="etl">ETL &#x25BE;</button>';
                html += '<div class="fwwebex-dbsdu-menu-drop fwwebex-dbsdu-menu-drop-end">';
                if (root.DBStudioETL) {
                    html += '<button type="button" class="fwwebex-dbsdu-menu-item" data-sdu-etl-import><span>Importar (Local / Servidor)</span></button>';
                    html += '<button type="button" class="fwwebex-dbsdu-menu-item" data-sdu-etl-diff><span>Comparar (Diff Multi-Conector)</span></button>';
                }
                if (canPerm('tools.countSum', true)) {
                    if (root.DBStudioETL) html += '<div class="fwwebex-dbsdu-menu-sep"></div>';
                    html += '<button type="button" class="fwwebex-dbsdu-menu-item" data-sdu-count-sum><span>Contar / Somar (Count/Sum)</span></button>';
                }
                html += '</div></div>';
            }

            // 3. Manutencao (somente em TOP_FILES e Files - respeitando permissoes e modo escrita)
            if (isTable) {
                var tabWritePerm = canWriteWorkspace(isFileTab(targetObj) ? 'files' : 'topfiles');
                var curWrite = !!(targetObj.allowWrite && tabWritePerm);
                html += '<div class="fwwebex-dbsdu-menu-wrap" data-sdu-menu="manutencao">';
                html += '<button type="button" class="btn btn-sm ' + (curWrite ? 'btn-warning' : 'btn-outline-secondary') + ' fwwebex-dbsdu-ctx-btn" data-sdu-menu-toggle="manutencao">Manutencao &#x25BE;</button>';
                html += '<div class="fwwebex-dbsdu-menu-drop fwwebex-dbsdu-menu-drop-end">';
                html += '<button type="button" class="fwwebex-dbsdu-menu-item" data-sdu-menu-act="toggle-write"' + (tabWritePerm ? '' : ' disabled') + '><span>' + (curWrite ? 'Desativar Manutencao' : 'Ativar Manutencao (Escrita)') + '</span><span class="fwwebex-dbsdu-menu-kbd">' + (curWrite ? 'ATIVO' : 'RO') + '</span></button>';
                html += '<div class="fwwebex-dbsdu-menu-sep"></div>';
                if (canPerm('topFiles.insert', true)) {
                    html += '<button type="button" class="fwwebex-dbsdu-menu-item" data-sdu-menu-act="insert"' + (curWrite ? '' : ' disabled') + '><span>Inserir (+ Novo)</span></button>';
                }
                html += '<button type="button" class="fwwebex-dbsdu-menu-item" data-sdu-menu-act="edit-first"' + (hasRows ? '' : ' disabled') + '><span>' + (curWrite && canPerm('topFiles.edit', true) ? 'Editar' : 'Visualizar') + ' (1o Registro)</span></button>';
                if (canPerm('topFiles.replace', true)) {
                    html += '<button type="button" class="fwwebex-dbsdu-menu-item" data-sdu-replace' + (curWrite ? '' : ' disabled') + '><span>Substituir (Replace)</span><span class="fwwebex-dbsdu-menu-kbd">Ctrl+R</span></button>';
                }
                if (canPerm('topFiles.delete', true)) {
                    html += '<button type="button" class="fwwebex-dbsdu-menu-item" data-sdu-batch-del' + (curWrite ? '' : ' disabled') + '><span>Deletar em Lote (WHERE)</span></button>';
                }
                if (canPerm('topFiles.recall', true)) {
                    html += '<button type="button" class="fwwebex-dbsdu-menu-item" data-sdu-batch-rec' + (curWrite ? '' : ' disabled') + '><span>Recuperar em Lote (Recall)</span></button>';
                }
                if (canPerm('topFiles.pack', true) || canPerm('topFiles.zap', true)) {
                    html += '<div class="fwwebex-dbsdu-menu-sep"></div>';
                    if (canPerm('topFiles.pack', true)) {
                        html += '<button type="button" class="fwwebex-dbsdu-menu-item" data-sdu-menu-act="pack"' + (curWrite ? '' : ' disabled') + '><span>Pack</span><span class="fwwebex-dbsdu-menu-kbd">Ctrl+P</span></button>';
                    }
                    if (canPerm('topFiles.zap', true)) {
                        html += '<button type="button" class="fwwebex-dbsdu-menu-item" data-sdu-menu-act="zap"' + (curWrite ? '' : ' disabled') + '><span>Zap</span></button>';
                    }
                }
                if (canPerm('tools.setDeleted', true)) {
                    html += '<div class="fwwebex-dbsdu-menu-sep"></div>';
                    html += '<button type="button" class="fwwebex-dbsdu-menu-item" data-sdu-menu-act="set-deleted"><span>Set Deleted</span><span class="fwwebex-dbsdu-menu-kbd">' + (state.setDeleted ? 'ON' : 'OFF') + '</span></button>';
                }
                html += '</div></div>';
            }

            // 4. Analisar (BI) (valido em TOP_FILES, Files e Resultado SQL com linhas)
            if (canPerm('tools.bi', true)) {
                html += '<div class="fwwebex-dbsdu-menu-wrap" data-sdu-menu="bi">';
                html += '<button type="button" class="btn btn-sm btn-success fwwebex-dbsdu-ctx-btn" data-sdu-menu-toggle="bi"' + (isSql && !hasRows ? ' disabled' : '') + '>Analisar (BI) &#x25BE;</button>';
                html += '<div class="fwwebex-dbsdu-menu-drop fwwebex-dbsdu-menu-drop-end">';
                html += '<button type="button" class="fwwebex-dbsdu-menu-item" data-sdu-bi-open="dashboard"><span>Auto-Dashboard</span></button>';
                html += '<button type="button" class="fwwebex-dbsdu-menu-item" data-sdu-menu-act="bi-groupgrid"><span>Agrupar (GroupGrid)</span></button>';
                html += '<button type="button" class="fwwebex-dbsdu-menu-item" data-sdu-menu-act="bi-pivot"><span>Pivot (Dinamica)</span></button>';
                html += '<button type="button" class="fwwebex-dbsdu-menu-item" data-sdu-menu-act="bi-context"><span>Kanban / Timeline</span></button>';
                html += '</div></div>';
            }

            // 4.5. Dev AdvPL/TL++ (Fase 21.4 / NX-033: Gerador de Codigo, JOINs SX9, Favoritas :PARAM, Ctrl+K)
            if (root.DBStudioDev) {
                html += '<div class="fwwebex-dbsdu-menu-wrap" data-sdu-menu="dev">';
                html += '<button type="button" class="btn btn-sm btn-outline-primary fwwebex-dbsdu-ctx-btn" data-sdu-menu-toggle="dev">Dev &#x25BE;</button>';
                html += '<div class="fwwebex-dbsdu-menu-drop fwwebex-dbsdu-menu-drop-end">';
                html += '<button type="button" class="fwwebex-dbsdu-menu-item" data-sdu-dev-codegen><span>Gerador de Codigo (AdvPL / TL++)</span></button>';
                if (isTable) {
                    html += '<button type="button" class="fwwebex-dbsdu-menu-item" data-sdu-dev-sx9><span>Gerador de JOINs (SX9)</span></button>';
                }
                html += '<button type="button" class="fwwebex-dbsdu-menu-item" data-sdu-dev-dml' + (hasRows ? '' : ' disabled') + '><span>Scripts INSERT / UPDATE (Linhas)</span></button>';
                html += '<div class="fwwebex-dbsdu-menu-sep"></div>';
                html += '<button type="button" class="fwwebex-dbsdu-menu-item" data-sdu-dev-favs><span>Queries Favoritas (:PARAM)</span></button>';
                html += '<div class="fwwebex-dbsdu-menu-sep"></div>';
                html += '<button type="button" class="fwwebex-dbsdu-menu-item" data-sdu-dev-cmd><span>Command Palette</span><span class="fwwebex-dbsdu-menu-kbd">Ctrl+K</span></button>';
                if (cfg && cfg.isSuperAdmin === true && root.AccessAdmin && typeof root.AccessAdmin.openAccessAdminModal === 'function') {
                    html += '<div class="fwwebex-dbsdu-menu-sep"></div>';
                    html += '<button type="button" class="fwwebex-dbsdu-menu-item" data-sdu-acl-admin><span>Controle de Acesso (Admin)</span></button>';
                }
                html += '</div></div>';
            }

            // 4.6. Governanca, SX9 & Data Profiling (Fase 21.5 / NX-034)
            if (root.DBStudioGov) {
                html += '<div class="fwwebex-dbsdu-menu-wrap" data-sdu-menu="gov">';
                html += '<button type="button" class="btn btn-sm btn-outline-info fwwebex-dbsdu-ctx-btn" data-sdu-menu-toggle="gov">Governanca &#x25BE;</button>';
                html += '<div class="fwwebex-dbsdu-menu-drop fwwebex-dbsdu-menu-drop-end">';
                html += '<button type="button" class="fwwebex-dbsdu-menu-item" data-sdu-gov-audit><span>Auditoria JSONL &amp; Rollback</span></button>';
                if (isTable) {
                    html += '<div class="fwwebex-dbsdu-menu-sep"></div>';
                    html += '<button type="button" class="fwwebex-dbsdu-menu-item" data-sdu-gov-sx9' + (hasRows ? '' : ' disabled') + '><span>Navegar SX9 (Pai &#8594; Filho)</span></button>';
                    html += '<button type="button" class="fwwebex-dbsdu-menu-item" data-sdu-gov-filter><span>Filtros Avancados / Complementar (WHERE)</span></button>';
                    html += '<button type="button" class="fwwebex-dbsdu-menu-item" data-sdu-gov-profile><span>Data Profiling por Coluna</span></button>';
                }
                html += '</div></div>';
            }

            // 5. Mais / Navegar (somente em tabelas)
            if (isTable) {
                html += '<div class="fwwebex-dbsdu-menu-wrap" data-sdu-menu="mais">';
                html += '<button type="button" class="btn btn-sm btn-outline-secondary fwwebex-dbsdu-ctx-btn" data-sdu-menu-toggle="mais">Mais &#x25BE;</button>';
                html += '<div class="fwwebex-dbsdu-menu-drop fwwebex-dbsdu-menu-drop-end">';
                html += '<button type="button" class="fwwebex-dbsdu-menu-item" data-sdu-menu-act="filter"><span>Filtrar (WHERE)</span><span class="fwwebex-dbsdu-menu-kbd">Ctrl+F</span></button>';
                html += '<button type="button" class="fwwebex-dbsdu-menu-item" data-sdu-menu-act="goto"><span>Va para (RecNo)</span><span class="fwwebex-dbsdu-menu-kbd">Ctrl+G</span></button>';
                html += '<button type="button" class="fwwebex-dbsdu-menu-item" data-sdu-menu-act="search-tbl"><span>Busca (Tabela)</span><span class="fwwebex-dbsdu-menu-kbd">Ctrl+L</span></button>';
                if (canPerm('sqlConsole.enabled', true)) {
                    html += '<button type="button" class="fwwebex-dbsdu-menu-item" data-sdu-menu-act="sql"><span>Abrir Console SQL</span></button>';
                }
                if (isFileTab(targetObj) && canPerm('files.browseServer', true)) {
                    html += '<div class="fwwebex-dbsdu-menu-sep"></div>';
                    html += '<button type="button" class="fwwebex-dbsdu-menu-item" data-sdu-menu-act="open"><span>Abrir Arquivo...</span><span class="fwwebex-dbsdu-menu-kbd">Ctrl+B</span></button>';
                }
                html += '<div class="fwwebex-dbsdu-menu-sep"></div>';
                html += '<button type="button" class="fwwebex-dbsdu-menu-item" data-sdu-menu-act="close"><span>Fechar Aba</span></button>';
                html += '</div></div>';
            }

            html += '</div>';
            return html;
        }



        function getTableItemMeta(tblName) {
            var item = null;
            var pools = [state.tables, state.tableCatalogCache];
            for (var p = 0; p < pools.length && !item; p++) {
                var arr = pools[p] || [];
                for (var k = 0; k < arr.length; k++) {
                    if (arr[k] && (arr[k].table === tblName || arr[k].alias === tblName)) {
                        item = arr[k];
                        break;
                    }
                }
            }
            var isSqliteItem = item && item.source && item.source.indexOf('SQLITE') === 0;
            var itemConn = isSqliteItem ? item.source : (state.connector.indexOf('SQLITE') === 0 ? (state.sx2Connector || 'TOPCONN') : state.connector);
            var itemFile = isSqliteItem ? (item.sqliteFile || tblName) : '';
            return { table: tblName, connector: itemConn, sqliteFile: itemFile, item: item };
        }

        function openTableFromSidebar(tblName) {
            if (!tblName) return;
            var meta = getTableItemMeta(tblName);
            openTable(meta.table, false, meta.connector, meta.sqliteFile);
        }

        function applyTableListResponse(tb, opts) {
            var append = !!(opts && opts.append);
            var incoming = (tb && Array.isArray(tb.tables)) ? tb.tables : [];
            if (!append) {
                state.tables = incoming.slice(0);
                if (!state.tableSearch) {
                    state.tableCatalogCache = incoming.slice(0);
                }
                state.tableTotal = (tb && typeof tb.total === 'number') ? tb.total : state.tables.length;
                if (state.sidebarSelectedIndex >= state.tables.length) {
                    state.sidebarSelectedIndex = state.tables.length ? 0 : -1;
                    state.sidebarSelectedTable = state.tables.length ? (state.tables[0].table || state.tables[0].alias) : '';
                }
            } else {
                var seen = {};
                for (var i = 0; i < state.tables.length; i++) {
                    var k0 = state.tables[i] ? (state.tables[i].table || state.tables[i].alias) : '';
                    if (k0) seen[k0] = true;
                }
                for (var j = 0; j < incoming.length; j++) {
                    var it = incoming[j];
                    var k1 = it ? (it.table || it.alias) : '';
                    if (k1 && !seen[k1]) {
                        seen[k1] = true;
                        state.tables.push(it);
                    }
                }
                if (!state.tableSearch) {
                    var seenC = {};
                    for (var c0 = 0; c0 < state.tableCatalogCache.length; c0++) {
                        var ck0 = state.tableCatalogCache[c0] ? (state.tableCatalogCache[c0].table || state.tableCatalogCache[c0].alias) : '';
                        if (ck0) seenC[ck0] = true;
                    }
                    for (var c1 = 0; c1 < incoming.length; c1++) {
                        var cit = incoming[c1];
                        var ck1 = cit ? (cit.table || cit.alias) : '';
                        if (ck1 && !seenC[ck1]) {
                            seenC[ck1] = true;
                            state.tableCatalogCache.push(cit);
                        }
                    }
                }
                if (tb && typeof tb.total === 'number') {
                    state.tableTotal = Math.max(tb.total, state.tables.length);
                } else {
                    state.tableTotal = Math.max(state.tableTotal, state.tables.length);
                }
            }
            if (tb && typeof tb.hasMore === 'boolean') {
                state.tableHasMore = tb.hasMore;
            } else {
                state.tableHasMore = state.tables.length < state.tableTotal;
            }
        }

        function formatTableCountText() {
            if (state.searchingTables) return 'Pesquisando tabelas...';
            if (state.tableLoadingMore) {
                return 'Carregando tabelas (' + state.tables.length + (state.tableTotal > state.tables.length ? (' / ' + state.tableTotal) : '') + ')...';
            }
            if (state.tableHasMore && state.tableTotal > state.tables.length) {
                return state.tables.length + ' de ' + state.tableTotal + ' tabelas';
            }
            return state.tables.length + ' tabelas';
        }

        function updateTableCountLabel() {
            var countEl = host.querySelector('[data-sdu-tbl-count]');
            if (countEl) {
                countEl.textContent = formatTableCountText();
            }
        }

        function syncSidebarSelection(idx, opts) {
            if (!state.tables.length) {
                state.sidebarSelectedIndex = -1;
                state.sidebarSelectedTable = '';
                return;
            }
            var clamped = Math.max(0, Math.min(state.tables.length - 1, idx));
            var t = state.tables[clamped];
            var key = t ? (t.table || t.alias) : '';
            state.sidebarSelectedIndex = clamped;
            state.sidebarSelectedTable = key;
            if (opts && opts.syncConnector && key) {
                var openMatch = findTab(key);
                var itemConn = (openMatch && openMatch.connector) ? openMatch.connector : (t && t.connector ? t.connector : '');
                var itemFile = (openMatch && openMatch.sqliteFile !== undefined) ? openMatch.sqliteFile : (t && t.sqliteFile !== undefined ? t.sqliteFile : '');
                if (!itemConn && t && t.source) {
                    var srcUp = String(t.source).toUpperCase();
                    if (srcUp.indexOf('SQLITE') === 0) {
                        itemConn = srcUp;
                        itemFile = itemFile || key;
                    } else if (srcUp === 'TOP_FILES' && String(state.connector || '').indexOf('SQLITE') === 0) {
                        itemConn = state.sx2Connector || 'TOPCONN';
                        itemFile = '';
                    }
                }
                if (itemConn) {
                    applyContextConnector(itemConn, itemFile, { syncDom: true });
                }
            }
            var listEl = host.querySelector('[data-sdu-tbl-list]');
            if (!listEl) return;
            var targetBtn = null;
            listEl.querySelectorAll('[data-sdu-open-tbl]').forEach(function (btn, bIdx) {
                var isSel = bIdx === clamped;
                if (btn.classList) btn.classList.toggle('selected', isSel);
                btn.setAttribute('aria-selected', isSel ? 'true' : 'false');
                if (isSel) targetBtn = btn;
            });
            if (targetBtn) {
                if (opts && opts.scroll && typeof targetBtn.scrollIntoView === 'function') {
                    try { targetBtn.scrollIntoView({ block: 'nearest' }); } catch (_e) {}
                }
                if (opts && opts.focus && typeof targetBtn.focus === 'function') {
                    try { targetBtn.focus({ preventScroll: true }); } catch (_e) { try { targetBtn.focus(); } catch (_e2) {} }
                }
            }
        }

        function loadMoreTables(loadAll, onDone) {
            if (state.tableLoadingMore || state.searchingTables || !state.tableHasMore) {
                if (typeof onDone === 'function') onDone(false, 0);
                return Promise.resolve(false);
            }
            state.tableLoadingMore = true;
            updateTableCountLabel();
            var useOverlay = !!loadAll && root.Loading && typeof root.Loading.show === 'function';
            if (useOverlay) root.Loading.show('Carregando catalogo completo de tabelas...', 'Aguarde a leitura do dicionario SX2/SGBD');
            var prevLen = state.tables.length;
            var reqLimit = loadAll ? 0 : state.tablePageSize;
            return sendAction('LIST_TABLES', {
                search: state.tableSearch,
                limit: reqLimit,
                offset: prevLen,
                loadAll: !!loadAll
            }).then(function (tb) {
                if (useOverlay) root.Loading.hide();
                state.tableLoadingMore = false;
                if (tb && tb.ok && Array.isArray(tb.tables)) {
                    applyTableListResponse(tb, { append: true });
                } else {
                    state.tableHasMore = false;
                }
                var added = state.tables.length - prevLen;
                renderTableListOnly({ preserveScroll: true });
                if (typeof onDone === 'function') onDone(true, added);
                return added > 0;
            }).catch(function () {
                if (useOverlay) root.Loading.hide();
                state.tableLoadingMore = false;
                updateTableCountLabel();
                if (typeof onDone === 'function') onDone(false, 0);
                return false;
            });
        }

        function renderTableListHtml() {
            var html = '';
            state.tables.forEach(function (t, idx) {
                var key = t.table || t.alias;
                var active = key === state.activeMainTab;
                var selected = key === state.sidebarSelectedTable;
                var isOpen = !!findTab(key);
                var sub = t.desc && t.desc !== key ? t.desc : (t.alias && t.alias !== key ? t.alias : '');
                html += '<button type="button" class="fwwebex-dbsdu-tbl-btn' + (active ? ' active' : '') + (selected ? ' selected' : '') + '" data-sdu-open-tbl="' + esc(key) + '" data-sdu-tbl-idx="' + idx + '" draggable="true" aria-selected="' + (selected ? 'true' : 'false') + '" title="Duplo clique ou arraste para TOP_FILES para abrir">';
                html += '<strong>' + esc(key) + (isOpen && !active ? ' (aberto)' : '') + '</strong>';
                html += '<span class="fwwebex-dbsdu-sub">' + esc(sub) + '</span>';
                html += '</button>';
            });
            return html;
        }

        function handleSidebarKeydown(ev) {
            if (!ev || !state.tables.length) return;
            var key = ev.key;
            if (key !== 'ArrowDown' && key !== 'ArrowUp' && key !== 'PageDown' && key !== 'PageUp' && key !== 'Home' && key !== 'End' && key !== 'Enter') {
                return;
            }
            var curIdx = state.sidebarSelectedIndex;
            if (curIdx < 0 && state.sidebarSelectedTable) {
                for (var i = 0; i < state.tables.length; i++) {
                    if ((state.tables[i].table || state.tables[i].alias) === state.sidebarSelectedTable) {
                        curIdx = i;
                        break;
                    }
                }
            }
            if (key === 'Enter') {
                if (curIdx >= 0 && state.tables[curIdx]) {
                    if (ev.preventDefault) ev.preventDefault();
                    openTableFromSidebar(state.tables[curIdx].table || state.tables[curIdx].alias);
                }
                return;
            }
            if (ev.preventDefault) ev.preventDefault();
            if (key === 'ArrowDown') {
                if (curIdx < 0) {
                    syncSidebarSelection(0, { focus: true, scroll: true });
                } else if (curIdx < state.tables.length - 1) {
                    syncSidebarSelection(curIdx + 1, { focus: true, scroll: true });
                } else if (state.tableHasMore) {
                    loadMoreTables(false, function (ok, added) {
                        if (ok && added > 0) {
                            syncSidebarSelection(curIdx + 1, { focus: true, scroll: true });
                        }
                    });
                }
                return;
            }
            if (key === 'ArrowUp') {
                var prevIdx = curIdx <= 0 ? 0 : (curIdx - 1);
                syncSidebarSelection(prevIdx, { focus: true, scroll: true });
                return;
            }
            if (key === 'PageDown') {
                if (ev.ctrlKey) {
                    if (state.tableHasMore) {
                        loadMoreTables(true, function () {
                            if (state.tables.length) {
                                syncSidebarSelection(state.tables.length - 1, { focus: true, scroll: true });
                            }
                        });
                    } else {
                        syncSidebarSelection(state.tables.length - 1, { focus: true, scroll: true });
                    }
                    return;
                }
                var desiredPg = Math.max(0, curIdx) + 15;
                if (desiredPg >= state.tables.length && state.tableHasMore) {
                    loadMoreTables(false, function (ok) {
                        if (state.tables.length) {
                            var target = Math.min(state.tables.length - 1, desiredPg);
                            syncSidebarSelection(target, { focus: true, scroll: true });
                        }
                    });
                } else {
                    var nextPg = Math.min(state.tables.length - 1, desiredPg);
                    syncSidebarSelection(nextPg, { focus: true, scroll: true });
                }
                return;
            }
            if (key === 'PageUp') {
                var prevPg = Math.max(0, (curIdx < 0 ? 0 : curIdx) - 15);
                syncSidebarSelection(prevPg, { focus: true, scroll: true });
                return;
            }
            if (key === 'Home') {
                syncSidebarSelection(0, { focus: true, scroll: true });
                return;
            }
            if (key === 'End') {
                if (state.tableHasMore) {
                    loadMoreTables(true, function () {
                        if (state.tables.length) {
                            syncSidebarSelection(state.tables.length - 1, { focus: true, scroll: true });
                        }
                    });
                } else {
                    syncSidebarSelection(state.tables.length - 1, { focus: true, scroll: true });
                }
            }
        }

        function bindTableListEvents(scopeEl) {
            if (!scopeEl) return;
            var listEl = scopeEl.getAttribute && scopeEl.getAttribute('data-sdu-tbl-list') !== null
                ? scopeEl
                : (scopeEl.querySelector ? scopeEl.querySelector('[data-sdu-tbl-list]') : null);
            if (listEl && !listEl._sduListNavBound) {
                listEl._sduListNavBound = true;
                listEl.addEventListener('keydown', handleSidebarKeydown);
                listEl.addEventListener('scroll', function () {
                    if (!state.tableHasMore || state.tableLoadingMore || state.searchingTables) return;
                    if ((listEl.scrollTop + listEl.clientHeight) >= (listEl.scrollHeight - 24)) {
                        loadMoreTables(false);
                    }
                });
            }
            scopeEl.querySelectorAll('[data-sdu-open-tbl]').forEach(function (btn, idx) {
                btn.addEventListener('click', function () {
                    var idxAttr = Number(btn.getAttribute('data-sdu-tbl-idx'));
                    syncSidebarSelection(isNaN(idxAttr) ? idx : idxAttr, { focus: true, scroll: false, syncConnector: true });
                });
                btn.addEventListener('dblclick', function () {
                    var tblName = btn.getAttribute('data-sdu-open-tbl');
                    var idxAttr = Number(btn.getAttribute('data-sdu-tbl-idx'));
                    syncSidebarSelection(isNaN(idxAttr) ? idx : idxAttr, { focus: false, scroll: false });
                    openTableFromSidebar(tblName);
                });
                btn.addEventListener('dragstart', function (ev) {
                    var tblName = btn.getAttribute('data-sdu-open-tbl');
                    var idxAttr = Number(btn.getAttribute('data-sdu-tbl-idx'));
                    syncSidebarSelection(isNaN(idxAttr) ? idx : idxAttr, { focus: false, scroll: false });
                    var meta = getTableItemMeta(tblName);
                    state.draggingTable = meta;
                    if (btn.classList) btn.classList.add('is-dragging');
                    if (ev && ev.dataTransfer) {
                        try {
                            ev.dataTransfer.effectAllowed = 'copy';
                            ev.dataTransfer.setData('text/plain', tblName);
                            ev.dataTransfer.setData('application/x-fwwebex-table', JSON.stringify({
                                table: meta.table,
                                connector: meta.connector,
                                sqliteFile: meta.sqliteFile
                            }));
                        } catch (_e) {}
                    }
                });
                btn.addEventListener('dragend', function () {
                    state.draggingTable = null;
                    if (btn.classList) btn.classList.remove('is-dragging');
                    host.querySelectorAll('.fwwebex-dbsdu-drop-active').forEach(function (dz) {
                        if (dz.classList) dz.classList.remove('fwwebex-dbsdu-drop-active');
                    });
                });
            });
        }

        function renderTableListOnly(opts) {
            updateTableCountLabel();
            var listEl = host.querySelector('[data-sdu-tbl-list]');
            if (listEl) {
                var prevScroll = (opts && opts.preserveScroll) ? listEl.scrollTop : 0;
                listEl.innerHTML = renderTableListHtml();
                bindTableListEvents(listEl);
                if (opts && opts.preserveScroll) {
                    listEl.scrollTop = prevScroll;
                }
            }
        }

        function filterTableCatalogLocal(term) {
            var q = String(term || '').trim().toUpperCase();
            if (!q) {
                state.tables = state.tableCatalogCache.slice(0);
            } else {
                var matched = [];
                for (var i = 0; i < state.tableCatalogCache.length; i++) {
                    var t = state.tableCatalogCache[i] || {};
                    var hay = (String(t.table || '') + ' ' + String(t.alias || '') + ' ' + String(t.desc || '')).toUpperCase();
                    if (hay.indexOf(q) !== -1) {
                        matched.push(t);
                    }
                }
                state.tables = matched;
            }
            state.sidebarSelectedIndex = state.tables.length ? 0 : -1;
            state.sidebarSelectedTable = state.tables.length ? (state.tables[0].table || state.tables[0].alias) : '';
            renderTableListOnly();
        }

        function refreshTableList() {
            if (state.searchingTables) return;
            state.searchingTables = true;
            var btn = host.querySelector('[data-sdu-refresh-tables]');
            if (btn) {
                btn.disabled = true;
                btn.innerHTML = '<span class="spinner-border spinner-border-sm me-1" role="status" aria-hidden="true"></span>Buscando...';
            }
            updateTableCountLabel();
            var useSearchOv = !!(root.Loading && typeof root.Loading.show === 'function');
            if (useSearchOv) {
                var qLbl = state.tableSearch ? ('Filtrando tabelas por "' + state.tableSearch + '"...') : 'Atualizando catalogo de tabelas...';
                root.Loading.show(qLbl, 'Consultando dicionario SX2/SGBD');
            }
            sendAction('LIST_TABLES', { search: state.tableSearch, limit: state.tablePageSize, offset: 0, loadAll: false }).then(function (tb) {
                if (useSearchOv) root.Loading.hide();
                state.searchingTables = false;
                if (tb && tb.ok && Array.isArray(tb.tables)) {
                    applyTableListResponse(tb, { append: false });
                }
                render();
            }).catch(function () {
                if (useSearchOv) root.Loading.hide();
                state.searchingTables = false;
                render();
            });
        }

        function render() {
            var html = '';
            html += '<div class="fwwebex-dbsdu-card">';
            html += '<div class="d-flex flex-wrap justify-content-between align-items-center gap-2">';
            var brandMarkSvg = '<svg class="fwwebex-dbsdu-brand-mark" width="36" height="36" viewBox="0 0 80 80" role="img" aria-label="FWWebEx">' +
                '<polygon points="40,5 70,22 70,58 40,75 10,58 10,22" fill="#0f172a" stroke="#1f7480" stroke-width="3.2"/>' +
                '<polygon points="40,11 64,25 64,55 40,69 16,55 16,25" fill="none" stroke="#38bdf8" stroke-width="1.2" stroke-opacity="0.55"/>' +
                '<text x="40" y="47" text-anchor="middle" font-family="system-ui,-apple-system,Segoe UI,sans-serif" font-size="22" font-weight="800" fill="#f8fafc" letter-spacing="-0.5">FW</text>' +
                '</svg>';
            html += '<div class="fwwebex-dbsdu-brand">' + brandMarkSvg + '<div><h4 class="mb-0">' + esc(cfg.title) + '</h4><div class="fwwebex-dbsdu-sub">' + esc(cfg.subtitle) + '</div></div></div>';
            html += '<div class="d-flex flex-wrap align-items-center gap-2">';
            if (canPerm('topFiles.enabled', true)) {
                html += '<button type="button" class="btn btn-sm ' + (state.sidebarHidden ? 'btn-primary' : 'btn-outline-secondary') + '" data-sdu-toggle-sidebar>';
                html += state.sidebarHidden ? 'Mostrar Tabelas' : 'Ocultar Tabelas</button>';
            }
            html += '<button type="button" class="btn btn-sm ' + (state.verticalGrid ? 'btn-primary' : 'btn-outline-secondary') + '" data-sdu-toggle-vgrid>';
            html += 'Grade Vertical</button>';

            var msgMeta = getMsgMeta();
            html += '<button type="button" class="btn btn-sm btn-outline-secondary fwwebex-dbsdu-bell-btn" data-sdu-msgcenter="1" aria-label="Central de Mensagens" title="Central de Mensagens (Mensageria)">';
            html += '<svg width="14" height="14" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><path d="M8 16a2 2 0 0 0 2-2H6a2 2 0 0 0 2 2zm.995-14.901a1 1 0 1 0-1.99 0A5.002 5.002 0 0 0 3 6c0 1.098-.5 6-2 7h14c-1.5-1-2-5.902-2-7 0-2.42-1.72-4.44-4.005-4.901z"/></svg>';
            html += '<span class="fwwebex-dbsdu-bell-badge is-' + esc(msgMeta.lastType) + '" data-sdu-msgcount="1" data-sdu-msgtype="' + esc(msgMeta.lastType) + '"' + (msgMeta.count > 0 ? '' : ' style="display:none"') + '>' + (msgMeta.count > 0 ? msgMeta.count : '') + '</span>';
            html += '</button>';
            html += '</div></div>';
            if (state.loading) {
                var sec = state.loadingStartedAt ? ((Date.now() - state.loadingStartedAt) / 1000).toFixed(1) : '0.0';
                html += '<div class="fwwebex-dbsdu-progress">';
                html += '<span>' + esc(state.loadingLabel || 'Processando...') + '</span>';
                html += '<div class="fwwebex-dbsdu-progress-track"><div class="fwwebex-dbsdu-progress-bar"></div></div>';
                html += '<span class="fwwebex-dbsdu-sub" data-sdu-elapsed>' + sec + 's</span>';
                html += '</div>';
            }
            if (state.notice) {
                html += '<div class="alert alert-' + esc(state.notice.type) + ' d-flex align-items-center justify-content-between gap-2 py-2 px-3 mt-2 mb-0 small" data-sdu-notice-banner role="alert">';
                html += '<span class="flex-grow-1">' + esc(state.notice.text) + '</span>';
                html += '<button type="button" class="btn-close btn-sm flex-shrink-0" data-sdu-notice-close aria-label="Fechar mensagem" title="Fechar mensagem"></button>';
                html += '</div>';
            }
            html += '</div>';

            html += '<div class="fwwebex-dbsdu-layout' + (state.sidebarHidden ? ' fwwebex-dbsdu-layout-full' : '') + '">';
            // Sidebar
            html += '<div class="fwwebex-dbsdu-sidebar' + (state.sidebarHidden ? ' d-none' : '') + '">';
            html += '<div class="input-group input-group-sm">';
            html += '<input type="text" class="form-control" placeholder="Filtrar tabela (SX2/SGBD)..." value="' + esc(state.tableSearch) + '" data-sdu-tbl-search>';
            html += '<button type="button" class="btn btn-outline-primary" data-sdu-refresh-tables' + (state.searchingTables ? ' disabled' : '') + '>';
            html += state.searchingTables ? '<span class="spinner-border spinner-border-sm me-1" role="status" aria-hidden="true"></span>Buscando...' : 'Buscar';
            html += '</button>';
            html += '</div>';
            html += '<div class="fwwebex-dbsdu-sub" data-sdu-tbl-count title="Seta para baixo e PageDown carregam a proxima pagina; End, Ctrl+End ou Ctrl+PageDown carregam todo o restante ate o final">' + esc(formatTableCountText()) + '</div>';
            html += '<div class="fwwebex-dbsdu-table-list" data-sdu-tbl-list tabindex="0" role="listbox" aria-label="Catalogo de tabelas">';
            html += renderTableListHtml();
            html += '</div></div>';

            // Main area: 3 fixed top-level workspace tabs (TOP_FILES, Files, Console SQL)
            var topTabsList = getWorkspaceTabs('topfiles');
            var fileTabsList = getWorkspaceTabs('files');
            html += '<div class="fwwebex-dbsdu-card mb-0" data-sdu-dropzone="topfiles">';
            html += '<ul class="nav nav-tabs fwwebex-dbsdu-ws-tabs" role="tablist">';
            if (canPerm('topFiles.enabled', true)) {
                html += '<li class="nav-item"><button type="button" class="nav-link' + (state.activeWorkspace === 'topfiles' ? ' active' : '') + '" data-sdu-workspace="topfiles"><span>TOP_FILES</span>' + (topTabsList.length ? '<span class="fwwebex-dbsdu-ws-count">' + topTabsList.length + '</span>' : '') + '</button></li>';
            }
            if (canPerm('files.enabled', true)) {
                html += '<li class="nav-item"><button type="button" class="nav-link' + (state.activeWorkspace === 'files' ? ' active' : '') + '" data-sdu-workspace="files"><span>Files</span>' + (fileTabsList.length ? '<span class="fwwebex-dbsdu-ws-count">' + fileTabsList.length + '</span>' : '') + '</button></li>';
            }
            if (canPerm('sqlConsole.enabled', true)) {
                html += '<li class="nav-item"><button type="button" class="nav-link' + (state.activeWorkspace === 'sql' ? ' active' : '') + '" data-sdu-workspace="sql"><span>Console SQL</span>' + (state.sqlResults.length ? '<span class="fwwebex-dbsdu-ws-count">' + state.sqlResults.length + '</span>' : '') + '</button></li>';
            }
            html += '</ul>';

            function renderHbTimeoutSelectHtml() {
                var toPresets = [
                    [30000, 'Timeout: 30s'],
                    [60000, 'Timeout: 60s'],
                    [120000, 'Timeout: 120s (2m)'],
                    [300000, 'Timeout: 300s (5m)'],
                    [600000, 'Timeout: 600s (10m)'],
                    [900000, 'Timeout: 900s (15m)'],
                    [1800000, 'Timeout: 1800s (30m)']
                ];
                var curTo = Number(state.hbBridgeTimeoutMs || 120000);
                var hasCurTo = toPresets.some(function (p) { return p[0] === curTo; });
                if (!hasCurTo) toPresets.push([curTo, 'Timeout: ' + Math.round(curTo / 1000) + 's']);
                toPresets.sort(function (a, b) { return a[0] - b[0]; });
                var out = '<select class="form-select form-select-sm w-auto fwwebex-dbsdu-ws-select" data-sdu-hb-timeout title="Timeout das requisicoes hb.Bridge (TCP/HTTP)">';
                toPresets.forEach(function (tp) {
                    out += '<option value="' + tp[0] + '"' + (curTo === tp[0] ? ' selected' : '') + '>' + tp[1] + '</option>';
                });
                out += '</select>';
                return out;
            }

            function renderWorkspaceConnectorHtml(ws) {
                var cur = getWorkspaceConnector(ws);
                var out = '<div class="fwwebex-dbsdu-ws-conn-group">';
                if (ws === 'files') {
                    out += '<select class="form-select form-select-sm w-auto fwwebex-dbsdu-ws-select" data-sdu-connector data-sdu-ws-connector="files" title="Driver de arquivo (Files)">';
                    if (isConnectorPermitted('SQLITE')) out += '<option value="SQLITE"' + (cur === 'SQLITE' ? ' selected' : '') + '>SQLite (SQLITE)</option>';
                    if (isConnectorPermitted('SQLITE_SYS')) out += '<option value="SQLITE_SYS"' + (cur === 'SQLITE_SYS' ? ' selected' : '') + '>SQLite (SQLITE_SYS)</option>';
                    out += '</select>';
                    if (canPerm('files.browseServer', true)) {
                        out += '<button type="button" class="btn btn-sm btn-outline-info flex-shrink-0" data-sdu-sqlite-browse title="Selecionar arquivo no servidor">Abrir Arquivo...</button>';
                    }
                } else {
                    var ttl = ws === 'sql' ? 'Conector SGBD do Console SQL' : 'Conector SGBD de TOP_FILES';
                    out += '<select class="form-select form-select-sm w-auto fwwebex-dbsdu-ws-select" data-sdu-connector data-sdu-ws-connector="' + esc(ws) + '" title="' + ttl + '">';
                    if (isConnectorPermitted('TOPCONN')) out += '<option value="TOPCONN"' + (cur === 'TOPCONN' ? ' selected' : '') + '>TOPCONN (' + esc(state.dbType) + ')</option>';
                    if (isConnectorPermitted('HBBRIDGE_TCP')) out += '<option value="HBBRIDGE_TCP"' + (cur === 'HBBRIDGE_TCP' || cur === 'HBBRIDGE' ? ' selected' : '') + '>hb.Bridge (TCP)</option>';
                    if (isConnectorPermitted('HBBRIDGE_HTTP')) out += '<option value="HBBRIDGE_HTTP"' + (cur === 'HBBRIDGE_HTTP' ? ' selected' : '') + '>hb.Bridge (HTTP)</option>';
                    out += '</select>';
                    if (isHbConnector(cur)) {
                        out += renderHbTimeoutSelectHtml();
                    }
                }
                out += '</div>';
                return out;
            }

            // Scrollable sub-tabs bar + scoped connector selector for the active workspace
            if (state.activeWorkspace === 'topfiles' || state.activeWorkspace === 'files') {
                var wsTabs = state.activeWorkspace === 'files' ? fileTabsList : topTabsList;
                var activeTblKey = state.activeWorkspace === 'files' ? state.activeFileTab : state.activeTopTab;
                html += '<div class="fwwebex-dbsdu-subtabs-bar" data-sdu-subtabs-bar="' + esc(state.activeWorkspace) + '">';
                html += renderWorkspaceConnectorHtml(state.activeWorkspace);
                if (wsTabs.length) {
                    html += '<span class="fwwebex-dbsdu-subtabs-sep" aria-hidden="true"></span>';
                    wsTabs.forEach(function (t) {
                        var isAct = activeTblKey === t.table;
                        var tabConnHint = t.connector ? (' [' + t.connector + ']') : '';
                        html += '<button type="button" class="fwwebex-dbsdu-subtab-btn' + (isAct ? ' active' : '') + '" data-sdu-main-tab="' + esc(t.table) + '" title="Conector: ' + esc(t.connector || state.connector) + '">';
                        var syncBadge = (t.parentLink && t.parentLink.parentTable) ? ('<span class="fwwebex-dbsdu-sync-badge" data-sdu-toggle-sync="' + esc(t.table) + '" title="Master-Detail SX9 vinculado a ' + esc(t.parentLink.parentTable) + ' (clique para pausar/retomar)">' + (t.parentLink.active ? ('SX9:' + esc(t.parentLink.parentTable)) : 'SX9:OFF') + '</span>') : '';
                        html += '<span>' + esc(t.table) + esc(tabConnHint) + '</span>' + syncBadge + (t.allowWrite ? '<span class="badge text-bg-warning ms-1" style="font-size:0.62rem;" title="Modo Manutencao ativo nesta tabela">EDIT</span>' : '');
                        html += '<span class="fwwebex-dbsdu-tab-close" data-sdu-close-tbl="' + esc(t.table) + '" title="Fechar aba">x</span>';
                        html += '</button>';
                    });
                }
                html += '</div>';
            } else if (state.activeWorkspace === 'sql') {
                html += '<div class="fwwebex-dbsdu-subtabs-bar" data-sdu-subtabs-bar="sql">';
                html += '<button type="button" class="fwwebex-dbsdu-subtab-btn' + (state.activeSqlSubTab === 'editor' ? ' active' : '') + '" data-sdu-sql-subtab="editor"><span>Editor SQL</span></button>';
                html += renderWorkspaceConnectorHtml('sql');
                if (state.sqlResults.length) {
                    html += '<span class="fwwebex-dbsdu-subtabs-sep" aria-hidden="true"></span>';
                }
                state.sqlResults.forEach(function (sr, sIdx) {
                    var tabKey = 'sqlres:' + sIdx;
                    var isActRes = state.activeSqlSubTab === tabKey;
                    var badge = sr.error ? 'erro' : sr.rows.length;
                    html += '<button type="button" class="fwwebex-dbsdu-subtab-btn' + (isActRes ? ' active' : '') + '" data-sdu-sql-subtab="' + tabKey + '">';
                    html += '<span>' + esc(sr.title) + ' (' + esc(badge) + ')</span>';
                    html += '<span class="fwwebex-dbsdu-tab-close" data-sdu-close-sql="' + sIdx + '" title="Fechar resultado">x</span>';
                    html += '</button>';
                });
                html += '</div>';
            }

            var curTab = activeTabObj();
            if (curTab) {
                html += '<div class="fwwebex-dbsdu-ctxbar mb-2">';
                html += '<div class="btn-group btn-group-sm">';
                [
                    { id: 'data', label: 'Dados (' + curTab.table + ')', ok: canPerm('topFiles.viewData', true) },
                    { id: 'struct', label: 'Estrutura (' + curTab.metaFields.length + ')', ok: canPerm('topFiles.viewStruct', true) },
                    { id: 'indexes', label: 'Indices (' + curTab.metaIndexes.length + ')', ok: canPerm('topFiles.viewIndexes', true) }
                ].filter(function (st) { return st.ok; }).forEach(function (st) {
                    html += '<button type="button" class="btn ' + (curTab.subTab === st.id ? 'btn-primary' : 'btn-outline-secondary') + '" data-sdu-subtab="' + st.id + '">' + esc(st.label) + '</button>';
                });
                html += '</div>';
                html += renderContextActionBar('table', curTab);
                html += '</div>';

                if (curTab.subTab === 'data') {
                    html += '<div class="row g-2 mb-2 align-items-center">';
                    var hasExtraFlt = !!(curTab.parentLink && curTab.parentLink.extraWhere);
                    var fltTitle = curTab.parentLink
                        ? (hasExtraFlt ? ('Filtro complementar ativo: ' + curTab.parentLink.extraWhere) : ('Adicionar filtro complementar ao relacionamento SX9 com ' + curTab.parentLink.parentTable))
                        : 'Abrir Construtor de Filtros Avancados (WHERE)';
                    html += '<div class="col-md-3"><div class="input-group input-group-sm"><input type="text" class="form-control form-control-sm" placeholder="Filtro WHERE (ex: B1_TIPO = \'PA\')" value="' + esc(curTab.where) + '" data-sdu-where>';
                    if (root.DBStudioGov && typeof root.DBStudioGov.openFilterBuilderModal === 'function') {
                        html += '<button type="button" class="btn ' + (hasExtraFlt ? 'btn-info' : 'btn-outline-secondary') + '" data-sdu-gov-filter title="' + esc(fltTitle) + '" aria-label="Filtros Avancados"><svg width="14" height="14" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true" style="vertical-align:-2px;"><path d="M1.5 1.5A.5.5 0 0 1 2 1h12a.5.5 0 0 1 .5.5v2a.5.5 0 0 1-.128.334L10 8.692V13.5a.5.5 0 0 1-.342.474l-3 1A.5.5 0 0 1 6 14.5V8.692L1.628 3.834A.5.5 0 0 1 1.5 3.5v-2z"/></svg>' + (hasExtraFlt ? '<span style="font-size:11px;margin-left:2px;">*</span>' : '') + '</button>';
                    }
                    html += '</div></div>';
                    html += '<div class="col-md-2"><select class="form-select form-select-sm" data-sdu-delmode>';
                    ['ACTIVE', 'DELETED', 'ALL'].forEach(function (m) {
                        html += '<option value="' + m + '"' + (curTab.delMode === m ? ' selected' : '') + '>' + m + '</option>';
                    });
                    html += '</select></div>';
                    var allColsLen = Array.isArray(curTab.columns) ? curTab.columns.length : 0;
                    var visCols = getVisibleColumns(curTab);
                    var hasColSel = allColsLen > 0 && visCols.length > 0 && visCols.length < allColsLen;
                    var colBtnTitle = hasColSel ? ('Colunas visiveis: ' + visCols.length + '/' + allColsLen + ' (salvo no Profile - clique para ajustar)') : 'Selecionar colunas visiveis da tabela (salvo no Profile)';
                    html += '<div class="col-md-3 d-flex align-items-center gap-1"><input type="number" class="form-control form-control-sm" placeholder="GoTo RecNo" value="' + esc(curTab.recnoSearch) + '" data-sdu-recno><button type="button" class="btn btn-sm btn-primary flex-shrink-0" data-sdu-run-page>Consultar</button>';
                    if (root.OptionPicker && typeof root.OptionPicker.openModal === 'function') {
                        html += '<button type="button" class="btn btn-sm flex-shrink-0 ' + (hasColSel ? 'btn-info' : 'btn-outline-secondary') + '" data-sdu-select-cols title="' + esc(colBtnTitle) + '" aria-label="Selecionar colunas"><svg width="14" height="14" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true" style="vertical-align:-2px;"><path d="M9.405 1.05c-.413-1.4-2.397-1.4-2.81 0l-.1.34a1.464 1.464 0 0 1-2.105.872l-.31-.17c-1.283-.698-2.686.705-1.987 1.987l.169.311c.446.82.023 1.841-.872 2.105l-.34.1c-1.4.413-1.4 2.397 0 2.81l.34.1a1.464 1.464 0 0 1 .872 2.105l-.17.31c-.698 1.283.705 2.686 1.987 1.987l.311-.169a1.464 1.464 0 0 1 2.105.872l.1.34c.413 1.4 2.397 1.4 2.81 0l.1-.34a1.464 1.464 0 0 1 2.105-.872l.31.17c1.283.698 2.686-.705 1.987-1.987l-.169-.311a1.464 1.464 0 0 1 .872-2.105l.34-.1c1.4-.413 1.4-2.397 0-2.81l-.34-.1a1.464 1.464 0 0 1-.872-2.105l.17-.31c.698-1.283-.705-2.686-1.987-1.987l-.311.169a1.464 1.464 0 0 1-2.105-.872l-.1-.34zM8 10.93a2.929 2.929 0 1 1 0-5.86 2.929 2.929 0 0 1 0 5.858z"/></svg>' + (hasColSel ? (' <span style="font-size:11px;">' + visCols.length + '/' + allColsLen + '</span>') : '') + '</button>';
                    }
                    html += '</div>';
                    html += '<div class="col-md-4 d-flex flex-wrap gap-1 justify-content-end">';
                    var tabWritePerm = canWriteWorkspace(isFileTab(curTab) ? 'files' : 'topfiles');
                    var tabWrite = !!(curTab.allowWrite && tabWritePerm);
                    html += '<button type="button" class="btn btn-sm ' + (tabWrite ? 'btn-warning' : 'btn-outline-secondary') + '" data-sdu-toggle-write data-sdu-write-scope="table"' + (tabWritePerm ? '' : ' disabled') + ' title="' + (tabWritePerm ? ('Alternar alteracao somente para ' + esc(curTab.table) + ' (padrao global: ' + (state.defaultAllowWrite ? 'Manutencao' : 'Somente Leitura') + ')') : 'Escrita bloqueada pela politica de permissoes') + '">' + (tabWrite ? 'Manutencao: ATIVO' : (tabWritePerm ? 'Somente Leitura' : 'Somente Leitura (Bloqueado)')) + '</button>';
                    if (canPerm('topFiles.insert', true)) {
                        html += '<button type="button" class="btn btn-sm btn-success" data-sdu-new-row ' + (tabWrite ? '' : 'disabled') + '>+ Novo</button>';
                    }
                    if (canPerm('tools.setDeleted', true)) {
                        html += '<button type="button" class="btn btn-sm ' + (state.setDeleted ? 'btn-outline-warning' : 'btn-outline-info') + '" data-sdu-set-deleted title="Alternar Set Deleted (ON oculta deletados / OFF exibe deletados destacados)">Set Deleted: ' + (state.setDeleted ? 'ON' : 'OFF') + '</button>';
                    }
                    html += '</div></div>';
                    html += '<div class="fwwebex-dbsdu-grid-wrap">' + renderGridTable(getVisibleColumns(curTab), curTab.rows, true, tabWrite) + '</div>';
                    html += '<div class="d-flex flex-wrap justify-content-between align-items-center gap-2 mt-2 small">';
                    var idxBadge = curTab.activeIndexKey
                        ? (' | <span class="badge text-bg-info">Indice [' + esc(curTab.activeIndexOrder || '-') + ']: ' + esc(curTab.activeIndexKey) + '</span> <button type="button" class="btn btn-link btn-sm p-0 ms-1 align-baseline text-decoration-none" data-sdu-reset-idx title="Voltar para ordem padrao (R_E_C_N_O_)">(limpar ordem)</button>')
                        : '';
                    var tblTimeTxt = curTab.elapsedMs != null ? (' | Tempo: ' + esc(formatElapsedMs(curTab.elapsedMs, false))) : '';
                    html += '<span class="fwwebex-dbsdu-sub">Tabela ' + esc(curTab.table) + ' | Pagina ' + curTab.page + ' | Total estimado: ' + curTab.totalRows + tblTimeTxt + idxBadge + '</span>';
                    html += '<div class="d-flex align-items-center gap-2">';
                    html += '<select class="form-select form-select-sm w-auto" data-sdu-pagesize>';
                    [50, 100, 200, 500].forEach(function (sz) {
                        html += '<option value="' + sz + '"' + (state.pageSize === sz ? ' selected' : '') + '>' + sz + ' / pag</option>';
                    });
                    html += '</select>';
                    html += '<div class="btn-group btn-group-sm">';
                    html += '<button type="button" class="btn btn-outline-secondary" data-sdu-prev ' + (curTab.page <= 1 ? 'disabled' : '') + '>Anterior</button>';
                    html += '<button type="button" class="btn btn-outline-secondary" data-sdu-next>Proxima</button>';
                    html += '</div></div></div>';
                } else if (curTab.subTab === 'struct') {
                    html += '<div class="fwwebex-dbsdu-grid-wrap"><table class="table table-sm table-hover mb-0' + (state.verticalGrid ? ' fwwebex-dbsdu-vgrid' : '') + '"><thead><tr><th>Campo</th><th>Tipo</th><th>Tam</th><th>Dec</th><th>Titulo</th><th>Picture</th><th>Origem</th></tr></thead><tbody>';
                    curTab.metaFields.forEach(function (f) {
                        html += '<tr><td><code>' + esc(f.name) + '</code></td><td>' + esc(f.type) + '</td><td>' + esc(f.size) + '</td><td>' + esc(f.dec) + '</td><td>' + esc(f.title) + '</td><td>' + esc(f.picture) + '</td><td>' + esc(f.source) + '</td></tr>';
                    });
                    html += '</tbody></table></div>';
                } else if (curTab.subTab === 'indexes') {
                    html += '<div class="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-2 small">';
                    html += '<span class="fwwebex-dbsdu-sub">Clique em um indice para ordenar os dados de <strong>' + esc(curTab.table) + '</strong>.' + (curTab.activeIndexKey ? (' Ordem ativa: <code>[' + esc(curTab.activeIndexOrder) + '] ' + esc(curTab.activeIndexKey) + '</code>') : ' Ordem ativa: <code>R_E_C_N_O_</code>') + '</span>';
                    if (curTab.activeIndexKey) {
                        html += '<button type="button" class="btn btn-sm btn-outline-secondary" data-sdu-reset-idx>Restaurar ordem padrao (R_E_C_N_O_)</button>';
                    }
                    html += '</div>';
                    html += '<div class="fwwebex-dbsdu-grid-wrap"><table class="table table-sm table-hover mb-0' + (state.verticalGrid ? ' fwwebex-dbsdu-vgrid' : '') + '"><thead><tr><th>Ordem</th><th>Chave</th><th>Descricao</th><th style="width:120px;">Acao</th></tr></thead><tbody>';
                    curTab.metaIndexes.forEach(function (ix, ixPos) {
                        var isActIdx = (curTab.activeIndexKey && curTab.activeIndexKey === ix.key && String(curTab.activeIndexOrder || '') === String(ix.order || ''));
                        html += '<tr class="' + (isActIdx ? 'table-primary' : '') + '" style="cursor:pointer;" data-sdu-apply-idx="' + ixPos + '">';
                        html += '<td><strong>' + esc(ix.order) + '</strong></td>';
                        html += '<td><code>' + esc(ix.key) + '</code></td>';
                        html += '<td>' + esc(ix.desc) + '</td>';
                        html += '<td>' + (isActIdx ? '<span class="badge text-bg-primary">Ativo</span>' : '<button type="button" class="btn btn-xs btn-sm btn-outline-primary py-0 px-2" data-sdu-apply-idx-btn="' + ixPos + '">Ordenar</button>') + '</td>';
                        html += '</tr>';
                    });
                    html += '</tbody></table></div>';
                }
            } else if (state.activeWorkspace === 'topfiles') {
                var emptyLogo = (cfg && cfg.loadingLogoDataUri)
                    ? '<img class="fwwebex-dbsdu-empty-logo" src="' + cfg.loadingLogoDataUri + '" alt="FWWebEx" />'
                    : '<div class="fwwebex-dbsdu-empty-badge">FW<span>WebEx</span></div>';
                html += '<div class="fwwebex-dbsdu-empty">';
                html += emptyLogo;
                html += '<div class="fwwebex-dbsdu-empty-title">Nenhuma tabela TOP_FILES aberta.</div>';
                html += '<div class="fwwebex-dbsdu-sub">De duplo clique em uma tabela na barra lateral ou arraste-a para esta area para abrir.</div>';
                html += '</div>';
            } else if (state.activeWorkspace === 'files') {
                var emptyLogoF = (cfg && cfg.loadingLogoDataUri)
                    ? '<img class="fwwebex-dbsdu-empty-logo" src="' + cfg.loadingLogoDataUri + '" alt="FWWebEx" />'
                    : '<div class="fwwebex-dbsdu-empty-badge">FW<span>WebEx</span></div>';
                html += '<div class="fwwebex-dbsdu-empty">';
                html += emptyLogoF;
                html += '<div class="fwwebex-dbsdu-empty-title">Nenhum arquivo aberto diretamente.</div>';
                if (canPerm('files.browseServer', true)) {
                    html += '<button type="button" class="btn btn-sm btn-outline-info mt-2" data-sdu-sqlite-browse>Abrir Arquivo...</button>';
                }
                html += '</div>';
            } else if (state.activeWorkspace === 'sql' && state.activeSqlSubTab === 'editor') {
                html += '<div class="d-flex flex-wrap gap-2 mb-2">';
                html += '<button type="button" class="btn btn-sm btn-primary" data-sdu-exec-sql>Executar SQL</button>';
                html += '<button type="button" class="btn btn-sm btn-outline-secondary" data-sdu-fmt-sql>Formatar SQL</button>';
                html += '<button type="button" class="btn btn-sm btn-outline-secondary" data-sdu-clear-sql>Limpar</button>';
                if (state.sqlHistory.length) {
                    html += '<select class="form-select form-select-sm w-auto" data-sdu-hist><option value="">Historico SQL...</option>';
                    state.sqlHistory.forEach(function (q, i) {
                        html += '<option value="' + i + '">' + esc(q.slice(0, 70)) + '</option>';
                    });
                    html += '</select>';
                }
                html += '<span class="fwwebex-dbsdu-sub ms-auto align-self-center">Use ; para abrir multiplas queries em abas</span>';
                html += '</div>';
                html += '<div class="fwwebex-dbsdu-sql-wrap">';
                html += '<pre class="fwwebex-dbsdu-sql-hl" aria-hidden="true" data-sdu-sql-hl>' + highlightSqlLocal(state.sqlText) + '\n</pre>';
                html += '<textarea class="form-control fwwebex-dbsdu-sql-editor" spellcheck="false" data-sdu-sql>' + esc(state.sqlText) + '</textarea>';
                html += '</div>';
            } else if (activeSqlResIdx() >= 0) {
                var curSqlRes = state.sqlResults[activeSqlResIdx()] || null;
                if (curSqlRes) {
                    html += '<div class="fwwebex-dbsdu-ctxbar mb-2">';
                    html += '<span class="fwwebex-dbsdu-sub"><strong>' + esc(curSqlRes.title) + '</strong> (' + (curSqlRes.rows ? curSqlRes.rows.length : 0) + ' linhas nesta pagina)</span>';
                    html += renderContextActionBar('sql', curSqlRes);
                    html += '</div>';
                    if (curSqlRes.error) {
                        html += '<div class="alert alert-danger py-2 px-3 small mb-2">' + esc(curSqlRes.error) + '</div>';
                    }
                    html += '<div class="fwwebex-dbsdu-grid-wrap">' + renderGridTable(curSqlRes.columns, curSqlRes.rows, 'view-only') + '</div>';
                    html += '<div class="d-flex flex-wrap justify-content-between align-items-center gap-2 mt-2 small">';
                    var sqlTimeTxt = curSqlRes.elapsedMs != null ? (' | Tempo: ' + esc(formatElapsedMs(curSqlRes.elapsedMs, false))) : '';
                    html += '<span class="fwwebex-dbsdu-sub">' + esc(curSqlRes.title) + ' | Pagina ' + curSqlRes.page + ' | Exibindo ' + curSqlRes.rows.length + ' registros' + sqlTimeTxt + '</span>';
                    html += '<div class="d-flex align-items-center gap-2">';
                    html += '<select class="form-select form-select-sm w-auto" data-sdu-pagesize>';
                    [50, 100, 200, 500].forEach(function (sz) {
                        html += '<option value="' + sz + '"' + (state.pageSize === sz ? ' selected' : '') + '>' + sz + ' / pag</option>';
                    });
                    html += '</select>';
                    html += '<div class="btn-group btn-group-sm">';
                    html += '<button type="button" class="btn btn-outline-secondary" data-sdu-sql-prev ' + (curSqlRes.page <= 1 ? 'disabled' : '') + '>Anterior</button>';
                    html += '<button type="button" class="btn btn-outline-secondary" data-sdu-sql-next ' + (!curSqlRes.hasNext ? 'disabled' : '') + '>Proxima</button>';
                    html += '</div></div></div>';
                }
            }

            html += '</div></div>';
            function renderUnifiedModal(opts) {
                if (root.Modal && typeof root.Modal.renderWindow === 'function') {
                    return root.Modal.renderWindow(opts);
                }
                var isMax = !!opts.maximized;
                var st = [];
                if (!isMax && opts.maxWidth) st.push('max-width:' + opts.maxWidth);
                if (!isMax && (opts.dx || opts.dy)) st.push('transform:translate(' + (opts.dx || 0) + 'px,' + (opts.dy || 0) + 'px)');
                var out = '<div class="fwwebex-dbsdu-modal-backdrop"><div class="fwwebex-dbsdu-modal' + (isMax ? ' fwwebex-dbsdu-modal-max' : '') + '" ' + (opts.modalAttr || '') + (st.length ? (' style="' + st.join(';') + '"') : '') + '>';
                out += '<div class="fwwebex-dbsdu-modal-header" ' + (opts.headerAttr || '') + '><div class="d-flex align-items-center gap-2">' + (opts.titleHtml || '') + '</div><div class="d-flex align-items-center gap-2">' + (opts.headerExtraHtml || '');
                out += '<button type="button" class="btn btn-sm btn-link p-1 fwwebex-modal-expand-btn" ' + (opts.expandAttr || '') + ' aria-label="' + (isMax ? 'Restaurar' : 'Maximizar') + '" title="' + (isMax ? 'Restaurar' : 'Maximizar') + '">' + (isMax ? '&#x2750;' : '&#x26F6;') + '</button>';
                out += '<button type="button" class="btn-close" ' + (opts.closeAttr || '') + ' aria-label="Fechar" title="Fechar"></button></div></div>';
                out += '<div class="fwwebex-dbsdu-modal-body">' + (opts.bodyHtml || '') + '</div>';
                if (opts.footerHtml) out += '<div class="fwwebex-dbsdu-modal-footer">' + opts.footerHtml + '</div>';
                return out + '</div></div>';
            }
            if (state.editingRow) {
                var ed = state.editingRow;
                var edMax = !!ed.maximized;
                var edReadOnly = !!ed.readOnly;
                var edFilter = String(ed.filter || '').trim().toUpperCase();
                var edKeys = Object.keys(ed.values);
                var edTab = findTab(ed.table);
                var fieldMetaMap = {};
                if (edTab && Array.isArray(edTab.metaFields)) {
                    edTab.metaFields.forEach(function (mf) {
                        if (mf && mf.name) fieldMetaMap[mf.name] = mf;
                    });
                }
                var edBody = '<div class="row g-2">';
                var colCls = edMax ? 'col-md-4 col-lg-3' : 'col-md-6 col-lg-4';
                edKeys.forEach(function (k) {
                    var mf = fieldMetaMap[k];
                    var titleHint = mf && mf.title ? mf.title : '';
                    var hidden = edFilter && k.toUpperCase().indexOf(edFilter) < 0 && titleHint.toUpperCase().indexOf(edFilter) < 0;
                    var ro = edReadOnly || (k === 'R_E_C_N_O_' || k === 'D_E_L_E_T_');
                    edBody += '<div class="' + colCls + (hidden ? ' d-none' : '') + '" data-sdu-edit-col="' + esc(k) + '" data-sdu-edit-title="' + esc(titleHint) + '">';
                    edBody += '<label class="form-label small mb-1 d-flex justify-content-between"><strong>' + esc(k) + '</strong>' + (titleHint ? '<span class="fwwebex-dbsdu-sub text-truncate ms-1">' + esc(titleHint) + '</span>' : '') + '</label>';
                    edBody += '<input type="text" class="form-control form-control-sm" data-sdu-edit-field="' + esc(k) + '" value="' + esc(ed.values[k]) + '"' + (ro ? ' readonly disabled' : '') + '>';
                    edBody += '</div>';
                });
                edBody += '</div>';
                var edFooter = '<span class="fwwebex-dbsdu-sub">Arraste pelo cabecalho para mover ou maximize para ver mais campos</span><div class="d-flex gap-2">';
                edFooter += edReadOnly
                    ? '<button type="button" class="btn btn-sm btn-outline-secondary" data-sdu-edit-cancel>Fechar</button>'
                    : '<button type="button" class="btn btn-sm btn-outline-secondary" data-sdu-edit-cancel>Cancelar</button><button type="button" class="btn btn-sm btn-primary" data-sdu-edit-save>Salvar Alteracoes</button>';
                edFooter += '</div>';
                html += renderUnifiedModal({
                    maximized: edMax,
                    dx: ed.dx,
                    dy: ed.dy,
                    modalAttr: 'data-sdu-edit-modal data-sdu-drag-modal="edit"',
                    headerAttr: 'data-sdu-modal-drag="edit"',
                    expandAttr: 'data-sdu-edit-max',
                    closeAttr: 'data-sdu-edit-cancel',
                    titleHtml: '<h6 class="mb-0">' + (edReadOnly ? 'Visualizar Registro - ' + esc(ed.table) + ' (' + (ed.recno > 0 ? ('RecNo ' + esc(ed.recno)) : esc(ed.rowLabel || 'Registro')) + ')' : (ed.isNew ? 'Novo Registro - ' + esc(ed.table) : 'Editar Registro - ' + esc(ed.table) + ' (RecNo ' + esc(ed.recno) + ')')) + '</h6><span class="fwwebex-dbsdu-sub">(' + edKeys.length + ' campos)</span>',
                    headerExtraHtml: '<input type="text" class="form-control form-control-sm" style="width:180px" placeholder="Filtrar campo..." value="' + esc(ed.filter || '') + '" data-sdu-edit-filter>',
                    bodyHtml: edBody,
                    footerHtml: edFooter
                });
            }
            if (state.replaceModal) {
                var rm = state.replaceModal;
                var rmMax = !!rm.maximized;
                if (!Array.isArray(rm.assignments) || !rm.assignments.length) {
                    rm.assignments = [{ field: rm.field || '', value: rm.value || '', isExpr: false }];
                }
                var hasWhere = !!String(rm.where || '').trim();
                var repVal = validateReplaceAssignments(rm.assignments);
                var canRunRep = !!(repVal.ok && hasWhere);
                var sqlPrev = buildMultiReplaceSql(rm.table, rm.assignments, rm.where);
                var rmBody = '<div class="d-flex justify-content-between align-items-center mb-1">';
                rmBody += '<label class="form-label small mb-0"><strong>Campos e Novos Valores (' + rm.assignments.length + ')</strong></label>';
                rmBody += '<button type="button" class="btn btn-sm btn-outline-primary py-0 px-2" data-sdu-rep-add>+ Adicionar Campo</button>';
                rmBody += '</div>';
                rmBody += '<div class="border rounded p-2 mb-2" style="max-height:220px;overflow:auto;">';
                rm.assignments.forEach(function (asg, aIdx) {
                    rmBody += '<div class="d-flex align-items-center gap-2 mb-2" data-sdu-rep-row="' + aIdx + '">';
                    rmBody += '<div class="input-group input-group-sm" style="flex:1 1 38%;">';
                    rmBody += '<input type="text" class="form-control form-control-sm" autocomplete="off" spellcheck="false" placeholder="Buscar campo (ex: RA_SALARIO)" value="' + esc(asg.field) + '" data-sdu-rep-field="' + aIdx + '">';
                    rmBody += '<button type="button" class="btn btn-outline-secondary px-2" data-sdu-rep-pick="' + aIdx + '" title="Listar/buscar campos" aria-label="Listar campos">&#9662;</button>';
                    rmBody += '</div>';
                    rmBody += '<input type="text" class="form-control form-control-sm" style="flex:1 1 44%;" placeholder="' + (asg.isExpr ? 'Expressao (ex: B1_PRV1 * 1.10)' : 'Novo valor literal') + '" value="' + esc(asg.value) + '" data-sdu-rep-value="' + aIdx + '">';
                    rmBody += '<label class="form-check form-check-inline mb-0 small text-nowrap" title="Tratar como expressao SQL/AdvPL (sem aspas)">';
                    rmBody += '<input type="checkbox" class="form-check-input" data-sdu-rep-expr="' + aIdx + '"' + (asg.isExpr ? ' checked' : '') + '> Expr</label>';
                    rmBody += '<button type="button" class="btn btn-sm btn-outline-danger py-0 px-2" data-sdu-rep-del="' + aIdx + '" title="Remover campo" aria-label="Remover campo"' + (rm.assignments.length <= 1 ? ' disabled' : '') + '>&times;</button>';
                    rmBody += '</div>';
                });
                rmBody += '</div>';
                rmBody += '<div class="mb-2"><label class="form-label small mb-1"><strong>Clausula WHERE (obrigatoria - ex: 1=1 para toda a tabela)</strong></label>';
                rmBody += '<input type="text" class="form-control form-control-sm" placeholder="Ex: B1_FILIAL = \'01\' AND B1_TIPO = \'PA\' (ou 1=1)" value="' + esc(rm.where) + '" data-sdu-rep-where></div>';
                rmBody += '<div class="small mb-2' + (sqlPrev ? '' : ' d-none') + '" data-sdu-rep-sql-wrap>';
                rmBody += '<div class="text-body-secondary mb-1">Comando previsto (1 unica passada atomica):</div>';
                rmBody += '<code class="d-block p-2 rounded border" style="white-space:pre-wrap;word-break:break-word;" data-sdu-rep-sql>' + esc(sqlPrev) + '</code></div>';
                rmBody += '<div class="alert alert-danger py-2 px-3 small mb-2' + ((!repVal.ok && rm.assignments.some(function (a) { return String(a.field || '').trim(); })) ? '' : ' d-none') + '" data-sdu-rep-err>' + esc(repVal.error || '') + '</div>';
                rmBody += '<div class="alert alert-warning py-2 px-3 small mb-2' + (hasWhere ? ' d-none' : '') + '" data-sdu-rep-warn>Informe a clausula <strong>WHERE</strong> para liberar a simulacao/aplicacao (nem que seja <code>1=1</code>).</div>';
                if (hasWhere && rm.inheritedWhere) {
                    rmBody += '<div class="alert alert-info py-2 px-3 small mb-2">Filtro <strong>WHERE</strong> herdado da consulta atual (sera aplicado apenas nesse recorte).</div>';
                }
                if (rm.previewCount != null) {
                    rmBody += '<div class="alert alert-info py-2 px-3 small mb-0">Previa: serao afetados <strong>' + esc(rm.previewCount) + '</strong> registro(s) atualizando <strong>' + esc(repVal.assignments.length) + '</strong> campo(s) de uma so vez.</div>';
                }
                var rmFooter = '<button type="button" class="btn btn-sm btn-outline-info" data-sdu-rep-preview ' + (canRunRep ? '' : 'disabled') + '>Simular (Preview)</button>';
                rmFooter += '<div class="d-flex gap-2"><button type="button" class="btn btn-sm btn-outline-secondary" data-sdu-rep-cancel>Cancelar</button>';
                rmFooter += '<button type="button" class="btn btn-sm btn-warning" data-sdu-rep-apply ' + (canRunRep ? '' : 'disabled') + '>Aplicar Replace (' + repVal.assignments.length + ')</button></div>';
                html += renderUnifiedModal({
                    maximized: rmMax,
                    maxWidth: '720px',
                    dx: rm.dx,
                    dy: rm.dy,
                    modalAttr: 'data-sdu-drag-modal="replace"',
                    headerAttr: 'data-sdu-modal-drag="replace"',
                    expandAttr: 'data-sdu-rep-max',
                    closeAttr: 'data-sdu-rep-cancel',
                    titleHtml: '<h6 class="mb-0">Replace Multi-Campo - ' + esc(rm.table) + '</h6>',
                    bodyHtml: rmBody,
                    footerHtml: rmFooter
                });
            }
            if (state.batchDelModal) {
                var bm = state.batchDelModal;
                var bmMax = !!bm.maximized;
                var isRec = bm.op === 'RECALL';
                var hasBmWhere = !!String(bm.where || '').trim();
                var bmBody = '<div class="mb-2"><label class="form-label small mb-1"><strong>Clausula WHERE (obrigatoria - ex: 1=1 para toda a tabela)</strong></label>';
                bmBody += '<input type="text" class="form-control form-control-sm" placeholder="Ex: B1_FILIAL = \'01\' AND B1_TIPO = \'PA\' (ou 1=1)" value="' + esc(bm.where) + '" data-sdu-bdel-where></div>';
                if (!isRec) {
                    bmBody += '<div class="form-check mb-2"><input class="form-check-input" type="checkbox" id="sdu-bdel-hard" data-sdu-bdel-hard ' + (bm.hardDelete ? 'checked' : '') + '><label class="form-check-label small" for="sdu-bdel-hard">Permitir exclusao fisica (hardDelete) em tabelas SQL sem coluna D_E_L_E_T_</label></div>';
                }
                bmBody += '<div class="alert alert-warning py-2 px-3 small mb-2' + (hasBmWhere ? ' d-none' : '') + '" data-sdu-bdel-warn>Informe a clausula <strong>WHERE</strong> para liberar a simulacao/execucao (nem que seja <code>1=1</code>).</div>';
                if (hasBmWhere && bm.inheritedWhere) {
                    bmBody += '<div class="alert alert-info py-2 px-3 small mb-2">Filtro <strong>WHERE</strong> herdado da consulta atual.</div>';
                }
                if (bm.previewCount != null) {
                    bmBody += '<div class="alert ' + (isRec ? 'alert-info' : 'alert-danger') + ' py-2 px-3 small mb-0">Previa: <strong>' + esc(bm.previewCount) + '</strong> registro(s) serao ' + (isRec ? 'restaurados (Recall).' : 'marcados como deletados.') + '</div>';
                }
                var bmFooter = '<button type="button" class="btn btn-sm btn-outline-info" data-sdu-bdel-preview ' + (hasBmWhere ? '' : 'disabled') + '>Simular (Preview)</button>';
                bmFooter += '<div class="d-flex gap-2"><button type="button" class="btn btn-sm btn-outline-secondary" data-sdu-bdel-cancel>Cancelar</button>';
                bmFooter += '<button type="button" class="btn btn-sm ' + (isRec ? 'btn-info' : 'btn-danger') + '" data-sdu-bdel-apply ' + (hasBmWhere ? '' : 'disabled') + '>' + (isRec ? 'Aplicar Recall' : 'Aplicar Delete') + '</button></div>';
                html += renderUnifiedModal({
                    maximized: bmMax,
                    maxWidth: '560px',
                    dx: bm.dx,
                    dy: bm.dy,
                    modalAttr: 'data-sdu-drag-modal="batchdel"',
                    headerAttr: 'data-sdu-modal-drag="batchdel"',
                    expandAttr: 'data-sdu-bdel-max',
                    closeAttr: 'data-sdu-bdel-cancel',
                    titleHtml: '<h6 class="mb-0">' + (isRec ? 'Recall em Lote - ' : 'Delete em Lote - ') + esc(bm.table) + '</h6>',
                    bodyHtml: bmBody,
                    footerHtml: bmFooter
                });
            }
            if (state.biModal) {
                var bi = state.biModal;
                var biRows = (bi.homolog && Array.isArray(bi.homologRows)) ? bi.homologRows : bi.realRows;
                var biSub = biRows.length + ' registros' + (bi.filterLabel ? (' | ' + bi.filterLabel) : '') + (bi.truncated ? (' (teto de ' + biRows.length + ' de ' + bi.total + ')') : '');
                var biBody = '<div class="fwwebex-dbsdu-bi-bar">';
                biBody += '<div class="fwwebex-dbsdu-bi-tabs">';
                [
                    { k: 'dashboard', lbl: 'Auto-Dashboard' },
                    { k: 'groupgrid', lbl: 'Agrupar (GroupGrid)' },
                    { k: 'pivot',     lbl: 'Pivot (Dinamica)' },
                    { k: 'context',   lbl: 'Kanban / Timeline' }
                ].forEach(function (t) {
                    biBody += '<button type="button" class="btn btn-sm ' + (bi.tab === t.k ? 'btn-primary' : 'btn-outline-secondary') + '" data-sdu-bi-tab="' + t.k + '">' + t.lbl + '</button>';
                });
                biBody += '</div>';
                biBody += '<div class="d-flex flex-wrap align-items-center gap-2">';
                biBody += '<div class="btn-group btn-group-sm" role="group" aria-label="Modo de dados">';
                biBody += '<button type="button" class="btn ' + (!bi.homolog ? 'btn-success' : 'btn-outline-secondary') + '" data-sdu-bi-homolog="0">Dados Reais</button>';
                biBody += '<button type="button" class="btn ' + (bi.homolog ? 'btn-warning' : 'btn-outline-secondary') + '" data-sdu-bi-homolog="1">Homologacao (Anonimizar)</button>';
                biBody += '</div>';
                biBody += '<button type="button" class="btn btn-sm ' + (bi.wizardOpen ? 'btn-primary' : 'btn-outline-primary') + '" data-sdu-bi-wizard-toggle>Configurar BI (Wizard)' + (bi.hasSavedPreset ? ' <span class="badge text-bg-success ms-1">Preset</span>' : '') + '</button>';
                biBody += '<button type="button" class="btn btn-sm ' + (bi.showSchema ? 'btn-info' : 'btn-outline-secondary') + '" data-sdu-bi-schema-toggle>' + (bi.showSchema ? 'Ocultar Schema' : 'Ajustar Schema') + '</button>';
                biBody += '</div></div>';

                if (bi.showSchema) {
                    biBody += '<div class="fwwebex-dbsdu-bi-schema p-2">';
                    biBody += '<div class="d-flex justify-content-between align-items-center mb-2"><strong class="small text-uppercase">Auto-Schema Detectado (' + bi.schema.length + ' colunas)</strong>';
                    biBody += '<button type="button" class="btn btn-sm btn-primary" data-sdu-bi-rebuild>Aplicar no BI</button></div>';
                    biBody += '<table class="table table-sm table-hover align-middle mb-0"><thead><tr><th>Ativo</th><th>Coluna</th><th>Papel</th><th>Agregacao</th><th>Distintos</th><th>Exemplo</th></tr></thead><tbody>';
                    bi.schema.forEach(function (s, sIdx) {
                        biBody += '<tr>';
                        biBody += '<td><input type="checkbox" data-sdu-bi-sch-en="' + sIdx + '"' + (s.enabled ? ' checked' : '') + '></td>';
                        biBody += '<td><code>' + esc(s.name) + '</code></td>';
                        biBody += '<td><select class="form-select form-select-sm" data-sdu-bi-sch-role="' + sIdx + '">' +
                            ['metric', 'dimension', 'date', 'key'].map(function (r) {
                                return '<option value="' + r + '"' + (s.role === r ? ' selected' : '') + '>' + r + '</option>';
                            }).join('') + '</select></td>';
                        biBody += '<td><select class="form-select form-select-sm" data-sdu-bi-sch-agg="' + sIdx + '">' +
                            ['SUM', 'AVG', 'COUNT', 'MIN', 'MAX'].map(function (a) {
                                return '<option value="' + a + '"' + (s.agg === a ? ' selected' : '') + '>' + a + '</option>';
                            }).join('') + '</select></td>';
                        biBody += '<td>' + esc(s.distinctCount) + '</td>';
                        biBody += '<td class="small text-body-secondary">' + esc(s.sample) + '</td>';
                        biBody += '</tr>';
                    });
                    biBody += '</tbody></table></div>';
                }

                if (bi.wizardOpen) {
                    biBody += renderBiWizard(bi);
                } else if (bi.tab === 'dashboard') {
                    var dashId = bi.uid + '_dash';
                    biBody += '<div id="' + dashId + '" class="fwwebex-dash-host">';
                    biBody += '<div class="fwwebex-dash-header d-flex flex-wrap justify-content-between align-items-center gap-2 p-2">';
                    biBody += '<div><strong>Dashboard Automatico - ' + esc(bi.title) + '</strong> <span id="' + dashId + '_meta" class="badge text-bg-secondary">' + biRows.length + ' registros</span></div>';
                    biBody += '<div class="d-flex flex-wrap gap-2">';
                    biBody += '<button type="button" class="btn btn-sm btn-outline-primary" data-dash-export="preview">QuickReport</button>';
                    biBody += '<button type="button" class="btn btn-sm btn-outline-primary" data-dash-export="pdf">PDF</button>';
                    biBody += '<button type="button" class="btn btn-sm btn-outline-primary" data-dash-export="carousel">Carrossel</button>';
                    biBody += '<button type="button" class="btn btn-sm btn-outline-secondary" data-dash-export="carousel-html">Carrossel .HTML</button>';
                    biBody += '</div></div>';
                    biBody += '<div id="' + dashId + '_feedback" class="px-2"></div>';
                    biBody += '<div id="' + dashId + '_filters" class="fwwebex-dash-filters"></div>';
                    biBody += '<div id="' + dashId + '_activebar" class="fwwebex-dash-activebar"></div>';
                    biBody += '<div id="' + dashId + '_grid" class="fwwebex-dash-grid"></div>';
                    biBody += '</div>';
                } else if (bi.tab === 'groupgrid') {
                    var ggId = bi.uid + '_gg';
                    biBody += '<div id="' + ggId + '" class="card shadow-sm border">';
                    biBody += '<div class="card-header d-flex flex-wrap justify-content-between align-items-center gap-2 py-2">';
                    biBody += '<div><h6 class="mb-0 fw-semibold">Agrupamento Multinivel - ' + esc(bi.title) + '</h6><div class="small text-body-secondary">' + esc(biSub) + '</div></div>';
                    biBody += '<div class="d-flex flex-wrap align-items-center gap-2">';
                    biBody += '<input type="search" id="' + ggId + '_search" class="form-control form-control-sm" style="width:180px;" placeholder="Filtrar registros...">';
                    biBody += '<button type="button" id="' + ggId + '_summary_btn" class="btn btn-sm btn-outline-secondary">Somente resumo</button>';
                    biBody += '<button type="button" id="' + ggId + '_expand_all" class="btn btn-sm btn-outline-secondary">Expandir</button>';
                    biBody += '<button type="button" id="' + ggId + '_collapse_all" class="btn btn-sm btn-outline-secondary">Recolher</button>';
                    biBody += '<button type="button" id="' + ggId + '_qrep" class="btn btn-sm btn-primary" title="Abrir no FWWebEx Report (Impressao, PDF, XLSX, CSV e Markdown)">Relatorio / Exportar</button>';
                    biBody += '</div></div>';
                    biBody += '<div class="card-body p-3">';
                    biBody += '<div class="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-2 pb-2 border-bottom fwwebex-gg-grpbar">';
                    biBody += '<div id="' + ggId + '_chips" class="d-flex flex-wrap align-items-center gap-2"></div>';
                    biBody += '<div class="d-flex flex-wrap align-items-center gap-2">';
                    biBody += '<div id="' + ggId + '_lvl_bar" class="btn-group btn-group-sm"></div>';
                    biBody += '<button type="button" id="' + ggId + '_reset_grp" class="btn btn-sm btn-outline-secondary">Padrao</button>';
                    biBody += '<button type="button" id="' + ggId + '_clear_grp" class="btn btn-sm btn-outline-secondary">Limpar</button>';
                    biBody += '<select id="' + ggId + '_add_grp" class="form-select form-select-sm" style="min-width:210px;width:auto;"></select>';
                    biBody += '</div></div>';
                    biBody += '<div id="' + ggId + '_qfilters" class="d-none flex-wrap align-items-center gap-2 mb-2"></div>';
                    biBody += '<div id="' + ggId + '_bulkbar" class="d-none"></div>';
                    biBody += '<div id="' + ggId + '_feedback" class="mb-2"></div>';
                    biBody += '<div id="' + ggId + '_host" class="table-responsive fwwebex-gg-host"></div>';
                    biBody += '<div id="' + ggId + '_pager" class="d-none flex-wrap align-items-center justify-content-between gap-2 mt-2 pt-2 border-top small"></div>';
                    biBody += '</div></div>';
                } else if (bi.tab === 'pivot') {
                    var pvId = bi.uid + '_pv';
                    var pv = bi.pivotCfg || buildPivotDefaults(bi.columns, biRows, bi.schema);
                    biBody += '<div class="d-flex flex-wrap align-items-end gap-2 mb-3">';
                    biBody += '<div><label class="form-label small mb-1">Linhas</label><select id="' + pvId + '_row" class="form-select form-select-sm">' +
                        pv.dimOptions.map(function (c) { return '<option value="' + esc(c) + '"' + (c === pv.rowField ? ' selected' : '') + '>' + esc(c) + '</option>'; }).join('') + '</select></div>';
                    biBody += '<div><label class="form-label small mb-1">Colunas</label><select id="' + pvId + '_col" class="form-select form-select-sm">' +
                        pv.dimOptions.map(function (c) { return '<option value="' + esc(c) + '"' + (c === pv.colField ? ' selected' : '') + '>' + esc(c) + '</option>'; }).join('') + '</select></div>';
                    biBody += '<div><label class="form-label small mb-1">Medida</label><select id="' + pvId + '_mea" class="form-select form-select-sm">' +
                        pv.metricOptions.map(function (c) { return '<option value="' + esc(c) + '"' + (c === pv.valueField ? ' selected' : '') + '>' + esc(c) + '</option>'; }).join('') + '</select></div>';
                    biBody += '<div><label class="form-label small mb-1">Agregacao</label><select id="' + pvId + '_agg" class="form-select form-select-sm">' +
                        ['SUM', 'COUNT', 'AVG', 'MIN', 'MAX'].map(function (a) { return '<option value="' + a + '"' + (a === pv.agg ? ' selected' : '') + '>' + a + '</option>'; }).join('') + '</select></div>';
                    biBody += '<button type="button" id="' + pvId + '_report" class="btn btn-sm btn-primary" title="Abrir no FWWebEx Report (Impressao, PDF, XLSX, CSV e Markdown)">Relatorio / Exportar</button>';
                    biBody += '</div>';
                    biBody += '<div id="' + pvId + '_feedback"></div>';
                    biBody += '<div id="' + pvId + '_host"></div>';
                } else if (bi.tab === 'context') {
                    var cx = bi.ctxCfg || detectContextualViews(bi.schema, biRows);
                    biBody += '<div class="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-3">';
                    biBody += '<div class="btn-group btn-group-sm">';
                    biBody += '<button type="button" class="btn ' + (bi.ctxMode === 'kanban' ? 'btn-primary' : 'btn-outline-secondary') + '" data-sdu-bi-ctx-mode="kanban">Kanban (Por Categoria/Status)</button>';
                    biBody += '<button type="button" class="btn ' + (bi.ctxMode === 'timeline' ? 'btn-primary' : 'btn-outline-secondary') + '" data-sdu-bi-ctx-mode="timeline"' + (cx.dateOptions.length ? '' : ' disabled') + '>Timeline (Cronologia por Data)</button>';
                    biBody += '</div>';
                    biBody += '<div class="d-flex flex-wrap align-items-center gap-2">';
                    if (bi.ctxMode === 'kanban') {
                        biBody += '<span class="small text-body-secondary">Coluna Kanban:</span><select class="form-select form-select-sm w-auto" data-sdu-bi-ctx-kanban>' +
                            cx.kanbanOptions.map(function (c) { return '<option value="' + esc(c) + '"' + (c === cx.kanbanField ? ' selected' : '') + '>' + esc(c) + '</option>'; }).join('') + '</select>';
                    } else if (cx.dateOptions.length) {
                        biBody += '<span class="small text-body-secondary">Coluna Data:</span><select class="form-select form-select-sm w-auto" data-sdu-bi-ctx-date>' +
                            cx.dateOptions.map(function (c) { return '<option value="' + esc(c) + '"' + (c === cx.dateField ? ' selected' : '') + '>' + esc(c) + '</option>'; }).join('') + '</select>';
                    }
                    biBody += '<button type="button" class="btn btn-sm btn-primary" data-sdu-bi-ctx-report title="Abrir no FWWebEx Report (Impressao, PDF, XLSX, CSV e Markdown)">Relatorio / Exportar</button>';
                    biBody += '</div></div>';

                    if (bi.ctxMode === 'kanban') {
                        var kField = cx.kanbanField;
                        var groups = {};
                        var order = [];
                        biRows.forEach(function (row) {
                            var key = String(row && row[kField] != null && String(row[kField]).trim() !== '' ? row[kField] : '(Vazio)').trim();
                            if (!groups[key]) { groups[key] = []; order.push(key); }
                            groups[key].push(row);
                        });
                        order.sort();
                        biBody += '<div class="fwwebex-dbsdu-bi-kanban">';
                        order.slice(0, 18).forEach(function (gKey) {
                            var items = groups[gKey];
                            var mSum = 0;
                            if (cx.metricField) {
                                items.forEach(function (it) {
                                    var n = parseBiNum(it[cx.metricField]);
                                    if (!isNaN(n)) mSum += n;
                                });
                            }
                            biBody += '<div class="fwwebex-dbsdu-bi-kanban-col">';
                            biBody += '<div class="fwwebex-dbsdu-bi-kanban-hdr"><span>' + esc(gKey) + '</span><span class="badge text-bg-primary">' + items.length + '</span></div>';
                            if (cx.metricField) {
                                biBody += '<div class="px-2 pt-1 small text-body-secondary">' + esc(cx.metricField) + ': <strong>' + esc(mSum.toLocaleString('pt-BR', { maximumFractionDigits: 2 })) + '</strong></div>';
                            }
                            biBody += '<div class="fwwebex-dbsdu-bi-kanban-cards">';
                            items.slice(0, 40).forEach(function (it) {
                                var tVal = cx.titleField && it[cx.titleField] != null ? String(it[cx.titleField]).trim() : '';
                                var sVal = cx.subField && it[cx.subField] != null ? String(it[cx.subField]).trim() : '';
                                var mVal = cx.metricField && it[cx.metricField] != null ? String(it[cx.metricField]).trim() : '';
                                biBody += '<div class="fwwebex-dbsdu-bi-kanban-card">';
                                biBody += '<div class="fw-semibold">' + esc(tVal || '(Registro)') + '</div>';
                                if (sVal) biBody += '<div class="small text-body-secondary">' + esc(cx.subField) + ': ' + esc(sVal) + '</div>';
                                if (mVal) biBody += '<div class="small mt-1"><span class="badge text-bg-secondary">' + esc(cx.metricField) + ': ' + esc(mVal) + '</span></div>';
                                biBody += '</div>';
                            });
                            if (items.length > 40) {
                                biBody += '<div class="small text-body-secondary text-center py-1">+ ' + (items.length - 40) + ' registros</div>';
                            }
                            biBody += '</div></div>';
                        });
                        biBody += '</div>';
                    } else {
                        var dField = cx.dateField;
                        var buckets = {};
                        var maxCnt = 1;
                        biRows.forEach(function (row) {
                            var iso = parseProtheusDate(row && row[dField]);
                            var ym = iso ? iso.slice(0, 7) : '(Sem data)';
                            if (!buckets[ym]) buckets[ym] = { count: 0, sum: 0 };
                            buckets[ym].count++;
                            if (buckets[ym].count > maxCnt) maxCnt = buckets[ym].count;
                            if (cx.metricField) {
                                var n = parseBiNum(row[cx.metricField]);
                                if (!isNaN(n)) buckets[ym].sum += n;
                            }
                        });
                        var ymKeys = Object.keys(buckets).sort();
                        biBody += '<div class="fwwebex-dbsdu-bi-timeline">';
                        ymKeys.forEach(function (ym) {
                            var b = buckets[ym];
                            var pct = Math.max(2, Math.round((b.count / maxCnt) * 100));
                            biBody += '<div class="fwwebex-dbsdu-bi-tl-row">';
                            biBody += '<strong class="font-monospace">' + esc(ym) + '</strong>';
                            biBody += '<div class="fwwebex-dbsdu-bi-tl-track"><div class="fwwebex-dbsdu-bi-tl-fill" style="width:' + pct + '%;"></div></div>';
                            biBody += '<div class="text-end"><strong>' + b.count + '</strong> reg.' + (cx.metricField ? ('<div class="small text-body-secondary">' + esc(b.sum.toLocaleString('pt-BR', { maximumFractionDigits: 2 })) + '</div>') : '') + '</div>';
                            biBody += '</div>';
                        });
                        biBody += '</div>';
                    }
                }

                var biFooter = '<span class="small text-body-secondary">Conector: <strong>' + esc(bi.connector) + '</strong> | ' + esc(biSub) + (bi.homolog ? ' | <strong class="text-warning">Modo Homologacao (Anonimizado)</strong>' : '') + '</span>';
                biFooter += '<button type="button" class="btn btn-sm btn-outline-secondary" data-sdu-bi-close>Fechar</button>';
                html += renderUnifiedModal({
                    maximized: !!bi.maximized,
                    maxWidth: '1240px',
                    dx: bi.dx,
                    dy: bi.dy,
                    modalAttr: 'data-sdu-drag-modal="bi"',
                    headerAttr: 'data-sdu-modal-drag="bi"',
                    expandAttr: 'data-sdu-bi-max',
                    closeAttr: 'data-sdu-bi-close',
                    titleHtml: '<h6 class="mb-0">BI Instantaneo - ' + esc(bi.title) + '</h6>',
                    bodyHtml: biBody,
                    footerHtml: biFooter
                });
            }
            host.innerHTML = html;
            bindEvents();
            mountBiModalWidgets();
            syncSidebarHeight();
        }

        function syncSidebarHeight() {
            if (!host || typeof host.querySelector !== 'function') return;
            var sb = host.querySelector('.fwwebex-dbsdu-sidebar');
            var mainCard = host.querySelector('.fwwebex-dbsdu-layout > .fwwebex-dbsdu-card');
            if (!sb || !mainCard) return;
            var isNarrow = (typeof global.innerWidth === 'number' && global.innerWidth <= 991);
            if (isNarrow || (sb.classList && sb.classList.contains('d-none'))) {
                sb.style.height = '';
                return;
            }
            var applyH = function () {
                if (!sb || !mainCard) return;
                sb.style.height = 'auto';
                var h = mainCard.offsetHeight || 0;
                if (h > 0) sb.style.height = h + 'px';
            };
            applyH();
            if (typeof global.requestAnimationFrame === 'function') {
                global.requestAnimationFrame(applyH);
            }
            if (typeof global.ResizeObserver === 'function' && !mainCard.__fwSduResizeObs) {
                try {
                    var ro = new global.ResizeObserver(function () {
                        if (typeof global.innerWidth === 'number' && global.innerWidth <= 991) {
                            sb.style.height = '';
                            return;
                        }
                        var nh = mainCard.offsetHeight || 0;
                        if (nh > 0) sb.style.height = nh + 'px';
                    });
                    ro.observe(mainCard);
                    mainCard.__fwSduResizeObs = ro;
                } catch (_roErr) {}
            }
        }

        function renderBiWizardListHtml(bi) {
            var bCfg = bi.biConfig || buildDefaultBiConfig(bi.schema, bi.realRows);
            var q = String(bi.wizardSearch || '').trim().toUpperCase();
            var step = Number(bi.wizardStep || 1);
            var pctBadge = function (pct) {
                var n = Number(pct || 0);
                var cls = n >= 70 ? 'is-high' : (n >= 20 ? 'is-mid' : 'is-low');
                return '<span class="fwwebex-bi-wiz-pct ' + cls + '">' + n + '%</span>';
            };
            var matchSearch = function (s) {
                if (!q) return true;
                return String(s.name || '').toUpperCase().indexOf(q) >= 0 ||
                    String(s.title || '').toUpperCase().indexOf(q) >= 0;
            };

            if (step === 1) {
                var mMap = {};
                (bCfg.metrics || []).forEach(function (m) { mMap[m.field] = m; });
                var list = bi.schema.filter(function (s) {
                    if (s.enabled === false) return false;
                    if (!bi.wizardShowAllMetrics && s.role !== 'metric' && !mMap[s.name]) return false;
                    return matchSearch(s);
                }).slice(0).sort(function (a, b) {
                    var aSel = mMap[a.name] ? 1 : 0;
                    var bSel = mMap[b.name] ? 1 : 0;
                    if (aSel !== bSel) return bSel - aSel;
                    return scoreBiMetric(b) - scoreBiMetric(a);
                });
                if (!list.length) {
                    return '<div class="p-3 small text-body-secondary">Nenhum campo numerico encontrado para o filtro informado. Marque "Exibir todos os campos" ou ajuste a busca.</div>';
                }
                var h1 = '<table class="table table-sm table-hover align-middle fwwebex-bi-wiz-table"><thead><tr><th style="width:42px;">KPI</th><th>Campo / Titulo SX3</th><th style="width:90px;">Preench.</th><th style="width:120px;">Agregacao</th><th style="width:105px;">Mascara</th><th>Exemplo</th></tr></thead><tbody>';
                list.forEach(function (s) {
                    var sel = mMap[s.name];
                    var aggVal = sel ? sel.agg : (s.agg || 'SUM');
                    var mkVal = sel ? sel.mask : (s.mask || suggestBiMask(s.name));
                    h1 += '<tr class="fwwebex-bi-wiz-row' + (sel ? ' is-selected' : '') + '">';
                    h1 += '<td><input type="checkbox" class="form-check-input" data-sdu-bi-wiz-m-en="' + esc(s.name) + '"' + (sel ? ' checked' : '') + '></td>';
                    h1 += '<td><div class="fwwebex-bi-wiz-fld">' + esc(s.name) + '</div>' + (s.title ? '<div class="fwwebex-bi-wiz-title">' + esc(s.title) + '</div>' : '') + '</td>';
                    h1 += '<td>' + pctBadge(s.nonEmptyPct) + '</td>';
                    h1 += '<td><select class="form-select form-select-sm" data-sdu-bi-wiz-m-agg="' + esc(s.name) + '">' +
                        ['SUM', 'AVG', 'MIN', 'MAX', 'COUNT'].map(function (a) {
                            return '<option value="' + a + '"' + (aggVal === a ? ' selected' : '') + '>' + a + '</option>';
                        }).join('') + '</select></td>';
                    h1 += '<td><select class="form-select form-select-sm" data-sdu-bi-wiz-m-mask="' + esc(s.name) + '">' +
                        [['R$', 'R$ (Moeda)'], ['N', 'Numero'], ['INT', 'Inteiro'], ['%', '% (Perc.)']].map(function (mk) {
                            return '<option value="' + mk[0] + '"' + (mkVal === mk[0] ? ' selected' : '') + '>' + mk[1] + '</option>';
                        }).join('') + '</select></td>';
                    h1 += '<td class="small text-body-secondary">' + esc(s.sample || '-') + '</td>';
                    h1 += '</tr>';
                });
                h1 += '</tbody></table>';
                return h1;
            }

            if (step === 2) {
                var dSet = {};
                (bCfg.dimensions || []).forEach(function (f) { dSet[f] = true; });
                var fSet = {};
                (bCfg.filters || []).forEach(function (f) { fSet[f] = true; });
                var list2 = bi.schema.filter(function (s) {
                    if (s.enabled === false) return false;
                    return matchSearch(s);
                }).slice(0).sort(function (a, b) {
                    var aSel = (dSet[a.name] || fSet[a.name]) ? 1 : 0;
                    var bSel = (dSet[b.name] || fSet[b.name]) ? 1 : 0;
                    if (aSel !== bSel) return bSel - aSel;
                    return scoreBiDim(b) - scoreBiDim(a);
                });
                if (!list2.length) {
                    return '<div class="p-3 small text-body-secondary">Nenhum campo encontrado para o filtro informado.</div>';
                }
                var h2 = '<table class="table table-sm table-hover align-middle fwwebex-bi-wiz-table"><thead><tr><th style="width:95px;">Graf./Grupo</th><th style="width:95px;">Filtro Top</th><th>Campo / Titulo SX3</th><th style="width:85px;">Distintos</th><th style="width:90px;">Preench.</th><th>Exemplo</th></tr></thead><tbody>';
                list2.forEach(function (s) {
                    var isD = !!dSet[s.name];
                    var isF = !!fSet[s.name];
                    h2 += '<tr class="fwwebex-bi-wiz-row' + ((isD || isF) ? ' is-selected' : '') + '">';
                    h2 += '<td><input type="checkbox" class="form-check-input" data-sdu-bi-wiz-d-en="' + esc(s.name) + '"' + (isD ? ' checked' : '') + '></td>';
                    h2 += '<td><input type="checkbox" class="form-check-input" data-sdu-bi-wiz-f-en="' + esc(s.name) + '"' + (isF ? ' checked' : '') + '></td>';
                    h2 += '<td><div class="fwwebex-bi-wiz-fld">' + esc(s.name) + '</div>' + (s.title ? '<div class="fwwebex-bi-wiz-title">' + esc(s.title) + '</div>' : '') + '</td>';
                    h2 += '<td><span class="badge text-bg-secondary">' + esc(s.distinctCount) + '</span></td>';
                    h2 += '<td>' + pctBadge(s.nonEmptyPct) + '</td>';
                    h2 += '<td class="small text-body-secondary">' + esc(s.sample || '-') + '</td>';
                    h2 += '</tr>';
                });
                h2 += '</tbody></table>';
                return h2;
            }

            // Step 3: Colunas do Detalhamento
            var cSet = {};
            (bCfg.detailCols || []).forEach(function (f) { cSet[f] = true; });
            var list3 = bi.schema.filter(function (s) {
                if (s.enabled === false) return false;
                return matchSearch(s);
            });
            if (!list3.length) {
                return '<div class="p-3 small text-body-secondary">Nenhuma coluna encontrada para o filtro informado.</div>';
            }
            var h3 = '<table class="table table-sm table-hover align-middle fwwebex-bi-wiz-table"><thead><tr><th style="width:52px;">Exibir</th><th>Campo / Titulo SX3</th><th style="width:85px;">Papel</th><th style="width:90px;">Preench.</th><th>Exemplo</th></tr></thead><tbody>';
            list3.forEach(function (s) {
                var isC = !!cSet[s.name];
                h3 += '<tr class="fwwebex-bi-wiz-row' + (isC ? ' is-selected' : '') + '">';
                h3 += '<td><input type="checkbox" class="form-check-input" data-sdu-bi-wiz-c-en="' + esc(s.name) + '"' + (isC ? ' checked' : '') + '></td>';
                h3 += '<td><div class="fwwebex-bi-wiz-fld">' + esc(s.name) + '</div>' + (s.title ? '<div class="fwwebex-bi-wiz-title">' + esc(s.title) + '</div>' : '') + '</td>';
                h3 += '<td><span class="badge text-bg-secondary">' + esc(s.role) + '</span></td>';
                h3 += '<td>' + pctBadge(s.nonEmptyPct) + '</td>';
                h3 += '<td class="small text-body-secondary">' + esc(s.sample || '-') + '</td>';
                h3 += '</tr>';
            });
            h3 += '</tbody></table>';
            return h3;
        }

        function renderBiWizard(bi) {
            var bCfg = bi.biConfig || buildDefaultBiConfig(bi.schema, bi.realRows);
            var step = Number(bi.wizardStep || 1);
            var mCnt = (bCfg.metrics || []).length;
            var dCnt = (bCfg.dimensions || []).length;
            var fCnt = (bCfg.filters || []).length;
            var cCnt = (bCfg.detailCols || []).length;

            var h = '<div class="fwwebex-bi-wiz">';
            h += '<div class="fwwebex-bi-wiz-head">';
            h += '<div><div class="fw-semibold">Assistente de Configuracao do BI - ' + esc(bi.title) + ' (' + bi.schema.length + ' campos)</div>';
            h += '<div class="small text-body-secondary">Escolha as metricas (KPIs), dimensoes/filtros e colunas de detalhamento antes de montar o painel.</div></div>';
            h += '<div class="d-flex flex-wrap gap-2">';
            h += '<button type="button" class="btn btn-sm btn-outline-secondary" data-sdu-bi-wiz-reset>Restaurar Sugestao</button>';
            h += '<button type="button" class="btn btn-sm btn-success fw-semibold" data-sdu-bi-wiz-apply>Montar BI Agora</button>';
            h += '</div></div>';

            h += '<div class="fwwebex-bi-wiz-steps">';
            h += '<button type="button" class="fwwebex-bi-wiz-step' + (step === 1 ? ' active' : '') + '" data-sdu-bi-wiz-step="1"><span class="fwwebex-bi-wiz-step-num">1</span>Metricas / Cards KPI <span class="badge text-bg-primary">' + mCnt + '</span></button>';
            h += '<button type="button" class="fwwebex-bi-wiz-step' + (step === 2 ? ' active' : '') + '" data-sdu-bi-wiz-step="2"><span class="fwwebex-bi-wiz-step-num">2</span>Dimensoes &amp; Filtros <span class="badge text-bg-primary">' + dCnt + ' / ' + fCnt + '</span></button>';
            h += '<button type="button" class="fwwebex-bi-wiz-step' + (step === 3 ? ' active' : '') + '" data-sdu-bi-wiz-step="3"><span class="fwwebex-bi-wiz-step-num">3</span>Detalhamento &amp; Preset <span class="badge text-bg-primary">' + cCnt + '</span></button>';
            h += '</div>';

            h += '<div class="fwwebex-bi-wiz-toolbar">';
            h += '<input type="search" class="form-control form-control-sm fwwebex-bi-wiz-search" data-sdu-bi-wiz-search value="' + esc(bi.wizardSearch || '') + '" placeholder="Buscar campo por nome (ex: RA_SALARIO) ou titulo SX3...">';
            h += '<div class="d-flex flex-wrap align-items-center gap-2 small">';
            if (step === 1) {
                h += '<label class="form-check-label d-inline-flex align-items-center gap-1"><input type="checkbox" class="form-check-input m-0" data-sdu-bi-wiz-count' + (bCfg.includeCountKpi !== false ? ' checked' : '') + '>Card "Total de Registros"</label>';
                h += '<label class="form-check-label d-inline-flex align-items-center gap-1"><input type="checkbox" class="form-check-input m-0" data-sdu-bi-wiz-all-m' + (bi.wizardShowAllMetrics ? ' checked' : '') + '>Exibir todos os campos</label>';
            } else if (step === 2) {
                h += '<span class="text-body-secondary">Dica: prefira dimensoes com 2 a 20 valores distintos e alto preenchimento.</span>';
            } else {
                h += '<button type="button" class="btn btn-sm btn-outline-secondary" data-sdu-bi-wiz-c-action="filled">Somente Preenchidas</button>';
                h += '<button type="button" class="btn btn-sm btn-outline-secondary" data-sdu-bi-wiz-c-action="all">Selecionar Todas</button>';
                h += '<button type="button" class="btn btn-sm btn-outline-secondary" data-sdu-bi-wiz-c-action="none">Limpar</button>';
            }
            h += '</div></div>';

            h += '<div class="fwwebex-bi-wiz-list" data-sdu-bi-wiz-list>' + renderBiWizardListHtml(bi) + '</div>';

            h += '<div class="fwwebex-bi-wiz-foot">';
            h += '<div class="d-flex flex-wrap align-items-center gap-2 small">';
            h += '<label class="form-check-label d-inline-flex align-items-center gap-1"><input type="checkbox" class="form-check-input m-0" data-sdu-bi-wiz-save-preset' + (bi.savePreset !== false ? ' checked' : '') + '>Salvar como preset para <strong>' + esc(bi.tableKey) + '</strong></label>';
            if (bi.hasSavedPreset) {
                h += '<button type="button" class="btn btn-sm btn-outline-danger py-0 px-2" data-sdu-bi-wiz-clear-preset>Remover Preset Salvo</button>';
            }
            h += '</div>';
            h += '<div class="d-flex flex-wrap gap-2">';
            if (step > 1) {
                h += '<button type="button" class="btn btn-sm btn-outline-secondary" data-sdu-bi-wiz-prev>Passo Anterior</button>';
            }
            if (step < 3) {
                h += '<button type="button" class="btn btn-sm btn-outline-primary" data-sdu-bi-wiz-next>Proximo Passo</button>';
            }
            h += '<button type="button" class="btn btn-sm btn-success fw-semibold" data-sdu-bi-wiz-apply>Montar BI Agora</button>';
            h += '</div></div></div>';
            return h;
        }

        function mountBiModalWidgets() {
            var bi = state.biModal;
            if (!bi || bi.wizardOpen) return;
            var biRows = (bi.homolog && Array.isArray(bi.homologRows)) ? bi.homologRows : bi.realRows;
            if (bi.tab === 'dashboard') {
                var dashId = bi.uid + '_dash';
                var dashRoot = typeof document !== 'undefined' ? document.getElementById(dashId) : null;
                if (dashRoot) dashRoot.__dashMounted = false;
                if (root.Dashboard && typeof root.Dashboard.mount === 'function' && root.DataStudio && typeof root.DataStudio.buildDashboardConfig === 'function') {
                    var dCfg = root.DataStudio.buildDashboardConfig({
                        id: dashId,
                        title: bi.title + (bi.homolog ? ' (Homologacao)' : ''),
                        columns: bi.colNames,
                        rows: biRows,
                        schema: bi.schema,
                        biConfig: bi.biConfig,
                        homolog: bi.homolog
                    });
                    root.Dashboard.mount(dCfg);
                }
            } else if (bi.tab === 'groupgrid') {
                var ggId = bi.uid + '_gg';
                if (root.GroupGrid && typeof root.GroupGrid.mount === 'function') {
                    var ggCfg = buildGroupGridConfig(ggId, bi.title, biRows.length + ' registros', bi.columns, biRows, bi.schema, bi.biConfig);
                    root.GroupGrid.mount(ggCfg);
                }
            } else if (bi.tab === 'pivot') {
                var pvId = bi.uid + '_pv';
                if (root.Pivot && typeof root.Pivot.mount === 'function') {
                    var pv = bi.pivotCfg || buildPivotDefaults(bi.columns, biRows, bi.schema, bi.biConfig);
                    root.Pivot.mount({
                        id: pvId,
                        title: bi.title,
                        rowField: pv.rowField,
                        colField: pv.colField,
                        valueField: pv.valueField,
                        agg: pv.agg,
                        measureMask: pv.measureMask,
                        data: biRows
                    });
                }
            }
        }

        function bindEvents() {
            function openServerFileBrowser(dir) {
                if (!root.FileBrowser || typeof root.FileBrowser.open !== 'function') {
                    setNotice('error', 'Componente FWWebEx.FileBrowser nao carregado.');
                    render();
                    return;
                }
                root.FileBrowser.open({
                    title: 'Abrir Arquivo no Servidor (' + state.connector + ')',
                    subtitle: 'Navegue a partir de [SERVIDOR]\\ para selecionar um arquivo',
                    initialDir: dir || '\\',
                    filter: 'DATABASE',
                    mode: 'split',
                    selectedFile: state.sqliteFile || '',
                    allowDefaultAction: state.connector === 'SQLITE_SYS' && !!state.sqliteFile,
                    defaultActionLabel: 'Usar system.db padrao',
                    fetchDir: function (targetDir, mask) {
                        return sendAction('LIST_SERVER_FILES', { dir: targetDir || '\\', filter: mask || 'DATABASE' });
                    },
                    onSelect: function (fPath) {
                        var activeSqliteConn = state.connector;
                        sendAction('SET_SQLITE_FILE', { sqliteFile: fPath }).then(function () {
                            state.sqliteFile = fPath;
                            setNotice('success', 'Arquivo SQLite aberto: ' + fPath);
                            var exists = state.tables.some(function (it) { return it && it.table === fPath; });
                            if (!exists) {
                                var base = fPath.split(/[\\/]/).pop() || fPath;
                                state.tables.unshift({ alias: base.slice(0, 3).toUpperCase(), table: fPath, desc: activeSqliteConn + ' | ' + base, source: activeSqliteConn, sqliteFile: fPath });
                            }
                            openTable(fPath, true, activeSqliteConn, fPath);
                        });
                    },
                    onDefaultAction: function () {
                        sendAction('SET_SQLITE_FILE', { sqliteFile: '' }).then(function () {
                            state.sqliteFile = '';
                            setNotice('info', 'SQLITE_SYS apontado para system.db padrao.');
                            sendAction('LIST_TABLES', { search: state.tableSearch, limit: state.tablePageSize, offset: 0, loadAll: false }).then(function (tb) {
                                if (tb.ok && Array.isArray(tb.tables)) {
                                    applyTableListResponse(tb, { append: false });
                                }
                                render();
                            });
                        });
                    }
                });
            }

            var selHbTo = host.querySelector('[data-sdu-hb-timeout]');
            if (selHbTo) selHbTo.addEventListener('change', function () {
                var nextMs = Number(selHbTo.value || 120000);
                if (nextMs < 5000) nextMs = 5000;
                if (nextMs > 1800000) nextMs = 1800000;
                state.hbBridgeTimeoutMs = nextMs;
                try {
                    if (typeof global.localStorage !== 'undefined') {
                        global.localStorage.setItem('fwwebex_dbsdu_hb_timeout', String(nextMs));
                    }
                } catch (_e) {}
                sendAction('SET_HB_TIMEOUT', { hbBridgeTimeoutMs: nextMs }).then(function (st) {
                    if (st && st.hbBridgeTimeoutMs) state.hbBridgeTimeoutMs = Number(st.hbBridgeTimeoutMs);
                    dispatchToastAndCenter('Timeout hb.Bridge ajustado para ' + Math.round(state.hbBridgeTimeoutMs / 1000) + 's.', 'info', { toast: true });
                    render();
                });
            });

            var selConn = host.querySelector('[data-sdu-connector]');
            if (selConn) selConn.addEventListener('change', function () {
                var wsTarget = selConn.getAttribute('data-sdu-ws-connector') || state.activeWorkspace;
                var chosenConn = String(selConn.value || '');
                if (wsTarget === 'files') {
                    state.fileConnector = chosenConn;
                    try { if (typeof global.localStorage !== 'undefined') global.localStorage.setItem('fwwebex_dbsdu_file_connector', chosenConn); } catch (_e) {}
                } else if (wsTarget === 'sql') {
                    state.sqlConnector = chosenConn;
                    try { if (typeof global.localStorage !== 'undefined') global.localStorage.setItem('fwwebex_dbsdu_sql_connector', chosenConn); } catch (_e) {}
                } else {
                    state.topConnector = chosenConn;
                    state.sx2Connector = chosenConn;
                    try { if (typeof global.localStorage !== 'undefined') global.localStorage.setItem('fwwebex_dbsdu_top_connector', chosenConn); } catch (_e) {}
                }
                sendAction('SET_CONNECTOR', { connector: chosenConn }).then(function (st) {
                    if (st && st.ok && st.connector) state.connector = st.connector;
                    else state.connector = chosenConn;
                    var wsName = wsTarget === 'sql' ? 'Console SQL' : (wsTarget === 'files' ? 'Files' : 'TOP_FILES');
                    setNotice('info', 'Conector de ' + wsName + ': ' + state.connector);
                    if (wsTarget === 'files' && state.connector === 'SQLITE' && !state.sqliteFile) {
                        openServerFileBrowser('\\');
                        return;
                    }
                    if (wsTarget === 'topfiles' && state.connector === 'TOPCONN') {
                        sendAction('LIST_TABLES', { search: state.tableSearch, limit: state.tablePageSize, offset: 0, loadAll: false }).then(function (tb) {
                            if (tb.ok && Array.isArray(tb.tables)) {
                                applyTableListResponse(tb, { append: false });
                            }
                            render();
                        });
                    } else {
                        render();
                    }
                });
            });

            host.querySelectorAll('[data-sdu-sqlite-browse]').forEach(function (btn) {
                btn.addEventListener('click', function () {
                    openServerFileBrowser('\\');
                });
            });

            var btnWrite = host.querySelector('[data-sdu-toggle-write]');
            if (btnWrite) btnWrite.addEventListener('click', function () {
                var scope = btnWrite.getAttribute('data-sdu-write-scope') || (state.activeWorkspace === 'sql' ? 'sql' : 'table');
                var curTabW = activeTabObj();
                var wsScope = scope === 'sql' ? 'sql' : (curTabW && isFileTab(curTabW) ? 'files' : 'topfiles');
                var curVal = scope === 'sql' ? !!state.sqlAllowWrite : (curTabW ? !!curTabW.allowWrite : !!state.defaultAllowWrite);
                var next = !curVal;
                if (next && !canWriteWorkspace(wsScope)) {
                    setNotice('warning', 'Modo de manutencao bloqueado pela politica de permissoes.');
                    render();
                    return;
                }
                sendAction('SET_ALLOW_WRITE', { allowWrite: next }).then(function (st) {
                    var eff = !!(st && st.ok ? st.allowWrite : next);
                    state.allowWrite = eff;
                    if (scope === 'sql') {
                        state.sqlAllowWrite = eff;
                        setNotice(eff ? 'warning' : 'info', eff ? 'Console SQL destravado para DML/DDL (auditoria ativa).' : 'Console SQL em modo Somente Leitura.');
                    } else if (curTabW) {
                        curTabW.allowWrite = eff;
                        setNotice(eff ? 'warning' : 'info', eff ? ('Modo Manutencao destravado somente para ' + curTabW.table + ' (auditoria ativa).') : ('Tabela ' + curTabW.table + ' em modo Somente Leitura.'));
                    }
                    render();
                });
            });

            host.querySelectorAll('[data-sdu-export-target]').forEach(function (btn) {
                btn.addEventListener('click', function () {
                    state.exportTarget = state.exportTarget === 'server' ? 'local' : 'server';
                    render();
                });
            });
            host.querySelectorAll('[data-sdu-export]').forEach(function (btn) {
                btn.addEventListener('click', function () { exportData(btn.getAttribute('data-sdu-export')); });
            });
            host.querySelectorAll('[data-sdu-bi-open]').forEach(function (btn) {
                btn.addEventListener('click', function () { openBiModal(btn.getAttribute('data-sdu-bi-open') || 'dashboard'); });
            });
            host.querySelectorAll('[data-sdu-etl-import]').forEach(function (btn) {
                btn.addEventListener('click', function () {
                    var tab = activeTabObj();
                    if (!tab || !root.DBStudioETL) return;
                    root.DBStudioETL.openImportModal({
                        table: tab.name,
                        connector: tab.connector || state.connector,
                        sqliteFile: tab.sqliteFile || state.sqliteFile || '',
                        metaFields: tab.metaFields || [],
                        rows: tab.rows || [],
                        allowWrite: !!(tab.allowWrite != null ? tab.allowWrite : state.allowWrite),
                        sendAction: sendAction,
                        exportServerDir: state.exportServerDir,
                        onImported: function () { openTable(tab.name, true, tab.connector, tab.sqliteFile); }
                    });
                });
            });
            host.querySelectorAll('[data-sdu-etl-diff]').forEach(function (btn) {
                btn.addEventListener('click', function () {
                    var tab = activeTabObj();
                    if (!tab || !root.DBStudioETL) return;
                    var others = (state.openTabs || []).filter(function (t) { return t && t.id !== tab.id; });
                    root.DBStudioETL.openDiffModal({
                        leftTab: tab,
                        otherTabs: others,
                        onOpenSql: function (sqlText) {
                            state.sqlText = sqlText;
                            state.activeWorkspace = 'sql';
                            state.activeMainTab = 'sql';
                            render();
                        }
                    });
                });
            });
            host.querySelectorAll('[data-sdu-etl-zip]').forEach(function (btn) {
                btn.addEventListener('click', function () {
                    if (!root.DBStudioETL) return;
                    root.DBStudioETL.openBatchZipModal({
                        tabs: state.openTabs || [],
                        sendAction: sendAction,
                        exportServerDir: state.exportServerDir,
                        onExportDirChange: function (d) { if (d) state.exportServerDir = d; }
                    });
                });
            });
            function buildDevContext() {
                var tab = activeTabObj();
                var isSqlWs = (state.activeWorkspace === 'sql');
                var sqlRes = (isSqlWs && state.sqlResults && state.sqlResults[state.activeSqlResultIdx || 0]) || null;
                if (isSqlWs) {
                    return {
                        table: 'SQL_RESULT',
                        alias: 'QRY',
                        sqlText: state.sqlText || '',
                        sendAction: sendAction,
                        columns: sqlRes && Array.isArray(sqlRes.columns) ? sqlRes.columns : [],
                        rows: sqlRes && Array.isArray(sqlRes.rows) ? sqlRes.rows : []
                    };
                }
                return {
                    table: tab ? (tab.table || tab.name || '') : '',
                    alias: tab ? (tab.alias || tab.table || tab.name || '') : '',
                    connector: tab ? (tab.connector || state.connector) : state.connector,
                    orderBy: tab ? (tab.orderBy || '') : '',
                    activeIndexOrder: tab ? (tab.activeIndexOrder || '') : '',
                    activeIndexKey: tab ? (tab.activeIndexKey || '') : '',
                    sendAction: sendAction,
                    metaFields: tab && Array.isArray(tab.metaFields) ? tab.metaFields : [],
                    columns: tab && Array.isArray(tab.columns) ? tab.columns : [],
                    rows: tab && Array.isArray(tab.rows) ? tab.rows : []
                };
            }

            function openDevCommandPalette() {
                if (!root.DBStudioDev) return;
                var cmds = [];
                var tab = activeTabObj();
                cmds.push({
                    category: 'Dev',
                    label: 'Gerador de Codigo AdvPL / TL++',
                    detail: tab ? tab.name : 'Console SQL',
                    keywords: 'beginsql preparedstatement tcgenqry browse formview report codigo',
                    action: function () { root.DBStudioDev.openCodeGenModal(buildDevContext()); }
                });
                if (root.RpoCompiler && typeof root.RpoCompiler.openIncludesModal === 'function') {
                    cmds.push({
                        category: 'Dev',
                        label: 'Includes do Servidor (Runtime Compiler)',
                        detail: 'Upload .ZIP / .ch / .th',
                        keywords: 'includes rpo compilar runtime ch th zip servidor',
                        action: function () { root.RpoCompiler.openIncludesModal({ sendAction: sendAction }); }
                    });
                }
                if (tab) {
                    cmds.push({
                        category: 'Dev',
                        label: 'Gerador de JOINs (SX9)',
                        detail: tab.name,
                        keywords: 'sx9 join relacionamento inner left sql',
                        action: function () {
                            var ctx = buildDevContext();
                            root.DBStudioDev.openJoinBuilderModal({
                                table: ctx.table,
                                alias: ctx.alias,
                                connector: ctx.connector,
                                orderBy: ctx.orderBy,
                                activeIndexOrder: ctx.activeIndexOrder,
                                activeIndexKey: ctx.activeIndexKey,
                                metaFields: ctx.metaFields,
                                tables: (state.tableCatalogCache && state.tableCatalogCache.length) ? state.tableCatalogCache : (state.tables || []),
                                sendAction: sendAction,
                                onOpenSql: function (sqlText) {
                                    state.sqlText = sqlText;
                                    state.activeWorkspace = 'sql';
                                    state.activeMainTab = 'sql';
                                    render();
                                }
                            });
                        }
                    });
                }
                cmds.push({
                    category: 'Dev',
                    label: 'Queries Favoritas (:PARAM)',
                    detail: 'WebExStateStore',
                    keywords: 'favoritas query param sql salvar executar',
                    action: function () {
                        root.DBStudioDev.openFavoritesModal({
                            currentSql: state.sqlText || '',
                            sendAction: sendAction,
                            onLoadSql: function (sqlText) {
                                state.sqlText = sqlText;
                                state.activeWorkspace = 'sql';
                                state.activeMainTab = 'sql';
                                render();
                            },
                            onRunSql: function (resolvedSql) {
                                state.sqlText = resolvedSql;
                                state.activeWorkspace = 'sql';
                                state.activeMainTab = 'sql';
                                render();
                                runSql();
                            }
                        });
                    }
                });
                if (root.DBStudioGov) {
                    cmds.push({
                        category: 'Governanca',
                        label: 'Auditoria JSONL & Rollback Assistido',
                        detail: 'Trilha de auditoria do servidor',
                        keywords: 'auditoria jsonl rollback log governanca',
                        action: function () { openGovAuditModal(); }
                    });
                    if (tab) {
                        cmds.push({
                            category: 'Governanca',
                            label: 'Navegar SX9 (Pai -> Filho)',
                            detail: tab.table || tab.name,
                            keywords: 'sx9 pai filho navegar drilldown relacionamento',
                            action: function () { openGovSx9Modal(-1); }
                        });
                        cmds.push({
                            category: 'Governanca',
                            label: 'Filtros Avancados / Complementar (WHERE)',
                            detail: tab.table || tab.name,
                            keywords: 'filtro where complementar avancado sx9 filho expr',
                            action: function () { openGovFilterModal(); }
                        });
                        cmds.push({
                            category: 'Governanca',
                            label: 'Data Profiling por Coluna',
                            detail: tab.table || tab.name,
                            keywords: 'profiling estatistica distintos nulos top10 coluna',
                            action: function () { openGovProfilingModal(); }
                        });
                    }
                }
                cmds.push({
                    category: 'Workspace',
                    label: 'Abrir Console SQL',
                    keywords: 'sql console query',
                    action: function () { state.activeWorkspace = 'sql'; state.activeMainTab = 'sql'; render(); }
                });
                if (canPerm('tools.bi', true)) {
                    cmds.push({
                        category: 'BI',
                        label: 'Abrir Auto-Dashboard (BI)',
                        keywords: 'dashboard bi grafico kpi',
                        action: function () { openBiModal('dashboard'); }
                    });
                }
                (state.openTabs || []).forEach(function (t) {
                    if (!t) return;
                    cmds.push({
                        category: 'Aba Aberta',
                        label: t.name || t.table,
                        detail: t.connector || '',
                        keywords: 'aba tab ' + (t.table || ''),
                        action: function () {
                            state.activeWorkspace = isFileTab(t) ? 'files' : 'topfiles';
                            state.activeTabId = t.id;
                            render();
                        }
                    });
                });
                var cat = (state.tableCatalogCache && state.tableCatalogCache.length) ? state.tableCatalogCache : (state.tables || []);
                cat.slice(0, 80).forEach(function (tb) {
                    var nm = typeof tb === 'string' ? tb : (tb && (tb.table || tb.alias));
                    if (!nm) return;
                    cmds.push({
                        category: 'Tabela',
                        label: nm,
                        detail: (tb && tb.description) || '',
                        keywords: 'tabela sx2 ' + nm,
                        action: function () { openTableFromSidebar(nm); }
                    });
                });
                if (cfg && cfg.isSuperAdmin === true && root.AccessAdmin && typeof root.AccessAdmin.openAccessAdminModal === 'function') {
                    cmds.push({
                        category: 'Admin',
                        label: 'Controle de Acesso & Permissoes (Admin)',
                        detail: 'Usuarios, Grupos Protheus e Simulador RBAC',
                        keywords: 'admin acesso rbac permissoes usuarios grupos 000000',
                        action: openAccessAdminModal
                    });
                }
                root.DBStudioDev.openCommandPalette({ commands: cmds });
            }

            function openAccessAdminModal() {
                if (!(cfg && cfg.isSuperAdmin === true && root.AccessAdmin && typeof root.AccessAdmin.openAccessAdminModal === 'function')) return;
                root.AccessAdmin.openAccessAdminModal({
                    sendAction: sendAction,
                    rawSendAction: sendAction,
                    tables: (state.tableCatalogCache && state.tableCatalogCache.length) ? state.tableCatalogCache : (state.tables || []),
                    appKey: 'dbStudio',
                    currentUserId: cfg.currentUserId || '000000',
                    title: 'Controle de Acesso & Permissoes - WebExDBStudio'
                });
            }

            host.querySelectorAll('[data-sdu-acl-admin]').forEach(function (btn) {
                btn.addEventListener('click', function () {
                    openAccessAdminModal();
                });
            });

            function openGovAuditModal() {
                if (!root.DBStudioGov) return;
                var tab = activeTabObj();
                root.DBStudioGov.openAuditModal({
                    currentTable: tab ? (tab.table || tab.name || '') : '',
                    sendAction: sendAction,
                    onOpenSql: function (sqlText) {
                        state.sqlText = sqlText;
                        state.activeWorkspace = 'sql';
                        state.activeMainTab = 'sql';
                        render();
                    }
                });
            }

            function openGovSx9Modal(rowIdx) {
                if (!root.DBStudioGov) return;
                var tab = activeTabObj();
                if (!tab) return;
                var idx = typeof rowIdx === 'number' && rowIdx >= 0 ? rowIdx : (tab.activeRowIdx || 0);
                var row = (Array.isArray(tab.rows) && tab.rows[idx]) ? tab.rows[idx] : {};
                root.DBStudioGov.openSx9NavigateModal({
                    table: tab.table || tab.name || '',
                    alias: tab.alias || tab.table || tab.name || '',
                    connector: tab.connector || state.connector,
                    row: row,
                    rowIndex: idx,
                    sendAction: sendAction,
                    onOpenTableWithWhere: function (targetTable, whereClause, linkMeta) {
                        if (!targetTable) return;
                        var openOpts = { where: whereClause || '' };
                        if (linkMeta && linkMeta.autoSync && linkMeta.rel) {
                            var existingChild = findTab(targetTable);
                            var prevExtraWhere = (existingChild && existingChild.parentLink && existingChild.parentLink.parentTable === (linkMeta.parentTable || tab.table)) ? (existingChild.parentLink.extraWhere || '') : '';
                            var prevExtraNodes = (existingChild && existingChild.parentLink && existingChild.parentLink.parentTable === (linkMeta.parentTable || tab.table)) ? (existingChild.parentLink.extraNodes || []) : [];
                            var baseW = whereClause || '';
                            if (prevExtraWhere && typeof root.DBStudioGov.combineWhereClauses === 'function') {
                                openOpts.where = root.DBStudioGov.combineWhereClauses(baseW, prevExtraWhere);
                            }
                            openOpts.parentLink = {
                                parentTable: linkMeta.parentTable || tab.table,
                                parentAlias: linkMeta.parentAlias || tab.alias || tab.table,
                                rel: linkMeta.rel,
                                baseWhere: baseW,
                                extraWhere: prevExtraWhere,
                                extraNodes: prevExtraNodes,
                                active: true,
                                dirty: false
                            };
                        }
                        openTable(targetTable, true, 'TOPCONN', '', openOpts);
                    },
                    onOpenSql: function (sqlText) {
                        state.sqlText = sqlText;
                        state.activeWorkspace = 'sql';
                        state.activeMainTab = 'sql';
                        render();
                    }
                });
            }

            function openGovProfilingModal(colName) {
                if (!root.DBStudioGov) return;
                var tab = activeTabObj();
                if (!tab) return;
                root.DBStudioGov.openDataProfilingModal({
                    table: tab.table || tab.name || '',
                    connector: tab.connector || state.connector,
                    sqliteFile: tab.sqliteFile || '',
                    where: tab.where || '',
                    delMode: tab.delMode || 'ACTIVE',
                    columns: tab.columns || [],
                    metaFields: tab.metaFields || [],
                    rows: tab.rows || [],
                    initialColumn: colName || '',
                    sendAction: sendAction,
                    onApplyWhere: function (whereClause) {
                        tab.where = whereClause || '';
                        tab.page = 1;
                        openTable(tab.table, true, tab.connector, tab.sqliteFile, { where: tab.where });
                    },
                    onOpenSql: function (sqlText) {
                        state.sqlText = sqlText;
                        state.activeWorkspace = 'sql';
                        state.activeMainTab = 'sql';
                        render();
                    }
                });
            }

            function openGovFilterModal() {
                if (!root.DBStudioGov || typeof root.DBStudioGov.openFilterBuilderModal !== 'function') return;
                var tab = activeTabObj();
                if (!tab) return;
                var pl = tab.parentLink || null;
                var isLinked = !!(pl && pl.parentTable);
                var baseW = isLinked ? (pl.baseWhere != null ? pl.baseWhere : tab.where) : '';
                var initNodes = isLinked ? (pl.extraNodes || []) : (tab.filterNodes || []);
                root.DBStudioGov.openFilterBuilderModal({
                    table: tab.table || tab.name || '',
                    parentTable: isLinked ? pl.parentTable : '',
                    baseWhere: baseW,
                    metaFields: tab.metaFields || [],
                    columns: tab.columns || [],
                    initialNodes: initNodes,
                    loadPresets: function () {
                        return sendAction('LOAD_FILTERS', {}).then(function (res) {
                            var st = (res && (res.state || res.data || res.value)) || {};
                            return Array.isArray(st.items) ? st.items : [];
                        });
                    },
                    savePresets: function (items) {
                        return sendAction('SAVE_FILTERS', { state: { items: Array.isArray(items) ? items : [] } });
                    },
                    onApply: function (res) {
                        if (!res) return;
                        if (isLinked) {
                            pl.extraWhere = res.extraWhere || '';
                            pl.extraNodes = res.nodes || [];
                            pl.dirty = false;
                            tab.where = res.combinedWhere || baseW;
                        } else {
                            tab.filterNodes = res.nodes || [];
                            tab.where = res.combinedWhere || '';
                        }
                        tab.page = 1;
                        openTable(tab.table, true, tab.connector, tab.sqliteFile, { where: tab.where });
                    }
                });
            }

            host.querySelectorAll('[data-sdu-gov-filter]').forEach(function (btn) {
                btn.addEventListener('click', function () { openGovFilterModal(); });
            });
            host.querySelectorAll('[data-sdu-gov-audit]').forEach(function (btn) {
                btn.addEventListener('click', function () { openGovAuditModal(); });
            });
            host.querySelectorAll('[data-sdu-gov-sx9]').forEach(function (btn) {
                btn.addEventListener('click', function () { openGovSx9Modal(-1); });
            });
            host.querySelectorAll('[data-sdu-gov-profile]').forEach(function (btn) {
                btn.addEventListener('click', function () { openGovProfilingModal(''); });
            });
            host.querySelectorAll('[data-sdu-row-sx9]').forEach(function (btn) {
                btn.addEventListener('click', function () {
                    var idx = Number(btn.getAttribute('data-sdu-row-sx9'));
                    openGovSx9Modal(isNaN(idx) ? 0 : idx);
                });
            });

            host.querySelectorAll('[data-sdu-dev-codegen]').forEach(function (btn) {
                btn.addEventListener('click', function () {
                    if (!root.DBStudioDev) return;
                    root.DBStudioDev.openCodeGenModal(buildDevContext());
                });
            });
            host.querySelectorAll('[data-sdu-dev-dml]').forEach(function (btn) {
                btn.addEventListener('click', function () {
                    if (!root.DBStudioDev) return;
                    var ctx = buildDevContext();
                    ctx.initialTemplate = 'insert';
                    root.DBStudioDev.openCodeGenModal(ctx);
                });
            });
            host.querySelectorAll('[data-sdu-dev-sx9]').forEach(function (btn) {
                btn.addEventListener('click', function () {
                    if (!root.DBStudioDev) return;
                    var ctx = buildDevContext();
                    root.DBStudioDev.openJoinBuilderModal({
                        table: ctx.table,
                        alias: ctx.alias,
                        connector: ctx.connector,
                        orderBy: ctx.orderBy,
                        activeIndexOrder: ctx.activeIndexOrder,
                        activeIndexKey: ctx.activeIndexKey,
                        metaFields: ctx.metaFields,
                        tables: (state.tableCatalogCache && state.tableCatalogCache.length) ? state.tableCatalogCache : (state.tables || []),
                        sendAction: sendAction,
                        onOpenSql: function (sqlText) {
                            state.sqlText = sqlText;
                            state.activeWorkspace = 'sql';
                            state.activeMainTab = 'sql';
                            render();
                        }
                    });
                });
            });
            host.querySelectorAll('[data-sdu-dev-favs]').forEach(function (btn) {
                btn.addEventListener('click', function () {
                    if (!root.DBStudioDev) return;
                    root.DBStudioDev.openFavoritesModal({
                        currentSql: state.sqlText || '',
                        sendAction: sendAction,
                        onLoadSql: function (sqlText) {
                            state.sqlText = sqlText;
                            state.activeWorkspace = 'sql';
                            state.activeMainTab = 'sql';
                            render();
                        },
                        onRunSql: function (resolvedSql) {
                            state.sqlText = resolvedSql;
                            state.activeWorkspace = 'sql';
                            state.activeMainTab = 'sql';
                            render();
                            runSql();
                        }
                    });
                });
            });
            host.querySelectorAll('[data-sdu-dev-cmd]').forEach(function (btn) {
                btn.addEventListener('click', function () { openDevCommandPalette(); });
            });
            if (state.biModal) {
                var btnBiClose = host.querySelectorAll('[data-sdu-bi-close]');
                btnBiClose.forEach(function (b) {
                    b.addEventListener('click', function () { state.biModal = null; render(); });
                });
                var btnBiMax = host.querySelector('[data-sdu-bi-max]');
                if (btnBiMax) btnBiMax.addEventListener('click', function () {
                    state.biModal.maximized = !state.biModal.maximized;
                    if (state.biModal.maximized) { state.biModal.dx = 0; state.biModal.dy = 0; }
                    render();
                });
                host.querySelectorAll('[data-sdu-bi-tab]').forEach(function (b) {
                    b.addEventListener('click', function () {
                        state.biModal.tab = b.getAttribute('data-sdu-bi-tab') || 'dashboard';
                        if (state.biModal.wizardOpen) state.biModal.wizardOpen = false;
                        render();
                    });
                });
                var btnBiWizToggle = host.querySelector('[data-sdu-bi-wizard-toggle]');
                if (btnBiWizToggle) btnBiWizToggle.addEventListener('click', function () {
                    state.biModal.wizardOpen = !state.biModal.wizardOpen;
                    if (state.biModal.wizardOpen) state.biModal.showSchema = false;
                    render();
                });

                function bindBiWizardListEvents(listRoot) {
                    if (!listRoot || !state.biModal) return;
                    var bCfg = state.biModal.biConfig;
                    if (!bCfg) return;
                    var schemaMap = {};
                    state.biModal.schema.forEach(function (s) { schemaMap[s.name] = s; });

                    listRoot.querySelectorAll('[data-sdu-bi-wiz-m-en]').forEach(function (el) {
                        el.addEventListener('change', function () {
                            var fname = el.getAttribute('data-sdu-bi-wiz-m-en');
                            var idx = bCfg.metrics.findIndex(function (m) { return m.field === fname; });
                            if (el.checked) {
                                if (idx < 0) {
                                    var sc = schemaMap[fname] || {};
                                    var aggSel = listRoot.querySelector('[data-sdu-bi-wiz-m-agg="' + fname + '"]');
                                    var mkSel = listRoot.querySelector('[data-sdu-bi-wiz-m-mask="' + fname + '"]');
                                    bCfg.metrics.push({
                                        field: fname,
                                        agg: (aggSel && aggSel.value) || sc.agg || 'SUM',
                                        mask: (mkSel && mkSel.value) || sc.mask || suggestBiMask(fname)
                                    });
                                }
                            } else if (idx >= 0) {
                                bCfg.metrics.splice(idx, 1);
                            }
                            var row = el.closest('tr');
                            if (row) row.classList.toggle('is-selected', !!el.checked);
                            var badge = host.querySelector('[data-sdu-bi-wiz-step="1"] .badge');
                            if (badge) badge.textContent = String(bCfg.metrics.length);
                        });
                    });
                    listRoot.querySelectorAll('[data-sdu-bi-wiz-m-agg]').forEach(function (el) {
                        el.addEventListener('change', function () {
                            var fname = el.getAttribute('data-sdu-bi-wiz-m-agg');
                            var item = bCfg.metrics.find(function (m) { return m.field === fname; });
                            if (item) item.agg = el.value;
                        });
                    });
                    listRoot.querySelectorAll('[data-sdu-bi-wiz-m-mask]').forEach(function (el) {
                        el.addEventListener('change', function () {
                            var fname = el.getAttribute('data-sdu-bi-wiz-m-mask');
                            var item = bCfg.metrics.find(function (m) { return m.field === fname; });
                            if (item) item.mask = el.value;
                        });
                    });
                    listRoot.querySelectorAll('[data-sdu-bi-wiz-d-en]').forEach(function (el) {
                        el.addEventListener('change', function () {
                            var fname = el.getAttribute('data-sdu-bi-wiz-d-en');
                            var idx = bCfg.dimensions.indexOf(fname);
                            if (el.checked && idx < 0) bCfg.dimensions.push(fname);
                            else if (!el.checked && idx >= 0) bCfg.dimensions.splice(idx, 1);
                            var row = el.closest('tr');
                            if (row) row.classList.toggle('is-selected', bCfg.dimensions.indexOf(fname) >= 0 || bCfg.filters.indexOf(fname) >= 0);
                            var badge = host.querySelector('[data-sdu-bi-wiz-step="2"] .badge');
                            if (badge) badge.textContent = bCfg.dimensions.length + ' / ' + bCfg.filters.length;
                        });
                    });
                    listRoot.querySelectorAll('[data-sdu-bi-wiz-f-en]').forEach(function (el) {
                        el.addEventListener('change', function () {
                            var fname = el.getAttribute('data-sdu-bi-wiz-f-en');
                            var idx = bCfg.filters.indexOf(fname);
                            if (el.checked && idx < 0) bCfg.filters.push(fname);
                            else if (!el.checked && idx >= 0) bCfg.filters.splice(idx, 1);
                            var row = el.closest('tr');
                            if (row) row.classList.toggle('is-selected', bCfg.dimensions.indexOf(fname) >= 0 || bCfg.filters.indexOf(fname) >= 0);
                            var badge = host.querySelector('[data-sdu-bi-wiz-step="2"] .badge');
                            if (badge) badge.textContent = bCfg.dimensions.length + ' / ' + bCfg.filters.length;
                        });
                    });
                    listRoot.querySelectorAll('[data-sdu-bi-wiz-c-en]').forEach(function (el) {
                        el.addEventListener('change', function () {
                            var fname = el.getAttribute('data-sdu-bi-wiz-c-en');
                            var idx = bCfg.detailCols.indexOf(fname);
                            if (el.checked && idx < 0) bCfg.detailCols.push(fname);
                            else if (!el.checked && idx >= 0) bCfg.detailCols.splice(idx, 1);
                            var row = el.closest('tr');
                            if (row) row.classList.toggle('is-selected', !!el.checked);
                            var badge = host.querySelector('[data-sdu-bi-wiz-step="3"] .badge');
                            if (badge) badge.textContent = String(bCfg.detailCols.length);
                        });
                    });
                }

                if (state.biModal.wizardOpen) {
                    var wizListEl = host.querySelector('[data-sdu-bi-wiz-list]');
                    bindBiWizardListEvents(wizListEl);
                    host.querySelectorAll('[data-sdu-bi-wiz-step]').forEach(function (b) {
                        b.addEventListener('click', function () {
                            state.biModal.wizardStep = Number(b.getAttribute('data-sdu-bi-wiz-step') || 1);
                            state.biModal.wizardSearch = '';
                            render();
                        });
                    });
                    var btnPrev = host.querySelector('[data-sdu-bi-wiz-prev]');
                    if (btnPrev) btnPrev.addEventListener('click', function () {
                        state.biModal.wizardStep = Math.max(1, Number(state.biModal.wizardStep || 1) - 1);
                        state.biModal.wizardSearch = '';
                        render();
                    });
                    var btnNext = host.querySelector('[data-sdu-bi-wiz-next]');
                    if (btnNext) btnNext.addEventListener('click', function () {
                        state.biModal.wizardStep = Math.min(3, Number(state.biModal.wizardStep || 1) + 1);
                        state.biModal.wizardSearch = '';
                        render();
                    });
                    var inpSearch = host.querySelector('[data-sdu-bi-wiz-search]');
                    if (inpSearch) inpSearch.addEventListener('input', function () {
                        state.biModal.wizardSearch = inpSearch.value || '';
                        var box = host.querySelector('[data-sdu-bi-wiz-list]');
                        if (box) {
                            box.innerHTML = renderBiWizardListHtml(state.biModal);
                            bindBiWizardListEvents(box);
                        }
                    });
                    var chkCount = host.querySelector('[data-sdu-bi-wiz-count]');
                    if (chkCount) chkCount.addEventListener('change', function () {
                        if (state.biModal.biConfig) state.biModal.biConfig.includeCountKpi = !!chkCount.checked;
                    });
                    var chkAllM = host.querySelector('[data-sdu-bi-wiz-all-m]');
                    if (chkAllM) chkAllM.addEventListener('change', function () {
                        state.biModal.wizardShowAllMetrics = !!chkAllM.checked;
                        var box = host.querySelector('[data-sdu-bi-wiz-list]');
                        if (box) {
                            box.innerHTML = renderBiWizardListHtml(state.biModal);
                            bindBiWizardListEvents(box);
                        }
                    });
                    host.querySelectorAll('[data-sdu-bi-wiz-c-action]').forEach(function (b) {
                        b.addEventListener('click', function () {
                            var act = b.getAttribute('data-sdu-bi-wiz-c-action');
                            if (!state.biModal.biConfig) return;
                            if (act === 'filled') {
                                state.biModal.biConfig.detailCols = state.biModal.schema
                                    .filter(function (s) { return s.enabled !== false && s.nonEmptyPct > 0; })
                                    .map(function (s) { return s.name; });
                            } else if (act === 'all') {
                                state.biModal.biConfig.detailCols = state.biModal.schema
                                    .filter(function (s) { return s.enabled !== false; })
                                    .map(function (s) { return s.name; });
                            } else if (act === 'none') {
                                state.biModal.biConfig.detailCols = [];
                            }
                            render();
                        });
                    });
                    var chkSavePreset = host.querySelector('[data-sdu-bi-wiz-save-preset]');
                    if (chkSavePreset) chkSavePreset.addEventListener('change', function () {
                        state.biModal.savePreset = !!chkSavePreset.checked;
                    });
                    var btnClearPreset = host.querySelector('[data-sdu-bi-wiz-clear-preset]');
                    if (btnClearPreset) btnClearPreset.addEventListener('click', function () {
                        clearBiPreset(state.biModal.tableKey);
                        state.biModal.hasSavedPreset = false;
                        dispatchToastAndCenter('Preset removido para ' + state.biModal.tableKey + '.', 'info', { toast: true });
                        render();
                    });
                    var btnReset = host.querySelector('[data-sdu-bi-wiz-reset]');
                    if (btnReset) btnReset.addEventListener('click', function () {
                        state.biModal.biConfig = buildDefaultBiConfig(state.biModal.schema, state.biModal.realRows);
                        render();
                    });
                    host.querySelectorAll('[data-sdu-bi-wiz-apply]').forEach(function (b) {
                        b.addEventListener('click', function () {
                            if (state.biModal.savePreset !== false) {
                                state.biModal.hasSavedPreset = saveBiPreset(state.biModal.tableKey, state.biModal.biConfig);
                            }
                            state.biModal.pivotCfg = buildPivotDefaults(state.biModal.columns, state.biModal.realRows, state.biModal.schema, state.biModal.biConfig);
                            state.biModal.ctxCfg = detectContextualViews(state.biModal.schema, state.biModal.realRows, state.biModal.biConfig);
                            state.biModal.wizardOpen = false;
                            if (root.Loading && typeof root.Loading.runAsync === 'function' && state.biModal.realRows.length > 500) {
                                root.Loading.runAsync('Montando BI personalizado...', 'Aplicando metricas, dimensoes e detalhamento', function () {
                                    render();
                                });
                            } else {
                                render();
                            }
                        });
                    });
                }
                host.querySelectorAll('[data-sdu-bi-homolog]').forEach(function (b) {
                    b.addEventListener('click', function () {
                        var wantHom = b.getAttribute('data-sdu-bi-homolog') === '1';
                        state.biModal.homolog = wantHom;
                        if (wantHom && !state.biModal.homologRows && root.DataStudio && typeof root.DataStudio.anonymizeRows === 'function') {
                            state.biModal.homologRows = root.DataStudio.anonymizeRows(state.biModal.colNames, state.biModal.realRows, state.biModal.schema);
                        }
                        render();
                    });
                });
                var btnBiSch = host.querySelector('[data-sdu-bi-schema-toggle]');
                if (btnBiSch) btnBiSch.addEventListener('click', function () {
                    state.biModal.showSchema = !state.biModal.showSchema;
                    render();
                });
                host.querySelectorAll('[data-sdu-bi-sch-en]').forEach(function (el) {
                    el.addEventListener('change', function () {
                        var i = Number(el.getAttribute('data-sdu-bi-sch-en'));
                        if (state.biModal.schema[i]) state.biModal.schema[i].enabled = !!el.checked;
                    });
                });
                host.querySelectorAll('[data-sdu-bi-sch-role]').forEach(function (el) {
                    el.addEventListener('change', function () {
                        var i = Number(el.getAttribute('data-sdu-bi-sch-role'));
                        if (state.biModal.schema[i]) state.biModal.schema[i].role = el.value;
                    });
                });
                host.querySelectorAll('[data-sdu-bi-sch-agg]').forEach(function (el) {
                    el.addEventListener('change', function () {
                        var i = Number(el.getAttribute('data-sdu-bi-sch-agg'));
                        if (state.biModal.schema[i]) state.biModal.schema[i].agg = el.value;
                    });
                });
                var btnBiReb = host.querySelector('[data-sdu-bi-rebuild]');
                if (btnBiReb) btnBiReb.addEventListener('click', function () {
                    state.biModal.homologRows = null;
                    if (state.biModal.homolog && root.DataStudio && typeof root.DataStudio.anonymizeRows === 'function') {
                        state.biModal.homologRows = root.DataStudio.anonymizeRows(state.biModal.colNames, state.biModal.realRows, state.biModal.schema);
                    }
                    state.biModal.biConfig = buildDefaultBiConfig(state.biModal.schema, state.biModal.realRows);
                    state.biModal.pivotCfg = buildPivotDefaults(state.biModal.columns, state.biModal.realRows, state.biModal.schema, state.biModal.biConfig);
                    state.biModal.ctxCfg = detectContextualViews(state.biModal.schema, state.biModal.realRows, state.biModal.biConfig);
                    render();
                });
                host.querySelectorAll('[data-sdu-bi-ctx-mode]').forEach(function (b) {
                    b.addEventListener('click', function () {
                        state.biModal.ctxMode = b.getAttribute('data-sdu-bi-ctx-mode') || 'kanban';
                        render();
                    });
                });
                var selBiKan = host.querySelector('[data-sdu-bi-ctx-kanban]');
                if (selBiKan) selBiKan.addEventListener('change', function () {
                    state.biModal.ctxCfg.kanbanField = selBiKan.value;
                    render();
                });
                var selBiDt = host.querySelector('[data-sdu-bi-ctx-date]');
                if (selBiDt) selBiDt.addEventListener('change', function () {
                    state.biModal.ctxCfg.dateField = selBiDt.value;
                    render();
                });
                var btnCtxRep = host.querySelector('[data-sdu-bi-ctx-report]');
                if (btnCtxRep) btnCtxRep.addEventListener('click', function () {
                    if (!root.Report || typeof root.Report.openQuickReport !== 'function') return;
                    var b = state.biModal;
                    var rowsNow = (b.homolog && Array.isArray(b.homologRows)) ? b.homologRows : b.realRows;
                    var runCtx = function () {
                    var c = b.ctxCfg || detectContextualViews(b.schema, rowsNow);
                    var grpMap = {};
                    var grpField = b.ctxMode === 'timeline' ? c.dateField : c.kanbanField;
                    rowsNow.forEach(function (rw) {
                        var k = b.ctxMode === 'timeline'
                            ? ((parseProtheusDate(rw && rw[grpField]) || '').slice(0, 7) || '(Sem data)')
                            : String(rw && rw[grpField] != null && String(rw[grpField]).trim() !== '' ? rw[grpField] : '(Vazio)').trim();
                        if (!grpMap[k]) grpMap[k] = { count: 0, sum: 0 };
                        grpMap[k].count++;
                        if (c.metricField) {
                            var n = parseBiNum(rw[c.metricField]);
                            if (!isNaN(n)) grpMap[k].sum += n;
                        }
                    });
                    var repCols = [
                        { field: 'grp', title: grpField || 'Grupo', align: 'left' },
                        { field: 'qtd', title: 'Registros', align: 'right' }
                    ];
                    if (c.metricField) repCols.push({ field: 'val', title: c.metricField + ' (Soma)', align: 'right' });
                    var repRows = Object.keys(grpMap).sort().map(function (k) {
                        var it = grpMap[k];
                        return c.metricField
                            ? [k, String(it.count), it.sum.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })]
                            : [k, String(it.count)];
                    });
                    root.Report.openQuickReport({
                        id: b.uid + '_ctx_report',
                        title: (b.ctxMode === 'timeline' ? 'Timeline - ' : 'Kanban - ') + b.title,
                        subtitle: 'Agrupado por ' + (grpField || '') + ' (' + rowsNow.length + ' registros)',
                        sections: [{ title: b.ctxMode === 'timeline' ? 'Cronologia por Periodo' : 'Resumo por Coluna Kanban', columns: repCols, rows: repRows }]
                    });
                    };
                    if (root.Loading && typeof root.Loading.runAsync === 'function') {
                        root.Loading.runAsync('Gerando Relatorio / Exportacao...', rowsNow.length + ' registros', runCtx);
                    } else {
                        runCtx();
                    }
                });
            }

            var btnSetDel = host.querySelector('[data-sdu-set-deleted]');
            if (btnSetDel) btnSetDel.addEventListener('click', toggleSetDeleted);

            host.querySelectorAll('[data-sdu-menu-toggle]').forEach(function (btn) {
                btn.addEventListener('click', function (ev) {
                    ev.stopPropagation();
                    var wrap = btn.closest('.fwwebex-dbsdu-menu-wrap');
                    var wasOpen = wrap && wrap.classList.contains('open');
                    host.querySelectorAll('.fwwebex-dbsdu-menu-wrap.open').forEach(function (w) { w.classList.remove('open'); });
                    if (wrap && !wasOpen) wrap.classList.add('open');
                });
            });

            function execMenuAction(act) {
                var tab = activeTabObj();
                host.querySelectorAll('.fwwebex-dbsdu-menu-wrap.open').forEach(function (w) { w.classList.remove('open'); });
                if (act === 'open') {
                    var b = host.querySelector('[data-sdu-sqlite-browse]');
                    if (b) { b.click(); return; }
                    var s = host.querySelector('[data-sdu-tbl-search]');
                    if (s) s.focus();
                } else if (act === 'close' && tab) {
                    closeTab(tab.table);
                } else if (act === 'struct' && tab) {
                    tab.subTab = 'struct';
                    if (!tab.metaFields.length) loadMeta(tab); else render();
                } else if (act === 'indexes' && tab) {
                    tab.subTab = 'indexes';
                    if (!tab.metaIndexes.length) loadMeta(tab); else render();
                } else if (act === 'export-csv') {
                    exportData('csv');
                } else if (act === 'export-xlsx') {
                    exportData('xlsx');
                } else if (act === 'export-json') {
                    exportData('json');
                } else if (act === 'export-xml') {
                    exportData('xml');
                } else if (act === 'export-sdf') {
                    exportData('sdf');
                } else if (act === 'export-sqlite') {
                    exportData('sqlite');
                } else if (act === 'export-topconn') {
                    exportData('topconn');
                } else if (act === 'export-report') {
                    exportData('report');
                } else if (act === 'toggle-write' && tab) {
                    var btw = host.querySelector('[data-sdu-toggle-write]');
                    if (btw && !btw.disabled) btw.click();
                } else if (act === 'set-deleted') {
                    toggleSetDeleted();
                } else if (act === 'filter') {
                    var w = host.querySelector('[data-sdu-where]');
                    if (w) w.focus();
                } else if (act === 'replace') {
                    var br = host.querySelector('[data-sdu-replace]');
                    if (br && !br.disabled) br.click();
                } else if (act === 'batch-delete') {
                    var bd = host.querySelector('[data-sdu-batch-del]');
                    if (bd && !bd.disabled) bd.click();
                } else if (act === 'batch-recall') {
                    var brec = host.querySelector('[data-sdu-batch-rec]');
                    if (brec && !brec.disabled) brec.click();
                } else if (act === 'count') {
                    var bc = host.querySelector('[data-sdu-count-sum]');
                    if (bc) bc.click();
                } else if (act === 'pack') {
                    runPackTable(tab);
                } else if (act === 'zap') {
                    runZapTable(tab);
                } else if (act === 'sql') {
                    state.activeWorkspace = 'sql';
                    state.activeSqlSubTab = 'editor';
                    syncActiveMainTab();
                    render();
                } else if (act === 'bi-dashboard') {
                    openBiModal('dashboard');
                } else if (act === 'bi-groupgrid') {
                    openBiModal('groupgrid');
                } else if (act === 'bi-pivot') {
                    openBiModal('pivot');
                } else if (act === 'bi-context') {
                    openBiModal('context');
                } else if (act === 'insert') {
                    var bn = host.querySelector('[data-sdu-new-row]');
                    if (bn && !bn.disabled) bn.click();
                } else if (act === 'edit-first') {
                    var be = host.querySelector('[data-sdu-row-edit="0"]');
                    if (be && !be.disabled) be.click();
                } else if (act === 'goto') {
                    var rg = host.querySelector('[data-sdu-recno]');
                    if (rg) rg.focus();
                } else if (act === 'search-tbl') {
                    var st = host.querySelector('[data-sdu-tbl-search]');
                    if (st) st.focus();
                }
            }

            host.querySelectorAll('[data-sdu-menu-act]').forEach(function (btn) {
                btn.addEventListener('click', function () {
                    execMenuAction(btn.getAttribute('data-sdu-menu-act'));
                });
            });

            if (!host._sduMenuOutsideBound) {
                host._sduMenuOutsideBound = true;
                if (typeof document !== 'undefined') document.addEventListener('click', function (ev) {
                    if (!ev.target || !ev.target.closest || !ev.target.closest('.fwwebex-dbsdu-menu-wrap')) {
                        host.querySelectorAll('.fwwebex-dbsdu-menu-wrap.open').forEach(function (w) { w.classList.remove('open'); });
                    }
                });
                host.addEventListener('keydown', function (ev) {
                    if (!ev.ctrlKey || ev.altKey || ev.metaKey) return;
                    var k = String(ev.key || '').toLowerCase();
                    if (k === 'k') { ev.preventDefault(); openDevCommandPalette(); }
                    else if (k === 'b') { ev.preventDefault(); execMenuAction('open'); }
                    else if (k === 'f') { ev.preventDefault(); execMenuAction('filter'); }
                    else if (k === 'r') { ev.preventDefault(); execMenuAction('replace'); }
                    else if (k === 'p') { ev.preventDefault(); execMenuAction('pack'); }
                    else if (k === 'g') { ev.preventDefault(); execMenuAction('goto'); }
                    else if (k === 'l') { ev.preventDefault(); execMenuAction('search-tbl'); }
                });
            }

            var btnNoticeClose = host.querySelector('[data-sdu-notice-close]');
            if (btnNoticeClose) {
                btnNoticeClose.addEventListener('click', function () {
                    state.notice = null;
                    var banner = host.querySelector('[data-sdu-notice-banner]');
                    if (banner && typeof banner.remove === 'function') banner.remove();
                    else render();
                });
            }

            var btnMsgCenter = host.querySelector('[data-sdu-msgcenter]');
            if (btnMsgCenter) {
                btnMsgCenter.addEventListener('click', function () {
                    if (root.MessageCenter && typeof root.MessageCenter.open === 'function') {
                        root.MessageCenter.open(null);
                    } else {
                        dispatchToastAndCenter('Central de Mensagens pronta para o WebExDBStudio (' + state.connector + ').', 'info', { openDrawer: true, toast: false });
                    }
                });
            }

            var inpSearch = host.querySelector('[data-sdu-tbl-search]');
            if (inpSearch) {
                inpSearch.addEventListener('input', function () {
                    state.tableSearch = inpSearch.value;
                    if (state.tableCatalogCache.length) {
                        filterTableCatalogLocal(state.tableSearch);
                    }
                });
                inpSearch.addEventListener('keydown', function (ev) {
                    if (ev.key === 'Enter') {
                        ev.preventDefault();
                        refreshTableList();
                    } else if (ev.key === 'ArrowDown' && state.tables.length) {
                        ev.preventDefault();
                        syncSidebarSelection(0, { focus: true, scroll: true });
                    } else if (ev.key === 'PageDown') {
                        ev.preventDefault();
                        if (ev.ctrlKey) {
                            if (state.tableHasMore) {
                                loadMoreTables(true, function () {
                                    if (state.tables.length) syncSidebarSelection(state.tables.length - 1, { focus: true, scroll: true });
                                });
                            } else if (state.tables.length) {
                                syncSidebarSelection(state.tables.length - 1, { focus: true, scroll: true });
                            }
                        } else if (state.tableHasMore) {
                            loadMoreTables(false, function () {
                                if (state.tables.length) syncSidebarSelection(Math.min(state.tables.length - 1, 15), { focus: true, scroll: true });
                            });
                        } else if (state.tables.length) {
                            syncSidebarSelection(Math.min(state.tables.length - 1, 15), { focus: true, scroll: true });
                        }
                    } else if (ev.key === 'End' && ev.ctrlKey) {
                        ev.preventDefault();
                        if (state.tableHasMore) {
                            loadMoreTables(true, function () {
                                if (state.tables.length) syncSidebarSelection(state.tables.length - 1, { focus: true, scroll: true });
                            });
                        } else if (state.tables.length) {
                            syncSidebarSelection(state.tables.length - 1, { focus: true, scroll: true });
                        }
                    }
                });
            }
            var btnRefresh = host.querySelector('[data-sdu-refresh-tables]');
            if (btnRefresh) btnRefresh.addEventListener('click', refreshTableList);

            bindTableListEvents(host);
            var dropTargets = [];
            var mainDrop = host.querySelector('[data-sdu-dropzone="topfiles"]');
            var tabDrop = host.querySelector('[data-sdu-workspace="topfiles"]');
            if (mainDrop) dropTargets.push(mainDrop);
            if (tabDrop) dropTargets.push(tabDrop);
            dropTargets.forEach(function (dz) {
                dz.addEventListener('dragover', function (ev) {
                    if (ev && ev.preventDefault) ev.preventDefault();
                    if (ev && ev.dataTransfer) {
                        try { ev.dataTransfer.dropEffect = 'copy'; } catch (_e) {}
                    }
                    if (mainDrop && mainDrop.classList) mainDrop.classList.add('fwwebex-dbsdu-drop-active');
                });
                dz.addEventListener('dragleave', function (ev) {
                    if (mainDrop && mainDrop.classList && (!ev || !ev.relatedTarget || (mainDrop.contains && !mainDrop.contains(ev.relatedTarget)))) {
                        mainDrop.classList.remove('fwwebex-dbsdu-drop-active');
                    }
                });
                dz.addEventListener('drop', function (ev) {
                    if (ev && ev.preventDefault) ev.preventDefault();
                    if (mainDrop && mainDrop.classList) mainDrop.classList.remove('fwwebex-dbsdu-drop-active');
                    var payload = null;
                    if (ev && ev.dataTransfer && typeof ev.dataTransfer.getData === 'function') {
                        try {
                            var rawJson = ev.dataTransfer.getData('application/x-fwwebex-table');
                            if (rawJson) payload = JSON.parse(rawJson);
                        } catch (_e) {}
                        if (!payload) {
                            var rawTxt = ev.dataTransfer.getData('text/plain');
                            if (rawTxt) payload = getTableItemMeta(String(rawTxt).trim());
                        }
                    }
                    if (!payload && state.draggingTable) {
                        payload = state.draggingTable;
                    }
                    state.draggingTable = null;
                    if (payload && payload.table) {
                        openTable(payload.table, false, payload.connector, payload.sqliteFile);
                    }
                });
            });
            host.querySelectorAll('[data-sdu-close-tbl]').forEach(function (btn) {
                btn.addEventListener('click', function (ev) {
                    ev.stopPropagation();
                    closeTab(btn.getAttribute('data-sdu-close-tbl'));
                    render();
                });
            });
            host.querySelectorAll('[data-sdu-close-sql]').forEach(function (btn) {
                btn.addEventListener('click', function (ev) {
                    ev.stopPropagation();
                    closeSqlTab(Number(btn.getAttribute('data-sdu-close-sql')));
                    render();
                });
            });
            host.querySelectorAll('[data-sdu-workspace]').forEach(function (btn) {
                btn.addEventListener('click', function () {
                    setWorkspace(btn.getAttribute('data-sdu-workspace'));
                    render();
                });
            });
            host.querySelectorAll('[data-sdu-sql-subtab]').forEach(function (btn) {
                btn.addEventListener('click', function () {
                    state.activeWorkspace = 'sql';
                    state.activeSqlSubTab = btn.getAttribute('data-sdu-sql-subtab') || 'editor';
                    syncActiveMainTab();
                    render();
                });
            });
            host.querySelectorAll('[data-sdu-toggle-sync]').forEach(function (badgeEl) {
                badgeEl.addEventListener('click', function (ev) {
                    ev.stopPropagation();
                    var tblKey = badgeEl.getAttribute('data-sdu-toggle-sync');
                    var tabObj = findTab(tblKey);
                    if (tabObj && tabObj.parentLink) {
                        tabObj.parentLink.active = !tabObj.parentLink.active;
                        if (tabObj.parentLink.active) {
                            var pTab = findTab(tabObj.parentLink.parentTable);
                            if (pTab) syncChildTabsFromParent(pTab, pTab.activeRowIdx || 0);
                        }
                        render();
                    }
                });
            });
            host.querySelectorAll('[data-sdu-main-tab]').forEach(function (btn) {
                btn.addEventListener('click', function () {
                    var tblKey = btn.getAttribute('data-sdu-main-tab');
                    var tabObj = findTab(tblKey);
                    if (tabObj) {
                        if (isFileTab(tabObj)) {
                            state.activeWorkspace = 'files';
                            state.activeFileTab = tblKey;
                        } else {
                            state.activeWorkspace = 'topfiles';
                            state.activeTopTab = tblKey;
                        }
                        syncActiveMainTab();
                        if (tabObj.parentLink && tabObj.parentLink.active && tabObj.parentLink.dirty) {
                            tabObj.parentLink.dirty = false;
                            openTable(tabObj.table, true, tabObj.connector, tabObj.sqliteFile, { where: tabObj.where });
                            return;
                        }
                    }
                    render();
                });
            });
            host.querySelectorAll('[data-sdu-subtab]').forEach(function (btn) {
                btn.addEventListener('click', function () {
                    var tab = activeTabObj();
                    if (tab) {
                        tab.subTab = btn.getAttribute('data-sdu-subtab');
                        render();
                    }
                });
            });
            host.querySelectorAll('[data-sdu-apply-idx]').forEach(function (rowEl) {
                rowEl.addEventListener('click', function () {
                    var tab = activeTabObj();
                    if (!tab) return;
                    var ixPos = Number(rowEl.getAttribute('data-sdu-apply-idx'));
                    var ix = tab.metaIndexes && tab.metaIndexes[ixPos];
                    if (!ix || !ix.key) return;
                    tab.activeIndexOrder = String(ix.order || '');
                    tab.activeIndexKey = String(ix.key || '');
                    tab.orderBy = String(ix.key || 'R_E_C_N_O_');
                    tab.page = 1;
                    tab.subTab = 'data';
                    setNotice('info', 'Ordenacao aplicada em ' + tab.table + ' pelo indice [' + tab.activeIndexOrder + ']: ' + tab.activeIndexKey);
                    runQueryPage(tab);
                });
            });
            host.querySelectorAll('[data-sdu-reset-idx]').forEach(function (btn) {
                btn.addEventListener('click', function () {
                    var tab = activeTabObj();
                    if (!tab) return;
                    tab.activeIndexOrder = '';
                    tab.activeIndexKey = '';
                    tab.orderBy = 'R_E_C_N_O_';
                    tab.page = 1;
                    tab.subTab = 'data';
                    setNotice('info', 'Ordenacao padrao (R_E_C_N_O_) restaurada em ' + tab.table + '.');
                    runQueryPage(tab);
                });
            });

            var inpWhere = host.querySelector('[data-sdu-where]');
            if (inpWhere) inpWhere.addEventListener('input', function () {
                var tab = activeTabObj();
                if (tab) tab.where = inpWhere.value;
            });
            var selDel = host.querySelector('[data-sdu-delmode]');
            if (selDel) selDel.addEventListener('change', function () {
                var tab = activeTabObj();
                if (tab) { tab.delMode = selDel.value; state.setDeleted = (selDel.value === 'ACTIVE'); runQueryPage(tab); }
            });
            var inpRec = host.querySelector('[data-sdu-recno]');
            if (inpRec) inpRec.addEventListener('input', function () {
                var tab = activeTabObj();
                if (tab) tab.recnoSearch = inpRec.value;
            });

            var btnRunPage = host.querySelector('[data-sdu-run-page]');
            if (btnRunPage) btnRunPage.addEventListener('click', function () {
                var tab = activeTabObj();
                if (tab) { tab.page = 1; runQueryPage(tab); }
            });
            var btnSelCols = host.querySelector('[data-sdu-select-cols]');
            if (btnSelCols) btnSelCols.addEventListener('click', function () {
                var tab = activeTabObj();
                if (tab) openColumnPickerForTab(tab);
            });
            var btnPrev = host.querySelector('[data-sdu-prev]');
            if (btnPrev) btnPrev.addEventListener('click', function () {
                var tab = activeTabObj();
                if (tab && tab.page > 1) { tab.page--; runQueryPage(tab); }
            });
            var btnNext = host.querySelector('[data-sdu-next]');
            if (btnNext) btnNext.addEventListener('click', function () {
                var tab = activeTabObj();
                if (tab) { tab.page++; runQueryPage(tab); }
            });

            var btnCS = host.querySelector('[data-sdu-count-sum]');
            if (btnCS) btnCS.addEventListener('click', function () {
                var tab = activeTabObj();
                if (!tab) return;
                var fld = typeof global.prompt === 'function' ? global.prompt('Campo numerico para SUM (opcional):', '') : '';
                sendAction('COUNT_SUM', { table: tab.table, connector: tab.connector || state.connector, sqliteFile: tab.sqliteFile || '', where: tab.where, field: fld || '' }).then(function (r) {
                    if (r.ok) setNotice('info', 'COUNT = ' + r.count + (fld ? ' | SUM(' + fld + ') = ' + r.sum : ''));
                    else setNotice('error', r.error || 'Falha Count/Sum', { details: buildErrorDetails('COUNT_SUM', r, { table: tab.table, connector: tab.connector, sqliteFile: tab.sqliteFile, where: tab.where }) });
                    render();
                });
            });

            var btnRep = host.querySelector('[data-sdu-replace]');
            if (btnRep) btnRep.addEventListener('click', function () {
                var tab = activeTabObj();
                if (!tab) return;
                var prevWhere = String(tab.where || '').trim();
                state.replaceModal = {
                    table: tab.table,
                    assignments: [{ field: '', value: '', isExpr: false }],
                    where: prevWhere,
                    inheritedWhere: !!prevWhere,
                    previewCount: null,
                    maximized: false,
                    dx: 0,
                    dy: 0
                };
                render();
            });

            host.querySelectorAll('[data-sdu-rep-cancel]').forEach(function (btn) {
                btn.addEventListener('click', function () { closeRepFieldPicker(); state.replaceModal = null; render(); });
            });
            var btnRepMax = host.querySelector('[data-sdu-rep-max]');
            if (btnRepMax) btnRepMax.addEventListener('click', function () {
                if (!state.replaceModal) return;
                state.replaceModal.maximized = !state.replaceModal.maximized;
                render();
            });
            function syncRepButtons() {
                if (!state.replaceModal) return;
                var rm = state.replaceModal;
                var v = validateReplaceAssignments(rm.assignments);
                var hasW = !!String(rm.where || '').trim();
                var ok = !!(v.ok && hasW);
                var pBtn = host.querySelector('[data-sdu-rep-preview]');
                var aBtn = host.querySelector('[data-sdu-rep-apply]');
                var wBox = host.querySelector('[data-sdu-rep-warn]');
                var eBox = host.querySelector('[data-sdu-rep-err]');
                var sWrap = host.querySelector('[data-sdu-rep-sql-wrap]');
                var sCode = host.querySelector('[data-sdu-rep-sql]');
                if (pBtn) pBtn.disabled = !ok;
                if (aBtn) {
                    aBtn.disabled = !ok;
                    aBtn.textContent = 'Aplicar Replace (' + v.assignments.length + ')';
                }
                if (wBox && wBox.classList) wBox.classList.toggle('d-none', hasW);
                if (eBox && eBox.classList) {
                    var hasAnyField = (rm.assignments || []).some(function (a) { return String(a.field || '').trim(); });
                    eBox.textContent = v.error || '';
                    eBox.classList.toggle('d-none', v.ok || !hasAnyField);
                }
                var sqlTxt = buildMultiReplaceSql(rm.table, rm.assignments, rm.where);
                if (sCode) sCode.textContent = sqlTxt;
                if (sWrap && sWrap.classList) sWrap.classList.toggle('d-none', !sqlTxt);
            }
            var btnRepAdd = host.querySelector('[data-sdu-rep-add]');
            if (btnRepAdd) btnRepAdd.addEventListener('click', function () {
                if (!state.replaceModal) return;
                state.replaceModal.assignments.push({ field: '', value: '', isExpr: false });
                state.replaceModal.previewCount = null;
                render();
            });
            host.querySelectorAll('[data-sdu-rep-del]').forEach(function (btn) {
                btn.addEventListener('click', function () {
                    if (!state.replaceModal || state.replaceModal.assignments.length <= 1) return;
                    var idx = Number(btn.getAttribute('data-sdu-rep-del'));
                    if (idx >= 0 && idx < state.replaceModal.assignments.length) {
                        state.replaceModal.assignments.splice(idx, 1);
                        state.replaceModal.previewCount = null;
                        render();
                    }
                });
            });
            function closeRepFieldPicker() {
                if (typeof document === 'undefined') return;
                var oldPop = document.getElementById('fwwebex_dbsdu_fld_pop');
                if (oldPop && oldPop.parentNode) oldPop.parentNode.removeChild(oldPop);
            }
            function getRepFieldCatalog(tblName) {
                var tObj = findTab(tblName);
                var raw = (tObj && Array.isArray(tObj.columns)) ? tObj.columns : [];
                var metaMap = {};
                if (tObj && tObj.meta && Array.isArray(tObj.meta.fields)) {
                    tObj.meta.fields.forEach(function (mf) {
                        if (mf && mf.name) metaMap[String(mf.name).toUpperCase()] = mf;
                    });
                }
                return raw.map(function (c) {
                    var nm = typeof c === 'string' ? c : (c && c.name ? c.name : '');
                    var up = String(nm || '').toUpperCase();
                    var mf = metaMap[up] || {};
                    var tp = (typeof c === 'object' && c && c.type) ? c.type : (mf.type || '');
                    var sz = (typeof c === 'object' && c && (c.size || c.len)) ? (c.size || c.len) : (mf.size || mf.len || '');
                    var dc = (typeof c === 'object' && c && c.dec) ? c.dec : (mf.dec || 0);
                    var ti = (typeof c === 'object' && c && c.title) ? c.title : (mf.title || '');
                    var spec = tp ? (String(tp).toUpperCase() + (sz ? ('(' + sz + (dc ? (',' + dc) : '') + ')') : '')) : '';
                    return { name: nm, up: up, title: String(ti || ''), spec: spec };
                }).filter(function (c) {
                    return c.name && c.up !== 'R_E_C_N_O_' && c.up !== 'R_E_C_D_E_L_' && c.up !== 'D_E_L_E_T_';
                });
            }
            function openRepFieldPicker(inp, idx) {
                if (!state.replaceModal || !inp || typeof document === 'undefined' || !document.body) return;
                var catalog = getRepFieldCatalog(state.replaceModal.table);
                if (!catalog.length) return;
                var pop = document.getElementById('fwwebex_dbsdu_fld_pop');
                if (!pop) {
                    pop = document.createElement('div');
                    pop.id = 'fwwebex_dbsdu_fld_pop';
                    pop.className = 'fwwebex-dbsdu-fld-pop';
                    document.body.appendChild(pop);
                }
                var q = String(inp.value || '').trim().toUpperCase();
                var usedSet = {};
                (state.replaceModal.assignments || []).forEach(function (a, i) {
                    if (i !== idx && a && a.field) usedSet[String(a.field).trim().toUpperCase()] = true;
                });
                var matched = catalog.filter(function (c) {
                    if (!q) return true;
                    return c.up.indexOf(q) !== -1 || c.title.toUpperCase().indexOf(q) !== -1;
                });
                if (q) {
                    matched.sort(function (a, b) {
                        var as = a.up.indexOf(q) === 0 ? 0 : 1;
                        var bs = b.up.indexOf(q) === 0 ? 0 : 1;
                        return as !== bs ? (as - bs) : a.up.localeCompare(b.up);
                    });
                }
                var maxShow = 35;
                var shown = matched.slice(0, maxShow);
                var activeIdx = 0;
                var listHtml = '<div class="fwwebex-dbsdu-fld-list">';
                if (!shown.length) {
                    listHtml += '<div class="small text-body-secondary px-2 py-2">Nenhum campo encontrado para "' + esc(inp.value) + '".</div>';
                } else {
                    shown.forEach(function (c, i) {
                        var isUsed = !!usedSet[c.up];
                        listHtml += '<button type="button" class="fwwebex-dbsdu-fld-opt' + (i === 0 ? ' active' : '') + (isUsed ? ' used' : '') + '" data-pop-idx="' + i + '" data-pop-val="' + esc(c.name) + '">';
                        listHtml += '<span class="fwwebex-dbsdu-fld-name">' + esc(c.name) + '</span>';
                        if (c.title) listHtml += '<span class="fwwebex-dbsdu-fld-title">' + esc(c.title) + '</span>';
                        listHtml += '<span class="fwwebex-dbsdu-fld-meta">' + esc(isUsed ? 'usado' : c.spec) + '</span>';
                        listHtml += '</button>';
                    });
                }
                listHtml += '</div>';
                listHtml += '<div class="fwwebex-dbsdu-fld-foot"><span>' + shown.length + ' de ' + matched.length + ' campo(s)</span><span>&uarr;&darr; navegar &middot; Enter selecionar</span></div>';
                pop.innerHTML = listHtml;
                var rect = inp.getBoundingClientRect ? inp.getBoundingClientRect() : { left: 40, bottom: 120, top: 90, width: 260 };
                var popW = Math.max(260, Math.min(390, Math.round(rect.width + 44)));
                var viewH = global.innerHeight || 720;
                var viewW = global.innerWidth || 1280;
                var topPos = (rect.bottom + 255 > viewH && rect.top > 260) ? Math.max(8, rect.top - 252) : (rect.bottom + 4);
                var leftPos = Math.max(8, Math.min(rect.left, viewW - popW - 12));
                pop.style.width = popW + 'px';
                pop.style.left = leftPos + 'px';
                pop.style.top = topPos + 'px';
                pop.__targetIdx = idx;
                pop.__targetInp = inp;
                pop.__activeIdx = activeIdx;
                pop.__shownCount = shown.length;
                pop.onmousedown = function (ev) {
                    var opt = ev.target && ev.target.closest ? ev.target.closest('[data-pop-val]') : null;
                    if (!opt) return;
                    ev.preventDefault();
                    var val = opt.getAttribute('data-pop-val');
                    if (state.replaceModal && state.replaceModal.assignments[idx]) {
                        state.replaceModal.assignments[idx].field = val;
                        state.replaceModal.previewCount = null;
                        inp.value = val;
                        syncRepButtons();
                    }
                    closeRepFieldPicker();
                    var valInp = host.querySelector('[data-sdu-rep-value="' + idx + '"]');
                    if (valInp && typeof valInp.focus === 'function') valInp.focus();
                };
            }
            if (!state.replaceModal) closeRepFieldPicker();
            host.querySelectorAll('[data-sdu-rep-pick]').forEach(function (btn) {
                btn.addEventListener('click', function (ev) {
                    ev.stopPropagation();
                    var idx = Number(btn.getAttribute('data-sdu-rep-pick'));
                    var inp = host.querySelector('[data-sdu-rep-field="' + idx + '"]');
                    var curPop = typeof document !== 'undefined' ? document.getElementById('fwwebex_dbsdu_fld_pop') : null;
                    if (curPop && curPop.__targetIdx === idx) { closeRepFieldPicker(); return; }
                    if (inp) { inp.focus(); openRepFieldPicker(inp, idx); }
                });
            });
            host.querySelectorAll('[data-sdu-rep-field]').forEach(function (inp) {
                var idx = Number(inp.getAttribute('data-sdu-rep-field'));
                inp.addEventListener('focus', function () { openRepFieldPicker(inp, idx); });
                inp.addEventListener('input', function () {
                    if (state.replaceModal && state.replaceModal.assignments[idx]) {
                        state.replaceModal.assignments[idx].field = inp.value;
                        state.replaceModal.previewCount = null;
                        syncRepButtons();
                        openRepFieldPicker(inp, idx);
                    }
                });
                inp.addEventListener('keydown', function (ev) {
                    var pop = typeof document !== 'undefined' ? document.getElementById('fwwebex_dbsdu_fld_pop') : null;
                    if (!pop || pop.__targetIdx !== idx) return;
                    var opts = pop.querySelectorAll('[data-pop-val]');
                    if (!opts || !opts.length) return;
                    if (ev.key === 'Escape') { ev.preventDefault(); closeRepFieldPicker(); return; }
                    if (ev.key === 'ArrowDown' || ev.key === 'ArrowUp') {
                        ev.preventDefault();
                        var cur = Number(pop.__activeIdx || 0);
                        cur = ev.key === 'ArrowDown' ? Math.min(opts.length - 1, cur + 1) : Math.max(0, cur - 1);
                        pop.__activeIdx = cur;
                        opts.forEach(function (o, i) { if (o.classList) o.classList.toggle('active', i === cur); });
                        if (opts[cur] && typeof opts[cur].scrollIntoView === 'function') opts[cur].scrollIntoView({ block: 'nearest' });
                        return;
                    }
                    if (ev.key === 'Enter') {
                        var chosen = opts[Number(pop.__activeIdx || 0)];
                        if (chosen) {
                            ev.preventDefault();
                            var val = chosen.getAttribute('data-pop-val');
                            if (state.replaceModal && state.replaceModal.assignments[idx]) {
                                state.replaceModal.assignments[idx].field = val;
                                state.replaceModal.previewCount = null;
                                inp.value = val;
                                syncRepButtons();
                            }
                            closeRepFieldPicker();
                            var valInp = host.querySelector('[data-sdu-rep-value="' + idx + '"]');
                            if (valInp && typeof valInp.focus === 'function') valInp.focus();
                        }
                    }
                });
                inp.addEventListener('blur', function () {
                    setTimeout(function () {
                        var pop = typeof document !== 'undefined' ? document.getElementById('fwwebex_dbsdu_fld_pop') : null;
                        if (pop && pop.__targetIdx === idx) closeRepFieldPicker();
                    }, 140);
                });
            });
            host.querySelectorAll('[data-sdu-rep-value]').forEach(function (inp) {
                inp.addEventListener('input', function () {
                    var idx = Number(inp.getAttribute('data-sdu-rep-value'));
                    if (state.replaceModal && state.replaceModal.assignments[idx]) {
                        state.replaceModal.assignments[idx].value = inp.value;
                        state.replaceModal.previewCount = null;
                        syncRepButtons();
                    }
                });
            });
            host.querySelectorAll('[data-sdu-rep-expr]').forEach(function (chk) {
                chk.addEventListener('change', function () {
                    var idx = Number(chk.getAttribute('data-sdu-rep-expr'));
                    if (state.replaceModal && state.replaceModal.assignments[idx]) {
                        state.replaceModal.assignments[idx].isExpr = !!chk.checked;
                        state.replaceModal.previewCount = null;
                        render();
                    }
                });
            });
            var inpRepWhere = host.querySelector('[data-sdu-rep-where]');
            if (inpRepWhere) inpRepWhere.addEventListener('input', function () {
                if (state.replaceModal) {
                    state.replaceModal.where = inpRepWhere.value;
                    state.replaceModal.previewCount = null;
                    syncRepButtons();
                }
            });
            var btnRepPrev = host.querySelector('[data-sdu-rep-preview]');
            if (btnRepPrev) btnRepPrev.addEventListener('click', function () {
                var rm = state.replaceModal;
                var v = rm ? validateReplaceAssignments(rm.assignments) : { ok: false, error: 'Modal invalido.' };
                if (!rm || !v.ok || !String(rm.where || '').trim()) {
                    setNotice('warning', (!v.ok ? v.error : 'Clausula WHERE obrigatoria (use 1=1 para toda a tabela).'));
                    render();
                    return;
                }
                setLoading(true, 'Simulando Replace Multi-Campo...');
                if (root.Loading) root.Loading.show('Simulando Replace Multi-Campo...', v.assignments.length + ' campo(s) em ' + rm.table);
                render();
                var repTab = findTab(rm.table);
                var firstAsg = v.assignments[0];
                sendAction('BATCH_REPLACE', {
                    table: rm.table,
                    connector: (repTab && repTab.connector) || state.connector,
                    sqliteFile: (repTab && repTab.sqliteFile) || '',
                    where: rm.where,
                    field: firstAsg.field,
                    value: firstAsg.value,
                    assignments: v.assignments,
                    preview: true
                }).then(function (prev) {
                    setLoading(false);
                    if (root.Loading) root.Loading.hide();
                    if (!prev.ok) {
                        setNotice('error', prev.error || 'Falha ao simular Replace.', { details: buildErrorDetails('BATCH_REPLACE (Preview)', prev, { table: rm.table, connector: (repTab && repTab.connector) || state.connector, sqliteFile: (repTab && repTab.sqliteFile) || '', where: rm.where }) });
                    } else {
                        rm.previewCount = prev.affected;
                        var fldNames = v.assignments.map(function (a) { return a.field; }).join(', ');
                        dispatchToastAndCenter('Previa Replace em ' + rm.table + ': ' + prev.affected + ' registro(s) (' + v.assignments.length + ' campo(s)).', 'info', { details: 'Campos: ' + fldNames + ' | WHERE: ' + rm.where });
                    }
                    render();
                }).catch(function (err) {
                    setLoading(false);
                    if (root.Loading) root.Loading.hide();
                    setNotice('error', (err && err.message) || 'Erro inesperado ao simular Replace.');
                    render();
                });
            });
            var btnRepApply = host.querySelector('[data-sdu-rep-apply]');
            if (btnRepApply) btnRepApply.addEventListener('click', function () {
                var rm = state.replaceModal;
                var v = rm ? validateReplaceAssignments(rm.assignments) : { ok: false, error: 'Modal invalido.' };
                if (!rm || !v.ok || !String(rm.where || '').trim()) {
                    setNotice('warning', (!v.ok ? v.error : 'Clausula WHERE obrigatoria (use 1=1 para toda a tabela).'));
                    render();
                    return;
                }
                var repScope = rm.previewCount != null ? (rm.previewCount + ' registro(s)') : ('tabela ' + rm.table);
                setLoading(true, 'Aplicando Replace Multi-Campo em ' + repScope + '...');
                if (root.Loading) root.Loading.show('Aplicando Replace Multi-Campo...', v.assignments.length + ' campo(s) em ' + repScope);
                render();
                var repTab2 = findTab(rm.table);
                var firstAsg2 = v.assignments[0];
                sendAction('BATCH_REPLACE', {
                    table: rm.table,
                    connector: (repTab2 && repTab2.connector) || state.connector,
                    sqliteFile: (repTab2 && repTab2.sqliteFile) || '',
                    where: rm.where,
                    field: firstAsg2.field,
                    value: firstAsg2.value,
                    assignments: v.assignments,
                    preview: false
                }).then(function (res) {
                    setLoading(false);
                    if (root.Loading) root.Loading.hide();
                    var tbl = rm.table;
                    if (res.ok) {
                        state.replaceModal = null;
                        setNotice('success', 'Replace Multi-Campo aplicado em ' + tbl + ' (' + v.assignments.length + ' campo(s)).');
                        runQueryPage(findTab(tbl));
                    } else {
                        setNotice('error', res.error || 'Falha ao aplicar Replace.', { details: buildErrorDetails('BATCH_REPLACE', res, { table: rm.table, connector: (repTab2 && repTab2.connector) || state.connector, sqliteFile: (repTab2 && repTab2.sqliteFile) || '', where: rm.where }) });
                        render();
                    }
                }).catch(function (err) {
                    setLoading(false);
                    if (root.Loading) root.Loading.hide();
                    setNotice('error', (err && err.message) || 'Erro inesperado ao aplicar Replace.');
                    render();
                });
            });

            function openBatchDelModal(op) {
                var tab = activeTabObj();
                if (!tab) return;
                var prevWhere = String(tab.where || '').trim();
                state.batchDelModal = {
                    op: op,
                    table: tab.table,
                    where: prevWhere,
                    inheritedWhere: !!prevWhere,
                    hardDelete: false,
                    previewCount: null,
                    maximized: false,
                    dx: 0,
                    dy: 0
                };
                render();
            }
            var btnBatchDel = host.querySelector('[data-sdu-batch-del]');
            if (btnBatchDel) btnBatchDel.addEventListener('click', function () { openBatchDelModal('DELETE'); });
            var btnBatchRec = host.querySelector('[data-sdu-batch-rec]');
            if (btnBatchRec) btnBatchRec.addEventListener('click', function () { openBatchDelModal('RECALL'); });
            host.querySelectorAll('[data-sdu-bdel-cancel]').forEach(function (btn) {
                btn.addEventListener('click', function () { state.batchDelModal = null; render(); });
            });
            var btnBmMax = host.querySelector('[data-sdu-bdel-max]');
            if (btnBmMax) btnBmMax.addEventListener('click', function () {
                if (!state.batchDelModal) return;
                state.batchDelModal.maximized = !state.batchDelModal.maximized;
                render();
            });
            function syncBmButtons() {
                if (!state.batchDelModal) return;
                var ok = !!String(state.batchDelModal.where || '').trim();
                var pBtn = host.querySelector('[data-sdu-bdel-preview]');
                var aBtn = host.querySelector('[data-sdu-bdel-apply]');
                var wBox = host.querySelector('[data-sdu-bdel-warn]');
                if (pBtn) pBtn.disabled = !ok;
                if (aBtn) aBtn.disabled = !ok;
                if (wBox && wBox.classList) wBox.classList.toggle('d-none', ok);
            }
            var inpBmWhere = host.querySelector('[data-sdu-bdel-where]');
            if (inpBmWhere) inpBmWhere.addEventListener('input', function () {
                if (state.batchDelModal) {
                    state.batchDelModal.where = inpBmWhere.value;
                    state.batchDelModal.previewCount = null;
                    syncBmButtons();
                }
            });
            var chkBmHard = host.querySelector('[data-sdu-bdel-hard]');
            if (chkBmHard) chkBmHard.addEventListener('change', function () {
                if (state.batchDelModal) {
                    state.batchDelModal.hardDelete = !!chkBmHard.checked;
                    state.batchDelModal.previewCount = null;
                    syncBmButtons();
                }
            });
            var btnBmPrev = host.querySelector('[data-sdu-bdel-preview]');
            if (btnBmPrev) btnBmPrev.addEventListener('click', function () {
                var bm = state.batchDelModal;
                if (!bm || !String(bm.where || '').trim()) {
                    setNotice('warning', 'Clausula WHERE obrigatoria (use 1=1 para toda a tabela).');
                    render();
                    return;
                }
                var act = bm.op === 'RECALL' ? 'BATCH_RECALL' : 'BATCH_DELETE';
                setLoading(true, 'Simulando ' + bm.op + ' em lote...');
                render();
                var bmTab = findTab(bm.table);
                sendAction(act, { table: bm.table, connector: (bmTab && bmTab.connector) || state.connector, sqliteFile: (bmTab && bmTab.sqliteFile) || '', where: bm.where, hardDelete: !!bm.hardDelete, dryRun: true, preview: true }).then(function (prev) {
                    setLoading(false);
                    if (!prev.ok) {
                        setNotice('error', prev.error || 'Falha ao simular ' + bm.op + '.', {
                            details: buildErrorDetails(act + ' (Preview)', prev, {
                                table: bm.table,
                                connector: (bmTab && bmTab.connector) || state.connector,
                                sqliteFile: (bmTab && bmTab.sqliteFile) || '',
                                where: bm.where
                            })
                        });
                    } else {
                        bm.previewCount = prev.affected;
                        dispatchToastAndCenter('Previa ' + bm.op + ' em ' + bm.table + ': ' + prev.affected + ' registro(s) serao afetados.', 'info', { details: 'WHERE: ' + bm.where });
                    }
                    render();
                });
            });
            var btnBmApply = host.querySelector('[data-sdu-bdel-apply]');
            if (btnBmApply) btnBmApply.addEventListener('click', function () {
                var bm = state.batchDelModal;
                if (!bm || !String(bm.where || '').trim()) {
                    setNotice('warning', 'Clausula WHERE obrigatoria (use 1=1 para toda a tabela).');
                    render();
                    return;
                }
                var act = bm.op === 'RECALL' ? 'BATCH_RECALL' : 'BATCH_DELETE';
                var scopeLbl = bm.previewCount != null ? (bm.previewCount + ' registro(s)') : ('tabela ' + bm.table);
                setLoading(true, 'Aplicando ' + bm.op + ' em ' + scopeLbl + '...');
                render();
                var bmTab2 = findTab(bm.table);
                var usedConn = (bmTab2 && bmTab2.connector) || state.connector;
                var usedFile = (bmTab2 && bmTab2.sqliteFile) || '';
                sendAction(act, { table: bm.table, connector: usedConn, sqliteFile: usedFile, where: bm.where, hardDelete: !!bm.hardDelete, dryRun: false, preview: false }).then(function (res) {
                    setLoading(false);
                    var tbl = bm.table;
                    var opLabel = bm.op;
                    if (res.ok) {
                        state.batchDelModal = null;
                        setNotice('success', res.message || (opLabel + ' em lote aplicado em ' + tbl + '.'));
                        runQueryPage(findTab(tbl));
                    } else {
                        setNotice('error', res.error || 'Falha ao aplicar ' + opLabel + ' em lote.', {
                            details: buildErrorDetails(act, res, {
                                table: tbl,
                                connector: usedConn,
                                sqliteFile: usedFile,
                                where: bm.where
                            })
                        });
                        render();
                    }
                });
            });

            host.querySelectorAll('[data-sdu-row-del]').forEach(function (btn) {
                btn.addEventListener('click', function () {
                    var tab = activeTabObj();
                    if (!tab) return;
                    var rec = Number(btn.getAttribute('data-sdu-row-del'));
                    var act = btn.getAttribute('data-sdu-del-act');
                    sendAction('TOGGLE_DELETE', { table: tab.table, connector: tab.connector || state.connector, sqliteFile: tab.sqliteFile || '', recno: rec, op: act }).then(function (res) {
                        setNotice(res.ok ? 'success' : 'error', res.ok ? act + ' RecNo ' + rec + ' concluido.' : res.error);
                        runQueryPage(tab);
                    });
                });
            });

            var txtSql = host.querySelector('[data-sdu-sql]');
            var hlSql = host.querySelector('[data-sdu-sql-hl]');
            if (txtSql) {
                txtSql.addEventListener('input', function () {
                    state.sqlText = txtSql.value;
                    if (hlSql) hlSql.innerHTML = highlightSqlLocal(txtSql.value) + '\n';
                });
                txtSql.addEventListener('scroll', function () {
                    if (hlSql) {
                        hlSql.scrollTop = txtSql.scrollTop;
                        hlSql.scrollLeft = txtSql.scrollLeft;
                    }
                });
            }
            var btnSidebar = host.querySelector('[data-sdu-toggle-sidebar]');
            if (btnSidebar) btnSidebar.addEventListener('click', function () { state.sidebarHidden = !state.sidebarHidden; render(); });
            var btnVGrid = host.querySelector('[data-sdu-toggle-vgrid]');
            if (btnVGrid) btnVGrid.addEventListener('click', function () { state.verticalGrid = !state.verticalGrid; render(); });

            host.querySelectorAll('[data-sdu-pagesize]').forEach(function (sel) {
                sel.addEventListener('change', function () {
                    var sz = Number(sel.value) || 50;
                    state.pageSize = sz;
                    var sIdx = activeSqlResIdx();
                    if (sIdx >= 0 && state.sqlResults[sIdx]) {
                        runSql(1, sIdx);
                    } else {
                        var tab = activeTabObj();
                        if (tab) { tab.page = 1; runQueryPage(tab); }
                    }
                });
            });

            var btnNewRow = host.querySelector('[data-sdu-new-row]');
            if (btnNewRow) btnNewRow.addEventListener('click', function () {
                var tab = activeTabObj();
                if (!tab || !isActiveWriteAllowed(tab)) return;
                var vals = {};
                var colNames = (tab.columns && tab.columns.length)
                    ? tab.columns.map(function (c) { return typeof c === 'string' ? c : c.name; })
                    : (tab.metaFields || []).map(function (f) { return f.name; });
                colNames.forEach(function (cn) {
                    if (cn === 'R_E_C_N_O_') vals[cn] = '(auto)';
                    else if (cn === 'D_E_L_E_T_') vals[cn] = ' ';
                    else vals[cn] = '';
                });
                state.editingRow = { table: tab.table, recno: 0, isNew: true, values: vals, maximized: false, filter: '', dx: 0, dy: 0 };
                render();
            });

            host.querySelectorAll('[data-sdu-cell-col]').forEach(function (td) {
                td.addEventListener('dblclick', function () {
                    var tab = activeTabObj();
                    if (!tab || !isActiveWriteAllowed(tab)) return;
                    if (td.querySelector('input')) return;
                    var rIdx = Number(td.getAttribute('data-sdu-cell-row'));
                    var col = td.getAttribute('data-sdu-cell-col');
                    var row = tab.rows[rIdx];
                    if (!row || !col) return;
                    var oldVal = row[col] == null ? '' : String(row[col]);
                    var inp = document.createElement('input');
                    inp.type = 'text';
                    inp.className = 'form-control form-control-sm fwwebex-dbsdu-cell-input';
                    inp.value = oldVal;
                    td.textContent = '';
                    td.appendChild(inp);
                    inp.focus();
                    inp.select();
                    var committed = false;
                    function finish(saveIt) {
                        if (committed) return;
                        committed = true;
                        var nextVal = inp.value;
                        if (!saveIt || nextVal === oldVal) {
                            td.textContent = oldVal;
                            return;
                        }
                        var recno = Number(row.R_E_C_N_O_) || 0;
                        var payloadData = {};
                        payloadData[col] = nextVal;
                        setLoading(true, 'Salvando ' + col + ' (RecNo ' + recno + ')...');
                        sendAction('SAVE_ROW', { table: tab.table, connector: tab.connector || state.connector, sqliteFile: tab.sqliteFile || '', recno: recno, data: payloadData }).then(function (res) {
                            setLoading(false);
                            if (res.ok) {
                                row[col] = nextVal;
                                setNotice('success', col + ' atualizado (RecNo ' + recno + ').');
                            } else {
                                setNotice('error', res.error || 'Falha ao salvar celula.', { details: buildErrorDetails('SAVE_ROW', res, { table: tab.table, connector: tab.connector, sqliteFile: tab.sqliteFile }) });
                            }
                            render();
                        });
                    }
                    inp.addEventListener('keydown', function (ev) {
                        if (ev.key === 'Enter') { ev.preventDefault(); finish(true); }
                        else if (ev.key === 'Escape') { ev.preventDefault(); finish(false); }
                    });
                    inp.addEventListener('blur', function () { finish(true); });
                });
            });

            // Navegacao celula a celula nas grades do DBStudio (setas, Home/End, Enter, Esc, Ctrl+C)
            host.querySelectorAll('.fwwebex-dbsdu-grid-wrap table tbody').forEach(function (tbEl) {
                function activateSduCell(td, opts) {
                    if (!td) return;
                    var o = opts || {};
                    tbEl.querySelectorAll('td.fwwebex-dbsdu-cell-selected').forEach(function (el) {
                        el.classList.remove('fwwebex-dbsdu-cell-selected');
                        if (el.removeAttribute) el.removeAttribute('tabindex');
                    });
                    tbEl.querySelectorAll('tr.fwwebex-dbsdu-row-selected').forEach(function (rEl) {
                        rEl.classList.remove('fwwebex-dbsdu-row-selected');
                    });
                    var tr = td.parentElement || (td.closest ? td.closest('tr') : null);
                    if (tr && tr.classList) tr.classList.add('fwwebex-dbsdu-row-selected');
                    var allRows = Array.prototype.slice.call(tbEl.querySelectorAll('tr')).filter(function (r) {
                        return r.children && r.children.length > 0;
                    });
                    var navRowIdx = tr ? allRows.indexOf(tr) : -1;
                    if (navRowIdx >= 0) {
                        var curTab = activeTabObj();
                        if (curTab && curTab.subTab === 'data') {
                            syncChildTabsFromParent(curTab, navRowIdx);
                        }
                    }
                    if (td.classList) td.classList.add('fwwebex-dbsdu-cell-selected');
                    if (td.setAttribute) td.setAttribute('tabindex', '0');
                    if (o.focus !== false && typeof td.focus === 'function') {
                        try { td.focus({ preventScroll: true }); } catch (_e) { td.focus(); }
                    }
                    if (o.scroll !== false && typeof td.scrollIntoView === 'function') {
                        try { td.scrollIntoView({ block: 'nearest', inline: 'nearest' }); } catch (_e2) { td.scrollIntoView(false); }
                    }
                }

                tbEl.addEventListener('click', function (ev) {
                    if (ev.target && ev.target.closest && ev.target.closest('button, input, select, textarea, a')) return;
                    var td = ev.target && ev.target.closest ? ev.target.closest('td') : null;
                    if (td) activateSduCell(td, { focus: true, scroll: true });
                });

                tbEl.addEventListener('keydown', function (ev) {
                    if (ev.target && ev.target.closest && ev.target.closest('input, select, textarea')) {
                        if (ev.key === 'Escape') {
                            var pTd = ev.target.closest('td');
                            if (pTd) {
                                if (ev.preventDefault) ev.preventDefault();
                                activateSduCell(pTd, { focus: true, scroll: false });
                            }
                        }
                        return;
                    }
                    var curTd = (ev.target && ev.target.closest ? ev.target.closest('td') : null)
                        || (tbEl.querySelector ? tbEl.querySelector('td.fwwebex-dbsdu-cell-selected') : null);
                    if (!curTd) return;
                    var curTr = curTd.parentElement || (curTd.closest ? curTd.closest('tr') : null);
                    if (!curTr) return;
                    var rows = Array.prototype.slice.call(tbEl.querySelectorAll('tr')).filter(function (r) {
                        return r.children && r.children.length > 0;
                    });
                    var rowIdx = rows.indexOf(curTr);
                    var cells = Array.prototype.slice.call(curTr.children || []);
                    var colIdx = cells.indexOf(curTd);
                    if (rowIdx < 0 || colIdx < 0) return;

                    if ((ev.ctrlKey || ev.metaKey) && (ev.key === 'c' || ev.key === 'C')) {
                        var selTxt = (typeof window !== 'undefined' && window.getSelection) ? String(window.getSelection()).trim() : '';
                        if (!selTxt) {
                            var txt = String(curTd.textContent || '').trim();
                            if (txt && typeof navigator !== 'undefined' && navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
                                try { navigator.clipboard.writeText(txt); } catch (_cp) {}
                            }
                        }
                        return;
                    }

                    if (ev.key === 'Enter') {
                        if (curTd.classList && curTd.classList.contains('fwwebex-dbsdu-cell-editable')) {
                            if (ev.preventDefault) ev.preventDefault();
                            if (typeof curTd.dispatchEvent === 'function' && typeof Event === 'function') {
                                curTd.dispatchEvent(new Event('dblclick', { bubbles: true }));
                            }
                        }
                        return;
                    }

                    var tRow = rowIdx;
                    var tCol = colIdx;
                    if (ev.key === 'ArrowRight') {
                        tCol = Math.min(cells.length - 1, colIdx + 1);
                    } else if (ev.key === 'ArrowLeft') {
                        tCol = Math.max(0, colIdx - 1);
                    } else if (ev.key === 'ArrowDown') {
                        tRow = Math.min(rows.length - 1, rowIdx + 1);
                    } else if (ev.key === 'ArrowUp') {
                        tRow = Math.max(0, rowIdx - 1);
                    } else if (ev.key === 'Home') {
                        tCol = 0;
                        if (ev.ctrlKey) tRow = 0;
                    } else if (ev.key === 'End') {
                        if (ev.ctrlKey) tRow = rows.length - 1;
                        var endCells = Array.prototype.slice.call((rows[tRow] && rows[tRow].children) || []);
                        tCol = Math.max(0, endCells.length - 1);
                    } else if (ev.key === 'PageDown') {
                        tRow = Math.min(rows.length - 1, rowIdx + 10);
                    } else if (ev.key === 'PageUp') {
                        tRow = Math.max(0, rowIdx - 10);
                    } else if (ev.key === 'Tab') {
                        if (ev.shiftKey) {
                            if (colIdx > 0) {
                                tCol = colIdx - 1;
                            } else if (rowIdx > 0) {
                                tRow = rowIdx - 1;
                                var prevCells = Array.prototype.slice.call((rows[tRow] && rows[tRow].children) || []);
                                tCol = Math.max(0, prevCells.length - 1);
                            }
                        } else {
                            if (colIdx + 1 < cells.length) {
                                tCol = colIdx + 1;
                            } else if (rowIdx + 1 < rows.length) {
                                tRow = rowIdx + 1;
                                tCol = 0;
                            }
                        }
                    } else {
                        return;
                    }
                    if (ev.preventDefault) ev.preventDefault();
                    var nTr = rows[tRow];
                    if (!nTr) return;
                    var nCells = Array.prototype.slice.call(nTr.children || []);
                    var nTd = nCells[Math.min(tCol, Math.max(0, nCells.length - 1))];
                    if (nTd) activateSduCell(nTd, { focus: true, scroll: true });
                });
            });

            host.querySelectorAll('[data-sdu-row-edit]').forEach(function (btn) {
                btn.addEventListener('click', function () {
                    var tab = activeTabObj();
                    if (!tab) return;
                    var idx = Number(btn.getAttribute('data-sdu-row-edit'));
                    var row = tab.rows[idx];
                    if (!row) return;
                    var vals = {};
                    Object.keys(row).forEach(function (k) { vals[k] = row[k] == null ? '' : String(row[k]); });
                    var recVal = Number(row.R_E_C_N_O_ != null ? row.R_E_C_N_O_ : (row.r_e_c_n_o_ != null ? row.r_e_c_n_o_ : 0)) || 0;
                    state.editingRow = { table: tab.table, recno: recVal, rowLabel: 'Linha ' + (idx + 1), readOnly: (!isActiveWriteAllowed(tab) || btn.getAttribute('data-sdu-row-view') === '1'), values: vals, maximized: false, filter: '', dx: 0, dy: 0 };
                    render();
                });
            });

            host.querySelectorAll('[data-sdu-sql-view]').forEach(function (btn) {
                btn.addEventListener('click', function () {
                    var sIdx = activeSqlResIdx();
                    var curSqlRes = sIdx >= 0 ? state.sqlResults[sIdx] : null;
                    if (!curSqlRes) return;
                    var idx = Number(btn.getAttribute('data-sdu-sql-view'));
                    var row = curSqlRes.rows[idx];
                    if (!row) return;
                    var vals = {};
                    Object.keys(row).forEach(function (k) { vals[k] = row[k] == null ? '' : String(row[k]); });
                    var recVal = Number(row.R_E_C_N_O_ != null ? row.R_E_C_N_O_ : (row.r_e_c_n_o_ != null ? row.r_e_c_n_o_ : 0)) || 0;
                    state.editingRow = { table: curSqlRes.title || 'Consulta SQL', recno: recVal, rowLabel: 'Linha ' + (idx + 1), readOnly: true, values: vals, maximized: false, filter: '', dx: 0, dy: 0 };
                    render();
                });
            });

            host.querySelectorAll('[data-sdu-edit-field]').forEach(function (inp) {
                inp.addEventListener('input', function () {
                    if (state.editingRow) {
                        var fld = inp.getAttribute('data-sdu-edit-field');
                        if (fld) state.editingRow.values[fld] = inp.value;
                    }
                });
            });

            var inpEditFilter = host.querySelector('[data-sdu-edit-filter]');
            if (inpEditFilter) inpEditFilter.addEventListener('input', function () {
                if (!state.editingRow) return;
                state.editingRow.filter = inpEditFilter.value;
                var q = String(inpEditFilter.value || '').trim().toUpperCase();
                host.querySelectorAll('[data-sdu-edit-col]').forEach(function (colEl) {
                    var cname = (colEl.getAttribute('data-sdu-edit-col') || '').toUpperCase();
                    var ctitle = (colEl.getAttribute('data-sdu-edit-title') || '').toUpperCase();
                    var match = !q || cname.indexOf(q) >= 0 || ctitle.indexOf(q) >= 0;
                    colEl.classList.toggle('d-none', !match);
                });
            });

            var btnEditMax = host.querySelector('[data-sdu-edit-max]');
            if (btnEditMax) btnEditMax.addEventListener('click', function () {
                if (!state.editingRow) return;
                state.editingRow.maximized = !state.editingRow.maximized;
                render();
            });

            host.querySelectorAll('[data-sdu-modal-drag]').forEach(function (dragHdr) {
                var modalKind = dragHdr.getAttribute('data-sdu-modal-drag') || 'edit';
                var dragModal = host.querySelector('[data-sdu-drag-modal="' + modalKind + '"]') || host.querySelector('[data-sdu-edit-modal]');
                if (!dragModal) return;
                function getModalState() {
                    return modalKind === 'batchdel' ? state.batchDelModal : (modalKind === 'replace' ? state.replaceModal : state.editingRow);
                }
                if (root.Modal && typeof root.Modal.bindDrag === 'function') {
                    root.Modal.bindDrag(dragHdr, dragModal, {
                        isMaximized: function () { var ms = getModalState(); return !ms || !!ms.maximized; },
                        getPos: function () { var ms = getModalState(); return { dx: (ms && ms.dx) || 0, dy: (ms && ms.dy) || 0 }; },
                        onMove: function (nx, ny) { var ms = getModalState(); if (ms) { ms.dx = nx; ms.dy = ny; } },
                        onToggleMaximize: function () { var ms = getModalState(); if (ms) { ms.maximized = !ms.maximized; render(); } }
                    });
                }
            });

            host.querySelectorAll('[data-sdu-edit-cancel]').forEach(function (btn) {
                btn.addEventListener('click', function () { state.editingRow = null; render(); });
            });

            var btnEditSave = host.querySelector('[data-sdu-edit-save]');
            if (btnEditSave) btnEditSave.addEventListener('click', function () {
                if (!state.editingRow) return;
                var updated = {};
                host.querySelectorAll('[data-sdu-edit-field]').forEach(function (inp) {
                    var fld = inp.getAttribute('data-sdu-edit-field');
                    if (fld && fld !== 'R_E_C_N_O_' && fld !== 'D_E_L_E_T_') {
                        updated[fld] = inp.value;
                    }
                });
                var tbl = state.editingRow.table;
                var recno = state.editingRow.recno;
                setLoading(true, 'Salvando registro RecNo ' + recno + '...');
                render();
                var edTab2 = findTab(tbl); sendAction('SAVE_ROW', { table: tbl, connector: (edTab2 && edTab2.connector) || state.connector, sqliteFile: (edTab2 && edTab2.sqliteFile) || '', recno: recno, data: updated }).then(function (res) {
                    setLoading(false);
                    if (res.ok) {
                        state.editingRow = null;
                        var savedRec = res.recno || recno;
                        setNotice('success', recno > 0 ? ('Registro RecNo ' + savedRec + ' atualizado.') : ('Novo registro incluido (RecNo ' + savedRec + ').'));
                        runQueryPage(findTab(tbl));
                    } else {
                        setNotice('error', res.error || 'Falha ao salvar registro.', { details: buildErrorDetails('SAVE_ROW', res, { table: tbl, connector: (edTab2 && edTab2.connector) || state.connector, sqliteFile: (edTab2 && edTab2.sqliteFile) || '' }) });
                        render();
                    }
                });
            });

            var btnSql = host.querySelector('[data-sdu-exec-sql]');
            if (btnSql) btnSql.addEventListener('click', function () { runSql(1); });
            var btnSqlPrev = host.querySelector('[data-sdu-sql-prev]');
            if (btnSqlPrev) btnSqlPrev.addEventListener('click', function () {
                var sIdx = activeSqlResIdx();
                var r = sIdx >= 0 ? state.sqlResults[sIdx] : null;
                if (r && r.page > 1) runSql(r.page - 1, sIdx);
            });
            var btnSqlNext = host.querySelector('[data-sdu-sql-next]');
            if (btnSqlNext) btnSqlNext.addEventListener('click', function () {
                var sIdx = activeSqlResIdx();
                var r = sIdx >= 0 ? state.sqlResults[sIdx] : null;
                if (r && r.hasNext) runSql(r.page + 1, sIdx);
            });
            var btnFmt = host.querySelector('[data-sdu-fmt-sql]');
            if (btnFmt) btnFmt.addEventListener('click', function () { state.sqlText = formatSqlLocal(state.sqlText); render(); });
            var btnClearSql = host.querySelector('[data-sdu-clear-sql]');
            if (btnClearSql) btnClearSql.addEventListener('click', function () { state.sqlText = ''; render(); });
            var selHist = host.querySelector('[data-sdu-hist]');
            if (selHist) selHist.addEventListener('change', function () {
                var idx = Number(selHist.value);
                if (!isNaN(idx) && state.sqlHistory[idx]) { state.sqlText = state.sqlHistory[idx]; render(); }
            });
        }

        if (typeof document !== 'undefined' && typeof document.addEventListener === 'function') {
            document.addEventListener('fwwebex:msgcenter:change', function (ev) {
                var meta = getMsgMeta();
                var cnt = (ev && ev.detail && typeof ev.detail.count === 'number') ? ev.detail.count : meta.count;
                var badge = host.querySelector('[data-sdu-msgcount]');
                if (badge) {
                    badge.textContent = cnt > 0 ? String(cnt) : '';
                    badge.style.display = cnt > 0 ? '' : 'none';
                    badge.className = 'fwwebex-dbsdu-bell-badge is-' + meta.lastType;
                    badge.setAttribute('data-sdu-msgtype', meta.lastType);
                }
                if (cnt === 0 && state.notice) {
                    state.notice = null;
                    var banner = host.querySelector('[data-sdu-notice-banner]');
                    if (banner && typeof banner.remove === 'function') banner.remove();
                }
            });
        }

        render();
        loadStatusAndTables();
    }

    function autoInit() {
        if (typeof document === 'undefined') return;
        document.querySelectorAll('script[data-fwwebex-dbstudio-for]').forEach(function (sc) {
            try {
                var cfg = JSON.parse(sc.textContent || '{}');
                if (cfg && cfg.id) mount(cfg);
            } catch (_e) {}
        });
    }

    if (typeof document !== 'undefined') {
        if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', autoInit);
        else autoInit();
    }

    root.DBStudio = {
        __loaded: true,
        mount: mount,
        validParentheses: validParentheses,
        isReadOnlySql: isReadOnlySql,
        splitSqlStatements: splitSqlStatements,
        highlightSqlLocal: highlightSqlLocal,
        formatSqlLocal: formatSqlLocal,
        stripHtmlLocal: stripHtmlLocal,
        toDelim: toDelim,
        toXml: toXml,
        toSdf: toSdf,
        parseProtheusDate: parseProtheusDate,
        normalizeReplaceAssignments: normalizeReplaceAssignments,
        validateReplaceAssignments: validateReplaceAssignments,
        buildMultiReplaceSql: buildMultiReplaceSql,
        inferBiSchema: inferBiSchema,
        buildDefaultBiConfig: buildDefaultBiConfig,
        loadBiPreset: loadBiPreset,
        saveBiPreset: saveBiPreset,
        clearBiPreset: clearBiPreset,
        buildGroupGridConfig: buildGroupGridConfig,
        buildPivotDefaults: buildPivotDefaults,
        detectContextualViews: detectContextualViews
    };
})(typeof window !== 'undefined' ? window : global);
