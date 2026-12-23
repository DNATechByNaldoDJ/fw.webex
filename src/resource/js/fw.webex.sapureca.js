/*
  FWWebEx.SapuReca - Classic SapuReCa Frog Leap 100% Web MVC View Runtime
  Authentic 635x497 swamp stage matching original 2011 AdvPL / TLPP coordinates,
  original character names (Grobe, Grube, Grebe, Frida, Froda, Fruda, Frog, Freg, flyAlone),
  frame-0 jump GIF playback (j1 & j2), continuous ambient pond animations,
  and FWWebEx.TWebChannel MVC bridge.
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

  var CANVAS_W = 635;
  var CANVAS_H = 497;
  var JUMP_DURATION_MS = 580;

  var INITIAL_BOARD = ["S", "S", "S", "", "R", "R", "R"];
  var INITIAL_NAMES = ["Grobe", "Grube", "Grebe", "", "Frida", "Froda", "Fruda"];
  var TARGET_BOARD = ["R", "R", "R", "", "S", "S", "S"];

  function pctX(px) {
    return ((px / CANVAS_W) * 100).toFixed(4) + "%";
  }

  function pctY(px) {
    return ((px / CANVAS_H) * 100).toFixed(4) + "%";
  }

  function boxStyle(left, top, width, height) {
    return (
      "left:" + pctX(left) +
      ";top:" + pctY(top) +
      ";width:" + pctX(width) +
      ";height:" + pctY(height) + ";"
    );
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
    var mm = Math.floor(s / 60);
    var ss = s % 60;
    return (mm < 10 ? "0" : "") + mm + ":" + (ss < 10 ? "0" : "") + ss;
  }

  function getTargetIndex(board, idx) {
    if (!Array.isArray(board) || idx < 0 || idx >= 7) return -1;
    var frog = board[idx];
    if (frog === "S") {
      if (idx + 1 < 7 && board[idx + 1] === "") return idx + 1;
      if (idx + 2 < 7 && board[idx + 2] === "" && board[idx + 1] !== "") return idx + 2;
    } else if (frog === "R") {
      if (idx - 1 >= 0 && board[idx - 1] === "") return idx - 1;
      if (idx - 2 >= 0 && board[idx - 2] === "" && board[idx - 1] !== "") return idx - 2;
    }
    return -1;
  }

  function isSolved(board) {
    if (!Array.isArray(board) || board.length !== 7) return false;
    for (var i = 0; i < 7; i++) {
      if (board[i] !== TARGET_BOARD[i]) return false;
    }
    return true;
  }

  function isStuck(board) {
    if (isSolved(board)) return false;
    for (var i = 0; i < 7; i++) {
      if (getTargetIndex(board, i) >= 0) return false;
    }
    return true;
  }

  function getFrogBox(frog, idx) {
    if (frog === "S") {
      return { left: 15 + idx * 88, top: 315, width: 83, height: 72 };
    }
    return { left: 537 - (6 - idx) * 88, top: 315, width: 85, height: 79 };
  }

  function getJumpSpec(frog, fromIdx, toIdx, assets) {
    var dist = Math.abs(toIdx - fromIdx);
    if (frog === "S") {
      if (dist === 2 && assets.sapu_jump2) {
        return {
          key: "sapu_jump2",
          src: assets.sapu_jump2,
          left: 15 + fromIdx * 88,
          top: 247,
          width: 270,
          height: 150
        };
      }
      if (assets.sapu_jump) {
        return {
          key: "sapu_jump",
          src: assets.sapu_jump,
          left: 13 + fromIdx * 88,
          top: 291,
          width: 190,
          height: 100
        };
      }
    } else if (frog === "R") {
      if (dist === 2 && assets.reca_jump2) {
        return {
          key: "reca_jump2",
          src: assets.reca_jump2,
          left: 355 - (6 - fromIdx) * 88,
          top: 241,
          width: 265,
          height: 150
        };
      }
      if (assets.reca_jump) {
        return {
          key: "reca_jump",
          src: assets.reca_jump,
          left: 441 - (6 - fromIdx) * 88,
          top: 300,
          width: 180,
          height: 90
        };
      }
    }
    return null;
  }

  function dataUriToBytes(uri) {
    try {
      var comma = String(uri || "").indexOf(",");
      if (comma < 0 || typeof root.atob !== "function" || typeof Uint8Array === "undefined") return null;
      var bin = root.atob(uri.slice(comma + 1));
      var len = bin.length;
      var arr = new Uint8Array(len);
      for (var i = 0; i < len; i++) arr[i] = bin.charCodeAt(i);
      return arr;
    } catch (e) {
      return null;
    }
  }

  function playSynthTone(kind) {
    try {
      var AC = root.AudioContext || root.webkitAudioContext;
      if (!AC) return;
      var ctx = new AC();
      var osc = ctx.createOscillator();
      var gain = ctx.createGain();
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.type = kind === "win" ? "triangle" : "sine";
      osc.frequency.setValueAtTime(kind === "win" ? 523 : 260, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(kind === "win" ? 880 : 420, ctx.currentTime + 0.14);
      gain.gain.setValueAtTime(0.12, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.22);
      osc.start();
      osc.stop(ctx.currentTime + 0.23);
    } catch (e) {}
  }

  function sendAction(targetId, op, payload) {
    return new Promise(function (resolve) {
      var bridge = FW.TWebChannel;
      var reqId = "sapu_" + (++_reqSeq) + "_" + Date.now();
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
        if (String(codeType || "").toUpperCase() !== "FWWEBEX_SAPURECA_RESULT") return;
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
        bridge.send("FWWEBEX_SAPURECA_ACTION", JSON.stringify(req));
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
    var targetId = cfg.targetId || el.id || "fwwebex_sapureca";
    var assets = cfg.assets || {};

    var gifBytesCache = {};
    var activeBlobUrl = null;
    var jumpTimer = null;
    var landTimer = null;
    var bgAudio = null;
    var timerHandle = null;

    var state = {
      board: Array.isArray(cfg.board) && cfg.board.length === 7 ? cfg.board.slice() : INITIAL_BOARD.slice(),
      names: Array.isArray(cfg.names) && cfg.names.length === 7 ? cfg.names.slice() : INITIAL_NAMES.slice(),
      history: [],
      moves: parseInt(cfg.moves, 10) || 0,
      elapsedSec: parseInt(cfg.elapsedSec, 10) || 0,
      solved: !!cfg.solved,
      stuck: false,
      muted: false,
      showHelp: (parseInt(cfg.moves, 10) || 0) === 0 && !cfg.solved,
      activeJump: null,
      landingIdx: -1,
      statusText: "Mova Grobe, Grube e Grebe para a direita e Frida, Froda e Fruda para a esquerda. Clique neles para saltar!",
      statusKind: ""
    };

    function revokeActiveBlob() {
      if (activeBlobUrl) {
        try {
          if (root.URL && typeof root.URL.revokeObjectURL === "function") {
            root.URL.revokeObjectURL(activeBlobUrl);
          }
        } catch (e) {}
        activeBlobUrl = null;
      }
    }

    var jumpPlaySeq = 0;

    function createFreshGifUrl(key, dataUri) {
      if (!dataUri) return "";
      jumpPlaySeq++;
      var marker = ";base64,";
      var pos = String(dataUri).indexOf(marker);
      if (pos > 0) {
        return dataUri.slice(0, pos) + ";j=" + jumpPlaySeq + dataUri.slice(pos);
      }
      return dataUri;
    }

    function clearJumpTimers() {
      if (jumpTimer) {
        clearTimeout(jumpTimer);
        jumpTimer = null;
      }
      if (landTimer) {
        clearTimeout(landTimer);
        landTimer = null;
      }
      revokeActiveBlob();
      state.activeJump = null;
      state.landingIdx = -1;
    }

    var bgWasPlaying = false;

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

    function ensureBgAudio() {
      if (state.muted || state.solved || !isHostVisible() || !assets.sapos || typeof root.Audio !== "function") return;
      try {
        if (!bgAudio) {
          bgAudio = new root.Audio(assets.sapos);
          bgAudio.loop = true;
          bgAudio.volume = 0.22;
        }
        if (bgAudio.paused) {
          var p = bgAudio.play();
          if (p && typeof p.catch === "function") p.catch(function () {});
        }
      } catch (e) {}
    }

    function stopBgAudio() {
      if (bgAudio) {
        try {
          bgAudio.pause();
          bgAudio.currentTime = 0;
        } catch (e) {}
      }
    }

    function playSound(name) {
      if (state.muted || !isHostVisible()) return;
      var src = assets[name];
      if (src && typeof root.Audio === "function") {
        try {
          var a = new root.Audio(src);
          a.volume = name === "aplausos" ? 0.65 : 0.55;
          var p = a.play();
          if (p && typeof p.catch === "function") p.catch(function () {});
          return;
        } catch (e) {}
      }
      playSynthTone(name === "aplausos" ? "win" : "jump");
    }

    function syncTabVisibility() {
      if (!isHostVisible()) {
        if (bgAudio && !bgAudio.paused) {
          bgWasPlaying = true;
          stopBgAudio();
        }
        return;
      }
      if (bgWasPlaying && !state.muted && !state.solved) {
        bgWasPlaying = false;
        ensureBgAudio();
      }
    }

    function startClock() {
      stopClock();
      if (state.solved) return;
      timerHandle = setInterval(function () {
        if (!isHostVisible()) {
          syncTabVisibility();
          return;
        }
        if (!state.solved) {
          state.elapsedSec++;
          var clk = el.querySelector("[data-sapu-clock]");
          if (clk) clk.textContent = formatTime(state.elapsedSec);
        }
      }, 1000);
    }

    function stopClock() {
      if (timerHandle) {
        clearInterval(timerHandle);
        timerHandle = null;
      }
    }

    function updateShellChrome() {
      var mv = el.querySelector("[data-sapu-moves]");
      if (mv) mv.textContent = String(state.moves);
      var clk = el.querySelector("[data-sapu-clock]");
      if (clk) clk.textContent = formatTime(state.elapsedSec);
      var undoBtn = el.querySelector('[data-sapu-act="undo"]');
      if (undoBtn) undoBtn.disabled = state.history.length === 0;
      var muteBtn = el.querySelector('[data-sapu-act="mute"]');
      if (muteBtn) muteBtn.textContent = state.muted ? "Som: Mudo" : "Som: Ativo";
      var st = el.querySelector("[data-sapu-status]");
      if (st) {
        st.className = "fwwebex-game-status" + (state.statusKind === "win" ? " is-win" : (state.statusKind === "warn" ? " is-warn" : ""));
        st.textContent = state.statusText;
      }
    }

    function renderDynamicLayer() {
      updateShellChrome();
      var layer = el.querySelector("[data-sapu-layer]");
      if (!layer) return;

      var html = "";

      for (var s = 0; s < 7; s++) {
        var hintLeft = 56 + s * 88;
        html +=
          '<span class="fwwebex-sapu-stone-hint" style="left:' + pctX(hintLeft) + ';top:' + pctY(390) + ';">' +
          (s + 1) +
          "</span>";
      }

      var hideIdx = state.activeJump ? state.activeJump.toIdx : -1;
      for (var i = 0; i < 7; i++) {
        var f = state.board[i];
        if (f !== "S" && f !== "R") continue;
        var box = getFrogBox(f, i);
        var movable = !state.solved && getTargetIndex(state.board, i) >= 0;
        var cls = "fwwebex-sapu-frog" +
          (movable ? " can-move" : "") +
          (hideIdx === i ? " is-hidden" : "") +
          (state.landingIdx === i ? " is-landing" : "") +
          (state.solved ? " is-victory" : "");
        var src = f === "S" ? assets.sapu_idle : assets.reca_idle;
        var frogName = state.names[i] || (f === "S" ? "Sapo" : "Perereca");
        var safeName = escHtml(frogName);
        var inner = src
          ? '<img src="' + src + '" alt="' + safeName + '">'
          : '<div class="fwwebex-sapu-fallback-frog ' + (f === "S" ? "is-s" : "is-r") + '">' + safeName + "</div>";
        html +=
          '<button type="button" class="' + cls + '" data-sapu-idx="' + i + '"' +
          ' style="' + boxStyle(box.left, box.top, box.width, box.height) + '"' +
          (movable ? "" : ' aria-disabled="true"') +
          ' title="' + safeName + '" aria-label="' + safeName + ' (pedra ' + (i + 1) + ')">' +
          inner +
          '<span class="fwwebex-sapu-nametag">' + safeName + "</span>" +
          "</button>";
      }

      if (state.activeJump && state.activeJump.url) {
        var aj = state.activeJump;
        html +=
          '<img class="fwwebex-sapu-jump-anim" src="' + aj.url + '" alt=""' +
          ' style="' + boxStyle(aj.left, aj.top, aj.width, aj.height) + '">';
      }

      if (state.solved && assets.parabens) {
        html +=
          '<div class="fwwebex-sapu-overlay-btn is-parabens" style="' + boxStyle(180, 100, 283, 72) + '">' +
          '<img src="' + assets.parabens + '" alt="Parabens">' +
          "</div>";
      } else if (state.showHelp && assets.instrucoes) {
        html +=
          '<button type="button" class="fwwebex-sapu-overlay-btn is-instrucoes" data-sapu-act="hide-help"' +
          ' style="' + boxStyle(180, 100, 293, 78) + '" title="Clique para ocultar instrucoes" aria-label="Instrucoes">' +
          '<img src="' + assets.instrucoes + '" alt="Instrucoes">' +
          "</button>";
      }

      if (state.moves > 0 && assets.reiniciar) {
        html +=
          '<button type="button" class="fwwebex-sapu-overlay-btn is-reiniciar" data-sapu-act="reset"' +
          ' style="' + boxStyle(205, 470, 230, 23) + '" title="Clique aqui para recomecar" aria-label="Reiniciar">' +
          '<img src="' + assets.reiniciar + '" alt="Clique aqui para recomecar">' +
          "</button>";
      }

      layer.innerHTML = html;

      layer.querySelectorAll("[data-sapu-idx]").forEach(function (btn) {
        btn.addEventListener("click", function () {
          moveFrog(parseInt(btn.getAttribute("data-sapu-idx"), 10));
        });
      });
      layer.querySelectorAll("[data-sapu-act]").forEach(function (btn) {
        btn.addEventListener("click", function () {
          var act = btn.getAttribute("data-sapu-act");
          if (act === "reset") resetGame();
          else if (act === "hide-help") { state.showHelp = false; renderDynamicLayer(); }
        });
      });
    }

    function renderInitialShell() {
      var bgStyle = assets.pantano
        ? ' style="background-image:url(\'' + assets.pantano + '\');"'
        : "";

      var ambientHtml =
        (assets.passaro
          ? '<img class="fwwebex-sapu-ambient is-bird" src="' + assets.passaro + '" alt="flyAlone" title="flyAlone" style="' + boxStyle(10, 10, 340, 88) + '">'
          : "") +
        (assets.sapo_dancando
          ? '<div class="fwwebex-sapu-ambient is-pond" title="Frog" style="' + boxStyle(65, 405, 85, 83) + '">' +
            '<img src="' + assets.sapo_dancando + '" alt="Frog"><span class="fwwebex-sapu-nametag">Frog</span></div>'
          : "") +
        (assets.sapoinseto
          ? '<div class="fwwebex-sapu-ambient is-pond" title="Freg" style="' + boxStyle(420, 405, 120, 72) + '">' +
            '<img src="' + assets.sapoinseto + '" alt="Freg"><span class="fwwebex-sapu-nametag">Freg</span></div>'
          : "");

      el.innerHTML =
        '<div class="fwwebex-game-shell">' +
          '<div class="fwwebex-game-header">' +
            '<div class="fwwebex-game-brand">' +
              BRAND_SVG +
              '<div><h3 class="fwwebex-game-title">' + escHtml(cfg.title || "FWWebEx SapuReCa") + "</h3>" +
              '<div class="fwwebex-game-subtitle">Quebra-cabeca classico de 2011 recriado em MVC 100% Web</div></div>' +
            "</div>" +
            '<div class="fwwebex-game-stats">' +
              '<span class="fwwebex-game-pill">Saltos: <strong data-sapu-moves>' + state.moves + "</strong></span>" +
              '<span class="fwwebex-game-pill">Tempo: <strong data-sapu-clock>' + formatTime(state.elapsedSec) + "</strong></span>" +
            "</div>" +
          "</div>" +
          '<div class="fwwebex-game-toolbar">' +
            '<button type="button" class="btn btn-sm btn-primary" data-sapu-act="reset">Reiniciar</button>' +
            '<button type="button" class="btn btn-sm btn-outline-warning" data-sapu-act="undo" disabled>Desfazer</button>' +
            '<button type="button" class="btn btn-sm btn-outline-secondary" data-sapu-act="mute">Som: Ativo</button>' +
            '<button type="button" class="btn btn-sm btn-outline-info" data-sapu-act="help">Instrucoes</button>' +
          "</div>" +
          '<div class="fwwebex-sapu-stage-wrap">' +
            '<div class="fwwebex-sapu-scene"' + bgStyle + ' role="group" aria-label="Cenario do Pantano SapuReCa">' +
              ambientHtml +
              '<div class="fwwebex-sapu-layer" data-sapu-layer></div>' +
            "</div>" +
          "</div>" +
          '<div class="fwwebex-game-status" data-sapu-status>' + escHtml(state.statusText) + "</div>" +
        "</div>";

      el.querySelectorAll(".fwwebex-game-toolbar [data-sapu-act]").forEach(function (btn) {
        btn.addEventListener("click", function () {
          var act = btn.getAttribute("data-sapu-act");
          if (act === "reset") resetGame();
          else if (act === "undo") undoMove();
          else if (act === "mute") {
            state.muted = !state.muted;
            if (state.muted) stopBgAudio();
            else ensureBgAudio();
            updateShellChrome();
          } else if (act === "help") {
            state.showHelp = !state.showHelp;
            renderDynamicLayer();
          }
        });
      });

      renderDynamicLayer();
    }

    function applyServerState(res) {
      if (!res || !res.ok) return false;
      if (Array.isArray(res.board) && res.board.length === 7) state.board = res.board.slice();
      if (Array.isArray(res.names) && res.names.length === 7) state.names = res.names.slice();
      if (typeof res.moves === "number") state.moves = res.moves;
      if (typeof res.elapsedSec === "number") state.elapsedSec = res.elapsedSec;
      if (typeof res.solved === "boolean") state.solved = res.solved;
      state.stuck = isStuck(state.board);
      if (res.message) state.statusText = res.message;
      state.statusKind = state.solved ? "win" : (state.stuck ? "warn" : "");
      if (state.solved) {
        stopClock();
        stopBgAudio();
      }
      if (!state.activeJump) {
        renderDynamicLayer();
      } else {
        updateShellChrome();
      }
      return true;
    }

    function moveFrog(idx) {
      if (state.solved) return false;
      var dst = getTargetIndex(state.board, idx);
      if (dst < 0) return false;

      clearJumpTimers();
      ensureBgAudio();

      var frog = state.board[idx];
      var frogName = state.names[idx] || (frog === "S" ? "Sapo" : "Perereca");
      var jumpSpec = getJumpSpec(frog, idx, dst, assets);

      state.history.push({ board: state.board.slice(), names: state.names.slice() });
      state.board[dst] = frog;
      state.board[idx] = "";
      state.names[dst] = frogName;
      state.names[idx] = "";
      state.moves++;
      state.showHelp = false;
      state.solved = isSolved(state.board);
      state.stuck = isStuck(state.board);

      if (state.solved) {
        stopClock();
        stopBgAudio();
        state.statusText = "Parabens! Grobe, Grube, Grebe, Frida, Froda e Fruda atravessaram em " + state.moves + " saltos (minimo: 15)!";
        state.statusKind = "win";
        playSound("sapo");
      } else if (state.stuck) {
        state.statusText = frogName + " travou o pantano! Use Desfazer ou Reiniciar.";
        state.statusKind = "warn";
        playSound("sapo");
      } else {
        state.statusText = frogName + " saltou da pedra " + (idx + 1) + " para a pedra " + (dst + 1) + ".";
        state.statusKind = "";
        playSound("sapo");
      }

      if (jumpSpec) {
        var freshUrl = createFreshGifUrl(jumpSpec.key, jumpSpec.src);
        state.activeJump = {
          toIdx: dst,
          url: freshUrl,
          left: jumpSpec.left,
          top: jumpSpec.top,
          width: jumpSpec.width,
          height: jumpSpec.height
        };
        renderDynamicLayer();
        jumpTimer = setTimeout(function () {
          jumpTimer = null;
          revokeActiveBlob();
          state.activeJump = null;
          state.landingIdx = dst;
          renderDynamicLayer();
          if (state.solved) {
            playSound("aplausos");
          }
          landTimer = setTimeout(function () {
            landTimer = null;
            state.landingIdx = -1;
            renderDynamicLayer();
          }, 260);
        }, JUMP_DURATION_MS);
      } else {
        renderDynamicLayer();
        if (state.solved) playSound("aplausos");
      }

      sendAction(targetId, "MOVE", { pos: idx + 1, elapsedSec: state.elapsedSec }).then(function (res) {
        applyServerState(res);
      });
      return true;
    }

    function undoMove() {
      if (state.history.length === 0) return;
      clearJumpTimers();
      var prev = state.history.pop();
      state.board = prev.board;
      state.names = prev.names;
      state.moves = Math.max(0, state.moves - 1);
      state.solved = false;
      state.stuck = isStuck(state.board);
      state.statusText = "Jogada desfeita.";
      state.statusKind = "";
      renderDynamicLayer();
      sendAction(targetId, "UNDO", {}).then(function (res) { applyServerState(res); });
    }

    function resetGame() {
      clearJumpTimers();
      sendAction(targetId, "NEW_GAME", {}).then(function (res) {
        state.history = [];
        state.showHelp = true;
        if (!applyServerState(res)) {
          state.board = INITIAL_BOARD.slice();
          state.names = INITIAL_NAMES.slice();
          state.moves = 0;
          state.elapsedSec = 0;
          state.solved = false;
          state.stuck = false;
          state.statusText = "Tabuleiro reiniciado: Grobe, Grube e Grebe contra Frida, Froda e Fruda!";
          state.statusKind = "";
          renderDynamicLayer();
        }
        startClock();
      });
    }

    function onKeyDown(ev) {
      if (!isHostVisible() || state.solved) return;
      if (ev.target && /INPUT|TEXTAREA|SELECT/i.test(ev.target.tagName)) return;
      if (ev.key >= "1" && ev.key <= "7") {
        moveFrog(parseInt(ev.key, 10) - 1);
      } else if ((ev.ctrlKey || ev.metaKey) && ev.key.toLowerCase() === "z") {
        ev.preventDefault();
        undoMove();
      }
    }

    function onTabSwitch() {
      syncTabVisibility();
      setTimeout(syncTabVisibility, 60);
    }

    if (root.document && typeof root.document.addEventListener === "function") {
      root.document.addEventListener("keydown", onKeyDown);
      root.document.addEventListener("visibilitychange", syncTabVisibility);
      root.document.addEventListener("shown.bs.tab", onTabSwitch);
      root.document.addEventListener("hidden.bs.tab", onTabSwitch);
      root.document.addEventListener("click", onTabSwitch);
    }

    renderInitialShell();
    startClock();

    var api = {
      getState: function () { return Object.assign({}, state, { board: state.board.slice(), names: state.names.slice() }); },
      moveFrog: moveFrog,
      undoMove: undoMove,
      resetGame: resetGame,
      destroy: function () {
        clearJumpTimers();
        stopClock();
        stopBgAudio();
        if (root.document && typeof root.document.removeEventListener === "function") {
          root.document.removeEventListener("keydown", onKeyDown);
          root.document.removeEventListener("visibilitychange", syncTabVisibility);
          root.document.removeEventListener("shown.bs.tab", onTabSwitch);
          root.document.removeEventListener("hidden.bs.tab", onTabSwitch);
          root.document.removeEventListener("click", onTabSwitch);
        }
      }
    };
    _instances[targetId] = api;
    return api;
  }

  FW.SapuReca = {
    mount: mount,
    getTargetIndex: getTargetIndex,
    isSolved: isSolved,
    isStuck: isStuck,
    getFrogBox: getFrogBox,
    getJumpSpec: getJumpSpec,
    getInstance: function (id) { return _instances[id] || null; }
  };
})(typeof window !== "undefined" ? window : globalThis);
