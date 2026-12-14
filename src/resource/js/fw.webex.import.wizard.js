/*
 * FWWebEx.ImportWizard & Reconciler - Fase 19
 * 4 Passos: (1) Origem (XLSX/CSV/XML/JSON/DBF/SQLite) -> (2) Mapeamento SX3 + StateStore
 *           -> (3) Conciliacao Visual (Diff Antes x Depois + Edicao Inline) -> (4) Dry-Run / Commit
 */
(function (global) {
    "use strict";

    var FWWebEx = global.FWWebEx = global.FWWebEx || {};
    if (FWWebEx.ImportWizard && FWWebEx.ImportWizard.__version === "19.1") {
        return;
    }

    var instances = {};

    function decodeEntities(v) {
        var s = String(v === undefined || v === null ? "" : v);
        if (s.indexOf("&") === -1) { return s; }
        var map = {
            "&bull;": "\u2022", "&mdash;": "\u2014", "&ndash;": "\u2013", "&amp;": "&",
            "&lt;": "<", "&gt;": ">", "&quot;": '"', "&#39;": "'", "&nbsp;": " ",
            "&aacute;": "\u00e1", "&agrave;": "\u00e0", "&atilde;": "\u00e3", "&acirc;": "\u00e2",
            "&eacute;": "\u00e9", "&ecirc;": "\u00ea", "&iacute;": "\u00ed", "&oacute;": "\u00f3",
            "&otilde;": "\u00f5", "&ocirc;": "\u00f4", "&uacute;": "\u00fa", "&ccedil;": "\u00e7",
            "&Aacute;": "\u00c1", "&Atilde;": "\u00c3", "&Eacute;": "\u00c9", "&Iacute;": "\u00cd",
            "&Oacute;": "\u00d3", "&Otilde;": "\u00d5", "&Uacute;": "\u00da", "&Ccedil;": "\u00c7"
        };
        return s.replace(/&[a-zA-Z0-9#]+;/g, function (m) { return map[m] || m; });
    }

    function inferNoticeLevel(msg) {
        var low = String(msg || "").toLowerCase();
        if (low.indexOf("erro") !== -1 || low.indexOf("falha") !== -1 || low.indexOf("invalido") !== -1 || low.indexOf("nao foi possivel") !== -1) {
            return "danger";
        }
        if ((low.indexOf("rejeitado") !== -1 && low.indexOf("0 rejeitado") === -1) || low.indexOf("aviso") !== -1 || low.indexOf("atencao") !== -1) {
            return "warning";
        }
        if (low.indexOf("concluida") !== -1 || low.indexOf("salvo") !== -1 || low.indexOf("carregado") !== -1) {
            return "success";
        }
        return "info";
    }

    function escHtml(v) { if (typeof window !== 'undefined' && window.FWWebEx && window.FWWebEx.Safe) return window.FWWebEx.Safe.escHtml(v);
        return String(v === undefined || v === null ? "" : v)
            .replace(/&/g, "&amp;")
            .replace(/</g, "&lt;")
            .replace(/>/g, "&gt;")
            .replace(/"/g, "&quot;")
            .replace(/'/g, "&#39;");
    }

    function normalizeToken(s) {
        return String(s || "")
            .normalize("NFD")
            .replace(/[\u0300-\u036f]/g, "")
            .toLowerCase()
            .replace(/[^a-z0-9]/g, "");
    }

    function parsePtBrNumber(val) {
        if (typeof val === "number") {
            return isNaN(val) ? 0 : val;
        }
        var s = String(val === undefined || val === null ? "" : val).trim();
        if (!s) { return 0; }
        s = s.replace(/^R\$\s*/i, "").replace(/\s+/g, "");
        if (s.indexOf(",") >= 0 && s.indexOf(".") >= 0) {
            if (s.lastIndexOf(",") > s.lastIndexOf(".")) {
                s = s.replace(/\./g, "").replace(",", ".");
            } else {
                s = s.replace(/,/g, "");
            }
        } else if (s.indexOf(",") >= 0) {
            s = s.replace(",", ".");
        }
        var n = parseFloat(s);
        return isNaN(n) ? 0 : n;
    }

    function applyTransform(value, transform, fieldType) {
        var v = value === undefined || value === null ? "" : value;
        var t = String(transform || "none").toLowerCase();
        if (t === "trim") {
            v = String(v).trim();
        } else if (t === "upper") {
            v = String(v).trim().toUpperCase();
        } else if (t === "lower") {
            v = String(v).trim().toLowerCase();
        } else if (t === "digits") {
            v = String(v).replace(/\D+/g, "");
        } else if (t === "number_ptbr") {
            v = parsePtBrNumber(v);
        } else if (t === "date_iso") {
            var s = String(v).trim();
            var mBr = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(s);
            if (mBr) { v = mBr[3] + mBr[2] + mBr[1]; }
            else {
                var mIso = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s);
                if (mIso) { v = mIso[1] + mIso[2] + mIso[3]; }
            }
        }
        if (fieldType === "N" && typeof v !== "number") {
            v = parsePtBrNumber(v);
        }
        return v;
    }

    function autoMatchColumns(sourceColumns, targetFields) {
        var mapping = {};
        var normSrc = (sourceColumns || []).map(function (c) {
            return { raw: c, norm: normalizeToken(c) };
        });
        (targetFields || []).forEach(function (tf) {
            var fName = tf.field || tf.name;
            var targets = [normalizeToken(fName), normalizeToken(tf.title || "")];
            if (fName.indexOf("_") >= 0) {
                targets.push(normalizeToken(fName.split("_").slice(1).join("_")));
            }
            var found = "";
            for (var i = 0; i < normSrc.length; i++) {
                if (targets.indexOf(normSrc[i].norm) >= 0) {
                    found = normSrc[i].raw;
                    break;
                }
            }
            mapping[fName] = {
                source: found,
                transform: tf.type === "N" ? "number_ptbr" : (tf.type === "D" ? "date_iso" : "trim"),
                fixedValue: ""
            };
        });
        return mapping;
    }

    function applyMapping(sourceRows, targetFields, mapping) {
        return (sourceRows || []).map(function (srcRow, idx) {
            var mapped = { __rowIndex: idx + 1 };
            (targetFields || []).forEach(function (tf) {
                var fName = tf.field || tf.name;
                var rule = (mapping && mapping[fName]) || {};
                var rawVal = rule.fixedValue !== undefined && rule.fixedValue !== ""
                    ? rule.fixedValue
                    : (rule.source ? srcRow[rule.source] : "");
                mapped[fName] = applyTransform(rawVal, rule.transform, tf.type);
            });
            return mapped;
        });
    }

    function validateRowLocal(row, targetFields) {
        var errs = [];
        (targetFields || []).forEach(function (tf) {
            var fName = tf.field || tf.name;
            var val = row[fName];
            var str = String(val === undefined || val === null ? "" : val).trim();
            if (tf.required && str === "") {
                errs.push(fName + ": obrigatorio");
            }
            if (tf.type === "C" && tf.size && str.length > tf.size) {
                errs.push(fName + ": excede tamanho (" + str.length + "/" + tf.size + ")");
            }
            if (tf.type === "N" && (typeof val !== "number" || isNaN(val))) {
                errs.push(fName + ": valor numerico invalido");
            }
        });
        return errs;
    }

    function reconcileLocal(mappedRows, targetFields, existingMap, keyFields) {
        var keys = keyFields && keyFields.length ? keyFields : [];
        return (mappedRows || []).map(function (row, idx) {
            var errs = validateRowLocal(row, targetFields);
            var keyVal = keys.map(function (k) { return String(row[k] === undefined ? "" : row[k]).trim().toUpperCase(); }).join("|");
            var before = (existingMap && keyVal && existingMap[keyVal]) ? existingMap[keyVal] : null;
            var changes = {};
            var status = "NEW";

            if (errs.length > 0) {
                status = "ERROR";
            } else if (before) {
                var changed = false;
                (targetFields || []).forEach(function (tf) {
                    var fName = tf.field || tf.name;
                    var bVal = before[fName];
                    var aVal = row[fName];
                    var same = (tf.type === "N")
                        ? Math.abs(Number(bVal || 0) - Number(aVal || 0)) < 0.0001
                        : String(bVal === undefined ? "" : bVal).trim() === String(aVal === undefined ? "" : aVal).trim();
                    if (!same) {
                        changed = true;
                        changes[fName] = { before: bVal, after: aVal };
                    }
                });
                status = changed ? "UPDATE" : "UNCHANGED";
            }

            return {
                rowIndex: row.__rowIndex || (idx + 1),
                key: keyVal,
                status: status,
                selected: (status === "NEW" || status === "UPDATE"),
                before: before || {},
                after: Object.assign({}, row),
                changes: changes,
                errors: errs
            };
        });
    }

    function sendAction(instanceId, payload) {
        var body = Object.assign({ browseId: instanceId, targetId: instanceId }, payload || {});
        if (FWWebEx.TWebChannel && typeof FWWebEx.TWebChannel.send === "function") {
            return new Promise(function (resolve, reject) {
                var reqId = "imp_" + Date.now() + "_" + Math.random().toString(36).slice(2, 8);
                body.reqId = reqId;
                var off = FWWebEx.TWebChannel.onAdvplToJs(function (evtName, evtPayload) {
                    if (evtName !== "FWWEBEX_IMPORT_ACTION_RESULT") { return; }
                    var data = evtPayload;
                    if (typeof data === "string") {
                        try { data = JSON.parse(data); } catch (e) { data = { ok: false, error: evtPayload }; }
                    }
                    if (data && data.reqId && data.reqId !== reqId) { return; }
                    if (typeof off === "function") { off(); }
                    resolve(data || { ok: false, error: "Resposta vazia" });
                });
                try {
                    FWWebEx.TWebChannel.send("FWWEBEX_IMPORT_ACTION", JSON.stringify(body));
                } catch (err) {
                    if (typeof off === "function") { off(); }
                    reject(err);
                }
            });
        }
        return Promise.resolve({ ok: false, offline: true, error: "TWebChannel indisponivel (modo offline)" });
    }

    function triggerDownload(bytes, fileName, mimeType) {
        if (typeof Blob === "undefined" || typeof URL === "undefined" || typeof document === "undefined") {
            return false;
        }
        var blob = new Blob([bytes], { type: mimeType || "application/octet-stream" });
        var url = URL.createObjectURL(blob);
        var a = document.createElement("a");
        a.href = url;
        a.download = fileName;
        document.body.appendChild(a);
        a.click();
        setTimeout(function () {
            document.body.removeChild(a);
            URL.revokeObjectURL(url);
        }, 250);
        return true;
    }
    function formatManualEdits(edits) {
        if (!edits || typeof edits !== "object") { return ""; }
        var keys = Object.keys(edits);
        if (!keys.length) { return ""; }
        return keys.map(function (k) {
            var item = edits[k] || {};
            return k + ": " + String(item.from === undefined ? "" : item.from) + " -> " + String(item.to === undefined ? "" : item.to);
        }).join(" | ");
    }

    function exportAffectedXlsx(affectedRows, targetFields, aliasName) {
        if (!FWWebEx.ImportParsers || !affectedRows || !affectedRows.length) { return false; }
        var cols = ["ACAO", "MENSAGEM_PROTHEUS", "AJUSTE_MANUAL"].concat((targetFields || []).map(function (f) { return f.field || f.name; }));
        var rows = affectedRows.map(function (r) {
            var base = Object.assign({}, r.after || {});
            base.ACAO = r.action || "";
            base.MENSAGEM_PROTHEUS = r.message || "";
            base.AJUSTE_MANUAL = formatManualEdits(r.manualEdits);
            return base;
        });
        var bytes = FWWebEx.ImportParsers.buildXlsxBytes(cols, rows, "Auditoria");
        var fname = "fwwebex_auditoria_" + String(aliasName || "import").toLowerCase() + ".xlsx";
        return triggerDownload(bytes, fname, "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
    }


    function exportRejectedXlsx(rejectedRows, targetFields, fileName) {
        if (!FWWebEx.ImportParsers || !FWWebEx.ImportParsers.buildXlsxBytes) {
            return null;
        }
        var cols = (targetFields || []).map(function (f) { return f.field || f.name; }).concat(["MOTIVO_ERRO"]);
        var flatRows = (rejectedRows || []).map(function (r) {
            var o = Object.assign({}, r.after || r);
            o.MOTIVO_ERRO = Array.isArray(r.errors) ? r.errors.join(" | ") : (r.error || r.MOTIVO_ERRO || "");
            return o;
        });
        var bytes = FWWebEx.ImportParsers.buildXlsxBytes(cols, flatRows, "Rejeitados");
        triggerDownload(bytes, fileName || "fwwebex_rejeitados.xlsx", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
        return bytes;
    }

    function bytesToBase64(u8) {
        var bin = "";
        var chunk = 0x8000;
        for (var i = 0; i < u8.length; i += chunk) {
            bin += String.fromCharCode.apply(null, u8.subarray(i, i + chunk));
        }
        return btoa(bin);
    }

    function uploadSqliteToServer(instanceId, fileName, u8, onProgress) {
        var sessionId = "sq_" + Date.now();
        var chunkSize = 48 * 1024;
        var totalChunks = Math.max(1, Math.ceil(u8.length / chunkSize));
        var idx = 0;
        if (typeof onProgress === "function") { onProgress(0, totalChunks); }

        function next() {
            var slice = u8.subarray(idx * chunkSize, (idx + 1) * chunkSize);
            return sendAction(instanceId, {
                op: "UPLOAD_CHUNK",
                sessionId: sessionId,
                fileName: fileName,
                chunkIndex: idx,
                totalChunks: totalChunks,
                dataBase64: bytesToBase64(slice)
            }).then(function (res) {
                if (!res || !res.ok) {
                    throw new Error((res && res.error) || "Falha no upload do arquivo SQLite.");
                }
                idx++;
                if (typeof onProgress === "function") { onProgress(idx, totalChunks); }
                if (idx < totalChunks) { return next(); }
                return sendAction(instanceId, {
                    op: "SQLITE_TABLES",
                    sessionId: sessionId,
                    serverPath: res.serverPath
                });
            });
        }
        return next();
    }

    function mount(hostId, cfg) {
        if (typeof document === "undefined") { return null; }
        var host = document.getElementById(hostId);
        if (!host) { return null; }

        var state = {
            id: hostId,
            cfg: cfg || {},
            step: 1,
            fileName: "",
            format: "",
            txtMode: "auto",
            rawBytes: null,
            serverPath: "",
            sources: [],
            selectedSource: "",
            sourceColumns: [],
            sourceRows: [],
            mapping: {},
            reconciled: [],
            manualEdits: {},
            filterStatus: "ALL",
            filterAffected: "ALL",
            lastCommit: null,
            busy: false,
            progress: null,
            notice: ""
        };
        instances[hostId] = state;

        // Carrega template salvo no WebExStateStore se disponivel
        function tryLoadSavedMapping() {
            var sKey = state.cfg.stateKey;
            if (!sKey || !FWWebEx.StateStore || typeof FWWebEx.StateStore.load !== "function") {
                return;
            }
            FWWebEx.StateStore.load(sKey).then(function (saved) {
                if (saved && saved.mapping) {
                    state.mapping = Object.assign({}, state.mapping, saved.mapping);
                    render();
                }
            }).catch(function () { /* ignora */ });
        }

        function saveMappingTemplate() {
            var sKey = state.cfg.stateKey;
            if (!sKey || !FWWebEx.StateStore || typeof FWWebEx.StateStore.save !== "function") {
                state.notice = "Template salvo localmente para esta sessao.";
                render();
                return;
            }
            FWWebEx.StateStore.save(sKey, { mapping: state.mapping }).then(function () {
                state.notice = "Template de mapeamento salvo no Protheus (WebExStateStore).";
                render();
            });
        }

        function handleParsedResult(parsed) {
            state.format = parsed.format || state.format;
            if (parsed.txtMode) { state.txtMode = parsed.txtMode; }
            state.sources = parsed.sources || [];
            state.selectedSource = parsed.sheetName || parsed.recordTag || (state.sources[0] || "");
            state.sourceColumns = parsed.columns || [];
            state.sourceRows = parsed.rows || [];
            state.mapping = autoMatchColumns(state.sourceColumns, state.cfg.targetFields || []);
            state.reconciled = [];
            state.manualEdits = {};
            state.lastCommit = null;
            state.notice = "Arquivo carregado: " + state.sourceRows.length + " registro(s), " + state.sourceColumns.length + " coluna(s).";
            tryLoadSavedMapping();
            render();
        }

        function setProgress(label, pct, detail, indeterminate) {
            state.progress = label ? {
                label: label,
                pct: Math.max(0, Math.min(100, Math.round(pct || 0))),
                detail: detail || "",
                indeterminate: !!indeterminate
            } : null;
        }

        function loadBytes(fileName, u8) {
            state.fileName = fileName;
            state.rawBytes = u8;
            state.busy = true;
            var kb = Math.max(1, Math.round((u8 ? u8.length : 0) / 1024));
            state.notice = "Lendo " + fileName + " (" + kb + " KB)...";
            setProgress("Lendo e interpretando arquivo...", 0, fileName + " (" + kb + " KB)", true);
            render();

            setTimeout(function () {
                FWWebEx.ImportParsers.parseFileAsync(fileName, u8, { targetFields: state.cfg.targetFields || [], txtMode: state.txtMode }).then(function (parsed) {
                    if (parsed.requiresServer && parsed.format === "sqlite") {
                        state.format = "sqlite";
                        state.notice = "Enviando banco SQLite para o servidor Protheus...";
                        setProgress("Enviando SQLite para o Protheus...", 0, "Preparando blocos...", false);
                        render();
                        return uploadSqliteToServer(hostId, fileName, u8, function (doneChunks, totalChunks) {
                            var pct = totalChunks > 0 ? Math.round((doneChunks / totalChunks) * 100) : 100;
                            setProgress("Enviando SQLite para o Protheus...", pct, "Bloco " + doneChunks + " / " + totalChunks + " (" + pct + "%)", false);
                            render();
                        }).then(function (tblRes) {
                            state.busy = false;
                            setProgress(null);
                            if (!tblRes || !tblRes.ok) {
                                state.notice = (tblRes && tblRes.error) || "Nao foi possivel listar tabelas SQLite.";
                                render();
                                return;
                            }
                            state.serverPath = tblRes.serverPath || "";
                            state.sources = tblRes.tables || [];
                            state.selectedSource = state.sources[0] || "";
                            if (state.selectedSource) {
                                readSqliteTable(state.selectedSource);
                            } else {
                                state.notice = "Nenhuma tabela encontrada no banco SQLite.";
                                render();
                            }
                        });
                    }
                    state.busy = false;
                    setProgress(null);
                    handleParsedResult(parsed);
                }).catch(function (err) {
                    state.busy = false;
                    setProgress(null);
                    state.notice = "Erro ao ler arquivo: " + (err && err.message ? err.message : String(err));
                    render();
                });
            }, 16);
        }

        function readSqliteTable(tableName) {
            state.busy = true;
            state.selectedSource = tableName;
            state.notice = "Lendo tabela SQLite '" + tableName + "' no Protheus...";
            setProgress("Lendo tabela SQLite no Protheus...", 0, tableName, true);
            render();
            sendAction(hostId, {
                op: "SQLITE_READ",
                serverPath: state.serverPath,
                table: tableName
            }).then(function (res) {
                state.busy = false;
                setProgress(null);
                if (!res || !res.ok) {
                    state.notice = (res && res.error) || "Falha ao ler tabela SQLite.";
                    render();
                    return;
                }
                handleParsedResult({
                    format: "sqlite",
                    columns: res.columns || [],
                    rows: res.rows || [],
                    sources: state.sources,
                    sheetName: tableName
                });
            });
        }

        function findTargetField(fName) {
            var list = state.cfg.targetFields || [];
            for (var i = 0; i < list.length; i++) {
                if ((list[i].field || list[i].name) === fName) { return list[i]; }
            }
            return null;
        }

        function coerceCellValue(rawVal, fName) {
            var tf = findTargetField(fName);
            var rule = state.mapping[fName];
            var fType = tf ? tf.type : "C";
            var tr = rule ? rule.transform : (fType === "N" ? "number_ptbr" : (fType === "D" ? "date_iso" : "trim"));
            return applyTransform(rawVal, tr, fType);
        }

        function coerceRowObject(rowObj, rowIdx) {
            var out = { __rowIndex: rowIdx };
            (state.cfg.targetFields || []).forEach(function (tf) {
                var fName = tf.field || tf.name;
                out[fName] = coerceCellValue(rowObj ? rowObj[fName] : "", fName);
            });
            return out;
        }

        function revalidateSingleRow(rIdx) {
            var pos = -1;
            for (var i = 0; i < state.reconciled.length; i++) {
                if (state.reconciled[i].rowIndex === rIdx) { pos = i; break; }
            }
            if (pos < 0) { return; }
            var prev = state.reconciled[pos];
            var prevStatus = prev.status;
            var payload = coerceRowObject(prev.after || {}, rIdx);

            sendAction(hostId, {
                op: "RECONCILE",
                rows: [payload],
                singleRow: true
            }).then(function (res) {
                var updated = null;
                if (res && res.ok && Array.isArray(res.rows) && res.rows[0]) {
                    updated = res.rows[0];
                } else if (res && res.offline) {
                    var loc = reconcileLocal([payload], state.cfg.targetFields || [], {}, state.cfg.keyFields || []);
                    updated = loc[0] || null;
                }
                if (!updated) { return; }
                updated.rowIndex = rIdx;
                if (updated.status === "NEW" || updated.status === "UPDATE") {
                    updated.selected = true;
                } else if (updated.status === "ERROR") {
                    updated.selected = false;
                }
                state.reconciled[pos] = updated;
                if (prevStatus === "ERROR" && updated.status !== "ERROR") {
                    state.notice = "Linha " + rIdx + " corrigida e revalidada (" + updated.status + ") - liberada para importacao.";
                }
                render();
            });
        }

        function runReconcile(useCurrentGrid) {
            var mapped = (useCurrentGrid && state.reconciled && state.reconciled.length > 0)
                ? state.reconciled.map(function (r, idx) { return coerceRowObject(r.after || {}, r.rowIndex || (idx + 1)); })
                : applyMapping(state.sourceRows, state.cfg.targetFields || [], state.mapping);
            var total = mapped.length;
            var batchSize = 200;
            var totalBatches = Math.max(1, Math.ceil(total / batchSize));
            var allRows = [];
            var batchIdx = 0;

            state.busy = true;
            state.notice = "Conciliando " + total + " registro(s) contra a base Protheus...";
            setProgress("Conciliando contra base Protheus...", 0, "Lote 1 / " + totalBatches + " (0 / " + total + ")", false);
            render();

            function nextBatch() {
                var offset = batchIdx * batchSize;
                var slice = mapped.slice(offset, offset + batchSize);
                return sendAction(hostId, {
                    op: "RECONCILE",
                    rows: slice,
                    batchIndex: batchIdx,
                    totalBatches: totalBatches
                }).then(function (res) {
                    if (res && res.ok && Array.isArray(res.rows)) {
                        res.rows.forEach(function (r, idx) {
                            r.rowIndex = offset + idx + 1;
                            allRows.push(r);
                        });
                        batchIdx++;
                        var done = Math.min(total, batchIdx * batchSize);
                        var pct = total > 0 ? Math.round((done / total) * 100) : 100;
                        setProgress("Conciliando contra base Protheus...", pct, "Lote " + Math.min(batchIdx, totalBatches) + " / " + totalBatches + " (" + done + " / " + total + " registros)", false);
                        if (batchIdx < totalBatches) {
                            render();
                            return nextBatch();
                        }
                        state.busy = false;
                        setProgress(null);
                        state.reconciled = allRows;
                        state.step = 3;
                        state.notice = "Conciliacao concluida no Protheus (" + total + " registro(s)).";
                        render();
                        return;
                    }
                    if (res && res.offline) {
                        state.busy = false;
                        setProgress(null);
                        state.reconciled = reconcileLocal(mapped, state.cfg.targetFields || [], {}, state.cfg.keyFields || []);
                        state.step = 3;
                        state.notice = "Conciliacao local concluida (modo offline).";
                        render();
                        return;
                    }
                    state.busy = false;
                    setProgress(null);
                    state.notice = (res && res.error) || "Falha na conciliacao.";
                    render();
                });
            }

            nextBatch();
        }

        function runExecute(dryRun) {
            var selected = state.reconciled.filter(function (r) { return r.selected && r.status !== "ERROR"; });
            if (selected.length === 0) {
                state.notice = "Nenhum registro valido selecionado para processar.";
                render();
                return;
            }
            var total = selected.length;
            var batchSize = 50;
            var totalBatches = Math.max(1, Math.ceil(total / batchSize));
            var batchIdx = 0;
            var agg = {
                ok: true,
                dryRun: !!dryRun,
                summary: { total: total, inserted: 0, updated: 0, skipped: 0, failed: 0 },
                rejected: [],
                affected: [],
                message: ""
            };
            var lbl = dryRun ? "Simulando (Dry-Run) no Protheus..." : "Efetivando registros no Protheus...";

            state.busy = true;
            state.notice = (dryRun ? "Executando simulacao (Dry-Run) de " : "Efetivando ") + total + " registro(s)...";
            setProgress(lbl, 0, "Lote 1 / " + totalBatches + " (0 / " + total + ")", false);
            render();

            function nextBatch() {
                var offset = batchIdx * batchSize;
                var slice = selected.slice(offset, offset + batchSize).map(function (r) {
                    var copy = Object.assign({}, r);
                    if (state.manualEdits && state.manualEdits[r.rowIndex]) {
                        copy.manualEdits = state.manualEdits[r.rowIndex];
                    }
                    return copy;
                });
                return sendAction(hostId, {
                    op: dryRun ? "DRY_RUN" : "COMMIT",
                    fileName: state.fileName || "",
                    rows: slice,
                    batchIndex: batchIdx,
                    totalBatches: totalBatches
                }).then(function (res) {
                    if (!res || !res.ok) {
                        agg.ok = false;
                        state.busy = false;
                        setProgress(null);
                        state.lastCommit = res || { ok: false, error: "Sem resposta" };
                        state.step = 4;
                        state.notice = (res && (res.error || res.message)) || "Falha no processamento do lote.";
                        render();
                        return;
                    }
                    var sm = res.summary || {};
                    agg.summary.inserted += (sm.inserted || 0);
                    agg.summary.updated += (sm.updated || 0);
                    agg.summary.skipped += (sm.skipped || 0);
                    agg.summary.failed += (sm.failed || 0);
                    if (Array.isArray(res.rejected)) {
                        agg.rejected = agg.rejected.concat(res.rejected);
                    }
                    if (Array.isArray(res.affected)) {
                        agg.affected = agg.affected.concat(res.affected);
                    }
                    if (res.auditFile) {
                        agg.auditFile = res.auditFile;
                    }
                    batchIdx++;
                    var done = Math.min(total, batchIdx * batchSize);
                    var pct = total > 0 ? Math.round((done / total) * 100) : 100;
                    setProgress(lbl, pct, "Lote " + Math.min(batchIdx, totalBatches) + " / " + totalBatches + " (" + done + " / " + total + " registros)", false);
                    if (batchIdx < totalBatches) {
                        render();
                        return nextBatch();
                    }
                    agg.message = (dryRun ? "Simulacao (Dry-Run) concluida: " : "Importacao concluida: ") +
                        agg.summary.inserted + " incluido(s), " +
                        agg.summary.updated + " atualizado(s), " +
                        agg.summary.failed + " rejeitado(s).";
                    state.busy = false;
                    setProgress(null);
                    state.filterAffected = "ALL";
                    state.lastCommit = agg;
                    state.step = 4;
                    state.notice = agg.message;
                    render();
                });
            }

            nextBatch();
        }

        function downloadSample(fmt) {
            var samples = state.cfg.sampleRows || [];
            var fields = state.cfg.targetFields || [];
            var cols = fields.map(function (f) { return f.field || f.name; });
            if (samples.length === 0 || cols.length === 0) { return; }

            var baseName = (state.cfg.targetAlias || "fwwebex_import").toLowerCase() + "_sample";
            if (fmt === "xlsx") {
                var xb = FWWebEx.ImportParsers.buildXlsxBytes(cols, samples, state.cfg.targetAlias || "Dados");
                triggerDownload(xb, baseName + ".xlsx", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
            } else if (fmt === "dbf") {
                var db = FWWebEx.ImportParsers.buildDbfBytes(cols, samples);
                triggerDownload(db, baseName + ".dbf", "application/octet-stream");
            } else if (fmt === "json") {
                triggerDownload(JSON.stringify(samples, null, 2), baseName + ".json", "application/json");
            } else if (fmt === "xml") {
                var xml = '<?xml version="1.0" encoding="UTF-8"?>\n<records>\n' + samples.map(function (r) {
                    return "  <record>" + cols.map(function (c) {
                        return "<" + c + ">" + escHtml(r[c]) + "</" + c + ">";
                    }).join("") + "</record>";
                }).join("\n") + "\n</records>";
                triggerDownload(xml, baseName + ".xml", "application/xml");
            } else if (fmt === "txt") {
                var txt = FWWebEx.ImportParsers.buildTxtDelimited(cols, samples, "|");
                triggerDownload(txt, baseName + ".txt", "text/plain;charset=utf-8");
            } else if (fmt === "txt_fixed") {
                var txtf = FWWebEx.ImportParsers.buildTxtFixed(fields, samples);
                triggerDownload(txtf, baseName + "_posicional.txt", "text/plain;charset=utf-8");
            } else {
                var csv = cols.join(";") + "\n" + samples.map(function (r) {
                    return cols.map(function (c) { return String(r[c] === undefined ? "" : r[c]); }).join(";");
                }).join("\n");
                triggerDownload("\uFEFF" + csv, baseName + ".csv", "text/csv;charset=utf-8");
            }
        }

        var lastNotifiedNotice = "";

        function getMsgCount() {
            try {
                if (FWWebEx.MessageCenter && typeof FWWebEx.MessageCenter.getMessages === "function") {
                    return FWWebEx.MessageCenter.getMessages().length;
                }
            } catch (e) { /* ignora */ }
            return 0;
        }

        function dispatchToastAndCenter(raw, lvl, openDrawer) {
            var srcLabel = "Importador" + (state.cfg.targetAlias ? (" (" + state.cfg.targetAlias + ")") : "");
            try {
                if (FWWebEx.FormView && typeof FWWebEx.FormView.showFeedback === "function") {
                    FWWebEx.FormView.showFeedback(hostId, raw, lvl, {
                        source: srcLabel,
                        feedbackMode: "TOAST",
                        toastEnabled: true,
                        toastPosition: "top-center",
                        openMessageCenter: !!openDrawer
                    });
                    return;
                }
                if (FWWebEx.MessageCenter && typeof FWWebEx.MessageCenter.push === "function") {
                    var rec = FWWebEx.MessageCenter.push({ type: lvl, message: raw, source: srcLabel });
                    if (openDrawer && rec && typeof FWWebEx.MessageCenter.open === "function") {
                        FWWebEx.MessageCenter.open(rec.id);
                    }
                }
            } catch (e) { /* ignora em ambiente sem DOM */ }
        }

        function syncMessageCenter() {
            var raw = decodeEntities(state.notice || "");
            if (!raw || raw === lastNotifiedNotice || state.busy) { return; }
            lastNotifiedNotice = raw;
            dispatchToastAndCenter(raw, inferNoticeLevel(raw), false);
        }

        function render() {
            syncMessageCenter();
            var counts = { total: state.reconciled.length, NEW: 0, UPDATE: 0, UNCHANGED: 0, ERROR: 0 };
            state.reconciled.forEach(function (r) {
                if (counts[r.status] !== undefined) { counts[r.status]++; }
            });

            var stepsHtml = [
                { n: 1, label: "1. Arquivo / Origem" },
                { n: 2, label: "2. Mapeamento SX3" },
                { n: 3, label: "3. Conciliacao (Diff)" },
                { n: 4, label: "4. Dry-Run & Efetivacao" }
            ].map(function (s) {
                var cls = "fwwebex-imp-step" + (state.step === s.n ? " is-active" : (state.step > s.n ? " is-done" : ""));
                return '<button type="button" class="' + cls + '" data-imp-step="' + s.n + '">' + escHtml(s.label) + "</button>";
            }).join("");

            var bodyHtml = "";
            if (state.step === 1) {
                var sampleBtns = (state.cfg.sampleRows && state.cfg.sampleRows.length)
                    ? '<div class="mt-3 d-flex flex-wrap justify-content-center gap-2">' +
                      '<span class="fwwebex-imp-sub align-self-center">Baixar arquivo de exemplo:</span>' +
                      [
                          ["xlsx", ".XLSX"],
                          ["csv", ".CSV"],
                          ["txt", ".TXT (|)"],
                          ["txt_fixed", ".TXT (Posicional)"],
                          ["json", ".JSON"],
                          ["xml", ".XML"],
                          ["dbf", ".DBF"]
                      ].map(function (pair) {
                          return '<button type="button" class="btn btn-sm btn-outline-secondary" data-imp-sample="' + pair[0] + '">' + pair[1] + "</button>";
                      }).join("") +
                      "</div>"
                    : "";

                var sourceSelector = "";
                if (state.sources.length > 1) {
                    sourceSelector = '<div class="mt-3 d-flex align-items-center gap-2">' +
                        '<label class="form-label mb-0 small">Aba / No / Tabela:</label>' +
                        '<select class="form-select form-select-sm w-auto" data-imp-source-select="1">' +
                        state.sources.map(function (s) {
                            return '<option value="' + escHtml(s) + '"' + (s === state.selectedSource ? " selected" : "") + ">" + escHtml(s) + "</option>";
                        }).join("") + "</select></div>";
                }

                bodyHtml = '<div class="fwwebex-imp-dropzone" data-imp-dropzone="1">' +
                    '<input type="file" class="d-none" data-imp-file="1" accept=".xlsx,.csv,.tsv,.txt,.xml,.json,.jsonl,.dbf,.sqlite,.sqlite3,.db">' +
                    '<div class="fw-bold mb-1">Arraste o arquivo aqui ou clique para selecionar</div>' +
                    '<div class="fwwebex-imp-sub">' + (state.fileName ? ("Selecionado: <strong>" + escHtml(state.fileName) + "</strong> (" + state.sourceRows.length + " linhas)") : "Leitura 100% offline no navegador + SQLite nativo no servidor Protheus") + "</div>" +
                    '<div class="fwwebex-imp-formats">' +
                    ["XLSX", "CSV", "TXT", "XML", "JSON", "DBF", "SQLite"].map(function (f) {
                        return '<span class="fwwebex-imp-fmt">' + f + "</span>";
                    }).join("") +
                    "</div></div>" +
                    (state.format === "txt" && state.rawBytes
                        ? '<div class="mt-3 d-flex align-items-center gap-2">' +
                          '<label class="form-label mb-0 small">Modo TXT:</label>' +
                          '<select class="form-select form-select-sm w-auto" data-imp-txt-mode="1">' +
                          '<option value="delimited"' + (state.txtMode !== "fixed" ? " selected" : "") + '>Delimitado (auto: | ; TAB , / SPED)</option>' +
                          '<option value="fixed"' + (state.txtMode === "fixed" ? " selected" : "") + '>Posicional / Largura Fixa (SX3)</option>' +
                          '</select></div>'
                        : "") +
                    sourceSelector + sampleBtns;
            } else if (state.step === 2) {
                var mapRows = (state.cfg.targetFields || []).map(function (tf) {
                    var fName = tf.field || tf.name;
                    var rule = state.mapping[fName] || { source: "", transform: "trim", fixedValue: "" };
                    var opts = '<option value="">-- Ignorar / Vazio --</option>' +
                        state.sourceColumns.map(function (c) {
                            return '<option value="' + escHtml(c) + '"' + (c === rule.source ? " selected" : "") + ">" + escHtml(c) + "</option>";
                        }).join("");
                    var tOpts = [
                        ["none", "Nenhuma"],
                        ["trim", "Trim"],
                        ["upper", "MAIUSCULA"],
                        ["lower", "minuscula"],
                        ["digits", "Somente digitos"],
                        ["number_ptbr", "Numero PT-BR"],
                        ["date_iso", "Data AAAAMMDD"]
                    ].map(function (pair) {
                        return '<option value="' + pair[0] + '"' + (rule.transform === pair[0] ? " selected" : "") + ">" + pair[1] + "</option>";
                    }).join("");
                    return "<tr>" +
                        "<td><code>" + escHtml(fName) + "</code>" + (tf.required ? ' <span class="text-danger">*</span>' : "") + "</td>" +
                        "<td>" + escHtml(tf.title || fName) + " <small class=\"text-secondary\">(" + escHtml(tf.type || "C") + "/" + escHtml(tf.size || "") + ")</small></td>" +
                        '<td><select class="form-select form-select-sm" data-map-src="' + escHtml(fName) + '">' + opts + "</select></td>" +
                        '<td><select class="form-select form-select-sm" data-map-tr="' + escHtml(fName) + '">' + tOpts + "</select></td>" +
                        '<td><input type="text" class="form-control form-control-sm" data-map-fix="' + escHtml(fName) + '" value="' + escHtml(rule.fixedValue || "") + '" placeholder="Opcional"></td>' +
                        "</tr>";
                }).join("");
                bodyHtml = '<div class="d-flex justify-content-between align-items-center mb-2">' +
                    '<div class="fwwebex-imp-sub">Vincule as colunas de <strong>' + escHtml(state.fileName) + "</strong> aos campos SX3 de destino.</div>" +
                    '<button type="button" class="btn btn-sm btn-outline-info" data-imp-save-tpl="1">Salvar Template (StateStore)</button>' +
                    "</div>" +
                    '<div class="fwwebex-imp-table-wrap"><table class="fwwebex-imp-table"><thead><tr><th>Campo SX3</th><th>Descricao</th><th>Coluna do Arquivo</th><th>Transformacao</th><th>Valor Fixo</th></tr></thead><tbody>' +
                    mapRows + "</tbody></table></div>";
            } else if (state.step === 3) {
                var fields = state.cfg.targetFields || [];
                var filtered = state.reconciled.filter(function (r) {
                    return state.filterStatus === "ALL" || r.status === state.filterStatus;
                });
                var headCols = fields.map(function (f) { return "<th>" + escHtml(f.title || f.field) + "</th>"; }).join("");
                var recRows = filtered.map(function (r) {
                    var badgeCls = "is-" + String(r.status || "new").toLowerCase();
                    var cells = fields.map(function (f) {
                        var fName = f.field || f.name;
                        var chg = r.changes && r.changes[fName];
                        var diffOld = chg ? '<span class="fwwebex-imp-diff-old">' + escHtml(chg.before) + "</span>" : "";
                        var invalid = r.status === "ERROR" ? " is-invalid" : "";
                        return "<td>" + diffOld +
                            '<input type="text" class="fwwebex-imp-cell-input' + invalid + '" data-rec-row="' + r.rowIndex + '" data-rec-field="' + escHtml(fName) + '" value="' + escHtml(r.after[fName]) + '">' +
                            "</td>";
                    }).join("");
                    var rowEdits = state.manualEdits && state.manualEdits[r.rowIndex];
                    var editCnt = rowEdits ? Object.keys(rowEdits).length : 0;
                    var editText = editCnt > 0 ? '<div class="text-info small mt-1" title="' + escHtml(formatManualEdits(rowEdits)) + '">Editado (' + editCnt + ')</div>' : "";
                    var errText = (r.errors && r.errors.length) ? '<div class="text-danger small mt-1">' + escHtml(r.errors.join(" | ")) + "</div>" : "";
                    return "<tr>" +
                        '<td><input type="checkbox" data-rec-chk="' + r.rowIndex + '"' + (r.selected ? " checked" : "") + (r.status === "ERROR" ? " disabled" : "") + "></td>" +
                        "<td>" + r.rowIndex + "</td>" +
                        '<td><span class="fwwebex-imp-badge ' + badgeCls + '">' + escHtml(r.status) + "</span>" + editText + errText + "</td>" +
                        cells + "</tr>";
                }).join("");

                bodyHtml = '<div class="fwwebex-imp-kpis">' +
                    '<div class="fwwebex-imp-kpi"><div class="fwwebex-imp-kpi-val">' + counts.total + '</div><div class="fwwebex-imp-kpi-lbl">Total</div></div>' +
                    '<div class="fwwebex-imp-kpi"><div class="fwwebex-imp-kpi-val text-info">' + counts.NEW + '</div><div class="fwwebex-imp-kpi-lbl">Novos</div></div>' +
                    '<div class="fwwebex-imp-kpi"><div class="fwwebex-imp-kpi-val text-warning">' + counts.UPDATE + '</div><div class="fwwebex-imp-kpi-lbl">Alteracoes (Diff)</div></div>' +
                    '<div class="fwwebex-imp-kpi"><div class="fwwebex-imp-kpi-val text-secondary">' + counts.UNCHANGED + '</div><div class="fwwebex-imp-kpi-lbl">Iguais</div></div>' +
                    '<div class="fwwebex-imp-kpi"><div class="fwwebex-imp-kpi-val text-danger">' + counts.ERROR + '</div><div class="fwwebex-imp-kpi-lbl">Erros</div></div>' +
                    "</div>" +
                    '<div class="d-flex flex-wrap gap-2 mb-2">' +
                    ["ALL", "NEW", "UPDATE", "UNCHANGED", "ERROR"].map(function (st) {
                        return '<button type="button" class="btn btn-sm ' + (state.filterStatus === st ? "btn-primary" : "btn-outline-secondary") + '" data-imp-filter="' + st + '">' + st + "</button>";
                    }).join("") +
                    '<button type="button" class="btn btn-sm btn-outline-warning ms-auto" data-imp-reconcile="1">Revalidar Grade</button>' +
                    "</div>" +
                    '<div class="fwwebex-imp-table-wrap"><table class="fwwebex-imp-table"><thead><tr><th></th><th>#</th><th>Status</th>' + headCols + "</tr></thead><tbody>" +
                    recRows + "</tbody></table></div>";
            } else if (state.step === 4) {
                var res = state.lastCommit || {};
                var sum = res.summary || {};
                var rej = res.rejected || [];
                var aff = res.affected || [];
                var fields4 = state.cfg.targetFields || [];
                var headCols4 = fields4.map(function (f) { return "<th>" + escHtml(f.title || f.field) + "</th>"; }).join("");
                var filteredAff = aff.filter(function (r) {
                    return state.filterAffected === "ALL" || r.action === state.filterAffected;
                });
                var actBadgeMap = {
                    INSERTED: { cls: "is-new", label: "INCLUIDO" },
                    UPDATED:  { cls: "is-update", label: "ATUALIZADO" },
                    SKIPPED:  { cls: "is-unchanged", label: "IGNORADO" },
                    FAILED:   { cls: "is-error", label: "REJEITADO" }
                };
                var affRowsHtml = filteredAff.map(function (r) {
                    var info = actBadgeMap[r.action] || { cls: "is-new", label: r.action || "OK" };
                    var cells4 = fields4.map(function (f) {
                        var fName = f.field || f.name;
                        var chg = r.changes && r.changes[fName];
                        var val = (r.after && r.after[fName] !== undefined) ? r.after[fName] : "";
                        if (chg) {
                            return '<td><span class="fwwebex-imp-diff-old">' + escHtml(chg.before) + '</span><span class="fwwebex-imp-diff-new">' + escHtml(val) + "</span></td>";
                        }
                        return "<td>" + escHtml(val) + "</td>";
                    }).join("");
                    var msgSub = r.message ? '<div class="fwwebex-imp-sub mt-1">' + escHtml(r.message) + "</div>" : "";
                    var mTxt = formatManualEdits(r.manualEdits || (state.manualEdits && state.manualEdits[r.rowIndex]));
                    return "<tr>" +
                        "<td>" + escHtml(r.rowIndex || "") + "</td>" +
                        '<td><span class="fwwebex-imp-badge ' + info.cls + '">' + info.label + "</span>" + msgSub + "</td>" +
                        '<td class="small">' + (mTxt ? '<span class="text-info">' + escHtml(mTxt) + '</span>' : '<span class="fwwebex-imp-sub">-</span>') + "</td>" +
                        cells4 + "</tr>";
                }).join("");

                var affTableHtml = aff.length > 0
                    ? '<div class="d-flex flex-wrap gap-2 mb-2 mt-3 align-items-center">' +
                      [["ALL", "Todos"], ["INSERTED", "Incluidos"], ["UPDATED", "Atualizados"], ["SKIPPED", "Ignorados"], ["FAILED", "Rejeitados"]].map(function (pair) {
                          return '<button type="button" class="btn btn-sm ' + (state.filterAffected === pair[0] ? "btn-primary" : "btn-outline-secondary") + '" data-imp-aff-filter="' + pair[0] + '">' + pair[1] + "</button>";
                      }).join("") +
                      '<button type="button" class="btn btn-sm btn-outline-info ms-auto" data-imp-export-audit="1">Exportar Auditoria (.XLSX)</button>' +
                      "</div>" +
                      '<div class="fwwebex-imp-table-wrap"><table class="fwwebex-imp-table"><thead><tr><th>#</th><th>Acao / Retorno Protheus</th><th>Ajuste Manual</th>' + headCols4 + "</tr></thead><tbody>" +
                      (affRowsHtml || '<tr><td colspan="' + (fields4.length + 3) + '" class="text-center fwwebex-imp-sub py-3">Nenhum registro neste filtro.</td></tr>') +
                      "</tbody></table></div>" +
                      (res.auditFile ? '<div class="small fwwebex-imp-sub mt-2">Auditoria gravada no Protheus: <code>' + escHtml(res.auditFile) + '</code></div>' : "")
                    : "";

                bodyHtml = '<div class="fwwebex-imp-kpis">' +
                    '<div class="fwwebex-imp-kpi"><div class="fwwebex-imp-kpi-val text-info">' + (sum.inserted || 0) + '</div><div class="fwwebex-imp-kpi-lbl">Incluidos</div></div>' +
                    '<div class="fwwebex-imp-kpi"><div class="fwwebex-imp-kpi-val text-warning">' + (sum.updated || 0) + '</div><div class="fwwebex-imp-kpi-lbl">Atualizados</div></div>' +
                    '<div class="fwwebex-imp-kpi"><div class="fwwebex-imp-kpi-val text-secondary">' + (sum.skipped || 0) + '</div><div class="fwwebex-imp-kpi-lbl">Ignorados</div></div>' +
                    '<div class="fwwebex-imp-kpi"><div class="fwwebex-imp-kpi-val text-danger">' + (sum.failed || rej.length || 0) + '</div><div class="fwwebex-imp-kpi-lbl">Rejeitados</div></div>' +
                    "</div>" +
                    (rej.length > 0
                        ? '<div class="alert alert-danger py-2 d-flex justify-content-between align-items-center"><span>' + rej.length + ' registro(s) rejeitado(s). Exporte o XLSX com MOTIVO_ERRO para correcao rapida.</span>' +
                          '<button type="button" class="btn btn-sm btn-danger" data-imp-export-rej="1">Exportar Rejeitados (.XLSX)</button></div>'
                        : '<div class="alert alert-success py-2">' + (res.dryRun ? "Simulacao (Dry-Run) concluida sem rejeicoes. Nenhum dado foi gravado ainda." : "Processamento concluido sem rejeicoes.") + "</div>") +
                    affTableHtml;
            }

            var dis = state.busy ? " disabled" : "";
            var actionsRight = "";
            if (state.step === 1) {
                actionsRight = '<button type="button" class="btn btn-sm btn-primary" data-imp-next="2"' + ((state.sourceRows.length === 0 || state.busy) ? " disabled" : "") + ">Avancar para Mapeamento &rarr;</button>";
            } else if (state.step === 2) {
                actionsRight = '<button type="button" class="btn btn-sm btn-primary" data-imp-reconcile="1"' + dis + ">Conciliar contra Base Protheus &rarr;</button>";
            } else if (state.step === 3) {
                actionsRight = '<button type="button" class="btn btn-sm btn-outline-info me-2" data-imp-dryrun="1"' + dis + '>Simular (Dry-Run)</button>' +
                    '<button type="button" class="btn btn-sm btn-success" data-imp-commit="1"' + dis + '>Efetivar Importacao</button>';
            } else {
                actionsRight = '<button type="button" class="btn btn-sm btn-outline-warning me-2" data-imp-reconcile="1"' + dis + '>Nova Conciliacao (Pos-Importacao)</button>' +
                    '<button type="button" class="btn btn-sm btn-outline-secondary" data-imp-next="1"' + dis + '>Nova Importacao</button>';
            }

            var brandSvg = '<svg width="34" height="34" viewBox="0 0 80 80" role="img" aria-label="FWWebEx" style="flex-shrink:0;">' +
                '<polygon points="40,5 70,22 70,58 40,75 10,58 10,22" fill="#0f172a" stroke="#1f7480" stroke-width="3.2"/>' +
                '<polygon points="40,11 64,25 64,55 40,69 16,55 16,25" fill="none" stroke="#38bdf8" stroke-width="1.2" stroke-opacity="0.55"/>' +
                '<text x="40" y="47" text-anchor="middle" font-family="system-ui,-apple-system,Segoe UI,sans-serif" font-size="22" font-weight="800" fill="#f8fafc">FW</text></svg>';
            host.innerHTML = '<div class="fwwebex-imp-shell">' +
                '<div class="fwwebex-imp-header">' +
                '<div class="d-flex align-items-center gap-2">' + brandSvg + '<div><h3 class="fwwebex-imp-title">' + escHtml(decodeEntities(state.cfg.title || "Importador & Conciliador Visual")) + "</h3>" +
                '<div class="fwwebex-imp-sub">' + escHtml(decodeEntities(state.cfg.subtitle || "")) + "</div></div></div>" +
                '<div class="fwwebex-imp-hdr-actions">' +
                '<button type="button" class="fwwebex-imp-icon-btn" data-imp-msgcenter="1" aria-label="Central de Mensagens" title="Central de Mensagens (Mensageria)"><svg width="14" height="14" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><path d="M8 16a2 2 0 0 0 2-2H6a2 2 0 0 0 2 2zm.995-14.901a1 1 0 1 0-1.99 0A5.002 5.002 0 0 0 3 6c0 1.098-.5 6-2 7h14c-1.5-1-2-5.902-2-7 0-2.42-1.72-4.44-4.005-4.901z"/></svg><span data-imp-msgcount="1"' + (getMsgCount() > 0 ? '' : ' style="display:none"') + '>' + (getMsgCount() > 0 ? getMsgCount() : '') + '</span></button>' +
                '<span class="fwwebex-imp-alias-chip" title="Tabela de destino">' + escHtml(state.cfg.targetAlias || "SX3") + "</span>" +
                "</div>" +
                "</div>" +
                '<div class="fwwebex-imp-steps">' + stepsHtml + "</div>" +
                (state.notice ? '<div class="alert alert-' + inferNoticeLevel(state.notice) + ' py-2 px-3 small mb-3">' + escHtml(decodeEntities(state.notice)) + "</div>" : "") +
                (state.progress
                    ? '<div class="fwwebex-imp-progress-box" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="' + state.progress.pct + '">' +
                      '<div class="fwwebex-imp-progress-top"><span>' + escHtml(state.progress.label) + '</span><span>' + escHtml(state.progress.detail || (state.progress.indeterminate ? "Aguarde..." : (state.progress.pct + "%"))) + '</span></div>' +
                      '<div class="fwwebex-imp-progress-track"><div class="fwwebex-imp-progress-bar' + (state.progress.indeterminate ? ' is-indeterminate' : '') + '" style="width:' + (state.progress.indeterminate ? '100' : state.progress.pct) + '%"></div></div>' +
                      '</div>'
                    : "") +
                bodyHtml +
                '<div class="fwwebex-imp-footer">' +
                '<div class="fwwebex-imp-sub">' + (state.busy ? "Processando..." : "RootPath: \\fwwebex\\imports\\") + "</div>" +
                "<div>" + actionsRight + "</div>" +
                "</div></div>";

            bindEvents();
        }

        function bindEvents() {
            var dz = host.querySelector("[data-imp-dropzone]");
            var fi = host.querySelector("[data-imp-file]");
            if (dz && fi) {
                dz.addEventListener("click", function () { fi.click(); });
                dz.addEventListener("dragover", function (e) { e.preventDefault(); dz.classList.add("is-dragover"); });
                dz.addEventListener("dragleave", function () { dz.classList.remove("is-dragover"); });
                dz.addEventListener("drop", function (e) {
                    e.preventDefault();
                    dz.classList.remove("is-dragover");
                    if (e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0]) {
                        var file = e.dataTransfer.files[0];
                        file.arrayBuffer().then(function (ab) { loadBytes(file.name, new Uint8Array(ab)); });
                    }
                });
                fi.addEventListener("change", function () {
                    if (fi.files && fi.files[0]) {
                        var file = fi.files[0];
                        file.arrayBuffer().then(function (ab) { loadBytes(file.name, new Uint8Array(ab)); });
                    }
                });
            }

            host.querySelectorAll("[data-imp-sample]").forEach(function (btn) {
                btn.addEventListener("click", function () { downloadSample(btn.getAttribute("data-imp-sample")); });
            });
            host.querySelectorAll("[data-imp-step]").forEach(function (btn) {
                btn.addEventListener("click", function () {
                    var n = parseInt(btn.getAttribute("data-imp-step"), 10);
                    if (n <= state.step || (n === 2 && state.sourceRows.length > 0)) {
                        state.step = n;
                        render();
                    }
                });
            });
            var txtSel = host.querySelector("[data-imp-txt-mode]");
            if (txtSel) {
                txtSel.addEventListener("change", function () {
                    state.txtMode = txtSel.value || "delimited";
                    if (state.rawBytes) {
                        FWWebEx.ImportParsers.parseFileAsync(state.fileName, state.rawBytes, {
                            targetFields: state.cfg.targetFields || [],
                            txtMode: state.txtMode
                        }).then(handleParsedResult);
                    }
                });
            }
            var srcSel = host.querySelector("[data-imp-source-select]");
            if (srcSel) {
                srcSel.addEventListener("change", function () {
                    var val = srcSel.value;
                    if (state.format === "sqlite") {
                        readSqliteTable(val);
                    } else if (state.rawBytes) {
                        var opts = state.format === "xlsx" ? { sheetName: val } : { recordTag: val };
                        FWWebEx.ImportParsers.parseFileAsync(state.fileName, state.rawBytes, opts).then(handleParsedResult);
                    }
                });
            }
            host.querySelectorAll("[data-map-src]").forEach(function (sel) {
                sel.addEventListener("change", function () {
                    var f = sel.getAttribute("data-map-src");
                    state.mapping[f] = Object.assign({}, state.mapping[f], { source: sel.value });
                });
            });
            host.querySelectorAll("[data-map-tr]").forEach(function (sel) {
                sel.addEventListener("change", function () {
                    var f = sel.getAttribute("data-map-tr");
                    state.mapping[f] = Object.assign({}, state.mapping[f], { transform: sel.value });
                });
            });
            host.querySelectorAll("[data-map-fix]").forEach(function (inp) {
                inp.addEventListener("input", function () {
                    var f = inp.getAttribute("data-map-fix");
                    state.mapping[f] = Object.assign({}, state.mapping[f], { fixedValue: inp.value });
                });
            });
            var saveTplBtn = host.querySelector("[data-imp-save-tpl]");
            if (saveTplBtn) { saveTplBtn.addEventListener("click", saveMappingTemplate); }

            host.querySelectorAll("[data-imp-next]").forEach(function (btn) {
                btn.addEventListener("click", function () {
                    state.step = parseInt(btn.getAttribute("data-imp-next"), 10);
                    render();
                });
            });
            host.querySelectorAll("[data-imp-reconcile]").forEach(function (btn) {
                btn.addEventListener("click", function () {
                    runReconcile(state.step >= 3 && state.reconciled.length > 0);
                });
            });
            host.querySelectorAll("[data-imp-filter]").forEach(function (btn) {
                btn.addEventListener("click", function () {
                    state.filterStatus = btn.getAttribute("data-imp-filter");
                    render();
                });
            });
            host.querySelectorAll("[data-rec-chk]").forEach(function (chk) {
                chk.addEventListener("change", function () {
                    var rIdx = parseInt(chk.getAttribute("data-rec-chk"), 10);
                    state.reconciled.forEach(function (r) { if (r.rowIndex === rIdx) { r.selected = chk.checked; } });
                });
            });
            host.querySelectorAll("[data-rec-field]").forEach(function (inp) {
                inp.addEventListener("change", function () {
                    var rIdx = parseInt(inp.getAttribute("data-rec-row"), 10);
                    var fName = inp.getAttribute("data-rec-field");
                    var coerced = coerceCellValue(inp.value, fName);
                    var prevVal = "";
                    state.reconciled.forEach(function (r) {
                        if (r.rowIndex === rIdx) {
                            prevVal = r.after ? r.after[fName] : "";
                            r.after[fName] = coerced;
                        }
                    });
                    if (String(prevVal) !== String(coerced)) {
                        if (!state.manualEdits[rIdx]) { state.manualEdits[rIdx] = {}; }
                        var origFrom = state.manualEdits[rIdx][fName] ? state.manualEdits[rIdx][fName].from : prevVal;
                        state.manualEdits[rIdx][fName] = {
                            from: origFrom,
                            to: coerced,
                            at: new Date().toISOString()
                        };
                        dispatchToastAndCenter("Auditoria [Linha " + rIdx + "]: " + fName + " (" + origFrom + " -> " + coerced + ")", "info", false);
                    }
                    revalidateSingleRow(rIdx);
                });
            });
            var dryBtn = host.querySelector("[data-imp-dryrun]");
            if (dryBtn) { dryBtn.addEventListener("click", function () { runExecute(true); }); }
            var comBtn = host.querySelector("[data-imp-commit]");
            if (comBtn) { comBtn.addEventListener("click", function () { runExecute(false); }); }
            var mcBtn = host.querySelector("[data-imp-msgcenter]");
            if (mcBtn) {
                mcBtn.addEventListener("click", function () {
                    if (FWWebEx.MessageCenter && typeof FWWebEx.MessageCenter.open === "function") {
                        FWWebEx.MessageCenter.open(null);
                    } else {
                        dispatchToastAndCenter("Central de Mensagens pronta para o Importador (" + (state.cfg.targetAlias || "SX3") + ").", "info", true);
                    }
                });
            }
            host.querySelectorAll("[data-imp-aff-filter]").forEach(function (btn) {
                btn.addEventListener("click", function () {
                    state.filterAffected = btn.getAttribute("data-imp-aff-filter");
                    render();
                });
            });
            var audBtn = host.querySelector("[data-imp-export-audit]");
            if (audBtn) {
                audBtn.addEventListener("click", function () {
                    exportAffectedXlsx((state.lastCommit && state.lastCommit.affected) || [], state.cfg.targetFields || [], state.cfg.targetAlias || "import");
                });
            }
            var rejBtn = host.querySelector("[data-imp-export-rej]");
            if (rejBtn) {
                rejBtn.addEventListener("click", function () {
                    exportRejectedXlsx((state.lastCommit && state.lastCommit.rejected) || [], state.cfg.targetFields || []);
                });
            }
        }

        if (typeof document !== "undefined" && typeof document.addEventListener === "function") {
            document.addEventListener("fwwebex:msgcenter:change", function (ev) {
                var cnt = (ev && ev.detail && typeof ev.detail.count === "number") ? ev.detail.count : getMsgCount();
                var badge = host.querySelector("[data-imp-msgcount]");
                if (badge) {
                    badge.textContent = cnt > 0 ? String(cnt) : "";
                    badge.style.display = cnt > 0 ? "" : "none";
                }
            });
        }

        render();
        return state;
    }

    function autoMountAll() {
        if (typeof document === "undefined") { return; }
        document.querySelectorAll('script[type="application/json"][data-fwwebex-import-for]').forEach(function (sc) {
            var targetId = sc.getAttribute("data-fwwebex-import-for");
            if (!targetId || instances[targetId]) { return; }
            try {
                var cfg = JSON.parse(sc.textContent || "{}");
                mount(targetId, cfg);
            } catch (e) { /* ignora JSON invalido */ }
        });
    }

    if (typeof document !== "undefined") {
        if (document.readyState === "loading") {
            document.addEventListener("DOMContentLoaded", autoMountAll);
        } else {
            autoMountAll();
        }
    }

    FWWebEx.ImportWizard = {
        __version: "19.1",
        autoMatchColumns: autoMatchColumns,
        applyTransform: applyTransform,
        applyMapping: applyMapping,
        validateRowLocal: validateRowLocal,
        reconcileLocal: reconcileLocal,
        exportRejectedXlsx: exportRejectedXlsx,
        sendAction: sendAction,
        mount: mount,
        autoMountAll: autoMountAll
    };
})(typeof window !== "undefined" ? window : globalThis);
