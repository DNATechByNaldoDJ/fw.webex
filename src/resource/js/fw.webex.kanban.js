(function (root) {
    root.FWWebEx = root.FWWebEx || {};
    if (root.FWWebEx.Kanban) return;

    const stateMap = {};
    const PRIO_COLORS = {
        LOW: '#6c757d',
        MEDIUM: '#0d6efd',
        HIGH: '#fd7e14',
        URGENT: '#dc3545'
    };

    function esc(v) { if (typeof window !== 'undefined' && window.FWWebEx && window.FWWebEx.Safe) return window.FWWebEx.Safe.escHtml(v);
        return String(v == null ? '' : v)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;');
    }

    function sendAction(kanbanId, payload) {
        const timeout = 20000;
        const reqId = 'kb_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 7);
        const body = Object.assign({ targetId: kanbanId }, payload, { id: reqId });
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
                if (codeType !== 'FWWEBEX_KANBAN_ACTION_RESULT') return false;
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
                finish(new Error('Timeout aguardando FWWEBEX_KANBAN_ACTION_RESULT'));
            }, timeout);
            Promise.resolve().then(function () {
                if (!settled) return bridge.send('FWWEBEX_KANBAN_ACTION', JSON.stringify(body));
            }).catch(function (err) {
                finish(err);
            });
        });
    }

    function showFeedback(kanbanId, message, type) {
        const doc = root.document;
        if (!doc || !message) return false;
        const slot = doc.getElementById ? doc.getElementById(kanbanId + '_feedback') : null;
        if (!slot) return false;
        const bsType = (type === 'danger' || type === 'warning' || type === 'success' || type === 'info') ? type : 'info';
        slot.innerHTML = '<div class="alert alert-' + bsType + ' fade show d-flex align-items-center justify-content-between gap-2 py-2 px-3 mb-0 small" role="alert">'
            + '<span>' + esc(message) + '</span>'
            + '<button type="button" class="btn-close flex-shrink-0" style="width:0.65em;height:0.65em;padding:0.25rem;" data-bs-dismiss="alert" aria-label="Fechar"></button></div>';
        return true;
    }

    function buildBoardMarkup(kanbanId, columns, cards) {
        const colIds = columns.map(function (c) { return c.id; });
        let html = '<div class="fwwebex-kb-board">';
        columns.forEach(function (col, colIdx) {
            const colCards = cards.filter(function (c) { return c.colId === col.id; });
            const wip = Number(col.wipLimit || 0);
            const wipLabel = wip > 0 ? (colCards.length + '/' + wip) : String(colCards.length);
            const wipCls = (wip > 0 && colCards.length >= wip) ? ' is-full' : '';
            const prevCol = colIdx > 0 ? colIds[colIdx - 1] : '';
            const nextCol = colIdx < colIds.length - 1 ? colIds[colIdx + 1] : '';

            html += '<div class="fwwebex-kb-col" data-fwwebex-kb-col="' + esc(col.id) + '" style="--kb-col-color:' + esc(col.color || '#0d6efd') + ';">';
            html += '<div class="fwwebex-kb-col-header"><span>' + esc(col.title) + '</span><span class="fwwebex-kb-wip' + wipCls + '">' + esc(wipLabel) + '</span></div>';
            html += '<div class="fwwebex-kb-list" data-fwwebex-kb-drop="' + esc(col.id) + '">';
            colCards.forEach(function (card) {
                const prioColor = PRIO_COLORS[String(card.priority || 'MEDIUM').toUpperCase()] || PRIO_COLORS.MEDIUM;
                html += '<div class="fwwebex-kb-card" draggable="true" data-fwwebex-kb-card="' + esc(card.id) + '" style="--kb-prio-color:' + prioColor + ';">';
                html += '<div class="fwwebex-kb-card-title">' + esc(card.title) + '</div>';
                if (card.subtitle) {
                    html += '<div class="fwwebex-kb-card-sub">' + esc(card.subtitle) + '</div>';
                }
                html += '<div class="fwwebex-kb-card-footer">';
                html += card.badge ? '<span class="fwwebex-kb-badge">' + esc(card.badge) + '</span>' : '<span></span>';
                html += '<div class="d-flex gap-1">';
                if (prevCol) {
                    html += '<button type="button" class="btn btn-sm fwwebex-kb-move-btn" data-fwwebex-kb-move="' + esc(card.id) + '" data-fwwebex-kb-to="' + esc(prevCol) + '" title="Mover para coluna anterior">&lt;</button>';
                }
                if (nextCol) {
                    html += '<button type="button" class="btn btn-sm fwwebex-kb-move-btn" data-fwwebex-kb-move="' + esc(card.id) + '" data-fwwebex-kb-to="' + esc(nextCol) + '" title="Mover para proxima coluna">&gt;</button>';
                }
                html += '</div></div></div>';
            });
            html += '</div></div>';
        });
        html += '</div>';
        return html;
    }

    function render(kanbanId) {
        const doc = root.document;
        const st = stateMap[kanbanId];
        if (!doc || !st) return false;
        const host = doc.getElementById ? doc.getElementById(kanbanId + '_board') : null;
        if (!host) return false;
        host.innerHTML = buildBoardMarkup(kanbanId, st.columns, st.cards);
        return true;
    }

    function applySideEffects(kanbanId, res) {
        const msg = res && (res.message || res.error);
        if (msg) {
            showFeedback(kanbanId, msg, res.feedbackType || (res.ok === false ? 'warning' : 'info'));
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

    function moveCard(kanbanId, cardId, targetColId) {
        const st = stateMap[kanbanId];
        if (!st) return Promise.resolve(null);
        const card = st.cards.find(function (c) { return c.id === cardId; });
        if (!card || card.colId === targetColId) return Promise.resolve(null);

        const prevCol = card.colId;
        card.colId = targetColId;
        render(kanbanId);

        return sendAction(kanbanId, { action: 'MOVE', cardId: cardId, fromCol: prevCol, toCol: targetColId })
            .then(function (res) {
                if (!res || res.ok === false) {
                    card.colId = prevCol;
                    render(kanbanId);
                }
                applySideEffects(kanbanId, res);
                return res;
            })
            .catch(function (err) {
                card.colId = prevCol;
                render(kanbanId);
                showFeedback(kanbanId, err && err.message ? err.message : 'Erro ao mover card.', 'danger');
                return null;
            });
    }

    function clickCard(kanbanId, cardId) {
        return sendAction(kanbanId, { action: 'CLICK', cardId: cardId })
            .then(function (res) {
                applySideEffects(kanbanId, res);
                return res;
            })
            .catch(function (err) {
                showFeedback(kanbanId, err && err.message ? err.message : 'Erro ao abrir card.', 'danger');
                return null;
            });
    }

    function mount(kanbanId, cfg) {
        const doc = root.document;
        if (!doc || !cfg) return false;
        stateMap[kanbanId] = {
            columns: Array.isArray(cfg.columns) ? cfg.columns : [],
            cards: Array.isArray(cfg.cards) ? cfg.cards : [],
            dragCardId: null
        };
        render(kanbanId);

        const boardHost = doc.getElementById ? doc.getElementById(kanbanId + '_board') : null;
        if (boardHost && !boardHost.__fwwebexKbBound && boardHost.addEventListener) {
            boardHost.__fwwebexKbBound = true;

            boardHost.addEventListener('click', function (ev) {
                const mvBtn = ev.target && ev.target.closest ? ev.target.closest('[data-fwwebex-kb-move]') : null;
                if (mvBtn) {
                    ev.stopPropagation();
                    moveCard(kanbanId, mvBtn.getAttribute('data-fwwebex-kb-move'), mvBtn.getAttribute('data-fwwebex-kb-to'));
                    return;
                }
                const cardEl = ev.target && ev.target.closest ? ev.target.closest('[data-fwwebex-kb-card]') : null;
                if (cardEl) {
                    clickCard(kanbanId, cardEl.getAttribute('data-fwwebex-kb-card'));
                }
            });

            boardHost.addEventListener('dragstart', function (ev) {
                const cardEl = ev.target && ev.target.closest ? ev.target.closest('[data-fwwebex-kb-card]') : null;
                if (!cardEl) return;
                const cid = cardEl.getAttribute('data-fwwebex-kb-card');
                stateMap[kanbanId].dragCardId = cid;
                cardEl.classList.add('is-dragging');
                if (ev.dataTransfer) {
                    ev.dataTransfer.effectAllowed = 'move';
                    ev.dataTransfer.setData('text/plain', cid);
                }
            });

            boardHost.addEventListener('dragend', function (ev) {
                const cardEl = ev.target && ev.target.closest ? ev.target.closest('[data-fwwebex-kb-card]') : null;
                if (cardEl) cardEl.classList.remove('is-dragging');
                stateMap[kanbanId].dragCardId = null;
                boardHost.querySelectorAll('.fwwebex-kb-col.is-dragover').forEach(function (el) {
                    el.classList.remove('is-dragover');
                });
            });

            boardHost.addEventListener('dragover', function (ev) {
                const colEl = ev.target && ev.target.closest ? ev.target.closest('[data-fwwebex-kb-col]') : null;
                if (!colEl) return;
                ev.preventDefault();
                colEl.classList.add('is-dragover');
            });

            boardHost.addEventListener('dragleave', function (ev) {
                const colEl = ev.target && ev.target.closest ? ev.target.closest('[data-fwwebex-kb-col]') : null;
                if (colEl) colEl.classList.remove('is-dragover');
            });

            boardHost.addEventListener('drop', function (ev) {
                const colEl = ev.target && ev.target.closest ? ev.target.closest('[data-fwwebex-kb-col]') : null;
                if (!colEl) return;
                ev.preventDefault();
                colEl.classList.remove('is-dragover');
                const targetCol = colEl.getAttribute('data-fwwebex-kb-col');
                const cid = stateMap[kanbanId].dragCardId || (ev.dataTransfer ? ev.dataTransfer.getData('text/plain') : '');
                if (cid && targetCol) {
                    moveCard(kanbanId, cid, targetCol);
                }
            });
        }
        return true;
    }

    function mountFromScript(kanbanId) {
        const doc = root.document;
        if (!doc || !doc.getElementById) return false;
        const el = doc.getElementById(kanbanId + '_cfg');
        if (!el) return false;
        try {
            return mount(kanbanId, JSON.parse(el.textContent || '{}'));
        } catch (e) {
            return false;
        }
    }

    root.FWWebEx.Kanban = {
        buildBoardMarkup: buildBoardMarkup,
        sendAction: sendAction,
        moveCard: moveCard,
        clickCard: clickCard,
        mount: mount,
        mountFromScript: mountFromScript,
        getState: function (kanbanId) { return stateMap[kanbanId]; }
    };
})(typeof window !== 'undefined' ? window : globalThis);
