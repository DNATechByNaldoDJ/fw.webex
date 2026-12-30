/*
  FWWebEx FilterBuilder - Componente Generico e Reutilizavel de Filtros SQL/WHERE
  Uso universal em WebExDBStudio, WebExBrowse, WebExDataStudio e qualquer tela FWWebEx:
    - FWWebEx.FilterBuilder.buildExpression(nodes, fieldsMeta)
    - FWWebEx.FilterBuilder.combineWhereClauses(baseWhere, extraWhere)
    - FWWebEx.FilterBuilder.mount(cfg)      -> renderiza inline em containerId
    - FWWebEx.FilterBuilder.openModal(opts) -> abre em janela modal arrastavel/expansivel
  100% offline, 7-bit ASCII.
  Released to Public Domain.
*/
(function (global) {
    'use strict';

    var root = global.FWWebEx = global.FWWebEx || {};

    var OPERATORS_BY_TYPE = {
        C: ['=', '!=', '>', '<', '>=', '<=', 'LIKE', 'NOT LIKE', 'IN', 'NOT IN'],
        N: ['=', '!=', '>', '<', '>=', '<=', 'IN', 'NOT IN'],
        D: ['=', '!=', '>', '<', '>=', '<=', 'IN', 'NOT IN'],
        L: ['=', '!=']
    };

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

    function cleanFieldIdent(name) {
        var parts = String(name == null ? '' : name).trim().toUpperCase().split('.');
        if (parts.length === 2) {
            var a = parts[0].replace(/[^A-Z0-9_]/g, '');
            var c = parts[1].replace(/[^A-Z0-9_]/g, '');
            if (a && c) return a + '.' + c;
        }
        return cleanIdent(name);
    }

    function sqlQuote(val) {
        return "'" + String(val == null ? '' : val).replace(/'/g, "''") + "'";
    }

    function normalizeFieldType(t) {
        var u = String(t || 'C').trim().toUpperCase();
        if (u === 'N' || u === 'D' || u === 'L') return u;
        return 'C';
    }

    function combineWhereClauses(baseWhere, extraWhere) {
        var b = String(baseWhere || '').trim();
        var e = String(extraWhere || '').trim();
        if (b && e) return b + ' AND (' + e + ')';
        return b || e || '';
    }

    function formatFilterValue(rawVal, fieldType, op) {
        var type = normalizeFieldType(fieldType);
        var oper = String(op || '=').trim().toUpperCase();
        var val = String(rawVal == null ? '' : rawVal).trim();

        if (oper === 'IN' || oper === 'NOT IN') {
            var items = val.split(/[,;]+/).map(function (x) { return x.trim(); }).filter(function (x) { return x !== ''; });
            if (!items.length) return '';
            var formatted = items.map(function (it) {
                if (type === 'N') {
                    var num = Number(it.replace(',', '.'));
                    return isNaN(num) ? '0' : String(num);
                }
                if (type === 'D') {
                    return sqlQuote(it.replace(/-/g, ''));
                }
                return sqlQuote(it);
            });
            return '(' + formatted.join(', ') + ')';
        }

        if (oper === 'LIKE' || oper === 'NOT LIKE') {
            var pattern = (val.indexOf('%') >= 0 || val.indexOf('_') >= 0) ? val : ('%' + val + '%');
            return sqlQuote(pattern);
        }

        if (type === 'N') {
            var n = Number(val.replace(',', '.'));
            return isNaN(n) ? '0' : String(n);
        }
        if (type === 'D') {
            return sqlQuote(val.replace(/-/g, ''));
        }
        if (type === 'L') {
            var lv = val.toUpperCase();
            return sqlQuote((lv === 'T' || lv === 'TRUE' || lv === '1' || lv === 'S') ? 'T' : 'F');
        }
        return sqlQuote(val);
    }

    function buildExpression(nodes, fieldsMeta) {
        var list = Array.isArray(nodes) ? nodes : [];
        var typeMap = {};
        (Array.isArray(fieldsMeta) ? fieldsMeta : []).forEach(function (f) {
            if (!f) return;
            var nm = cleanFieldIdent(f.name || f.field || f.data || '');
            if (nm) typeMap[nm] = normalizeFieldType(f.type || f.advplDataType || 'C');
        });

        var tokens = [];
        for (var i = 0; i < list.length; i++) {
            var node = list[i];
            if (!node) continue;
            var expr = '';
            if (node.kind === 'group') {
                var inner = buildExpression(node.children || [], fieldsMeta);
                if (inner) expr = '(' + inner + ')';
            } else {
                var fld = cleanFieldIdent(node.field || '');
                var op = String(node.op || '=').trim().toUpperCase();
                var rawVal = String(node.value == null ? '' : node.value).trim();
                if (fld && op && rawVal !== '') {
                    var fType = typeMap[fld] || normalizeFieldType(node.type || 'C');
                    var rhs = formatFilterValue(rawVal, fType, op);
                    if (rhs !== '') expr = fld + ' ' + op + ' ' + rhs;
                }
            }
            if (expr) {
                if (tokens.length > 0) {
                    var prevConn = String((list[i - 1] && list[i - 1].connector) || 'AND').trim().toUpperCase();
                    if (prevConn !== 'AND' && prevConn !== 'OR') prevConn = 'AND';
                    tokens.push(prevConn);
                }
                tokens.push(expr);
            }
        }
        return tokens.join(' ');
    }


    var LS_PRESETS_KEY = 'fwwebex.filter.presets.v1';

    function readLocalPresets() {
        try {
            if (typeof localStorage === 'undefined') return [];
            var raw = localStorage.getItem(LS_PRESETS_KEY);
            if (!raw) return [];
            var parsed = JSON.parse(raw);
            return Array.isArray(parsed) ? parsed : [];
        } catch (_e) {
            return [];
        }
    }

    function writeLocalPresets(list) {
        try {
            if (typeof localStorage !== 'undefined') {
                localStorage.setItem(LS_PRESETS_KEY, JSON.stringify(Array.isArray(list) ? list : []));
            }
        } catch (_e) {}
    }

    function upsertPreset(list, item) {
        var arr = Array.isArray(list) ? list.slice() : [];
        if (!item || !String(item.name || '').trim()) return arr;
        var normName = String(item.name).trim();
        var normTbl = cleanIdent(item.table || '');
        var id = item.id || ('flt_' + normTbl + '_' + normName.toLowerCase().replace(/[^a-z0-9]+/g, '_'));
        var entry = {
            id: id,
            name: normName,
            table: normTbl,
            extraWhere: String(item.extraWhere || ''),
            nodes: Array.isArray(item.nodes) ? JSON.parse(JSON.stringify(item.nodes)) : [],
            updatedAt: item.updatedAt || new Date().toISOString()
        };
        var idx = -1;
        for (var i = 0; i < arr.length; i++) {
            if (arr[i] && (arr[i].id === id || (cleanIdent(arr[i].table || '') === normTbl && String(arr[i].name || '').trim().toLowerCase() === normName.toLowerCase()))) {
                idx = i;
                break;
            }
        }
        if (idx >= 0) {
            arr[idx] = entry;
        } else {
            arr.unshift(entry);
        }
        return arr;
    }

    function removePreset(list, id) {
        var arr = Array.isArray(list) ? list : [];
        return arr.filter(function (it) { return it && it.id !== id; });
    }

    function normalizeFields(opts) {
        var fields = [];
        var seen = {};
        var sources = [
            Array.isArray(opts && opts.fields) ? opts.fields : [],
            Array.isArray(opts && opts.metaFields) ? opts.metaFields : [],
            Array.isArray(opts && opts.columns) ? opts.columns : []
        ];
        sources.forEach(function (arr) {
            arr.forEach(function (item) {
                var nm = cleanFieldIdent(typeof item === 'string' ? item : (item && (item.name || item.field || item.data)));
                if (!nm || seen[nm]) return;
                seen[nm] = true;
                fields.push({
                    name: nm,
                    title: String((item && typeof item === 'object' && (item.title || item.label)) || nm).trim(),
                    type: normalizeFieldType(item && typeof item === 'object' ? (item.type || item.advplDataType) : 'C')
                });
            });
        });
        if (!fields.length) {
            fields.push({ name: 'R_E_C_N_O_', title: 'R_E_C_N_O_', type: 'N' });
        }
        return fields;
    }

    function formatFieldLabel(f) {
        if (!f) return '';
        return f.title && f.title !== f.name ? (f.name + ' - ' + f.title) : f.name;
    }

    function filterFields(fields, query, limit) {
        var list = Array.isArray(fields) ? fields : [];
        var maxItems = (typeof limit === 'number' && limit > 0) ? limit : 80;
        var q = String(query == null ? '' : query).trim().toLowerCase();
        if (!q) {
            return { items: list.slice(0, maxItems), total: list.length };
        }
        var terms = q.split(/\s+/).filter(Boolean);
        var scored = [];
        for (var i = 0; i < list.length; i += 1) {
            var f = list[i];
            if (!f) continue;
            var nm = String(f.name || '').toLowerCase();
            var tt = String(f.title || '').toLowerCase();
            var hay = nm + ' ' + tt;
            var ok = true;
            for (var t = 0; t < terms.length; t += 1) {
                if (hay.indexOf(terms[t]) < 0) {
                    ok = false;
                    break;
                }
            }
            if (!ok) continue;
            var rank = 3;
            var dotIdx = nm.indexOf('.');
            var bare = dotIdx >= 0 ? nm.slice(dotIdx + 1) : nm;
            if (nm === q || bare === q) rank = 0;
            else if (nm.indexOf(q) === 0 || bare.indexOf(q) === 0) rank = 1;
            else if (nm.indexOf(q) >= 0) rank = 2;
            scored.push({ field: f, rank: rank, idx: i });
        }
        scored.sort(function (a, b) {
            if (a.rank !== b.rank) return a.rank - b.rank;
            return a.idx - b.idx;
        });
        return {
            items: scored.slice(0, maxItems).map(function (x) { return x.field; }),
            total: scored.length
        };
    }

    function renderBuilderInto(hostEl, opts) {
        var o = opts || {};
        var fields = normalizeFields(o);
        var baseWhere = String(o.baseWhere || '').trim();
        var baseLabel = String(o.baseLabel || '').trim();
        var parentTable = String(o.parentTable || '').trim();
        var table = cleanIdent(o.table || '');
        var hasBase = !!(baseWhere || parentTable || baseLabel);
        var showFooter = (o.showFooter !== false);
        var onApply = typeof o.onApply === 'function' ? o.onApply : null;
        var onChange = typeof o.onChange === 'function' ? o.onChange : null;

        function findFieldMeta(name) {
            var u = cleanFieldIdent(name);
            for (var i = 0; i < fields.length; i++) {
                if (fields[i].name === u) return fields[i];
            }
            return fields[0];
        }

        var activeMenu = null;
        function closeFieldMenu() {
            if (!activeMenu) return;
            var m = activeMenu;
            activeMenu = null;
            if (m.el && m.el.parentNode) m.el.parentNode.removeChild(m.el);
            document.removeEventListener('mousedown', m.onDocDown, true);
            window.removeEventListener('resize', m.onWinMove);
            window.removeEventListener('scroll', m.onWinMove, true);
            if (typeof m.onRestore === 'function') m.onRestore();
        }

        function createFieldCombobox(node, fMeta, onPicked) {
            var wrap = document.createElement('div');
            wrap.className = 'fwwebex-fb-field-combo';

            var inp = document.createElement('input');
            inp.type = 'text';
            inp.className = 'form-control form-control-sm fwwebex-fb-field-input';
            inp.value = formatFieldLabel(fMeta);
            inp.placeholder = 'Pesquisar campo...';
            inp.setAttribute('autocomplete', 'off');
            inp.setAttribute('spellcheck', 'false');
            inp.setAttribute('data-fb-field-search', '1');
            inp.title = formatFieldLabel(fMeta);

            var toggleBtn = document.createElement('button');
            toggleBtn.type = 'button';
            toggleBtn.className = 'fwwebex-fb-field-toggle';
            toggleBtn.tabIndex = -1;
            toggleBtn.innerHTML = '&#9662;';
            toggleBtn.title = 'Pesquisar/selecionar campo';

            wrap.appendChild(inp);
            wrap.appendChild(toggleBtn);

            var curMatches = [];
            var activeIdx = 0;
            var isOpenForThis = false;

            function restoreLabel() {
                isOpenForThis = false;
                inp.value = formatFieldLabel(findFieldMeta(node.field));
            }

            function positionMenu(menuEl) {
                var rect = wrap.getBoundingClientRect();
                var spaceBelow = window.innerHeight - rect.bottom;
                var spaceAbove = rect.top;
                var menuW = Math.min(Math.max(rect.width, 320), window.innerWidth - 16);
                var left = Math.min(Math.max(8, rect.left), window.innerWidth - menuW - 8);
                menuEl.style.width = menuW + 'px';
                menuEl.style.left = left + 'px';
                if (spaceBelow < 220 && spaceAbove > spaceBelow) {
                    menuEl.style.top = 'auto';
                    menuEl.style.bottom = Math.max(8, window.innerHeight - rect.top + 4) + 'px';
                    menuEl.style.maxHeight = Math.min(280, Math.max(120, spaceAbove - 16)) + 'px';
                } else {
                    menuEl.style.bottom = 'auto';
                    menuEl.style.top = (rect.bottom + 4) + 'px';
                    menuEl.style.maxHeight = Math.min(280, Math.max(120, spaceBelow - 16)) + 'px';
                }
            }

            function pickField(f) {
                if (!f) return;
                node.field = f.name;
                if (activeMenu && activeMenu.wrap === wrap) {
                    activeMenu.onRestore = null;
                }
                closeFieldMenu();
                onPicked(f);
            }

            function renderMenuItems(menuEl, queryText) {
                var res = filterFields(fields, queryText, 80);
                curMatches = res.items;
                activeIdx = 0;
                if (!queryText) {
                    for (var s = 0; s < curMatches.length; s += 1) {
                        if (curMatches[s].name === node.field) {
                            activeIdx = s;
                            break;
                        }
                    }
                }
                menuEl.innerHTML = '';
                if (!curMatches.length) {
                    var emp = document.createElement('div');
                    emp.className = 'fwwebex-fb-field-empty';
                    emp.textContent = 'Nenhum campo encontrado para "' + queryText + '"';
                    menuEl.appendChild(emp);
                    return;
                }
                curMatches.forEach(function (f, i) {
                    var item = document.createElement('button');
                    item.type = 'button';
                    item.className = 'fwwebex-fb-field-item' + (i === activeIdx ? ' is-active' : '') + (f.name === node.field ? ' is-selected' : '');
                    item.setAttribute('data-fb-opt-idx', String(i));
                    item.innerHTML =
                        '<span class="fwwebex-fb-field-main">' +
                            '<span class="fwwebex-fb-field-name">' + esc(f.name) + '</span>' +
                            (f.title && f.title !== f.name ? ('<span class="fwwebex-fb-field-title">' + esc(f.title) + '</span>') : '') +
                        '</span>' +
                        '<span class="fwwebex-fb-field-type">' + esc(f.type) + '</span>';
                    item.addEventListener('mousedown', function (ev) {
                        ev.preventDefault();
                        ev.stopPropagation();
                        pickField(f);
                    });
                    menuEl.appendChild(item);
                });
                if (res.total > curMatches.length) {
                    var hint = document.createElement('div');
                    hint.className = 'fwwebex-fb-field-hint';
                    hint.textContent = 'Exibindo ' + curMatches.length + ' de ' + res.total + ' campos - digite para filtrar';
                    menuEl.appendChild(hint);
                }
                var activeEl = menuEl.querySelector('.fwwebex-fb-field-item.is-active');
                if (activeEl && typeof activeEl.scrollIntoView === 'function') {
                    activeEl.scrollIntoView({ block: 'nearest' });
                }
            }

            function highlightIndex(nextIdx) {
                if (!activeMenu || !curMatches.length) return;
                if (nextIdx < 0) nextIdx = curMatches.length - 1;
                if (nextIdx >= curMatches.length) nextIdx = 0;
                activeIdx = nextIdx;
                var btns = activeMenu.el.querySelectorAll('.fwwebex-fb-field-item');
                btns.forEach(function (b, i) {
                    var isAct = (i === activeIdx);
                    b.classList.toggle('is-active', isAct);
                    if (isAct && typeof b.scrollIntoView === 'function') {
                        b.scrollIntoView({ block: 'nearest' });
                    }
                });
            }

            function openMenu(initialQuery) {
                closeFieldMenu();
                var menuEl = document.createElement('div');
                menuEl.className = 'fwwebex-fb-field-menu';
                document.body.appendChild(menuEl);
                positionMenu(menuEl);
                isOpenForThis = true;

                var onDocDown = function (ev) {
                    if (wrap.contains(ev.target) || menuEl.contains(ev.target)) return;
                    closeFieldMenu();
                };
                var onWinMove = function (ev) {
                    if (ev && ev.target && menuEl.contains(ev.target)) return;
                    if (!document.body.contains(wrap)) {
                        closeFieldMenu();
                        return;
                    }
                    positionMenu(menuEl);
                };
                activeMenu = {
                    wrap: wrap,
                    el: menuEl,
                    onDocDown: onDocDown,
                    onWinMove: onWinMove,
                    onRestore: restoreLabel
                };
                document.addEventListener('mousedown', onDocDown, true);
                window.addEventListener('resize', onWinMove);
                window.addEventListener('scroll', onWinMove, true);
                renderMenuItems(menuEl, initialQuery || '');
            }

            inp.addEventListener('focus', function () {
                if (!isOpenForThis) {
                    inp.select();
                    openMenu('');
                }
            });
            inp.addEventListener('click', function () {
                if (!isOpenForThis) {
                    inp.select();
                    openMenu('');
                }
            });
            inp.addEventListener('input', function () {
                if (!isOpenForThis || !activeMenu || activeMenu.wrap !== wrap) {
                    openMenu(inp.value);
                } else {
                    renderMenuItems(activeMenu.el, inp.value);
                }
            });
            inp.addEventListener('keydown', function (ev) {
                if (ev.key === 'ArrowDown') {
                    ev.preventDefault();
                    if (!isOpenForThis) openMenu('');
                    else highlightIndex(activeIdx + 1);
                } else if (ev.key === 'ArrowUp') {
                    ev.preventDefault();
                    if (!isOpenForThis) openMenu('');
                    else highlightIndex(activeIdx - 1);
                } else if (ev.key === 'Enter') {
                    if (isOpenForThis && curMatches[activeIdx]) {
                        ev.preventDefault();
                        pickField(curMatches[activeIdx]);
                    }
                } else if (ev.key === 'Escape') {
                    if (isOpenForThis) {
                        ev.preventDefault();
                        ev.stopPropagation();
                        closeFieldMenu();
                    }
                }
            });
            toggleBtn.addEventListener('mousedown', function (ev) {
                ev.preventDefault();
                ev.stopPropagation();
                if (isOpenForThis) {
                    closeFieldMenu();
                } else {
                    inp.focus();
                    inp.select();
                    openMenu('');
                }
            });

            return wrap;
        }

        var nodes = Array.isArray(o.initialNodes) && o.initialNodes.length
            ? JSON.parse(JSON.stringify(o.initialNodes))
            : [{ kind: 'cond', field: fields[0].name, op: '=', value: '', connector: 'AND' }];

        var baseHeader = baseLabel || (parentTable ? ('Filtro de Relacionamento (' + parentTable + (table ? (' -> ' + table) : '') + ')') : 'Filtro Base Ativo');
        var baseBannerHtml = hasBase
            ? '<div class="fwwebex-fb-base-banner"><strong>' + esc(baseHeader) + ':</strong> <code>' + esc(baseWhere || '(automatico)') + '</code><div class="small text-muted mt-1">As clausulas abaixo sao combinadas com <code>AND (...)</code> e preservadas automaticamente.</div></div>'
            : '';

        var footerHtml = showFooter
            ? '<div class="fwwebex-fb-footer"><span class="small text-muted">Use (+)Expr. para condicoes e (+)(Expr.) para grupos entre parenteses.</span><button type="button" class="btn btn-sm btn-primary" data-fb-apply>' + esc(o.applyLabel || (hasBase ? 'Aplicar Filtro Complementar' : 'Aplicar Filtro')) + '</button></div>'
            : '';

        var enablePresets = (o.enablePresets !== false);
        var presetsBarHtml = enablePresets
            ? [
                '<div class="fwwebex-fb-presets-bar">',
                '  <select class="form-select form-select-sm" data-fb-preset-sel title="Filtros salvos no profile do usuario"><option value="">Filtros salvos...</option></select>',
                '  <button type="button" class="btn btn-sm btn-outline-info" data-fb-preset-load title="Carregar filtro salvo selecionado">Carregar</button>',
                '  <input type="text" class="form-control form-control-sm" data-fb-preset-name placeholder="Nome para salvar no profile...">',
                '  <button type="button" class="btn btn-sm btn-outline-success" data-fb-preset-save title="Salvar filtro atual no profile do usuario">Salvar</button>',
                '  <button type="button" class="btn btn-sm btn-outline-danger" data-fb-preset-del title="Excluir filtro salvo selecionado">Excluir</button>',
                '  <div class="fwwebex-fb-preset-msg text-muted d-none" data-fb-preset-msg></div>',
                '</div>'
            ].join('')
            : '';

        hostEl.innerHTML = [
            '<div class="fwwebex-fb-root">',
            baseBannerHtml,
            presetsBarHtml,
            '  <div class="fwwebex-fb-toolbar">',
            '    <button type="button" class="btn btn-sm btn-primary" data-fb-add-expr>(+)Expr.</button>',
            '    <button type="button" class="btn btn-sm btn-outline-primary" data-fb-add-group>(+)(Expr.)</button>',
            '    <button type="button" class="btn btn-sm btn-outline-danger ms-auto" data-fb-clear-all>Limpar Clausulas</button>',
            '  </div>',
            '  <div class="fwwebex-fb-preview-box">',
            '    <div class="fwwebex-fb-preview-lbl">Filter Expression Preview' + (hasBase ? ' (WHERE Final Combinado)' : '') + '</div>',
            '    <textarea class="fwwebex-fb-preview" data-fb-preview spellcheck="false" readonly></textarea>',
            '  </div>',
            '  <div class="fwwebex-fb-rows" data-fb-rows></div>',
            footerHtml,
            '</div>'
        ].join('');

        function getResult() {
            var extraExpr = buildExpression(nodes, fields);
            var combined = hasBase ? combineWhereClauses(baseWhere, extraExpr) : extraExpr;
            return {
                baseWhere: baseWhere,
                extraWhere: extraExpr,
                combinedWhere: combined,
                nodes: JSON.parse(JSON.stringify(nodes))
            };
        }

        function updatePreview() {
            var res = getResult();
            var prev = hostEl.querySelector('[data-fb-preview]');
            if (prev) prev.value = res.combinedWhere || '-- (sem clausulas preenchidas)';
            if (onChange) onChange(res);
        }

        function renderNodeList(container, list) {
            container.innerHTML = '';
            list.forEach(function (node, idx) {
                var isLast = (idx === list.length - 1);
                if (node.kind === 'group') {
                    var grp = document.createElement('div');
                    grp.className = 'fwwebex-fb-group';

                    var head = document.createElement('div');
                    head.className = 'fwwebex-fb-group-head';
                    head.innerHTML =
                        '<div class="d-flex align-items-center gap-1">' +
                            '<span class="badge text-bg-secondary">( Grupo )</span>' +
                            '<button type="button" class="btn btn-sm btn-outline-primary py-0 px-2" data-grp-add-expr>(+)Expr.</button>' +
                            '<button type="button" class="btn btn-sm btn-outline-primary py-0 px-2" data-grp-add-group>(+)(Expr.)</button>' +
                        '</div>' +
                        '<div class="d-flex align-items-center gap-1">' +
                            '<select class="form-select form-select-sm" style="width:82px;" data-grp-conn>' +
                                '<option value="AND"' + (node.connector !== 'OR' ? ' selected' : '') + '>AND</option>' +
                                '<option value="OR"' + (node.connector === 'OR' ? ' selected' : '') + '>OR</option>' +
                            '</select>' +
                            '<button type="button" class="btn btn-sm btn-outline-danger py-0 px-2" data-grp-del title="Remover grupo">x</button>' +
                        '</div>';

                    var innerWrap = document.createElement('div');
                    innerWrap.className = 'd-flex flex-column gap-2';
                    grp.appendChild(head);
                    grp.appendChild(innerWrap);
                    container.appendChild(grp);

                    var connSel = head.querySelector('[data-grp-conn]');
                    if (connSel) {
                        connSel.style.visibility = isLast ? 'hidden' : 'visible';
                        connSel.addEventListener('change', function () {
                            node.connector = connSel.value;
                            updatePreview();
                        });
                    }
                    head.querySelector('[data-grp-add-expr]').addEventListener('click', function () {
                        node.children = node.children || [];
                        node.children.push({ kind: 'cond', field: fields[0].name, op: '=', value: '', connector: 'AND' });
                        renderAll();
                    });
                    head.querySelector('[data-grp-add-group]').addEventListener('click', function () {
                        node.children = node.children || [];
                        node.children.push({ kind: 'group', children: [{ kind: 'cond', field: fields[0].name, op: '=', value: '', connector: 'AND' }], connector: 'AND' });
                        renderAll();
                    });
                    head.querySelector('[data-grp-del]').addEventListener('click', function () {
                        list.splice(idx, 1);
                        renderAll();
                    });

                    renderNodeList(innerWrap, node.children || []);
                    return;
                }

                var fMeta = findFieldMeta(node.field);
                node.field = fMeta.name;
                var ops = OPERATORS_BY_TYPE[fMeta.type] || OPERATORS_BY_TYPE.C;
                if (ops.indexOf(node.op) < 0) node.op = ops[0];

                var rowEl = document.createElement('div');
                rowEl.className = 'fwwebex-fb-row';

                var selField = createFieldCombobox(node, fMeta, function () {
                    renderAll();
                });

                var selOp = document.createElement('select');
                selOp.className = 'form-select form-select-sm';
                ops.forEach(function (op) {
                    var opt = document.createElement('option');
                    opt.value = op;
                    opt.textContent = op;
                    if (op === node.op) opt.selected = true;
                    selOp.appendChild(opt);
                });

                var valCtrl;
                if (fMeta.type === 'L') {
                    valCtrl = document.createElement('select');
                    valCtrl.className = 'form-select form-select-sm';
                    valCtrl.innerHTML = '<option value="T">True (T)</option><option value="F">False (F)</option>';
                    valCtrl.value = (String(node.value || 'T').toUpperCase() === 'F') ? 'F' : 'T';
                    node.value = valCtrl.value;
                } else {
                    valCtrl = document.createElement('input');
                    valCtrl.className = 'form-control form-control-sm';
                    valCtrl.type = (fMeta.type === 'D' && node.op !== 'IN' && node.op !== 'NOT IN') ? 'date' : ((fMeta.type === 'N' && node.op !== 'IN' && node.op !== 'NOT IN') ? 'number' : 'text');
                    valCtrl.placeholder = (node.op === 'IN' || node.op === 'NOT IN') ? 'Ex: 001, 049, 221' : (fMeta.type === 'D' ? 'YYYYMMDD' : 'Valor...');
                    valCtrl.value = node.value != null ? String(node.value) : '';
                }

                var selConn = document.createElement('select');
                selConn.className = 'form-select form-select-sm';
                selConn.innerHTML = '<option value="AND">AND</option><option value="OR">OR</option>';
                selConn.value = node.connector === 'OR' ? 'OR' : 'AND';
                selConn.style.visibility = isLast ? 'hidden' : 'visible';

                var btnDel = document.createElement('button');
                btnDel.type = 'button';
                btnDel.className = 'btn btn-sm btn-outline-danger';
                btnDel.textContent = 'x';
                btnDel.title = 'Remover condicao';


                selOp.addEventListener('change', function () {
                    node.op = selOp.value;
                    renderAll();
                });
                valCtrl.addEventListener(fMeta.type === 'L' ? 'change' : 'input', function () {
                    node.value = valCtrl.value;
                    updatePreview();
                });
                selConn.addEventListener('change', function () {
                    node.connector = selConn.value;
                    updatePreview();
                });
                btnDel.addEventListener('click', function () {
                    list.splice(idx, 1);
                    renderAll();
                });

                rowEl.appendChild(selField);
                rowEl.appendChild(selOp);
                rowEl.appendChild(valCtrl);
                rowEl.appendChild(selConn);
                rowEl.appendChild(btnDel);
                container.appendChild(rowEl);
            });
        }

        function renderAll() {
            closeFieldMenu();
            var rowsEl = hostEl.querySelector('[data-fb-rows]');
            if (rowsEl) renderNodeList(rowsEl, nodes);
            updatePreview();
        }

        hostEl.querySelector('[data-fb-add-expr]').addEventListener('click', function () {
            nodes.push({ kind: 'cond', field: fields[0].name, op: '=', value: '', connector: 'AND' });
            renderAll();
        });
        hostEl.querySelector('[data-fb-add-group]').addEventListener('click', function () {
            nodes.push({ kind: 'group', children: [{ kind: 'cond', field: fields[0].name, op: '=', value: '', connector: 'AND' }], connector: 'AND' });
            renderAll();
        });
        hostEl.querySelector('[data-fb-clear-all]').addEventListener('click', function () {
            nodes = [];
            renderAll();
        });
        var applyBtn = hostEl.querySelector('[data-fb-apply]');
        if (applyBtn) {
            applyBtn.addEventListener('click', function () {
                var res = getResult();
                if (onApply) onApply(res);
                if (typeof o.onApplyJs === 'string' && o.onApplyJs.trim()) {
                    try {
                        var fn = new Function('result', o.onApplyJs);
                        fn(res);
                    } catch (_e) {}
                }
            });
        }

        if (enablePresets) {
            var allPresets = [];
            var selPreset = hostEl.querySelector('[data-fb-preset-sel]');
            var inpPresetName = hostEl.querySelector('[data-fb-preset-name]');
            var msgPreset = hostEl.querySelector('[data-fb-preset-msg]');

            function setPresetMsg(text, isErr) {
                if (!msgPreset) return;
                msgPreset.textContent = text || '';
                msgPreset.classList.toggle('d-none', !text);
                msgPreset.classList.toggle('text-danger', !!isErr);
                msgPreset.classList.toggle('text-muted', !isErr);
            }

            function visiblePresets() {
                return allPresets.filter(function (p) {
                    if (!p) return false;
                    var pt = cleanIdent(p.table || '');
                    return !table || !pt || pt === table;
                });
            }

            function renderPresetOptions(selectedId) {
                if (!selPreset) return;
                var list = visiblePresets();
                selPreset.innerHTML = '<option value="">Filtros salvos (' + list.length + ')...</option>';
                list.forEach(function (p) {
                    var opt = document.createElement('option');
                    opt.value = p.id || '';
                    opt.textContent = p.name + (p.extraWhere ? ('  [' + p.extraWhere.slice(0, 48) + ']') : '');
                    if (selectedId && p.id === selectedId) opt.selected = true;
                    selPreset.appendChild(opt);
                });
            }

            function loadAllPresets() {
                if (typeof o.loadPresets === 'function') {
                    Promise.resolve(o.loadPresets(table)).then(function (list) {
                        allPresets = Array.isArray(list) ? list : readLocalPresets();
                        renderPresetOptions('');
                    }).catch(function () {
                        allPresets = readLocalPresets();
                        renderPresetOptions('');
                    });
                } else {
                    allPresets = readLocalPresets();
                    renderPresetOptions('');
                }
            }

            function persistPresets(nextList, focusId, okMsg) {
                allPresets = nextList;
                writeLocalPresets(allPresets);
                renderPresetOptions(focusId || '');
                if (typeof o.savePresets === 'function') {
                    setPresetMsg('Salvando no profile...', false);
                    Promise.resolve(o.savePresets(allPresets, table)).then(function () {
                        setPresetMsg(okMsg || 'Salvo no profile do usuario.', false);
                    }).catch(function () {
                        setPresetMsg('Salvo localmente (fallback offline).', false);
                    });
                } else {
                    setPresetMsg(okMsg || 'Filtro salvo.', false);
                }
            }

            if (selPreset) {
                selPreset.addEventListener('change', function () {
                    var id = selPreset.value;
                    var found = visiblePresets().find(function (p) { return p.id === id; });
                    if (found && inpPresetName) inpPresetName.value = found.name || '';
                });
            }

            var btnLoad = hostEl.querySelector('[data-fb-preset-load]');
            if (btnLoad) {
                btnLoad.addEventListener('click', function () {
                    var id = selPreset ? selPreset.value : '';
                    var found = visiblePresets().find(function (p) { return p.id === id; });
                    if (!found) {
                        setPresetMsg('Selecione um filtro salvo para carregar.', true);
                        return;
                    }
                    nodes = Array.isArray(found.nodes) && found.nodes.length
                        ? JSON.parse(JSON.stringify(found.nodes))
                        : [{ kind: 'cond', field: fields[0].name, op: '=', value: '', connector: 'AND' }];
                    if (inpPresetName) inpPresetName.value = found.name || '';
                    renderAll();
                    setPresetMsg('Filtro "' + found.name + '" carregado.', false);
                });
            }

            var btnSave = hostEl.querySelector('[data-fb-preset-save]');
            if (btnSave) {
                btnSave.addEventListener('click', function () {
                    var nm = inpPresetName ? String(inpPresetName.value || '').trim() : '';
                    if (!nm) {
                        setPresetMsg('Informe um nome para salvar o filtro.', true);
                        if (inpPresetName) inpPresetName.focus();
                        return;
                    }
                    var cur = getResult();
                    if (!cur.extraWhere) {
                        setPresetMsg('Preencha ao menos uma condicao antes de salvar.', true);
                        return;
                    }
                    var next = upsertPreset(allPresets, {
                        name: nm,
                        table: table,
                        extraWhere: cur.extraWhere,
                        nodes: cur.nodes
                    });
                    var saved = next.find(function (p) { return cleanIdent(p.table || '') === table && p.name.toLowerCase() === nm.toLowerCase(); });
                    persistPresets(next, saved ? saved.id : '', 'Filtro "' + nm + '" salvo no profile.');
                });
            }

            var btnDel = hostEl.querySelector('[data-fb-preset-del]');
            if (btnDel) {
                btnDel.addEventListener('click', function () {
                    var id = selPreset ? selPreset.value : '';
                    if (!id) {
                        setPresetMsg('Selecione um filtro salvo para excluir.', true);
                        return;
                    }
                    var next = removePreset(allPresets, id);
                    if (inpPresetName) inpPresetName.value = '';
                    persistPresets(next, '', 'Filtro excluido do profile.');
                });
            }

            loadAllPresets();
        }

        renderAll();
        return {
            getResult: getResult,
            closeDropdown: closeFieldMenu,
            hasOpenDropdown: function () { return !!activeMenu; },
            clear: function () { nodes = []; renderAll(); },
            setNodes: function (nextNodes) { nodes = Array.isArray(nextNodes) ? JSON.parse(JSON.stringify(nextNodes)) : []; renderAll(); }
        };
    }

    function mount(cfg) {
        if (typeof document === 'undefined') return null;
        var o = cfg || {};
        var hostEl = o.container || (o.containerId ? document.getElementById(o.containerId) : null);
        if (!hostEl) return null;
        return renderBuilderInto(hostEl, o);
    }

    function openModal(opts) {
        if (typeof document === 'undefined') return null;
        var o = opts || {};
        var table = cleanIdent(o.table || '');
        var parentTable = String(o.parentTable || '').trim();
        var hasBase = !!(String(o.baseWhere || '').trim() || parentTable || String(o.baseLabel || '').trim());
        var titleText = o.title || (hasBase ? ('Filtros Complementares' + (table ? (' (' + table + ')') : '')) : ('Filtros Avancados' + (table ? (' (' + table + ')') : '')));
        var subHtml = o.subtitle || (hasBase
            ? ('Tabela vinculada a <strong>' + esc(parentTable || 'Pai') + '</strong>')
            : ('Construtor de expressoes SQL WHERE' + (table ? (' para <strong>' + esc(table) + '</strong>') : '')));

        var useDevShell = !!(root.DBStudioDev && typeof root.DBStudioDev.attachModalWindow === 'function');
        var backdrop = document.createElement('div');
        backdrop.className = useDevShell ? 'fwwebex-dev-backdrop' : 'fwwebex-fb-backdrop';

        if (useDevShell) {
            backdrop.innerHTML = [
                '<div class="fwwebex-dev-modal" role="dialog" aria-modal="true" aria-label="' + esc(titleText) + '">',
                '  <div class="fwwebex-dev-header">',
                '    <div>',
                '      <h5 class="fwwebex-dev-title">' + esc(titleText) + '</h5>',
                '      <div class="fwwebex-dev-sub">' + subHtml + '</div>',
                '    </div>',
                '    <button type="button" class="btn btn-sm btn-outline-secondary" data-dev-close>&times;</button>',
                '  </div>',
                '  <div class="fwwebex-dev-body" data-fb-modal-host></div>',
                '  <div class="fwwebex-dev-footer">',
                '    <span class="fwwebex-dev-sub">Use (+)Expr. para condicoes e (+)(Expr.) para grupos entre parenteses.</span>',
                '    <div class="fwwebex-dev-bar">',
                '      <button type="button" class="btn btn-sm btn-primary" data-fb-modal-apply>' + esc(o.applyLabel || (hasBase ? 'Aplicar Filtro Complementar' : 'Aplicar Filtro')) + '</button>',
                '      <button type="button" class="btn btn-sm btn-outline-secondary" data-dev-close>Fechar</button>',
                '    </div>',
                '  </div>',
                '</div>'
            ].join('');
        } else {
            backdrop.innerHTML = [
                '<div class="fwwebex-fb-modal" role="dialog" aria-modal="true" aria-label="' + esc(titleText) + '">',
                '  <div class="fwwebex-fb-modal-head">',
                '    <div><strong>' + esc(titleText) + '</strong><div class="small text-muted">' + subHtml + '</div></div>',
                '    <button type="button" class="btn btn-sm btn-outline-secondary" data-dev-close>&times;</button>',
                '  </div>',
                '  <div class="fwwebex-fb-modal-body" data-fb-modal-host></div>',
                '</div>'
            ].join('');
        }

        var inst = null;
        function close() {
            if (inst && typeof inst.closeDropdown === 'function') inst.closeDropdown();
            if (backdrop && backdrop.parentNode) backdrop.parentNode.removeChild(backdrop);
            document.removeEventListener('keydown', onEsc);
        }
        function onEsc(ev) {
            if (ev.key === 'Escape') {
                if (inst && typeof inst.hasOpenDropdown === 'function' && inst.hasOpenDropdown()) {
                    inst.closeDropdown();
                    return;
                }
                close();
            }
        }
        var _mdOnBg = false;
        backdrop.addEventListener('mousedown', function (ev) { _mdOnBg = (ev.target === backdrop); });
        backdrop.addEventListener('click', function (ev) { if (_mdOnBg && ev.target === backdrop) close(); _mdOnBg = false; });
        backdrop.querySelectorAll('[data-dev-close]').forEach(function (b) {
            b.addEventListener('click', close);
        });
        document.addEventListener('keydown', onEsc);
        document.body.appendChild(backdrop);

        if (useDevShell) {
            var modalEl = backdrop.querySelector('.fwwebex-dev-modal');
            var headerEl = backdrop.querySelector('.fwwebex-dev-header');
            if (modalEl && headerEl) root.DBStudioDev.attachModalWindow(modalEl, headerEl);
        }

        var hostEl = backdrop.querySelector('[data-fb-modal-host]');
        inst = renderBuilderInto(hostEl, Object.assign({}, o, {
            showFooter: !useDevShell,
            onApply: function (res) {
                close();
                if (typeof o.onApply === 'function') o.onApply(res);
            }
        }));

        var modalApply = backdrop.querySelector('[data-fb-modal-apply]');
        if (modalApply) {
            modalApply.addEventListener('click', function () {
                var res = inst ? inst.getResult() : null;
                close();
                if (res && typeof o.onApply === 'function') o.onApply(res);
            });
        }

        return { backdrop: backdrop, close: close, instance: inst };
    }

    root.FilterBuilder = {
        OPERATORS_BY_TYPE: OPERATORS_BY_TYPE,
        combineWhereClauses: combineWhereClauses,
        buildExpression: buildExpression,
        filterFields: filterFields,
        upsertPreset: upsertPreset,
        removePreset: removePreset,
        mount: mount,
        openModal: openModal
    };
})(typeof window !== 'undefined' ? window : globalThis);
