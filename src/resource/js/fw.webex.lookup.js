(function (root) {
    'use strict';
    root.FWWebEx = root.FWWebEx || {};
    if (root.FWWebEx.Lookup) return;

    const registries = {};
    const byCode = {};
    const state = {};
    let seq = 0;

    const ENTITIES = {
        aacute: '\u00e1', Aacute: '\u00c1', agrave: '\u00e0', Agrave: '\u00c0',
        acirc: '\u00e2', Acirc: '\u00c2', atilde: '\u00e3', Atilde: '\u00c3',
        eacute: '\u00e9', Eacute: '\u00c9', ecirc: '\u00ea', Ecirc: '\u00ca',
        iacute: '\u00ed', Iacute: '\u00cd', oacute: '\u00f3', Oacute: '\u00d3',
        ocirc: '\u00f4', Ocirc: '\u00d4', otilde: '\u00f5', Otilde: '\u00d5',
        uacute: '\u00fa', Uacute: '\u00da', ccedil: '\u00e7', Ccedil: '\u00c7',
        nbsp: ' ', amp: '&'
    };

    function decodeEntities(str) {
        return String(str === null || str === undefined ? '' : str)
            .replace(/&([a-zA-Z]+);/g, function (m, k) { return ENTITIES[k] !== undefined ? ENTITIES[k] : m; })
            .replace(/&#(\d+);/g, function (_m, n) { return String.fromCharCode(parseInt(n, 10)); });
    }

    function esc(str) { if (typeof window !== 'undefined' && window.FWWebEx && window.FWWebEx.Safe) return window.FWWebEx.Safe.escHtml(str);
        return String(str === null || str === undefined ? '' : str)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#39;');
    }

    function sendQuery(lookupId, payload) {
        const reqId = 'lkp_' + (++seq) + '_' + Date.now();
        const body = Object.assign({ id: reqId, targetId: lookupId }, payload || {});
        const bridge = root.FWWebEx && root.FWWebEx.TWebChannel;
        if (!bridge || typeof bridge.send !== 'function' || typeof bridge.onAdvplToJs !== 'function') {
            return Promise.reject(new Error('FWWebEx.TWebChannel nao esta disponivel.'));
        }
        return new Promise(function (resolve, reject) {
            let settled = false;
            let unsubscribe = function () {};
            const finish = function (err, data) {
                if (settled) return;
                settled = true;
                clearTimeout(timer);
                unsubscribe();
                if (err) reject(err); else resolve(data);
            };
            unsubscribe = bridge.onAdvplToJs(function (codeType, codeContent) {
                if (codeType !== 'FWWEBEX_LOOKUP_QUERY_RESULT') return false;
                let parsed;
                try {
                    parsed = typeof codeContent === 'string' ? JSON.parse(codeContent) : codeContent;
                } catch (_) {
                    return false;
                }
                if (!parsed || parsed.id !== reqId) return false;
                finish(null, parsed);
                return true;
            });
            const timer = setTimeout(function () {
                finish(new Error('Timeout aguardando FWWEBEX_LOOKUP_QUERY_RESULT'));
            }, 15000);
            Promise.resolve(bridge.send('FWWEBEX_LOOKUP_QUERY', JSON.stringify(body))).catch(function (err) {
                finish(err);
            });
        });
    }

    function buildTableMarkup(columns, rows, activeIdx) {
        let html = '<table class="fwwebex-lkp-table"><thead><tr>';
        (columns || []).forEach(function (col) {
            const align = col.align === 'right' ? ' style="text-align:right;"' : (col.align === 'center' ? ' style="text-align:center;"' : '');
            html += '<th' + align + '>' + esc(decodeEntities(col.title || col.field)) + '</th>';
        });
        html += '</tr></thead><tbody>';
        if (!rows || !rows.length) {
            html += '<tr><td colspan="' + Math.max(1, (columns || []).length) + '" class="fwwebex-lkp-empty">Nenhum registro encontrado.</td></tr>';
        } else {
            rows.forEach(function (row, idx) {
                const cls = 'fwwebex-lkp-row' + (idx === activeIdx ? ' is-active' : '');
                html += '<tr class="' + cls + '" data-lkp-idx="' + idx + '">';
                (columns || []).forEach(function (col) {
                    const align = col.align === 'right' ? ' style="text-align:right;"' : (col.align === 'center' ? ' style="text-align:center;"' : '');
                    html += '<td' + align + '>' + esc(row[col.field]) + '</td>';
                });
                html += '</tr>';
            });
        }
        html += '</tbody></table>';
        return html;
    }

    function applyFillToForm(targetInputId, returnValue, fillValues) {
        const doc = root.document;
        if (!doc) return;
        const input = targetInputId && doc.getElementById ? doc.getElementById(targetInputId) : null;
        if (input) {
            input.value = returnValue === null || returnValue === undefined ? '' : String(returnValue);
            try {
                input.dispatchEvent(new root.Event('input', { bubbles: true }));
                input.dispatchEvent(new root.Event('change', { bubbles: true }));
                input.dispatchEvent(new root.Event('blur', { bubbles: true }));
            } catch (_) { /* noop */ }
        }
        if (fillValues && typeof fillValues === 'object') {
            const scope = (input && input.closest && (input.closest('form') || input.closest('.fwwebex-formview') || input.closest('.fwwebex-parambox'))) || doc;
            Object.keys(fillValues).forEach(function (fieldKey) {
                const upper = String(fieldKey).toUpperCase();
                const sel = '[data-fwwebex-fv-field="' + upper + '"], [data-fwwebex-pb-field="' + upper + '"], [name="' + upper + '"], [name="' + fieldKey + '"]';
                const el = scope.querySelector ? scope.querySelector(sel) : null;
                if (el) {
                    el.value = fillValues[fieldKey] === null || fillValues[fieldKey] === undefined ? '' : String(fillValues[fieldKey]);
                    try {
                        el.dispatchEvent(new root.Event('input', { bubbles: true }));
                        el.dispatchEvent(new root.Event('change', { bubbles: true }));
                    } catch (_) { /* noop */ }
                }
            });
        }
    }

    function showModal(modalEl) {
        if (!modalEl) return;
        if (root.bootstrap && root.bootstrap.Modal) {
            root.bootstrap.Modal.getOrCreateInstance(modalEl).show();
        } else {
            modalEl.classList.add('show');
            modalEl.style.display = 'block';
        }
    }

    function hideModal(modalEl) {
        if (!modalEl) return;
        if (root.bootstrap && root.bootstrap.Modal) {
            const inst = root.bootstrap.Modal.getInstance(modalEl);
            if (inst) inst.hide();
        } else {
            modalEl.classList.remove('show');
            modalEl.style.display = 'none';
        }
    }

    function renderState(lookupId) {
        const doc = root.document;
        const cfg = registries[lookupId];
        const st = state[lookupId];
        if (!doc || !cfg || !st) return;
        const body = doc.getElementById(lookupId + '_table');
        const info = doc.getElementById(lookupId + '_pageinfo');
        const prevBtn = doc.getElementById(lookupId + '_prev');
        const nextBtn = doc.getElementById(lookupId + '_next');
        if (body) {
            body.innerHTML = buildTableMarkup(cfg.columns, st.rows, st.activeIdx);
            body.querySelectorAll('.fwwebex-lkp-row').forEach(function (tr) {
                tr.addEventListener('click', function () {
                    st.activeIdx = parseInt(tr.getAttribute('data-lkp-idx'), 10);
                    renderState(lookupId);
                });
                tr.addEventListener('dblclick', function () {
                    st.activeIdx = parseInt(tr.getAttribute('data-lkp-idx'), 10);
                    confirmSelection(lookupId);
                });
            });
            const activeTr = body.querySelector('.fwwebex-lkp-row.is-active');
            if (activeTr && typeof activeTr.scrollIntoView === 'function') {
                activeTr.scrollIntoView({ block: 'nearest' });
            }
        }
        if (info) {
            info.textContent = 'Pagina ' + st.page + ' de ' + st.totalPages + ' (' + st.total + ' registros)';
        }
        if (prevBtn) prevBtn.disabled = st.page <= 1;
        if (nextBtn) nextBtn.disabled = st.page >= st.totalPages;
    }

    function fetchPage(lookupId, page) {
        const cfg = registries[lookupId];
        const st = state[lookupId];
        if (!cfg || !st) return Promise.resolve();
        st.page = Math.max(1, page || 1);
        const seekVal = String(st.seekValue || '').trim();
        st.seekValue = '';
        return sendQuery(lookupId, {
            action: 'query',
            term: st.term || '',
            seekValue: seekVal,
            orderField: st.orderField || '',
            page: st.page,
            pageSize: cfg.pageSize || 8
        }).then(function (res) {
            if (!res || res.ok === false) return res;
            st.rows = Array.isArray(res.rows) ? res.rows : [];
            st.total = typeof res.total === 'number' ? res.total : st.rows.length;
            st.page = typeof res.page === 'number' ? res.page : st.page;
            st.totalPages = typeof res.totalPages === 'number' ? res.totalPages : 1;
            if (typeof res.activeIndex === 'number' && res.activeIndex >= 0 && res.activeIndex < st.rows.length) {
                st.activeIdx = res.activeIndex;
            } else if (seekVal && st.rows.length > 0) {
                const rf = cfg.returnField || (cfg.columns && cfg.columns[0] && cfg.columns[0].field) || '';
                const upperSeek = seekVal.toUpperCase();
                let foundIdx = -1;
                if (rf) {
                    foundIdx = st.rows.findIndex(function (r) {
                        return r && String(r[rf] === undefined ? '' : r[rf]).trim().toUpperCase() === upperSeek;
                    });
                }
                st.activeIdx = foundIdx >= 0 ? foundIdx : 0;
            } else {
                st.activeIdx = st.rows.length > 0 ? 0 : -1;
            }
            renderState(lookupId);
            const doc = root.document;
            if (doc) {
                const body = doc.getElementById(lookupId + '_table');
                const actRow = body && body.querySelector ? body.querySelector('.fwwebex-lkp-row.is-active') : null;
                if (actRow && typeof actRow.scrollIntoView === 'function') {
                    try { actRow.scrollIntoView({ block: 'nearest' }); } catch (_) {}
                }
            }
            return res;
        });
    }

    function confirmSelection(lookupId) {
        const doc = root.document;
        const cfg = registries[lookupId];
        const st = state[lookupId];
        if (!cfg || !st || st.activeIdx < 0 || !st.rows[st.activeIdx]) return Promise.resolve(null);
        const chosen = st.rows[st.activeIdx];
        return sendQuery(lookupId, {
            action: 'select',
            row: chosen,
            targetInputId: st.targetInputId || ''
        }).then(function (res) {
            const retField = cfg.returnField || (cfg.columns[0] && cfg.columns[0].field) || '';
            const retVal = (res && res.returnValue !== undefined) ? res.returnValue : (retField ? chosen[retField] : '');
            const fillValues = (res && res.fillValues) ? res.fillValues : null;
            applyFillToForm(st.targetInputId, retVal, fillValues);
            if (doc) {
                hideModal(doc.getElementById(lookupId + '_modal'));
                const targetEl = st.targetInputId && doc.getElementById(st.targetInputId);
                if (targetEl && typeof targetEl.focus === 'function') targetEl.focus();
            }
            if (res && Array.isArray(res.reloadTargets) && root.FWWebEx.Browse && typeof root.FWWebEx.Browse.reloadTargets === 'function') {
                root.FWWebEx.Browse.reloadTargets(res.reloadTargets);
            }
            return res;
        });
    }

    function open(codeOrId, targetInputId, opts) {
        const key = String(codeOrId || '').trim();
        const lookupId = registries[key] ? key : byCode[key.toUpperCase()];
        if (!lookupId || !registries[lookupId]) return false;
        const doc = root.document;
        const st = state[lookupId];
        st.targetInputId = targetInputId || '';
        const targetEl = (doc && targetInputId) ? doc.getElementById(targetInputId) : null;
        const currentVal = String((opts && opts.seekValue) || (opts && opts.initialTerm) || (targetEl && targetEl.value) || '').trim();
        if (opts && opts.filterByInitial === true) {
            st.term = currentVal;
            st.seekValue = '';
        } else {
            st.term = '';
            st.seekValue = currentVal;
        }
        st.page = 1;
        if (doc) {
            const searchEl = doc.getElementById(lookupId + '_search');
            if (searchEl) {
                searchEl.value = st.term;
                setTimeout(function () { searchEl.focus(); }, 180);
            }
            showModal(doc.getElementById(lookupId + '_modal'));
        }
        fetchPage(lookupId, 1);
        return true;
    }

    function mount(config) {
        if (!config || !config.id) return;
        const lookupId = config.id;
        registries[lookupId] = config;
        if (config.lookupCode) {
            byCode[String(config.lookupCode).toUpperCase()] = lookupId;
        }
        const defaultOrder = (config.orders && config.orders.length > 0) ? config.orders[0].field : '';
        state[lookupId] = { rows: [], total: 0, page: 1, totalPages: 1, term: '', orderField: defaultOrder, activeIdx: -1, targetInputId: '' };

        const doc = root.document;
        if (!doc) return;
        const orderEl = doc.getElementById(lookupId + '_order');
        const searchEl = doc.getElementById(lookupId + '_search');
        const searchBtn = doc.getElementById(lookupId + '_search_btn');
        const prevBtn = doc.getElementById(lookupId + '_prev');
        const nextBtn = doc.getElementById(lookupId + '_next');
        const confirmBtn = doc.getElementById(lookupId + '_confirm');

        if (orderEl) {
            orderEl.addEventListener('change', function () {
                state[lookupId].orderField = orderEl.value;
                state[lookupId].term = searchEl ? searchEl.value : '';
                fetchPage(lookupId, 1);
            });
        }
        if (searchBtn) {
            searchBtn.addEventListener('click', function () {
                state[lookupId].term = searchEl ? searchEl.value : '';
                fetchPage(lookupId, 1);
            });
        }
        const modalEl = doc.getElementById(lookupId + '_modal');
        if (modalEl) {
            if (typeof modalEl.addEventListener === 'function') {
                modalEl.addEventListener('shown.bs.modal', function () {
                    if (searchEl && typeof searchEl.focus === 'function') searchEl.focus();
                });
                modalEl.addEventListener('keydown', function (ev) {
                    const st = state[lookupId];
                    const targetTag = ev.target && ev.target.tagName ? ev.target.tagName.toUpperCase() : '';
                    if (ev.key === 'ArrowDown' && targetTag !== 'SELECT') {
                        if (st.rows.length > 0) {
                            ev.preventDefault();
                            st.activeIdx = st.activeIdx < 0 ? 0 : Math.min(st.rows.length - 1, st.activeIdx + 1);
                            renderState(lookupId);
                        }
                    } else if (ev.key === 'ArrowUp' && targetTag !== 'SELECT') {
                        if (st.rows.length > 0) {
                            ev.preventDefault();
                            st.activeIdx = st.activeIdx <= 0 ? 0 : Math.max(0, st.activeIdx - 1);
                            renderState(lookupId);
                        }
                    } else if (ev.key === 'PageDown' && targetTag !== 'SELECT') {
                        ev.preventDefault();
                        if (st.page < st.totalPages) {
                            fetchPage(lookupId, st.page + 1);
                        } else if (st.rows.length > 0) {
                            st.activeIdx = st.rows.length - 1;
                            renderState(lookupId);
                        }
                    } else if (ev.key === 'PageUp' && targetTag !== 'SELECT') {
                        ev.preventDefault();
                        if (st.page > 1) {
                            fetchPage(lookupId, st.page - 1);
                        } else if (st.rows.length > 0) {
                            st.activeIdx = 0;
                            renderState(lookupId);
                        }
                    } else if (ev.key === 'Home' && targetTag !== 'INPUT' && targetTag !== 'SELECT') {
                        if (st.rows.length > 0) {
                            ev.preventDefault();
                            st.activeIdx = 0;
                            renderState(lookupId);
                        }
                    } else if (ev.key === 'End' && targetTag !== 'INPUT' && targetTag !== 'SELECT') {
                        if (st.rows.length > 0) {
                            ev.preventDefault();
                            st.activeIdx = st.rows.length - 1;
                            renderState(lookupId);
                        }
                    } else if (ev.key === 'Enter' && targetTag !== 'BUTTON') {
                        ev.preventDefault();
                        if (searchEl && ev.target === searchEl && st.term !== searchEl.value) {
                            st.term = searchEl.value;
                            fetchPage(lookupId, 1);
                        } else if (st.activeIdx >= 0 && st.rows.length > 0) {
                            confirmSelection(lookupId);
                        }
                    }
                });
            }
        }
        if (prevBtn) {
            prevBtn.addEventListener('click', function () {
                fetchPage(lookupId, Math.max(1, state[lookupId].page - 1));
            });
        }
        if (nextBtn) {
            nextBtn.addEventListener('click', function () {
                fetchPage(lookupId, Math.min(state[lookupId].totalPages, state[lookupId].page + 1));
            });
        }
        if (confirmBtn) {
            confirmBtn.addEventListener('click', function () {
                confirmSelection(lookupId);
            });
        }
    }

    if (root.document && typeof root.document.addEventListener === 'function') {
        root.document.addEventListener('click', function (ev) {
            const btn = ev.target && ev.target.closest ? ev.target.closest('[data-fwwebex-lookup-btn]') : null;
            if (!btn || btn.disabled) return;
            const code = btn.getAttribute('data-fwwebex-lookup-btn');
            const targetId = btn.getAttribute('data-fwwebex-lookup-target') || '';
            if (code) {
                ev.preventDefault();
                open(code, targetId);
            }
        });
        root.document.addEventListener('keydown', function (ev) {
            if (ev.key !== 'F3') return;
            const el = ev.target;
            if (!el || !el.getAttribute) return;
            const code = el.getAttribute('data-fwwebex-lookup');
            if (code && !el.readOnly && !el.disabled) {
                ev.preventDefault();
                open(code, el.id || '');
            }
        });
    }

    root.FWWebEx.Lookup = {
        mount: mount,
        open: open,
        fetchPage: fetchPage,
        confirmSelection: confirmSelection,
        buildTableMarkup: buildTableMarkup,
        applyFillToForm: applyFillToForm,
        sendQuery: sendQuery,
        registries: registries,
        byCode: byCode
    };
})(typeof window !== 'undefined' ? window : globalThis);
