(function (root) {
    root.FWWebEx = root.FWWebEx || {};
    if (root.FWWebEx.Calendar) {
        return;
    }

    const MONTHS_PT = ['Janeiro','Fevereiro','Marco','Abril','Maio','Junho','Julho','Agosto','Setembro','Outubro','Novembro','Dezembro'];
    const DOW_PT    = ['Dom','Seg','Ter','Qua','Qui','Sex','Sab'];
    const states    = {};

    function escapeHtml(s) { if (typeof window !== 'undefined' && window.FWWebEx && window.FWWebEx.Safe) return window.FWWebEx.Safe.escHtml(s);
        return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
    }

    function pad2(n) {
        return (n < 10 ? '0' : '') + n;
    }

    function sendAction(calId, payload) {
        const timeout = 20000;
        const reqId = 'cal_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 7);
        const body = Object.assign({}, Object.assign({ targetId: calId }, payload), { id: reqId });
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
                    if (codeType !== 'FWWEBEX_CALENDAR_ACTION_RESULT') return false;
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
                    finish(new Error('Timeout aguardando ' + 'FWWEBEX_CALENDAR_ACTION_RESULT'));
                }, timeout);
                Promise.resolve().then(function () {
                    if (!settled) return bridge.send('FWWEBEX_CALENDAR_ACTION', JSON.stringify(body));
                }).catch(function (err) {
                    finish(err);
                });
            });
        }

        return new Promise(function (resolve, reject) {
            const ws = root.twebchannel;
            if (!ws || typeof ws.jsToAdvpl !== 'function') {
                resolve({ ok: true });
                return;
            }
            const prev = ws.advplToJs;
            let settled = false;
            const timer = setTimeout(function () {
                if (!settled) {
                    settled = true;
                    reject(new Error('Timeout aguardando ' + 'FWWEBEX_CALENDAR_ACTION_RESULT'));
                }
            }, timeout);
            ws.advplToJs = function (codeType, codeContent) {
                if (codeType === 'FWWEBEX_CALENDAR_ACTION_RESULT') {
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
            ws.jsToAdvpl('FWWEBEX_CALENDAR_ACTION', JSON.stringify(body));
        });
    }

    function handleResponse(calId, res) {
        const doc = root.document;
        if (!res) return;
        const statusEl = doc && doc.getElementById ? doc.getElementById(calId + '_status') : null;
        if (statusEl && res.message) {
            statusEl.textContent = res.message;
        }
        if (res.formId && res.formValues && root.FWWebEx.FormView && typeof root.FWWebEx.FormView.loadValues === 'function') {
            root.FWWebEx.FormView.loadValues(res.formId, res.formValues);
        }
        if (Array.isArray(res.reloadTargets) && root.FWWebEx.Browse && typeof root.FWWebEx.Browse.reloadTargets === 'function') {
            root.FWWebEx.Browse.reloadTargets(res.reloadTargets);
        }
        if (res.openModal && root.FWWebEx.Browse && typeof root.FWWebEx.Browse.openModal === 'function') {
            root.FWWebEx.Browse.openModal(res.openModal, res.modalTitle);
        }
    }

    function buildMonthMarkup(calId, year, month, events, selectedISO) {
        const firstDow = new Date(year, month - 1, 1).getDay();
        const daysInMonth = new Date(year, month, 0).getDate();
        const today = new Date();
        const todayISO = today.getFullYear() + '-' + pad2(today.getMonth() + 1) + '-' + pad2(today.getDate());
        const byDate = {};

        (events || []).forEach(function (ev) {
            if (!ev || !ev.date) return;
            if (!byDate[ev.date]) byDate[ev.date] = [];
            byDate[ev.date].push(ev);
        });

        const parts = ['<div class="fwwebex-cal-grid">'];
        DOW_PT.forEach(function (d) {
            parts.push('<div class="fwwebex-cal-dow">' + d + '</div>');
        });
        for (let b = 0; b < firstDow; b++) {
            parts.push('<div class="fwwebex-cal-day is-empty"></div>');
        }
        for (let day = 1; day <= daysInMonth; day++) {
            const iso = year + '-' + pad2(month) + '-' + pad2(day);
            const cls = ['fwwebex-cal-day'];
            if (iso === todayISO) cls.push('is-today');
            if (iso === selectedISO) cls.push('is-selected');
            parts.push('<div class="' + cls.join(' ') + '" data-fwwebex-cal-day="' + iso + '">');
            parts.push('<span class="fwwebex-cal-daynum">' + day + '</span>');
            (byDate[iso] || []).forEach(function (ev) {
                const bg = ev.color ? ev.color : 'var(--fwwebex-accent)';
                parts.push('<div class="fwwebex-cal-evt" style="background-color:' + escapeHtml(bg) + ';" title="' + escapeHtml(ev.detail || ev.title) + '" data-fwwebex-cal-evt="' + escapeHtml(ev.id) + '" data-fwwebex-cal-date="' + iso + '">' + escapeHtml(ev.title) + '</div>');
            });
            parts.push('</div>');
        }
        parts.push('</div>');
        return parts.join('');
    }

    function render(calId) {
        const doc = root.document;
        const st = states[calId];
        if (!doc || !st) return false;
        const gridHost = doc.getElementById(calId + '_grid');
        const labelEl  = doc.getElementById(calId + '_month_label');
        if (labelEl) {
            labelEl.textContent = (MONTHS_PT[st.month - 1] || '') + ' / ' + st.year;
        }
        if (!gridHost) return false;

        gridHost.innerHTML = buildMonthMarkup(calId, st.year, st.month, st.events, st.selectedISO);

        if (typeof gridHost.querySelectorAll === 'function') {
            gridHost.querySelectorAll('[data-fwwebex-cal-evt]').forEach(function (el) {
                el.addEventListener('click', function (ev) {
                    ev.stopPropagation();
                    const evtId = el.getAttribute('data-fwwebex-cal-evt');
                    const dtIso = el.getAttribute('data-fwwebex-cal-date');
                    st.selectedISO = dtIso;
                    render(calId);
                    sendAction(calId, { action: 'EVENT_CLICK', eventId: evtId, date: dtIso }).then(function (res) {
                        handleResponse(calId, res);
                    });
                });
            });
            gridHost.querySelectorAll('[data-fwwebex-cal-day]').forEach(function (el) {
                el.addEventListener('click', function () {
                    const dtIso = el.getAttribute('data-fwwebex-cal-day');
                    st.selectedISO = dtIso;
                    render(calId);
                    sendAction(calId, { action: 'SELECT_DAY', date: dtIso }).then(function (res) {
                        handleResponse(calId, res);
                    });
                });
            });
        }
        return true;
    }

    function changeMonth(calId, delta) {
        const st = states[calId];
        if (!st) return false;
        let m = st.month + delta;
        let y = st.year;
        if (m < 1) { m = 12; y -= 1; }
        if (m > 12) { m = 1; y += 1; }
        st.month = m;
        st.year = y;
        render(calId);
        sendAction(calId, { action: 'CHANGE_MONTH', year: y, month: m }).then(function (res) {
            handleResponse(calId, res);
        });
        return true;
    }

    function mount(calId, cfg) {
        const doc = root.document;
        if (!doc || !doc.getElementById) return false;
        states[calId] = {
            year: Number(cfg.year) || new Date().getFullYear(),
            month: Number(cfg.month) || (new Date().getMonth() + 1),
            events: Array.isArray(cfg.events) ? cfg.events : [],
            selectedISO: ''
        };
        const prevBtn = doc.getElementById(calId + '_prev');
        const nextBtn = doc.getElementById(calId + '_next');
        if (prevBtn && !prevBtn.__fwwebexCalBound) {
            prevBtn.__fwwebexCalBound = true;
            prevBtn.addEventListener('click', function () { changeMonth(calId, -1); });
        }
        if (nextBtn && !nextBtn.__fwwebexCalBound) {
            nextBtn.__fwwebexCalBound = true;
            nextBtn.addEventListener('click', function () { changeMonth(calId, 1); });
        }
        return render(calId);
    }

    function mountFromScript(calId) {
        const doc = root.document;
        if (!doc || !doc.getElementById) return false;
        const el = doc.getElementById(calId + '_cfg');
        if (!el) return false;
        try {
            return mount(calId, JSON.parse(el.textContent || '{}'));
        } catch (e) {
            return false;
        }
    }

    root.FWWebEx.Calendar = {
        buildMonthMarkup: buildMonthMarkup,
        changeMonth: changeMonth,
        mount: mount,
        mountFromScript: mountFromScript,
        render: render,
        states: states
    };
})(typeof window !== 'undefined' ? window : globalThis);
