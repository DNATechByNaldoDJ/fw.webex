/*FWWebExHasJQuery*/
function FWWebExHasJQuery() {
    return !!window?.jQuery;
}

/*FWWebExWaitForElementID*/
function FWWebExWaitForElementID(id, callback) {
    const element = document.getElementById(id);
    if (element) {
        callback(element);
    } else {
        setTimeout(() => FWWebExWaitForElementID(id, callback), 100);
    }
}

window.FWWebEx = window.FWWebEx || {};

/***********************************************************************
* FWWebEx.Safe (NX-019)
* - Escaping e sanitizacao centralizados no Core JS
* - Evita duplicacao de escHtml e protege contra quebra de DOM / XSS
**********************************************************************/
FWWebEx.Safe = (() => {
    const HTML_MAP = {
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#39;'
    };

    function escHtml(value) {
        return String(value == null ? '' : value).replace(/[&<>"']/g, (ch) => HTML_MAP[ch]);
    }

    function escAttr(value) {
        return escHtml(value)
            .replace(/`/g, '&#96;')
            .replace(/\r/g, '&#13;')
            .replace(/\n/g, '&#10;')
            .replace(/\t/g, '&#9;');
    }

    function escJs(value) {
        return String(value == null ? '' : value)
            .replace(/\\/g, '\\\\')
            .replace(/'/g, "\\'")
            .replace(/"/g, '\\"')
            .replace(/`/g, '\\`')
            .replace(/<\//g, '<\\/')
            .replace(/\r/g, '\\r')
            .replace(/\n/g, '\\n')
            .replace(/\t/g, '\\t');
    }

    function safeUrl(url, fallback = '') {
        const raw = String(url == null ? '' : url).trim();
        if (!raw) return fallback;
        let probe = '';
        for (let i = 0; i < raw.length; i += 1) {
            const code = raw.charCodeAt(i);
            if (code > 32) probe += raw.charAt(i).toLowerCase();
        }
        if (!probe) return fallback;
        if (
            probe.startsWith('javascript:') ||
            probe.startsWith('vbscript:') ||
            probe.startsWith('data:text/html') ||
            probe.startsWith('data:application')
        ) {
            return fallback;
        }
        if (probe.startsWith('data:') && !probe.startsWith('data:image/')) {
            return fallback;
        }
        return raw;
    }

    function sanitizeHtml(html) {
        const raw = String(html == null ? '' : html);
        if (!raw) return '';
        let clean = raw
            .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, '')
            .replace(/<(iframe|object|embed|applet|base|meta)\b[^>]*>[\s\S]*?<\/\1>/gi, '')
            .replace(/<(iframe|object|embed|applet|base|meta)\b[^>]*\/?>/gi, '')
            .replace(/\son[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '');
        clean = clean.replace(
            /\b(href|src|xlink:href|formaction)\s*=\s*("([^"]*)"|'([^']*)'|([^\s>]+))/gi,
            (match, attr, _quoted, dq, sq, bare) => {
                const candidate = dq != null ? dq : (sq != null ? sq : bare);
                const checked = safeUrl(candidate, '');
                if (!checked) return attr + '=""';
                return attr + '="' + escAttr(checked) + '"';
            }
        );
        return clean;
    }

    return {
        escHtml,
        escAttr,
        escJs,
        safeUrl,
        sanitizeHtml
    };
})();

/***********************************************************************
* FWWebEx.Lifecycle (NX-035)
* - Controle oficial de visibilidade de hosts em abas (WebExTabs) e documento
* - Permite pausar timers, polling, atalhos e audio quando a aba esta oculta
**********************************************************************/
FWWebEx.Lifecycle = (() => {
    function isHostVisible(el) {
        if (!el) return false;
        if (typeof document !== 'undefined' && document.hidden) return false;
        if (typeof el.isConnected === 'boolean' && !el.isConnected) return false;
        let cur = el;
        while (cur && cur.nodeType === 1) {
            if (cur.hidden) return false;
            if (cur.classList && cur.classList.contains('tab-pane') && !cur.classList.contains('active')) {
                return false;
            }
            if (cur.style && (cur.style.display === 'none' || cur.style.visibility === 'hidden')) {
                return false;
            }
            if (typeof window !== 'undefined' && typeof window.getComputedStyle === 'function') {
                try {
                    const cs = window.getComputedStyle(cur);
                    if (cs && (cs.display === 'none' || cs.visibility === 'hidden')) return false;
                } catch (_err) {}
            }
            cur = cur.parentElement;
        }
        if (typeof el.getBoundingClientRect === 'function') {
            try {
                const rect = el.getBoundingClientRect();
                if (rect && rect.width === 0 && rect.height === 0 && el.offsetParent === null) {
                    return false;
                }
            } catch (_err) {}
        }
        return true;
    }

    function onVisibilityChange(el, callback) {
        if (!el || typeof callback !== 'function' || typeof document === 'undefined') {
            return function () {};
        }
        let lastState = isHostVisible(el);
        function check() {
            const nextState = isHostVisible(el);
            if (nextState !== lastState) {
                lastState = nextState;
                try {
                    callback(nextState, el);
                } catch (_err) {}
            }
        }
        const events = ['visibilitychange', 'shown.bs.tab', 'hidden.bs.tab', 'fwwebex:tab-change'];
        events.forEach((ev) => document.addEventListener(ev, check));
        return function unsubscribe() {
            events.forEach((ev) => document.removeEventListener(ev, check));
        };
    }

    return {
        isHostVisible,
        onVisibilityChange
    };
})();

/***********************************************************************
* FWWebEx.FocusMode (NX-035)
* - Modo Foco reutilizavel para layouts split-view, paineis e apps ERP
* - Persiste preferencia em localStorage e respeita visibilidade de aba
**********************************************************************/
FWWebEx.FocusMode = (() => {
    function isEditableTarget(target) {
        if (!target) return false;
        const tag = String(target.tagName || '').toUpperCase();
        return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || !!target.isContentEditable;
    }

    function readSaved(storageKey, fallback) {
        if (!storageKey || typeof window === 'undefined' || !window.localStorage) return !!fallback;
        try {
            const raw = window.localStorage.getItem(storageKey);
            if (raw === '1' || raw === 'true') return true;
            if (raw === '0' || raw === 'false') return false;
        } catch (_err) {}
        return !!fallback;
    }

    function writeSaved(storageKey, active) {
        if (!storageKey || typeof window === 'undefined' || !window.localStorage) return;
        try {
            window.localStorage.setItem(storageKey, active ? '1' : '0');
        } catch (_err) {}
    }

    function attach(options) {
        const cfg = options || {};
        const host = cfg.host || null;
        const button = cfg.button || null;
        const className = cfg.className || 'is-focus-mode';
        const storageKey = cfg.storageKey || '';
        const shortcutKey = cfg.shortcutKey == null ? 'p' : String(cfg.shortcutKey || '').toLowerCase();
        const labelShow = cfg.labelShow || 'Mostrar Painel';
        const labelHide = cfg.labelHide || 'Ocultar Painel';
        const onChange = typeof cfg.onChange === 'function' ? cfg.onChange : null;

        let active = readSaved(storageKey, !!cfg.defaultActive);

        function apply(notify) {
            if (host && host.classList) {
                host.classList.toggle(className, active);
            }
            if (button) {
                button.textContent = active ? labelShow : labelHide;
                if (typeof button.setAttribute === 'function') {
                    button.setAttribute('aria-pressed', active ? 'true' : 'false');
                }
            }
            if (notify && onChange) {
                try {
                    onChange(active, host);
                } catch (_err) {}
            }
        }

        function setActive(flag) {
            active = !!flag;
            writeSaved(storageKey, active);
            apply(true);
            return active;
        }

        function toggle() {
            return setActive(!active);
        }

        function onClick() {
            toggle();
        }

        function onKeyDown(ev) {
            if (!shortcutKey || !ev || ev.ctrlKey || ev.altKey || ev.metaKey) return;
            if (isEditableTarget(ev.target)) return;
            if (host && FWWebEx.Lifecycle && !FWWebEx.Lifecycle.isHostVisible(host)) return;
            if (String(ev.key || '').toLowerCase() === shortcutKey) {
                if (typeof ev.preventDefault === 'function') ev.preventDefault();
                toggle();
            }
        }

        if (button && typeof button.addEventListener === 'function') {
            button.addEventListener('click', onClick);
        }
        if (shortcutKey && typeof document !== 'undefined' && typeof document.addEventListener === 'function') {
            document.addEventListener('keydown', onKeyDown);
        }

        apply(false);

        return {
            isActive: () => active,
            setActive,
            toggle,
            destroy: () => {
                if (button && typeof button.removeEventListener === 'function') {
                    button.removeEventListener('click', onClick);
                }
                if (shortcutKey && typeof document !== 'undefined' && typeof document.removeEventListener === 'function') {
                    document.removeEventListener('keydown', onKeyDown);
                }
            }
        };
    }

    return { attach };
})();


/***********************************************************************
* FWWebEx.Events
* - Event bus com memoria de eventos disparados
* - Evita polling espalhado pela aplicacao
**********************************************************************/
FWWebEx.Events = (() => {

    const fired = {};

    function on(name, callback, options = {}) {
        const once = !!options.once;

        if (fired[name]) {
            callback({ type: name, detail: fired[name] });
            return;
        }

        const handler = (event) => {
            callback(event);
            if (once) {
                document.removeEventListener(name, handler);
            }
        };

        document.addEventListener(name, handler);
    }

    function once(name, callback) {
        on(name, callback, { once: true });
    }

    function emit(name, detail) {
        fired[name] = detail ?? true;
        document.dispatchEvent(new CustomEvent(name, { detail }));
    }

    function hasFired(name) {
        return Object.prototype.hasOwnProperty.call(fired, name);
    }

    return { on, once, emit, hasFired };

})();

/***********************************************************************
* FWWebEx.TWebChannel
* - Reutiliza o provider da TOTVS quando ele ja existe no documento
* - Carrega somente twebchannel.js quando o iframe ainda nao o possui
* - Nao depende dos detalhes privados de fwprotheus.js/totvstec.js
* - Serializa load/connect e oferece um EventTarget estavel ao FWWebEx
**********************************************************************/
FWWebEx.TWebChannel = (() => {

    const PLATFORM_SOURCE = '__FWWEBEX_TWEBCHANNEL_PLATFORM_SOURCE__';
    const PINNED_SOURCE = 'https://cdn.jsdelivr.net/npm/@totvs/twebchannel-js@1.0.3/twebchannel.js';
    const SCRIPT_ATTRIBUTE = 'data-fwwebex-twebchannel';

    let loadPromise = null;
    let connectPromise = null;
    let responseTarget = null;
    let connected = false;
    let lastError = null;
    const receivers = new Set();

    function bridgeError(code, message, cause) {
        const error = new Error(message);
        error.name = 'FWWebExTWebChannelError';
        error.code = code;
        if (cause) {
            error.cause = cause;
        }
        return error;
    }

    function withinDeadline(promise, deadline, code, message) {
        const remaining = deadline - Date.now();
        if (remaining <= 0) {
            return Promise.reject(bridgeError(code, message));
        }
        return new Promise((resolve, reject) => {
            let settled = false;
            const timer = setTimeout(() => {
                if (settled) return;
                settled = true;
                reject(bridgeError(code, message));
            }, remaining);
            const finish = callback => value => {
                if (settled) return;
                settled = true;
                clearTimeout(timer);
                callback(value);
            };
            promise.then(finish(resolve), finish(reject));
        });
    }

    function getChannel() {
        return window.twebchannel;
    }

    function isProvider(channel) {
        return !!channel &&
            typeof channel.connect === 'function' &&
            typeof channel.jsToAdvpl === 'function';
    }

    function getEventTarget() {
        const channel = getChannel();
        if (
            !responseTarget &&
            channel?.eventTarget &&
            typeof channel.eventTarget.addEventListener === 'function' &&
            typeof channel.eventTarget.removeEventListener === 'function' &&
            typeof channel.eventTarget.dispatchEvent === 'function'
        ) {
            responseTarget = channel.eventTarget;
        }
        if (!responseTarget) {
            responseTarget = new EventTarget();
        }
        if (channel && !channel.eventTarget) {
            // Alias de compatibilidade para exemplos legados. O dono do
            // dispatcher continua sendo o bridge FWWebEx.
            channel.eventTarget = responseTarget;
        }
        return responseTarget;
    }

    function installReceiver(channel) {
        if (!isProvider(channel) || channel.__fwwebexReceiverInstalled === true) {
            return;
        }
        const previous = channel.advplToJs;
        channel.advplToJs = function (...args) {
            let handled = false;
            receivers.forEach(receiver => {
                try {
                    if (receiver(...args) === true) handled = true;
                } catch (error) {
                    console.error('[FWWebEx] Erro no receptor AdvPLToJS:', error);
                }
            });
            // Retornar true declara a mensagem como tratada. Mensagens nao
            // reconhecidas continuam no receptor anterior da plataforma.
            if (!handled && typeof previous === 'function') {
                try {
                    previous.apply(channel, args);
                } catch (error) {
                    console.error('[FWWebEx] Erro no receptor AdvPLToJS anterior:', error);
                }
            }
        };
        channel.__fwwebexReceiverInstalled = true;
    }

    function onAdvplToJs(receiver) {
        if (typeof receiver !== 'function') {
            throw new TypeError('O receptor AdvPLToJS deve ser uma funcao.');
        }
        receivers.add(receiver);
        installReceiver(getChannel());
        return () => receivers.delete(receiver);
    }

    function configuredSources() {
        const configured = FWWebEx.config?.twebchannel?.src;
        return [configured, PLATFORM_SOURCE, PINNED_SOURCE]
            .filter(source => typeof source === 'string' && source.trim())
            .filter((source, index, sources) => sources.indexOf(source) === index);
    }

    function loadScript(source, timeout) {
        return new Promise((resolve, reject) => {
            const script = document.createElement('script');
            let settled = false;
            let timer = null;
            const cleanup = () => {
                if (timer) clearTimeout(timer);
                script.onload = null;
                script.onerror = null;
            };
            const succeed = channel => {
                if (settled) return;
                settled = true;
                cleanup();
                resolve(channel);
            };
            const fail = error => {
                if (settled) return;
                settled = true;
                cleanup();
                if (typeof script.remove === 'function') script.remove();
                reject(error);
            };
            script.src = source;
            script.async = true;
            script.setAttribute(SCRIPT_ATTRIBUTE, source);
            script.onload = () => {
                if (isProvider(getChannel())) {
                    installReceiver(getChannel());
                    succeed(getChannel());
                } else {
                    fail(bridgeError(
                        'FWWEBEX_TWEBCHANNEL_PROVIDER_INVALID',
                        'O script carregado nao publicou um twebchannel compativel.'
                    ));
                }
            };
            script.onerror = () => fail(bridgeError(
                'FWWEBEX_TWEBCHANNEL_LOAD_FAILED',
                'Nao foi possivel carregar twebchannel.js de ' + source + '.'
            ));
            timer = setTimeout(() => fail(bridgeError(
                'FWWEBEX_TWEBCHANNEL_LOAD_TIMEOUT',
                'Tempo esgotado ao carregar twebchannel.js de ' + source + '.'
            )), Math.max(1, Number(timeout) || 1));
            document.head.appendChild(script);
        });
    }

    function load(options = {}) {
        const current = getChannel();
        if (isProvider(current)) {
            getEventTarget();
            installReceiver(current);
            return Promise.resolve(current);
        }
        const timeout = Math.max(250, Number(options.timeout) || 5000);
        const requestedDeadline = Number(options.deadline);
        const callerDeadline = Number.isFinite(requestedDeadline) && requestedDeadline > 0
            ? requestedDeadline
            : Date.now() + timeout;
        if (loadPromise) {
            return withinDeadline(
                loadPromise,
                callerDeadline,
                'FWWEBEX_TWEBCHANNEL_LOAD_TIMEOUT',
                'Tempo esgotado ao aguardar o carregamento de twebchannel.js.'
            );
        }

        // O budget da tentativa compartilhada nao pertence ao primeiro
        // consumidor. Cada chamada conserva seu proprio deadline, enquanto
        // a carga subjacente pode servir consumidores posteriores.
        const loadTimeout = Math.max(
            250,
            Number(FWWebEx.config?.twebchannel?.loadTimeout) || 5000
        );
        const loadDeadline = Date.now() + loadTimeout;
        const sources = configuredSources();
        let sourceError = null;

        const trySource = index => {
            if (index >= sources.length) {
                return Promise.reject(sourceError || bridgeError(
                    'FWWEBEX_TWEBCHANNEL_DEPENDENCY_MISSING',
                    'Nenhuma origem de twebchannel.js foi configurada.'
                ));
            }
            const remaining = loadDeadline - Date.now();
            if (remaining <= 0) {
                return Promise.reject(sourceError || bridgeError(
                    'FWWEBEX_TWEBCHANNEL_LOAD_TIMEOUT',
                    'Tempo esgotado ao localizar twebchannel.js.'
                ));
            }
            const sourceTimeout = Math.max(
                1,
                Math.floor(remaining / (sources.length - index))
            );
            return loadScript(sources[index], sourceTimeout).catch(error => {
                sourceError = error;
                return trySource(index + 1);
            });
        };

        const pending = trySource(0);
        const shared = pending.then(channel => {
            if (loadPromise === shared) loadPromise = null;
            lastError = null;
            return channel;
        }).catch(error => {
            if (loadPromise === shared) loadPromise = null;
            lastError = bridgeError(
                'FWWEBEX_TWEBCHANNEL_DEPENDENCY_MISSING',
                'twebchannel.js nao esta disponivel no documento FWWebEx.',
                error
            );
            FWWebEx.Events.emit('FWWebEx:twebchannel:error', { error: lastError });
            throw lastError;
        });
        loadPromise = shared;
        return withinDeadline(
            loadPromise,
            callerDeadline,
            'FWWEBEX_TWEBCHANNEL_LOAD_TIMEOUT',
            'Tempo esgotado ao aguardar o carregamento de twebchannel.js.'
        );
    }

    function markConnected(channel) {
        const notify = !connected;
        connected = true;
        lastError = null;
        channel.gotConnection = true;
        getEventTarget();
        installReceiver(channel);
        if (notify) {
            FWWebEx.Events.emit('FWWebEx:twebchannel:ready', {
                version: channel.version || null
            });
        }
        return channel;
    }

    function connect(options = {}) {
        const timeout = Math.max(250, Number(options.timeout) || 5000);
        const callerDeadline = Date.now() + timeout;
        return load({ timeout, deadline: callerDeadline }).then(channel => {
            const forceReconnect = options.forceReconnect === true;
            getEventTarget();
            if (!forceReconnect && (connected || channel.gotConnection === true)) {
                return markConnected(channel);
            }
            if (connectPromise) {
                return withinDeadline(
                    connectPromise,
                    callerDeadline,
                    'FWWEBEX_TWEBCHANNEL_CONNECT_TIMEOUT',
                    'Tempo esgotado ao aguardar a conexao compartilhada.'
                );
            }
            if (forceReconnect) {
                connected = false;
                if (Object.prototype.hasOwnProperty.call(channel, 'gotConnection')) {
                    channel.gotConnection = false;
                }
            }

            const pending = new Promise((resolve, reject) => {
                let settled = false;
                let poll = null;
                let timer = null;

                const cleanup = () => {
                    document.removeEventListener('twebchannelready', ready);
                    if (poll) clearInterval(poll);
                    if (timer) clearTimeout(timer);
                };
                const ready = () => {
                    if (settled) return;
                    settled = true;
                    cleanup();
                    resolve(markConnected(channel));
                };
                const fail = error => {
                    if (settled) return;
                    settled = true;
                    cleanup();
                    lastError = error;
                    reject(error);
                };

                const connectTimeout = Math.max(
                    250,
                    Number(FWWebEx.config?.twebchannel?.connectTimeout) || 5000
                );
                const remaining = connectTimeout;
                timer = setTimeout(() => fail(bridgeError(
                    'FWWEBEX_TWEBCHANNEL_CONNECT_TIMEOUT',
                    'O TWebChannel nao conectou ao Protheus dentro do prazo.'
                )), remaining);

                try {
                    const preloaderIsConnecting =
                        channel.gotConnection === false &&
                        (
                            !!channel.channel?.port1 ||
                            (
                                Number(channel.internalPort) > 0 &&
                                channel.remoteType !== undefined &&
                                channel.remoteType !== null
                            )
                        );
                    if (preloaderIsConnecting && !forceReconnect) {
                        // O preloader ja criou o transporte. Uma segunda
                        // chamada a connect() substituiria o MessageChannel
                        // em uso; apenas observamos a tentativa existente.
                        document.addEventListener('twebchannelready', ready);
                        poll = setInterval(() => {
                            if (channel.gotConnection === true) ready();
                        }, 25);
                    } else {
                        channel.connect(ready);
                    }
                } catch (error) {
                    fail(bridgeError(
                        'FWWEBEX_TWEBCHANNEL_CONNECT_FAILED',
                        'Falha ao iniciar a conexao com o TWebChannel.',
                        error
                    ));
                }
            });

            const shared = pending.then(result => {
                if (connectPromise === shared) connectPromise = null;
                return result;
            }).catch(error => {
                if (connectPromise === shared) connectPromise = null;
                FWWebEx.Events.emit('FWWebEx:twebchannel:error', { error });
                throw error;
            });
            connectPromise = shared;

            return withinDeadline(
                connectPromise,
                callerDeadline,
                'FWWEBEX_TWEBCHANNEL_CONNECT_TIMEOUT',
                'Tempo esgotado ao aguardar a conexao compartilhada.'
            );
        });
    }

    function send(key, value, options = {}) {
        return connect(options).then(channel => {
            channel.jsToAdvpl(key, value);
            return true;
        });
    }

    function getState() {
        return {
            loaded: isProvider(getChannel()),
            connected: connected || getChannel()?.gotConnection === true,
            loading: !!loadPromise,
            connecting: !!connectPromise && !connected,
            source: getChannel()?.version || null,
            lastError
        };
    }

    return {
        load, connect, send, onAdvplToJs,
        getChannel, getEventTarget, getState
    };

})();

/***********************************************************************
* FWWebEx.ready
* - Executa callbacks quando o DOM estiver pronto
* - Mantem memoria do estado de DOM pronto para scripts tardios
**********************************************************************/
FWWebEx.state = FWWebEx.state || {};
FWWebEx.state.domReady = document.readyState !== 'loading';
FWWebEx.state.initializing = FWWebEx.state.initializing || false;
FWWebEx.state.initialized = FWWebEx.state.initialized || false;
FWWebEx.state.initCount = FWWebEx.state.initCount || 0;

FWWebEx.ready = (() => {

    let domReadyEmitted = false;

    function emitDOMReady() {
        FWWebEx.state.domReady = true;
        if (!domReadyEmitted) {
            domReadyEmitted = true;
            FWWebEx.Events.emit('FWWebEx:dom:ready', {
                readyState: document.readyState
            });
        }
    }

    function run(callback) {
        emitDOMReady();
        try {
            callback(FWWebEx.state, FWWebEx);
        } catch (err) {
            console.error('[FWWebEx] Erro em FWWebEx.ready:', err);
            FWWebEx.Events.emit('FWWebEx:init:error', {
                phase: 'ready',
                error: err
            });
        }
    }

    function ready(callback) {
        if (typeof callback !== 'function') {
            console.warn('[FWWebEx] FWWebEx.ready espera uma funcao.');
            return FWWebEx;
        }

        if (document.readyState === 'loading') {
            document.addEventListener('DOMContentLoaded', () => run(callback), { once: true });
        } else {
            setTimeout(() => run(callback), 0);
        }

        return FWWebEx;
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', emitDOMReady, { once: true });
    } else {
        emitDOMReady();
    }

    return ready;

})();

/***********************************************************************
* FWWebEx.Ready
* - Aguarda assets opcionais/obrigatorios sem loop infinito
* - Dispara:
*   FWWebEx:jquery:ready
*   FWWebEx:bootstrap:ready
*   FWWebEx:datatable:ready
*   FWWebEx:datatable:timeout
*   FWWebEx:ui:ready
**********************************************************************/
FWWebEx.Ready = (() => {

    function waitFor(checkFn, eventName, options = {}) {

        const timeout  = Number(options.timeout ?? 3000);
        const interval = Number(options.interval ?? 25);
        const optional = !!options.optional;
        const onTimeoutEmit = options.onTimeoutEmit || (eventName + ':timeout');

        let elapsed = 0;
        let done = false;

        function finish(success, payload = {}) {
            if (done) {
                return;
            }

            done = true;

            if (success) {
                FWWebEx.Events.emit(eventName, {
                    name: eventName,
                    success: true,
                    optional,
                    timeout: false,
                    ...payload
                });
            } else {
                if (!optional) {
                    console.warn('[FWWebEx] Timeout aguardando:', eventName);
                }
                FWWebEx.Events.emit(onTimeoutEmit, {
                    name: eventName,
                    success: false,
                    optional,
                    timeout: true,
                    ...payload
                });
            }
        }

        function loop() {
            try {
                if (checkFn()) {
                    finish(true);
                    return;
                }
            } catch (e) {
                console.warn('[FWWebEx] Erro ao avaliar dependencia:', eventName, e);
            }

            elapsed += interval;

            if (elapsed >= timeout) {
                finish(false);
                return;
            }

            setTimeout(loop, interval);
        }

        loop();
    }

    function jquery(options = {}) {
        waitFor(
            () => !!window.jQuery,
            'FWWebEx:jquery:ready',
            {
                timeout: options.timeout ?? 4000,
                interval: options.interval ?? 25,
                optional: options.optional ?? false
            }
        );
    }

    function bootstrap(options = {}) {
        waitFor(
            () => !!window.bootstrap && !!window.bootstrap.Modal,
            'FWWebEx:bootstrap:ready',
            {
                timeout: options.timeout ?? 4000,
                interval: options.interval ?? 25,
                optional: options.optional ?? false
            }
        );
    }

    function datatable(options = {}) {
        waitFor(
            () => !!window.jQuery && !!window.$?.fn?.DataTable,
            'FWWebEx:datatable:ready',
            {
                timeout: options.timeout ?? 2000,
                interval: options.interval ?? 25,
                optional: options.optional ?? true
            }
        );
    }

    function ui() {

        let hasJQuery = false;
        let hasBootstrap = false;

        function tryEmitUI() {
            if (hasJQuery && hasBootstrap) {
                FWWebEx.Events.emit('FWWebEx:ui:ready', {
                    jquery: true,
                    bootstrap: true
                });
            }
        }

        FWWebEx.Events.once('FWWebEx:jquery:ready', () => {
            hasJQuery = true;
            tryEmitUI();
        });

        FWWebEx.Events.once('FWWebEx:bootstrap:ready', () => {
            hasBootstrap = true;
            tryEmitUI();
        });
    }

    return { waitFor, jquery, bootstrap, datatable, ui };

})();

/***********************************************************************
* FWWebEx.Actions
* - Registro generico de acoes declarativas via data-fwwebex-action
* - Evita onclick inline
**********************************************************************/

/***********************************************************************
* FWWebEx.Mnemonics
* - Converte "&Letra" (padrao desktop Protheus) em atalho sublinhado
*   (<u>L</u>) e ativa execucao via ALT+<Tecla>
* - Suporta escape duplo "&&" -> "&" literal
* - Prioriza modais abertos (.modal.show) sobre a pagina de fundo
**********************************************************************/
FWWebEx.Mnemonics = (() => {
    const SELECTOR = 'button, a.btn, [role="button"], label[for], .nav-link, [data-fwwebex-mnemonic]';
    let listenerBound = false;

    function escapeHtml(text) {
        if (FWWebEx && FWWebEx.Safe) return FWWebEx.Safe.escHtml(text);
        return String(text == null ? '' : text)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;');
    }

    function parseMnemonic(rawText) {
        const text = String(rawText == null ? '' : rawText);
        let out = '';
        let key = '';
        let i = 0;
        while (i < text.length) {
            const ch = text[i];
            if (ch === '&') {
                if (i + 1 < text.length && text[i + 1] === '&') {
                    out += '&amp;';
                    i += 2;
                    continue;
                }
                if (!key && i + 1 < text.length && /[A-Za-z0-9]/.test(text[i + 1])) {
                    key = text[i + 1].toLowerCase();
                    out += '<u class="fwwebex-mnemonic" style="text-underline-offset:2px;">' + escapeHtml(text[i + 1]) + '</u>';
                    i += 2;
                    continue;
                }
            }
            out += escapeHtml(ch);
            i += 1;
        }
        return { key, html: out };
    }

    function processElement(el) {
        if (!el || el.__fwwebexMnemonicBound) return;
        if (el.children && el.children.length > 0 && !el.hasAttribute('data-fwwebex-mnemonic')) return;
        const raw = el.textContent;
        if (!raw || raw.indexOf('&') === -1) return;
        const parsed = parseMnemonic(raw);
        if (!parsed.key && raw.indexOf('&&') === -1) return;
        el.__fwwebexMnemonicBound = true;
        el.innerHTML = parsed.html;
        if (parsed.key) {
            el.setAttribute('data-fwwebex-accesskey', parsed.key);
            el.setAttribute('accesskey', parsed.key);
        }
    }

    function isVisible(el) {
        if (!el || el.disabled || el.getAttribute('aria-disabled') === 'true') return false;
        if (typeof el.offsetParent !== 'undefined') {
            const cs = typeof window !== 'undefined' && window.getComputedStyle ? window.getComputedStyle(el) : null;
            if (cs && (cs.display === 'none' || cs.visibility === 'hidden')) return false;
            if (el.offsetParent === null && (!cs || cs.position !== 'fixed')) return false;
        }
        return true;
    }

    function findTarget(key) {
        if (typeof document === 'undefined') return null;
        const modals = document.querySelectorAll ? Array.from(document.querySelectorAll('.modal.show')) : [];
        const scopes = modals.length > 0 ? [modals[modals.length - 1], document] : [document];
        const q = '[data-fwwebex-accesskey="' + key + '"]';
        for (let s = 0; s < scopes.length; s += 1) {
            const candidates = scopes[s].querySelectorAll ? scopes[s].querySelectorAll(q) : [];
            for (let c = 0; c < candidates.length; c += 1) {
                if (isVisible(candidates[c])) return candidates[c];
            }
        }
        return null;
    }

    function onKeyDown(ev) {
        if (!ev || !ev.altKey || ev.ctrlKey || ev.metaKey) return;
        const key = String(ev.key || '').toLowerCase();
        if (!/^[a-z0-9]$/.test(key)) return;
        const target = findTarget(key);
        if (!target) return;
        ev.preventDefault();
        if (target.tagName && target.tagName.toUpperCase() === 'LABEL') {
            const forId = target.getAttribute('for');
            const inputEl = forId && document.getElementById ? document.getElementById(forId) : null;
            if (inputEl && typeof inputEl.focus === 'function') {
                inputEl.focus();
                return;
            }
        }
        if (typeof target.focus === 'function') target.focus();
        if (typeof target.click === 'function') target.click();
    }

    function bind(rootNode = document) {
        if (!rootNode) return;
        if (rootNode.matches && rootNode.matches(SELECTOR)) {
            processElement(rootNode);
        }
        if (rootNode.querySelectorAll) {
            rootNode.querySelectorAll(SELECTOR).forEach(processElement);
        }
        if (!listenerBound && typeof document !== 'undefined' && document.addEventListener) {
            document.addEventListener('keydown', onKeyDown);
            listenerBound = true;
        }
    }

    return { parseMnemonic, processElement, findTarget, onKeyDown, bind };
})();

FWWebEx.Actions = (() => {

    const registry = {};

    function register(name, handler) {
        if (!name || typeof handler !== 'function') {
            console.warn('[FWWebEx] Acao invalida ao registrar:', name);
            return;
        }
        registry[name] = handler;
    }

    function execute(el, event) {
        if (!el) {
            return;
        }

        const actionName = el.dataset.fwwebexAction;

        if (!actionName) {
            return;
        }

        const handler = registry[actionName];

        if (typeof handler !== 'function') {
            console.warn('[FWWebEx] Acao nao registrada:', actionName, el);
            return;
        }

        try {
            handler(el, event);
        } catch (err) {
            console.error('[FWWebEx] Erro executando acao:', actionName, err);
        }
    }

    function bind(root = document) {

        let elements = [];

        if (root?.matches?.('[data-fwwebex-action]')) {
            elements.push(root);
        }

        if (root?.querySelectorAll) {
            elements = elements.concat(Array.from(root.querySelectorAll('[data-fwwebex-action]')));
        }

        elements.forEach(el => {

            if (el.__fwwebexActionBound) {
                return;
            }

            const eventName = el.dataset.fwwebexEvent || 'click';

            el.addEventListener(eventName, function(event) {

                const preventDefault = el.dataset.fwwebexPreventDefault;
                const shouldPrevent =
                    preventDefault === undefined ||
                    String(preventDefault).toLowerCase() === 'true';

                if (shouldPrevent && event?.preventDefault) {
                    event.preventDefault();
                }

                execute(el, event);
            });

            el.__fwwebexActionBound = true;
        });
    }

    return { register, execute, bind };

})();

/***********************************************************************
* Acoes padrao
**********************************************************************/
FWWebEx.Actions.register('open-modal', function(el) {

    const target =
        el.dataset.target ||
        el.dataset.bsTarget ||
        el.getAttribute('href');

    if (!target || target === '#') {
        console.warn('[FWWebEx] open-modal sem target:', el);
        return;
    }

    const modalEl = document.querySelector(target);

    if (!modalEl) {
        console.warn('[FWWebEx] Modal nao encontrado:', target);
        return;
    }

    if (window.bootstrap?.Modal) {
        const modal = bootstrap.Modal.getOrCreateInstance(modalEl);
        modal.show();
        return;
    }

    if (FWWebExHasJQuery() && typeof window.jQuery(modalEl).modal === 'function') {
        window.jQuery(modalEl).modal('show');
        return;
    }

    console.warn('[FWWebEx] Nenhum motor de modal disponivel para:', target);
});

FWWebEx.Actions.register('close-modal', function(el) {

    const target =
        el.dataset.target ||
        el.dataset.bsTarget ||
        el.getAttribute('href');

    let modalEl = null;

    if (target && target !== '#') {
        modalEl = document.querySelector(target);
    } else {
        modalEl = el.closest('.modal');
    }

    if (!modalEl) {
        console.warn('[FWWebEx] close-modal sem modal alvo:', el);
        return;
    }

    if (window.bootstrap?.Modal) {
        const modal = bootstrap.Modal.getOrCreateInstance(modalEl);
        modal.hide();
        return;
    }

    if (FWWebExHasJQuery() && typeof window.jQuery(modalEl).modal === 'function') {
        window.jQuery(modalEl).modal('hide');
        return;
    }

    console.warn('[FWWebEx] Nenhum motor de modal disponivel para fechar:', modalEl);
});

FWWebEx.Actions.register('alert', function(el) {
    const message = el.dataset.message || 'OK';
    const title   = el.dataset.title   || 'Alert';
    const type    = el.dataset.type    || 'primary';
    FWWebExAlert(message, title, type, { dismissible: true });
});

FWWebEx.Actions.register('coming-soon', function(el) {
    const route = el.dataset.route || el.getAttribute('href') || '/';
    FWWebExShowComingSoon(route);
});

/***********************************************************************
* FWWebEx.RequestHandler (v2) - agora 100% compativel
* - Usa CustomEvent + event.detail (padrao DOM)
* - Mantem fallback para event.protheusResponse (legado)
* - Inclui logs de debug opcionais
**********************************************************************/
FWWebEx.RequestHandler = (() => {
    let _debug = true;
    const queues = new Map();
    const log = (...args) => _debug && console.log('[FWWebEx]', ...args);

    function requestError(code, message, cause) {
        const error = new Error(message);
        error.name = 'FWWebExTWebChannelError';
        error.code = code;
        if (cause) error.cause = cause;
        return error;
    }

    function enqueue(callbackEvent, operation) {
        const previous = queues.get(callbackEvent) || Promise.resolve();
        const current = previous.catch(() => false).then(operation);
        let tail = null;
        tail = current.catch(() => false).finally(() => {
            if (queues.get(callbackEvent) === tail) {
                queues.delete(callbackEvent);
            }
        });
        queues.set(callbackEvent, tail);
        return current;
    }

    function startConnectingAnimation() {
        const status = document.getElementById('fwwebex-connection-status');
        if (!status) return () => {};
        const dots = [
            document.getElementById('fwwebex_connection_status_dot1'),
            document.getElementById('fwwebex_connection_status_dot2'),
            document.getElementById('fwwebex_connection_status_dot3')
        ];
        let step = 0;
        status.style.display = 'inline';
        const interval = setInterval(() => {
            dots.forEach((d, i) => d && (d.style.visibility = i <= step ? 'visible' : 'hidden'));
            step = (step + 1) % 3;
        }, 400);
        return () => {
            clearInterval(interval);
            status.style.display = 'none';
        };
    }

    function waitForConnection(maxRetries = 5, interval = 1000) {
        const timeout = Math.max(1, Number(maxRetries) || 1) *
            Math.max(1, Number(interval) || 1);
        log('Aguardando TWebChannel pelo bridge FWWebEx:', { timeout });
        return FWWebEx.TWebChannel.connect({ timeout }).then(() => true);
    }

    function execute({
        requestData,
        callbackEvent = 'CALLBACK_DATA_RESPONSE',
        execEvent = 'CALLBACK_EXEC',
        maxRetries = 5,
        interval = 1000,
        responseTimeout = 30000,
        onResponse,
        onError
    } = {}) {
        return enqueue(callbackEvent, () => {
            const requestId = `req_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
            const connectionTimeout = Math.max(1, Number(maxRetries) || 1) *
                Math.max(1, Number(interval) || 1);
            const responseDeadline = Math.max(
                250,
                Number(responseTimeout) || 30000
            );
            const stopAnimation = startConnectingAnimation();

            return new Promise(resolve => {
                let responseTarget = null;
                let responseTimer = null;
                let settled = false;

                const cleanup = () => {
                    if (responseTimer) clearTimeout(responseTimer);
                    responseTarget?.removeEventListener(callbackEvent, handleResponse);
                    stopAnimation();
                };
                const notifyError = error => {
                    console.error('[FWWebEx] Erro no request:', error);
                    try {
                        onError?.(error);
                    } catch (callbackError) {
                        console.error('[FWWebEx] Erro no onError:', callbackError);
                    }
                };
                const fail = error => {
                    if (settled) return;
                    settled = true;
                    cleanup();
                    notifyError(error);
                    resolve(false);
                };
                const handleResponse = event => {
                    if (settled) return;
                    log('Evento recebido:', event);
                    const data = event.detail ?? event.protheusResponse;
                    if (data === undefined || data === null) {
                        log('Evento sem payload esperado - ignorado');
                        return;
                    }
                    settled = true;
                    cleanup();
                    try {
                        onResponse?.(data);
                        resolve(true);
                    } catch (error) {
                        notifyError(error);
                        resolve(false);
                    }
                };

                waitForConnection(maxRetries, interval)
                    .then(() => {
                        if (settled) return false;
                        responseTarget = FWWebEx.TWebChannel.getEventTarget();
                        responseTarget.addEventListener(callbackEvent, handleResponse);
                        responseTimer = setTimeout(() => fail(requestError(
                            'FWWEBEX_TWEBCHANNEL_RESPONSE_TIMEOUT',
                            'O Protheus nao respondeu ao request ' + requestId +
                                ' dentro do prazo.'
                        )), responseDeadline);
                        return FWWebEx.TWebChannel.send(
                            execEvent,
                            JSON.stringify({ ...requestData, requestId }),
                            { timeout: connectionTimeout }
                        );
                    })
                    .catch(error => fail(error));
            });
        });
    }

    function debug(flag = true) { _debug = !!flag; }
    return { execute, waitForConnection, startConnectingAnimation, debug };
})();

/**
* =============================================================================
* FWWebEx.Ready.withDependencies
* =============================================================================
*
* Aguarda multiplos eventos de "ready" antes de executar um callback.
*
* Este metodo implementa um mecanismo declarativo de dependencias entre
* componentes/features do FWWebEx, permitindo que modulos sejam carregados
* de forma desacoplada e sincronizada atraves do sistema de eventos.
*
* -----------------------------------------------------------------------------
* CONCEITO
* -----------------------------------------------------------------------------
* Em vez de depender da ordem de carregamento de scripts ou uso de polling
* (setTimeout/setInterval), este metodo utiliza eventos explicitos de readiness.
*
* Cada dependencia deve emitir um evento no padrao:
*
*     FWWebEx.Events.emit('<namespace>:ready')
*
* Exemplo:
*     FWWebEx.Events.emit('FWWebEx:ascii:ready')
*
* -----------------------------------------------------------------------------
* PARAMETROS
* -----------------------------------------------------------------------------
* @param {Array<string>} deps
* Lista de eventos que devem ser aguardados antes da execucao do callback.
*
* Exemplo:
* [
*   'FWWebEx:jquery:ready',
*   'FWWebEx:ascii:ready'
* ]
*
* @param {Function} callback
* Funcao executada apos todas as dependencias terem sido resolvidas.
*
* Recebe como argumento um objeto "state" contendo o status das dependencias:
*
* {
*   'FWWebEx:jquery:ready': true,
*   'FWWebEx:ascii:ready' : true
* }
*
* -----------------------------------------------------------------------------
* COMPORTAMENTO
* -----------------------------------------------------------------------------
* - Cada dependencia e escutada utilizando FWWebEx.Events.once
* - O callback sera executado apenas UMA vez
* - A ordem dos eventos NAO importa
* - Nao ha polling ou verificacao ativa (event-driven)
*
* -----------------------------------------------------------------------------
* EXEMPLO DE USO
* -----------------------------------------------------------------------------
*
* FWWebEx.Ready.withDependencies(
*     [
*         'FWWebEx:jquery:ready',
*         'FWWebEx:ascii:ready'
*     ],
*     function (state) {
*         FWWebExAsciiEngine.start({
*             id: 'loader',
*             script: '...'
*         });
*     }
* );
*
* -----------------------------------------------------------------------------
* BOAS PRATICAS
* -----------------------------------------------------------------------------
* - Cada feature deve ser responsavel por emitir seu proprio evento de ready
* - Evite dependencias implicitas (ex: assumir que jQuery ja esta carregado)
* - Use nomes de eventos padronizados: "FWWebEx:<feature>:ready"
*
* -----------------------------------------------------------------------------
* LIMITACOES
* -----------------------------------------------------------------------------
* - Caso um evento nunca seja emitido, o callback nao sera executado
* - Nao possui timeout nativo (pode ser implementado externamente)
*
* -----------------------------------------------------------------------------
* VISAO ARQUITETURAL
* -----------------------------------------------------------------------------
* Este metodo e base para um modelo de carregamento orientado a eventos,
* permitindo evolucao para:
*
* - Sistema de plugins/features com dependsOn
* - Gerenciador de assets com prioridade
* - Bootstrapping modular do FWWebEx
*
* Em essencia:
*     "Nao pergunte se esta pronto. Espere ser avisado."
*
* =============================================================================
*/
FWWebEx.Ready.withDependencies = function(deps, callback) {

    const state = {};
    let remaining = deps.length;

    deps.forEach(dep => {
        FWWebEx.Events.once(dep, () => {
            state[dep] = true;
            remaining--;

            if (remaining === 0) {
                callback(state);
            }
        });
    });
};

/**
* Executor generico FWWebEx para WS, REST Basic, REST OAuth2 e Link Direto
* Executa acao a partir de um link/menu/card
* @param {Object} options
*   type: 'ws' | 'rest-basic' | 'rest-oauth2' | 'link'
*   url: endpoint ou rota
*   data: payload (objeto)
*   target: seletor do elemento para renderizar ou 'overlay'
*   auth: { user, pass } para basic ou { token } para oauth2
*   ws: { action, callbackEvent, execEvent }
*/
function FWWebExExecute(options) {
    const { type, url, data, target, auth, ws } = options;

    if (type === 'ws') {
        FWWebEx.RequestHandler.execute({
            requestData: { ...data },
            callbackEvent: ws?.callbackEvent || 'CALLBACK_DATA_RESPONSE',
            execEvent: ws?.execEvent || 'CALLBACK_EXEC',
            onResponse: (response) => FWWebExRenderResponse(response, target),
            onError: (err) => console.error('Erro WS:', err)
        });
    }
    else if (type === 'rest-basic') {
        fetch(url, {
            method: 'POST',
            headers: {
                'Authorization': 'Basic ' + btoa(`${auth.user}:${auth.pass}`),
                'Content-Type': 'application/json'
            },
            body: JSON.stringify(data || {})
        })
        .then(r => r.text())
        .then(content => FWWebExRenderResponse(content, target))
        .catch(err => console.error('Erro REST Basic:', err));
    }
    else if (type === 'rest-oauth2') {
        let token = auth?.token;

        if (!token) {
            try {
                const erpTokenData = JSON.parse(sessionStorage.getItem('ERPTOKEN') || '{}');
                if (erpTokenData?.access_token) {
                    token = erpTokenData.access_token;
                }
            } catch (e) {
                console.warn('Nao foi possivel ler o ERPTOKEN:', e);
            }
        }

        if (!token) {
            console.error('Token OAuth2 nao encontrado! Verifique login ou configuracao.');
            return;
        }

        fetch(url, {
            method: 'POST',
            headers: {
                'Authorization': `Bearer ${token}`,
                'Content-Type': 'application/json'
            },
            body: JSON.stringify(data || {})
        })
        .then(r => r.text())
        .then(content => FWWebExRenderResponse(content, target))
        .catch(err => console.error('Erro REST OAuth2:', err));
    }
    else if (type === 'link') {
        fetch(url)
            .then(r => r.text())
            .then(content => FWWebExRenderResponse(content, target))
            .catch(err => console.error('Erro Link Direto:', err));
    }
}

/**
* Renderiza resposta no destino ou overlay
*/
function FWWebExRenderResponse(content, target) {
    if (target === 'overlay') {
        FWWebExShowOverlay(content);
    } else if (target && document.querySelector(target)) {
        document.querySelector(target).innerHTML = content;
        FWWebEx.Actions.bind(document.querySelector(target));
    } else {
        console.warn('Destino nao encontrado:', target);
    }
}

/**
* Mostra sobreposicao
*/
function FWWebExShowOverlay(html) {
    let overlay = document.getElementById('fwwebex-overlay');
    if (!overlay) {
        overlay = document.createElement('div');
        overlay.id = 'fwwebex-overlay';
        overlay.style.cssText = `
            position: fixed; top:0; left:0; width:100%; height:100%;
            background: rgba(0,0,0,0.7); z-index: 99999; padding:2rem; overflow:auto;
        `;
        document.body.appendChild(overlay);
        overlay.addEventListener('click', e => {
            if (e.target.id === 'fwwebex-overlay') overlay.remove();
        });
    }
    overlay.innerHTML = `<div style="background:white;padding:1rem;border-radius:8px;">${html}</div>`;
    FWWebEx.Actions.bind(overlay);
}

/**
* Captura cliques em qualquer elemento com data-fwwebex-action-type
*/
document.addEventListener('click', function (e) {
    const el = e.target.closest('[data-fwwebex-action-type]');
    if (el) {
        e.preventDefault();
        FWWebExExecute({
            type: el.dataset.fwwebexActionType,
            url: el.dataset.fwwebexUrl,
            target: el.dataset.fwwebexTarget || 'overlay',
            data: el.dataset.fwwebexPayload ? JSON.parse(el.dataset.fwwebexPayload) : {},
            auth: el.dataset.fwwebexAuth ? JSON.parse(el.dataset.fwwebexAuth) : {},
            ws: el.dataset.fwwebexWs ? JSON.parse(el.dataset.fwwebexWs) : {}
        });
    }
});

/** Helper function
* Creates and displays a customizable modal dialog using Bootstrap styling, similar to WebExDataTableFilterPanelEx.
*/
function FWWebExAlert(message, title = 'Alert', type = 'primary', options = {}) {
    const defaultOptions = {
        autoClose: false,
        autoCloseDelay: 5000,
        dismissible: true,
        target: document.body,
        detailed: false
    };
    const settings = { ...defaultOptions, ...options };

    if (!message || typeof message !== 'string') {
        console.error('FWWebExAlert: Message is required and must be a string.');
        return null;
    }
    if (!['primary', 'secondary', 'success', 'danger', 'warning', 'info', 'light', 'dark'].includes(type)) {
        console.warn(`FWWebExAlert: Invalid type '${type}'. Defaulting to 'primary'.`);
        type = 'primary';
    }
    if (!settings.target || !settings.target.appendChild) {
        console.error('FWWebExAlert: Invalid target element. Using document.body.');
        settings.target = document.body;
    }

    const iconMap = {
        primary: 'bi-info-circle-fill',
        secondary: 'bi-info-circle-fill',
        success: 'bi-check-circle-fill',
        danger: 'bi-exclamation-circle-fill',
        warning: 'bi-exclamation-triangle-fill',
        info: 'bi-info-circle-fill',
        light: 'bi-info-circle-fill',
        dark: 'bi-info-circle-fill'
    };

    try {
        const modalId = 'fwwebex-alert-modal-' + Date.now();
        const dialogId = modalId + '-dialog';
        const contentId = modalId + '-content';

        const modalDiv = document.createElement('div');
        modalDiv.id = modalId;
        modalDiv.className = `modal fade ${settings.dismissible ? '' : 'modal-static'}`;
        modalDiv.setAttribute('tabindex', '-1');
        modalDiv.setAttribute('role', 'dialog');
        modalDiv.style.display = 'block';

        let modalBodyContent = '';
        if (settings.detailed && message.length > 100) {
            modalBodyContent = `
                <textarea class="form-control" rows="5" readonly>${message}</textarea>
            `;
        } else {
            modalBodyContent = `<p>${message}</p>`;
        }

        modalDiv.innerHTML = `
            <div class="modal-dialog modal-dialog-centered modal-lg" id="${dialogId}" role="document">
                <div class="modal-content" id="${contentId}">
                    <div class="modal-header bg-${type} text-white">
                        <h5 class="modal-title"><i class="bi ${iconMap[type]} me-2"></i>${title}</h5>
                        ${settings.dismissible ? '<button type="button" class="btn-close btn-close-white" data-bs-dismiss="modal" aria-label="Close"></button>' : ''}
                    </div>
                    <div class="modal-body">
                        ${modalBodyContent}
                    </div>
                    <div class="modal-footer">
                        <button type="button" class="btn btn-${type}" data-bs-dismiss="modal">OK</button>
                    </div>
                </div>
            </div>
        `;

        settings.target.appendChild(modalDiv);

        if (typeof bootstrap !== 'undefined' && bootstrap.Modal) {
            const bsModal = new bootstrap.Modal(modalDiv, {
                backdrop: settings.dismissible ? 'static' : true,
                keyboard: settings.dismissible,
                focus: true
            });

            bsModal.show();

            if (settings.autoClose) {
                setTimeout(() => {
                    bsModal.hide();
                }, settings.autoCloseDelay);
            }

            modalDiv.addEventListener('hidden.bs.modal', () => {
                if (modalDiv.parentNode) {
                    modalDiv.parentNode.removeChild(modalDiv);
                }
            });
        } else {
            console.warn('FWWebExAlert: Bootstrap JS not loaded. Modal will be static.');
            modalDiv.classList.add('show');
            modalDiv.style.display = 'block';
            document.body.classList.add('modal-open');
        }

        return modalDiv;
    } catch (error) {
        console.error('FWWebExAlert: Failed to create modal:', error);
        return null;
    }
}

function FWWebExDecodeHTMLEntities(text) {
    const txt = document.createElement("textarea");
    txt.innerHTML = text;
    return txt.value;
}

function FWWebExShowComingSoon(route) {
    FWWebExAlert(FWWebExDecodeHTMLEntities('Rota '+route+' ainda n&atilde;o implementada!'), 'Info' ,'info', { dismissible: true });
}

function FWWebExAllTrim(str) {
    if (typeof str !== "string") {
        throw new TypeError("Input must be a string");
    }
    return str.trim().replace(/\s+/g, " ");
}

/***********************************************************************
* FWWebEx.init
* - Inicializador configuravel do runtime
* - Hooks: beforeInit, afterInit, onError
**********************************************************************/
FWWebEx.Lifecycle = Object.assign(FWWebEx.Lifecycle || {}, (() => {

    const DEFAULT_CONFIG = {
        ready: {
            jquery: {
                timeout: 4000,
                interval: 25,
                optional: false
            },
            bootstrap: {
                timeout: 4000,
                interval: 25,
                optional: false
            },
            datatable: {
                timeout: 2000,
                interval: 25,
                optional: true
            }
        },
        features: {
            ui: true,
            jquery: true,
            bootstrap: true,
            datatable: true
        },
        actions: {
            autoBind: true,
            observeMutations: true
        },
        hooks: {
            beforeInit: null,
            afterInit: null,
            onError: null
        }
    };

    let mutationObserver = null;

    function isPlainObject(value) {
        return Object.prototype.toString.call(value) === '[object Object]';
    }

    function mergeConfig(target, source) {
        Object.keys(source || {}).forEach(key => {
            const sourceValue = source[key];
            const targetValue = target[key];

            if (isPlainObject(sourceValue)) {
                target[key] = mergeConfig(
                    isPlainObject(targetValue) ? targetValue : {},
                    sourceValue
                );
            } else {
                target[key] = sourceValue;
            }
        });

        return target;
    }

    function buildConfig(config) {
        return mergeConfig(
            mergeConfig({}, DEFAULT_CONFIG),
            mergeConfig(mergeConfig({}, FWWebEx.config || {}), config || {})
        );
    }

    function callHook(name, config, payload) {
        const hook = config?.hooks?.[name];

        if (!hook) {
            return;
        }

        const hooks = Array.isArray(hook) ? hook : [hook];

        hooks.forEach(fn => {
            if (typeof fn === 'function') {
                fn(payload || config, FWWebEx.state, FWWebEx);
            }
        });
    }

    function handleError(error, config, phase) {
        FWWebEx.state.initializing = false;
        FWWebEx.state.lastError = error;

        console.error('[FWWebEx] Erro no bootstrap:', error);

        try {
            callHook('onError', config || {}, {
                phase,
                error
            });
        } catch (hookError) {
            console.error('[FWWebEx] Erro no hook onError:', hookError);
        }

        FWWebEx.Events.emit('FWWebEx:init:error', {
            phase,
            error
        });
    }

    function startReadyChecks(config) {
        if (config.features.ui !== false) {
            FWWebEx.Ready.ui();
        }

        if (config.features.jquery !== false) {
            FWWebEx.Ready.jquery(config.ready.jquery);
        }

        if (config.features.bootstrap !== false) {
            FWWebEx.Ready.bootstrap(config.ready.bootstrap);
        }

        if (config.features.datatable !== false) {
            FWWebEx.Ready.datatable(config.ready.datatable);
        }
    }

    function bindActions(config) {
        if (config.actions.autoBind === false) {
            return;
        }

        FWWebEx.Events.on('FWWebEx:ui:ready', function () {
            FWWebEx.Actions.bind(document);
            FWWebEx.Mnemonics.bind(document);
        });
        FWWebEx.Mnemonics.bind(document);

        if (
            config.actions.observeMutations !== false &&
            window.MutationObserver &&
            document.body &&
            !mutationObserver
        ) {
            mutationObserver = new MutationObserver(function(mutations) {
                mutations.forEach(function(mutation) {
                    mutation.addedNodes.forEach(function(node) {
                        if (node.nodeType === 1) {
                            FWWebEx.Actions.bind(node);
                            FWWebEx.Mnemonics.bind(node);
                        }
                    });
                });
            });

            mutationObserver.observe(document.body, {
                childList: true,
                subtree: true
            });
        }
    }

    function init(config = {}) {
        config = config || {};

        if (FWWebEx.state.initialized && config.force !== true) {
            return FWWebEx.state;
        }

        if (FWWebEx.state.initializing) {
            return FWWebEx.state;
        }

        const resolvedConfig = buildConfig(config);

        FWWebEx.config = resolvedConfig;
        FWWebEx.state.config = resolvedConfig;
        FWWebEx.state.initializing = true;

        try {
            FWWebEx.Events.emit('FWWebEx:init:before', {
                config: resolvedConfig
            });

            callHook('beforeInit', resolvedConfig);

            startReadyChecks(resolvedConfig);
            bindActions(resolvedConfig);

            FWWebEx.state.initialized = true;
            FWWebEx.state.initializing = false;
            FWWebEx.state.initCount += 1;

            FWWebEx.Events.emit('FWWebEx:init:after', {
                config: resolvedConfig,
                state: FWWebEx.state
            });

            callHook('afterInit', resolvedConfig);
        } catch (error) {
            handleError(error, resolvedConfig, 'init');
        }

        return FWWebEx.state;
    }

    function getConfig() {
        return FWWebEx.config || buildConfig();
    }

    function isInitialized() {
        return !!FWWebEx.state.initialized;
    }

    return { init, getConfig, isInitialized };

})());

FWWebEx.init = FWWebEx.Lifecycle.init;
FWWebEx.getConfig = FWWebEx.Lifecycle.getConfig;
FWWebEx.isInitialized = FWWebEx.Lifecycle.isInitialized;


/***********************************************************************
* FWWebEx.Permissions
* - Motor global de permissoes/RBAC no frontend (espelha WebExPermissions TL++)
* - Suporta politica global de sessao + overrides locais por componente
* - Dot-notation (can / canAny / canAll), wildcards (*) e atributos DOM
**********************************************************************/
FWWebEx.Permissions = (() => {
    let globalPolicy = {};

    function isPlainObject(v) {
        return !!v && typeof v === 'object' && !Array.isArray(v);
    }

    function deepClone(obj) {
        if (Array.isArray(obj)) return obj.map(deepClone);
        if (!isPlainObject(obj)) return obj;
        const out = {};
        Object.keys(obj).forEach((k) => { out[k] = deepClone(obj[k]); });
        return out;
    }

    function mergePolicy(base, override) {
        const out = isPlainObject(base) ? deepClone(base) : {};
        if (!isPlainObject(override)) return out;
        Object.keys(override).forEach((k) => {
            const src = override[k];
            if (isPlainObject(src) && isPlainObject(out[k])) {
                out[k] = mergePolicy(out[k], src);
            } else {
                out[k] = deepClone(src);
            }
        });
        return out;
    }

    function setPolicy(policy) {
        globalPolicy = isPlainObject(policy) ? deepClone(policy) : {};
        return globalPolicy;
    }

    function getPolicy() {
        return deepClone(globalPolicy);
    }

    function getValue(path, defaultValue, policyOverride) {
        const policy = isPlainObject(policyOverride) ? policyOverride : globalPolicy;
        if (!path || typeof path !== 'string' || !isPlainObject(policy)) {
            return defaultValue;
        }
        const parts = path.trim().split('.').filter(Boolean);
        let cur = policy;
        for (let i = 0; i < parts.length; i += 1) {
            if (!isPlainObject(cur) || !Object.prototype.hasOwnProperty.call(cur, parts[i])) {
                return defaultValue;
            }
            cur = cur[parts[i]];
        }
        return cur === undefined ? defaultValue : cur;
    }

    function can(path, defaultValue = true, policyOverride = null) {
        const val = getValue(path, defaultValue, policyOverride);
        if (typeof val === 'boolean') return val;
        if (typeof val === 'number') return val !== 0;
        return defaultValue !== false;
    }

    function canAny(paths, defaultValue = true, policyOverride = null) {
        if (!Array.isArray(paths) || !paths.length) return defaultValue !== false;
        return paths.some((p) => can(p, defaultValue, policyOverride));
    }

    function canAll(paths, defaultValue = true, policyOverride = null) {
        if (!Array.isArray(paths) || !paths.length) return defaultValue !== false;
        return paths.every((p) => can(p, defaultValue, policyOverride));
    }

    function matchPattern(value, pattern) {
        const v = String(value || '').trim().toUpperCase();
        const p = String(pattern || '').trim().toUpperCase();
        if (!p) return false;
        if (p === '*') return true;
        const lead = p.startsWith('*');
        const trail = p.endsWith('*');
        const needle = p.replace(/\*/g, '');
        if (lead && trail) return v.indexOf(needle) >= 0;
        if (trail) return v.startsWith(needle);
        if (lead) return v.endsWith(needle);
        return v === p;
    }

    function isResourceAllowed(resource, allowedList, blockedList) {
        const res = String(resource || '').trim().toUpperCase();
        if (!res) return true;
        if (Array.isArray(blockedList) && blockedList.length) {
            for (let i = 0; i < blockedList.length; i += 1) {
                if (typeof blockedList[i] === 'string' && matchPattern(res, blockedList[i])) {
                    return false;
                }
            }
        }
        if (Array.isArray(allowedList) && allowedList.length) {
            for (let i = 0; i < allowedList.length; i += 1) {
                if (typeof allowedList[i] === 'string' && matchPattern(res, allowedList[i])) {
                    return true;
                }
            }
            return false;
        }
        return true;
    }

    function applyToDOM(root, policyOverride = null) {
        const container = root || document;
        if (!container || typeof container.querySelectorAll !== 'function') return;
        const nodes = container.querySelectorAll('[data-webex-perm]');
        nodes.forEach((el) => {
            const perm = el.getAttribute('data-webex-perm') || '';
            const mode = (el.getAttribute('data-webex-perm-mode') || 'hide').toLowerCase();
            const allowed = can(perm, true, policyOverride);
            if (mode === 'disable') {
                el.disabled = !allowed;
                el.setAttribute('aria-disabled', allowed ? 'false' : 'true');
            } else {
                el.hidden = !allowed;
                if (!allowed) {
                    el.style.display = 'none';
                } else if (el.style.display === 'none') {
                    el.style.display = '';
                }
            }
        });
    }

    return {
        setPolicy,
        getPolicy,
        mergePolicy,
        getValue,
        can,
        canAny,
        canAll,
        matchPattern,
        isResourceAllowed,
        applyToDOM
    };
})();

/***********************************************************************
* FWWebEx.WebAppHostFit
* - Ajusta <wa-dialog> (da propria pagina e pais: twindow / menu tdialog),
*   <wa-panel>, <wa-image>, <wa-menu>, <wa-toolbar> e <wa-webview>
*   (TWebEngine) do TOTVS WebApp ao viewport em zoom (Ctrl+/-) e resize.
* - Ignora dialogs pequenos (ex.: Login, popups, alertas).
* - Atua somente em contexto same-origin dentro de wa-dialog/wa-webview.
**********************************************************************/
FWWebEx.WebAppHostFit = (() => {
    let enabled = false;
    let attached = false;
    let isApplying = false;
    let rafId = null;
    let burstTimers = [];
    let observers = [];
    let resizeObserver = null;
    let dprQuery = null;
    let targets = null;
    const originalsMap = new WeakMap();
    const modifiedEls = new Set();
    const headerCache = new WeakMap();
    let lastW = 0;
    let lastH = 0;

    function getParentContext() {
        try {
            if (typeof window === 'undefined' || !window.parent || window.parent === window) {
                return null;
            }
            const pWin = window.parent;
            const pDoc = pWin.document;
            if (!pDoc || !pDoc.documentElement) {
                return null;
            }
            return { win: pWin, doc: pDoc };
        } catch (_err) {
            return null;
        }
    }

    function snapshotStyle(el) {
        if (!el || !el.style || originalsMap.has(el)) return;
        originalsMap.set(el, {
            left: el.style.getPropertyValue('left'),
            top: el.style.getPropertyValue('top'),
            width: el.style.getPropertyValue('width'),
            height: el.style.getPropertyValue('height'),
            boxSizing: el.style.getPropertyValue('box-sizing'),
            leftPrio: el.style.getPropertyPriority('left'),
            topPrio: el.style.getPropertyPriority('top'),
            widthPrio: el.style.getPropertyPriority('width'),
            heightPrio: el.style.getPropertyPriority('height'),
            boxSizingPrio: el.style.getPropertyPriority('box-sizing')
        });
    }

    function restoreStyle(el) {
        if (!el || !el.style || !originalsMap.has(el)) return;
        const snap = originalsMap.get(el);
        const props = [
            ['left', snap.left, snap.leftPrio],
            ['top', snap.top, snap.topPrio],
            ['width', snap.width, snap.widthPrio],
            ['height', snap.height, snap.heightPrio],
            ['box-sizing', snap.boxSizing, snap.boxSizingPrio]
        ];
        props.forEach(([k, v, pr]) => {
            if (v) {
                el.style.setProperty(k, v, pr || '');
            } else {
                el.style.removeProperty(k);
            }
        });
    }

    function parsePx(v) {
        const n = parseFloat(v);
        return Number.isFinite(n) ? n : 0;
    }

    function setImportant(el, prop, val) {
        if (!el || !el.style) return false;
        snapshotStyle(el);
        modifiedEls.add(el);
        const curVal = el.style.getPropertyValue(prop);
        const curPrio = el.style.getPropertyPriority(prop);
        if (curVal === val && curPrio === 'important') {
            return false;
        }
        el.style.setProperty(prop, val, 'important');
        return true;
    }

    function getViewportSize(pCtx) {
        const vv = pCtx.win.visualViewport;
        const useVV = vv && (!vv.scale || Math.abs(vv.scale - 1) < 0.01) && vv.width > 0 && vv.height > 0;
        const vw = Math.round(useVV ? vv.width : (pCtx.win.innerWidth || pCtx.doc.documentElement.clientWidth || 0));
        const vh = Math.round(useVV ? vv.height : (pCtx.win.innerHeight || pCtx.doc.documentElement.clientHeight || 0));
        return { vw, vh };
    }

    function measureHeaderHeight(dialog, isTWindow) {
        if (isTWindow) return 0;
        if (dialog && dialog.shadowRoot && typeof dialog.shadowRoot.querySelector === 'function') {
            const hdr = dialog.shadowRoot.querySelector('wa-dialog-header');
            if (hdr && typeof hdr.getBoundingClientRect === 'function') {
                const h = Math.round(hdr.getBoundingClientRect().height);
                if (h > 0) {
                    headerCache.set(dialog, h);
                    return h;
                }
            }
        }
        if (dialog && headerCache.has(dialog)) {
            return headerCache.get(dialog);
        }
        if (dialog && typeof dialog.querySelector === 'function') {
            const dh = parsePx(dialog.style && dialog.style.height);
            const wv = dialog.querySelector('wa-webview[data-advpl="twebengine"], wa-webview');
            const tb = dialog.querySelector('wa-toolbar[data-advpl="tbar"], wa-toolbar');
            const pn = dialog.querySelector('wa-panel[data-advpl="tpanel"], wa-panel');
            const ref = wv || pn;
            if (dh > 0 && ref) {
                const rh = parsePx(ref.style && ref.style.height);
                const th = (wv && tb) ? parsePx(tb.style && tb.style.height) : 0;
                const diff = Math.round(dh - rh - th);
                if (diff >= 0 && diff <= 80) {
                    headerCache.set(dialog, diff);
                    return diff;
                }
            }
        }
        return 28;
    }

    function measureToolbarHeight(toolbar) {
        if (!toolbar) return 0;
        if (typeof toolbar.getBoundingClientRect === 'function') {
            const h = Math.round(toolbar.getBoundingClientRect().height);
            if (h > 0) return h;
        }
        return Math.round(parsePx(toolbar.style && toolbar.style.height)) || 24;
    }

    function findHostTargets(pDoc) {
        let webview = null;
        try {
            const fe = window.frameElement;
            if (fe && typeof fe.getRootNode === 'function') {
                const rn = fe.getRootNode();
                if (rn && rn.host && String(rn.host.tagName || '').toLowerCase() === 'wa-webview') {
                    webview = rn.host;
                }
            }
        } catch (_err) {}

        if (!webview && typeof pDoc.querySelectorAll === 'function') {
            const list = pDoc.querySelectorAll('wa-webview[data-advpl="twebengine"], wa-webview');
            for (let i = 0; i < list.length; i++) {
                const wv = list[i];
                const sr = wv && wv.shadowRoot;
                const ifr = sr && typeof sr.querySelector === 'function' ? sr.querySelector('iframe') : null;
                if (ifr && ifr.contentWindow === window) {
                    webview = wv;
                    break;
                }
            }
        }

        if (!webview || typeof webview.closest !== 'function') {
            return null;
        }
        const dialog = webview.closest('wa-dialog[data-advpl="tdialog"], wa-dialog');
        if (!dialog) {
            return null;
        }
        const toolbar = typeof dialog.querySelector === 'function'
            ? dialog.querySelector('wa-toolbar[data-advpl="tbar"], wa-toolbar')
            : null;
        return { dialog, webview, toolbar };
    }

    function shouldFitDialog(dlg, ownDialog) {
        if (!dlg) return false;
        if (dlg.getAttribute && dlg.getAttribute('state') === 'minimized') return false;
        if (dlg === ownDialog) return true;
        const advpl = String(dlg.getAttribute ? (dlg.getAttribute('data-advpl') || '') : '').toLowerCase();
        if (advpl === 'twindow') return true;
        if (typeof dlg.querySelector === 'function') {
            if (dlg.querySelector('wa-webview[data-advpl="twebengine"], wa-menu[data-advpl="tmenu"]')) {
                return true;
            }
        }
        return false;
    }

    function fitDialogShell(dlg, vw, vh, ownDialog) {
        if (!shouldFitDialog(dlg, ownDialog)) return false;
        const advpl = String(dlg.getAttribute ? (dlg.getAttribute('data-advpl') || '') : '').toLowerCase();
        const isTWindow = advpl === 'twindow';
        const headerH = measureHeaderHeight(dlg, isTWindow);
        const bodyH = Math.max(120, vh - headerH);

        let changed = false;
        changed = setImportant(dlg, 'left', '0px') || changed;
        changed = setImportant(dlg, 'top', '0px') || changed;
        changed = setImportant(dlg, 'width', vw + 'px') || changed;
        changed = setImportant(dlg, 'height', vh + 'px') || changed;
        changed = setImportant(dlg, 'box-sizing', 'border-box') || changed;

        if (typeof dlg.querySelectorAll !== 'function') {
            return changed;
        }

        const toolbar = dlg.querySelector('wa-toolbar[data-advpl="tbar"], wa-toolbar');
        const toolbarH = toolbar ? measureToolbarHeight(toolbar) : 0;
        if (toolbar) {
            changed = setImportant(toolbar, 'left', '0px') || changed;
            changed = setImportant(toolbar, 'top', '0px') || changed;
            changed = setImportant(toolbar, 'width', vw + 'px') || changed;
        }

        const webviews = dlg.querySelectorAll('wa-webview[data-advpl="twebengine"], wa-webview');
        for (let i = 0; i < webviews.length; i++) {
            const wv = webviews[i];
            const wvH = Math.max(120, bodyH - toolbarH);
            changed = setImportant(wv, 'left', '0px') || changed;
            changed = setImportant(wv, 'top', toolbarH + 'px') || changed;
            changed = setImportant(wv, 'width', vw + 'px') || changed;
            changed = setImportant(wv, 'height', wvH + 'px') || changed;
        }

        // Fit background panels, bitmaps and menus in parent/twindow dialogs
        const panels = dlg.querySelectorAll('wa-panel[data-advpl="tpanel"]');
        for (let i = 0; i < panels.length; i++) {
            const pn = panels[i];
            if (pn.parentElement && pn.parentElement !== dlg) continue;
            changed = setImportant(pn, 'left', '0px') || changed;
            changed = setImportant(pn, 'top', '0px') || changed;
            changed = setImportant(pn, 'width', vw + 'px') || changed;
            changed = setImportant(pn, 'height', bodyH + 'px') || changed;

            if (typeof pn.querySelectorAll === 'function') {
                const imgs = pn.querySelectorAll('wa-image[data-advpl="tbitmap"]');
                for (let j = 0; j < imgs.length; j++) {
                    const img = imgs[j];
                    changed = setImportant(img, 'left', '0px') || changed;
                    changed = setImportant(img, 'top', '0px') || changed;
                    changed = setImportant(img, 'width', vw + 'px') || changed;
                    changed = setImportant(img, 'height', bodyH + 'px') || changed;
                }
            }
        }

        const menus = dlg.querySelectorAll('wa-menu[data-advpl="tmenu"]');
        for (let i = 0; i < menus.length; i++) {
            const mn = menus[i];
            changed = setImportant(mn, 'left', '0px') || changed;
            changed = setImportant(mn, 'top', '0px') || changed;
            changed = setImportant(mn, 'width', vw + 'px') || changed;
            changed = setImportant(mn, 'height', bodyH + 'px') || changed;
        }

        return changed;
    }

    function syncInnerViewportVars() {
        try {
            if (!document || !document.documentElement || !document.documentElement.style) return;
            const vv = window.visualViewport;
            const w = Math.round((vv && vv.width && (!vv.scale || vv.scale === 1)) ? vv.width : (window.innerWidth || document.documentElement.clientWidth || 0));
            const h = Math.round((vv && vv.height && (!vv.scale || vv.scale === 1)) ? vv.height : (window.innerHeight || document.documentElement.clientHeight || 0));
            if (w > 0 && h > 0) {
                document.documentElement.style.setProperty('--fwwebex-inner-vw', w + 'px');
                document.documentElement.style.setProperty('--fwwebex-inner-vh', h + 'px');
            }
        } catch (_err) {}
    }

    function fit() {
        if (!enabled || isApplying) return false;
        const pCtx = getParentContext();
        if (!pCtx) return false;

        if (!targets || !targets.dialog || !targets.dialog.isConnected) {
            targets = findHostTargets(pCtx.doc);
            if (!targets) return false;
        }

        const { vw, vh } = getViewportSize(pCtx);
        if (vw <= 0 || vh <= 0) return false;

        let changed = false;
        isApplying = true;
        try {
            const allDialogs = typeof pCtx.doc.querySelectorAll === 'function'
                ? pCtx.doc.querySelectorAll('wa-dialog[data-advpl="twindow"], wa-dialog[data-advpl="tdialog"]')
                : [targets.dialog];
            for (let i = 0; i < allDialogs.length; i++) {
                changed = fitDialogShell(allDialogs[i], vw, vh, targets.dialog) || changed;
            }
        } finally {
            isApplying = false;
        }

        if (changed && (vw !== lastW || vh !== lastH)) {
            lastW = vw;
            lastH = vh;
            try {
                window.dispatchEvent(new Event('resize'));
            } catch (_err) {}
        }
        return changed;
    }

    function scheduleFit() {
        if (!enabled) return;
        const pCtx = getParentContext();
        const raf = (pCtx && pCtx.win && typeof pCtx.win.requestAnimationFrame === 'function')
            ? pCtx.win.requestAnimationFrame.bind(pCtx.win)
            : (typeof requestAnimationFrame === 'function' ? requestAnimationFrame : null);
        if (raf) {
            if (rafId !== null) return;
            rafId = 0;
            const id = raf(() => {
                rafId = null;
                fit();
            });
            if (rafId === 0) {
                rafId = id;
            }
        } else {
            fit();
        }
    }

    function clearBurstTimers() {
        while (burstTimers.length) {
            clearTimeout(burstTimers.pop());
        }
    }

    function scheduleFitBurst() {
        if (!enabled) return;
        scheduleFit();
        clearBurstTimers();
        [40, 120, 260].forEach((ms) => {
            const t = setTimeout(() => {
                if (enabled) fit();
            }, ms);
            burstTimers.push(t);
        });
    }

    function onZoomKeyDown(ev) {
        if (!ev || !(ev.ctrlKey || ev.metaKey)) return;
        const k = String(ev.key || '');
        if (k === '-' || k === '_' || k === '+' || k === '=' || k === '0') {
            scheduleFitBurst();
        }
    }

    function onZoomWheel(ev) {
        if (ev && (ev.ctrlKey || ev.metaKey)) {
            scheduleFitBurst();
        }
    }

    function onDprChange() {
        watchDpr();
        scheduleFitBurst();
    }

    function watchDpr() {
        const pCtx = getParentContext();
        if (!pCtx || typeof pCtx.win.matchMedia !== 'function') return;
        if (dprQuery) {
            try {
                if (typeof dprQuery.removeEventListener === 'function') {
                    dprQuery.removeEventListener('change', onDprChange);
                } else if (typeof dprQuery.removeListener === 'function') {
                    dprQuery.removeListener(onDprChange);
                }
            } catch (_err) {}
            dprQuery = null;
        }
        const dpr = pCtx.win.devicePixelRatio || 1;
        try {
            dprQuery = pCtx.win.matchMedia(`(resolution: ${dpr}dppx)`);
            if (typeof dprQuery.addEventListener === 'function') {
                dprQuery.addEventListener('change', onDprChange);
            } else if (typeof dprQuery.addListener === 'function') {
                dprQuery.addListener(onDprChange);
            }
        } catch (_err) {}
    }

    function observeDialogs(pCtx) {
        const MO = pCtx.win.MutationObserver || (typeof MutationObserver !== 'undefined' ? MutationObserver : null);
        if (!MO || typeof pCtx.doc.querySelectorAll !== 'function') return;
        const allDialogs = pCtx.doc.querySelectorAll('wa-dialog[data-advpl="twindow"], wa-dialog[data-advpl="tdialog"]');
        for (let i = 0; i < allDialogs.length; i++) {
            const dlg = allDialogs[i];
            if (!shouldFitDialog(dlg, targets && targets.dialog)) continue;
            const obs = new MO(() => {
                if (!isApplying && enabled) {
                    scheduleFit();
                }
            });
            obs.observe(dlg, { attributes: true, attributeFilter: ['style', 'state'] });
            observers.push(obs);
        }
    }

    function onUnload() {
        detachListeners();
    }

    function attachListeners() {
        if (attached) return;
        const pCtx = getParentContext();
        if (!pCtx || !targets) return;
        attached = true;
        pCtx.win.addEventListener('resize', scheduleFitBurst);
        pCtx.win.addEventListener('keydown', onZoomKeyDown, { passive: true, capture: true });
        pCtx.win.addEventListener('wheel', onZoomWheel, { passive: true, capture: true });
        if (pCtx.win.visualViewport && typeof pCtx.win.visualViewport.addEventListener === 'function') {
            pCtx.win.visualViewport.addEventListener('resize', scheduleFitBurst);
        }
        const RO = pCtx.win.ResizeObserver || (typeof ResizeObserver !== 'undefined' ? ResizeObserver : null);
        if (RO && pCtx.doc.documentElement) {
            resizeObserver = new RO(() => {
                if (!isApplying && enabled) {
                    scheduleFitBurst();
                }
            });
            try {
                resizeObserver.observe(pCtx.doc.documentElement);
                if (pCtx.doc.body) {
                    resizeObserver.observe(pCtx.doc.body);
                }
            } catch (_err) {}
        }
        watchDpr();
        observeDialogs(pCtx);
        if (typeof window.addEventListener === 'function') {
            window.addEventListener('resize', scheduleFitBurst);
            window.addEventListener('keydown', onZoomKeyDown, { passive: true, capture: true });
            window.addEventListener('wheel', onZoomWheel, { passive: true, capture: true });
            window.addEventListener('pagehide', onUnload);
            window.addEventListener('beforeunload', onUnload);
        }
    }

    function detachListeners() {
        if (!attached) return;
        attached = false;
        clearBurstTimers();
        const pCtx = getParentContext();
        if (pCtx) {
            pCtx.win.removeEventListener('resize', scheduleFitBurst);
            pCtx.win.removeEventListener('keydown', onZoomKeyDown, true);
            pCtx.win.removeEventListener('wheel', onZoomWheel, true);
            if (pCtx.win.visualViewport && typeof pCtx.win.visualViewport.removeEventListener === 'function') {
                pCtx.win.visualViewport.removeEventListener('resize', scheduleFitBurst);
            }
        }
        if (dprQuery) {
            try {
                if (typeof dprQuery.removeEventListener === 'function') {
                    dprQuery.removeEventListener('change', onDprChange);
                } else if (typeof dprQuery.removeListener === 'function') {
                    dprQuery.removeListener(onDprChange);
                }
            } catch (_err) {}
            dprQuery = null;
        }
        if (resizeObserver) {
            resizeObserver.disconnect();
            resizeObserver = null;
        }
        while (observers.length) {
            observers.pop().disconnect();
        }
        if (typeof window.removeEventListener === 'function') {
            window.removeEventListener('resize', scheduleFitBurst);
            window.removeEventListener('keydown', onZoomKeyDown, true);
            window.removeEventListener('wheel', onZoomWheel, true);
            window.removeEventListener('pagehide', onUnload);
            window.removeEventListener('beforeunload', onUnload);
        }
    }

    function restore() {
        isApplying = true;
        try {
            modifiedEls.forEach((el) => restoreStyle(el));
            modifiedEls.clear();
        } finally {
            isApplying = false;
        }
        lastW = 0;
        lastH = 0;
    }

    function isOptedOut() {
        try {
            if (window.FWWEBEX_DISABLE_HOST_FIT === true) return true;
            const meta = document && typeof document.querySelector === 'function'
                ? document.querySelector('meta[name="fwwebex-host-fit"]')
                : null;
            if (meta && String(meta.getAttribute('content') || '').toLowerCase() === 'off') {
                return true;
            }
        } catch (_err) {}
        return false;
    }

    function enable() {
        syncInnerViewportVars();
        try {
            if (!window.__fwwebexInnerVhBound) {
                window.__fwwebexInnerVhBound = true;
                window.addEventListener('resize', syncInnerViewportVars, { passive: true });
                if (window.visualViewport) {
                    window.visualViewport.addEventListener('resize', syncInnerViewportVars, { passive: true });
                }
            }
        } catch (_err) {}
        if (isOptedOut()) return false;
        const pCtx = getParentContext();
        if (!pCtx) return false;
        const found = findHostTargets(pCtx.doc);
        if (!found) return false;
        targets = found;
        enabled = true;
        fit();
        attachListeners();
        return true;
    }

    function disable() {
        enabled = false;
        detachListeners();
        restore();
    }

    function isActive() {
        return enabled && attached;
    }

    return {
        enable,
        disable,
        fit,
        restore,
        isActive
    };
})();

/***********************************************************************
* Bootstrap do runtime
**********************************************************************/
FWWebEx.ready(function () {
    FWWebEx.init();
    try {
        if (FWWebEx.WebAppHostFit && typeof FWWebEx.WebAppHostFit.enable === 'function') {
            FWWebEx.WebAppHostFit.enable();
        }
    } catch (_err) {}
});
