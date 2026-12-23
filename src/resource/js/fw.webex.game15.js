/*
  FWWebEx.Game15 - Classic 15-Puzzle 100% Web MVC View Runtime
  Communicates with WebExGame15Controller via FWWebEx.TWebChannel
  (FWWEBEX_GAME15_ACTION / FWWEBEX_GAME15_RESULT), with full offline fallback.
  Released to Public Domain.
*/
(function (root) {
  "use strict";

  var FW = (root.FWWebEx = root.FWWebEx || {});
  var _instances = {};
  var _reqSeq = 0;

  var BRAND_SVG =
    '<svg width="34" height="34" viewBox="0 0 80 80" role="img" aria-label="FWWebEx" style="flex-shrink:0;">' +
    '<polygon points="40,5 70,22 70,58 40,75 10,58 10,22" fill="#0f172a" stroke="#1f7480" stroke-width="3.2"/>' +
    '<polygon points="40,11 64,25 64,55 40,69 16,55 16,25" fill="none" stroke="#38bdf8" stroke-width="1.2" stroke-opacity="0.55"/>' +
    '<text x="40" y="47" text-anchor="middle" font-family="system-ui,-apple-system,Segoe UI,sans-serif" font-size="22" font-weight="800" fill="#f8fafc">FW</text>' +
    "</svg>";

  function escHtml(v) { if (typeof window !== 'undefined' && window.FWWebEx && window.FWWebEx.Safe) return window.FWWebEx.Safe.escHtml(v);
    return String(v == null ? "" : v)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  var _audioCtx = null;

  function playTone(freq, ticks, delaySec) {
    try {
      var Ctx = root.AudioContext || root.webkitAudioContext;
      if (!Ctx) return;
      if (!_audioCtx) _audioCtx = new Ctx();
      if (_audioCtx.state === "suspended" && typeof _audioCtx.resume === "function") {
        _audioCtx.resume();
      }
      var dur = Math.max(0.03, ((ticks || 1) / 18.2));
      var t0 = _audioCtx.currentTime + (delaySec || 0);
      var osc = _audioCtx.createOscillator();
      var gain = _audioCtx.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(freq || 3000, t0);
      gain.gain.setValueAtTime(0.0001, t0);
      gain.gain.linearRampToValueAtTime(0.08, t0 + 0.005);
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      osc.connect(gain);
      gain.connect(_audioCtx.destination);
      osc.start(t0);
      osc.stop(t0 + dur + 0.005);
    } catch (e) {}
  }

  function formatTime(sec) {
    var s = Math.max(0, parseInt(sec, 10) || 0);
    var hh = Math.floor(s / 3600);
    var mm = Math.floor((s % 3600) / 60);
    var ss = s % 60;
    return (
      (hh < 10 ? "0" : "") + hh + ":" +
      (mm < 10 ? "0" : "") + mm + ":" +
      (ss < 10 ? "0" : "") + ss
    );
  }

  function isSolvable(board) {
    var inv = 0;
    var emptyRowFromBottom = 1;
    for (var i = 0; i < board.length; i++) {
      if (board[i] === 0) {
        emptyRowFromBottom = 4 - Math.floor(i / 4);
        continue;
      }
      for (var j = i + 1; j < board.length; j++) {
        if (board[j] !== 0 && board[i] > board[j]) {
          inv++;
        }
      }
    }
    return (inv + emptyRowFromBottom) % 2 === 1;
  }

  function isSolved(board) {
    if (!Array.isArray(board) || board.length !== 16) return false;
    for (var i = 0; i < 15; i++) {
      if (board[i] !== i + 1) return false;
    }
    return board[15] === 0;
  }

  function shuffleSolvable() {
    var arr = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 0];
    for (var tries = 0; tries < 60; tries++) {
      for (var i = arr.length - 1; i > 0; i--) {
        var j = Math.floor(Math.random() * (i + 1));
        var tmp = arr[i];
        arr[i] = arr[j];
        arr[j] = tmp;
      }
      if (isSolvable(arr) && !isSolved(arr)) return arr;
    }
    return [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 0, 15];
  }

  function canMoveIndex(board, idx) {
    if (idx < 0 || idx > 15 || board[idx] === 0) return false;
    var emptyIdx = board.indexOf(0);
    if (emptyIdx < 0) return false;
    var r1 = Math.floor(idx / 4), c1 = idx % 4;
    var r2 = Math.floor(emptyIdx / 4), c2 = emptyIdx % 4;
    return Math.abs(r1 - r2) + Math.abs(c1 - c2) === 1;
  }

  function sendAction(targetId, op, payload) {
    return new Promise(function (resolve) {
      var bridge = FW.TWebChannel;
      var reqId = "g15_" + (++_reqSeq) + "_" + Date.now();
      var req = Object.assign({ id: reqId, targetId: targetId, op: op }, payload || {});
      if (!bridge || typeof bridge.send !== "function" || typeof bridge.onAdvplToJs !== "function") {
        resolve(null);
        return;
      }
      var settled = false;
      var timer = setTimeout(function () {
        if (!settled) {
          settled = true;
          if (typeof off === "function") off();
          resolve(null);
        }
      }, 4500);
      var off = bridge.onAdvplToJs(function (codeType, content) {
        if (String(codeType || "").toUpperCase() !== "FWWEBEX_GAME15_RESULT") return;
        var data = null;
        try {
          data = typeof content === "string" ? JSON.parse(content) : content;
        } catch (e) {
          return;
        }
        if (data && data.id === reqId) {
          settled = true;
          clearTimeout(timer);
          if (typeof off === "function") off();
          resolve(data);
        }
      });
      try {
        bridge.send("FWWEBEX_GAME15_ACTION", JSON.stringify(req));
      } catch (e) {
        settled = true;
        clearTimeout(timer);
        if (typeof off === "function") off();
        resolve(null);
      }
    });
  }

  function mount(hostEl, config) {
    var el = typeof hostEl === "string" ? root.document.getElementById(hostEl) : hostEl;
    if (!el) return null;
    var cfg = config || {};
    var targetId = cfg.targetId || el.id || "fwwebex_game15";
    var sprites = cfg.sprites || {};
    var hasWood = !!sprites.wood_01;
    var hasDark = !!sprites.dark_01;
    var hasSprites = hasWood || hasDark;
    var savedSkin = "";
    try { savedSkin = (root.localStorage && root.localStorage.getItem("fwwebex_game15_skin")) || ""; } catch (e) {}
    var initSkin = savedSkin || cfg.skin || (hasWood ? "classic" : (hasDark ? "dark" : "modern"));
    if (initSkin === "classic" && !hasWood) initSkin = hasDark ? "dark" : "modern";
    if (initSkin === "dark" && !hasDark) initSkin = hasWood ? "classic" : "modern";

    var state = {
      board: Array.isArray(cfg.board) && cfg.board.length === 16 ? cfg.board.slice() : shuffleSolvable(),
      moves: parseInt(cfg.moves, 10) || 0,
      elapsedSec: parseInt(cfg.elapsedSec, 10) || 0,
      solved: !!cfg.solved,
      player: cfg.player || "Jogador",
      skin: initSkin,
      hideSide: (function () { try { return root.localStorage && root.localStorage.getItem("fwwebex_game15_hide_side") === "1"; } catch (e) { return false; } })(),
      soundOn: (function () { try { return !(root.localStorage && root.localStorage.getItem("fwwebex_game15_sound") === "0"); } catch (e) { return true; } })(),
      top10: Array.isArray(cfg.top10) ? cfg.top10.slice() : [],
      statusText: "Clique em uma peca adjacente ao espaco vazio ou use as setas do teclado.",
      statusKind: ""
    };

    var timerHandle = null;

    function isHostVisible() {
      if (typeof window !== 'undefined' && window.FWWebEx && window.FWWebEx.Lifecycle && typeof window.FWWebEx.Lifecycle.isHostVisible === 'function') {
        return window.FWWebEx.Lifecycle.isHostVisible(el);
      }
      if (!el.isConnected) return false;
      if (typeof el.closest === "function") {
        var pane = el.closest(".tab-pane");
        if (pane && pane.classList && !pane.classList.contains("active")) return false;
      }
      if (typeof el.getBoundingClientRect === "function") {
        var rect = el.getBoundingClientRect();
        if (rect && rect.width === 0 && rect.height === 0) return false;
      }
      if (root.document && root.document.hidden) return false;
      return true;
    }

    function startClock() {
      stopClock();
      if (state.solved) return;
      timerHandle = setInterval(function () {
        if (!state.solved && isHostVisible()) {
          state.elapsedSec++;
          var clockEl = el.querySelector("[data-g15-clock]");
          if (clockEl) clockEl.textContent = formatTime(state.elapsedSec);
        }
      }, 1000);
    }

    function stopClock() {
      if (timerHandle) {
        clearInterval(timerHandle);
        timerHandle = null;
      }
    }

    function applyServerState(res, fallbackMsg) {
      if (res && res.ok) {
        if (Array.isArray(res.board) && res.board.length === 16) state.board = res.board.slice();
        if (typeof res.moves === "number") state.moves = res.moves;
        if (typeof res.elapsedSec === "number") state.elapsedSec = res.elapsedSec;
        if (typeof res.solved === "boolean") state.solved = res.solved;
        if (typeof res.player === "string" && res.player.trim()) state.player = res.player.trim();
        if (Array.isArray(res.top10)) state.top10 = res.top10.slice();
        if (res.message) state.statusText = res.message;
        state.statusKind = state.solved ? "win" : "";
        if (state.solved) stopClock();
        render();
        return true;
      }
      if (fallbackMsg) {
        state.statusText = fallbackMsg;
        state.statusKind = "warn";
        render();
      }
      return false;
    }

    function moveTile(idx) {
      if (state.solved || !canMoveIndex(state.board, idx)) return;
      var emptyIdx = state.board.indexOf(0);
      var movedNum = state.board[idx];
      // Optimistic update + MVC controller sync
      state.board[emptyIdx] = movedNum;
      state.board[idx] = 0;
      state.moves++;
      state.solved = isSolved(state.board);
      if (state.soundOn && isHostVisible()) {
        if (state.solved) {
          playTone(1046, 1.5, 0);
          playTone(1318, 1.5, 0.09);
          playTone(1568, 3, 0.18);
        } else {
          playTone(3000, 1, 0);
        }
      }
      if (state.solved) {
        stopClock();
        state.statusText = "Parabens! Voce resolveu o Game 15 em " + state.moves + " movimentos (" + formatTime(state.elapsedSec) + ").";
        state.statusKind = "win";
      } else {
        state.statusText = "Peca " + movedNum + " movida.";
        state.statusKind = "";
      }
      render();
      sendAction(targetId, "MOVE", { pos: idx + 1, elapsedSec: state.elapsedSec, player: state.player }).then(function (res) {
        if (res && res.ok) {
          applyServerState(res);
        }
      });
    }

    function newGame() {
      sendAction(targetId, "NEW_GAME", {}).then(function (res) {
        if (!applyServerState(res)) {
          state.board = shuffleSolvable();
          state.moves = 0;
          state.elapsedSec = 0;
          state.solved = false;
          state.statusText = "Novo jogo iniciado (modo local).";
          state.statusKind = "";
          render();
        }
        startClock();
      });
    }

    function saveGame() {
      sendAction(targetId, "SAVE", {
        board: state.board,
        moves: state.moves,
        elapsedSec: state.elapsedSec,
        player: state.player
      }).then(function (res) {
        if (!applyServerState(res)) {
          try {
            root.localStorage && root.localStorage.setItem("fwwebex_game15_save", JSON.stringify(state));
            state.statusText = "Partida salva localmente no navegador.";
            state.statusKind = "";
          } catch (e) {
            state.statusText = "Nao foi possivel salvar a partida.";
            state.statusKind = "warn";
          }
          render();
        }
      });
    }

    function loadGame() {
      sendAction(targetId, "LOAD", {}).then(function (res) {
        if (!applyServerState(res)) {
          try {
            var raw = root.localStorage && root.localStorage.getItem("fwwebex_game15_save");
            if (raw) {
              var saved = JSON.parse(raw);
              if (Array.isArray(saved.board) && saved.board.length === 16) {
                state.board = saved.board;
                state.moves = saved.moves || 0;
                state.elapsedSec = saved.elapsedSec || 0;
                if (typeof saved.player === "string" && saved.player.trim()) state.player = saved.player.trim();
                state.solved = isSolved(state.board);
                state.statusText = "Partida restaurada do navegador.";
                state.statusKind = "";
                render();
                startClock();
                return;
              }
            }
          } catch (e) {}
          state.statusText = (res && res.message) ? res.message : "Nenhuma partida salva encontrada.";
          state.statusKind = "warn";
          render();
        } else {
          startClock();
        }
      });
    }

    function recordTop10() {
      var entry = { player: state.player || "Jogador", moves: state.moves, time: formatTime(state.elapsedSec), elapsedSec: state.elapsedSec };
      sendAction(targetId, "SAVE_TOP10", entry).then(function (res) {
        if (!applyServerState(res)) {
          state.top10.push(entry);
          state.top10.sort(function (a, b) { return (a.elapsedSec - b.elapsedSec) || (a.moves - b.moves); });
          state.top10 = state.top10.slice(0, 10);
          state.statusText = "Pontuacao registrada no Top 10.";
          render();
        }
      });
    }

    function clearTop10() {
      var targetPlayer = state.player || "Jogador";
      sendAction(targetId, "CLEAR_TOP10", { player: targetPlayer }).then(function (res) {
        if (!applyServerState(res)) {
          var upperTarget = String(targetPlayer).trim().toUpperCase();
          state.top10 = state.top10.filter(function (item) {
            return String(item.player || "").trim().toUpperCase() !== upperTarget;
          });
          state.statusText = "Registro de " + upperTarget + " removido do Top 10.";
          render();
        }
      });
    }

    function render() {
      var tilesHtml = "";
      for (var i = 0; i < 16; i++) {
        var val = state.board[i];
        var emptyCls = val === 0 ? " is-empty" : "";
        var okCls = val !== 0 && val === i + 1 ? " is-correct" : "";
        var key = (val < 10 ? "0" : "") + val;
        var spriteSrc = "";
        if (state.skin === "classic") {
          spriteSrc = val === 0 ? (sprites.wood_16 || "") : (sprites["wood_" + key] || "");
        } else if (state.skin === "dark") {
          spriteSrc = val === 0 ? (sprites.dark_16 || "") : (sprites["dark_" + key] || "");
        }
        var inner = spriteSrc ? '<img src="' + spriteSrc + '" alt="' + (val === 0 ? "" : val) + '">' : (val === 0 ? "" : String(val));
        tilesHtml +=
          '<button type="button" class="fwwebex-g15-tile' + emptyCls + okCls + '" data-g15-idx="' + i + '"' +
          (val === 0 ? " disabled" : "") + ' aria-label="Peca ' + val + '">' + inner + "</button>";
      }

      var topRows = "";
      if (state.top10.length === 0) {
        topRows = '<tr><td colspan="5" class="text-muted text-center py-2">Sem registros ainda</td></tr>';
      } else {
        for (var t = 0; t < state.top10.length; t++) {
          var row = state.top10[t];
          var plays = typeof row.plays === "number" ? row.plays : 1;
          topRows +=
            "<tr><td>#" + (t + 1) + "</td><td>" + escHtml(row.player || "Jogador") +
            '</td><td class="text-end">' + escHtml(plays) +
            '</td><td class="text-end">' + escHtml(row.moves) +
            '</td><td class="text-end">' + escHtml(row.time || formatTime(row.elapsedSec)) + "</td></tr>";
        }
      }

      var statusCls = state.statusKind === "win" ? " is-win" : (state.statusKind === "warn" ? " is-warn" : "");

      el.innerHTML =
        '<div class="fwwebex-game-shell' + (state.skin === "classic" ? " is-g15-classic" : "") + '">' +
          '<div class="fwwebex-game-header">' +
            '<div class="fwwebex-game-brand">' +
              BRAND_SVG +
              '<div><h3 class="fwwebex-game-title">' + escHtml(cfg.title || "FWWebEx Game 15") + "</h3>" +
              '<div class="fwwebex-game-subtitle">MVC 100% Web (Model/Controller TL++ + View FWWebEx)</div></div>' +
            "</div>" +
            '<div class="fwwebex-game-stats">' +
              '<span class="fwwebex-game-pill">Movimentos: <strong data-g15-moves>' + state.moves + "</strong></span>" +
              '<span class="fwwebex-game-pill">Tempo: <strong data-g15-clock>' + formatTime(state.elapsedSec) + "</strong></span>" +
            "</div>" +
          "</div>" +
          '<div class="fwwebex-game-toolbar">' +
            '<button type="button" class="btn btn-sm btn-primary" data-g15-act="new">Novo Jogo</button>' +
            '<button type="button" class="btn btn-sm btn-outline-info" data-g15-act="save">Salvar</button>' +
            '<button type="button" class="btn btn-sm btn-outline-info" data-g15-act="load">Restaurar</button>' +
            (hasSprites ? '<button type="button" class="btn btn-sm btn-outline-secondary" data-g15-act="skin">Skin: ' + (state.skin === "classic" ? "Classico (Madeira)" : (state.skin === "dark" ? "Dark" : "Moderno")) + "</button>" : "") +
            '<button type="button" class="btn btn-sm ' + (state.soundOn ? "btn-info" : "btn-outline-secondary") + '" data-g15-act="sound" title="Ligar ou desligar o som Tone(3000,1) a cada movimento (M)">Som: ' + (state.soundOn ? "ON" : "OFF") + "</button>" +
            '<button type="button" class="btn btn-sm ' + (state.hideSide ? "btn-info" : "btn-outline-secondary") + '" data-g15-act="toggleside" title="Ocultar ou mostrar painel lateral para priorizar o jogo (P)">' + (state.hideSide ? "Mostrar Painel" : "Ocultar Painel") + "</button>" +
            (state.solved ? '<button type="button" class="btn btn-sm btn-success" data-g15-act="top10">Registrar Top 10</button>' : "") +
          "</div>" +
          '<div class="fwwebex-g15-layout' + (state.hideSide ? " is-side-hidden" : "") + '">' +
            '<div class="fwwebex-g15-board is-skin-' + state.skin + '" role="grid" aria-label="Tabuleiro Game 15">' + tilesHtml + "</div>" +
            '<div class="fwwebex-g15-sidecard">' +
              '<div class="mb-2"><label class="form-label small mb-1">Jogador</label>' +
              '<input type="text" class="form-control form-control-sm" data-g15-player value="' + escHtml(state.player) + '" maxlength="80"></div>' +
              '<div class="d-flex align-items-center justify-content-between mt-3 mb-2">' +
                '<h6 class="mb-0">Ranking Top 10</h6>' +
                '<button type="button" class="btn btn-sm btn-outline-danger py-0 px-2" data-g15-act="clear_top10" title="Remove o registro do jogador informado na tabela GAME15">Limpar</button>' +
              "</div>" +
              '<table class="fwwebex-game-table"><thead><tr><th>#</th><th>Jogador</th><th class="text-end">Jogos</th><th class="text-end">Mov.</th><th class="text-end">Tempo</th></tr></thead><tbody>' +
              topRows + "</tbody></table>" +
            "</div>" +
          "</div>" +
          '<div class="fwwebex-game-status' + statusCls + '">' + escHtml(state.statusText) + "</div>" +
        "</div>";

      el.querySelectorAll("[data-g15-idx]").forEach(function (btn) {
        btn.addEventListener("click", function () {
          moveTile(parseInt(btn.getAttribute("data-g15-idx"), 10));
        });
      });
      var playerInput = el.querySelector("[data-g15-player]");
      if (playerInput) {
        playerInput.addEventListener("input", function () {
          state.player = playerInput.value || "Jogador";
        });
      }
      el.querySelectorAll("[data-g15-act]").forEach(function (btn) {
        btn.addEventListener("click", function () {
          var act = btn.getAttribute("data-g15-act");
          if (act === "new") newGame();
          else if (act === "save") saveGame();
          else if (act === "load") loadGame();
          else if (act === "top10") recordTop10();
          else if (act === "clear_top10") clearTop10();
          else if (act === "skin") {
            var order = [];
            if (hasWood) order.push("classic");
            if (hasDark) order.push("dark");
            order.push("modern");
            var curIdx = order.indexOf(state.skin);
            state.skin = order[(curIdx + 1) % order.length];
            try { root.localStorage && root.localStorage.setItem("fwwebex_game15_skin", state.skin); } catch (e) {}
            render();
          } else if (act === "sound") {
            state.soundOn = !state.soundOn;
            try { root.localStorage && root.localStorage.setItem("fwwebex_game15_sound", state.soundOn ? "1" : "0"); } catch (e) {}
            if (state.soundOn) playTone(3000, 1, 0);
            render();
          } else if (act === "toggleside") {
            state.hideSide = !state.hideSide;
            try { root.localStorage && root.localStorage.setItem("fwwebex_game15_hide_side", state.hideSide ? "1" : "0"); } catch (e) {}
            render();
          }
        });
      });
    }

    function onKeyDown(ev) {
      if (!isHostVisible() || state.solved) return;
      if (ev.target && /INPUT|TEXTAREA|SELECT/i.test(ev.target.tagName)) return;
      var emptyIdx = state.board.indexOf(0);
      var r = Math.floor(emptyIdx / 4), c = emptyIdx % 4;
      var target = -1;
      if (ev.key === "ArrowUp" && r < 3) target = (r + 1) * 4 + c;
      else if (ev.key === "ArrowDown" && r > 0) target = (r - 1) * 4 + c;
      else if (ev.key === "ArrowLeft" && c < 3) target = r * 4 + (c + 1);
      else if (ev.key === "ArrowRight" && c > 0) target = r * 4 + (c - 1);
      else if (String(ev.key || "").toLowerCase() === "m" && !ev.ctrlKey && !ev.metaKey && !ev.altKey) {
        ev.preventDefault();
        state.soundOn = !state.soundOn;
        try { root.localStorage && root.localStorage.setItem("fwwebex_game15_sound", state.soundOn ? "1" : "0"); } catch (e) {}
        if (state.soundOn) playTone(3000, 1, 0);
        render();
        return;
      } else if (String(ev.key || "").toLowerCase() === "p" && !ev.ctrlKey && !ev.metaKey && !ev.altKey) {
        ev.preventDefault();
        state.hideSide = !state.hideSide;
        try { root.localStorage && root.localStorage.setItem("fwwebex_game15_hide_side", state.hideSide ? "1" : "0"); } catch (e) {}
        render();
        return;
      }
      if (target >= 0) {
        ev.preventDefault();
        moveTile(target);
      }
    }

    if (root.document && typeof root.document.addEventListener === "function") {
      root.document.addEventListener("keydown", onKeyDown);
    }

    render();
    startClock();

    var api = {
      getState: function () { return Object.assign({}, state, { board: state.board.slice() }); },
      moveTile: moveTile,
      newGame: newGame,
      saveGame: saveGame,
      loadGame: loadGame,
      clearTop10: clearTop10,
      destroy: function () {
        stopClock();
        if (root.document && typeof root.document.removeEventListener === "function") {
          root.document.removeEventListener("keydown", onKeyDown);
        }
      }
    };
    _instances[targetId] = api;
    return api;
  }

  FW.Game15 = {
    mount: mount,
    isSolvable: isSolvable,
    isSolved: isSolved,
    canMoveIndex: canMoveIndex,
    shuffleSolvable: shuffleSolvable,
    playTone: playTone,
    getInstance: function (id) { return _instances[id] || null; }
  };
})(typeof window !== "undefined" ? window : globalThis);
