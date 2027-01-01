/*
  FWWebEx DBStudio Dev Productivity, SX9 JOIN Builder & Command Palette (Fase 21.4 / NX-033)
  100% offline:
    1. Gerador de Codigo AdvPL/TL++ (BeginSql, FWPreparedStatement, TCGenQry, WebExBrowse, WebExFormView, WebExReport, INSERT/UPDATE)
    2. Gerador de JOINs baseado no dicionario SX9 do Protheus (bidirecional pai->filha e filha->pai)
    3. Biblioteca de Queries Favoritas com parametros nomeados (:PARAM) via WebExStateStore + prompt guiado
    4. Command Palette global (Ctrl+K)
  Released to Public Domain.
*/
(function (global) {
    'use strict';

    var root = global.FWWebEx = global.FWWebEx || {};

    function showLoading(title, sub) {
        if (root.Loading && typeof root.Loading.show === 'function') {
            root.Loading.show(title || 'Carregando...', sub || 'Aguarde...');
        }
    }

    function hideLoading() {
        if (root.Loading && typeof root.Loading.hide === 'function') {
            root.Loading.hide();
        }
    }

    function invokeAction(sendFn, action, payload) {
        if (typeof sendFn !== 'function') return Promise.resolve({ ok: false });
        var data = Object.assign({}, payload || {});
        if (sendFn.length >= 2) {
            return sendFn(action, data);
        }
        data.action = action;
        return sendFn(data);
    }

    var LS_FAV_KEY = 'fwwebex.dbstudio.sql.favorites.v1';

    function esc(v) {
        if (typeof window !== 'undefined' && window.FWWebEx && window.FWWebEx.Safe) {
            return window.FWWebEx.Safe.escHtml(v);
        }
        return String(v == null ? '' : v)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#39;');
    }

    function cleanIdent(name) {
        return String(name == null ? '' : name).trim().toUpperCase().replace(/[^A-Z0-9_]/g, '');
    }

    function deriveAlias(tableName) {
        var c = cleanIdent(tableName);
        if (c.length >= 3) return c.slice(0, 3);
        return c || 'TAB';
    }

    function deriveFilialField(aliasName) {
        var a = deriveAlias(aliasName);
        return (a.charAt(0) === 'S' ? a.slice(1, 3) : a) + '_FILIAL';
    }

    function normalizeFields(ctx) {
        var meta = (ctx && Array.isArray(ctx.metaFields) && ctx.metaFields.length) ? ctx.metaFields : [];
        if (meta.length) {
            return meta.map(function (f) {
                return {
                    name: cleanIdent(f.name || f.field || ''),
                    type: String(f.type || 'C').trim().toUpperCase(),
                    size: Number(f.size || f.len || 10) || 10,
                    decimals: Number(f.decimals || f.dec || 0) || 0,
                    title: String(f.title || f.label || f.name || f.field || '').trim()
                };
            }).filter(function (f) { return !!f.name && f.name !== 'R_E_C_N_O_' && f.name !== 'D_E_L_E_T_' && f.name !== 'R_E_C_D_E_L_'; });
        }
        var cols = (ctx && Array.isArray(ctx.columns) && ctx.columns.length) ? ctx.columns : [];
        if (!cols.length && ctx && Array.isArray(ctx.rows) && ctx.rows.length && ctx.rows[0]) {
            cols = Object.keys(ctx.rows[0]);
        }
        return cols.map(function (c) {
            var nm = cleanIdent(typeof c === 'string' ? c : (c && (c.name || c.field)));
            return { name: nm, type: 'C', size: 20, decimals: 0, title: nm };
        }).filter(function (f) { return !!f.name && f.name !== 'R_E_C_N_O_' && f.name !== 'D_E_L_E_T_' && f.name !== 'R_E_C_D_E_L_'; });
    }

    function buildSelectFields(fields, maxCols) {
        var list = fields.slice(0, maxCols || 12);
        if (!list.length) return ['*'];
        return list.map(function (f) { return f.name; });
    }

    function sqlLiteral(val, type) {
        if (val == null || val === '') {
            if (type === 'N') return '0';
            return "''";
        }
        if (type === 'N') {
            var n = Number(String(val).replace(',', '.'));
            return isNaN(n) ? '0' : String(n);
        }
        return "'" + String(val).replace(/'/g, "''") + "'";
    }

    // -------------------------------------------------------------------------
    // 1. Geradores de Codigo AdvPL / TL++ (puros e testaveis)
    // -------------------------------------------------------------------------

    function generateBeginSql(ctx) {
        var table = cleanIdent((ctx && ctx.table) || 'SB1990');
        var alias = deriveAlias((ctx && ctx.alias) || table);
        var fields = normalizeFields(ctx);
        var sel = buildSelectFields(fields, 12);
        var filField = deriveFilialField(alias);
        var hasFil = fields.some(function (f) { return f.name === filField; });
        var customSql = String((ctx && ctx.sqlText) || '').trim();
        var lines = [
            '#include "totvs.ch"',
            '',
            'user function Qry' + alias + '()',
            '    local cAlias := GetNextAlias() as character',
            '    local aRows  := {} as array',
            ''
        ];
        if (customSql) {
            lines.push('    BeginSql Alias cAlias');
            customSql.split(/\r?\n/).forEach(function (ln) {
                lines.push('        ' + ln);
            });
            lines.push('    EndSql');
        } else {
            lines.push('    BeginSql Alias cAlias');
            lines.push('        SELECT');
            sel.forEach(function (col, idx) {
                lines.push('            ' + col + (idx < sel.length - 1 ? ',' : ''));
            });
            lines.push('        FROM %table:' + alias + '% ' + alias);
            lines.push('        WHERE');
            if (hasFil) {
                lines.push('            ' + alias + '.' + filField + ' = %xFilial:' + alias + '%');
                lines.push('            AND ' + alias + '.%NotDel%');
            } else {
                lines.push('            ' + alias + '.%NotDel%');
            }
            lines.push('    EndSql');
        }
        lines.push('');
        fields.slice(0, 12).forEach(function (f) {
            if (f.type === 'D') {
                lines.push('    TCSetField(cAlias, "' + f.name + '", "D", 8, 0)');
            } else if (f.type === 'N' && f.decimals > 0) {
                lines.push('    TCSetField(cAlias, "' + f.name + '", "N", ' + f.size + ', ' + f.decimals + ')');
            }
        });
        lines.push('');
        lines.push('    while ((cAlias)->(!Eof()))');
        lines.push('        aAdd(aRows, (cAlias)->(' + (sel[0] === '*' ? 'RecNo()' : sel[0]) + '))');
        lines.push('        (cAlias)->(dbSkip())');
        lines.push('    enddo');
        lines.push('    (cAlias)->(dbCloseArea())');
        lines.push('return(aRows)');
        return lines.join('\n');
    }

    function generatePreparedStatement(ctx) {
        var table = cleanIdent((ctx && ctx.table) || 'SB1990');
        var alias = deriveAlias((ctx && ctx.alias) || table);
        var fields = normalizeFields(ctx);
        var sel = buildSelectFields(fields, 12);
        var filField = deriveFilialField(alias);
        var hasFil = fields.some(function (f) { return f.name === filField; });
        var customSql = String((ctx && ctx.sqlText) || '').trim();
        var lines = [
            '#include "totvs.ch"',
            '',
            'user function Prep' + alias + '()',
            '    local cAlias := "" as character',
            '    local cQuery := "" as character',
            '    local oStmt  := FWPreparedStatement():New() as object',
            ''
        ];
        if (customSql) {
            lines.push('    beginContent var cQuery');
            customSql.split(/\r?\n/).forEach(function (ln) {
                lines.push('        ' + ln);
            });
            lines.push('    endContent');
            lines.push('    oStmt:SetQuery(cQuery)');
        } else {
            lines.push('    beginContent var cQuery');
            lines.push('        SELECT ' + sel.join(', '));
            lines.push('        FROM __TABLE__ ' + alias);
            lines.push('        WHERE ' + alias + '.D_E_L_E_T_ = \' \'');
            if (hasFil) {
                lines.push('          AND ' + alias + '.' + filField + ' = ?');
            }
            lines.push('    endContent');
            lines.push('    cQuery := StrTran(cQuery, "__TABLE__", RetSqlName("' + alias + '"))');
            lines.push('');
            lines.push('    oStmt:SetQuery(cQuery)');
            if (hasFil) {
                lines.push('    oStmt:SetString(1, xFilial("' + alias + '"))');
            }
        }
        lines.push('    cQuery := oStmt:GetFixQuery()');
        lines.push('    cAlias := MPSysOpenQuery(cQuery)');
        fields.slice(0, 12).forEach(function (f) {
            if (f.type === 'D') {
                lines.push('    TCSetField(cAlias, "' + f.name + '", "D", 8, 0)');
            } else if (f.type === 'N' && f.decimals > 0) {
                lines.push('    TCSetField(cAlias, "' + f.name + '", "N", ' + f.size + ', ' + f.decimals + ')');
            }
        });
        lines.push('');
        lines.push('    while ((cAlias)->(!Eof()))');
        lines.push('        // Processe o registro atual de (cAlias)');
        lines.push('        (cAlias)->(dbSkip())');
        lines.push('    enddo');
        lines.push('    (cAlias)->(dbCloseArea())');
        lines.push('    FreeObj(@oStmt)');
        lines.push('return(nil)');
        return lines.join('\n');
    }

    function generateTCGenQry(ctx) {
        var table = cleanIdent((ctx && ctx.table) || 'SB1990');
        var alias = deriveAlias((ctx && ctx.alias) || table);
        var fields = normalizeFields(ctx);
        var sel = buildSelectFields(fields, 12);
        var filField = deriveFilialField(alias);
        var hasFil = fields.some(function (f) { return f.name === filField; });
        var lines = [
            '#include "totvs.ch"',
            '',
            'user function GenQry' + alias + '()',
            '    local cAlias := GetNextAlias() as character',
            '    local cQuery := "" as character',
            '',
            '    beginContent var cQuery',
            '        SELECT ' + sel.join(', '),
            '        FROM __TABLE__ ' + alias,
            '        WHERE ' + alias + '.D_E_L_E_T_ = \' \''
        ];
        if (hasFil) {
            lines.push('          AND ' + alias + '.' + filField + ' = \'__FILIAL__\'');
        }
        lines.push('    endContent');
        lines.push('    cQuery := StrTran(cQuery, "__TABLE__", RetSqlName("' + alias + '"))');
        if (hasFil) {
            lines.push('    cQuery := StrTran(cQuery, "__FILIAL__", xFilial("' + alias + '"))');
        }
        lines.push('    cQuery := ChangeQuery(cQuery)');
        lines.push('    dbUseArea(.T., "TOPCONN", TcGenQry(,, cQuery), cAlias, .T., .T.)');
        fields.slice(0, 12).forEach(function (f) {
            if (f.type === 'D') {
                lines.push('    TCSetField(cAlias, "' + f.name + '", "D", 8, 0)');
            } else if (f.type === 'N' && f.decimals > 0) {
                lines.push('    TCSetField(cAlias, "' + f.name + '", "N", ' + f.size + ', ' + f.decimals + ')');
            }
        });
        lines.push('    while ((cAlias)->(!Eof()))');
        lines.push('        (cAlias)->(dbSkip())');
        lines.push('    enddo');
        lines.push('    (cAlias)->(dbCloseArea())');
        lines.push('return(nil)');
        return lines.join('\n');
    }

    function generateWebExBrowseSkeleton(ctx) {
        var table = cleanIdent((ctx && ctx.table) || 'SB1990');
        var alias = deriveAlias((ctx && ctx.alias) || table);
        var fields = normalizeFields(ctx).slice(0, 8);
        var lines = [
            '#include "fw.webex.browse.th"',
            '#include "fw.webex.object.context.th"',
            'using namespace FWWebEx',
            '',
            'user function Browse' + alias + '()',
            '    WebExAppRunner():Run({|| BrwPage() }, "Consulta ' + alias + '", .F.)',
            'return(nil)',
            '',
            'static function BrwPage()',
            '    local oPage   as object',
            '    local oBrowse as object',
            '',
            '    BEGIN FWWEBEX oPage CLASS WebExPage ARGS "Consulta ' + alias + '"',
            '        WITH WEBEXOBJECT CLASS WebExBody',
            '            WITH WEBEXOBJECT CLASS WebExMain',
            '                WITH WEBEXOBJECT CLASS WebExContainer ARGS .T.',
            '                    .:AddClass("px-2 py-2")',
            '                    WITH WEBEXOBJECT oBrowse CLASS WebExBrowse ARGS "Consulta ' + alias + '"',
            '                        .:SetDataTable()',
            '                        .:SetAlias("' + alias + '")',
            '                        .:SetServerSide(.T.)',
            '                        .:SetPageLength(25)'
        ];
        fields.forEach(function (f) {
            var align = f.type === 'N'
                ? 'FWWEBEX_BROWSE_ALIGN_RIGHT'
                : (f.type === 'D' ? 'FWWEBEX_BROWSE_ALIGN_CENTER' : 'FWWEBEX_BROWSE_ALIGN_LEFT');
            var pic = f.type === 'N' ? '@E 999,999,999.99' : (f.type === 'C' ? '@!' : '');
            var size = f.size || (f.type === 'D' ? 10 : (f.type === 'N' ? 14 : 20));
            var dec = f.decimals || (f.type === 'N' ? 2 : 0);
            lines.push(
                '                        .:AddColumn({"' +
                f.title.replace(/"/g, "'") + '", "' + f.name + '", "' + f.type + '", "' + pic + '", ' +
                align + ', ' + size + ', ' + dec + '})'
            );
        });
        lines.push('                        .:Activate()');
        lines.push('                    END WEBEXOBJECT');
        lines.push('                END WEBEXOBJECT');
        lines.push('            END WEBEXOBJECT');
        lines.push('        END WEBEXOBJECT');
        lines.push('    END FWWEBEX');
        lines.push('return(oPage)');
        return lines.join('\n');
    }

    function generateWebExFormViewSkeleton(ctx) {
        var table = cleanIdent((ctx && ctx.table) || 'SB1990');
        var alias = deriveAlias((ctx && ctx.alias) || table);
        var fields = normalizeFields(ctx).slice(0, 8);
        var fieldList = fields.map(function (f) { return '"' + f.name + '"'; }).join(', ');
        var lines = [
            '#include "fw.webex.browse.th"',
            '#include "fw.webex.object.context.th"',
            'using namespace FWWebEx',
            '',
            'user function Form' + alias + '()',
            '    WebExAppRunner():Run({|| FrmPage() }, "Formulario ' + alias + '", .F.)',
            'return(nil)',
            '',
            'static function FrmPage()',
            '    local jValues as json',
            '    local oPage   as object',
            '    local oStruct as object',
            '    local oForm   as object',
            '',
            '    oStruct := WebExFormViewStruct():New("' + alias + '")',
            '    oStruct:LoadFromSX3("' + alias + '", {' + fieldList + '}, .T.)',
            '',
            '    jValues := JSONObject():New()',
            '    dbSelectArea("' + alias + '")',
            '    ' + alias + '->(dbSetOrder(1))',
            '    ' + alias + '->(dbGoTop())',
            '    if (' + alias + '->(!Eof()))'
        ];
        fields.forEach(function (f) {
            var expr = f.type === 'C'
                ? 'AllTrim(' + alias + '->' + f.name + ')'
                : (alias + '->' + f.name);
            lines.push('        jValues["' + f.name + '"] := ' + expr);
        });
        lines = lines.concat([
            '    endif',
            '',
            '    BEGIN FWWEBEX oPage CLASS WebExPage ARGS "Formulario ' + alias + '"',
            '        WITH WEBEXOBJECT CLASS WebExBody',
            '            WITH WEBEXOBJECT CLASS WebExMain',
            '                WITH WEBEXOBJECT CLASS WebExContainer ARGS .T.',
            '                    .:AddClass("px-2 py-2")',
            '                    WITH WEBEXOBJECT oForm CLASS WebExFormView ARGS "Manutencao ' + alias + '"',
            '                        .:SetOperation(FWWEBEX_OP_VIEW)',
            '                        .:AddField("VIEW_' + alias + '", oStruct, "' + alias + 'MASTER")',
            '                        .:SetValues(jValues)',
            '                        .:Activate()',
            '                    END WEBEXOBJECT',
            '                END WEBEXOBJECT',
            '            END WEBEXOBJECT',
            '        END WEBEXOBJECT',
            '    END FWWEBEX',
            'return(oPage)'
        ]);
        return lines.join('\n');
    }

    function generateWebExReportSkeleton(ctx) {
        var table = cleanIdent((ctx && ctx.table) || 'SB1990');
        var alias = deriveAlias((ctx && ctx.alias) || table);
        var fields = normalizeFields(ctx).slice(0, 8);
        var firstField = fields.length ? fields[0] : { name: 'R_E_C_N_O_', title: 'Recno', type: 'N' };
        var numericFields = fields.filter(function (f) { return f.type === 'N'; });
        var lines = [
            '#include "fw.webex.th"',
            '#include "fw.webex.object.context.th"',
            'using namespace FWWebEx',
            '',
            'user function Report' + alias + '()',
            '    WebExAppRunner():Run({|| RptPage() }, "Relatorio ' + alias + '", .F.)',
            'return(nil)',
            '',
            'static function RptPage()',
            '    local aCols    := {} as array',
            '    local aRows    := {} as array',
            '    local cCompany := if(FindFunction("FWGrpName"), AllTrim(FWGrpName()), "Empresa " + cEmpAnt) as character',
            '    local cBranch  := if(FindFunction("FWFilialName"), AllTrim(FWFilialName()), "Filial " + cFilAnt) as character',
            '    local cLogoSvg := "" as character',
            '    local cUser    := if(Type("cUserName") == "C" .and. !Empty(cUserName), AllTrim(cUserName), if(FindFunction("RetCodUsr") .and. !Empty(RetCodUsr()), RetCodUsr(), "Protheus")) as character',
            '    local jTotals  := JSONObject():New() as json',
            '    local jOpts    := JSONObject():New() as json',
            '    local nCount   := 0 as numeric',
            '    local oCol     as json',
            '    local oReport  as object',
            '    local oPage    as object',
            '    local oCont    as object'
        ];
        numericFields.forEach(function (f, idx) {
            lines.push('    local nSum' + (idx + 1) + '    := 0 as numeric // ' + f.name);
        });
        lines.push('');
        lines.push('    // --- Configuracao completa do WebExReport ---');
        lines.push('    oReport := WebExReport():New("Relatorio ' + alias + '", "Gerado pelo WebExDBStudio (' + table + ')")');
        lines.push('    oReport:SetCompanyInfo(cCompany, cBranch, "RPT_' + alias + '", cUser)');
        lines.push('    oReport:SetReportFileName("REL_' + alias + '_" + DToS(Date()))');
        lines.push('    oReport:SetOrientation("LANDSCAPE") // "PORTRAIT" ou "LANDSCAPE"');
        lines.push('    oReport:SetFontFamily("SYSTEM")     // "SYSTEM", "SANS", "SERIF" ou "MONO"');
        lines.push('    oReport:SetFontSize("10pt")');
        lines.push('    oReport:SetEnablePDFExport(.T.)     // Habilita PDF vetorial offline na barra');
        lines.push('    oReport:SetBarcode("RPT-' + alias + '-" + DToS(Date()), "CODE128")');
        lines.push('    oReport:SetFeedbackMode("TOAST")    // "TOAST" ou "ALERT"');
        lines.push('    oReport:SetFooterText("Emitido por " + cUser + " em " + DToC(Date()) + " as " + Time() + " | FWWebEx.Report")');
        lines.push('    // Emblema hexagonal FWWebEx (SVG vetorial transparente, sem caixa branca no tema Dark)');
        lines.push('    beginContent var cLogoSvg');
        lines.push('        <svg xmlns="http://www.w3.org/2000/svg" width="80" height="80" viewBox="0 0 80 80">');
        lines.push('            <polygon points="40,5 70,22 70,58 40,75 10,58 10,22" fill="#0f172a" stroke="#1f7480" stroke-width="3.2"/>');
        lines.push('            <polygon points="40,11 64,25 64,55 40,69 16,55 16,25" fill="none" stroke="#38bdf8" stroke-width="1.2" stroke-opacity="0.55"/>');
        lines.push('            <text x="40" y="47" text-anchor="middle" font-family="system-ui,-apple-system,Segoe UI,sans-serif" font-size="22" font-weight="800" fill="#f8fafc" letter-spacing="-0.5">FW</text>');
        lines.push('        </svg>');
        lines.push('    endContent');
        lines.push('    oReport:SetLogo("data:image/svg+xml;base64," + Encode64(AllTrim(cLogoSvg)))');
        lines.push('    // Recursos opcionais (descomente para ativar ou trocar o logo por um arquivo do RPO):');
        lines.push('    // oReport:SetLogoFromRPO("fwwebex_loader.svg", "image/svg+xml")');
        lines.push('    // oReport:SetWatermark("USO INTERNO - ' + alias + '")');
        lines.push('    oReport:SetOnAction({|oSelf, jReq| ConOut("[WebExReport][' + alias + '] Acao: " + jReq:ToJson()), .T. })');
        lines.push('');
        lines.push('    // --- Definicao de Colunas (use oCol["total"] := .T. em campos numericos para subtotal/total) ---');
        fields.forEach(function (f) {
            var align = f.type === 'N' ? 'right' : (f.type === 'D' ? 'center' : 'left');
            var extra = f.type === 'N' ? ' ; oCol["total"] := .T.' : '';
            lines.push(
                '    oCol := JSONObject():New() ; oCol["title"] := "' +
                f.title.replace(/"/g, "'") + '" ; oCol["field"] := "' + f.name +
                '" ; oCol["align"] := "' + align + '"' + extra + ' ; aAdd(aCols, oCol)'
            );
        });
        lines.push('');
        lines.push('    // --- Carga de Dados Reais (primeiros 25 registros de ' + alias + ') ---');
        lines.push('    dbSelectArea("' + alias + '")');
        lines.push('    ' + alias + '->(dbSetOrder(1))');
        lines.push('    ' + alias + '->(dbGoTop())');
        lines.push('    while (' + alias + '->(!Eof()) .and. nCount < 25)');
        lines.push('        aAdd(aRows, { ;');
        fields.forEach(function (f, idx) {
            var expr = f.type === 'C'
                ? 'AllTrim(' + alias + '->' + f.name + ')'
                : (f.type === 'D' ? 'DToC(' + alias + '->' + f.name + ')' : (alias + '->' + f.name));
            var sep = (idx < fields.length - 1) ? ', ;' : ' ;';
            lines.push('            ' + expr + sep);
        });
        lines.push('        })');
        numericFields.forEach(function (f, idx) {
            lines.push('        nSum' + (idx + 1) + ' += ' + alias + '->' + f.name);
        });
        lines.push('        nCount++');
        lines.push('        ' + alias + '->(dbSkip())');
        lines.push('    enddo');
        lines.push('');
        lines.push('    // --- KPIs de Resumo no Cabecalho ---');
        lines.push('    oReport:AddSummaryItem("Registros", cValToChar(nCount), "#0d6efd")');
        lines.push('    oReport:AddSummaryItem("Tabela", "' + table + '", "#0dcaf0")');
        lines.push('    oReport:AddSummaryItem("Filial", cFilAnt, "#198754")');
        lines.push('    oReport:AddSummaryItem("Emissao", DToC(Date()), "#6c757d")');
        lines.push('');
        lines.push('    // --- Linha de Totais da Secao e Opcoes de Agrupamento ---');
        lines.push('    jTotals["' + firstField.name + '"] := "Total (" + cValToChar(nCount) + " reg.)"');
        numericFields.forEach(function (f, idx) {
            lines.push('    jTotals["' + f.name + '"] := Transform(nSum' + (idx + 1) + ', "@E 999,999,999.99")');
        });
        lines.push('    // Para agrupar registros com quebra opcional, descomente as 3 linhas abaixo:');
        lines.push('    // jOpts["groupBy"]      := "' + firstField.name + '"');
        lines.push('    // jOpts["groupLabel"]   := "' + firstField.title.replace(/"/g, "'") + ': "');
        lines.push('    // jOpts["ejectOnGroup"] := .F.');
        lines.push('');
        lines.push('    oReport:AddSection("SEC_' + alias + '", "Registros ' + alias + '", aCols, aRows, jTotals, jOpts)');
        lines.push('    oReport:Activate()');
        lines.push('');
        lines.push('    BEGIN FWWEBEX oPage CLASS WebExPage ARGS "Relatorio ' + alias + '"');
        lines.push('        WITH WEBEXOBJECT CLASS WebExBody');
        lines.push('            WITH WEBEXOBJECT CLASS WebExMain');
        lines.push('                WITH WEBEXOBJECT oCont CLASS WebExContainer ARGS .T.');
        lines.push('                    oCont:AddChild(oReport)');
        lines.push('                END WEBEXOBJECT');
        lines.push('            END WEBEXOBJECT');
        lines.push('        END WEBEXOBJECT');
        lines.push('    END FWWEBEX');
        lines.push('return(oPage)');
        return lines.join('\n');
    }

    function generateRowsDml(ctx, mode) {
        var op = String(mode || 'INSERT').toUpperCase();
        var table = cleanIdent((ctx && ctx.table) || 'TABELA');
        var fields = normalizeFields(ctx);
        var typeMap = {};
        fields.forEach(function (f) { typeMap[f.name] = f.type; });
        var rows = (ctx && Array.isArray(ctx.rows)) ? ctx.rows : [];
        if (!rows.length) {
            return '-- Nenhuma linha disponivel na grade para gerar ' + op + '.';
        }
        var cols = fields.length
            ? fields.map(function (f) { return f.name; })
            : Object.keys(rows[0]).filter(function (k) {
                var u = cleanIdent(k);
                return u && u !== 'R_E_C_N_O_' && u !== 'D_E_L_E_T_' && u !== 'R_E_C_D_E_L_';
            });
        var sample = rows.slice(0, 50);
        var out = ['-- Gerado pelo WebExDBStudio (' + op + ' | ' + sample.length + ' linha(s))'];
        sample.forEach(function (r) {
            if (op === 'UPDATE') {
                var sets = cols.slice(0, 12).map(function (c) {
                    return c + ' = ' + sqlLiteral(r[c], typeMap[c] || 'C');
                }).join(', ');
                var recno = r.R_E_C_N_O_ != null ? r.R_E_C_N_O_ : (r._recno != null ? r._recno : null);
                var where = recno != null ? ('R_E_C_N_O_ = ' + recno) : (cols[0] + ' = ' + sqlLiteral(r[cols[0]], typeMap[cols[0]] || 'C'));
                out.push('UPDATE ' + table + ' SET ' + sets + ' WHERE ' + where + ';');
            } else {
                var useCols = cols.slice(0, 16);
                var vals = useCols.map(function (c) { return sqlLiteral(r[c], typeMap[c] || 'C'); });
                out.push('INSERT INTO ' + table + ' (' + useCols.join(', ') + ') VALUES (' + vals.join(', ') + ');');
            }
        });
        return out.join('\n');
    }

    // -------------------------------------------------------------------------
    // 2. Gerador de JOINs baseado no SX9 do Protheus (puro e testavel)
    // -------------------------------------------------------------------------

    function parseSx9KeyParts(expr) {
        var raw = String(expr == null ? '' : expr).trim();
        if (!raw) return [];
        var parts = [];
        var cur = '';
        var depth = 0;
        for (var i = 0; i < raw.length; i += 1) {
            var ch = raw.charAt(i);
            if (ch === '(') depth += 1;
            else if (ch === ')' && depth > 0) depth -= 1;
            if (ch === '+' && depth === 0) {
                if (cur.trim()) parts.push(cur.trim());
                cur = '';
            } else {
                cur += ch;
            }
        }
        if (cur.trim()) parts.push(cur.trim());
        return parts;
    }

    function isSimpleColumnToken(tok) {
        return /^[A-Za-z_][A-Za-z0-9_]*$/.test(String(tok || '').trim());
    }

    function resolveRelTargetAlias(rel) {
        if (!rel) return '';
        var dir = String(rel.direction || 'CHILD').toUpperCase();
        return deriveAlias(rel.targetAlias || (dir === 'CHILD' ? rel.cdom : rel.dom));
    }

    function resolveRelSourceAlias(rel, fallbackBaseAlias) {
        if (rel && rel.sourceAlias) return deriveAlias(rel.sourceAlias);
        return deriveAlias(fallbackBaseAlias || '');
    }

    function orderSx9Relations(baseAlias, selectedRels) {
        var rootAlias = deriveAlias(baseAlias || '');
        var list = (Array.isArray(selectedRels) ? selectedRels : []).filter(Boolean);
        if (list.length <= 1) return list.slice();
        var available = {};
        if (rootAlias) available[rootAlias] = true;
        var remaining = list.slice();
        var ordered = [];
        var guard = remaining.length + 2;
        while (remaining.length && guard > 0) {
            guard -= 1;
            var progressed = false;
            var nextRem = [];
            for (var i = 0; i < remaining.length; i += 1) {
                var r = remaining[i];
                var src = resolveRelSourceAlias(r, rootAlias);
                if (!src || available[src]) {
                    ordered.push(r);
                    var tgt = resolveRelTargetAlias(r);
                    if (tgt) available[tgt] = true;
                    progressed = true;
                } else {
                    nextRem.push(r);
                }
            }
            remaining = nextRem;
            if (!progressed) break;
        }
        return ordered.concat(remaining);
    }

    function pruneOrphanSx9Relations(baseAlias, selectedRels) {
        var rootAlias = deriveAlias(baseAlias || '');
        var list = (Array.isArray(selectedRels) ? selectedRels : []).filter(Boolean);
        var available = {};
        if (rootAlias) available[rootAlias] = true;
        var kept = [];
        var remaining = list.slice();
        var changed = true;
        while (changed && remaining.length) {
            changed = false;
            var nextRem = [];
            for (var i = 0; i < remaining.length; i += 1) {
                var r = remaining[i];
                var src = resolveRelSourceAlias(r, rootAlias);
                if (!src || available[src]) {
                    kept.push(r);
                    var tgt = resolveRelTargetAlias(r);
                    if (tgt) available[tgt] = true;
                    changed = true;
                } else {
                    nextRem.push(r);
                }
            }
            remaining = nextRem;
        }
        return { kept: kept, removed: remaining };
    }

    function buildSx9JoinSql(baseInfo, selectedRels, opts) {
        var o = opts || {};
        var mode = String(o.mode || 'SQL').toUpperCase(); // SQL | BEGINSQL
        var includeFilial = o.includeFilial !== false;
        var includeNotDel = o.includeNotDel !== false;
        var baseAlias = deriveAlias((baseInfo && (baseInfo.alias || baseInfo.table)) || 'SC5');
        var baseTable = cleanIdent((baseInfo && baseInfo.table) || baseAlias);
        var baseFil = (baseInfo && baseInfo.filialField) || deriveFilialField(baseAlias);
        var rels = orderSx9Relations(baseAlias, Array.isArray(selectedRels) ? selectedRels : []);
        var warnings = [];
        var usedAliases = {};
        var aliasInfoMap = {};
        usedAliases[baseAlias] = 1;
        aliasInfoMap[baseAlias] = { sqlAlias: baseAlias, filialField: baseFil };

        var fromExpr = mode === 'BEGINSQL'
            ? ('%table:' + baseAlias + '% ' + baseAlias)
            : (baseTable + ' ' + baseAlias);

        var selectCols = [baseAlias + '.*'];
        var joinClauses = [];

        rels.forEach(function (rel) {
            if (!rel) return;
            var dir = String(rel.direction || 'CHILD').toUpperCase();
            var joinType = String(rel.joinType || 'INNER').toUpperCase() === 'LEFT' ? 'LEFT JOIN' : 'INNER JOIN';
            var srcAlias = resolveRelSourceAlias(rel, baseAlias);
            var srcMeta = aliasInfoMap[srcAlias] || {
                sqlAlias: srcAlias || baseAlias,
                filialField: rel.sourceFilialField || (dir === 'CHILD' ? rel.domFilialField : rel.cdomFilialField) || deriveFilialField(srcAlias || baseAlias)
            };
            var srcSqlAlias = srcMeta.sqlAlias;
            var srcFil = srcMeta.filialField || deriveFilialField(srcAlias || baseAlias);
            var targetAlias = resolveRelTargetAlias(rel);
            var targetTable = cleanIdent(dir === 'CHILD' ? (rel.cdomTable || rel.cdom) : (rel.domTable || rel.dom));
            var targetFil = (dir === 'CHILD' ? rel.cdomFilialField : rel.domFilialField) || deriveFilialField(targetAlias);

            var sqlAlias = targetAlias;
            if (usedAliases[sqlAlias]) {
                usedAliases[sqlAlias] += 1;
                sqlAlias = targetAlias + '_' + usedAliases[sqlAlias];
            } else {
                usedAliases[sqlAlias] = 1;
            }
            if (!aliasInfoMap[targetAlias]) {
                aliasInfoMap[targetAlias] = { sqlAlias: sqlAlias, filialField: targetFil };
            }

            var leftExpr = dir === 'CHILD' ? rel.expDom : rel.expCdom;
            var rightExpr = dir === 'CHILD' ? rel.expCdom : rel.expDom;
            var leftParts = parseSx9KeyParts(leftExpr);
            var rightParts = parseSx9KeyParts(rightExpr);

            var onConds = [];
            if (includeFilial && targetFil) {
                if (mode === 'BEGINSQL') {
                    onConds.push(sqlAlias + '.' + targetFil + ' = %xFilial:' + targetAlias + '%');
                } else {
                    onConds.push(sqlAlias + '.' + targetFil + ' = ' + srcSqlAlias + '.' + srcFil);
                }
            }

            var pairCount = Math.min(leftParts.length, rightParts.length);
            for (var p = 0; p < pairCount; p += 1) {
                var lp = leftParts[p];
                var rp = rightParts[p];
                if (isSimpleColumnToken(lp) && isSimpleColumnToken(rp)) {
                    var lCol = cleanIdent(lp);
                    var rCol = cleanIdent(rp);
                    if (includeFilial && lCol.slice(-7) === '_FILIAL' && rCol.slice(-7) === '_FILIAL') {
                        continue;
                    }
                    onConds.push(sqlAlias + '.' + rCol + ' = ' + srcSqlAlias + '.' + lCol);
                } else {
                    warnings.push('-- [SX9 ATENCAO ' + targetAlias + '] Expressao AdvPL nao-trivial: ' + leftExpr + ' <-> ' + rightExpr);
                }
            }
            if (leftParts.length !== rightParts.length) {
                warnings.push('-- [SX9 ATENCAO ' + targetAlias + '] Quantidade de chaves divergente: ' + leftExpr + ' <-> ' + rightExpr);
            }
            if (!onConds.length) {
                onConds.push('1 = 1 /* Ajuste a chave ON para ' + targetAlias + ' */');
            }
            if (includeNotDel) {
                onConds.push(mode === 'BEGINSQL' ? (sqlAlias + '.%NotDel%') : (sqlAlias + ".D_E_L_E_T_ = ' '"));
            }

            var targetFrom = mode === 'BEGINSQL'
                ? ('%table:' + targetAlias + '% ' + sqlAlias)
                : (targetTable + ' ' + sqlAlias);

            joinClauses.push(joinType + ' ' + targetFrom + '\n    ON ' + onConds.join('\n   AND '));
            selectCols.push(sqlAlias + '.*');
        });

        var finalSelectCols = selectCols;
        if (Array.isArray(o.selectedColumns) && o.selectedColumns.length) {
            var filteredCols = [];
            var seenCols = {};
            o.selectedColumns.forEach(function (col) {
                var raw = String(col == null ? '' : col).trim().toUpperCase();
                if (!raw) return;
                var parts = raw.split('.');
                if (parts.length === 2) {
                    var al = cleanIdent(parts[0]);
                    var fl = cleanIdent(parts[1]);
                    if (!al || !fl || !usedAliases[al]) return;
                    var q = al + '.' + fl;
                    if (!seenCols[q]) {
                        seenCols[q] = true;
                        filteredCols.push(q);
                    }
                } else {
                    var simple = cleanIdent(raw);
                    if (simple && !seenCols[simple]) {
                        seenCols[simple] = true;
                        filteredCols.push(simple);
                    }
                }
            });
            if (filteredCols.length) {
                finalSelectCols = filteredCols;
            }
        }

        var whereConds = [];
        if (includeFilial && baseFil) {
            if (mode === 'BEGINSQL') {
                whereConds.push(baseAlias + '.' + baseFil + ' = %xFilial:' + baseAlias + '%');
            }
        }
        if (includeNotDel) {
            whereConds.push(mode === 'BEGINSQL' ? (baseAlias + '.%NotDel%') : (baseAlias + ".D_E_L_E_T_ = ' '"));
        }
        var extraWhereText = String(o.extraWhere || '').trim();
        if (extraWhereText) {
            whereConds.push(whereConds.length ? ('(' + extraWhereText + ')') : extraWhereText);
        }

        var sqlLines = [];
        if (warnings.length) {
            warnings.forEach(function (w) { sqlLines.push(w); });
        }
        sqlLines.push('SELECT');
        sqlLines.push('    ' + finalSelectCols.join(',\n    '));
        sqlLines.push('FROM ' + fromExpr);
        joinClauses.forEach(function (jc) { sqlLines.push(jc); });
        if (whereConds.length) {
            sqlLines.push('WHERE ' + whereConds.join('\n  AND '));
        }
        var orderByExpr = normalizeSx9OrderBy(o.orderBy || '', baseAlias);
        if (orderByExpr) {
            sqlLines.push('ORDER BY ' + orderByExpr);
        }

        return {
            sql: sqlLines.join('\n'),
            warnings: warnings,
            joinCount: joinClauses.length
        };
    }

    function normalizeSx9OrderBy(orderExpr, baseAlias) {
        var raw = String(orderExpr == null ? '' : orderExpr).trim();
        if (!raw) return '';
        var bAlias = cleanIdent(baseAlias || '');
        var tokens = [];
        var buf = '';
        var depth = 0;
        for (var i = 0; i < raw.length; i += 1) {
            var ch = raw.charAt(i);
            if (ch === '(') {
                depth += 1;
                buf += ch;
            } else if (ch === ')') {
                if (depth > 0) depth -= 1;
                buf += ch;
            } else if ((ch === '+' || ch === ',') && depth === 0) {
                if (buf.trim()) tokens.push(buf.trim());
                buf = '';
            } else {
                buf += ch;
            }
        }
        if (buf.trim()) tokens.push(buf.trim());

        var out = [];
        var seen = {};
        tokens.forEach(function (tok) {
            var dirMatch = /\s+(ASC|DESC)$/i.exec(tok);
            var dir = dirMatch ? (' ' + dirMatch[1].toUpperCase()) : '';
            var expr = dirMatch ? tok.slice(0, dirMatch.index).trim() : tok;
            var fnMatch = /^(?:DTOS|DTOC|UPPER|LOWER|ALLTRIM|TRIM)\s*\(\s*([A-Za-z_][A-Za-z0-9_]*(?:\.[A-Za-z_][A-Za-z0-9_]*)?)\s*\)$/i.exec(expr);
            if (fnMatch) {
                expr = fnMatch[1];
            }
            var qualified = '';
            if (/^[A-Za-z_][A-Za-z0-9_]*\.[A-Za-z_][A-Za-z0-9_]*$/.test(expr)) {
                var p = expr.split('.');
                qualified = cleanIdent(p[0]) + '.' + cleanIdent(p[1]);
            } else if (/^[A-Za-z_][A-Za-z0-9_]*$/.test(expr)) {
                var col = cleanIdent(expr);
                qualified = bAlias ? (bAlias + '.' + col) : col;
            }
            if (qualified && !seen[qualified]) {
                seen[qualified] = true;
                out.push(qualified + dir);
            }
        });
        return out.join(', ');
    }

    // -------------------------------------------------------------------------
    // 3. Parametros Nomeados (:PARAM) em Queries Favoritas (puro e testavel)
    // -------------------------------------------------------------------------

    function extractSqlParams(sql) {
        var text = String(sql == null ? '' : sql);
        var found = [];
        var seen = {};
        var inSingle = false;
        var inDouble = false;
        for (var i = 0; i < text.length; i += 1) {
            var ch = text.charAt(i);
            if (ch === "'" && !inDouble) {
                if (inSingle && text.charAt(i + 1) === "'") {
                    i += 1;
                    continue;
                }
                inSingle = !inSingle;
                continue;
            }
            if (ch === '"' && !inSingle) {
                inDouble = !inDouble;
                continue;
            }
            if (inSingle || inDouble) continue;
            if (ch === ':' && text.charAt(i - 1) !== ':' && text.charAt(i + 1) !== ':') {
                var m = /^[A-Za-z_][A-Za-z0-9_]*/.exec(text.slice(i + 1));
                if (m) {
                    var name = m[0];
                    var key = name.toUpperCase();
                    if (!seen[key]) {
                        seen[key] = true;
                        found.push(name);
                    }
                    i += name.length;
                }
            }
        }
        return found;
    }

    function interpolateSqlParams(sql, values, types) {
        var text = String(sql == null ? '' : sql);
        var vals = values || {};
        var tps = types || {};
        var out = '';
        var inSingle = false;
        var inDouble = false;

        function formatParam(name) {
            var raw = vals[name] != null ? vals[name] : vals[name.toUpperCase()];
            var tp = String(tps[name] || tps[name.toUpperCase()] || 'TEXT').toUpperCase();
            if (tp === 'NUMBER') {
                var n = Number(String(raw == null ? '0' : raw).replace(',', '.'));
                return isNaN(n) ? '0' : String(n);
            }
            if (tp === 'DATE') {
                var ds = String(raw == null ? '' : raw).trim();
                var br = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(ds);
                if (br) ds = br[3] + br[2] + br[1];
                else ds = ds.replace(/-/g, '');
                return "'" + ds.replace(/'/g, "''") + "'";
            }
            if (tp === 'RAW_IN') {
                var items = String(raw == null ? '' : raw).split(',').map(function (it) {
                    var s = it.trim();
                    return "'" + s.replace(/'/g, "''") + "'";
                }).filter(function (s) { return s !== "''"; });
                return items.length ? items.join(', ') : "''";
            }
            return "'" + String(raw == null ? '' : raw).replace(/'/g, "''") + "'";
        }

        for (var i = 0; i < text.length; i += 1) {
            var ch = text.charAt(i);
            if (ch === "'" && !inDouble) {
                if (inSingle && text.charAt(i + 1) === "'") {
                    out += "''";
                    i += 1;
                    continue;
                }
                inSingle = !inSingle;
                out += ch;
                continue;
            }
            if (ch === '"' && !inSingle) {
                inDouble = !inDouble;
                out += ch;
                continue;
            }
            if (!inSingle && !inDouble && ch === ':' && text.charAt(i - 1) !== ':' && text.charAt(i + 1) !== ':') {
                var m = /^[A-Za-z_][A-Za-z0-9_]*/.exec(text.slice(i + 1));
                if (m) {
                    out += formatParam(m[0]);
                    i += m[0].length;
                    continue;
                }
            }
            out += ch;
        }
        return out;
    }

    // -------------------------------------------------------------------------
    // Helpers de UI (Modais coerentes com WebExDBStudio)
    // -------------------------------------------------------------------------

    function copyText(text, onDone) {
        if (typeof navigator !== 'undefined' && navigator.clipboard && navigator.clipboard.writeText) {
            navigator.clipboard.writeText(text).then(function () {
                if (onDone) onDone(true);
            }, function () {
                if (onDone) onDone(false);
            });
            return;
        }
        if (typeof document !== 'undefined') {
            var ta = document.createElement('textarea');
            ta.value = text;
            ta.style.position = 'fixed';
            ta.style.opacity = '0';
            document.body.appendChild(ta);
            ta.select();
            try { document.execCommand('copy'); } catch (e) {}
            document.body.removeChild(ta);
            if (onDone) onDone(true);
        }
    }

    function downloadText(filename, text) {
        if (typeof document === 'undefined' || typeof Blob === 'undefined') return;
        var blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
        var url = URL.createObjectURL(blob);
        var a = document.createElement('a');
        a.href = url;
        a.download = filename;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
    }

    function loadLocalFavorites() {
        try {
            if (typeof localStorage === 'undefined') return [];
            var raw = localStorage.getItem(LS_FAV_KEY);
            var parsed = raw ? JSON.parse(raw) : [];
            return Array.isArray(parsed) ? parsed : [];
        } catch (e) {
            return [];
        }
    }

    function saveLocalFavorites(items) {
        try {
            if (typeof localStorage !== 'undefined') {
                localStorage.setItem(LS_FAV_KEY, JSON.stringify(items || []));
            }
        } catch (e) {}
    }

    function fetchFavorites(sendAction) {
        var localItems = loadLocalFavorites();
        if (typeof sendAction !== 'function') {
            return Promise.resolve(localItems);
        }
        return invokeAction(sendAction, 'LOAD_FAVORITES', {}).then(function (res) {
            var st = res && (res.state || res.value || res.data);
            var items = (st && Array.isArray(st.items)) ? st.items : (Array.isArray(st) ? st : null);
            if (items) {
                saveLocalFavorites(items);
                return items;
            }
            return localItems;
        }, function () {
            return localItems;
        });
    }

    function persistFavorites(sendAction, items) {
        saveLocalFavorites(items);
        if (typeof sendAction !== 'function') {
            return Promise.resolve({ ok: true });
        }
        return invokeAction(sendAction, 'SAVE_FAVORITES', { state: { items: items, updatedAt: new Date().toISOString() } })
            .catch(function () { return { ok: true, localOnly: true }; });
    }

    // -------------------------------------------------------------------------
    // Modal 1: Gerador de Codigo AdvPL / TL++
    // -------------------------------------------------------------------------

    // -------------------------------------------------------------------------
    // Window Behavior: Movable (drag header), Expandable (maximize/restore) & Resizable
    // -------------------------------------------------------------------------
    function attachModalWindow(modalEl, headerEl) {
        if (!modalEl || !headerEl || typeof document === 'undefined') return null;
        headerEl.classList.add('is-draggable');
        var maximized = false;
        var savedRect = null;

        // Inject Expand/Restore button right before close button
        var closeBtn = headerEl.querySelector('[data-dev-close], [data-acl-close]');
        var expandBtn = headerEl.querySelector('[data-modal-expand]');
        if (!expandBtn) {
            expandBtn = document.createElement('button');
            expandBtn.type = 'button';
            expandBtn.className = 'btn btn-sm btn-outline-secondary';
            expandBtn.setAttribute('data-modal-expand', '1');
            expandBtn.setAttribute('title', 'Expandir / Restaurar janela');
            expandBtn.innerHTML = '&#x26F6;';
            if (closeBtn && closeBtn.parentNode) {
                var wrap = document.createElement('div');
                wrap.className = 'fwwebex-modal-hdr-actions';
                closeBtn.parentNode.insertBefore(wrap, closeBtn);
                wrap.appendChild(expandBtn);
                wrap.appendChild(closeBtn);
            } else {
                headerEl.appendChild(expandBtn);
            }
        }

        function toggleMaximize() {
            maximized = !maximized;
            if (maximized) {
                savedRect = {
                    position: modalEl.style.position,
                    left: modalEl.style.left,
                    top: modalEl.style.top,
                    width: modalEl.style.width,
                    height: modalEl.style.height,
                    margin: modalEl.style.margin
                };
                modalEl.classList.add('fwwebex-modal-maximized');
                expandBtn.innerHTML = '&#x2750;';
                expandBtn.setAttribute('title', 'Restaurar tamanho');
            } else {
                modalEl.classList.remove('fwwebex-modal-maximized');
                if (savedRect) {
                    modalEl.style.position = savedRect.position || '';
                    modalEl.style.left = savedRect.left || '';
                    modalEl.style.top = savedRect.top || '';
                    modalEl.style.width = savedRect.width || '';
                    modalEl.style.height = savedRect.height || '';
                    modalEl.style.margin = savedRect.margin || '';
                }
                expandBtn.innerHTML = '&#x26F6;';
                expandBtn.setAttribute('title', 'Expandir janela');
            }
            var codes = modalEl.querySelectorAll('.fwwebex-dev-code');
            for (var ci = 0; ci < codes.length; ci++) {
                codes[ci].style.height = '';
            }
        }

        expandBtn.addEventListener('click', function (ev) {
            ev.stopPropagation();
            toggleMaximize();
        });

        headerEl.addEventListener('dblclick', function (ev) {
            if (ev.target && ev.target.closest('button, input, select, a')) return;
            toggleMaximize();
        });

        headerEl.addEventListener('mousedown', function (ev) {
            if (ev.button !== 0) return;
            if (ev.target && ev.target.closest('button, input, select, a')) return;
            if (maximized) return;
            var rect = modalEl.getBoundingClientRect();
            var startX = ev.clientX;
            var startY = ev.clientY;
            var origLeft = rect.left;
            var origTop = rect.top;

            modalEl.style.position = 'fixed';
            modalEl.style.left = origLeft + 'px';
            modalEl.style.top = origTop + 'px';
            modalEl.style.margin = '0';

            function onMove(mv) {
                var dx = mv.clientX - startX;
                var dy = mv.clientY - startY;
                var vw = window.innerWidth || 1280;
                var vh = window.innerHeight || 720;
                var nextLeft = Math.max(8, Math.min(vw - 120, origLeft + dx));
                var nextTop = Math.max(8, Math.min(vh - 60, origTop + dy));
                modalEl.style.left = nextLeft + 'px';
                modalEl.style.top = nextTop + 'px';
            }

            function onUp() {
                document.removeEventListener('mousemove', onMove);
                document.removeEventListener('mouseup', onUp);
            }

            document.addEventListener('mousemove', onMove);
            document.addEventListener('mouseup', onUp);
            ev.preventDefault();
        });

        return { toggleMaximize: toggleMaximize };
    }

    // -------------------------------------------------------------------------
    // Consulta F3 / Acelerador de Tabelas (SX2 / TOP_FILES)
    // -------------------------------------------------------------------------
    function normalizeCatalogTables(rawList) {
        if (!Array.isArray(rawList)) return [];
        var seen = {};
        var out = [];
        rawList.forEach(function (it) {
            var tbl = '';
            var alias = '';
            var desc = '';
            if (typeof it === 'string') {
                tbl = cleanIdent(it);
                alias = deriveAlias(tbl);
            } else if (it && typeof it === 'object') {
                tbl = cleanIdent(it.table || it.name || it.alias || '');
                alias = deriveAlias(it.alias || tbl);
                desc = String(it.description || it.desc || it.label || '');
            }
            if (!tbl || seen[tbl]) return;
            seen[tbl] = true;
            out.push({ table: tbl, alias: alias, description: desc });
        });
        return out;
    }

    function openTableLookupF3(opts) {
        if (typeof document === 'undefined') return null;
        var o = opts || {};
        var title = String(o.title || 'Consulta Padrao F3 - Selecionar Tabela');
        var tables = normalizeCatalogTables(o.tables || []);
        var query = String(o.initialQuery || '');
        var activeIdx = 0;

        var backdrop = document.createElement('div');
        backdrop.className = 'fwwebex-dev-backdrop';
        backdrop.style.zIndex = '1120';
        backdrop.innerHTML = [
            '<div class="fwwebex-dev-modal fwwebex-dev-modal-sm" role="dialog" aria-modal="true" aria-label="' + esc(title) + '">',
            '  <div class="fwwebex-dev-header">',
            '    <div>',
            '      <h5 class="fwwebex-dev-title">' + esc(title) + '</h5>',
            '      <div class="fwwebex-dev-sub">Digite alias, nome da tabela ou descricao. Enter/duplo clique seleciona.</div>',
            '    </div>',
            '    <button type="button" class="btn btn-sm btn-outline-secondary" data-dev-close>&times;</button>',
            '  </div>',
            '  <div class="fwwebex-dev-body">',
            '    <div class="fwwebex-dev-bar">',
            '      <input type="search" class="form-control form-control-sm" style="flex:1;" placeholder="Pesquisar tabela (ex: SRA, SRB, SA1, SF2, Clientes)..." value="' + esc(query) + '" data-f3-search>',
            '      <button type="button" class="btn btn-sm btn-outline-secondary" data-f3-reload>Recarregar</button>',
            '    </div>',
            '    <div class="fwwebex-dev-sub" data-f3-count></div>',
            '    <div class="fwwebex-f3-list" data-f3-list></div>',
            '  </div>',
            '  <div class="fwwebex-dev-footer">',
            '    <span class="fwwebex-dev-sub">Setas cima/baixo navegam &middot; Enter confirma &middot; Esc fecha</span>',
            '    <div class="fwwebex-dev-bar">',
            '      <button type="button" class="btn btn-sm btn-primary" data-f3-select>Selecionar</button>',
            '      <button type="button" class="btn btn-sm btn-outline-secondary" data-dev-close>Cancelar</button>',
            '    </div>',
            '  </div>',
            '</div>'
        ].join('\n');

        var modalEl = backdrop.querySelector('.fwwebex-dev-modal');
        var headerEl = backdrop.querySelector('.fwwebex-dev-header');
        var searchEl = backdrop.querySelector('[data-f3-search]');
        var countEl = backdrop.querySelector('[data-f3-count]');
        var listEl = backdrop.querySelector('[data-f3-list]');

        function close() {
            document.removeEventListener('keydown', onKey);
            if (backdrop.parentNode) backdrop.parentNode.removeChild(backdrop);
        }

        function getFiltered() {
            var q = String(query || '').trim().toUpperCase();
            if (!q) return tables.slice(0, 150);
            return tables.filter(function (t) {
                return (t.table + ' ' + t.alias + ' ' + t.description).toUpperCase().indexOf(q) >= 0;
            }).slice(0, 150);
        }

        function confirmSelection() {
            var list = getFiltered();
            var picked = list[activeIdx] || list[0];
            if (!picked && query.trim()) {
                var raw = cleanIdent(query.trim());
                if (raw) picked = { table: raw, alias: deriveAlias(raw), description: '' };
            }
            if (!picked) return;
            close();
            if (typeof o.onSelect === 'function') o.onSelect(picked);
        }

        function renderList() {
            var list = getFiltered();
            if (activeIdx >= list.length) activeIdx = Math.max(0, list.length - 1);
            countEl.textContent = list.length + ' de ' + tables.length + ' tabela(s)';
            if (!list.length) {
                listEl.innerHTML = '<div class="fwwebex-dev-sub">Nenhuma tabela encontrada. Voce pode pressionar Enter para usar "' + esc(cleanIdent(query)) + '".</div>';
                return;
            }
            listEl.innerHTML = list.map(function (t, idx) {
                var cls = idx === activeIdx ? ' is-active' : '';
                return '<button type="button" class="fwwebex-f3-item' + cls + '" data-f3-idx="' + idx + '">' +
                    '<span><strong>' + esc(t.table) + '</strong>' + (t.alias && t.alias !== t.table ? ' <span class="fwwebex-dev-sub">(' + esc(t.alias) + ')</span>' : '') +
                    (t.description ? ' - ' + esc(t.description) : '') + '</span>' +
                    '<span class="fwwebex-dev-sub">Selecionar</span>' +
                    '</button>';
            }).join('');
            listEl.querySelectorAll('[data-f3-idx]').forEach(function (btn) {
                btn.addEventListener('click', function () {
                    activeIdx = Number(btn.getAttribute('data-f3-idx')) || 0;
                    renderList();
                });
                btn.addEventListener('dblclick', function () {
                    activeIdx = Number(btn.getAttribute('data-f3-idx')) || 0;
                    confirmSelection();
                });
            });
        }

        function onKey(ev) {
            if (ev.key === 'Escape') {
                ev.preventDefault();
                close();
            } else if (ev.key === 'ArrowDown') {
                ev.preventDefault();
                var list = getFiltered();
                if (list.length) { activeIdx = Math.min(list.length - 1, activeIdx + 1); renderList(); }
            } else if (ev.key === 'ArrowUp') {
                ev.preventDefault();
                if (activeIdx > 0) { activeIdx -= 1; renderList(); }
            } else if (ev.key === 'Enter') {
                ev.preventDefault();
                confirmSelection();
            }
        }

        function loadFromBackend(searchTerm) {
            if (typeof o.sendAction !== 'function') return;
            countEl.textContent = 'Consultando catalogo de tabelas...';
            showLoading('Consultando catalogo de tabelas (F3)...', 'Lendo dicionario SX2 / TOP_FILES');
            invokeAction(o.sendAction, 'LIST_TABLES', { search: String(searchTerm || ''), limit: 250, connector: o.connector || 'TOPCONN' }).then(function (res) {
                hideLoading();
                var arr = (res && Array.isArray(res.tables)) ? res.tables : [];
                if (arr.length) {
                    tables = normalizeCatalogTables(arr);
                }
                renderList();
            }).catch(function () {
                hideLoading();
                renderList();
            });
        }

        backdrop.querySelectorAll('[data-dev-close]').forEach(function (b) { b.addEventListener('click', close); });
        backdrop.querySelector('[data-f3-select]').addEventListener('click', confirmSelection);
        backdrop.querySelector('[data-f3-reload]').addEventListener('click', function () { loadFromBackend(query); });
        searchEl.addEventListener('input', function () {
            query = searchEl.value || '';
            activeIdx = 0;
            renderList();
        });

        document.body.appendChild(backdrop);
        attachModalWindow(modalEl, headerEl);
        document.addEventListener('keydown', onKey);
        renderList();
        if (!tables.length && typeof o.sendAction === 'function') {
            loadFromBackend(query);
        }
        setTimeout(function () { try { searchEl.focus(); searchEl.select(); } catch (_e) {} }, 20);
        return { close: close };
    }


    // -------------------------------------------------------------------------
    // Syntax Highlighting: delegacao direta para o modulo core FWWebEx.CodeHighlight
    // -------------------------------------------------------------------------

    function highlightCode(code, lang) {
        if (root.CodeHighlight && typeof root.CodeHighlight.highlight === 'function') {
            return root.CodeHighlight.highlight(code, lang);
        }
        return esc(code);
    }

    function attachCodeHighlight(textareaEl, initialLang, isSmall) {
        if (root.CodeHighlight && typeof root.CodeHighlight.attachOverlay === 'function') {
            return root.CodeHighlight.attachOverlay(textareaEl, initialLang, { small: !!isSmall });
        }
        return {
            setValue: function (v) { if (textareaEl) textareaEl.value = String(v || ''); },
            setLang: function () {},
            sync: function () {}
        };
    }

    function openCodeGenModal(opts) {
        if (typeof document === 'undefined') return;
        var o = opts || {};
        var templates = [
            { id: 'beginsql', label: 'BeginSql', ext: '.tlpp', fn: function () { return generateBeginSql(o); } },
            { id: 'prep', label: 'FWPreparedStatement', ext: '.tlpp', fn: function () { return generatePreparedStatement(o); } },
            { id: 'tcgenqry', label: 'TCGenQry', ext: '.tlpp', fn: function () { return generateTCGenQry(o); } },
            { id: 'browse', label: 'WebExBrowse', ext: '.tlpp', fn: function () { return generateWebExBrowseSkeleton(o); } },
            { id: 'formview', label: 'WebExFormView', ext: '.tlpp', fn: function () { return generateWebExFormViewSkeleton(o); } },
            { id: 'report', label: 'WebExReport', ext: '.tlpp', fn: function () { return generateWebExReportSkeleton(o); } },
            { id: 'insert', label: 'INSERT (Linhas)', ext: '.sql', fn: function () { return generateRowsDml(o, 'INSERT'); } },
            { id: 'update', label: 'UPDATE (Linhas)', ext: '.sql', fn: function () { return generateRowsDml(o, 'UPDATE'); } }
        ];
        var activeId = o.initialTemplate || 'beginsql';

        var backdrop = document.createElement('div');
        backdrop.className = 'fwwebex-dev-backdrop';
        backdrop.innerHTML = [
            '<div class="fwwebex-dev-modal" role="dialog" aria-modal="true" aria-label="Gerador de Codigo AdvPL/TL++">',
            '  <div class="fwwebex-dev-header">',
            '    <div>',
            '      <h5 class="fwwebex-dev-title">Gerador de Codigo AdvPL / TL++</h5>',
            '      <div class="fwwebex-dev-sub">Origem: ' + esc(o.table || 'Console SQL') + ' (' + normalizeFields(o).length + ' campo(s))</div>',
            '    </div>',
            '    <button type="button" class="btn btn-sm btn-outline-secondary" data-dev-close>&times;</button>',
            '  </div>',
            '  <div class="fwwebex-dev-body">',
            '    <div class="fwwebex-dev-tabs" data-dev-tabs></div>',
            '    <textarea class="fwwebex-dev-code" data-dev-code spellcheck="false"></textarea>',
            '  </div>',
            '  <div class="fwwebex-dev-footer">',
            '    <span class="fwwebex-dev-sub" data-dev-status>Pronto para copiar ou baixar.</span>',
            '    <div class="fwwebex-dev-bar">',
            '      <button type="button" class="btn btn-sm btn-outline-secondary" data-dev-download>Baixar Arquivo</button>',
            '      <button type="button" class="btn btn-sm btn-primary" data-dev-copy>Copiar Codigo</button>',
            '      <button type="button" class="btn btn-sm btn-outline-secondary" data-dev-close>Fechar</button>',
            '    </div>',
            '  </div>',
            '</div>'
        ].join('\n');

        var tabsEl = backdrop.querySelector('[data-dev-tabs]');
        var codeEl = backdrop.querySelector('[data-dev-code]');
        var statusEl = backdrop.querySelector('[data-dev-status]');
        var codeViewer = attachCodeHighlight(codeEl, 'advpl', false);

        function renderCode() {
            tabsEl.innerHTML = templates.map(function (t) {
                return '<button type="button" class="fwwebex-dev-tab' + (t.id === activeId ? ' active' : '') + '" data-dev-tpl="' + t.id + '">' + esc(t.label) + '</button>';
            }).join('');
            var cur = templates.filter(function (t) { return t.id === activeId; })[0] || templates[0];
            var curLang = cur.ext === '.sql' ? 'sql' : 'advpl';
            codeViewer.setValue(cur.fn(), curLang);
            tabsEl.querySelectorAll('[data-dev-tpl]').forEach(function (b) {
                b.addEventListener('click', function () {
                    activeId = b.getAttribute('data-dev-tpl');
                    renderCode();
                });
            });
        }

        function close() { if (backdrop.parentNode) backdrop.parentNode.removeChild(backdrop); }
        backdrop.querySelectorAll('[data-dev-close]').forEach(function (b) { b.addEventListener('click', close); });
        var _mdOnBg = false;
        backdrop.addEventListener('mousedown', function (ev) { _mdOnBg = (ev.target === backdrop); });
        backdrop.addEventListener('click', function (ev) { if (_mdOnBg && ev.target === backdrop) close(); _mdOnBg = false; });
        backdrop.querySelector('[data-dev-copy]').addEventListener('click', function () {
            copyText(codeEl.value, function () {
                statusEl.textContent = 'Codigo copiado para a area de transferencia.';
            });
        });
        backdrop.querySelector('[data-dev-download]').addEventListener('click', function () {
            var cur = templates.filter(function (t) { return t.id === activeId; })[0] || templates[0];
            var base = deriveAlias(o.table || 'query').toLowerCase();
            downloadText(base + '_' + cur.id + cur.ext, codeEl.value);
            statusEl.textContent = 'Arquivo gerado: ' + base + '_' + cur.id + cur.ext;
        });

        var rpoRunner = null;
        if (root.RpoCompiler && typeof root.RpoCompiler.attachToCodeModal === 'function' && typeof o.sendAction === 'function') {
            rpoRunner = root.RpoCompiler.attachToCodeModal({
                bodyEl: backdrop.querySelector('.fwwebex-dev-body'),
                footerBarEl: backdrop.querySelector('.fwwebex-dev-footer .fwwebex-dev-bar'),
                getSource: function () { return codeEl.value; },
                isAdvplTab: function () {
                    var cur = templates.filter(function (t) { return t.id === activeId; })[0] || templates[0];
                    return cur && cur.ext === '.tlpp';
                },
                sendAction: o.sendAction,
                onStatus: function (msg) { statusEl.textContent = msg; }
            });
            var origRenderCode = renderCode;
            renderCode = function () {
                origRenderCode();
                if (rpoRunner) rpoRunner.syncVisibility();
            };
        }

        renderCode();
        document.body.appendChild(backdrop);
        attachModalWindow(backdrop.querySelector('.fwwebex-dev-modal'), backdrop.querySelector('.fwwebex-dev-header'));
    }

    // -------------------------------------------------------------------------
    // Modal 2: Gerador de JOINs via SX9
    // -------------------------------------------------------------------------

    function openJoinBuilderModal(opts) {
        if (typeof document === 'undefined') return;
        var o = opts || {};
        var baseAlias = deriveAlias(o.table || o.alias || '');
        var baseInfo = {
            table: cleanIdent(o.table || baseAlias),
            alias: baseAlias,
            filialField: deriveFilialField(baseAlias)
        };
        var activeAnchor = {
            table: baseInfo.table,
            alias: baseInfo.alias,
            filialField: baseInfo.filialField
        };
        var filterDir = 'ALL';
        var outputMode = 'SQL';
        var includeFilial = true;
        var includeNotDel = true;
        var activeOrderNum = String(o.activeIndexOrder || '').trim();
        var activeOrderKey = String(o.activeIndexKey || '').trim();
        if (!activeOrderKey) {
            var rawOrder = String(o.orderBy || '').trim();
            if (rawOrder && rawOrder.toUpperCase() !== 'R_E_C_N_O_') {
                activeOrderKey = rawOrder;
            }
        }
        var includeOrderBy = !!activeOrderKey;
        var manualSeq = 0;
        var isPruning = false;
        var selectedColumns = [];
        var extraWhere = '';
        var whereNodes = [];
        var metaCache = {};
        if (Array.isArray(o.metaFields) && o.metaFields.length && baseInfo.table) {
            metaCache[baseInfo.table] = o.metaFields.slice();
        }

        var backdrop = document.createElement('div');
        backdrop.className = 'fwwebex-dev-backdrop';
        backdrop.innerHTML = [
            '<div class="fwwebex-dev-modal" role="dialog" aria-modal="true" aria-label="Gerador de JOINs SX9">',
            '  <div class="fwwebex-dev-header">',
            '    <div>',
            '      <h5 class="fwwebex-dev-title">Gerador de JOINs (Dicionario SX9)</h5>',
            '      <div class="fwwebex-dev-sub" data-sx9-base-label>Tabela base: <strong>' + esc(baseInfo.table) + '</strong> (' + esc(baseAlias) + ')' + (activeOrderKey ? (' | Indice ' + (activeOrderNum ? ('[' + esc(activeOrderNum) + '] ') : '') + '<code>' + esc(activeOrderKey) + '</code>') : '') + '</div>',
            '    </div>',
            '    <button type="button" class="btn btn-sm btn-outline-secondary" data-dev-close>&times;</button>',
            '  </div>',
            '  <div class="fwwebex-dev-body">',
            '    <div class="fwwebex-dev-bar">',
            '      <button type="button" class="btn btn-sm btn-outline-primary" data-sx9-base-f3 title="Selecionar/trocar tabela base (F3)">Base (F3)</button>',
            '      <button type="button" class="btn btn-sm btn-outline-success" data-sx9-add-f3 title="Adicionar tabela manualmente ao JOIN (F3)">+ JOIN (F3)</button>',
            '      <button type="button" class="btn btn-sm btn-outline-info" data-sx9-cols title="Escolher colunas do SELECT (substitui *)">Colunas (SELECT)</button>',
            '      <button type="button" class="btn btn-sm btn-outline-warning" data-sx9-where title="Montar filtros complementares do WHERE">Filtros (WHERE)</button>',
            '      <select class="form-select form-select-sm" style="width:auto;min-width:235px;" data-sx9-dir>',
            '        <option value="ALL">Todas direcoes</option>',
            '        <option value="CHILD">Filhas (X9_DOM -&gt; X9_CDOM)</option>',
            '        <option value="PARENT">Pais (X9_CDOM -&gt; X9_DOM)</option>',
            '      </select>',
            '      <label class="small d-flex align-items-center gap-1"><input type="checkbox" checked data-sx9-filial> Incluir *_FILIAL</label>',
            '      <label class="small d-flex align-items-center gap-1"><input type="checkbox" checked data-sx9-notdel> Incluir D_E_L_E_T_</label>',
            '      <label class="small d-flex align-items-center gap-1" data-sx9-orderby-lbl title="' + esc(activeOrderKey ? ('Usar ordem ativa: ' + (activeOrderNum ? ('[' + activeOrderNum + '] ') : '') + activeOrderKey) : 'Incluir ORDER BY padrao (R_E_C_N_O_)') + '"><input type="checkbox"' + (includeOrderBy ? ' checked' : '') + ' data-sx9-orderby> Incluir ORDER BY</label>',
            '      <div class="fwwebex-dev-tabs ms-auto">',
            '        <button type="button" class="fwwebex-dev-tab active" data-sx9-mode="SQL">SQL (Console)</button>',
            '        <button type="button" class="fwwebex-dev-tab" data-sx9-mode="BEGINSQL">BeginSql (AdvPL)</button>',
            '      </div>',
            '    </div>',
            '    <div class="fwwebex-sx9-anchors" data-sx9-anchors></div>',
            '    <div class="fwwebex-dev-split">',
            '      <div class="fwwebex-dev-panel" data-sx9-picker-host></div>',
            '      <div class="fwwebex-dev-panel">',
            '        <div class="fwwebex-dev-sub">Preview do SQL gerado</div>',
            '        <textarea class="fwwebex-dev-code" style="min-height:280px;" data-sx9-preview spellcheck="false"></textarea>',
            '      </div>',
            '    </div>',
            '  </div>',
            '  <div class="fwwebex-dev-footer">',
            '    <span class="fwwebex-dev-sub" data-sx9-status>Selecione 1 ou mais relacionamentos SX9.</span>',
            '    <div class="fwwebex-dev-bar">',
            '      <button type="button" class="btn btn-sm btn-outline-secondary" data-sx9-copy>Copiar SQL</button>',
            '      <button type="button" class="btn btn-sm btn-outline-info" data-sx9-codegen>Enviar p/ Gerador AdvPL</button>',
            '      <button type="button" class="btn btn-sm btn-primary" data-sx9-open-sql>Abrir no Console SQL</button>',
            '      <button type="button" class="btn btn-sm btn-outline-secondary" data-dev-close>Fechar</button>',
            '    </div>',
            '  </div>',
            '</div>'
        ].join('\n');

        var pickerHost = backdrop.querySelector('[data-sx9-picker-host]');
        var anchorsEl = backdrop.querySelector('[data-sx9-anchors]');
        var colsBtn = backdrop.querySelector('[data-sx9-cols]');
        var whereBtn = backdrop.querySelector('[data-sx9-where]');
        var prevEl = backdrop.querySelector('[data-sx9-preview]');
        var statusEl = backdrop.querySelector('[data-sx9-status]');
        var baseLabelEl = backdrop.querySelector('[data-sx9-base-label]');
        var prevViewer = attachCodeHighlight(prevEl, 'sql', false);
        var pickerInst = null;

        function getAvailableAnchors() {
            var list = [{
                alias: baseInfo.alias,
                table: baseInfo.table,
                filialField: baseInfo.filialField,
                isBase: true
            }];
            var seen = {};
            seen[baseInfo.alias] = true;
            var sel = getSelectedRels();
            sel.forEach(function (r) {
                var dir = String(r.direction || 'CHILD').toUpperCase();
                var tgtAlias = resolveRelTargetAlias(r);
                if (!tgtAlias || seen[tgtAlias]) return;
                seen[tgtAlias] = true;
                var tgtTable = cleanIdent(dir === 'CHILD' ? (r.cdomTable || r.targetTable || r.cdom) : (r.domTable || r.targetTable || r.dom));
                var tgtFil = (dir === 'CHILD' ? r.cdomFilialField : r.domFilialField) || deriveFilialField(tgtAlias);
                list.push({
                    alias: tgtAlias,
                    table: tgtTable || tgtAlias,
                    filialField: tgtFil,
                    isBase: false
                });
            });
            return list;
        }

        function renderAnchors() {
            if (!anchorsEl) return;
            var anchors = getAvailableAnchors();
            var exists = anchors.some(function (a) { return a.alias === activeAnchor.alias; });
            if (!exists) {
                activeAnchor = {
                    alias: baseInfo.alias,
                    table: baseInfo.table,
                    filialField: baseInfo.filialField
                };
            }
            var html = ['<span class="fwwebex-sx9-anchor-lbl">Origem SX9:</span>'];
            anchors.forEach(function (a) {
                var act = a.alias === activeAnchor.alias ? ' is-active' : '';
                var lbl = esc(a.alias) + (a.isBase ? ' (Base)' : '');
                html.push('<button type="button" class="fwwebex-sx9-anchor-chip' + act + '" data-sx9-anchor="' + esc(a.alias) + '" title="Consultar relacionamentos SX9 a partir de ' + esc(a.table) + '">' + lbl + '</button>');
            });
            anchorsEl.innerHTML = html.join('');
            anchorsEl.querySelectorAll('[data-sx9-anchor]').forEach(function (btn) {
                btn.addEventListener('click', function () {
                    var targetAl = btn.getAttribute('data-sx9-anchor');
                    var found = anchors.filter(function (x) { return x.alias === targetAl; })[0];
                    if (!found || found.alias === activeAnchor.alias) return;
                    activeAnchor = {
                        alias: found.alias,
                        table: found.table,
                        filialField: found.filialField
                    };
                    renderAnchors();
                    if (pickerInst) {
                        pickerInst.setSearch('', false);
                        pickerInst.reload(false);
                    }
                    statusEl.textContent = 'Listando relacionamentos SX9 a partir de ' + activeAnchor.table + ' (' + activeAnchor.alias + ').';
                });
            });
        }

        function relToOption(r, idx) {
            var srcAlias = deriveAlias(r.sourceAlias || activeAnchor.alias || baseAlias);
            var srcTable = cleanIdent(r.sourceTable || activeAnchor.table || baseInfo.table);
            var srcFil = r.sourceFilialField || activeAnchor.filialField || deriveFilialField(srcAlias);
            var enriched = Object.assign({}, r, {
                sourceAlias: srcAlias,
                sourceTable: srcTable,
                sourceFilialField: srcFil
            });
            var k = srcAlias + '|' + String(r.ident || idx || '0') + '|' + r.dom + '|' + r.cdom + '|' + r.expDom + '|' + (r.expCdom || '');
            var isChild = String(r.direction || '').toUpperCase() === 'CHILD';
            var tgtLabel = r.targetAlias || r.cdom || r.dom;
            var displayLabel = (srcAlias && srcAlias !== baseAlias) ? (srcAlias + ' -> ' + tgtLabel) : tgtLabel;
            return {
                key: k,
                label: displayLabel,
                description: r.targetDesc || '',
                badge: isChild ? 'Filha' : 'Pai',
                codeHint: r.dom + '.' + r.expDom + ' <-> ' + r.cdom + '.' + r.expCdom,
                extraValue: r.joinType || 'INNER',
                data: enriched
            };
        }

        function getSelectedRels() {
            if (!pickerInst) return [];
            return pickerInst.getValue().map(function (it) {
                var base = it.data || {};
                return Object.assign({}, base, { joinType: it.extraValue || 'INNER' });
            });
        }

        function handleSelectionChange() {
            if (isPruning) return;
            if (pickerInst) {
                var pickedItems = pickerInst.getValue();
                var rels = pickedItems.map(function (it) { return it.data || {}; });
                var pruned = pruneOrphanSx9Relations(baseAlias, rels);
                if (pruned.removed.length) {
                    isPruning = true;
                    try {
                        var removedSet = {};
                        pruned.removed.forEach(function (rm) {
                            var match = pickedItems.filter(function (it) { return (it.data || {}) === rm; })[0];
                            if (match && match.key) removedSet[match.key] = true;
                        });
                        Object.keys(removedSet).forEach(function (k) {
                            pickerInst.toggle(k, false);
                        });
                    } finally {
                        isPruning = false;
                    }
                }
            }
            pruneRemovedTableColumns();
            renderAnchors();
            updatePreview();
        }

        function pruneRemovedTableColumns() {
            if (!selectedColumns.length) return;
            var activeAliases = {};
            getAvailableAnchors().forEach(function (a) { activeAliases[a.alias] = true; });
            selectedColumns = selectedColumns.filter(function (col) {
                var p = String(col || '').split('.');
                return p.length === 2 ? !!activeAliases[p[0]] : true;
            });
        }

        function updateQueryButtons() {
            if (colsBtn) {
                colsBtn.textContent = selectedColumns.length ? ('Colunas (' + selectedColumns.length + ')') : 'Colunas (SELECT)';
            }
            if (whereBtn) {
                whereBtn.textContent = extraWhere ? 'Filtros (WHERE ativo)' : 'Filtros (WHERE)';
            }
        }

        function loadActiveTablesFields() {
            var anchors = getAvailableAnchors();
            var promises = anchors.map(function (a) {
                if (Array.isArray(metaCache[a.table]) && metaCache[a.table].length) {
                    return Promise.resolve({ anchor: a, fields: metaCache[a.table] });
                }
                if (typeof o.sendAction !== 'function') {
                    return Promise.resolve({ anchor: a, fields: [] });
                }
                return invokeAction(o.sendAction, 'TABLE_META', {
                    table: a.table,
                    connector: o.connector || 'TOPCONN'
                }).then(function (res) {
                    var flds = (res && Array.isArray(res.fields)) ? res.fields : [];
                    metaCache[a.table] = flds;
                    return { anchor: a, fields: flds };
                }, function () {
                    return { anchor: a, fields: [] };
                });
            });
            return Promise.all(promises).then(function (results) {
                var outFields = [];
                results.forEach(function (item) {
                    var al = item.anchor.alias;
                    (item.fields || []).forEach(function (f) {
                        var fn = cleanIdent(f && (f.name || f.field || f.data));
                        if (!fn) return;
                        outFields.push({
                            name: al + '.' + fn,
                            alias: al,
                            field: fn,
                            type: (f && f.type) || 'C',
                            title: (f && (f.title || f.description)) || '',
                            size: (f && f.size) || 0
                        });
                    });
                });
                return { anchors: anchors, fields: outFields };
            });
        }

        function openColumnsPicker() {
            if (!root.OptionPicker || typeof root.OptionPicker.openModal !== 'function') return;
            showLoading('Carregando colunas (SX3) das tabelas do JOIN...', 'Consultando metadados das tabelas ativas');
            loadActiveTablesFields().then(function (ctx) {
                hideLoading();
                if (!ctx.fields.length) {
                    statusEl.textContent = 'Nao foi possivel carregar metadados das colunas.';
                    return;
                }
                var options = ctx.fields.map(function (f) {
                    return {
                        key: f.name,
                        label: f.name,
                        badge: f.alias,
                        description: (f.title ? (f.title + ' ') : '') + '(' + f.type + (f.size ? (',' + f.size) : '') + ')'
                    };
                });
                root.OptionPicker.openModal({
                    title: 'Selecionar Colunas (SELECT)',
                    subtitle: 'Tabelas ativas: ' + ctx.anchors.map(function (a) { return a.alias; }).join(', ') + ' (vazio = ALIAS.*)',
                    searchPlaceholder: 'Filtrar por alias, campo ou titulo...',
                    mode: 'MULTIPLE',
                    enableSearch: true,
                    enableSelectAll: true,
                    enableClear: true,
                    enableInvert: true,
                    enableSummary: true,
                    pageSize: 80,
                    options: options,
                    selected: selectedColumns.slice(),
                    confirmLabel: 'Aplicar Colunas',
                    onConfirm: function (picked) {
                        selectedColumns = (Array.isArray(picked) ? picked : []).map(function (it) { return it.key; });
                        updatePreview();
                    }
                });
            });
        }

        function openWhereFilterBuilder() {
            if (!root.FilterBuilder || typeof root.FilterBuilder.openModal !== 'function') return;
            showLoading('Carregando campos (SX3) para o FilterBuilder...', 'Consultando metadados das tabelas ativas');
            loadActiveTablesFields().then(function (ctx) {
                hideLoading();
                if (!ctx.fields.length) {
                    statusEl.textContent = 'Nao foi possivel carregar campos para montar filtros.';
                    return;
                }
                var baseConds = [];
                if (includeFilial && baseInfo.filialField && outputMode === 'BEGINSQL') {
                    baseConds.push(baseAlias + '.' + baseInfo.filialField + ' = %xFilial:' + baseAlias + '%');
                }
                if (includeNotDel) {
                    baseConds.push(outputMode === 'BEGINSQL' ? (baseAlias + '.%NotDel%') : (baseAlias + ".D_E_L_E_T_ = ' '"));
                }
                root.FilterBuilder.openModal({
                    title: 'Filtros Complementares (WHERE)',
                    table: baseInfo.table,
                    parentTable: ctx.anchors.map(function (a) { return a.alias; }).join(' + '),
                    baseWhere: baseConds.join(' AND '),
                    fields: ctx.fields.map(function (f) {
                        return { name: f.name, type: f.type, title: f.title || f.field };
                    }),
                    initialNodes: whereNodes.length ? JSON.parse(JSON.stringify(whereNodes)) : undefined,
                    applyLabel: 'Aplicar no WHERE',
                    onApply: function (res) {
                        extraWhere = (res && res.extraWhere) ? String(res.extraWhere).trim() : '';
                        whereNodes = (res && Array.isArray(res.nodes)) ? JSON.parse(JSON.stringify(res.nodes)) : [];
                        updatePreview();
                    }
                });
            });
        }

        function updatePreview() {
            var sel = getSelectedRels();
            var built = buildSx9JoinSql(baseInfo, sel, {
                mode: outputMode,
                includeFilial: includeFilial,
                includeNotDel: includeNotDel,
                selectedColumns: selectedColumns,
                extraWhere: extraWhere,
                orderBy: includeOrderBy ? (activeOrderKey || 'R_E_C_N_O_') : ''
            });
            prevViewer.setValue(built.sql, outputMode === 'BEGINSQL' ? 'advpl' : 'sql');
            updateQueryButtons();
            var parts = [sel.length + ' relacionamento(s)'];
            if (selectedColumns.length) parts.push(selectedColumns.length + ' coluna(s)');
            if (extraWhere) parts.push('WHERE complementar');
            if (includeOrderBy) parts.push('ORDER BY (' + (activeOrderNum ? ('Indice ' + activeOrderNum) : (activeOrderKey ? 'Indice ativo' : 'R_E_C_N_O_')) + ')');
            if (built.warnings.length) parts.push(built.warnings.length + ' aviso(s) SX9');
            statusEl.textContent = parts.join(' | ') + '.';
        }

        function close() {
            document.removeEventListener('keydown', onSx9Key);
            if (backdrop.parentNode) backdrop.parentNode.removeChild(backdrop);
        }
        backdrop.querySelectorAll('[data-dev-close]').forEach(function (b) { b.addEventListener('click', close); });
        var _mdOnBg = false;
        backdrop.addEventListener('mousedown', function (ev) { _mdOnBg = (ev.target === backdrop); });
        backdrop.addEventListener('click', function (ev) { if (_mdOnBg && ev.target === backdrop) close(); _mdOnBg = false; });

        backdrop.querySelector('[data-sx9-dir]').addEventListener('change', function (ev) {
            filterDir = ev.target.value || 'ALL';
            if (pickerInst) pickerInst.reload(false);
        });
        backdrop.querySelector('[data-sx9-filial]').addEventListener('change', function (ev) {
            includeFilial = !!ev.target.checked;
            updatePreview();
        });
        backdrop.querySelector('[data-sx9-notdel]').addEventListener('change', function (ev) {
            includeNotDel = !!ev.target.checked;
            updatePreview();
        });
        var orderByChk = backdrop.querySelector('[data-sx9-orderby]');
        var orderByLbl = backdrop.querySelector('[data-sx9-orderby-lbl]');
        if (orderByChk) {
            orderByChk.addEventListener('change', function (ev) {
                includeOrderBy = !!ev.target.checked;
                updatePreview();
            });
        }
        backdrop.querySelectorAll('[data-sx9-mode]').forEach(function (b) {
            b.addEventListener('click', function () {
                outputMode = b.getAttribute('data-sx9-mode') || 'SQL';
                backdrop.querySelectorAll('[data-sx9-mode]').forEach(function (x) {
                    x.classList.toggle('active', x.getAttribute('data-sx9-mode') === outputMode);
                });
                updatePreview();
            });
        });
        backdrop.querySelector('[data-sx9-copy]').addEventListener('click', function () {
            copyText(prevEl.value, function () { statusEl.textContent = 'SQL copiado para a area de transferencia.'; });
        });
        backdrop.querySelector('[data-sx9-open-sql]').addEventListener('click', function () {
            var built = buildSx9JoinSql(baseInfo, getSelectedRels(), {
                mode: 'SQL',
                includeFilial: includeFilial,
                includeNotDel: includeNotDel,
                selectedColumns: selectedColumns,
                extraWhere: extraWhere,
                orderBy: includeOrderBy ? (activeOrderKey || 'R_E_C_N_O_') : ''
            });
            close();
            if (typeof o.onOpenSql === 'function') o.onOpenSql(built.sql);
        });
        backdrop.querySelector('[data-sx9-codegen]').addEventListener('click', function () {
            var sqlForCode = prevEl.value;
            close();
            openCodeGenModal({
                table: baseInfo.table,
                alias: baseAlias,
                sqlText: sqlForCode,
                metaFields: o.metaFields || [],
                sendAction: o.sendAction,
                initialTemplate: outputMode === 'BEGINSQL' ? 'beginsql' : 'prep'
            });
        });

        function openBaseF3() {
            openTableLookupF3({
                title: 'Consulta F3 - Selecionar Tabela Base',
                tables: o.tables || [],
                sendAction: o.sendAction,
                connector: o.connector || 'TOPCONN',
                onSelect: function (picked) {
                    baseAlias = deriveAlias(picked.alias || picked.table);
                    baseInfo = {
                        table: cleanIdent(picked.table || baseAlias),
                        alias: baseAlias,
                        filialField: deriveFilialField(baseAlias)
                    };
                    activeAnchor = {
                        table: baseInfo.table,
                        alias: baseInfo.alias,
                        filialField: baseInfo.filialField
                    };
                    selectedColumns = [];
                    extraWhere = '';
                    whereNodes = [];
                    activeOrderKey = '';
                    activeOrderNum = '';
                    includeOrderBy = false;
                    if (orderByChk) orderByChk.checked = false;
                    if (orderByLbl) orderByLbl.setAttribute('title', 'Incluir ORDER BY padrao (R_E_C_N_O_)');
                    if (baseLabelEl) {
                        baseLabelEl.innerHTML = 'Tabela base: <strong>' + esc(baseInfo.table) + '</strong> (' + esc(baseAlias) + ')';
                    }
                    if (pickerInst) pickerInst.reload(true);
                    renderAnchors();
                    updatePreview();
                }
            });
        }

        function openManualJoinF3() {
            openTableLookupF3({
                title: 'Consulta F3 - Adicionar Tabela ao JOIN',
                tables: o.tables || [],
                sendAction: o.sendAction,
                connector: o.connector || 'TOPCONN',
                onSelect: function (picked) {
                    var tgtAlias = deriveAlias(picked.alias || picked.table);
                    var tgtTable = cleanIdent(picked.table || tgtAlias);
                    if (!tgtAlias) return;
                    manualSeq++;
                    var srcAl = activeAnchor.alias || baseAlias;
                    var srcTbl = activeAnchor.table || baseInfo.table;
                    var srcFil = activeAnchor.filialField || baseInfo.filialField;
                    var domKey = (srcAl.charAt(0) === 'S' ? srcAl.slice(1) : srcAl) + '_MAT';
                    var cdomKey = (tgtAlias.charAt(0) === 'S' ? tgtAlias.slice(1) : tgtAlias) + '_MAT';
                    var manualRel = {
                        ident: 'F3_' + manualSeq,
                        direction: 'CHILD',
                        sourceAlias: srcAl,
                        sourceTable: srcTbl,
                        sourceFilialField: srcFil,
                        dom: srcAl,
                        cdom: tgtAlias,
                        domTable: srcTbl,
                        cdomTable: tgtTable,
                        domFilialField: srcFil,
                        cdomFilialField: deriveFilialField(tgtAlias),
                        expDom: domKey,
                        expCdom: cdomKey,
                        targetAlias: tgtAlias,
                        targetTable: tgtTable,
                        targetDesc: (picked.description ? picked.description + ' ' : '') + '[Manual F3]',
                        propri: 'U',
                        joinType: 'LEFT'
                    };
                    if (pickerInst) {
                        pickerInst.addOption(relToOption(manualRel, manualSeq), true);
                    }
                    statusEl.textContent = 'JOIN manual adicionado para ' + tgtTable + ' (' + tgtAlias + '). Ajuste a condicao ON no preview se necessario.';
                }
            });
        }

        backdrop.querySelector('[data-sx9-base-f3]').addEventListener('click', openBaseF3);
        backdrop.querySelector('[data-sx9-add-f3]').addEventListener('click', openManualJoinF3);
        if (colsBtn) colsBtn.addEventListener('click', openColumnsPicker);
        if (whereBtn) whereBtn.addEventListener('click', openWhereFilterBuilder);

        function onSx9Key(ev) {
            if (ev.key === 'F3') {
                ev.preventDefault();
                openManualJoinF3();
            }
        }
        document.addEventListener('keydown', onSx9Key);

        document.body.appendChild(backdrop);
        attachModalWindow(backdrop.querySelector('.fwwebex-dev-modal'), backdrop.querySelector('.fwwebex-dev-header'));

        // Monta o componente core reutilizavel FWWebEx.OptionPicker no painel SX9
        if (root.OptionPicker && typeof root.OptionPicker.mount === 'function') {
            var pickerCfg = {
                container: pickerHost,
                hideHeader: true,
                borderless: true,
                searchPlaceholder: 'Filtrar SX9...',
                mode: 'MULTIPLE',
                reversible: true,
                enableSearch: true,
                enableSelectAll: false,
                enableClear: true,
                enableInvert: false,
                enableRevert: false,
                enableSummary: true,
                hideEmptySummary: true,
                pageSize: 50,
                extraControl: { choices: ['INNER', 'LEFT'], defaultValue: 'INNER' },
                onChange: function () { handleSelectionChange(); }
            };
            if (typeof o.sendAction === 'function') {
                pickerCfg.onLoadPage = function (req) {
                    var queryTable = activeAnchor.table || baseInfo.table;
                    if (!req.offset) {
                        showLoading('Carregando relacionamentos SX9 de ' + queryTable + '...', 'Consultando dicionario Protheus (SX9)');
                    }
                    return invokeAction(o.sendAction, 'TABLE_RELATIONS', {
                        table: queryTable,
                        connector: o.connector || 'TOPCONN',
                        search: req.search || '',
                        direction: filterDir,
                        limit: req.limit || 50,
                        offset: req.offset || 0
                    }).then(function (res) {
                        hideLoading();
                        var rels = (res && Array.isArray(res.relations)) ? res.relations : [];
                        return {
                            items: rels.map(relToOption),
                            total: (res && typeof res.total === 'number') ? res.total : rels.length,
                            hasMore: !!(res && res.hasMore)
                        };
                    }, function () {
                        hideLoading();
                        return { items: [], total: 0, hasMore: false };
                    });
                };
            } else {
                pickerCfg.options = (Array.isArray(o.relations) ? o.relations : []).map(relToOption);
            }
            pickerInst = root.OptionPicker.mount(pickerCfg);
        }
        renderAnchors();
        updatePreview();
    }

    // -------------------------------------------------------------------------
    // Modal 3: Prompt de Parametros (:PARAM) estilo WebExParamBox
    // -------------------------------------------------------------------------

    function openParamPromptModal(opts) {
        if (typeof document === 'undefined') return;
        var o = opts || {};
        var sql = String(o.sql || '');
        var params = extractSqlParams(sql);
        if (!params.length) {
            if (typeof o.onExecute === 'function') o.onExecute(sql);
            return;
        }
        var values = {};
        var types = {};
        params.forEach(function (p) {
            values[p] = '';
            types[p] = /DAT|DT_|EMIS|VIG/i.test(p) ? 'DATE' : (/VAL|QTD|NUM|REC|ANO|MES|SEQ/i.test(p) ? 'NUMBER' : 'TEXT');
        });

        var backdrop = document.createElement('div');
        backdrop.className = 'fwwebex-dev-backdrop';
        backdrop.innerHTML = [
            '<div class="fwwebex-dev-modal fwwebex-dev-modal-sm" role="dialog" aria-modal="true" aria-label="Parametros da Query">',
            '  <div class="fwwebex-dev-header">',
            '    <div>',
            '      <h5 class="fwwebex-dev-title">Parametros da Query (:PARAM)</h5>',
            '      <div class="fwwebex-dev-sub">' + esc(o.title || 'Preencha os parametros antes de executar') + '</div>',
            '    </div>',
            '    <button type="button" class="btn btn-sm btn-outline-secondary" data-dev-close>&times;</button>',
            '  </div>',
            '  <div class="fwwebex-dev-body">',
            '    <div class="d-flex flex-column gap-2" data-param-fields></div>',
            '    <div>',
            '      <div class="fwwebex-dev-sub mb-1">Preview da Query Resolvida</div>',
            '      <textarea class="fwwebex-dev-code" style="min-height:110px;" data-param-preview readonly></textarea>',
            '    </div>',
            '  </div>',
            '  <div class="fwwebex-dev-footer">',
            '    <span class="fwwebex-dev-sub">' + params.length + ' parametro(s) detectado(s)</span>',
            '    <div class="fwwebex-dev-bar">',
            '      <button type="button" class="btn btn-sm btn-outline-secondary" data-dev-close>Cancelar</button>',
            '      <button type="button" class="btn btn-sm btn-primary" data-param-run>Executar no Console SQL</button>',
            '    </div>',
            '  </div>',
            '</div>'
        ].join('\n');

        var fieldsEl = backdrop.querySelector('[data-param-fields]');
        var prevEl = backdrop.querySelector('[data-param-preview]');

        function refreshPreview() {
            prevEl.value = interpolateSqlParams(sql, values, types);
        }

        fieldsEl.innerHTML = params.map(function (p) {
            var tp = types[p];
            return [
                '<div class="d-flex align-items-center gap-2">',
                '  <code style="min-width:130px;">:' + esc(p) + '</code>',
                '  <select class="form-select form-select-sm" style="max-width:125px;" data-param-type="' + esc(p) + '">',
                '    <option value="TEXT"' + (tp === 'TEXT' ? ' selected' : '') + '>Texto</option>',
                '    <option value="NUMBER"' + (tp === 'NUMBER' ? ' selected' : '') + '>Numero</option>',
                '    <option value="DATE"' + (tp === 'DATE' ? ' selected' : '') + '>Data</option>',
                '    <option value="RAW_IN"' + (tp === 'RAW_IN' ? ' selected' : '') + '>Lista (IN)</option>',
                '  </select>',
                '  <input type="text" class="form-control form-control-sm" placeholder="Valor de :' + esc(p) + '" data-param-val="' + esc(p) + '">',
                '</div>'
            ].join('\n');
        }).join('\n');

        fieldsEl.querySelectorAll('[data-param-val]').forEach(function (inp) {
            inp.addEventListener('input', function () {
                values[inp.getAttribute('data-param-val')] = inp.value;
                refreshPreview();
            });
        });
        fieldsEl.querySelectorAll('[data-param-type]').forEach(function (sel) {
            sel.addEventListener('change', function () {
                types[sel.getAttribute('data-param-type')] = sel.value;
                refreshPreview();
            });
        });

        function close() { if (backdrop.parentNode) backdrop.parentNode.removeChild(backdrop); }
        backdrop.querySelectorAll('[data-dev-close]').forEach(function (b) { b.addEventListener('click', close); });
        var _mdOnBg = false;
        backdrop.addEventListener('mousedown', function (ev) { _mdOnBg = (ev.target === backdrop); });
        backdrop.addEventListener('click', function (ev) { if (_mdOnBg && ev.target === backdrop) close(); _mdOnBg = false; });
        backdrop.querySelector('[data-param-run]').addEventListener('click', function () {
            var resolved = interpolateSqlParams(sql, values, types);
            close();
            if (typeof o.onExecute === 'function') o.onExecute(resolved);
        });

        refreshPreview();
        document.body.appendChild(backdrop);
        attachModalWindow(backdrop.querySelector('.fwwebex-dev-modal'), backdrop.querySelector('.fwwebex-dev-header'));
        var firstInp = fieldsEl.querySelector('[data-param-val]');
        if (firstInp) firstInp.focus();
    }

    // -------------------------------------------------------------------------
    // Modal 4: Biblioteca de Queries Favoritas (:PARAM)
    // -------------------------------------------------------------------------

    function openFavoritesModal(opts) {
        if (typeof document === 'undefined') return;
        var o = opts || {};
        var favs = [];
        var search = '';

        var backdrop = document.createElement('div');
        backdrop.className = 'fwwebex-dev-backdrop';
        backdrop.innerHTML = [
            '<div class="fwwebex-dev-modal" role="dialog" aria-modal="true" aria-label="Queries Favoritas">',
            '  <div class="fwwebex-dev-header">',
            '    <div>',
            '      <h5 class="fwwebex-dev-title">Biblioteca de Queries Favoritas (:PARAM)</h5>',
            '      <div class="fwwebex-dev-sub">Persistido no perfil do usuario (WebExStateStore) com preenchimento guiado de parametros</div>',
            '    </div>',
            '    <button type="button" class="btn btn-sm btn-outline-secondary" data-dev-close>&times;</button>',
            '  </div>',
            '  <div class="fwwebex-dev-body">',
            '    <div class="fwwebex-dev-panel">',
            '      <div class="fwwebex-dev-bar">',
            '        <input type="text" class="form-control form-control-sm" style="max-width:240px;" placeholder="Nome da query favorita..." data-fav-name>',
            '        <input type="text" class="form-control form-control-sm" style="max-width:150px;" placeholder="Tag (ex: Fiscal)" data-fav-tag>',
            '        <button type="button" class="btn btn-sm btn-primary" data-fav-save>Salvar Query</button>',
            '      </div>',
            '      <textarea class="fwwebex-dev-code" style="min-height:90px;" placeholder="SELECT ... WHERE B1_FILIAL = :FILIAL AND B1_COD = :PRODUTO" data-fav-sql spellcheck="false">' + esc(o.currentSql || '') + '</textarea>',
            '    </div>',
            '    <div class="fwwebex-dev-bar">',
            '      <input type="search" class="form-control form-control-sm" style="max-width:280px;" placeholder="Buscar nos favoritos..." data-fav-search>',
            '      <span class="fwwebex-dev-sub ms-auto" data-fav-count>Carregando...</span>',
            '    </div>',
            '    <div class="fwwebex-dev-fav-list" data-fav-list></div>',
            '  </div>',
            '  <div class="fwwebex-dev-footer">',
            '    <span class="fwwebex-dev-sub" data-fav-status>Dica: use :PARAM na query para abrir o prompt automatico de parametros.</span>',
            '    <button type="button" class="btn btn-sm btn-outline-secondary" data-dev-close>Fechar</button>',
            '  </div>',
            '</div>'
        ].join('\n');

        var listEl = backdrop.querySelector('[data-fav-list]');
        var countEl = backdrop.querySelector('[data-fav-count]');
        var statusEl = backdrop.querySelector('[data-fav-status]');
        var nameInp = backdrop.querySelector('[data-fav-name]');
        var tagInp = backdrop.querySelector('[data-fav-tag]');
        var sqlInp = backdrop.querySelector('[data-fav-sql]');
        var favSqlViewer = attachCodeHighlight(sqlInp, 'sql', true);

        function renderFavs() {
            var q = search.trim().toLowerCase();
            var filtered = favs.filter(function (f) {
                if (!q) return true;
                return [f.name, f.tag, f.sql].join(' ').toLowerCase().indexOf(q) >= 0;
            });
            countEl.textContent = filtered.length + ' favorita(s)';
            if (!filtered.length) {
                listEl.innerHTML = '<div class="fwwebex-dev-sub">Nenhuma query favorita salva ainda.</div>';
                return;
            }
            listEl.innerHTML = filtered.map(function (f) {
                var ps = extractSqlParams(f.sql);
                return [
                    '<div class="fwwebex-dev-fav-item">',
                    '  <div style="min-width:0;flex:1;">',
                    '    <div class="d-flex align-items-center gap-2">',
                    '      <strong>' + esc(f.name) + '</strong>',
                    (f.tag ? '<span class="fwwebex-dev-badge">' + esc(f.tag) + '</span>' : ''),
                    (ps.length ? '<span class="fwwebex-dev-badge fwwebex-dev-badge-child">' + ps.length + ' :PARAM</span>' : ''),
                    '    </div>',
                    '    <div class="fwwebex-dev-fav-sql mt-1">' + highlightCode(String(f.sql || '').replace(/\s+/g, ' '), 'sql') + '</div>',
                    '  </div>',
                    '  <div class="fwwebex-dev-bar">',
                    '    <button type="button" class="btn btn-sm btn-primary" data-fav-run="' + esc(f.id) + '">Executar</button>',
                    '    <button type="button" class="btn btn-sm btn-outline-secondary" data-fav-load="' + esc(f.id) + '">Carregar</button>',
                    '    <button type="button" class="btn btn-sm btn-outline-danger" data-fav-del="' + esc(f.id) + '">Excluir</button>',
                    '  </div>',
                    '</div>'
                ].join('\n');
            }).join('\n');

            listEl.querySelectorAll('[data-fav-run]').forEach(function (b) {
                b.addEventListener('click', function () {
                    var item = favs.filter(function (x) { return x.id === b.getAttribute('data-fav-run'); })[0];
                    if (!item) return;
                    close();
                    openParamPromptModal({
                        title: item.name,
                        sql: item.sql,
                        onExecute: function (resolvedSql) {
                            if (typeof o.onRunSql === 'function') o.onRunSql(resolvedSql);
                        }
                    });
                });
            });
            listEl.querySelectorAll('[data-fav-load]').forEach(function (b) {
                b.addEventListener('click', function () {
                    var item = favs.filter(function (x) { return x.id === b.getAttribute('data-fav-load'); })[0];
                    if (!item) return;
                    close();
                    if (typeof o.onLoadSql === 'function') o.onLoadSql(item.sql);
                });
            });
            listEl.querySelectorAll('[data-fav-del]').forEach(function (b) {
                b.addEventListener('click', function () {
                    var id = b.getAttribute('data-fav-del');
                    favs = favs.filter(function (x) { return x.id !== id; });
                    persistFavorites(o.sendAction, favs).then(function () {
                        statusEl.textContent = 'Query favorita removida.';
                        renderFavs();
                    });
                });
            });
        }

        function close() { if (backdrop.parentNode) backdrop.parentNode.removeChild(backdrop); }
        backdrop.querySelectorAll('[data-dev-close]').forEach(function (b) { b.addEventListener('click', close); });
        var _mdOnBg = false;
        backdrop.addEventListener('mousedown', function (ev) { _mdOnBg = (ev.target === backdrop); });
        backdrop.addEventListener('click', function (ev) { if (_mdOnBg && ev.target === backdrop) close(); _mdOnBg = false; });
        backdrop.querySelector('[data-fav-search]').addEventListener('input', function (ev) {
            search = ev.target.value || '';
            renderFavs();
        });
        backdrop.querySelector('[data-fav-save]').addEventListener('click', function () {
            var nm = String(nameInp.value || '').trim();
            var sq = String(sqlInp.value || '').trim();
            if (!nm || !sq) {
                statusEl.textContent = 'Informe nome e SQL para salvar nos favoritos.';
                return;
            }
            var entry = {
                id: 'fav_' + Date.now() + '_' + Math.floor(Math.random() * 1000),
                name: nm,
                tag: String(tagInp.value || '').trim(),
                sql: sq,
                savedAt: new Date().toISOString()
            };
            favs.unshift(entry);
            nameInp.value = '';
            tagInp.value = '';
            persistFavorites(o.sendAction, favs).then(function () {
                statusEl.textContent = 'Query "' + entry.name + '" salva nos favoritos.';
                renderFavs();
            });
        });

        document.body.appendChild(backdrop);
        attachModalWindow(backdrop.querySelector('.fwwebex-dev-modal'), backdrop.querySelector('.fwwebex-dev-header'));
        fetchFavorites(o.sendAction).then(function (items) {
            favs = items;
            renderFavs();
        });
    }

    // -------------------------------------------------------------------------
    // Overlay 5: Command Palette Global (Ctrl+K)
    // -------------------------------------------------------------------------

    function openCommandPalette(opts) {
        if (typeof document === 'undefined') return;
        var existing = document.querySelector('.fwwebex-dev-cmd-backdrop');
        if (existing && existing.parentNode) existing.parentNode.removeChild(existing);

        var o = opts || {};
        var allCommands = Array.isArray(o.commands) ? o.commands.slice() : [];
        var activeIdx = 0;
        var query = '';

        var backdrop = document.createElement('div');
        backdrop.className = 'fwwebex-dev-cmd-backdrop';
        backdrop.innerHTML = [
            '<div class="fwwebex-dev-cmd-box" role="dialog" aria-modal="true" aria-label="Command Palette DBStudio">',
            '  <input type="text" class="fwwebex-dev-cmd-input" placeholder="Digite um comando, tabela, aba ou query favorita... (Esc fecha)" data-cmd-input>',
            '  <div class="fwwebex-dev-cmd-list" data-cmd-list></div>',
            '  <div class="fwwebex-dev-cmd-foot"><span>Setas: navegar | Enter: executar | Esc: fechar</span><span data-cmd-count></span></div>',
            '</div>'
        ].join('\n');

        var inp = backdrop.querySelector('[data-cmd-input]');
        var listEl = backdrop.querySelector('[data-cmd-list]');
        var cntEl = backdrop.querySelector('[data-cmd-count]');

        function close() { if (backdrop.parentNode) backdrop.parentNode.removeChild(backdrop); }

        function getFiltered() {
            var q = query.trim().toLowerCase();
            if (!q) return allCommands.slice(0, 40);
            return allCommands.filter(function (c) {
                var hay = [c.label, c.category, c.keywords, c.detail].join(' ').toLowerCase();
                return hay.indexOf(q) >= 0;
            }).slice(0, 40);
        }

        function renderList() {
            var items = getFiltered();
            if (activeIdx >= items.length) activeIdx = Math.max(0, items.length - 1);
            cntEl.textContent = items.length + ' item(ns)';
            if (!items.length) {
                listEl.innerHTML = '<div class="p-3 fwwebex-dev-sub">Nenhum comando ou tabela encontrado.</div>';
                return;
            }
            listEl.innerHTML = items.map(function (c, i) {
                return [
                    '<button type="button" class="fwwebex-dev-cmd-item' + (i === activeIdx ? ' active' : '') + '" data-cmd-idx="' + i + '">',
                    '  <span><strong>' + esc(c.label) + '</strong>' + (c.detail ? ' <span class="fwwebex-dev-sub">' + esc(c.detail) + '</span>' : '') + '</span>',
                    '  <span class="fwwebex-dev-cmd-cat">' + esc(c.category || 'Acao') + '</span>',
                    '</button>'
                ].join('\n');
            }).join('\n');

            listEl.querySelectorAll('[data-cmd-idx]').forEach(function (b) {
                b.addEventListener('click', function () {
                    var idx = Number(b.getAttribute('data-cmd-idx'));
                    var picked = items[idx];
                    close();
                    if (picked && typeof picked.action === 'function') picked.action();
                });
            });
        }

        inp.addEventListener('input', function () {
            query = inp.value || '';
            activeIdx = 0;
            renderList();
        });
        inp.addEventListener('keydown', function (ev) {
            var items = getFiltered();
            if (ev.key === 'Escape') { ev.preventDefault(); close(); }
            else if (ev.key === 'ArrowDown') { ev.preventDefault(); activeIdx = Math.min(items.length - 1, activeIdx + 1); renderList(); }
            else if (ev.key === 'ArrowUp') { ev.preventDefault(); activeIdx = Math.max(0, activeIdx - 1); renderList(); }
            else if (ev.key === 'Enter' && items[activeIdx]) {
                ev.preventDefault();
                var picked = items[activeIdx];
                close();
                if (typeof picked.action === 'function') picked.action();
            }
        });
        var _mdOnBg = false;
        backdrop.addEventListener('mousedown', function (ev) { _mdOnBg = (ev.target === backdrop); });
        backdrop.addEventListener('click', function (ev) { if (_mdOnBg && ev.target === backdrop) close(); _mdOnBg = false; });

        renderList();
        document.body.appendChild(backdrop);
        inp.focus();
    }

    function lookupPage(inst, opts) {
        return invokeAction(inst, 'LOOKUP_PAGE', opts || {});
    }

    root.DBStudioDev = {
        lookupPage: lookupPage,
        generateBeginSql: generateBeginSql,
        generatePreparedStatement: generatePreparedStatement,
        generateTCGenQry: generateTCGenQry,
        generateWebExBrowseSkeleton: generateWebExBrowseSkeleton,
        generateWebExFormViewSkeleton: generateWebExFormViewSkeleton,
        generateWebExReportSkeleton: generateWebExReportSkeleton,
        generateRowsDml: generateRowsDml,
        parseSx9KeyParts: parseSx9KeyParts,
        buildSx9JoinSql: buildSx9JoinSql,
        orderSx9Relations: orderSx9Relations,
        pruneOrphanSx9Relations: pruneOrphanSx9Relations,
        extractSqlParams: extractSqlParams,
        interpolateSqlParams: interpolateSqlParams,
        fetchFavorites: fetchFavorites,
        openCodeGenModal: openCodeGenModal,
        openJoinBuilderModal: openJoinBuilderModal,
        openParamPromptModal: openParamPromptModal,
        openFavoritesModal: openFavoritesModal,
        highlightCode: highlightCode,
        attachModalWindow: attachModalWindow,
        openTableLookupF3: openTableLookupF3,
        openCommandPalette: openCommandPalette
    };
})(typeof window !== 'undefined' ? window : globalThis);
