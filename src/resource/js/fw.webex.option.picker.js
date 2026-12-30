/*
  FWWebEx OptionPicker (Selecao Unica, Multipla e Reversivel de Elementos)
  Equivalente moderno do f_Opcoes() / MarkList Protheus com busca, paginacao,
  inverter selecao, reverter estado e navegacao por setas e celula.
  100% offline, theme-aware (Light / Dark / Sunset).
  Released to Public Domain.
*/
(function (global) {
    'use strict';

    var root = global.FWWebEx = global.FWWebEx || {};
    if (root.OptionPicker) return;
    var instances = {};

    function esc(v) {
        return String(v == null ? '' : v)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#39;');
    }

    function normalizeMode(m) {
        var u = String(m || 'MULTIPLE').toUpperCase();
        return u === 'SINGLE' ? 'SINGLE' : 'MULTIPLE';
    }

    function normalizeOptions(list) {
        if (!Array.isArray(list)) return [];
        return list.map(function (it, idx) {
            if (typeof it === 'string' || typeof it === 'number') {
                return {
                    key: String(it),
                    label: String(it),
                    description: '',
                    badge: '',
                    codeHint: '',
                    category: '',
                    selected: false,
                    extraValue: ''
                };
            }
            var o = it || {};
            var k = String(o.key != null ? o.key : (o.value != null ? o.value : idx));
            return {
                key: k,
                label: String(o.label != null ? o.label : k),
                description: String(o.description || ''),
                badge: String(o.badge || ''),
                codeHint: String(o.codeHint || ''),
                category: String(o.category || ''),
                selected: !!o.selected,
                extraValue: String(o.extraValue || ''),
                data: o.data != null ? o.data : null
            };
        });
    }

    function createStore(config) {
        var cfg = config || {};
        var mode = normalizeMode(cfg.mode);
        var reversible = cfg.reversible !== false;
        var extraCtrl = (cfg.extraControl && Array.isArray(cfg.extraControl.choices) && cfg.extraControl.choices.length)
            ? cfg.extraControl
            : null;
        var items = normalizeOptions(cfg.options || []);
        var selectedMap = {};
        var selectedItemsMap = {};
        var extraMap = {};

        items.forEach(function (it) {
            if (it.extraValue) extraMap[it.key] = it.extraValue;
            if (it.selected) {
                selectedMap[it.key] = true;
                selectedItemsMap[it.key] = it;
            }
        });
        var initSel = Array.isArray(cfg.selected) ? cfg.selected : (Array.isArray(cfg.selectedKeys) ? cfg.selectedKeys : null);
        if (initSel) {
            initSel.forEach(function (k) {
                var sk = String(k);
                selectedMap[sk] = true;
                var found = items.filter(function (x) { return x.key === sk; })[0];
                if (found) selectedItemsMap[sk] = found;
            });
        }
        if (mode === 'SINGLE') {
            var keys = Object.keys(selectedMap);
            if (keys.length > 1) {
                var first = keys[0];
                var firstItem = selectedItemsMap[first];
                selectedMap = {};
                selectedItemsMap = {};
                selectedMap[first] = true;
                if (firstItem) selectedItemsMap[first] = firstItem;
            }
        }

        var initialSnapshot = {
            selectedKeys: Object.keys(selectedMap).slice(),
            extraMap: Object.assign({}, extraMap)
        };
        var historyStack = [];

        function pushHistory() {
            historyStack.push({
                selectedKeys: Object.keys(selectedMap).filter(function (k) { return !!selectedMap[k]; }),
                extraMap: Object.assign({}, extraMap)
            });
            if (historyStack.length > 25) historyStack.shift();
        }

        function getSelectedList() {
            return Object.keys(selectedMap)
                .filter(function (k) { return !!selectedMap[k]; })
                .map(function (k) {
                    var base = selectedItemsMap[k] || items.filter(function (x) { return x.key === k; })[0] || { key: k, label: k };
                    var defExtra = extraCtrl ? String(extraCtrl.defaultValue || extraCtrl.choices[0] || '') : '';
                    return Object.assign({}, base, {
                        selected: true,
                        extraValue: extraMap[k] != null ? extraMap[k] : (base.extraValue || defExtra)
                    });
                });
        }

        function toggle(key, explicitState) {
            var sk = String(key);
            var cur = !!selectedMap[sk];
            var next = (typeof explicitState === 'boolean') ? explicitState : !cur;
            if (mode === 'SINGLE') {
                if (cur && !next && !reversible) {
                    return false;
                }
                pushHistory();
                selectedMap = {};
                selectedItemsMap = {};
                if (next) {
                    selectedMap[sk] = true;
                    var f = items.filter(function (x) { return x.key === sk; })[0];
                    if (f) selectedItemsMap[sk] = f;
                }
                return true;
            }
            if (cur === next) return false;
            if (cur && !next && !reversible) return false;
            pushHistory();
            if (next) {
                selectedMap[sk] = true;
                var it = items.filter(function (x) { return x.key === sk; })[0];
                if (it) selectedItemsMap[sk] = it;
            } else {
                delete selectedMap[sk];
                delete selectedItemsMap[sk];
            }
            return true;
        }

        function selectAll(visibleItems) {
            if (mode !== 'MULTIPLE') return false;
            pushHistory();
            (visibleItems || items).forEach(function (it) {
                selectedMap[it.key] = true;
                selectedItemsMap[it.key] = it;
            });
            return true;
        }

        function clearAll() {
            if (!reversible && Object.keys(selectedMap).length > 0) return false;
            pushHistory();
            selectedMap = {};
            selectedItemsMap = {};
            return true;
        }

        function invert(visibleItems) {
            if (mode !== 'MULTIPLE' || !reversible) return false;
            pushHistory();
            (visibleItems || items).forEach(function (it) {
                if (selectedMap[it.key]) {
                    delete selectedMap[it.key];
                    delete selectedItemsMap[it.key];
                } else {
                    selectedMap[it.key] = true;
                    selectedItemsMap[it.key] = it;
                }
            });
            return true;
        }

        function revert(toInitial) {
            if (!reversible) return false;
            var snap = (!toInitial && historyStack.length) ? historyStack.pop() : initialSnapshot;
            selectedMap = {};
            selectedItemsMap = {};
            extraMap = Object.assign({}, snap.extraMap || {});
            (snap.selectedKeys || []).forEach(function (k) {
                var sk = String(k);
                selectedMap[sk] = true;
                var f = items.filter(function (x) { return x.key === sk; })[0];
                if (f) selectedItemsMap[sk] = f;
            });
            return true;
        }

        function setExtraValue(key, val) {
            var sk = String(key);
            pushHistory();
            extraMap[sk] = String(val || '');
            if (!selectedMap[sk]) {
                if (mode === 'SINGLE') {
                    selectedMap = {};
                    selectedItemsMap = {};
                }
                selectedMap[sk] = true;
                var f = items.filter(function (x) { return x.key === sk; })[0];
                if (f) selectedItemsMap[sk] = f;
            }
        }

        function setItems(nextItems, append) {
            var norm = normalizeOptions(nextItems);
            items = append ? items.concat(norm) : norm;
            items.forEach(function (it) {
                if (selectedMap[it.key]) selectedItemsMap[it.key] = it;
            });
        }

        function addOption(rawItem, selectNow) {
            var norm = normalizeOptions([rawItem])[0];
            if (!norm) return null;
            var exists = items.filter(function (x) { return x.key === norm.key; })[0];
            if (!exists) items.unshift(norm);
            if (norm.extraValue) extraMap[norm.key] = norm.extraValue;
            if (selectNow) {
                pushHistory();
                if (mode === 'SINGLE') {
                    selectedMap = {};
                    selectedItemsMap = {};
                }
                selectedMap[norm.key] = true;
                selectedItemsMap[norm.key] = norm;
            }
            return norm;
        }

        return {
            mode: mode,
            reversible: reversible,
            extraCtrl: extraCtrl,
            getItems: function () { return items; },
            setItems: setItems,
            addOption: addOption,
            isSelected: function (k) { return !!selectedMap[String(k)]; },
            getExtraValue: function (k) {
                var sk = String(k);
                if (extraMap[sk] != null) return extraMap[sk];
                return extraCtrl ? String(extraCtrl.defaultValue || extraCtrl.choices[0] || '') : '';
            },
            setExtraValue: setExtraValue,
            toggle: toggle,
            selectAll: selectAll,
            clearAll: clearAll,
            invert: invert,
            revert: revert,
            getSelectedList: getSelectedList,
            getSelectedKeys: function () { return getSelectedList().map(function (x) { return x.key; }); },
            canUndo: function () { return historyStack.length > 0; }
        };
    }

    function mount(config) {
        if (typeof document === 'undefined') return null;
        var cfg = config || {};
        var host = cfg.container || (cfg.containerId ? document.getElementById(cfg.containerId) : (cfg.id ? document.getElementById(cfg.id) : null));
        if (!host) return null;

        var id = cfg.id || host.id || ('optp_' + Date.now());
        var store = createStore(cfg);
        var pageSize = Number(cfg.pageSize || 50) || 50;
        var shownLimit = pageSize;
        var totalRemote = store.getItems().length;
        var hasMoreRemote = false;
        var searchText = '';
        var selectedCat = 'ALL';
        var focusIdx = 0;
        var focusCol = 0;
        var searchTimer = null;

        var categories = [];
        store.getItems().forEach(function (it) {
            if (it.category && categories.indexOf(it.category) < 0) categories.push(it.category);
        });

        var showSearch = cfg.enableSearch !== false;
        var showSelectAll = cfg.enableSelectAll !== false && store.mode === 'MULTIPLE';
        var showClear = cfg.enableClear !== false && store.reversible;
        var showInvert = cfg.enableInvert !== false && store.mode === 'MULTIPLE' && store.reversible;
        var showRevert = cfg.enableRevert !== false && store.reversible;
        var showSummary = cfg.enableSummary !== false;
        var hideEmptySummary = !!cfg.hideEmptySummary;
        var borderless = !!cfg.borderless;
        var searchPh = String(cfg.searchPlaceholder || 'Filtrar elementos...');
        var hasToolbarActions = (showSelectAll || showClear || showInvert || showRevert);

        host.innerHTML = [
            '<div class="fwwebex-optp' + (borderless ? ' fwwebex-optp-borderless' : '') + '" data-optp-root="' + esc(id) + '">',
            (cfg.hideHeader ? '' : [
                '  <div class="fwwebex-optp-head">',
                '    <div>',
                (cfg.title ? '      <h6 class="fwwebex-optp-title">' + esc(cfg.title) + '</h6>' : ''),
                (cfg.subtitle ? '      <div class="fwwebex-optp-sub">' + esc(cfg.subtitle) + '</div>' : ''),
                '    </div>',
                '    <span class="fwwebex-optp-badge">' + (store.mode === 'SINGLE' ? 'Selecao Unica' : 'Selecao Multipla') + (store.reversible ? ' &middot; Reversivel' : '') + '</span>',
                '  </div>'
            ].join('\n')),
            '  <div class="fwwebex-optp-toolbar">',
            (showSearch ? '    <input type="search" class="form-control form-control-sm fwwebex-optp-search" placeholder="' + esc(searchPh) + '" data-optp-search>' : ''),
            (categories.length ? ('    <select class="form-select form-select-sm fwwebex-optp-cat" data-optp-cat><option value="ALL">Todas categorias</option>' + categories.map(function (c) { return '<option value="' + esc(c) + '">' + esc(c) + '</option>'; }).join('') + '</select>') : ''),
            (hasToolbarActions ? [
                '    <div class="fwwebex-optp-actions">',
                (showSelectAll ? '      <button type="button" class="btn btn-sm btn-outline-primary" data-optp-all title="Marcar visiveis (Ctrl+A)">Marcar</button>' : ''),
                (showClear ? '      <button type="button" class="btn btn-sm btn-outline-secondary" data-optp-clear title="Limpar selecao">Limpar</button>' : ''),
                (showInvert ? '      <button type="button" class="btn btn-sm btn-outline-info" data-optp-invert title="Inverter selecao (Ctrl+I)">Inverter</button>' : ''),
                (showRevert ? '      <button type="button" class="btn btn-sm btn-outline-warning" data-optp-revert title="Reverter selecao (Ctrl+Z)">Reverter</button>' : ''),
                '    </div>'
            ].join('\n') : ''),
            '  </div>',
            '  <div class="fwwebex-optp-meta">',
            '    <span data-optp-count></span>',
            '    <span>Setas navegam &middot; Espaco/Enter alterna</span>',
            '  </div>',
            '  <div class="fwwebex-optp-list" data-optp-list role="listbox" aria-multiselectable="' + (store.mode === 'MULTIPLE' ? 'true' : 'false') + '"></div>',
            (showSummary ? '  <div class="fwwebex-optp-summary" data-optp-summary></div>' : ''),
            (cfg.fieldName ? '  <input type="hidden" name="' + esc(cfg.fieldName) + '" data-optp-hidden>' : ''),
            '</div>'
        ].join('\n');

        var listEl = host.querySelector('[data-optp-list]');
        var countEl = host.querySelector('[data-optp-count]');
        var summaryEl = host.querySelector('[data-optp-summary]');
        var hiddenEl = host.querySelector('[data-optp-hidden]');
        var searchInp = host.querySelector('[data-optp-search]');
        var catSel = host.querySelector('[data-optp-cat]');

        function emitChange() {
            var sel = store.getSelectedList();
            if (hiddenEl) {
                try { hiddenEl.value = JSON.stringify(sel); } catch (_e) {}
            }
            if (typeof cfg.onChange === 'function') {
                try { cfg.onChange(sel); } catch (_e2) {}
            }
            if (cfg.onChangeJs) {
                try {
                    var fn = new Function('selection', 'pickerId', cfg.onChangeJs);
                    fn(sel, id);
                } catch (_e3) {}
            }
            if (typeof CustomEvent === 'function') {
                host.dispatchEvent(new CustomEvent('fwwebex:optionpicker:change', { bubbles: true, detail: { id: id, selection: sel } }));
            }
        }

        function getFilteredItems() {
            var all = store.getItems();
            if (typeof cfg.onLoadPage === 'function') return all;
            var q = searchText.trim().toLowerCase();
            return all.filter(function (it) {
                if (selectedCat !== 'ALL' && it.category !== selectedCat) return false;
                if (!q) return true;
                var hay = [it.key, it.label, it.description, it.badge, it.codeHint, it.category].join(' ').toLowerCase();
                return hay.indexOf(q) >= 0;
            });
        }

        function focusCell(rowIdx, colIdx, shouldFocus) {
            var rows = Array.prototype.slice.call(listEl.querySelectorAll('[data-optp-row]'));
            if (!rows.length) return;
            var maxCol = store.extraCtrl ? 1 : 0;
            focusIdx = Math.max(0, Math.min(rows.length - 1, rowIdx));
            focusCol = Math.max(0, Math.min(maxCol, colIdx));
            rows.forEach(function (r) { r.classList.remove('is-focused'); });
            listEl.querySelectorAll('.is-cell-active').forEach(function (c) { c.classList.remove('is-cell-active'); });
            var curRow = rows[focusIdx];
            curRow.classList.add('is-focused');
            var curCell = curRow.querySelector('[data-optp-cell="' + focusCol + '"]');
            if (curCell) curCell.classList.add('is-cell-active');
            if (shouldFocus) {
                if (focusCol === 1 && store.extraCtrl) {
                    var selEl = curRow.querySelector('[data-optp-extra]');
                    if (selEl && typeof selEl.focus === 'function') selEl.focus();
                } else if (typeof curRow.focus === 'function') {
                    curRow.focus();
                }
                if (typeof curRow.scrollIntoView === 'function') {
                    try { curRow.scrollIntoView({ block: 'nearest', inline: 'nearest' }); } catch (_s) { curRow.scrollIntoView(false); }
                }
            }
        }

        function renderSummary() {
            if (!summaryEl) return;
            var sel = store.getSelectedList();
            if (!sel.length) {
                if (hideEmptySummary) {
                    summaryEl.style.display = 'none';
                    summaryEl.innerHTML = '';
                } else {
                    summaryEl.style.display = '';
                    summaryEl.innerHTML = '<span class="fwwebex-optp-sub">Nenhum item selecionado.</span>';
                }
                return;
            }
            summaryEl.style.display = '';
            summaryEl.innerHTML = sel.map(function (it) {
                var extraTxt = (store.extraCtrl && it.extraValue) ? (' (' + esc(it.extraValue) + ')') : '';
                return '<span class="fwwebex-optp-chip">' + esc(it.label) + extraTxt + (store.reversible ? '<button type="button" data-optp-rm="' + esc(it.key) + '" aria-label="Remover">&times;</button>' : '') + '</span>';
            }).join('');
            summaryEl.querySelectorAll('[data-optp-rm]').forEach(function (btn) {
                btn.addEventListener('click', function () {
                    store.toggle(btn.getAttribute('data-optp-rm'), false);
                    render();
                    emitChange();
                });
            });
        }

        function render() {
            var isRemote = (typeof cfg.onLoadPage === 'function');
            var filtered = getFilteredItems();
            var visible = isRemote ? filtered : filtered.slice(0, shownLimit);
            var total = isRemote ? (totalRemote || visible.length) : filtered.length;
            var hasMore = isRemote ? hasMoreRemote : (visible.length < filtered.length);
            var selCount = store.getSelectedList().length;

            countEl.textContent = 'Exibindo ' + visible.length + ' de ' + total + ' item(ns)' + (selCount ? (' | ' + selCount + ' selecionado(s)') : '');

            if (!visible.length) {
                listEl.innerHTML = '<div class="fwwebex-optp-sub">Nenhum elemento encontrado para o filtro atual.</div>';
                renderSummary();
                return;
            }

            var inputType = store.mode === 'SINGLE' ? 'radio' : 'checkbox';
            var html = visible.map(function (it, idx) {
                var isSel = store.isSelected(it.key);
                var extraVal = store.getExtraValue(it.key);
                var extraHtml = '';
                if (store.extraCtrl) {
                    extraHtml = '<div class="fwwebex-optp-cell" data-optp-cell="1"><select class="form-select form-select-sm" style="width:auto;" data-optp-extra="' + esc(it.key) + '">' +
                        store.extraCtrl.choices.map(function (ch) {
                            return '<option value="' + esc(ch) + '"' + (String(ch) === String(extraVal) ? ' selected' : '') + '>' + esc(ch) + '</option>';
                        }).join('') + '</select></div>';
                }
                return [
                    '<div class="fwwebex-optp-item' + (isSel ? ' is-selected' : '') + '" tabindex="0" role="option" aria-selected="' + (isSel ? 'true' : 'false') + '" data-optp-row="' + idx + '" data-optp-key="' + esc(it.key) + '">',
                    '  <div class="fwwebex-optp-top">',
                    '    <label class="fwwebex-optp-cell fwwebex-optp-cell-main" data-optp-cell="0">',
                    '      <input type="' + inputType + '" name="optp_' + esc(id) + '" data-optp-chk="' + esc(it.key) + '"' + (isSel ? ' checked' : '') + '>',
                    '      <strong>' + esc(it.label) + '</strong>',
                    (it.badge ? '      <span class="fwwebex-optp-badge">' + esc(it.badge) + '</span>' : ''),
                    (it.description ? '      <span class="fwwebex-optp-desc">' + esc(it.description) + '</span>' : ''),
                    '    </label>',
                    extraHtml,
                    '  </div>',
                    (it.codeHint ? '  <div class="fwwebex-optp-code">' + esc(it.codeHint) + '</div>' : ''),
                    '</div>'
                ].join('\n');
            });

            if (hasMore) {
                html.push('<div class="fwwebex-optp-more"><button type="button" class="btn btn-sm btn-outline-primary" data-optp-more>Carregar mais (' + visible.length + ' / ' + total + ')</button></div>');
            }
            listEl.innerHTML = html.join('\n');

            listEl.querySelectorAll('[data-optp-chk]').forEach(function (inp) {
                inp.addEventListener('click', function (ev) {
                    ev.stopPropagation();
                    var pRow = inp.closest ? inp.closest('[data-optp-row]') : null;
                    var rIdx = pRow ? (Number(pRow.getAttribute('data-optp-row')) || 0) : focusIdx;
                    var k = inp.getAttribute('data-optp-chk');
                    if (store.mode === 'SINGLE') {
                        store.toggle(k);
                    } else {
                        store.toggle(k, inp.checked);
                    }
                    render();
                    focusCell(rIdx, 0, true);
                    emitChange();
                });
            });

            listEl.querySelectorAll('[data-optp-extra]').forEach(function (sel) {
                sel.addEventListener('focus', function () {
                    var pRow = sel.closest ? sel.closest('[data-optp-row]') : null;
                    var rIdx = pRow ? (Number(pRow.getAttribute('data-optp-row')) || 0) : focusIdx;
                    focusCell(rIdx, 1, false);
                });
                sel.addEventListener('change', function () {
                    var pRow = sel.closest ? sel.closest('[data-optp-row]') : null;
                    var rIdx = pRow ? (Number(pRow.getAttribute('data-optp-row')) || 0) : focusIdx;
                    store.setExtraValue(sel.getAttribute('data-optp-extra'), sel.value);
                    render();
                    focusCell(rIdx, 1, true);
                    emitChange();
                });
            });

            listEl.querySelectorAll('[data-optp-row]').forEach(function (rowEl) {
                rowEl.addEventListener('focus', function (ev) {
                    if (ev.target === rowEl) {
                        var rIdx = Number(rowEl.getAttribute('data-optp-row')) || 0;
                        focusCell(rIdx, 0, false);
                    }
                });
                rowEl.addEventListener('click', function (ev) {
                    var rIdx = Number(rowEl.getAttribute('data-optp-row')) || 0;
                    var inCell1 = !!(ev.target && ev.target.closest && ev.target.closest('[data-optp-cell="1"]'));
                    if (inCell1) {
                        focusCell(rIdx, 1, false);
                    } else {
                        focusCell(rIdx, 0, true);
                    }
                });
                rowEl.addEventListener('keydown', function (ev) {
                    var rows = Array.prototype.slice.call(listEl.querySelectorAll('[data-optp-row]'));
                    var rIdx = Number(rowEl.getAttribute('data-optp-row')) || 0;
                    var inSelect = !!(ev.target && ev.target.tagName === 'SELECT');
                    if (ev.key === 'ArrowDown') {
                        ev.preventDefault();
                        ev.stopPropagation();
                        if (rIdx + 1 < rows.length) focusCell(rIdx + 1, focusCol, true);
                        else if (hasMore) loadMore(true);
                    } else if (ev.key === 'ArrowUp') {
                        ev.preventDefault();
                        ev.stopPropagation();
                        if (rIdx > 0) focusCell(rIdx - 1, focusCol, true);
                    } else if (ev.key === 'ArrowRight' && store.extraCtrl) {
                        ev.preventDefault();
                        ev.stopPropagation();
                        focusCell(rIdx, 1, true);
                    } else if (ev.key === 'ArrowLeft') {
                        ev.preventDefault();
                        ev.stopPropagation();
                        focusCell(rIdx, 0, true);
                    } else if (ev.key === 'Home') {
                        ev.preventDefault();
                        ev.stopPropagation();
                        focusCell(0, focusCol, true);
                    } else if (ev.key === 'End') {
                        ev.preventDefault();
                        ev.stopPropagation();
                        focusCell(rows.length - 1, focusCol, true);
                    } else if (ev.key === 'PageDown') {
                        ev.preventDefault();
                        ev.stopPropagation();
                        focusCell(Math.min(rows.length - 1, rIdx + 8), focusCol, true);
                    } else if (ev.key === 'PageUp') {
                        ev.preventDefault();
                        ev.stopPropagation();
                        focusCell(Math.max(0, rIdx - 8), focusCol, true);
                    } else if ((ev.key === ' ' || ev.key === 'Enter') && !inSelect) {
                        ev.preventDefault();
                        ev.stopPropagation();
                        store.toggle(rowEl.getAttribute('data-optp-key'));
                        focusIdx = rIdx;
                        render();
                        focusCell(focusIdx, focusCol, true);
                        emitChange();
                    } else if ((ev.ctrlKey || ev.metaKey) && (ev.key === 'a' || ev.key === 'A') && store.mode === 'MULTIPLE') {
                        ev.preventDefault();
                        ev.stopPropagation();
                        store.selectAll(visible);
                        render();
                        focusCell(rIdx, focusCol, true);
                        emitChange();
                    } else if ((ev.ctrlKey || ev.metaKey) && (ev.key === 'i' || ev.key === 'I') && showInvert) {
                        ev.preventDefault();
                        ev.stopPropagation();
                        store.invert(visible);
                        render();
                        focusCell(rIdx, focusCol, true);
                        emitChange();
                    } else if ((ev.ctrlKey || ev.metaKey) && (ev.key === 'z' || ev.key === 'Z') && showRevert) {
                        ev.preventDefault();
                        ev.stopPropagation();
                        store.revert(false);
                        render();
                        focusCell(rIdx, focusCol, true);
                        emitChange();
                    }
                });
            });

            var moreBtn = listEl.querySelector('[data-optp-more]');
            if (moreBtn) {
                moreBtn.addEventListener('click', function () { loadMore(false); });
            }
            renderSummary();
        }

        function loadRemote(append, focusNext) {
            if (typeof cfg.onLoadPage !== 'function') return;
            var prevLen = store.getItems().length;
            var nextOffset = append ? prevLen : 0;
            Promise.resolve(cfg.onLoadPage({
                search: searchText.trim(),
                category: selectedCat,
                limit: pageSize,
                offset: nextOffset
            })).then(function (res) {
                var pageItems = (res && Array.isArray(res.items)) ? res.items : [];
                store.setItems(pageItems, append);
                totalRemote = (res && typeof res.total === 'number') ? res.total : store.getItems().length;
                hasMoreRemote = !!(res && res.hasMore);
                render();
                var newLen = store.getItems().length;
                if (append && focusNext && newLen > prevLen) {
                    focusCell(prevLen, focusCol, true);
                } else if (!append && newLen > 0) {
                    var active = (typeof document !== 'undefined') ? document.activeElement : null;
                    if (active !== searchInp && active !== catSel) {
                        focusCell(0, 0, true);
                    }
                }
            });
        }

        function loadMore(focusNext) {
            if (typeof cfg.onLoadPage === 'function') {
                loadRemote(true, !!focusNext);
            } else {
                var prevShown = shownLimit;
                shownLimit += pageSize;
                render();
                if (focusNext) {
                    focusCell(prevShown, focusCol, true);
                }
            }
        }

        if (searchInp) {
            searchInp.addEventListener('input', function () {
                searchText = searchInp.value || '';
                shownLimit = pageSize;
                if (typeof cfg.onLoadPage === 'function') {
                    if (searchTimer) clearTimeout(searchTimer);
                    searchTimer = setTimeout(function () { loadRemote(false); }, 250);
                } else {
                    render();
                }
            });
            searchInp.addEventListener('keydown', function (ev) {
                if (ev.key === 'ArrowDown') {
                    ev.preventDefault();
                    ev.stopPropagation();
                    focusCell(0, 0, true);
                } else if (ev.key === 'Enter' && typeof cfg.onLoadPage === 'function') {
                    ev.preventDefault();
                    if (searchTimer) clearTimeout(searchTimer);
                    loadRemote(false);
                }
            });
        }
        if (catSel) {
            catSel.addEventListener('change', function () {
                selectedCat = catSel.value || 'ALL';
                shownLimit = pageSize;
                if (typeof cfg.onLoadPage === 'function') loadRemote(false);
                else render();
            });
        }

        var btnAll = host.querySelector('[data-optp-all]');
        if (btnAll) {
            btnAll.addEventListener('click', function () {
                store.selectAll(getFilteredItems().slice(0, shownLimit));
                render();
                emitChange();
            });
        }
        var btnClr = host.querySelector('[data-optp-clear]');
        if (btnClr) {
            btnClr.addEventListener('click', function () {
                store.clearAll();
                render();
                emitChange();
            });
        }
        var btnInv = host.querySelector('[data-optp-invert]');
        if (btnInv) {
            btnInv.addEventListener('click', function () {
                store.invert(getFilteredItems().slice(0, shownLimit));
                render();
                emitChange();
            });
        }
        var btnRev = host.querySelector('[data-optp-revert]');
        if (btnRev) {
            btnRev.addEventListener('click', function () {
                store.revert(false);
                render();
                emitChange();
            });
        }

        render();
        emitChange();
        if (typeof cfg.onLoadPage === 'function' && !store.getItems().length) {
            loadRemote(false);
        }

        var api = {
            id: id,
            store: store,
            getValue: function () { return store.getSelectedList(); },
            getSelectedKeys: function () { return store.getSelectedKeys(); },
            toggle: function (k, s) { var r = store.toggle(k, s); render(); emitChange(); return r; },
            addOption: function (item, selectNow) { var r = store.addOption(item, selectNow); render(); emitChange(); return r; },
            invert: function () { var r = store.invert(getFilteredItems()); render(); emitChange(); return r; },
            revert: function (toInitial) { var r = store.revert(toInitial); render(); emitChange(); return r; },
            clear: function () { var r = store.clearAll(); render(); emitChange(); return r; },
            setSearch: function (txt, triggerReload) {
                searchText = String(txt || '');
                if (searchInp) searchInp.value = searchText;
                shownLimit = pageSize;
                if (triggerReload !== false && typeof cfg.onLoadPage === 'function') loadRemote(false);
                else render();
            },
            reload: function (resetSelection) {
                if (resetSelection) store.clearAll();
                shownLimit = pageSize;
                if (typeof cfg.onLoadPage === 'function') loadRemote(false);
                else render();
                if (resetSelection) emitChange();
            },
            focusFirst: function () { focusCell(0, 0, true); },
            refresh: render
        };
        instances[id] = api;
        return api;
    }

    function openModal(config) {
        if (typeof document === 'undefined') return null;
        var cfg = Object.assign({}, config || {});
        // Evita empilhamento de modais duplicados do OptionPicker
        var prevBackdrops = document.querySelectorAll('[data-optp-modal-backdrop]');
        for (var i = 0; i < prevBackdrops.length; i++) {
            if (prevBackdrops[i].parentNode) prevBackdrops[i].parentNode.removeChild(prevBackdrops[i]);
        }

        var titleText = String(cfg.title || 'Selecionar Opcoes');
        var subText = String(cfg.subtitle || '');
        var useDevShell = !!(root.DBStudioDev && typeof root.DBStudioDev.attachModalWindow === 'function');
        var backdrop = document.createElement('div');
        backdrop.setAttribute('data-optp-modal-backdrop', '1');
        backdrop.className = useDevShell ? 'fwwebex-dev-backdrop' : 'fwwebex-optp-backdrop';

        if (useDevShell) {
            backdrop.innerHTML = [
                '<div class="fwwebex-dev-modal" role="dialog" aria-modal="true" aria-label="' + esc(titleText) + '">',
                '  <div class="fwwebex-dev-header">',
                '    <div>',
                '      <h5 class="fwwebex-dev-title">' + esc(titleText) + '</h5>',
                (subText ? ('      <div class="fwwebex-dev-sub">' + esc(subText) + '</div>') : ''),
                '    </div>',
                '    <button type="button" class="btn btn-sm btn-outline-secondary" data-dev-close>&times;</button>',
                '  </div>',
                '  <div class="fwwebex-dev-body" data-optp-modal-host></div>',
                '  <div class="fwwebex-dev-footer">',
                '    <span class="fwwebex-dev-sub" data-optp-modal-status></span>',
                '    <div class="fwwebex-dev-bar">',
                '      <button type="button" class="btn btn-sm btn-primary" data-optp-confirm>' + esc(cfg.confirmLabel || 'Confirmar') + '</button>',
                '      <button type="button" class="btn btn-sm btn-outline-secondary" data-optp-close>' + esc(cfg.closeLabel || 'Fechar') + '</button>',
                '    </div>',
                '  </div>',
                '</div>'
            ].join('\n');
        } else {
            backdrop.innerHTML = [
                '<div class="fwwebex-optp-modal" role="dialog" aria-modal="true" aria-label="' + esc(titleText) + '">',
                '  <div class="fwwebex-optp-modal-head">',
                '    <div>',
                '      <h6 class="fwwebex-optp-title">' + esc(titleText) + '</h6>',
                (subText ? ('      <div class="fwwebex-optp-sub">' + esc(subText) + '</div>') : ''),
                '    </div>',
                '    <button type="button" class="btn btn-sm btn-outline-secondary" data-optp-close aria-label="Fechar">&times;</button>',
                '  </div>',
                '  <div data-optp-modal-host></div>',
                '  <div class="fwwebex-optp-footer">',
                '    <span class="fwwebex-optp-sub" data-optp-modal-status></span>',
                '    <div class="fwwebex-optp-actions">',
                '      <button type="button" class="btn btn-sm btn-primary" data-optp-confirm>' + esc(cfg.confirmLabel || 'Confirmar') + '</button>',
                '      <button type="button" class="btn btn-sm btn-outline-secondary" data-optp-close>' + esc(cfg.closeLabel || 'Fechar') + '</button>',
                '    </div>',
                '  </div>',
                '</div>'
            ].join('\n');
        }

        document.body.appendChild(backdrop);
        var hostEl = backdrop.querySelector('[data-optp-modal-host]');
        var statusEl = backdrop.querySelector('[data-optp-modal-status]');
        var userOnChange = cfg.onChange;
        cfg.container = hostEl;
        cfg.borderless = true;
        cfg.hideHeader = true;
        cfg.onChange = function (sel) {
            if (statusEl) statusEl.textContent = sel.length + ' item(ns) selecionado(s).';
            if (typeof userOnChange === 'function') userOnChange(sel);
        };
        var inst = mount(cfg);
        if (statusEl && inst && typeof inst.getValue === 'function') {
            statusEl.textContent = inst.getValue().length + ' item(ns) selecionado(s).';
        }

        function onKeyDown(ev) {
            if (ev && ev.key === 'Escape') close();
        }
        function close() {
            if (typeof document !== 'undefined') document.removeEventListener('keydown', onKeyDown);
            if (backdrop.parentNode) backdrop.parentNode.removeChild(backdrop);
        }
        if (typeof document !== 'undefined') document.addEventListener('keydown', onKeyDown);
        if (useDevShell) {
            var modalEl = backdrop.querySelector('.fwwebex-dev-modal');
            var headerEl = backdrop.querySelector('.fwwebex-dev-header');
            if (modalEl && headerEl) {
                root.DBStudioDev.attachModalWindow(modalEl, headerEl);
            }
        }
        var _mdOnBg = false;
        backdrop.addEventListener('mousedown', function (ev) { _mdOnBg = (ev.target === backdrop); });
        backdrop.addEventListener('click', function (ev) { if (_mdOnBg && ev.target === backdrop) close(); _mdOnBg = false; });
        var closeBtns = backdrop.querySelectorAll('[data-optp-close], [data-dev-close]');
        for (var c = 0; c < closeBtns.length; c++) {
            closeBtns[c].addEventListener('click', close);
        }
        backdrop.querySelector('[data-optp-confirm]').addEventListener('click', function () {
            var sel = inst ? inst.getValue() : [];
            close();
            if (typeof cfg.onConfirm === 'function') cfg.onConfirm(sel);
            if (cfg.onConfirmJs) {
                try { (new Function('selection', cfg.onConfirmJs))(sel); } catch (_e) {}
            }
        });
        return inst;
    }

    root.OptionPicker = {
        createStore: createStore,
        mount: mount,
        openModal: openModal,
        getInstance: function (id) { return instances[id] || null; },
        getValue: function (id) { return instances[id] ? instances[id].getValue() : []; },
        invert: function (id) { return instances[id] ? instances[id].invert() : false; },
        revert: function (id, toInitial) { return instances[id] ? instances[id].revert(toInitial) : false; },
        clear: function (id) { return instances[id] ? instances[id].clear() : false; }
    };
})(typeof window !== 'undefined' ? window : globalThis);
