/*
  FWWebEx.Sudoku - Classic 9x9 Sudoku 100% Web MVC View Runtime
  Zero-teardown persistent DOM for instant keyboard typing (1-9, Numpad, Tab/Enter,
  Arrows/WASD, Auto-Advance, Undo, Fast-Fill Digit Lock), 8 complexity levels,
  disk Save/Load (\sudoku\sudoku_fwwebex.sav) and DBFCDX Top 10 Ranking (\sudoku\sudoku.dat).
  Communicates with WebExSudokuController via FWWebEx.TWebChannel
  (FWWEBEX_SUDOKU_ACTION / FWWEBEX_SUDOKU_RESULT), with full offline fallback.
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

  var LEVELS = [
    { id: 1, name: "Iniciante", blanks: 30, maxHints: 5, realtimeErrors: true, desc: "51 pistas | 5 dicas" },
    { id: 2, name: "Facil", blanks: 38, maxHints: 4, realtimeErrors: true, desc: "43 pistas | 4 dicas" },
    { id: 3, name: "Medio", blanks: 45, maxHints: 3, realtimeErrors: true, desc: "36 pistas | 3 dicas" },
    { id: 4, name: "Intermediario", blanks: 50, maxHints: 3, realtimeErrors: true, desc: "31 pistas | 3 dicas" },
    { id: 5, name: "Avancado", blanks: 54, maxHints: 2, realtimeErrors: true, desc: "27 pistas | 2 dicas" },
    { id: 6, name: "Especialista", blanks: 58, maxHints: 1, realtimeErrors: false, desc: "23 pistas | 1 dica | sem alerta auto" },
    { id: 7, name: "Mestre", blanks: 61, maxHints: 0, realtimeErrors: false, desc: "20 pistas | 0 dicas | desafio puro" },
    { id: 8, name: "Aleatorio", blanks: 44, maxHints: 3, realtimeErrors: true, desc: "30-61 pistas | surpresa" }
  ];

  function getLevelMeta(level) {
    var id = Math.max(1, Math.min(LEVELS.length, parseInt(level, 10) || 1));
    return LEVELS[id - 1];
  }

  function escHtml(v) { if (typeof window !== 'undefined' && window.FWWebEx && window.FWWebEx.Safe) return window.FWWebEx.Safe.escHtml(v);
    return String(v == null ? "" : v)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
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

  function shuffleArr(arr) {
    var a = arr.slice();
    for (var i = a.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var tmp = a[i];
      a[i] = a[j];
      a[j] = tmp;
    }
    return a;
  }

  function generateLocalPuzzle(level) {
    var digits = shuffleArr([1, 2, 3, 4, 5, 6, 7, 8, 9]);
    var rowBands = shuffleArr([0, 1, 2]);
    var colBands = shuffleArr([0, 1, 2]);
    var rows = [];
    var cols = [];
    for (var b = 0; b < 3; b++) {
      var rb = shuffleArr([0, 1, 2]);
      var cb = shuffleArr([0, 1, 2]);
      for (var k = 0; k < 3; k++) {
        rows.push(rowBands[b] * 3 + rb[k]);
        cols.push(colBands[b] * 3 + cb[k]);
      }
    }
    var solution = [];
    for (var r = 0; r < 9; r++) {
      var row = [];
      for (var c = 0; c < 9; c++) {
        var idx = (rows[r] * 3 + Math.floor(rows[r] / 3) + cols[c]) % 9;
        row.push(digits[idx]);
      }
      solution.push(row);
    }
    var lv = getLevelMeta(level);
    var blanks = lv.id === 8 ? 30 + Math.floor(Math.random() * 32) : lv.blanks;
    var board = solution.map(function (rw) { return rw.slice(); });
    var positions = shuffleArr(Array.from({ length: 81 }, function (_, i) { return i; }));
    var boxRem = [0, 0, 0, 0, 0, 0, 0, 0, 0];
    var maxBox = blanks >= 56 ? 8 : 7;
    var removed = 0;
    for (var p = 0; p < 81 && removed < blanks; p++) {
      var pos = positions[p];
      var rr = Math.floor(pos / 9);
      var cc = pos % 9;
      var bx = Math.floor(rr / 3) * 3 + Math.floor(cc / 3);
      if (boxRem[bx] >= maxBox) continue;
      board[rr][cc] = 0;
      boxRem[bx]++;
      removed++;
    }
    var fixed = board.map(function (rw) { return rw.map(function (v) { return v !== 0; }); });
    return {
      solution: solution,
      board: board,
      fixed: fixed,
      level: lv.id,
      levelName: lv.name,
      maxHints: lv.maxHints,
      realtimeErrors: lv.realtimeErrors
    };
  }

  function findConflicts(board) {
    var map = {};
    for (var r = 0; r < 9; r++) {
      for (var c = 0; c < 9; c++) {
        var v = board[r][c];
        if (!v) continue;
        for (var k = 0; k < 9; k++) {
          if (k !== c && board[r][k] === v) map[r + "," + c] = true;
          if (k !== r && board[k][c] === v) map[r + "," + c] = true;
        }
        var br = Math.floor(r / 3) * 3, bc = Math.floor(c / 3) * 3;
        for (var rr = br; rr < br + 3; rr++) {
          for (var cc = bc; cc < bc + 3; cc++) {
            if ((rr !== r || cc !== c) && board[rr][cc] === v) map[r + "," + c] = true;
          }
        }
      }
    }
    return map;
  }

  function isSolved(board) {
    var conflicts = findConflicts(board);
    if (Object.keys(conflicts).length > 0) return false;
    for (var r = 0; r < 9; r++) {
      for (var c = 0; c < 9; c++) {
        if (!board[r][c]) return false;
      }
    }
    return true;
  }

  function extractDigitFromKey(ev) {
    if (ev.key >= "1" && ev.key <= "9") return parseInt(ev.key, 10);
    if (ev.code && /^Numpad[1-9]$/.test(ev.code)) return parseInt(ev.code.charAt(6), 10);
    if (ev.code && /^Digit[1-9]$/.test(ev.code)) return parseInt(ev.code.charAt(5), 10);
    return -1;
  }

  function sendAction(targetId, op, payload) {
    return new Promise(function (resolve) {
      var bridge = FW.TWebChannel;
      var reqId = "sud_" + (++_reqSeq) + "_" + Date.now();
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
        if (String(codeType || "").toUpperCase() !== "FWWEBEX_SUDOKU_RESULT") return;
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
        bridge.send("FWWEBEX_SUDOKU_ACTION", JSON.stringify(req));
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
    var targetId = cfg.targetId || el.id || "fwwebex_sudoku";
    var initLevel = parseInt(cfg.level, 10) || 1;
    var lvMeta = getLevelMeta(initLevel);
    var localInit = generateLocalPuzzle(initLevel);

    var state = {
      level: lvMeta.id,
      levelName: cfg.levelName || lvMeta.name,
      maxHints: typeof cfg.maxHints === "number" ? cfg.maxHints : lvMeta.maxHints,
      hintsUsed: parseInt(cfg.hintsUsed, 10) || 0,
      realtimeErrors: typeof cfg.realtimeErrors === "boolean" ? cfg.realtimeErrors : lvMeta.realtimeErrors,
      showConflictsNow: false,
      board: Array.isArray(cfg.board) && cfg.board.length === 9 ? cfg.board.map(function (r) { return r.slice(); }) : localInit.board,
      fixed: Array.isArray(cfg.fixed) && cfg.fixed.length === 9 ? cfg.fixed.map(function (r) { return r.slice(); }) : localInit.fixed,
      solution: Array.isArray(cfg.solution) && cfg.solution.length === 9 ? cfg.solution.map(function (r) { return r.slice(); }) : localInit.solution,
      notes: {},
      hints: {},
      undoStack: [],
      noteMode: false,
      autoAdvance: true,
      hideSide: (function () { try { return root.localStorage && root.localStorage.getItem("fwwebex_sudoku_hide_side") === "1"; } catch (e) { return false; } })(),
      lockedDigit: 0,
      selRow: -1,
      selCol: -1,
      errors: parseInt(cfg.errors, 10) || 0,
      elapsedSec: parseInt(cfg.elapsedSec, 10) || 0,
      solved: !!cfg.solved,
      player: cfg.player || "Jogador",
      top10: Array.isArray(cfg.top10) ? cfg.top10.slice() : [],
      statusText: "Digite 1-9 direto no teclado, use Tab/Setas para navegar ou clique no teclado numerico.",
      statusKind: ""
    };

    var timerHandle = null;
    var domBuilt = false;
    var cellEls = [];
    var numBtns = {};
    var uiRefs = {};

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

    function findNextEmpty(fromR, fromC, dir) {
      var step = dir < 0 ? -1 : 1;
      var start = fromR >= 0 && fromC >= 0 ? fromR * 9 + fromC : (step > 0 ? -1 : 81);
      for (var i = 1; i <= 81; i++) {
        var idx = (start + step * i + 81) % 81;
        var rr = Math.floor(idx / 9);
        var cc = idx % 9;
        if (!state.fixed[rr][cc] && state.board[rr][cc] === 0) {
          return { r: rr, c: cc };
        }
      }
      for (var j = 1; j <= 81; j++) {
        var idx2 = (start + step * j + 81) % 81;
        var rr2 = Math.floor(idx2 / 9);
        var cc2 = idx2 % 9;
        if (!state.fixed[rr2][cc2]) {
          return { r: rr2, c: cc2 };
        }
      }
      return null;
    }

    function selectFirstEmpty(focusDom) {
      var first = findNextEmpty(-1, -1, 1);
      if (first) {
        state.selRow = first.r;
        state.selCol = first.c;
      } else {
        state.selRow = 0;
        state.selCol = 0;
      }
      if (focusDom) focusActiveCell();
    }

    function focusActiveCell() {
      if (state.selRow < 0 || state.selCol < 0) return;
      var btn = cellEls[state.selRow * 9 + state.selCol];
      if (btn && typeof btn.focus === "function") {
        try {
          btn.focus({ preventScroll: true });
        } catch (e) {
          btn.focus();
        }
      }
    }

    function startClock() {
      stopClock();
      if (state.solved) return;
      timerHandle = setInterval(function () {
        if (!state.solved && isHostVisible()) {
          state.elapsedSec++;
          if (uiRefs.clock) uiRefs.clock.textContent = formatTime(state.elapsedSec);
        }
      }, 1000);
    }

    function stopClock() {
      if (timerHandle) {
        clearInterval(timerHandle);
        timerHandle = null;
      }
    }

    function clearPeerNotes(r, c, val) {
      if (val < 1 || val > 9) return;
      var br = Math.floor(r / 3) * 3;
      var bc = Math.floor(c / 3) * 3;
      for (var k = 0; k < 9; k++) {
        var rk = r + "," + k;
        if (state.notes[rk]) delete state.notes[rk][val];
        var ck = k + "," + c;
        if (state.notes[ck]) delete state.notes[ck][val];
      }
      for (var rr = br; rr < br + 3; rr++) {
        for (var cc = bc; cc < bc + 3; cc++) {
          var bk = rr + "," + cc;
          if (state.notes[bk]) delete state.notes[bk][val];
        }
      }
    }

    function applyServerState(res, preserveBoard) {
      if (!res || !res.ok) return false;
      if (typeof res.level === "number") {
        state.level = res.level;
        var lm = getLevelMeta(res.level);
        state.levelName = res.levelName || lm.name;
        state.maxHints = typeof res.maxHints === "number" ? res.maxHints : lm.maxHints;
        state.realtimeErrors = typeof res.realtimeErrors === "boolean" ? res.realtimeErrors : lm.realtimeErrors;
      }
      if (typeof res.hintsUsed === "number") state.hintsUsed = res.hintsUsed;
      if (typeof res.player === "string" && res.player.trim()) state.player = res.player.trim();
      if (Array.isArray(res.top10)) state.top10 = res.top10.slice();
      if (!preserveBoard) {
        if (Array.isArray(res.board) && res.board.length === 9) state.board = res.board.map(function (r) { return r.slice(); });
        if (Array.isArray(res.fixed) && res.fixed.length === 9) state.fixed = res.fixed.map(function (r) { return r.slice(); });
        if (Array.isArray(res.solution) && res.solution.length === 9) state.solution = res.solution.map(function (r) { return r.slice(); });
        if (typeof res.errors === "number") state.errors = res.errors;
        if (typeof res.elapsedSec === "number") state.elapsedSec = res.elapsedSec;
        if (typeof res.solved === "boolean") state.solved = res.solved;
      }
      if (res.hintCell && typeof res.hintCell.row === "number") {
        state.hints[res.hintCell.row + "," + res.hintCell.col] = true;
        state.selRow = res.hintCell.row;
        state.selCol = res.hintCell.col;
      }
      if (res.message) state.statusText = res.message;
      state.statusKind = state.solved ? "win" : (res.hasErrors ? "warn" : "");
      if (state.solved) stopClock();
      patchUI();
      return true;
    }

    function undoMove() {
      if (state.solved || state.undoStack.length === 0) return;
      var prev = state.undoStack.pop();
      state.board[prev.r][prev.c] = prev.prevVal;
      if (prev.prevNotes) {
        state.notes[prev.r + "," + prev.c] = Object.assign({}, prev.prevNotes);
      } else {
        delete state.notes[prev.r + "," + prev.c];
      }
      state.selRow = prev.r;
      state.selCol = prev.c;
      state.statusText = "Movimento desfeito em L" + (prev.r + 1) + "C" + (prev.c + 1) + ".";
      state.statusKind = "";
      patchUI();
      focusActiveCell();
      sendAction(targetId, "SET_CELL", {
        row: prev.r + 1,
        col: prev.c + 1,
        value: prev.prevVal,
        elapsedSec: state.elapsedSec,
        errors: state.errors,
        player: state.player
      });
    }

    function setCellValue(r, c, val, fromKeyboard) {
      if (state.solved) return;
      if (r < 0 || c < 0 || r > 8 || c > 8) {
        selectFirstEmpty(false);
        r = state.selRow;
        c = state.selCol;
      }
      if (r < 0 || c < 0 || state.fixed[r][c]) return;

      var k = r + "," + c;
      if (state.noteMode && val >= 1 && val <= 9) {
        state.notes[k] = state.notes[k] || {};
        state.notes[k][val] = !state.notes[k][val];
        state.statusText = "Rascunho " + val + " alternado em L" + (r + 1) + "C" + (c + 1) + ".";
        state.statusKind = "";
        patchUI();
        return;
      }

      var prevVal = state.board[r][c];
      var prevNotes = state.notes[k] ? Object.assign({}, state.notes[k]) : null;
      if (prevVal === val && !prevNotes) return;

      state.undoStack.push({ r: r, c: c, prevVal: prevVal, prevNotes: prevNotes });
      if (state.undoStack.length > 200) state.undoStack.shift();

      delete state.notes[k];
      state.board[r][c] = val;
      state.showConflictsNow = false;

      if (val > 0) {
        clearPeerNotes(r, c, val);
      }

      var conflicts = findConflicts(state.board);
      var hasConflict = val > 0 && !!conflicts[k];
      if (hasConflict && state.realtimeErrors) {
        state.errors++;
        state.statusText = "Conflito detectado na linha " + (r + 1) + ", coluna " + (c + 1) + ".";
        state.statusKind = "warn";
      } else if (isSolved(state.board)) {
        state.solved = true;
        stopClock();
        state.statusText = "Parabens! Sudoku (" + state.levelName + ") resolvido em " + formatTime(state.elapsedSec) + "! Clique em Registrar Top 10.";
        state.statusKind = "win";
      } else {
        state.statusText = val > 0 ? ("Valor " + val + " inserido em L" + (r + 1) + "C" + (c + 1) + ".") : "Celula limpa.";
        state.statusKind = "";
      }

      if (fromKeyboard && val > 0 && state.autoAdvance && !state.solved && !(hasConflict && state.realtimeErrors)) {
        var next = findNextEmpty(r, c, 1);
        if (next) {
          state.selRow = next.r;
          state.selCol = next.c;
        }
      }

      patchUI();
      if (fromKeyboard) focusActiveCell();

      sendAction(targetId, "SET_CELL", {
        row: r + 1,
        col: c + 1,
        value: val,
        elapsedSec: state.elapsedSec,
        errors: state.errors,
        player: state.player
      });
    }

    function newGame(level) {
      var lv = getLevelMeta(level || state.level);
      state.level = lv.id;
      state.levelName = lv.name;
      state.maxHints = lv.maxHints;
      state.hintsUsed = 0;
      state.realtimeErrors = lv.realtimeErrors;
      state.showConflictsNow = false;
      state.notes = {};
      state.hints = {};
      state.undoStack = [];
      state.errors = 0;
      state.lockedDigit = 0;
      state.elapsedSec = 0;
      state.solved = false;

      sendAction(targetId, "NEW_GAME", { level: lv.id }).then(function (res) {
        if (!applyServerState(res, false)) {
          var gen = generateLocalPuzzle(lv.id);
          state.board = gen.board;
          state.fixed = gen.fixed;
          state.solution = gen.solution;
          state.levelName = gen.levelName;
          state.maxHints = gen.maxHints;
          state.realtimeErrors = gen.realtimeErrors;
          state.statusText = "Nivel " + gen.levelName + " iniciado. Digite 1-9 ou use Tab/Setas.";
          state.statusKind = "";
        }
        selectFirstEmpty(true);
        patchUI();
        startClock();
      });
    }

    function saveGame() {
      sendAction(targetId, "SAVE", {
        board: state.board,
        elapsedSec: state.elapsedSec,
        errors: state.errors,
        hintsUsed: state.hintsUsed,
        player: state.player
      }).then(function (res) {
        if (!applyServerState(res, true)) {
          try {
            root.localStorage && root.localStorage.setItem("fwwebex_sudoku_save", JSON.stringify({
              level: state.level,
              levelName: state.levelName,
              maxHints: state.maxHints,
              hintsUsed: state.hintsUsed,
              realtimeErrors: state.realtimeErrors,
              board: state.board,
              fixed: state.fixed,
              solution: state.solution,
              errors: state.errors,
              elapsedSec: state.elapsedSec,
              player: state.player
            }));
            state.statusText = "Partida salva localmente no navegador.";
            state.statusKind = "";
          } catch (e) {
            state.statusText = "Nao foi possivel salvar a partida.";
            state.statusKind = "warn";
          }
          patchUI();
        }
      });
    }

    function loadGame() {
      sendAction(targetId, "LOAD", {}).then(function (res) {
        if (!applyServerState(res, false)) {
          try {
            var raw = root.localStorage && root.localStorage.getItem("fwwebex_sudoku_save");
            if (raw) {
              var saved = JSON.parse(raw);
              if (Array.isArray(saved.board) && saved.board.length === 9) {
                state.level = saved.level || 1;
                state.levelName = saved.levelName || getLevelMeta(state.level).name;
                state.maxHints = typeof saved.maxHints === "number" ? saved.maxHints : getLevelMeta(state.level).maxHints;
                state.hintsUsed = saved.hintsUsed || 0;
                state.realtimeErrors = typeof saved.realtimeErrors === "boolean" ? saved.realtimeErrors : true;
                state.board = saved.board;
                if (Array.isArray(saved.fixed) && saved.fixed.length === 9) state.fixed = saved.fixed;
                if (Array.isArray(saved.solution) && saved.solution.length === 9) state.solution = saved.solution;
                state.errors = saved.errors || 0;
                state.elapsedSec = saved.elapsedSec || 0;
                if (typeof saved.player === "string" && saved.player.trim()) state.player = saved.player.trim();
                state.notes = {};
                state.hints = {};
                state.undoStack = [];
                state.solved = isSolved(state.board);
                state.statusText = "Partida restaurada do navegador.";
                state.statusKind = "";
                selectFirstEmpty(false);
                patchUI();
                startClock();
                return;
              }
            }
          } catch (e) {}
          state.statusText = (res && res.message) ? res.message : "Nenhuma partida salva encontrada.";
          state.statusKind = "warn";
          patchUI();
        } else {
          state.notes = {};
          state.hints = {};
          state.undoStack = [];
          selectFirstEmpty(false);
          patchUI();
          startClock();
        }
      });
    }

    function recordTop10() {
      var entry = {
        player: state.player || "Jogador",
        level: state.level,
        levelName: state.levelName,
        errors: state.errors,
        hintsUsed: state.hintsUsed,
        time: formatTime(state.elapsedSec),
        elapsedSec: state.elapsedSec
      };
      sendAction(targetId, "SAVE_TOP10", entry).then(function (res) {
        if (!applyServerState(res, true)) {
          state.top10.push(Object.assign({ plays: 1 }, entry));
          state.top10.sort(function (a, b) { return (a.elapsedSec - b.elapsedSec) || (a.errors - b.errors); });
          state.top10 = state.top10.slice(0, 10);
          state.statusText = "Pontuacao registrada no Top 10.";
          state.statusKind = "win";
          patchUI();
        }
      });
    }

    function clearTop10() {
      var targetPlayer = state.player || "Jogador";
      sendAction(targetId, "CLEAR_TOP10", { player: targetPlayer }).then(function (res) {
        if (!applyServerState(res, true)) {
          var upperTarget = String(targetPlayer).trim().toUpperCase();
          state.top10 = state.top10.filter(function (item) {
            return String(item.player || "").trim().toUpperCase() !== upperTarget;
          });
          state.statusText = "Registro de " + upperTarget + " removido do Top 10.";
          state.statusKind = "";
          patchUI();
        }
      });
    }

    function checkBoard() {
      state.showConflictsNow = true;
      sendAction(targetId, "CHECK", { board: state.board, elapsedSec: state.elapsedSec }).then(function (res) {
        if (!applyServerState(res, true)) {
          var conflicts = findConflicts(state.board);
          var count = Object.keys(conflicts).length;
          if (isSolved(state.board)) {
            state.solved = true;
            stopClock();
            state.statusText = "Tabuleiro 100% correto e completo!";
            state.statusKind = "win";
          } else if (count > 0) {
            state.statusText = "Foram encontrados " + count + " conflito(s) destacados em vermelho.";
            state.statusKind = "warn";
          } else {
            state.statusText = "Nenhum conflito ate o momento. Continue!";
            state.statusKind = "";
          }
          patchUI();
        }
      });
    }

    function requestHint() {
      if (state.solved) return;
      if (state.maxHints <= 0) {
        state.statusText = "Nivel " + state.levelName + " nao permite dicas (desafio puro).";
        state.statusKind = "warn";
        patchUI();
        return;
      }
      if (state.hintsUsed >= state.maxHints) {
        state.statusText = "Limite de " + state.maxHints + " dica(s) atingido neste nivel.";
        state.statusKind = "warn";
        patchUI();
        return;
      }
      sendAction(targetId, "HINT", {
        board: state.board,
        row: state.selRow + 1,
        col: state.selCol + 1
      }).then(function (res) {
        if (!applyServerState(res, false)) {
          var pickR = -1, pickC = -1;
          if (state.selRow >= 0 && state.selCol >= 0 && !state.fixed[state.selRow][state.selCol] && state.board[state.selRow][state.selCol] !== state.solution[state.selRow][state.selCol]) {
            pickR = state.selRow;
            pickC = state.selCol;
          } else {
            for (var r = 0; r < 9 && pickR < 0; r++) {
              for (var c = 0; c < 9; c++) {
                if (!state.fixed[r][c] && state.board[r][c] !== state.solution[r][c]) {
                  pickR = r;
                  pickC = c;
                  break;
                }
              }
            }
          }
          if (pickR >= 0) {
            state.board[pickR][pickC] = state.solution[pickR][pickC];
            state.hints[pickR + "," + pickC] = true;
            state.hintsUsed++;
            state.selRow = pickR;
            state.selCol = pickC;
            clearPeerNotes(pickR, pickC, state.board[pickR][pickC]);
            state.solved = isSolved(state.board);
            state.statusText = "Dica aplicada em L" + (pickR + 1) + "C" + (pickC + 1) + " = " + state.solution[pickR][pickC] + " (" + Math.max(0, state.maxHints - state.hintsUsed) + " restante(s)).";
            state.statusKind = state.solved ? "win" : "";
            if (state.solved) stopClock();
            patchUI();
          }
        }
        focusActiveCell();
      });
    }

    function solveBoard() {
      sendAction(targetId, "SOLVE", {}).then(function (res) {
        if (!applyServerState(res, false)) {
          state.board = state.solution.map(function (r) { return r.slice(); });
          state.solved = true;
          stopClock();
          state.statusText = "Tabuleiro resolvido pelo Solver.";
          state.statusKind = "win";
          patchUI();
        }
      });
    }

    function buildShell() {
      var cellsHtml = "";
      for (var r = 0; r < 9; r++) {
        for (var c = 0; c < 9; c++) {
          var cls = "fwwebex-sudoku-cell";
          if (c === 2 || c === 5) cls += " box-right";
          if (r === 2 || r === 5) cls += " box-bottom";
          cellsHtml +=
            '<button type="button" class="' + cls + '" data-sud-r="' + r + '" data-sud-c="' + c + '"' +
            ' tabindex="-1" aria-label="Linha ' + (r + 1) + " Coluna " + (c + 1) + '"></button>';
        }
      }

      var lvOpts = LEVELS.map(function (lv) {
        return '<option value="' + lv.id + '"' + (lv.id === state.level ? " selected" : "") + ">" + escHtml(lv.name + " (" + lv.desc + ")") + "</option>";
      }).join("");

      var numpadHtml = "";
      for (var d = 1; d <= 9; d++) {
        numpadHtml +=
          '<button type="button" class="btn btn-outline-info fwwebex-sudoku-numkey" data-sud-num="' + d + '">' +
            '<span class="fwwebex-sudoku-numkey-val">' + d + "</span>" +
            '<span class="fwwebex-sudoku-numkey-rem" data-sud-rem="' + d + '">9</span>' +
          "</button>";
      }

      el.innerHTML =
        '<div class="fwwebex-game-shell">' +
          '<div class="fwwebex-game-header">' +
            '<div class="fwwebex-game-brand">' +
              BRAND_SVG +
              '<div><h3 class="fwwebex-game-title">' + escHtml(cfg.title || "FWWebEx Sudoku") + "</h3>" +
              '<div class="fwwebex-game-subtitle">MVC 100% Web | Digitacao instantanea, 8 niveis, Save/Load e Ranking Top 10 DBFCDX</div></div>' +
            "</div>" +
            '<div class="fwwebex-game-stats">' +
              '<span class="fwwebex-game-pill">Nivel: <strong data-sud-lvname>' + escHtml(state.levelName) + "</strong></span>" +
              '<span class="fwwebex-game-pill">Faltam: <strong data-sud-left>0</strong></span>' +
              '<span class="fwwebex-game-pill">Dicas: <strong data-sud-hints>0</strong></span>' +
              '<span class="fwwebex-game-pill">Erros: <strong data-sud-errors>0</strong></span>' +
              '<span class="fwwebex-game-pill">Tempo: <strong data-sud-clock>' + formatTime(state.elapsedSec) + "</strong></span>" +
            "</div>" +
          "</div>" +
          '<div class="fwwebex-game-toolbar">' +
            '<select class="form-select form-select-sm" style="width:auto;" data-sud-level aria-label="Nivel de complexidade">' + lvOpts + "</select>" +
            '<button type="button" class="btn btn-sm btn-primary" data-sud-act="new">Novo Jogo</button>' +
            '<button type="button" class="btn btn-sm btn-outline-info" data-sud-act="save">Salvar</button>' +
            '<button type="button" class="btn btn-sm btn-outline-info" data-sud-act="load">Restaurar</button>' +
            '<button type="button" class="btn btn-sm btn-outline-info" data-sud-act="check">Verificar</button>' +
            '<button type="button" class="btn btn-sm btn-outline-success" data-sud-act="hint">Dica (H)</button>' +
            '<button type="button" class="btn btn-sm btn-outline-warning" data-sud-act="solve">Resolver</button>' +
            '<button type="button" class="btn btn-sm btn-outline-secondary" data-sud-act="undo" title="Desfazer (Ctrl+Z ou U)">Desfazer</button>' +
            '<button type="button" class="btn btn-sm btn-outline-secondary" data-sud-act="note" title="Alternar modo rascunho (N)">Rascunho: OFF</button>' +
            '<button type="button" class="btn btn-sm btn-info" data-sud-act="autoadv" title="Avancar automaticamente para proxima celula vazia ao digitar (F)">Auto-Avancar: ON</button>' +
            '<button type="button" class="btn btn-sm btn-outline-secondary" data-sud-act="toggleside" title="Ocultar ou mostrar painel lateral para priorizar o jogo (P)">Ocultar Painel</button>' +
            '<button type="button" class="btn btn-sm btn-success" data-sud-act="top10" style="display:none;">Registrar Top 10</button>' +
          "</div>" +
          '<div class="fwwebex-sudoku-layout" data-sud-layout>' +
            '<div class="fwwebex-sudoku-board" role="grid" aria-label="Tabuleiro Sudoku 9x9" data-sud-board>' + cellsHtml + "</div>" +
            '<div class="fwwebex-g15-sidecard">' +
              '<div class="d-flex align-items-center justify-content-between mb-2">' +
                '<h6 class="mb-0">Teclado Rapido</h6>' +
                '<button type="button" class="btn btn-sm btn-outline-secondary py-0 px-2" data-sud-act="lockdigit" title="Clique em um numero e depois clique nas celulas para preencher com 1 clique">Pincel: OFF</button>' +
              "</div>" +
              '<div class="fwwebex-sudoku-numpad">' + numpadHtml + "</div>" +
              '<button type="button" class="btn btn-sm btn-outline-danger w-100 mt-2" data-sud-num="0">Limpar Celula (Del / 0)</button>' +
              '<div class="small text-muted mt-2" style="line-height:1.4;">' +
                "<strong>Atalhos:</strong> 1-9/Numpad digita | Tab/Enter prox. vazia | Setas/WASD navega | Del limpa | Ctrl+Z desfaz | N rascunho | F auto-avancar | H dica" +
              "</div>" +
              '<div class="mt-3 pt-2" style="border-top:1px solid rgba(148,163,184,.2);">' +
                '<div class="mb-2"><label class="form-label small mb-1">Jogador</label>' +
                '<input type="text" class="form-control form-control-sm" data-sud-player value="' + escHtml(state.player) + '" maxlength="80"></div>' +
                '<div class="d-flex align-items-center justify-content-between mt-2 mb-1">' +
                  '<h6 class="mb-0">Ranking Top 10</h6>' +
                  '<button type="button" class="btn btn-sm btn-outline-danger py-0 px-2" data-sud-act="clear_top10" title="Remove o registro do jogador informado na tabela SUDOKU">Limpar</button>' +
                "</div>" +
                '<table class="fwwebex-game-table"><thead><tr><th>#</th><th>Jogador</th><th>Nivel</th><th class="text-end">Jogos</th><th class="text-end">Erros</th><th class="text-end">Tempo</th></tr></thead><tbody data-sud-top10></tbody></table>' +
              "</div>" +
            "</div>" +
          "</div>" +
          '<div class="fwwebex-game-status" data-sud-status>' + escHtml(state.statusText) + "</div>" +
        "</div>";

      cellEls = [];
      var foundCells = el.querySelectorAll("[data-sud-r]");
      for (var i = 0; i < foundCells.length; i++) {
        (function (btn) {
          var r = parseInt(btn.getAttribute("data-sud-r"), 10);
          var c = parseInt(btn.getAttribute("data-sud-c"), 10);
          cellEls[r * 9 + c] = btn;
          btn.addEventListener("click", function () {
            state.selRow = r;
            state.selCol = c;
            if (state.lockedDigit >= 1 && state.lockedDigit <= 9 && !state.fixed[r][c]) {
              setCellValue(r, c, state.lockedDigit, false);
            } else {
              patchUI();
            }
            focusActiveCell();
          });
        })(foundCells[i]);
      }

      numBtns = {};
      el.querySelectorAll("[data-sud-num]").forEach(function (btn) {
        var digit = parseInt(btn.getAttribute("data-sud-num"), 10);
        numBtns[digit] = btn;
        btn.addEventListener("click", function () {
          if (digit >= 1 && digit <= 9 && state.lockedDigit > 0) {
            state.lockedDigit = state.lockedDigit === digit ? 0 : digit;
            state.statusText = state.lockedDigit > 0 ? ("Modo Pincel ativo: clique nas celulas vazias para preencher " + state.lockedDigit + ".") : "Modo Pincel desativado.";
            state.statusKind = "";
            patchUI();
            return;
          }
          setCellValue(state.selRow, state.selCol, digit, false);
          focusActiveCell();
        });
        if (digit >= 1 && digit <= 9) {
          btn.addEventListener("dblclick", function () {
            state.lockedDigit = state.lockedDigit === digit ? 0 : digit;
            state.statusText = state.lockedDigit > 0 ? ("Modo Pincel ativo para o numero " + digit + " (1 clique por celula).") : "Modo Pincel desativado.";
            state.statusKind = "";
            patchUI();
          });
        }
      });

      uiRefs.levelSel = el.querySelector("[data-sud-level]");
      uiRefs.lvName = el.querySelector("[data-sud-lvname]");
      uiRefs.left = el.querySelector("[data-sud-left]");
      uiRefs.hints = el.querySelector("[data-sud-hints]");
      uiRefs.errors = el.querySelector("[data-sud-errors]");
      uiRefs.clock = el.querySelector("[data-sud-clock]");
      uiRefs.status = el.querySelector("[data-sud-status]");
      uiRefs.noteBtn = el.querySelector('[data-sud-act="note"]');
      uiRefs.autoAdvBtn = el.querySelector('[data-sud-act="autoadv"]');
      uiRefs.undoBtn = el.querySelector('[data-sud-act="undo"]');
      uiRefs.hintBtn = el.querySelector('[data-sud-act="hint"]');
      uiRefs.lockBtn = el.querySelector('[data-sud-act="lockdigit"]');
      uiRefs.top10Btn = el.querySelector('[data-sud-act="top10"]');
      uiRefs.sideBtn = el.querySelector('[data-sud-act="toggleside"]');
      uiRefs.layout = el.querySelector("[data-sud-layout]");
      uiRefs.playerInput = el.querySelector("[data-sud-player]");
      uiRefs.top10Body = el.querySelector("[data-sud-top10]");

      if (uiRefs.levelSel) {
        uiRefs.levelSel.addEventListener("change", function () {
          newGame(parseInt(uiRefs.levelSel.value, 10));
        });
      }

      if (uiRefs.playerInput) {
        uiRefs.playerInput.addEventListener("input", function () {
          state.player = uiRefs.playerInput.value || "Jogador";
        });
      }

      el.querySelectorAll("[data-sud-act]").forEach(function (btn) {
        btn.addEventListener("click", function () {
          var act = btn.getAttribute("data-sud-act");
          if (act === "new") newGame(state.level);
          else if (act === "save") saveGame();
          else if (act === "load") loadGame();
          else if (act === "check") checkBoard();
          else if (act === "hint") requestHint();
          else if (act === "solve") solveBoard();
          else if (act === "undo") undoMove();
          else if (act === "top10") recordTop10();
          else if (act === "clear_top10") clearTop10();
          else if (act === "note") {
            state.noteMode = !state.noteMode;
            patchUI();
            focusActiveCell();
          } else if (act === "autoadv") {
            state.autoAdvance = !state.autoAdvance;
            patchUI();
            focusActiveCell();
          } else if (act === "toggleside") {
            state.hideSide = !state.hideSide;
            try { root.localStorage && root.localStorage.setItem("fwwebex_sudoku_hide_side", state.hideSide ? "1" : "0"); } catch (e) {}
            patchUI();
            focusActiveCell();
          } else if (act === "lockdigit") {
            if (state.lockedDigit > 0) {
              state.lockedDigit = 0;
              state.statusText = "Modo Pincel desativado.";
            } else {
              var curVal = state.selRow >= 0 && state.selCol >= 0 ? state.board[state.selRow][state.selCol] : 0;
              state.lockedDigit = curVal >= 1 && curVal <= 9 ? curVal : 1;
              state.statusText = "Modo Pincel ativo: selecione um digito (1-9) e clique nas celulas vazias.";
            }
            state.statusKind = "";
            patchUI();
          }
        });
      });

      domBuilt = true;
    }

    function patchUI() {
      if (!domBuilt) buildShell();

      var showErr = state.realtimeErrors || state.showConflictsNow;
      var conflicts = showErr ? findConflicts(state.board) : {};
      var selVal = state.selRow >= 0 && state.selCol >= 0 ? state.board[state.selRow][state.selCol] : 0;
      var highlightDigit = state.lockedDigit > 0 ? state.lockedDigit : selVal;

      var digitCounts = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
      var emptyCount = 0;

      for (var r = 0; r < 9; r++) {
        for (var c = 0; c < 9; c++) {
          var v = state.board[r][c];
          if (v >= 1 && v <= 9) digitCounts[v]++;
          else emptyCount++;

          var btn = cellEls[r * 9 + c];
          if (!btn) continue;

          var k = r + "," + c;
          var cls = "fwwebex-sudoku-cell";
          if (c === 2 || c === 5) cls += " box-right";
          if (r === 2 || r === 5) cls += " box-bottom";
          if (state.fixed[r][c]) cls += " is-fixed";
          else if (v > 0) cls += " is-user";
          if (state.selRow === r && state.selCol === c) cls += " is-selected";
          else if (state.selRow >= 0 && (state.selRow === r || state.selCol === c || (Math.floor(state.selRow / 3) === Math.floor(r / 3) && Math.floor(state.selCol / 3) === Math.floor(c / 3)))) {
            cls += " is-peer";
          }
          if (highlightDigit > 0 && v === highlightDigit && !(state.selRow === r && state.selCol === c)) {
            cls += " is-same-num";
          }
          if (conflicts[k]) cls += " is-error";
          if (state.hints[k]) cls += " is-hint";

          btn.className = cls;
          btn.setAttribute("tabindex", state.selRow === r && state.selCol === c ? "0" : "-1");

          if (v > 0) {
            if (btn.textContent !== String(v) || btn.childElementCount > 0) {
              btn.textContent = String(v);
            }
          } else if (state.notes[k] && Object.keys(state.notes[k]).some(function (n) { return state.notes[k][n]; })) {
            var nHtml = '<div class="fwwebex-sudoku-notes">';
            for (var n = 1; n <= 9; n++) nHtml += "<span>" + (state.notes[k][n] ? n : "") + "</span>";
            nHtml += "</div>";
            btn.innerHTML = nHtml;
          } else if (btn.textContent !== "" || btn.childElementCount > 0) {
            btn.textContent = "";
          }
        }
      }

      for (var d = 1; d <= 9; d++) {
        var nb = numBtns[d];
        if (!nb) continue;
        var rem = Math.max(0, 9 - digitCounts[d]);
        var remEl = nb.querySelector("[data-sud-rem]");
        if (remEl) remEl.textContent = String(rem);
        nb.classList.toggle("is-complete", rem === 0);
        nb.classList.toggle("is-locked", state.lockedDigit === d);
      }

      if (uiRefs.levelSel && String(uiRefs.levelSel.value) !== String(state.level)) {
        uiRefs.levelSel.value = String(state.level);
      }
      if (uiRefs.lvName) uiRefs.lvName.textContent = state.levelName;
      if (uiRefs.left) uiRefs.left.textContent = emptyCount + "/81";
      if (uiRefs.hints) {
        uiRefs.hints.textContent = state.maxHints > 0 ? (Math.max(0, state.maxHints - state.hintsUsed) + "/" + state.maxHints) : "0 (Puro)";
      }
      if (uiRefs.errors) uiRefs.errors.textContent = String(state.errors);
      if (uiRefs.clock) uiRefs.clock.textContent = formatTime(state.elapsedSec);

      if (uiRefs.noteBtn) {
        uiRefs.noteBtn.className = "btn btn-sm " + (state.noteMode ? "btn-info" : "btn-outline-secondary");
        uiRefs.noteBtn.textContent = "Rascunho: " + (state.noteMode ? "ON" : "OFF");
      }
      if (uiRefs.autoAdvBtn) {
        uiRefs.autoAdvBtn.className = "btn btn-sm " + (state.autoAdvance ? "btn-info" : "btn-outline-secondary");
        uiRefs.autoAdvBtn.textContent = "Auto-Avancar: " + (state.autoAdvance ? "ON" : "OFF");
      }
      if (uiRefs.undoBtn) {
        uiRefs.undoBtn.disabled = state.undoStack.length === 0 || state.solved;
      }
      if (uiRefs.hintBtn) {
        uiRefs.hintBtn.disabled = state.solved || state.maxHints <= 0 || state.hintsUsed >= state.maxHints;
      }
      if (uiRefs.lockBtn) {
        uiRefs.lockBtn.className = "btn btn-sm py-0 px-2 " + (state.lockedDigit > 0 ? "btn-warning" : "btn-outline-secondary");
        uiRefs.lockBtn.textContent = state.lockedDigit > 0 ? ("Pincel: " + state.lockedDigit) : "Pincel: OFF";
      }
      if (uiRefs.layout) {
        uiRefs.layout.className = "fwwebex-sudoku-layout" + (state.hideSide ? " is-side-hidden" : "");
      }
      if (uiRefs.sideBtn) {
        uiRefs.sideBtn.className = "btn btn-sm " + (state.hideSide ? "btn-info" : "btn-outline-secondary");
        uiRefs.sideBtn.textContent = state.hideSide ? "Mostrar Painel" : "Ocultar Painel";
      }
      if (uiRefs.top10Btn) {
        uiRefs.top10Btn.style.display = state.solved ? "" : "none";
      }
      if (uiRefs.playerInput && root.document && root.document.activeElement !== uiRefs.playerInput && uiRefs.playerInput.value !== state.player) {
        uiRefs.playerInput.value = state.player;
      }
      if (uiRefs.top10Body) {
        var topRows = "";
        if (state.top10.length === 0) {
          topRows = '<tr><td colspan="6" class="text-muted text-center py-2">Sem registros ainda</td></tr>';
        } else {
          for (var t = 0; t < state.top10.length; t++) {
            var row = state.top10[t];
            var plays = typeof row.plays === "number" ? row.plays : 1;
            var errs = typeof row.errors === "number" ? row.errors : 0;
            topRows +=
              "<tr><td>#" + (t + 1) + "</td><td>" + escHtml(row.player || "Jogador") +
              "</td><td>" + escHtml(row.levelName || getLevelMeta(row.level).name) +
              '</td><td class="text-end">' + escHtml(plays) +
              '</td><td class="text-end">' + escHtml(errs) +
              '</td><td class="text-end">' + escHtml(row.time || formatTime(row.elapsedSec)) + "</td></tr>";
          }
        }
        uiRefs.top10Body.innerHTML = topRows;
      }
      if (uiRefs.status) {
        var statusCls = state.statusKind === "win" ? " is-win" : (state.statusKind === "warn" ? " is-warn" : "");
        uiRefs.status.className = "fwwebex-game-status" + statusCls;
        uiRefs.status.textContent = state.statusText;
      }
    }

    function onKeyDown(ev) {
      if (!isHostVisible() || state.solved) return;
      if (ev.target && /INPUT|TEXTAREA|SELECT/i.test(ev.target.tagName)) return;

      if ((ev.ctrlKey || ev.metaKey) && (ev.key === "z" || ev.key === "Z")) {
        ev.preventDefault();
        undoMove();
        return;
      }
      if (ev.ctrlKey || ev.metaKey || ev.altKey) return;

      var digit = extractDigitFromKey(ev);
      if (digit >= 1 && digit <= 9) {
        ev.preventDefault();
        setCellValue(state.selRow, state.selCol, digit, true);
        return;
      }

      if (ev.key === "0" || ev.code === "Numpad0" || ev.key === "Backspace" || ev.key === "Delete" || ev.key === " ") {
        ev.preventDefault();
        setCellValue(state.selRow, state.selCol, 0, true);
        return;
      }

      if (ev.key === "Tab" || ev.key === "Enter") {
        ev.preventDefault();
        var nextEmpty = findNextEmpty(state.selRow, state.selCol, ev.shiftKey ? -1 : 1);
        if (nextEmpty) {
          state.selRow = nextEmpty.r;
          state.selCol = nextEmpty.c;
          patchUI();
          focusActiveCell();
        }
        return;
      }

      var kLower = String(ev.key || "").toLowerCase();
      if (ev.key === "ArrowUp" || kLower === "w") {
        ev.preventDefault();
        state.selRow = state.selRow < 0 ? 0 : (state.selRow + 8) % 9;
        if (state.selCol < 0) state.selCol = 0;
        patchUI();
        focusActiveCell();
      } else if (ev.key === "ArrowDown" || kLower === "s") {
        ev.preventDefault();
        state.selRow = state.selRow < 0 ? 0 : (state.selRow + 1) % 9;
        if (state.selCol < 0) state.selCol = 0;
        patchUI();
        focusActiveCell();
      } else if (ev.key === "ArrowLeft" || kLower === "a") {
        ev.preventDefault();
        state.selCol = state.selCol < 0 ? 0 : (state.selCol + 8) % 9;
        if (state.selRow < 0) state.selRow = 0;
        patchUI();
        focusActiveCell();
      } else if (ev.key === "ArrowRight" || kLower === "d") {
        ev.preventDefault();
        state.selCol = state.selCol < 0 ? 0 : (state.selCol + 1) % 9;
        if (state.selRow < 0) state.selRow = 0;
        patchUI();
        focusActiveCell();
      } else if (kLower === "n") {
        ev.preventDefault();
        state.noteMode = !state.noteMode;
        patchUI();
      } else if (kLower === "f") {
        ev.preventDefault();
        state.autoAdvance = !state.autoAdvance;
        patchUI();
      } else if (kLower === "u") {
        ev.preventDefault();
        undoMove();
      } else if (kLower === "h") {
        ev.preventDefault();
        requestHint();
      } else if (kLower === "p") {
        ev.preventDefault();
        state.hideSide = !state.hideSide;
        try { root.localStorage && root.localStorage.setItem("fwwebex_sudoku_hide_side", state.hideSide ? "1" : "0"); } catch (e) {}
        patchUI();
      }
    }

    if (root.document && typeof root.document.addEventListener === "function") {
      root.document.addEventListener("keydown", onKeyDown);
    }

    selectFirstEmpty(false);
    buildShell();
    patchUI();
    startClock();

    var api = {
      getState: function () { return Object.assign({}, state, { board: state.board.map(function (r) { return r.slice(); }) }); },
      setCellValue: setCellValue,
      newGame: newGame,
      saveGame: saveGame,
      loadGame: loadGame,
      recordTop10: recordTop10,
      clearTop10: clearTop10,
      checkBoard: checkBoard,
      requestHint: requestHint,
      solveBoard: solveBoard,
      undoMove: undoMove,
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

  FW.Sudoku = {
    mount: mount,
    LEVELS: LEVELS,
    generateLocalPuzzle: generateLocalPuzzle,
    findConflicts: findConflicts,
    isSolved: isSolved,
    getInstance: function (id) { return _instances[id] || null; }
  };
})(typeof window !== "undefined" ? window : globalThis);
