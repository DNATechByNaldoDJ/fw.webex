(function (root) {
    'use strict';
    root.FWWebEx = root.FWWebEx || {};
    if (root.FWWebEx.ParamBox) return;

    const registries = {};
    let seq = 0;

    function esc(str) { if (typeof window !== 'undefined' && window.FWWebEx && window.FWWebEx.Safe) return window.FWWebEx.Safe.escHtml(str);
        return String(str === null || str === undefined ? '' : str)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#39;');
    }

    function sendAction(pbId, payload) {
        const reqId = 'pb_' + (++seq) + '_' + Date.now();
        const body = Object.assign({ id: reqId, targetId: pbId }, payload || {});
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
                if (codeType !== 'FWWEBEX_PARAMBOX_ACTION_RESULT') return false;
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
                finish(new Error('Timeout aguardando FWWEBEX_PARAMBOX_ACTION_RESULT'));
            }, 15000);
            Promise.resolve(bridge.send('FWWEBEX_PARAMBOX_ACTION', JSON.stringify(body))).catch(function (err) {
                finish(err);
            });
        });
    }

    function showFeedback(pbId, message, type) {
        const doc = root.document;
        if (!doc || !message) return false;
        const slot = doc.getElementById ? doc.getElementById(pbId + '_feedback') : null;
        if (!slot) return false;
        const bsType = (type === 'danger' || type === 'warning' || type === 'success' || type === 'info') ? type : 'info';
        slot.innerHTML = '<div class="alert alert-' + bsType + ' fade show d-flex align-items-center justify-content-between gap-2 py-1 px-2 mb-2 small" role="alert">'
            + '<span>' + esc(message) + '</span>'
            + '<button type="button" class="btn-close flex-shrink-0" style="width:0.65em;height:0.65em;padding:0.25rem;" data-bs-dismiss="alert" aria-label="Fechar"></button></div>';
        return true;
    }

    function collectValues(pbId) {
        const doc = root.document;
        const values = {};
        if (!doc) return values;
        const container = doc.getElementById(pbId + '_fields');
        if (!container || !container.querySelectorAll) return values;
        container.querySelectorAll('[data-fwwebex-pb-field]').forEach(function (el) {
            const key = el.getAttribute('data-fwwebex-pb-field');
            const ptype = el.getAttribute('data-fwwebex-pb-type') || 'GET';
            if (ptype === 'CHECK') {
                values[key] = !!el.checked;
            } else if (ptype === 'RADIO') {
                if (el.checked) values[key] = el.value;
            } else if (ptype === 'NUMBER') {
                const parsed = parseFloat(el.value);
                values[key] = isNaN(parsed) ? 0 : parsed;
            } else {
                values[key] = el.value;
            }
        });
        return values;
    }

    function applyValues(pbId, values) {
        const doc = root.document;
        if (!doc || !values || typeof values !== 'object') return;
        const container = doc.getElementById(pbId + '_fields');
        if (!container || !container.querySelectorAll) return;
        container.querySelectorAll('[data-fwwebex-pb-field]').forEach(function (el) {
            const key = el.getAttribute('data-fwwebex-pb-field');
            const ptype = el.getAttribute('data-fwwebex-pb-type') || 'GET';
            if (!(key in values)) return;
            if (ptype === 'CHECK') {
                el.checked = !!values[key];
            } else if (ptype === 'RADIO') {
                el.checked = (String(el.value) === String(values[key]));
            } else {
                el.value = values[key] === null || values[key] === undefined ? '' : String(values[key]);
            }
        });
    }

    function openModal(pbId) {
        const doc = root.document;
        const modalEl = doc && doc.getElementById ? doc.getElementById(pbId + '_modal') : null;
        if (!modalEl) return false;
        if (root.bootstrap && root.bootstrap.Modal) {
            root.bootstrap.Modal.getOrCreateInstance(modalEl).show();
        } else {
            modalEl.classList.add('show');
            modalEl.style.display = 'block';
        }
        return true;
    }

    function hideModal(pbId) {
        const doc = root.document;
        const modalEl = doc && doc.getElementById ? doc.getElementById(pbId + '_modal') : null;
        if (!modalEl) return;
        if (root.bootstrap && root.bootstrap.Modal) {
            const inst = root.bootstrap.Modal.getInstance(modalEl);
            if (inst) inst.hide();
        } else {
            modalEl.classList.remove('show');
            modalEl.style.display = 'none';
        }
    }

    function confirm(pbId) {
        const cfg = registries[pbId];
        const values = collectValues(pbId);
        return sendAction(pbId, { action: 'confirm', values: values }).then(function (res) {
            if (!res || res.ok === false) {
                showFeedback(pbId, (res && (res.error || res.message)) || 'Verifique os parametros informados.', 'danger');
                return res;
            }
            if (res.message) {
                showFeedback(pbId, res.message, res.type || 'success');
            }
            if (cfg && cfg.mode === 'MODAL') {
                hideModal(pbId);
            }
            if (Array.isArray(res.reloadTargets) && root.FWWebEx.Browse && typeof root.FWWebEx.Browse.reloadTargets === 'function') {
                root.FWWebEx.Browse.reloadTargets(res.reloadTargets);
            }
            return res;
        }).catch(function (err) {
            showFeedback(pbId, err && err.message ? err.message : 'Erro ao aplicar parametros.', 'danger');
            return { ok: false };
        });
    }

    function reset(pbId) {
        return sendAction(pbId, { action: 'reset' }).then(function (res) {
            if (res && res.values) {
                applyValues(pbId, res.values);
            }
            if (res && res.message) {
                showFeedback(pbId, res.message, 'info');
            }
            if (res && Array.isArray(res.reloadTargets) && root.FWWebEx.Browse && typeof root.FWWebEx.Browse.reloadTargets === 'function') {
                root.FWWebEx.Browse.reloadTargets(res.reloadTargets);
            }
            return res;
        });
    }

    function mount(config) {
        if (!config || !config.id) return;
        const pbId = config.id;
        registries[pbId] = config;
        const doc = root.document;
        if (!doc) return;

        const btnConfirm = doc.getElementById(pbId + '_confirm');
        const btnReset = doc.getElementById(pbId + '_reset');
        const btnTrigger = doc.getElementById(pbId + '_trigger');

        if (btnConfirm) btnConfirm.addEventListener('click', function () { confirm(pbId); });
        if (btnReset) btnReset.addEventListener('click', function () { reset(pbId); });
        if (btnTrigger) btnTrigger.addEventListener('click', function () { openModal(pbId); });

        if (config.bindF12 && typeof doc.addEventListener === 'function') {
            doc.addEventListener('keydown', function (ev) {
                if (ev.key === 'F12') {
                    ev.preventDefault();
                    openModal(pbId);
                }
            });
        }
    }

    root.FWWebEx.ParamBox = {
        mount: mount,
        collectValues: collectValues,
        applyValues: applyValues,
        confirm: confirm,
        reset: reset,
        openModal: openModal,
        sendAction: sendAction,
        showFeedback: showFeedback,
        registries: registries
    };
})(typeof window !== 'undefined' ? window : globalThis);
