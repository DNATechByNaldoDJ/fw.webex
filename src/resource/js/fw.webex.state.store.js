/* FWWebEx.StateStore.Runtime.Start */
(function (root) {
    'use strict';

    root.FWWebEx = root.FWWebEx || {};
    if (root.FWWebEx.StateStore && root.FWWebEx.StateStore.__initialized) {
        return;
    }

    const EVT_ACTION = 'FWWEBEX_STATE_ACTION';
    const EVT_RESULT = 'FWWEBEX_STATE_ACTION_RESULT';
    const STORAGE_PREFIX = 'fwwebex:state:';
    const DEFAULT_DEBOUNCE_MS = 350;

    let reqSeq = 0;
    const debounceTimers = new Map();
    const pendingPayloads = new Map();

    function storageKey(key) {
        return STORAGE_PREFIX + String(key || '').trim();
    }

    function readLocal(key) {
        if (!root.localStorage) return null;
        try {
            const raw = root.localStorage.getItem(storageKey(key));
            if (!raw) return null;
            return JSON.parse(raw);
        } catch (_e) {
            return null;
        }
    }

    function writeLocal(key, state) {
        if (!root.localStorage) return false;
        try {
            root.localStorage.setItem(storageKey(key), JSON.stringify(state));
            return true;
        } catch (_e) {
            return false;
        }
    }

    function removeLocal(key) {
        if (!root.localStorage) return false;
        try {
            root.localStorage.removeItem(storageKey(key));
            return true;
        } catch (_e) {
            return false;
        }
    }

    function hasBridge() {
        return !!(root.FWWebEx && root.FWWebEx.TWebChannel && typeof root.FWWebEx.TWebChannel.send === 'function' && typeof root.FWWebEx.TWebChannel.onAdvplToJs === 'function');
    }

    function sendToProtheus(payload, timeoutMs) {
        if (!hasBridge()) {
            return Promise.resolve({ ok: false, offline: true, error: 'TWebChannel indisponivel' });
        }
        const id = 'st_' + Date.now() + '_' + (++reqSeq);
        const body = Object.assign({ id: id }, payload || {});
        const limit = typeof timeoutMs === 'number' && timeoutMs > 0 ? timeoutMs : 6000;

        return new Promise(function (resolve) {
            let settled = false;
            let timer = null;
            let unsub = null;

            function finish(res) {
                if (settled) return;
                settled = true;
                if (timer) {
                    clearTimeout(timer);
                    timer = null;
                }
                if (typeof unsub === 'function') {
                    try { unsub(); } catch (_e) { /* ignore */ }
                }
                resolve(res);
            }

            try {
                unsub = root.FWWebEx.TWebChannel.onAdvplToJs(function (codeType, codeContent) {
                    if (String(codeType || '') !== EVT_RESULT) return;
                    let parsed = null;
                    try {
                        parsed = typeof codeContent === 'string' ? JSON.parse(codeContent) : codeContent;
                    } catch (_eParse) {
                        return;
                    }
                    if (!parsed || String(parsed.id || '') !== id) return;
                    finish(parsed);
                });
            } catch (_eSub) {
                finish({ ok: false, offline: true, error: 'Falha ao registrar listener TWebChannel' });
                return;
            }

            timer = setTimeout(function () {
                finish({ ok: false, timeout: true, error: 'Timeout ao comunicar com WebExStateStore' });
            }, limit);

            try {
                const sendRet = root.FWWebEx.TWebChannel.send(EVT_ACTION, JSON.stringify(body));
                if (sendRet && typeof sendRet.catch === 'function') {
                    sendRet.catch(function (err) {
                        finish({ ok: false, offline: true, error: err && err.message ? err.message : 'Falha no envio TWebChannel' });
                    });
                }
            } catch (errSend) {
                finish({ ok: false, offline: true, error: errSend && errSend.message ? errSend.message : 'Erro TWebChannel.send' });
            }
        });
    }

    function resolveState(key, options) {
        const opts = options || {};
        const localFallback = readLocal(key);
        return sendToProtheus({
            op: opts.scope ? 'LOAD' : 'RESOLVE',
            key: String(key || ''),
            scope: opts.scope || 'USER',
            owner: opts.owner || ''
        }, opts.timeoutMs).then(function (res) {
            if (res && res.ok && res.found && res.state && typeof res.state === 'object') {
                writeLocal(key, res.state);
                return { ok: true, found: true, source: 'server', scope: res.scope || 'USER', state: res.state, meta: res.meta || null };
            }
            if (localFallback && typeof localFallback === 'object') {
                return { ok: true, found: true, source: 'local', scope: 'LOCAL', state: localFallback, meta: null };
            }
            return { ok: !!(res && res.ok), found: false, source: 'none', scope: null, state: null, meta: null };
        });
    }

    function flushSave(key) {
        const k = String(key || '');
        if (debounceTimers.has(k)) {
            clearTimeout(debounceTimers.get(k));
            debounceTimers.delete(k);
        }
        const pending = pendingPayloads.get(k);
        if (!pending) {
            return Promise.resolve({ ok: true, skipped: true });
        }
        pendingPayloads.delete(k);
        return sendToProtheus({
            op: 'SAVE',
            key: k,
            scope: pending.scope || 'USER',
            owner: pending.owner || '',
            state: pending.state
        }, pending.timeoutMs);
    }

    function saveState(key, state, options) {
        const k = String(key || '');
        const opts = options || {};
        const debounceMs = typeof opts.debounceMs === 'number' ? opts.debounceMs : DEFAULT_DEBOUNCE_MS;

        // Optimistic UI: persiste imediatamente no localStorage (0ms)
        writeLocal(k, state);

        pendingPayloads.set(k, {
            state: state,
            scope: opts.scope || 'USER',
            owner: opts.owner || '',
            timeoutMs: opts.timeoutMs
        });

        if (debounceTimers.has(k)) {
            clearTimeout(debounceTimers.get(k));
        }

        if (debounceMs <= 0) {
            return flushSave(k);
        }

        return new Promise(function (resolve) {
            const t = setTimeout(function () {
                flushSave(k).then(resolve);
            }, debounceMs);
            debounceTimers.set(k, t);
        });
    }

    function removeState(key, options) {
        const k = String(key || '');
        const opts = options || {};
        if (debounceTimers.has(k)) {
            clearTimeout(debounceTimers.get(k));
            debounceTimers.delete(k);
        }
        pendingPayloads.delete(k);
        removeLocal(k);
        return sendToProtheus({
            op: 'DELETE',
            key: k,
            scope: opts.scope || 'USER',
            owner: opts.owner || ''
        }, opts.timeoutMs);
    }

    root.FWWebEx.StateStore = {
        __initialized: true,
        EVT_ACTION: EVT_ACTION,
        EVT_RESULT: EVT_RESULT,
        readLocal: readLocal,
        writeLocal: writeLocal,
        removeLocal: removeLocal,
        resolve: resolveState,
        save: saveState,
        flush: flushSave,
        remove: removeState
    };
})(typeof window !== 'undefined' ? window : globalThis);
/* FWWebEx.StateStore.Runtime.End */
