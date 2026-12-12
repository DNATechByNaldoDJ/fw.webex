/*
 * FWWebEx :: WebExChart Runtime (Fase 17)
 * Compilar no RPO como resource: fw.webex.chart.js
 * Released to Public Domain.
 */
(function (root) {
    root.FWWebEx = root.FWWebEx || {};
    if (root.FWWebEx.Chart) {
        return;
    }

    const instances = {};

    function escapeXml(str) {
        return String(str == null ? '' : str)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;');
    }

    function resolveTheme() {
        const doc = root.document;
        let accent = '#0d6efd';
        let textColor = 'currentColor';
        let gridColor = 'rgba(128,128,128,0.18)';
        let isDark = false;
        if (doc && doc.documentElement) {
            if (typeof doc.documentElement.getAttribute === 'function') {
                isDark = (doc.documentElement.getAttribute('data-bs-theme') || '').toLowerCase() === 'dark';
            }
            if (typeof root.getComputedStyle === 'function') {
                const cs = root.getComputedStyle(doc.documentElement);
                const totvsRed = (cs.getPropertyValue('--totvs-red') || '').trim();
                const bsPrimary = (cs.getPropertyValue('--bs-primary') || '').trim();
                const totvsText = (cs.getPropertyValue('--totvs-text') || '').trim();
                const bsBody = (cs.getPropertyValue('--bs-body-color') || '').trim();
                if (totvsRed) {
                    accent = totvsRed;
                } else if (bsPrimary) {
                    accent = bsPrimary;
                }
                if (totvsText) {
                    textColor = totvsText;
                } else if (bsBody) {
                    textColor = bsBody;
                } else if (doc.body) {
                    const bcs = root.getComputedStyle(doc.body);
                    if (bcs && bcs.color) {
                        textColor = bcs.color;
                    }
                }
            }
        }
        return {
            accent: accent,
            textColor: textColor,
            gridColor: gridColor,
            isDark: isDark,
            palette: [accent, '#198754', '#ffc107', '#0dcaf0', '#6f42c1', '#fd7e14', '#20c997', '#d63384']
        };
    }

    function formatValue(val, mask) {
        const num = Number(val);
        if (!Number.isFinite(num)) {
            return String(val || '');
        }
        const m = String(mask || '').trim();
        const formatted = num.toLocaleString('pt-BR', { minimumFractionDigits: m.indexOf('.') >= 0 ? 2 : 0, maximumFractionDigits: 2 });
        if (m.indexOf('R$') >= 0) {
            return 'R$ ' + formatted;
        }
        if (m.indexOf('%') >= 0) {
            return formatted + '%';
        }
        return formatted;
    }

    function sendClick(chartId, payload) {
        const timeout = 20000;
        const reqId = 'ch_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 7);
        const body = Object.assign({}, Object.assign({ targetId: chartId }, payload), { id: reqId });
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
                    if (codeType !== 'FWWEBEX_CHART_CLICK_RESULT') return false;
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
                    finish(new Error('Timeout aguardando ' + 'FWWEBEX_CHART_CLICK_RESULT'));
                }, timeout);
                Promise.resolve().then(function () {
                    if (!settled) return bridge.send('FWWEBEX_CHART_CLICK', JSON.stringify(body));
                }).catch(function (err) {
                    finish(err);
                });
            });
        }

        return new Promise(function (resolve, reject) {
            const ws = root.twebchannel;
            if (!ws || typeof ws.jsToAdvpl !== 'function') {
                resolve({ ok: false });
                return;
            }
            const prev = ws.advplToJs;
            let settled = false;
            const timer = setTimeout(function () {
                if (!settled) {
                    settled = true;
                    reject(new Error('Timeout aguardando ' + 'FWWEBEX_CHART_CLICK_RESULT'));
                }
            }, timeout);
            ws.advplToJs = function (codeType, codeContent) {
                if (codeType === 'FWWEBEX_CHART_CLICK_RESULT') {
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
            ws.jsToAdvpl('FWWEBEX_CHART_CLICK', JSON.stringify(body));
        });
    }

    function dispatchClickResult(chartId, serie, label, value, index) {
        const doc = root.document;
        return sendClick(chartId, { serie: serie, label: label, value: value, index: index }).then(function (res) {
            const statusEl = doc && doc.getElementById ? doc.getElementById(chartId + '_status') : null;
            if (statusEl && res && res.message) {
                statusEl.textContent = res.message;
            }
            if (res && Array.isArray(res.reloadTargets) && root.FWWebEx.Browse && typeof root.FWWebEx.Browse.reloadTargets === 'function') {
                root.FWWebEx.Browse.reloadTargets(res.reloadTargets);
            }
            return res;
        });
    }

    function resolvePalette(cfg, theme) {
        return Array.isArray(cfg.colors) && cfg.colors.length ? cfg.colors : theme.palette;
    }

    // -------------------------------------------------------------------------
    // Motor 1: Chart.js
    // -------------------------------------------------------------------------
    function mountChartJS(chartId, cfg, theme) {
        const doc = root.document;
        const canvas = doc.getElementById(chartId + '_canvas');
        if (!canvas || typeof root.Chart !== 'function') {
            return null;
        }
        const customColors = resolvePalette(cfg, theme);
        const isPie = (cfg.type === 'pie' || cfg.type === 'doughnut');

        const datasets = (cfg.datasets || []).map(function (ds, idx) {
            const baseColor = ds.color || customColors[idx % customColors.length];
            const perPointColors = Array.isArray(ds.colors)
                ? ds.colors.map(function (c, i) { return c || customColors[i % customColors.length]; })
                : customColors;
            return {
                label: ds.label || '',
                data: ds.data || [],
                backgroundColor: isPie || (cfg.datasets.length === 1 && cfg.type === 'bar') ? perPointColors : baseColor,
                borderColor: isPie ? 'rgba(0,0,0,0.08)' : baseColor,
                borderWidth: cfg.type === 'line' ? 2 : 1,
                tension: cfg.type === 'line' ? 0.3 : 0,
                fill: !!ds.fill
            };
        });

        const options = {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: {
                    display: !!cfg.showLegend,
                    position: cfg.legendPos || 'bottom',
                    labels: { color: theme.textColor }
                },
                tooltip: {
                    callbacks: {
                        label: function (ctx) {
                            const lbl = ctx.dataset && ctx.dataset.label ? ctx.dataset.label + ': ' : '';
                            const raw = typeof ctx.parsed === 'object' && ctx.parsed !== null ? ctx.parsed.y : ctx.parsed;
                            return lbl + formatValue(raw, cfg.mask);
                        }
                    }
                }
            }
        };

        if (!isPie) {
            options.scales = {
                x: { ticks: { color: theme.textColor }, grid: { color: theme.gridColor } },
                y: {
                    ticks: {
                        color: theme.textColor,
                        callback: function (v) { return formatValue(v, cfg.mask); }
                    },
                    grid: { color: theme.gridColor }
                }
            };
        }

        if (cfg.clickable) {
            options.onClick = function (evt, elements) {
                if (!elements || !elements.length) return;
                const el = elements[0];
                const ds = datasets[el.datasetIndex] || {};
                const label = (cfg.labels && cfg.labels[el.index]) ? String(cfg.labels[el.index]) : String(el.index + 1);
                const val = Array.isArray(ds.data) ? Number(ds.data[el.index]) : 0;
                dispatchClickResult(chartId, ds.label || '', label, val, el.index + 1);
            };
        }

        const chart = new root.Chart(canvas.getContext('2d'), {
            type: cfg.type || 'bar',
            data: { labels: cfg.labels || [], datasets: datasets },
            options: options
        });
        instances[chartId] = chart;
        return chart;
    }

    // -------------------------------------------------------------------------
    // Motor 2: ApexCharts
    // -------------------------------------------------------------------------
    function mountApexCharts(chartId, cfg, theme) {
        const doc = root.document;
        const host = doc.getElementById(chartId + '_host');
        if (!host || typeof root.ApexCharts !== 'function') {
            return null;
        }
        const customColors = resolvePalette(cfg, theme);
        const isPie = (cfg.type === 'pie' || cfg.type === 'doughnut');
        const apexType = cfg.type === 'doughnut' ? 'donut' : (cfg.type || 'bar');
        const numHeight = parseInt(String(cfg.height || '260'), 10) || 260;

        let series;
        let colors = customColors;
        if (isPie) {
            const ds0 = (cfg.datasets && cfg.datasets[0]) || { data: [] };
            series = (ds0.data || []).map(Number);
            if (Array.isArray(ds0.colors) && ds0.colors.length) {
                colors = ds0.colors.map(function (c, i) { return c || customColors[i % customColors.length]; });
            }
        } else {
            series = (cfg.datasets || []).map(function (ds) {
                return { name: ds.label || 'Serie', data: (ds.data || []).map(Number) };
            });
            if (cfg.datasets && cfg.datasets.length === 1 && Array.isArray(cfg.datasets[0].colors)) {
                colors = cfg.datasets[0].colors.map(function (c, i) { return c || customColors[i % customColors.length]; });
            } else {
                colors = (cfg.datasets || []).map(function (ds, i) { return ds.color || customColors[i % customColors.length]; });
            }
        }

        const apexOpts = {
            chart: {
                type: apexType,
                height: numHeight,
                background: 'transparent',
                foreColor: theme.textColor,
                toolbar: { show: false },
                events: {}
            },
            colors: colors,
            series: series,
            labels: cfg.labels || [],
            legend: {
                show: !!cfg.showLegend,
                position: cfg.legendPos || 'bottom',
                labels: { colors: theme.textColor }
            },
            dataLabels: { enabled: isPie },
            stroke: { curve: 'smooth', width: apexType === 'line' || apexType === 'area' ? 2 : 1 },
            grid: { borderColor: theme.gridColor },
            tooltip: {
                theme: theme.isDark ? 'dark' : 'light',
                y: {
                    formatter: function (v) { return formatValue(v, cfg.mask); }
                }
            }
        };

        if (!isPie) {
            apexOpts.xaxis = { categories: cfg.labels || [] };
            apexOpts.yaxis = {
                labels: {
                    formatter: function (v) { return formatValue(v, cfg.mask); }
                }
            };
            if (apexType === 'bar' && cfg.datasets && cfg.datasets.length === 1) {
                apexOpts.plotOptions = { bar: { distributed: true, borderRadius: 3 } };
            }
        }

        if (cfg.clickable) {
            apexOpts.chart.events.dataPointSelection = function (evt, chartCtx, config) {
                const idx = config.dataPointIndex;
                const dsIdx = config.seriesIndex >= 0 ? config.seriesIndex : 0;
                const label = (cfg.labels && cfg.labels[idx]) ? String(cfg.labels[idx]) : String(idx + 1);
                let val = 0;
                let serieName = '';
                if (isPie) {
                    val = Number(series[idx] || 0);
                    serieName = cfg.title || 'Serie';
                } else {
                    const ds = (cfg.datasets && cfg.datasets[dsIdx]) || {};
                    serieName = ds.label || '';
                    val = Array.isArray(ds.data) ? Number(ds.data[idx] || 0) : 0;
                }
                dispatchClickResult(chartId, serieName, label, val, idx + 1);
            };
        }

        host.innerHTML = '';
        const chart = new root.ApexCharts(host, apexOpts);
        chart.render();
        instances[chartId] = chart;
        return chart;
    }

    // -------------------------------------------------------------------------
    // Motor 3: SVG Vetorial Puro (zero dependencias externas / 100% offline)
    // -------------------------------------------------------------------------
    function buildSVGMarkup(chartId, cfg, theme) {
        const customColors = resolvePalette(cfg, theme);
        const labels = Array.isArray(cfg.labels) ? cfg.labels : [];
        const datasets = Array.isArray(cfg.datasets) ? cfg.datasets : [];
        const isPie = (cfg.type === 'pie' || cfg.type === 'doughnut');
        const cursorStyle = cfg.clickable ? 'cursor:pointer;' : '';
        let svgParts = [];
        let legendItems = [];

        if (isPie) {
            const ds0 = datasets[0] || { data: [] };
            const vals = (ds0.data || []).map(function (v) { return Math.max(0, Number(v) || 0); });
            const total = vals.reduce(function (a, b) { return a + b; }, 0) || 1;
            const cx = 140, cy = 110, r = 88, innerR = cfg.type === 'doughnut' ? 46 : 0;
            let angle = -Math.PI / 2;

            svgParts.push('<svg viewBox="0 0 280 220" width="100%" height="100%" style="max-height:220px;display:block;margin:auto;" role="img" aria-label="' + escapeXml(cfg.title || 'Grafico SVG') + '">');
            vals.forEach(function (v, i) {
                const sliceAngle = (v / total) * Math.PI * 2;
                const endAngle = angle + sliceAngle;
                const largeArc = sliceAngle > Math.PI ? 1 : 0;
                const x1 = cx + r * Math.cos(angle), y1 = cy + r * Math.sin(angle);
                const x2 = cx + r * Math.cos(endAngle), y2 = cy + r * Math.sin(endAngle);
                const color = (Array.isArray(ds0.colors) && ds0.colors[i]) ? ds0.colors[i] : customColors[i % customColors.length];
                const lbl = labels[i] != null ? String(labels[i]) : String(i + 1);
                let d;
                if (innerR > 0) {
                    const ix1 = cx + innerR * Math.cos(endAngle), iy1 = cy + innerR * Math.sin(endAngle);
                    const ix2 = cx + innerR * Math.cos(angle), iy2 = cy + innerR * Math.sin(angle);
                    d = 'M ' + x1.toFixed(1) + ' ' + y1.toFixed(1) + ' A ' + r + ' ' + r + ' 0 ' + largeArc + ' 1 ' + x2.toFixed(1) + ' ' + y2.toFixed(1)
                        + ' L ' + ix1.toFixed(1) + ' ' + iy1.toFixed(1) + ' A ' + innerR + ' ' + innerR + ' 0 ' + largeArc + ' 0 ' + ix2.toFixed(1) + ' ' + iy2.toFixed(1) + ' Z';
                } else {
                    d = 'M ' + cx + ' ' + cy + ' L ' + x1.toFixed(1) + ' ' + y1.toFixed(1) + ' A ' + r + ' ' + r + ' 0 ' + largeArc + ' 1 ' + x2.toFixed(1) + ' ' + y2.toFixed(1) + ' Z';
                }
                const pct = ((v / total) * 100).toFixed(1) + '%';
                svgParts.push('<path d="' + d + '" fill="' + escapeXml(color) + '" stroke="rgba(0,0,0,0.08)" stroke-width="1" style="' + cursorStyle + '" data-svg-point="1" data-serie="' + escapeXml(ds0.label || cfg.title || '') + '" data-label="' + escapeXml(lbl) + '" data-value="' + v + '" data-index="' + (i + 1) + '"><title>' + escapeXml(lbl + ': ' + formatValue(v, cfg.mask) + ' (' + pct + ')') + '</title></path>');
                legendItems.push({ label: lbl, color: color });
                angle = endAngle;
            });
            svgParts.push('</svg>');
        } else {
            const W = 420, H = 220, padL = 56, padR = 16, padT = 16, padB = 34;
            const plotW = W - padL - padR, plotH = H - padT - padB;
            let maxVal = 0;
            datasets.forEach(function (ds) {
                (ds.data || []).forEach(function (v) {
                    const n = Number(v) || 0;
                    if (n > maxVal) maxVal = n;
                });
            });
            if (maxVal <= 0) maxVal = 1;
            const ticks = 4;

            svgParts.push('<svg viewBox="0 0 ' + W + ' ' + H + '" width="100%" height="100%" style="max-height:220px;display:block;" role="img" aria-label="' + escapeXml(cfg.title || 'Grafico SVG') + '">');
            for (let t = 0; t <= ticks; t++) {
                const tv = (maxVal / ticks) * t;
                const y = padT + plotH - (plotH * (t / ticks));
                svgParts.push('<line x1="' + padL + '" y1="' + y.toFixed(1) + '" x2="' + (W - padR) + '" y2="' + y.toFixed(1) + '" stroke="' + escapeXml(theme.gridColor) + '" stroke-width="1"/>');
                svgParts.push('<text x="' + (padL - 6) + '" y="' + (y + 3).toFixed(1) + '" text-anchor="end" font-size="9" fill="' + escapeXml(theme.textColor) + '">' + escapeXml(formatValue(tv, cfg.mask)) + '</text>');
            }

            const nCats = Math.max(1, labels.length);
            const stepX = plotW / nCats;

            labels.forEach(function (lbl, i) {
                const cx = padL + stepX * i + stepX / 2;
                svgParts.push('<text x="' + cx.toFixed(1) + '" y="' + (H - 10) + '" text-anchor="middle" font-size="9.5" fill="' + escapeXml(theme.textColor) + '">' + escapeXml(lbl) + '</text>');
            });

            if (cfg.type === 'line') {
                datasets.forEach(function (ds, dsIdx) {
                    const color = ds.color || customColors[dsIdx % customColors.length];
                    legendItems.push({ label: ds.label || ('Serie ' + (dsIdx + 1)), color: color });
                    const pts = (ds.data || []).map(function (v, i) {
                        const x = padL + stepX * i + stepX / 2;
                        const y = padT + plotH - (plotH * ((Number(v) || 0) / maxVal));
                        return { x: x, y: y, v: Number(v) || 0, i: i };
                    });
                    if (pts.length > 0) {
                        const poly = pts.map(function (p) { return p.x.toFixed(1) + ',' + p.y.toFixed(1); }).join(' ');
                        if (ds.fill) {
                            const areaPts = pts[0].x.toFixed(1) + ',' + (padT + plotH) + ' ' + poly + ' ' + pts[pts.length - 1].x.toFixed(1) + ',' + (padT + plotH);
                            svgParts.push('<polygon points="' + areaPts + '" fill="' + escapeXml(color) + '" fill-opacity="0.16"/>');
                        }
                        svgParts.push('<polyline fill="none" stroke="' + escapeXml(color) + '" stroke-width="2.2" points="' + poly + '"/>');
                        pts.forEach(function (p) {
                            const lbl = labels[p.i] != null ? String(labels[p.i]) : String(p.i + 1);
                            svgParts.push('<circle cx="' + p.x.toFixed(1) + '" cy="' + p.y.toFixed(1) + '" r="4" fill="' + escapeXml(color) + '" style="' + cursorStyle + '" data-svg-point="1" data-serie="' + escapeXml(ds.label || '') + '" data-label="' + escapeXml(lbl) + '" data-value="' + p.v + '" data-index="' + (p.i + 1) + '"><title>' + escapeXml((ds.label ? ds.label + ' - ' : '') + lbl + ': ' + formatValue(p.v, cfg.mask)) + '</title></circle>');
                        });
                    }
                });
            } else {
                const nSeries = Math.max(1, datasets.length);
                const groupW = stepX * 0.72;
                const barW = Math.max(6, groupW / nSeries);
                datasets.forEach(function (ds, dsIdx) {
                    const dsColor = ds.color || customColors[dsIdx % customColors.length];
                    if (nSeries > 1) {
                        legendItems.push({ label: ds.label || ('Serie ' + (dsIdx + 1)), color: dsColor });
                    }
                    (ds.data || []).forEach(function (v, i) {
                        const num = Math.max(0, Number(v) || 0);
                        const bh = (num / maxVal) * plotH;
                        const x = padL + stepX * i + (stepX - groupW) / 2 + dsIdx * barW;
                        const y = padT + plotH - bh;
                        const color = (nSeries === 1)
                            ? ((Array.isArray(ds.colors) && ds.colors[i]) ? ds.colors[i] : customColors[i % customColors.length])
                            : dsColor;
                        const lbl = labels[i] != null ? String(labels[i]) : String(i + 1);
                        if (nSeries === 1) {
                            legendItems.push({ label: lbl, color: color });
                        }
                        svgParts.push('<rect x="' + x.toFixed(1) + '" y="' + y.toFixed(1) + '" width="' + Math.max(4, barW - 2).toFixed(1) + '" height="' + bh.toFixed(1) + '" rx="2" fill="' + escapeXml(color) + '" style="' + cursorStyle + '" data-svg-point="1" data-serie="' + escapeXml(ds.label || '') + '" data-label="' + escapeXml(lbl) + '" data-value="' + num + '" data-index="' + (i + 1) + '"><title>' + escapeXml(lbl + ': ' + formatValue(num, cfg.mask)) + '</title></rect>');
                    });
                });
            }
            svgParts.push('</svg>');
        }

        let legendHtml = '';
        if (cfg.showLegend && legendItems.length > 0) {
            legendHtml = '<div class="d-flex flex-wrap justify-content-center gap-2 mt-1 small">'
                + legendItems.map(function (it) {
                    return '<span class="d-inline-flex align-items-center gap-1" style="color:currentColor"><span style="width:10px;height:10px;border-radius:2px;display:inline-block;background:' + escapeXml(it.color) + ';"></span>' + escapeXml(it.label) + '</span>';
                }).join('')
                + '</div>';
        }
        return svgParts.join('') + legendHtml;
    }

    function mountSVG(chartId, cfg, theme) {
        const doc = root.document;
        const host = doc.getElementById(chartId + '_host') || doc.getElementById(chartId + '_wrap');
        if (!host) {
            return null;
        }
        host.innerHTML = buildSVGMarkup(chartId, cfg, theme);
        if (cfg.clickable && typeof host.querySelectorAll === 'function') {
            host.querySelectorAll('[data-svg-point="1"]').forEach(function (el) {
                el.addEventListener('click', function () {
                    const serie = el.getAttribute('data-serie') || '';
                    const label = el.getAttribute('data-label') || '';
                    const value = Number(el.getAttribute('data-value') || 0);
                    const index = Number(el.getAttribute('data-index') || 0);
                    dispatchClickResult(chartId, serie, label, value, index);
                });
            });
        }
        const handle = { engine: 'SVG', destroy: function () { host.innerHTML = ''; } };
        instances[chartId] = handle;
        return handle;
    }

    function mount(chartId, cfg) {
        const doc = root.document;
        if (!doc || !doc.getElementById) {
            return null;
        }
        if (instances[chartId] && typeof instances[chartId].destroy === 'function') {
            instances[chartId].destroy();
        }
        const theme = resolveTheme();
        const engine = String((cfg && cfg.engine) || 'CHARTJS').toUpperCase();

        if (engine === 'SVG') {
            return mountSVG(chartId, cfg, theme);
        }
        if (engine === 'APEXCHARTS') {
            return mountApexCharts(chartId, cfg, theme) || mountSVG(chartId, cfg, theme);
        }
        return mountChartJS(chartId, cfg, theme) || mountSVG(chartId, cfg, theme);
    }

    function mountFromScript(chartId) {
        const doc = root.document;
        if (!doc || !doc.getElementById) return null;
        const scriptEl = doc.getElementById(chartId + '_cfg');
        if (!scriptEl) return null;
        try {
            const cfg = JSON.parse(scriptEl.textContent || '{}');
            return mount(chartId, cfg);
        } catch (e) {
            return null;
        }
    }

    function update(chartId, nextCfg) {
        return mount(chartId, nextCfg);
    }

    root.FWWebEx.Chart = {
        resolveTheme: resolveTheme,
        formatValue: formatValue,
        buildSVGMarkup: buildSVGMarkup,
        sendClick: sendClick,
        mount: mount,
        mountFromScript: mountFromScript,
        update: update,
        instances: instances
    };
})(typeof window !== 'undefined' ? window : globalThis);
