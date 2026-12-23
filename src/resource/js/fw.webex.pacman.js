/*
  __                            _
 / _|__      ____      __  ___ | |__    ___ __  __
| |_ \ \ /\ / /\ \ /\ / / / _ \| '_ \  / _ \\ \/ /
|  _| \ V  V /  \ V  V / |  __/| |_) ||  __/ >  <
|_|    \_/\_/    \_/\_/   \___||_.__/  \___|/_/\_\

FWWebEx Pac-Man - Runtime 100% Web MVC (Canvas HTML5 + Web Audio API + TWebChannel)
Baseado em https://github.com/naldodj/naldodj-html5-pacman (original: https://github.com/daleharvey/pacman - Dale Harvey, WTFPL v2)
Released to Public Domain.
--------------------------------------------------------------------------------------
*/
(function (global) {
    "use strict";

    var FW = global.FWWebEx = global.FWWebEx || {};

    var NONE = 4, UP = 3, LEFT = 2, DOWN = 1, RIGHT = 11;
    var WAITING = 5, PAUSE = 6, PLAYING = 7, COUNTDOWN = 8, EATEN_PAUSE = 9, DYING = 10, GAMEOVER = 12;
    var WALL = 0, BISCUIT = 1, EMPTY = 2, BLOCK = 3, PILL = 4;
    var FPS = 30;
    var BLOCK_SIZE = 24;
    var GHOST_SPECS = ["#FF0000", "#FFB8DE", "#00FFDE", "#FFB847"];
    var TOTAL_BISCUITS = 182;

    var BASE_MAP = [
        [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
        [0, 1, 1, 1, 1, 1, 1, 1, 1, 0, 1, 1, 1, 1, 1, 1, 1, 1, 0],
        [0, 4, 0, 0, 1, 0, 0, 0, 1, 0, 1, 0, 0, 0, 1, 0, 0, 4, 0],
        [0, 1, 0, 0, 1, 0, 0, 0, 1, 0, 1, 0, 0, 0, 1, 0, 0, 1, 0],
        [0, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 0],
        [0, 1, 0, 0, 1, 0, 1, 0, 0, 0, 0, 0, 1, 0, 1, 0, 0, 1, 0],
        [0, 1, 1, 1, 1, 0, 1, 1, 1, 0, 1, 1, 1, 0, 1, 1, 1, 1, 0],
        [0, 0, 0, 0, 1, 0, 0, 0, 1, 0, 1, 0, 0, 0, 1, 0, 0, 0, 0],
        [2, 2, 2, 0, 1, 0, 1, 1, 1, 1, 1, 1, 1, 0, 1, 0, 2, 2, 2],
        [0, 0, 0, 0, 1, 0, 1, 0, 0, 3, 0, 0, 1, 0, 1, 0, 0, 0, 0],
        [2, 2, 2, 2, 1, 1, 1, 0, 3, 3, 3, 0, 1, 1, 1, 2, 2, 2, 2],
        [0, 0, 0, 0, 1, 0, 1, 0, 0, 0, 0, 0, 1, 0, 1, 0, 0, 0, 0],
        [2, 2, 2, 0, 1, 0, 1, 1, 1, 2, 1, 1, 1, 0, 1, 0, 2, 2, 2],
        [0, 0, 0, 0, 1, 0, 1, 0, 0, 0, 0, 0, 1, 0, 1, 0, 0, 0, 0],
        [0, 1, 1, 1, 1, 1, 1, 1, 1, 0, 1, 1, 1, 1, 1, 1, 1, 1, 0],
        [0, 1, 0, 0, 1, 0, 0, 0, 1, 0, 1, 0, 0, 0, 1, 0, 0, 1, 0],
        [0, 4, 1, 0, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 0, 1, 4, 0],
        [0, 0, 1, 0, 1, 0, 1, 0, 0, 0, 0, 0, 1, 0, 1, 0, 1, 0, 0],
        [0, 1, 1, 1, 1, 0, 1, 1, 1, 0, 1, 1, 1, 0, 1, 1, 1, 1, 0],
        [0, 1, 0, 0, 0, 0, 0, 0, 1, 0, 1, 0, 0, 0, 0, 0, 0, 1, 0],
        [0, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 0],
        [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]
    ];

    var WALLS = [
        [{"move": [0, 9.5]}, {"line": [3, 9.5]}, {"curve": [3.5, 9.5, 3.5, 9]}, {"line": [3.5, 8]}, {"curve": [3.5, 7.5, 3, 7.5]}, {"line": [1, 7.5]}, {"curve": [0.5, 7.5, 0.5, 7]}, {"line": [0.5, 1]}, {"curve": [0.5, 0.5, 1, 0.5]}, {"line": [9, 0.5]}, {"curve": [9.5, 0.5, 9.5, 1]}, {"line": [9.5, 3.5]}],
        [{"move": [9.5, 1]}, {"curve": [9.5, 0.5, 10, 0.5]}, {"line": [18, 0.5]}, {"curve": [18.5, 0.5, 18.5, 1]}, {"line": [18.5, 7]}, {"curve": [18.5, 7.5, 18, 7.5]}, {"line": [16, 7.5]}, {"curve": [15.5, 7.5, 15.5, 8]}, {"line": [15.5, 9]}, {"curve": [15.5, 9.5, 16, 9.5]}, {"line": [19, 9.5]}],
        [{"move": [2.5, 5.5]}, {"line": [3.5, 5.5]}],
        [{"move": [3, 2.5]}, {"curve": [3.5, 2.5, 3.5, 3]}, {"curve": [3.5, 3.5, 3, 3.5]}, {"curve": [2.5, 3.5, 2.5, 3]}, {"curve": [2.5, 2.5, 3, 2.5]}],
        [{"move": [15.5, 5.5]}, {"line": [16.5, 5.5]}],
        [{"move": [16, 2.5]}, {"curve": [16.5, 2.5, 16.5, 3]}, {"curve": [16.5, 3.5, 16, 3.5]}, {"curve": [15.5, 3.5, 15.5, 3]}, {"curve": [15.5, 2.5, 16, 2.5]}],
        [{"move": [6, 2.5]}, {"line": [7, 2.5]}, {"curve": [7.5, 2.5, 7.5, 3]}, {"curve": [7.5, 3.5, 7, 3.5]}, {"line": [6, 3.5]}, {"curve": [5.5, 3.5, 5.5, 3]}, {"curve": [5.5, 2.5, 6, 2.5]}],
        [{"move": [12, 2.5]}, {"line": [13, 2.5]}, {"curve": [13.5, 2.5, 13.5, 3]}, {"curve": [13.5, 3.5, 13, 3.5]}, {"line": [12, 3.5]}, {"curve": [11.5, 3.5, 11.5, 3]}, {"curve": [11.5, 2.5, 12, 2.5]}],
        [{"move": [7.5, 5.5]}, {"line": [9, 5.5]}, {"curve": [9.5, 5.5, 9.5, 6]}, {"line": [9.5, 7.5]}],
        [{"move": [9.5, 6]}, {"curve": [9.5, 5.5, 10.5, 5.5]}, {"line": [11.5, 5.5]}],
        [{"move": [5.5, 5.5]}, {"line": [5.5, 7]}, {"curve": [5.5, 7.5, 6, 7.5]}, {"line": [7.5, 7.5]}],
        [{"move": [6, 7.5]}, {"curve": [5.5, 7.5, 5.5, 8]}, {"line": [5.5, 9.5]}],
        [{"move": [13.5, 5.5]}, {"line": [13.5, 7]}, {"curve": [13.5, 7.5, 13, 7.5]}, {"line": [11.5, 7.5]}],
        [{"move": [13, 7.5]}, {"curve": [13.5, 7.5, 13.5, 8]}, {"line": [13.5, 9.5]}],
        [{"move": [0, 11.5]}, {"line": [3, 11.5]}, {"curve": [3.5, 11.5, 3.5, 12]}, {"line": [3.5, 13]}, {"curve": [3.5, 13.5, 3, 13.5]}, {"line": [1, 13.5]}, {"curve": [0.5, 13.5, 0.5, 14]}, {"line": [0.5, 17]}, {"curve": [0.5, 17.5, 1, 17.5]}, {"line": [1.5, 17.5]}],
        [{"move": [1, 17.5]}, {"curve": [0.5, 17.5, 0.5, 18]}, {"line": [0.5, 21]}, {"curve": [0.5, 21.5, 1, 21.5]}, {"line": [18, 21.5]}, {"curve": [18.5, 21.5, 18.5, 21]}, {"line": [18.5, 18]}, {"curve": [18.5, 17.5, 18, 17.5]}, {"line": [17.5, 17.5]}],
        [{"move": [18, 17.5]}, {"curve": [18.5, 17.5, 18.5, 17]}, {"line": [18.5, 14]}, {"curve": [18.5, 13.5, 18, 13.5]}, {"line": [16, 13.5]}, {"curve": [15.5, 13.5, 15.5, 13]}, {"line": [15.5, 12]}, {"curve": [15.5, 11.5, 16, 11.5]}, {"line": [19, 11.5]}],
        [{"move": [5.5, 11.5]}, {"line": [5.5, 13.5]}],
        [{"move": [13.5, 11.5]}, {"line": [13.5, 13.5]}],
        [{"move": [2.5, 15.5]}, {"line": [3, 15.5]}, {"curve": [3.5, 15.5, 3.5, 16]}, {"line": [3.5, 17.5]}],
        [{"move": [16.5, 15.5]}, {"line": [16, 15.5]}, {"curve": [15.5, 15.5, 15.5, 16]}, {"line": [15.5, 17.5]}],
        [{"move": [5.5, 15.5]}, {"line": [7.5, 15.5]}],
        [{"move": [11.5, 15.5]}, {"line": [13.5, 15.5]}],
        [{"move": [2.5, 19.5]}, {"line": [5, 19.5]}, {"curve": [5.5, 19.5, 5.5, 19]}, {"line": [5.5, 17.5]}],
        [{"move": [5.5, 19]}, {"curve": [5.5, 19.5, 6, 19.5]}, {"line": [7.5, 19.5]}],
        [{"move": [11.5, 19.5]}, {"line": [13, 19.5]}, {"curve": [13.5, 19.5, 13.5, 19]}, {"line": [13.5, 17.5]}],
        [{"move": [13.5, 19]}, {"curve": [13.5, 19.5, 14, 19.5]}, {"line": [16.5, 19.5]}],
        [{"move": [7.5, 13.5]}, {"line": [9, 13.5]}, {"curve": [9.5, 13.5, 9.5, 14]}, {"line": [9.5, 15.5]}],
        [{"move": [9.5, 14]}, {"curve": [9.5, 13.5, 10, 13.5]}, {"line": [11.5, 13.5]}],
        [{"move": [7.5, 17.5]}, {"line": [9, 17.5]}, {"curve": [9.5, 17.5, 9.5, 18]}, {"line": [9.5, 19.5]}],
        [{"move": [9.5, 18]}, {"curve": [9.5, 17.5, 10, 17.5]}, {"line": [11.5, 17.5]}],
        [{"move": [8.5, 9.5]}, {"line": [8, 9.5]}, {"curve": [7.5, 9.5, 7.5, 10]}, {"line": [7.5, 11]}, {"curve": [7.5, 11.5, 8, 11.5]}, {"line": [11, 11.5]}, {"curve": [11.5, 11.5, 11.5, 11]}, {"line": [11.5, 10]}, {"curve": [11.5, 9.5, 11, 9.5]}, {"line": [10.5, 9.5]}]
    ];

    function cloneMap() {
        var out = [];
        for (var r = 0; r < BASE_MAP.length; r++) {
            out.push(BASE_MAP[r].slice());
        }
        return out;
    }

    function escapeHtml(str) { if (typeof window !== 'undefined' && window.FWWebEx && window.FWWebEx.Safe) return window.FWWebEx.Safe.escHtml(str);
        return String(str == null ? "" : str)
            .replace(/&/g, "&amp;")
            .replace(/</g, "&lt;")
            .replace(/>/g, "&gt;")
            .replace(/"/g, "&quot;")
            .replace(/'/g, "&#39;");
    }

    function formatTime(sec) {
        var s = Math.max(0, Math.floor(sec || 0));
        var h = Math.floor(s / 3600);
        var m = Math.floor((s % 3600) / 60);
        var r = s % 60;
        return (h < 10 ? "0" : "") + h + ":" + (m < 10 ? "0" : "") + m + ":" + (r < 10 ? "0" : "") + r;
    }

    function loadPref(key, fallback) {
        try {
            if (global.localStorage) {
                var v = global.localStorage.getItem(key);
                if (v !== null) {
                    return v;
                }
            }
        } catch (e) {
            /* ignore */
        }
        return fallback;
    }

    function savePref(key, val) {
        try {
            if (global.localStorage) {
                global.localStorage.setItem(key, String(val));
            }
        } catch (e) {
            /* ignore */
        }
    }

    function createRetroAudio() {
        var ctx = null;
        var wakaToggle = false;

        function ensureCtx() {
            var AudioCtx = global.AudioContext || global.webkitAudioContext;
            if (!AudioCtx) {
                return null;
            }
            if (!ctx) {
                try {
                    ctx = new AudioCtx();
                } catch (e) {
                    return null;
                }
            }
            if (ctx && ctx.state === "suspended" && typeof ctx.resume === "function") {
                try {
                    ctx.resume();
                } catch (e2) {
                    /* ignore */
                }
            }
            return ctx;
        }

        function beep(freq, durSec, type, vol, delaySec, endFreq) {
            var ac = ensureCtx();
            if (!ac) {
                return;
            }
            try {
                var t0 = ac.currentTime + (delaySec || 0);
                var osc = ac.createOscillator();
                var gain = ac.createGain();
                osc.type = type || "square";
                osc.frequency.setValueAtTime(freq, t0);
                if (endFreq && endFreq !== freq) {
                    osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), t0 + durSec);
                }
                gain.gain.setValueAtTime(0.0001, t0);
                gain.gain.linearRampToValueAtTime(vol || 0.06, t0 + 0.008);
                gain.gain.exponentialRampToValueAtTime(0.0001, t0 + durSec);
                osc.connect(gain);
                gain.connect(ac.destination);
                osc.start(t0);
                osc.stop(t0 + durSec + 0.02);
            } catch (e) {
                /* ignore */
            }
        }

        return {
            waka: function () {
                wakaToggle = !wakaToggle;
                beep(wakaToggle ? 420 : 320, 0.055, "triangle", 0.06, 0, wakaToggle ? 540 : 250);
            },
            pill: function () {
                beep(520, 0.14, "square", 0.07, 0, 920);
                beep(780, 0.14, "square", 0.06, 0.12, 1180);
            },
            eatGhost: function () {
                beep(300, 0.18, "sawtooth", 0.08, 0, 1400);
            },
            die: function () {
                var notes = [620, 560, 500, 440, 380, 310, 240, 160];
                for (var i = 0; i < notes.length; i++) {
                    beep(notes[i], 0.09, "sawtooth", 0.06, i * 0.075, notes[i] * 0.82);
                }
            },
            opening: function () {
                var seq = [
                    [494, 0.00], [988, 0.11], [740, 0.22], [622, 0.33],
                    [988, 0.44], [740, 0.55], [622, 0.66], [523, 0.80],
                    [1046, 0.91], [784, 1.02], [659, 1.13]
                ];
                for (var i = 0; i < seq.length; i++) {
                    beep(seq[i][0], 0.095, "square", 0.05, seq[i][1]);
                }
            },
            levelClear: function () {
                var seq = [[523, 0.0], [659, 0.1], [784, 0.2], [1046, 0.32]];
                for (var i = 0; i < seq.length; i++) {
                    beep(seq[i][0], 0.12, "square", 0.07, seq[i][1]);
                }
            },
            extraLife: function () {
                var seq = [[659, 0.0], [784, 0.08], [1318, 0.16], [1046, 0.24], [1174, 0.32], [1568, 0.40]];
                for (var i = 0; i < seq.length; i++) {
                    beep(seq[i][0], 0.08, "square", 0.06, seq[i][1]);
                }
            }
        };
    }

    function sendAction(targetId, payload) {
        var msg = Object.assign({ targetId: targetId }, payload || {});
        if (FW.TWebChannel && typeof FW.TWebChannel.sendToAdvPL === "function") {
            FW.TWebChannel.sendToAdvPL("FWWEBEX_PACMAN_ACTION", JSON.stringify(msg));
            return true;
        }
        return false;
    }

    function subscribeResult(targetId, onMessage) {
        if (FW.TWebChannel && typeof FW.TWebChannel.onAdvPLToJS === "function") {
            FW.TWebChannel.onAdvPLToJS("FWWEBEX_PACMAN_RESULT", function (raw) {
                var data = raw;
                if (typeof raw === "string") {
                    try {
                        data = JSON.parse(raw);
                    } catch (e) {
                        return;
                    }
                }
                if (data && (!data.targetId || data.targetId === targetId)) {
                    onMessage(data);
                }
            });
        }
    }

    function mount(targetId, config) {
        var host = global.document && global.document.getElementById(targetId);
        if (!host) {
            return null;
        }

        var cfg = config || {};
        var audio = createRetroAudio();

        var state = {
            targetId: targetId,
            title: cfg.title || "FWWebEx Pac-Man",
            player: cfg.player || "Jogador",
            highScore: Number(cfg.highScore || 0),
            top10: Array.isArray(cfg.top10) ? cfg.top10 : [],
            score: 0,
            level: 1,
            lives: 3,
            elapsedSec: 0,
            gameState: WAITING,
            storedState: WAITING,
            tick: 0,
            timerStart: 0,
            ghostPos: [],
            ghosts: [],
            eatenCount: 0,
            eatenTotal: 0,
            extraLifeAwarded: false,
            map: cloneMap(),
            pillSize: 0,
            soundOn: loadPref("fwwebex_pacman_sound", "1") !== "0",
            focusMode: loadPref("fwwebex_pacman_focus", "0") === "1",
            arcadeTheme: loadPref("fwwebex_pacman_theme", "arcade") !== "fwwebex",
            statusText: "Pressione Novo Jogo (N) ou use as setas / WASD para jogar.",
            statusTone: "info",
            scoreRegistered: false
        };

        var user = {
            position: { x: 90, y: 120 },
            direction: LEFT,
            due: LEFT
        };

        var canvas = null;
        var ctx = null;
        var loopTimer = null;
        var clockTimer = null;
        var keyHandler = null;

        function isHostVisible() {
          if (typeof window !== 'undefined' && window.FWWebEx && window.FWWebEx.Lifecycle && typeof window.FWWebEx.Lifecycle.isHostVisible === 'function') {
            return window.FWWebEx.Lifecycle.isHostVisible(host);
          }
            if (!host || host.isConnected === false) {
                return false;
            }
            if (global.document && global.document.hidden) {
                return false;
            }
            if (typeof host.closest === "function") {
                var pane = host.closest(".tab-pane");
                if (pane && pane.classList && !pane.classList.contains("active")) {
                    return false;
                }
            }
            if (typeof host.getBoundingClientRect === "function") {
                var rect = host.getBoundingClientRect();
                if (rect && rect.width === 0 && rect.height === 0) {
                    return false;
                }
            }
            return true;
        }

        function pointToCoord(x) {
            return Math.round(x / 10);
        }

        function onWholeSquare(x) {
            return x % 10 === 0;
        }

        function onGridSquare(pos) {
            return onWholeSquare(pos.y) && onWholeSquare(pos.x);
        }

        function nextSquare(x, dir) {
            var rem = x % 10;
            if (rem === 0) {
                return x;
            }
            if (dir === RIGHT || dir === DOWN) {
                return x + (10 - rem);
            }
            return x - rem;
        }

        function nextCoord(pos, dir) {
            return {
                y: pointToCoord(nextSquare(pos.y, dir)),
                x: pointToCoord(nextSquare(pos.x, dir))
            };
        }

        function isWithinBounds(y, x) {
            return y >= 0 && y < BASE_MAP.length && x >= 0 && x < BASE_MAP[0].length;
        }

        function isWallSpace(pos) {
            return isWithinBounds(pos.y, pos.x) && state.map[pos.y][pos.x] === WALL;
        }

        function isFloorSpace(pos) {
            if (!isWithinBounds(pos.y, pos.x)) {
                return false;
            }
            var piece = state.map[pos.y][pos.x];
            return piece === EMPTY || piece === BISCUIT || piece === PILL;
        }

        function oppositeDirection(dir) {
            if (dir === LEFT) { return RIGHT; }
            if (dir === RIGHT) { return LEFT; }
            if (dir === UP) { return DOWN; }
            return UP;
        }

        function isOnSamePlane(due, dir) {
            return ((due === LEFT || due === RIGHT) && (dir === LEFT || dir === RIGHT)) ||
                   ((due === UP || due === DOWN) && (dir === UP || dir === DOWN));
        }

        function randomDirection() {
            var dirs = [UP, DOWN, LEFT, RIGHT];
            return dirs[Math.floor(Math.random() * dirs.length)];
        }

        function createGhost(colour) {
            return {
                colour: colour,
                position: { x: 90, y: 80 },
                direction: Math.random() < 0.5 ? LEFT : RIGHT,
                due: Math.random() < 0.5 ? LEFT : RIGHT,
                eatable: null,
                eaten: null
            };
        }

        function resetGhosts() {
            state.ghosts = [];
            for (var i = 0; i < GHOST_SPECS.length; i++) {
                state.ghosts.push(createGhost(GHOST_SPECS[i]));
            }
        }

        function resetPositions() {
            user.position = { x: 90, y: 120 };
            user.direction = LEFT;
            user.due = LEFT;
            for (var i = 0; i < state.ghosts.length; i++) {
                state.ghosts[i].position = { x: 90, y: 80 };
                state.ghosts[i].direction = randomDirection();
                state.ghosts[i].due = randomDirection();
                state.ghosts[i].eatable = null;
                state.ghosts[i].eaten = null;
            }
        }

        function secondsAgo(tickVal) {
            return (state.tick - tickVal) / FPS;
        }

        function isGhostVulnerable(g) {
            return g.eatable !== null;
        }

        function isGhostDangerous(g) {
            return g.eaten === null;
        }

        function isGhostHidden(g) {
            return g.eatable === null && g.eaten !== null;
        }

        function getGhostColour(g) {
            if (g.eatable !== null) {
                if (secondsAgo(g.eatable) > 5) {
                    return state.tick % 20 > 10 ? "#FFFFFF" : "#0000BB";
                }
                return "#0000BB";
            }
            if (g.eaten !== null) {
                return "#222222";
            }
            return g.colour;
        }

        function addBounded(x1, x2) {
            var rem = x1 % 10;
            var result = rem + x2;
            if (rem !== 0 && result > 10) {
                return x1 + (10 - rem);
            }
            if (rem > 0 && result < 0) {
                return x1 - rem;
            }
            return x1 + x2;
        }

        function moveGhost(g) {
            var speed = isGhostVulnerable(g) ? 1 : (isGhostHidden(g) ? 4 : Math.min(3, 2 + Math.floor((state.level - 1) / 3)));
            var oldPos = g.position;
            var onGrid = onGridSquare(g.position);
            var npos = null;

            function stepCoord(dir, cur) {
                var xSp = (dir === LEFT) ? -speed : (dir === RIGHT ? speed : 0);
                var ySp = (dir === DOWN) ? speed : (dir === UP ? -speed : 0);
                return {
                    x: addBounded(cur.x, xSp),
                    y: addBounded(cur.y, ySp)
                };
            }

            if (g.due !== g.direction) {
                npos = stepCoord(g.due, g.position);
                if (onGrid && isFloorSpace({ y: pointToCoord(nextSquare(npos.y, g.due)), x: pointToCoord(nextSquare(npos.x, g.due)) })) {
                    g.direction = g.due;
                } else {
                    npos = null;
                }
            }

            if (npos === null) {
                npos = stepCoord(g.direction, g.position);
            }

            if (onGrid && isWallSpace({ y: pointToCoord(nextSquare(npos.y, g.direction)), x: pointToCoord(nextSquare(npos.x, g.direction)) })) {
                g.due = randomDirection();
                return { "new": g.position, "old": oldPos };
            }

            g.position = npos;

            if (g.position.y === 100 && g.position.x >= 190 && g.direction === RIGHT) {
                g.position = { y: 100, x: -10 };
            } else if (g.position.y === 100 && g.position.x <= -10 && g.direction === LEFT) {
                g.position = { y: 100, x: 190 };
            }

            if (g.due === g.direction && onGrid) {
                var dirs = [UP, DOWN, LEFT, RIGHT];
                var valid = [];
                for (var i = 0; i < dirs.length; i++) {
                    var d = dirs[i];
                    if (d === oppositeDirection(g.direction)) {
                        continue;
                    }
                    var cand = stepCoord(d, g.position);
                    if (!isWallSpace({ y: pointToCoord(nextSquare(cand.y, d)), x: pointToCoord(nextSquare(cand.x, d)) })) {
                        valid.push(d);
                    }
                }
                if (valid.length > 0 && Math.random() < 0.35) {
                    g.due = valid[Math.floor(Math.random() * valid.length)];
                }
            }

            if (g.eatable !== null && secondsAgo(g.eatable) > 8) {
                g.eatable = null;
            }
            if (g.eaten !== null && secondsAgo(g.eaten) > 3) {
                g.eaten = null;
            }

            return { "new": g.position, "old": oldPos };
        }

        function addScore(pts) {
            state.score += pts;
            if (state.score > state.highScore) {
                state.highScore = state.score;
            }
            if (!state.extraLifeAwarded && state.score >= 10000) {
                state.extraLifeAwarded = true;
                state.lives += 1;
                if (state.soundOn) {
                    audio.extraLife();
                }
                setStatus("Vida extra conquistada (10.000 pontos)!", "success");
            }
        }

        function eatenPill() {
            if (state.soundOn) {
                audio.pill();
            }
            state.timerStart = state.tick;
            state.eatenCount = 0;
            for (var i = 0; i < state.ghosts.length; i++) {
                state.ghosts[i].direction = oppositeDirection(state.ghosts[i].direction);
                state.ghosts[i].eatable = state.tick;
            }
        }

        function completedLevel() {
            state.gameState = WAITING;
            state.level += 1;
            state.map = cloneMap();
            state.eatenTotal = 0;
            resetPositions();
            if (state.soundOn) {
                audio.levelClear();
            }
            state.timerStart = state.tick;
            state.gameState = COUNTDOWN;
            setStatus("Fase " + state.level + "! Velocidade aumentada.", "success");
            updateHud();
        }

        function moveUser() {
            var npos = null;
            var nextWhole = null;
            var oldPos = user.position;
            var block = null;

            function stepCoord(dir, cur) {
                return {
                    x: cur.x + ((dir === LEFT && -2) || (dir === RIGHT && 2) || 0),
                    y: cur.y + ((dir === DOWN && 2) || (dir === UP && -2) || 0)
                };
            }

            if (user.due !== user.direction) {
                npos = stepCoord(user.due, user.position);
                if (isOnSamePlane(user.due, user.direction) || (onGridSquare(user.position) && isFloorSpace(nextCoord(npos, user.due)))) {
                    user.direction = user.due;
                } else {
                    npos = null;
                }
            }

            if (npos === null) {
                npos = stepCoord(user.direction, user.position);
            }

            if (onGridSquare(user.position) && isWallSpace(nextCoord(npos, user.direction))) {
                user.direction = NONE;
            }

            if (user.direction === NONE) {
                return { "new": user.position, "old": user.position };
            }

            if (npos.y === 100 && npos.x >= 190 && user.direction === RIGHT) {
                npos = { y: 100, x: -10 };
            } else if (npos.y === 100 && npos.x <= -12 && user.direction === LEFT) {
                npos = { y: 100, x: 190 };
            }

            user.position = npos;
            nextWhole = nextCoord(user.position, user.direction);
            if (isWithinBounds(nextWhole.y, nextWhole.x)) {
                block = state.map[nextWhole.y][nextWhole.x];
                if ((user.position.y % 10 === 0 || user.position.x % 10 === 0) && (block === BISCUIT || block === PILL)) {
                    state.map[nextWhole.y][nextWhole.x] = EMPTY;
                    addScore(block === BISCUIT ? 10 : 50);
                    state.eatenTotal += 1;
                    if (block === PILL) {
                        eatenPill();
                    } else if (state.soundOn) {
                        audio.waka();
                    }
                    updateHud();
                    if (state.eatenTotal >= TOTAL_BISCUITS) {
                        completedLevel();
                    }
                }
            }
            return { "new": user.position, "old": oldPos };
        }

        function collided(a, b) {
            return Math.sqrt(Math.pow(b.x - a.x, 2) + Math.pow(b.y - a.y, 2)) < 10;
        }

        function drawWall(c) {
            c.strokeStyle = "#1d4ed8";
            c.lineWidth = 4;
            c.lineCap = "round";
            for (var i = 0; i < WALLS.length; i++) {
                var line = WALLS[i];
                c.beginPath();
                for (var j = 0; j < line.length; j++) {
                    var seg = line[j];
                    if (seg.move) {
                        c.moveTo(seg.move[0] * BLOCK_SIZE, seg.move[1] * BLOCK_SIZE);
                    } else if (seg.line) {
                        c.lineTo(seg.line[0] * BLOCK_SIZE, seg.line[1] * BLOCK_SIZE);
                    } else if (seg.curve) {
                        c.quadraticCurveTo(
                            seg.curve[0] * BLOCK_SIZE,
                            seg.curve[1] * BLOCK_SIZE,
                            seg.curve[2] * BLOCK_SIZE,
                            seg.curve[3] * BLOCK_SIZE
                        );
                    }
                }
                c.stroke();
            }
        }

        function drawMap(c) {
            var h = BASE_MAP.length * BLOCK_SIZE;
            var w = BASE_MAP[0].length * BLOCK_SIZE;
            c.fillStyle = "#05070e";
            c.fillRect(0, 0, w, h);
            drawWall(c);

            state.pillSize = (state.pillSize + 1) % 30;
            for (var y = 0; y < state.map.length; y++) {
                for (var x = 0; x < state.map[y].length; x++) {
                    var cell = state.map[y][x];
                    if (cell === BISCUIT) {
                        c.fillStyle = "#fde68a";
                        c.fillRect(
                            (x * BLOCK_SIZE) + (BLOCK_SIZE / 2.4),
                            (y * BLOCK_SIZE) + (BLOCK_SIZE / 2.4),
                            BLOCK_SIZE / 6,
                            BLOCK_SIZE / 6
                        );
                    } else if (cell === PILL) {
                        var rad = Math.abs(5 - (state.pillSize / 3)) + 2.5;
                        c.fillStyle = "#facc15";
                        c.beginPath();
                        c.arc((x * BLOCK_SIZE) + (BLOCK_SIZE / 2), (y * BLOCK_SIZE) + (BLOCK_SIZE / 2), rad, 0, Math.PI * 2, false);
                        c.fill();
                    }
                }
            }
        }

        function calcAngle(dir, pos) {
            if (dir === RIGHT && (pos.x % 10 < 5)) { return { start: 0.25, end: 1.75, dir: false }; }
            if (dir === DOWN && (pos.y % 10 < 5)) { return { start: 0.75, end: 2.25, dir: false }; }
            if (dir === UP && (pos.y % 10 < 5)) { return { start: 1.25, end: 1.75, dir: true }; }
            if (dir === LEFT && (pos.x % 10 < 5)) { return { start: 0.75, end: 1.25, dir: true }; }
            return { start: 0, end: 2, dir: false };
        }

        function drawUser(c) {
            var s = BLOCK_SIZE;
            var cx = ((user.position.x / 10) * s) + s / 2;
            var cy = ((user.position.y / 10) * s) + s / 2;

            if (state.gameState === DYING) {
                var progress = Math.min(1, (state.tick - state.timerStart) / (FPS * 1.4));
                c.fillStyle = "#facc15";
                c.beginPath();
                c.moveTo(cx, cy);
                c.arc(cx, cy, s / 2.1, Math.PI * (0.5 + progress), Math.PI * (2.5 - progress), false);
                c.fill();
                return;
            }

            var ang = calcAngle(user.direction, user.position);
            c.fillStyle = "#facc15";
            c.beginPath();
            c.moveTo(cx, cy);
            c.arc(cx, cy, s / 2.1, Math.PI * ang.start, Math.PI * ang.end, ang.dir);
            c.fill();
        }

        function drawGhost(c, g) {
            var s = BLOCK_SIZE;
            var top = (g.position.y / 10) * s;
            var left = (g.position.x / 10) * s;
            var tl = left + s;
            var base = top + s - 2;
            var inc = s / 10;
            var high = state.tick % 10 > 5 ? 2 : -2;
            var low = state.tick % 10 > 5 ? -2 : 2;

            c.fillStyle = getGhostColour(g);
            c.beginPath();
            c.moveTo(left, base);
            c.quadraticCurveTo(left, top, left + (s / 2), top);
            c.quadraticCurveTo(left + s, top, left + s, base);
            c.quadraticCurveTo(tl - (inc * 1), base + high, tl - (inc * 2), base);
            c.quadraticCurveTo(tl - (inc * 3), base + low, tl - (inc * 4), base);
            c.quadraticCurveTo(tl - (inc * 5), base + high, tl - (inc * 6), base);
            c.quadraticCurveTo(tl - (inc * 7), base + low, tl - (inc * 8), base);
            c.quadraticCurveTo(tl - (inc * 9), base + high, tl - (inc * 10), base);
            c.closePath();
            c.fill();

            c.beginPath();
            c.fillStyle = "#FFFFFF";
            c.arc(left + s * 0.34, top + s * 0.36, s / 6, 0, Math.PI * 2, false);
            c.arc(left + s * 0.66, top + s * 0.36, s / 6, 0, Math.PI * 2, false);
            c.fill();

            var f = s / 12;
            var ox = g.direction === LEFT ? -f : (g.direction === RIGHT ? f : 0);
            var oy = g.direction === UP ? -f : (g.direction === DOWN ? f : 0);
            c.beginPath();
            c.fillStyle = "#0f172a";
            c.arc(left + s * 0.34 + ox, top + s * 0.36 + oy, s / 14, 0, Math.PI * 2, false);
            c.arc(left + s * 0.66 + ox, top + s * 0.36 + oy, s / 14, 0, Math.PI * 2, false);
            c.fill();
        }

        function drawOverlay(c, text, subtext) {
            var w = BASE_MAP[0].length * BLOCK_SIZE;
            var h = BASE_MAP.length * BLOCK_SIZE;
            c.fillStyle = "rgba(5, 7, 14, 0.72)";
            c.fillRect(0, h * 0.38, w, h * 0.24);
            c.fillStyle = "#facc15";
            c.font = "bold 24px system-ui, -apple-system, sans-serif";
            c.textAlign = "center";
            c.fillText(text, w / 2, h * 0.49);
            if (subtext) {
                c.fillStyle = "#e2e8f0";
                c.font = "14px system-ui, -apple-system, sans-serif";
                c.fillText(subtext, w / 2, h * 0.56);
            }
        }

        function renderCanvas() {
            if (!ctx) {
                return;
            }
            drawMap(ctx);
            for (var i = 0; i < state.ghosts.length; i++) {
                drawGhost(ctx, state.ghosts[i]);
            }
            drawUser(ctx);

            if (state.gameState === WAITING) {
                drawOverlay(ctx, "PAC-MAN", "Pressione N ou clique em Novo Jogo");
            } else if (state.gameState === PAUSE) {
                drawOverlay(ctx, "PAUSADO", "Pressione Espaco para retomar");
            } else if (state.gameState === COUNTDOWN) {
                var rem = 3 - Math.floor((state.tick - state.timerStart) / FPS);
                drawOverlay(ctx, "PREPARAR...", String(Math.max(1, rem)));
            } else if (state.gameState === GAMEOVER) {
                drawOverlay(ctx, "GAME OVER", "Pontos: " + state.score + " | Pressione N");
            }
        }

        function finishGameOver() {
            state.gameState = GAMEOVER;
            setStatus("Game Over! Pontuacao final: " + state.score + " (Fase " + state.level + ").", "warning");
            updateHud();
            if (state.score > 0 && !state.scoreRegistered) {
                state.scoreRegistered = true;
                registerTop10(true);
            }
        }

        function mainStep() {
            if (!isHostVisible()) {
                return;
            }
            state.tick += 1;

            if (state.gameState === PLAYING) {
                var uRes = moveUser();
                state.ghostPos = [];
                for (var i = 0; i < state.ghosts.length; i++) {
                    state.ghostPos.push(moveGhost(state.ghosts[i]));
                }

                for (var gIdx = 0; gIdx < state.ghosts.length; gIdx++) {
                    var g = state.ghosts[gIdx];
                    var gp = state.ghostPos[gIdx];
                    if (collided(uRes["new"], gp["new"]) || collided(uRes["old"], gp["new"])) {
                        if (isGhostVulnerable(g)) {
                            if (state.soundOn) {
                                audio.eatGhost();
                            }
                            g.eatable = null;
                            g.eaten = state.tick;
                            g.position = { x: 90, y: 80 };
                            state.eatenCount += 1;
                            var bonus = state.eatenCount * 200;
                            addScore(bonus);
                            setStatus("Fantasma capturado! +" + bonus + " pontos!", "success");
                            state.timerStart = state.tick;
                            state.gameState = EATEN_PAUSE;
                            updateHud();
                            break;
                        } else if (isGhostDangerous(g)) {
                            if (state.soundOn) {
                                audio.die();
                            }
                            state.timerStart = state.tick;
                            state.gameState = DYING;
                            break;
                        }
                    }
                }
            } else if (state.gameState === COUNTDOWN) {
                if ((state.tick - state.timerStart) >= FPS * 2.2) {
                    state.gameState = PLAYING;
                    setStatus("Valendo! Colete todas as pastilhas.", "info");
                }
            } else if (state.gameState === EATEN_PAUSE) {
                if ((state.tick - state.timerStart) >= FPS * 0.45) {
                    state.gameState = PLAYING;
                }
            } else if (state.gameState === DYING) {
                if ((state.tick - state.timerStart) >= FPS * 1.45) {
                    state.lives -= 1;
                    updateHud();
                    if (state.lives > 0) {
                        resetPositions();
                        state.timerStart = state.tick;
                        state.gameState = COUNTDOWN;
                        setStatus("Voce perdeu uma vida! Restam " + state.lives + ".", "warning");
                    } else {
                        finishGameOver();
                    }
                }
            }

            renderCanvas();
        }

        function setStatus(msg, tone) {
            state.statusText = msg || "";
            state.statusTone = tone || "info";
            var st = host.querySelector("[data-pac-status]");
            if (st) {
                st.textContent = state.statusText;
                st.className = "fwwebex-game-status is-" + state.statusTone;
            }
        }

        function renderTop10Rows() {
            var tbody = host.querySelector("[data-pac-top10]");
            if (!tbody) {
                return;
            }
            if (!state.top10 || state.top10.length === 0) {
                tbody.innerHTML = '<tr><td colspan="5" class="text-center text-muted">Sem registros ainda</td></tr>';
                return;
            }
            var html = "";
            for (var i = 0; i < state.top10.length; i++) {
                var row = state.top10[i];
                html += "<tr>" +
                    "<td>#" + escapeHtml(row.rank || (i + 1)) + "</td>" +
                    "<td>" + escapeHtml(row.player || "") + "</td>" +
                    "<td class=\"text-end\"><strong>" + escapeHtml(row.score || 0) + "</strong></td>" +
                    "<td class=\"text-end\">" + escapeHtml(row.level || 1) + "</td>" +
                    "<td class=\"text-end\">" + escapeHtml(row.time || "00:00:00") + "</td>" +
                    "</tr>";
            }
            tbody.innerHTML = html;
        }

        function updateHud() {
            var elScore = host.querySelector("[data-pac-score]");
            var elHigh = host.querySelector("[data-pac-high]");
            var elLevel = host.querySelector("[data-pac-level]");
            var elLives = host.querySelector("[data-pac-lives]");
            var elTime = host.querySelector("[data-pac-time]");
            var btnPause = host.querySelector('[data-action="pause"]');
            var btnSound = host.querySelector('[data-action="sound"]');
            var btnFocus = host.querySelector('[data-action="focus"]');
            var btnTheme = host.querySelector('[data-action="theme"]');

            if (elScore) { elScore.textContent = String(state.score); }
            if (elHigh) { elHigh.textContent = String(state.highScore); }
            if (elLevel) { elLevel.textContent = String(state.level); }
            if (elLives) { elLives.textContent = String(Math.max(0, state.lives)); }
            if (elTime) { elTime.textContent = formatTime(state.elapsedSec); }
            if (btnPause) { btnPause.textContent = state.gameState === PAUSE ? "Retomar" : "Pausar"; }
            if (btnSound) { btnSound.textContent = state.soundOn ? "Som: ON" : "Som: OFF"; }
            if (btnFocus) { btnFocus.textContent = state.focusMode ? "Mostrar Painel" : "Ocultar Painel"; }
            if (btnTheme) { btnTheme.textContent = state.arcadeTheme ? "Tema: Arcade" : "Tema: FWWebEx"; }

            var shell = host.querySelector(".fwwebex-game-shell");
            if (shell && shell.classList) {
                shell.classList.toggle("is-focus-mode", state.focusMode);
                shell.classList.toggle("is-pacman-arcade", state.arcadeTheme);
            }
        }

        function startNewGame() {
            state.map = cloneMap();
            state.score = 0;
            state.level = 1;
            state.lives = 3;
            state.elapsedSec = 0;
            state.eatenTotal = 0;
            state.eatenCount = 0;
            state.extraLifeAwarded = false;
            state.scoreRegistered = false;
            resetGhosts();
            resetPositions();
            state.timerStart = state.tick;
            state.gameState = COUNTDOWN;
            if (state.soundOn) {
                audio.opening();
            }
            setStatus("Nova partida iniciada! Use as setas ou WASD.", "info");
            updateHud();
            renderCanvas();
            sendAction(targetId, { op: "NEW_GAME" });
        }

        function togglePause() {
            if (state.gameState === PAUSE) {
                state.gameState = state.storedState || PLAYING;
                setStatus("Partida retomada.", "info");
            } else if (state.gameState === PLAYING || state.gameState === COUNTDOWN) {
                state.storedState = state.gameState;
                state.gameState = PAUSE;
                setStatus("Partida pausada.", "info");
            }
            updateHud();
            renderCanvas();
        }

        function setDirection(dir) {
            if (state.gameState === WAITING || state.gameState === GAMEOVER) {
                startNewGame();
            }
            user.due = dir;
        }

        function registerTop10(silent) {
            var inp = host.querySelector("[data-pac-player]");
            if (inp && inp.value) {
                state.player = inp.value.trim() || "Jogador";
            }
            if (state.score <= 0) {
                if (!silent) {
                    setStatus("Faca pontos antes de registrar no Top 10.", "warning");
                }
                return;
            }
            if (!sendAction(targetId, {
                op: "SAVE_TOP10",
                player: state.player,
                score: state.score,
                level: state.level,
                elapsedSec: state.elapsedSec,
                time: formatTime(state.elapsedSec)
            })) {
                state.top10.push({
                    rank: state.top10.length + 1,
                    player: state.player.toUpperCase(),
                    score: state.score,
                    level: state.level,
                    time: formatTime(state.elapsedSec)
                });
                state.top10.sort(function (a, b) { return (b.score || 0) - (a.score || 0); });
                state.top10 = state.top10.slice(0, 10);
                renderTop10Rows();
                setStatus("Pontuacao registrada localmente (offline).", "success");
            }
        }

        function renderShell() {
            var w = BASE_MAP[0].length * BLOCK_SIZE;
            var h = BASE_MAP.length * BLOCK_SIZE;

            host.innerHTML =
                '<div class="fwwebex-game-shell' +
                    (state.focusMode ? " is-focus-mode" : "") +
                    (state.arcadeTheme ? " is-pacman-arcade" : "") + '">' +
                    '<div class="fwwebex-game-header">' +
                        '<div class="fwwebex-game-brand">' +
                            '<svg width="32" height="32" viewBox="0 0 80 80" role="img" aria-label="FWWebEx">' +
                                '<polygon points="40,5 70,22 70,58 40,75 10,58 10,22" fill="#0f172a" stroke="#1f7480" stroke-width="3.2"/>' +
                                '<text x="40" y="47" text-anchor="middle" font-family="system-ui,sans-serif" font-size="22" font-weight="800" fill="#f8fafc">FW</text>' +
                            '</svg>' +
                            '<div>' +
                                '<h3 class="fwwebex-game-title">' + escapeHtml(state.title) + '</h3>' +
                                '<div class="fwwebex-game-subtitle">MVC 100% Web (orig. Dale Harvey / naldodj-html5-pacman + DBFCDX Top 10)</div>' +
                            '</div>' +
                        '</div>' +
                        '<div class="fwwebex-game-metrics">' +
                            '<span class="fwwebex-game-pill">Pontos: <strong data-pac-score>0</strong></span>' +
                            '<span class="fwwebex-game-pill">Recorde: <strong data-pac-high>' + escapeHtml(state.highScore) + '</strong></span>' +
                            '<span class="fwwebex-game-pill">Fase: <strong data-pac-level>1</strong></span>' +
                            '<span class="fwwebex-game-pill">Vidas: <strong data-pac-lives>3</strong></span>' +
                            '<span class="fwwebex-game-pill">Tempo: <strong data-pac-time>00:00:00</strong></span>' +
                        '</div>' +
                    '</div>' +
                    '<div class="fwwebex-game-toolbar">' +
                        '<button type="button" class="btn btn-sm btn-primary" data-action="new">Novo Jogo (N)</button>' +
                        '<button type="button" class="btn btn-sm btn-outline-info" data-action="pause">Pausar</button>' +
                        '<button type="button" class="btn btn-sm btn-outline-secondary" data-action="theme">' + (state.arcadeTheme ? "Tema: Arcade" : "Tema: FWWebEx") + '</button>' +
                        '<button type="button" class="btn btn-sm btn-outline-secondary" data-action="sound">' + (state.soundOn ? "Som: ON" : "Som: OFF") + '</button>' +
                        '<button type="button" class="btn btn-sm btn-outline-secondary" data-action="focus">' + (state.focusMode ? "Mostrar Painel" : "Ocultar Painel") + '</button>' +
                        '<button type="button" class="btn btn-sm btn-success" data-action="save-top10">Registrar Top 10</button>' +
                    '</div>' +
                    '<div class="fwwebex-game-body">' +
                        '<div class="fwwebex-pacman-stage">' +
                            '<canvas class="fwwebex-pacman-canvas" width="' + w + '" height="' + h + '" data-pac-canvas></canvas>' +
                        '</div>' +
                        '<div class="fwwebex-game-sidecard">' +
                            '<div class="fwwebex-pacman-dpad" aria-label="Controles direcionais">' +
                                '<button type="button" class="btn btn-sm btn-outline-warning fwwebex-dpad-up" data-dir="UP">Cima</button>' +
                                '<div class="fwwebex-dpad-mid">' +
                                    '<button type="button" class="btn btn-sm btn-outline-warning" data-dir="LEFT">Esq</button>' +
                                    '<button type="button" class="btn btn-sm btn-outline-warning" data-dir="DOWN">Baixo</button>' +
                                    '<button type="button" class="btn btn-sm btn-outline-warning" data-dir="RIGHT">Dir</button>' +
                                '</div>' +
                            '</div>' +
                            '<label class="form-label small fw-semibold mb-1" for="' + targetId + '_player">Jogador</label>' +
                            '<input id="' + targetId + '_player" type="text" maxlength="30" class="form-control form-control-sm mb-2" data-pac-player value="' + escapeHtml(state.player) + '">' +
                            '<div class="d-flex justify-content-between align-items-center mb-1">' +
                                '<span class="small fw-semibold">Ranking Top 10 (DBFCDX)</span>' +
                                '<button type="button" class="btn btn-sm btn-outline-danger py-0 px-2" data-action="clear-top10">Limpar</button>' +
                            '</div>' +
                            '<div class="table-responsive">' +
                                '<table class="table table-sm mb-0 fwwebex-game-top10">' +
                                    '<thead><tr><th>#</th><th>Jogador</th><th class="text-end">Pts</th><th class="text-end">Fase</th><th class="text-end">Tempo</th></tr></thead>' +
                                    '<tbody data-pac-top10></tbody>' +
                                '</table>' +
                            '</div>' +
                            '<div class="small mt-2 fwwebex-pacman-hints">Atalhos: Setas/WASD movem | N novo jogo | Espaco pausa | M som | P foco</div>' +
                        '</div>' +
                    '</div>' +
                    '<div class="fwwebex-game-status is-info" data-pac-status>' + escapeHtml(state.statusText) + '</div>' +
                '</div>';

            canvas = host.querySelector("[data-pac-canvas]");
            ctx = (canvas && typeof canvas.getContext === "function") ? canvas.getContext("2d") : null;
            renderTop10Rows();
            updateHud();
            renderCanvas();
        }

        function bindEvents() {
            host.addEventListener("click", function (ev) {
                var btn = ev.target && typeof ev.target.closest === "function" ? ev.target.closest("button") : null;
                if (!btn) {
                    return;
                }
                var dir = btn.getAttribute("data-dir");
                if (dir) {
                    if (dir === "UP") { setDirection(UP); }
                    else if (dir === "DOWN") { setDirection(DOWN); }
                    else if (dir === "LEFT") { setDirection(LEFT); }
                    else if (dir === "RIGHT") { setDirection(RIGHT); }
                    return;
                }
                var act = btn.getAttribute("data-action");
                if (act === "new") {
                    startNewGame();
                } else if (act === "pause") {
                    togglePause();
                } else if (act === "sound") {
                    state.soundOn = !state.soundOn;
                    savePref("fwwebex_pacman_sound", state.soundOn ? "1" : "0");
                    updateHud();
                } else if (act === "focus") {
                    state.focusMode = !state.focusMode;
                    savePref("fwwebex_pacman_focus", state.focusMode ? "1" : "0");
                    updateHud();
                } else if (act === "theme") {
                    state.arcadeTheme = !state.arcadeTheme;
                    savePref("fwwebex_pacman_theme", state.arcadeTheme ? "arcade" : "fwwebex");
                    updateHud();
                } else if (act === "save-top10") {
                    registerTop10(false);
                } else if (act === "clear-top10") {
                    if (!sendAction(targetId, { op: "CLEAR_TOP10" })) {
                        state.top10 = [];
                        state.highScore = 0;
                        renderTop10Rows();
                        updateHud();
                        setStatus("Ranking limpo localmente.", "info");
                    }
                }
            });

            keyHandler = function (ev) {
                if (!isHostVisible()) {
                    return;
                }
                var tag = ev.target && ev.target.tagName ? ev.target.tagName.toUpperCase() : "";
                if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") {
                    return;
                }
                var k = ev.key || "";
                if (k === "ArrowLeft" || k === "a" || k === "A") {
                    ev.preventDefault();
                    setDirection(LEFT);
                } else if (k === "ArrowRight" || k === "d" || k === "D") {
                    ev.preventDefault();
                    setDirection(RIGHT);
                } else if (k === "ArrowUp" || k === "w" || k === "W") {
                    ev.preventDefault();
                    setDirection(UP);
                } else if (k === "ArrowDown" || k === "s" || k === "S") {
                    ev.preventDefault();
                    setDirection(DOWN);
                } else if (k === "n" || k === "N") {
                    ev.preventDefault();
                    startNewGame();
                } else if (k === " " || k === "Escape") {
                    ev.preventDefault();
                    togglePause();
                } else if (k === "m" || k === "M") {
                    ev.preventDefault();
                    state.soundOn = !state.soundOn;
                    savePref("fwwebex_pacman_sound", state.soundOn ? "1" : "0");
                    updateHud();
                } else if (k === "p" || k === "P") {
                    ev.preventDefault();
                    state.focusMode = !state.focusMode;
                    savePref("fwwebex_pacman_focus", state.focusMode ? "1" : "0");
                    updateHud();
                }
            };
            if (global.document && typeof global.document.addEventListener === "function") {
                global.document.addEventListener("keydown", keyHandler);
            }
        }

        subscribeResult(targetId, function (res) {
            if (!res) {
                return;
            }
            if (typeof res.highScore === "number" && res.highScore > state.highScore) {
                state.highScore = res.highScore;
            }
            if (Array.isArray(res.top10)) {
                state.top10 = res.top10;
                renderTop10Rows();
            }
            if (res.message) {
                setStatus(res.message, res.ok === false ? "warning" : "success");
            }
            updateHud();
        });

        resetGhosts();
        renderShell();
        bindEvents();

        loopTimer = global.setInterval(mainStep, Math.round(1000 / FPS));
        clockTimer = global.setInterval(function () {
            if (!isHostVisible()) {
                return;
            }
            if (state.gameState === PLAYING) {
                state.elapsedSec += 1;
                var elTime = host.querySelector("[data-pac-time]");
                if (elTime) {
                    elTime.textContent = formatTime(state.elapsedSec);
                }
            }
        }, 1000);

        sendAction(targetId, { op: "INIT" });

        return {
            startNewGame: startNewGame,
            togglePause: togglePause,
            setDirection: setDirection,
            getState: function () { return state; },
            destroy: function () {
                if (loopTimer) { global.clearInterval(loopTimer); }
                if (clockTimer) { global.clearInterval(clockTimer); }
                if (keyHandler && global.document && typeof global.document.removeEventListener === "function") {
                    global.document.removeEventListener("keydown", keyHandler);
                }
            }
        };
    }

    FW.PacMan = {
        mount: mount
    };
})(typeof window !== "undefined" ? window : globalThis);
