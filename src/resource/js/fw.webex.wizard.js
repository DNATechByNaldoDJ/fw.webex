(function (root) {
    root.FWWebEx = root.FWWebEx || {};
    if (root.FWWebEx.Wizard) {
        return;
    }

    const states = {};

    function sendEvent(payload) {
        const timeout = 20000;
        const reqId = 'wiz_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 7);
        const body = Object.assign({}, payload, { id: reqId });
        const bridge = root.FWWebEx && root.FWWebEx.TWebChannel;

        if (bridge && typeof bridge.send === 'function' && typeof bridge.onAdvplToJs === 'function') {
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
                    if (codeType !== 'FWWEBEX_WIZARD_STEP_RESULT') return false;
                    let parsed;
                    try {
                        parsed = typeof codeContent === 'string' ? JSON.parse(codeContent) : codeContent;
                    } catch (e) {
                        return true;
                    }
                    if (!parsed || parsed.id !== reqId) return false;
                    finish(null, parsed);
                    return true;
                });
                const timer = setTimeout(function () {
                    finish(new Error('Timeout aguardando ' + 'FWWEBEX_WIZARD_STEP_RESULT'));
                }, timeout);
                Promise.resolve().then(function () {
                    if (!settled) return bridge.send('FWWEBEX_WIZARD_STEP', JSON.stringify(body));
                }).catch(function (err) {
                    finish(err);
                });
            });
        }

        return new Promise(function (resolve, reject) {
            const ws = root.twebchannel;
            if (!ws || typeof ws.jsToAdvpl !== 'function') {
                resolve({ ok: true, allow: true, step: payload.nextFallback || payload.step });
                return;
            }
            const prev = ws.advplToJs;
            let settled = false;
            const timer = setTimeout(function () {
                if (!settled) {
                    settled = true;
                    reject(new Error('Timeout aguardando ' + 'FWWEBEX_WIZARD_STEP_RESULT'));
                }
            }, timeout);
            ws.advplToJs = function (codeType, codeContent) {
                if (codeType === 'FWWEBEX_WIZARD_STEP_RESULT') {
                    try {
                        const data = typeof codeContent === 'string' ? JSON.parse(codeContent) : codeContent;
                        if (data && data.id === reqId) {
                            if (!settled) {
                                settled = true;
                                clearTimeout(timer);
                                resolve(data);
                            }
                            return;
                        }
                    } catch (e) {
                        if (!settled) {
                            settled = true;
                            clearTimeout(timer);
                            reject(e);
                        }
                        return;
                    }
                }
                if (typeof prev === 'function') {
                    return prev(codeType, codeContent);
                }
            };
            ws.jsToAdvpl('FWWEBEX_WIZARD_STEP', JSON.stringify(body));
        });
    }

    function collectValues(host) {
        const vals = {};
        if (!host || !host.querySelectorAll) return vals;
        host.querySelectorAll('[data-fwwebex-wiz-field], input[name], select[name], textarea[name]').forEach(function (el) {
            const key = el.getAttribute('data-fwwebex-wiz-field') || el.getAttribute('name');
            if (!key) return;
            if (el.type === 'checkbox') {
                vals[key] = !!el.checked;
            } else if (el.type === 'number') {
                vals[key] = el.value === '' ? 0 : Number(el.value);
            } else {
                vals[key] = el.value;
            }
        });
        return vals;
    }

    function showFeedback(wizId, message, type) {
        const doc = root.document;
        if (!doc || !doc.getElementById) return false;
        const slot = doc.getElementById(wizId + '_feedback');
        if (!slot) return false;
        if (!message) {
            slot.innerHTML = '';
            return true;
        }
        const bsType = (type === 'danger' || type === 'warning' || type === 'success' || type === 'info') ? type : 'info';
        slot.innerHTML = '<div class="alert alert-' + bsType + ' py-2 px-3 small mb-2" role="alert">'
            + String(message).replace(/</g, '&lt;').replace(/>/g, '&gt;') + '</div>';
        return true;
    }

    function goToStep(wizId, stepNum) {
        const doc = root.document;
        const st = states[wizId];
        if (!doc || !st) return false;
        const host = doc.getElementById(wizId);
        if (!host) return false;

        const target = Math.max(1, Math.min(st.total, Number(stepNum) || 1));
        st.current = target;

        host.querySelectorAll('[data-fwwebex-wiz-pane]').forEach(function (pane) {
            const idx = Number(pane.getAttribute('data-fwwebex-wiz-pane'));
            pane.style.display = idx === target ? 'block' : 'none';
        });
        host.querySelectorAll('[data-fwwebex-wiz-pill]').forEach(function (pill) {
            const idx = Number(pill.getAttribute('data-fwwebex-wiz-pill'));
            pill.classList.remove('is-active');
            pill.classList.remove('is-done');
            if (idx === target) {
                pill.classList.add('is-active');
            } else if (idx < target) {
                pill.classList.add('is-done');
            }
        });

        const btnBack = host.querySelector('[data-fwwebex-wiz-act="BACK"]');
        const btnNext = host.querySelector('[data-fwwebex-wiz-act="NEXT"]');
        const btnFin  = host.querySelector('[data-fwwebex-wiz-act="FINISH"]');
        if (btnBack) btnBack.disabled = (target <= 1);
        if (btnNext) btnNext.style.display = (target < st.total) ? '' : 'none';
        if (btnFin)  btnFin.style.display  = (target === st.total) ? '' : 'none';
        return true;
    }

    function bind(wizId, totalSteps) {
        const doc = root.document;
        if (!doc || !doc.getElementById) return false;
        const host = doc.getElementById(wizId);
        if (!host || host.__fwwebexWizBound) return false;
        host.__fwwebexWizBound = true;

        states[wizId] = { current: 1, total: Math.max(1, Number(totalSteps) || 1) };
        goToStep(wizId, 1);

        host.querySelectorAll('[data-fwwebex-wiz-act]').forEach(function (btn) {
            btn.addEventListener('click', function () {
                const action = btn.getAttribute('data-fwwebex-wiz-act');
                const st = states[wizId];
                const values = collectValues(host);
                const fallbackStep = action === 'NEXT' ? Math.min(st.total, st.current + 1) : (action === 'BACK' ? Math.max(1, st.current - 1) : st.current);

                sendEvent({
                    targetId: wizId,
                    action: action,
                    step: st.current,
                    values: values,
                    nextFallback: fallbackStep
                }).then(function (res) {
                    if (res && res.message) {
                        showFeedback(wizId, res.message, res.feedbackType || (res.allow ? 'info' : 'warning'));
                    } else if (res && res.allow) {
                        showFeedback(wizId, '', 'info');
                    }
                    if (res && res.allow && (action === 'NEXT' || action === 'BACK')) {
                        goToStep(wizId, res.step || fallbackStep);
                    }
                    if (res && Array.isArray(res.reloadTargets) && root.FWWebEx.Browse && typeof root.FWWebEx.Browse.reloadTargets === 'function') {
                        root.FWWebEx.Browse.reloadTargets(res.reloadTargets);
                    }
                    if (res && res.summaryHtml) {
                        const sumEl = doc.getElementById(wizId + '_summary');
                        if (sumEl) sumEl.innerHTML = res.summaryHtml;
                    }
                }).catch(function (err) {
                    showFeedback(wizId, err && err.message ? err.message : 'Erro ao processar etapa.', 'danger');
                });
            });
        });

        return true;
    }

    root.FWWebEx.Wizard = {
        collectValues: collectValues,
        showFeedback: showFeedback,
        goToStep: goToStep,
        sendEvent: sendEvent,
        bind: bind,
        states: states
    };
})(typeof window !== 'undefined' ? window : globalThis);
