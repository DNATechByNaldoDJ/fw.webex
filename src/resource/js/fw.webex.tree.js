(function (root) {
    root.FWWebEx = root.FWWebEx || {};
    if (root.FWWebEx.Tree) return;

    const stateMap = {};

    function esc(v) { if (typeof window !== 'undefined' && window.FWWebEx && window.FWWebEx.Safe) return window.FWWebEx.Safe.escHtml(v);
        return String(v == null ? '' : v)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;');
    }

    function sendAction(treeId, payload) {
        const timeout = 20000;
        const reqId = 'tr_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 7);
        const body = Object.assign({ targetId: treeId }, payload, { id: reqId });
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
                if (codeType !== 'FWWEBEX_TREE_ACTION_RESULT') return false;
                let parsed;
                try {
                    parsed = typeof codeContent === 'string' ? JSON.parse(codeContent) : codeContent;
                } catch (e) {
                    return false;
                }
                if (!parsed || parsed.id !== reqId) return false;
                finish(null, parsed);
                return true;
            });
            const timer = setTimeout(function () {
                finish(new Error('Timeout aguardando FWWEBEX_TREE_ACTION_RESULT'));
            }, timeout);
            Promise.resolve().then(function () {
                if (!settled) return bridge.send('FWWEBEX_TREE_ACTION', JSON.stringify(body));
            }).catch(function (err) {
                finish(err);
            });
        });
    }

    function showFeedback(treeId, message, type) {
        const doc = root.document;
        if (!doc || !message) return false;
        const slot = doc.getElementById ? doc.getElementById(treeId + '_feedback') : null;
        if (!slot) return false;
        const bsType = (type === 'danger' || type === 'warning' || type === 'success' || type === 'info') ? type : 'info';
        slot.innerHTML = '<div class="alert alert-' + bsType + ' fade show d-flex align-items-center justify-content-between gap-2 py-1 px-2 mb-0 small" role="alert">'
            + '<span>' + esc(message) + '</span>'
            + '<button type="button" class="btn-close flex-shrink-0" style="width:0.65em;height:0.65em;padding:0.25rem;" data-bs-dismiss="alert" aria-label="Fechar"></button></div>';
        return true;
    }

    function filterNodes(nodes, term) {
        if (!term) return nodes;
        const needle = term.toLowerCase();
        const out = [];
        (nodes || []).forEach(function (n) {
            const kids = filterNodes(n.children || [], term);
            const selfMatch = String(n.prompt || '').toLowerCase().indexOf(needle) !== -1
                || String(n.cargo || '').toLowerCase().indexOf(needle) !== -1
                || String(n.badge || '').toLowerCase().indexOf(needle) !== -1;
            if (selfMatch || kids.length > 0) {
                out.push(Object.assign({}, n, {
                    opened: kids.length > 0 ? true : n.opened,
                    children: kids
                }));
            }
        });
        return out;
    }

    const PROTHEUS_RES_COLORS = {
        BR_VERDE: '#198754',
        GREEN: '#198754',
        VERDE: '#198754',
        BR_VERMELHO: '#dc3545',
        RED: '#dc3545',
        VERMELHO: '#dc3545',
        BR_AMARELO: '#ffc107',
        YELLOW: '#ffc107',
        AMARELO: '#ffc107',
        BR_AZUL: '#0d6efd',
        BLUE: '#0d6efd',
        AZUL: '#0d6efd',
        BR_LARANJA: '#fd7e14',
        ORANGE: '#fd7e14',
        LARANJA: '#fd7e14',
        BR_CINZA: '#6c757d',
        GRAY: '#6c757d',
        CINZA: '#6c757d',
        BR_PRETO: '#212529',
        BLACK: '#212529',
        PRETO: '#212529',
        BR_BRANCO: '#f8f9fa',
        WHITE: '#f8f9fa',
        BRANCO: '#f8f9fa'
    };

    function renderNodeIcon(resName, isFolder, isOpen, iconMap) {
        let raw = String(resName || '').trim();
        if (iconMap && raw && Object.prototype.hasOwnProperty.call(iconMap, raw)) {
            raw = String(iconMap[raw] || '').trim();
        }
        if (!raw) return '';
        const upper = raw.toUpperCase();
        if (PROTHEUS_RES_COLORS[upper]) {
            const border = (upper === 'BR_BRANCO' || upper === 'WHITE' || upper === 'BRANCO') ? 'border:1px solid var(--bs-border-color);' : '';
            return '<span class="fwwebex-tree-icon"><span class="fwwebex-tree-dot" style="background-color:' + PROTHEUS_RES_COLORS[upper] + ';' + border + '"></span></span>';
        }
        if (/^(#|rgb\(|rgba\(|var\()/i.test(raw)) {
            return '<span class="fwwebex-tree-icon"><span class="fwwebex-tree-dot" style="background-color:' + esc(raw) + ';"></span></span>';
        }
        if (/^(https?:\/\/|data:image\/|\/)/i.test(raw) || /\.(png|svg|jpg|jpeg|gif|webp)$/i.test(raw)) {
            return '<span class="fwwebex-tree-icon"><img class="fwwebex-tree-img" src="' + esc(raw) + '" alt=""/></span>';
        }
        if (/\b(bi|fa|fas|far|fab|material-icons)\b/i.test(raw)) {
            return '<span class="fwwebex-tree-icon"><i class="' + esc(raw) + '"></i></span>';
        }
        if (upper === 'FOLDER' || upper === 'FOLDER-OPEN' || upper === 'FOLDER5' || upper === 'FOLDER6' || isFolder) {
            const pathD = isOpen
                ? 'M1 3.5A1.5 1.5 0 0 1 2.5 2h3.172a1.5 1.5 0 0 1 1.06.44l.829.828A.5.5 0 0 0 7.914 3.5H13.5A1.5 1.5 0 0 1 15 5v.5H2.5a1 1 0 0 0-.96.725L.5 10V3.5zm1.11 3A.5.5 0 0 1 2.59 6h12.2a.5.5 0 0 1 .48.64l-1.4 4.86a1 1 0 0 1-.96.72H1.8a.5.5 0 0 1-.48-.64l.79-5.08z'
                : 'M1 3.5A1.5 1.5 0 0 1 2.5 2h3.172a1.5 1.5 0 0 1 1.06.44l.829.828A.5.5 0 0 0 7.914 3.5H13.5A1.5 1.5 0 0 1 15 5v7a1.5 1.5 0 0 1-1.5 1.5h-11A1.5 1.5 0 0 1 1 12V3.5z';
            return '<span class="fwwebex-tree-icon" style="color:var(--fwwebex-accent);"><svg width="14" height="14" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><path d="' + pathD + '"/></svg></span>';
        }
        if (upper === 'FILE') {
            return '<span class="fwwebex-tree-icon" style="opacity:0.75;"><svg width="13" height="13" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><path d="M4 1h5.5L13 4.5V14a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V2a1 1 0 0 1 1-1zm5 1.5V5h2.5L9 2.5z"/></svg></span>';
        }
        return '';
    }

    function buildTreeMarkup(treeId, nodes, selectedCargo, openMap, forceOpen, iconMap) {
        if (!Array.isArray(nodes) || nodes.length === 0) {
            return '<div class="small text-muted px-2 py-2">Nenhum item encontrado.</div>';
        }
        function renderList(list, cls) {
            let html = '<ul class="' + cls + '">';
            list.forEach(function (n) {
                const cargo = String(n.cargo || '');
                const hasKids = Array.isArray(n.children) && n.children.length > 0;
                const isOpen = forceOpen ? true : (openMap[cargo] !== undefined ? !!openMap[cargo] : !!n.opened);
                const selCls = selectedCargo === cargo ? ' is-selected' : '';
                const glyph = hasKids ? (isOpen ? '[-]' : '[+]') : '';
                const badgeHtml = n.badge ? '<span class="fwwebex-tree-badge">' + esc(n.badge) + '</span>' : '';
                html += '<li>';
                html += '<div class="fwwebex-tree-row' + selCls + '" data-fwwebex-tree-node="' + esc(cargo) + '">';
                const resIcon = isOpen ? (n.iconOpen || n.icon) : (n.icon || n.iconOpen);
                const iconHtml = renderNodeIcon(resIcon, hasKids || !!n.isFolder, isOpen, iconMap);
                html += '<button type="button" class="fwwebex-tree-toggle" data-fwwebex-tree-toggle="' + esc(cargo) + '" aria-label="Alternar">' + glyph + '</button>';
                html += iconHtml;
                html += '<span class="fwwebex-tree-label">' + esc(n.prompt || cargo) + '</span>';
                html += badgeHtml;
                html += '</div>';
                if (hasKids && isOpen) {
                    html += renderList(n.children, 'fwwebex-tree-children');
                }
                html += '</li>';
            });
            html += '</ul>';
            return html;
        }
        return renderList(nodes, 'fwwebex-tree-list');
    }

    function setOpenRecursive(nodes, openMap, value) {
        (nodes || []).forEach(function (n) {
            if (Array.isArray(n.children) && n.children.length > 0) {
                openMap[String(n.cargo || '')] = value;
                setOpenRecursive(n.children, openMap, value);
            }
        });
    }

    function render(treeId) {
        const doc = root.document;
        const st = stateMap[treeId];
        if (!doc || !st) return false;
        const host = doc.getElementById ? doc.getElementById(treeId + '_nodes') : null;
        if (!host) return false;
        const visible = filterNodes(st.nodes, st.filterTerm);
        host.innerHTML = buildTreeMarkup(treeId, visible, st.selectedCargo, st.openMap, !!st.filterTerm, st.iconMap);
        return true;
    }

    function handleResponse(treeId, res) {
        const msg = res && (res.message || res.error);
        if (msg) {
            showFeedback(treeId, msg, res.feedbackType || (res.ok === false ? 'danger' : 'info'));
        }
        if (res && Array.isArray(res.reloadTargets) && root.FWWebEx.Browse && typeof root.FWWebEx.Browse.reloadTargets === 'function') {
            root.FWWebEx.Browse.reloadTargets(res.reloadTargets);
        }
        if (res && res.formId && res.formValues && root.FWWebEx.FormView && typeof root.FWWebEx.FormView.loadValues === 'function') {
            root.FWWebEx.FormView.loadValues(res.formId, res.formValues);
        }
        if (res && res.openModal && root.FWWebEx.Browse && typeof root.FWWebEx.Browse.openModal === 'function') {
            root.FWWebEx.Browse.openModal(res.openModal, res.modalTitle);
        }
    }

    function selectNode(treeId, cargo, action) {
        const st = stateMap[treeId];
        if (!st) return Promise.resolve(null);
        st.selectedCargo = cargo;
        render(treeId);
        return sendAction(treeId, { action: action || 'SELECT', cargo: cargo })
            .then(function (res) {
                handleResponse(treeId, res);
                return res;
            })
            .catch(function (err) {
                showFeedback(treeId, err && err.message ? err.message : 'Erro ao selecionar item.', 'danger');
                return null;
            });
    }

    function toggleNode(treeId, cargo) {
        const st = stateMap[treeId];
        if (!st) return false;
        const cur = st.openMap[cargo];
        st.openMap[cargo] = cur === undefined ? false : !cur;
        render(treeId);
        return true;
    }

    function expandAll(treeId) {
        const st = stateMap[treeId];
        if (!st) return false;
        setOpenRecursive(st.nodes, st.openMap, true);
        render(treeId);
        return true;
    }

    function collapseAll(treeId) {
        const st = stateMap[treeId];
        if (!st) return false;
        setOpenRecursive(st.nodes, st.openMap, false);
        render(treeId);
        return true;
    }

    function filter(treeId, term) {
        const st = stateMap[treeId];
        if (!st) return false;
        st.filterTerm = String(term || '').trim();
        render(treeId);
        return true;
    }

    function mount(treeId, cfg) {
        const doc = root.document;
        if (!doc || !cfg) return false;
        const openMap = {};
        (function seedOpen(list) {
            (list || []).forEach(function (n) {
                openMap[String(n.cargo || '')] = !!n.opened;
                if (Array.isArray(n.children) && n.children.length > 0) {
                    seedOpen(n.children);
                }
            });
        })(cfg.nodes || []);

        stateMap[treeId] = {
            nodes: Array.isArray(cfg.nodes) ? cfg.nodes : [],
            selectedCargo: cfg.selectedCargo || '',
            openMap: openMap,
            iconMap: (cfg.iconMap && typeof cfg.iconMap === 'object') ? cfg.iconMap : {},
            filterTerm: ''
        };
        render(treeId);

        const nodesHost = doc.getElementById ? doc.getElementById(treeId + '_nodes') : null;
        if (nodesHost && !nodesHost.__fwwebexTreeBound && nodesHost.addEventListener) {
            nodesHost.__fwwebexTreeBound = true;
            nodesHost.addEventListener('click', function (ev) {
                const tgl = ev.target && ev.target.closest ? ev.target.closest('[data-fwwebex-tree-toggle]') : null;
                if (tgl && tgl.textContent) {
                    ev.stopPropagation();
                    toggleNode(treeId, tgl.getAttribute('data-fwwebex-tree-toggle'));
                    return;
                }
                const row = ev.target && ev.target.closest ? ev.target.closest('[data-fwwebex-tree-node]') : null;
                if (row) {
                    selectNode(treeId, row.getAttribute('data-fwwebex-tree-node'), 'SELECT');
                }
            });
            nodesHost.addEventListener('dblclick', function (ev) {
                const row = ev.target && ev.target.closest ? ev.target.closest('[data-fwwebex-tree-node]') : null;
                if (row) {
                    selectNode(treeId, row.getAttribute('data-fwwebex-tree-node'), 'DBLCLICK');
                }
            });
        }

        const searchEl = doc.getElementById ? doc.getElementById(treeId + '_search') : null;
        if (searchEl && searchEl.addEventListener) {
            searchEl.addEventListener('input', function () {
                filter(treeId, searchEl.value);
            });
        }
        const expBtn = doc.getElementById ? doc.getElementById(treeId + '_expand') : null;
        if (expBtn && expBtn.addEventListener) {
            expBtn.addEventListener('click', function () { expandAll(treeId); });
        }
        const colBtn = doc.getElementById ? doc.getElementById(treeId + '_collapse') : null;
        if (colBtn && colBtn.addEventListener) {
            colBtn.addEventListener('click', function () { collapseAll(treeId); });
        }
        return true;
    }

    function mountFromScript(treeId) {
        const doc = root.document;
        if (!doc || !doc.getElementById) return false;
        const el = doc.getElementById(treeId + '_cfg');
        if (!el) return false;
        try {
            return mount(treeId, JSON.parse(el.textContent || '{}'));
        } catch (e) {
            return false;
        }
    }

    root.FWWebEx.Tree = {
        renderNodeIcon: renderNodeIcon,
        buildTreeMarkup: buildTreeMarkup,
        filterNodes: filterNodes,
        sendAction: sendAction,
        selectNode: selectNode,
        toggleNode: toggleNode,
        expandAll: expandAll,
        collapseAll: collapseAll,
        filter: filter,
        mount: mount,
        mountFromScript: mountFromScript
    };
})(typeof window !== 'undefined' ? window : globalThis);
