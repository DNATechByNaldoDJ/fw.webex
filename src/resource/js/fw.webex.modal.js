(function (root) {
    root.FWWebEx = root.FWWebEx || {};
    if (root.FWWebEx.__modalDragInit) return;
    root.FWWebEx.__modalDragInit = true;

    const doc = root.document;
    if (!doc || typeof doc.addEventListener !== 'function') return;

    let activeDlg = null;
    let startX = 0;
    let startY = 0;
    let baseX = 0;
    let baseY = 0;

    doc.addEventListener('pointerdown', function (ev) {
        if (ev.button !== 0 && ev.pointerType === 'mouse') return;
        const header = ev.target && ev.target.closest ? ev.target.closest('.fwwebex-modal[data-fwwebex-draggable="true"] .modal-header') : null;
        if (!header) return;
        if (ev.target.closest('button, input, select, textarea, a, .btn-close')) return;
        const dlg = header.closest('.modal-dialog');
        if (!dlg || (dlg.classList && dlg.classList.contains('modal-fullscreen'))) return;
        activeDlg = dlg;
        startX = ev.clientX;
        startY = ev.clientY;
        baseX = Number(dlg.__fwDragX || 0);
        baseY = Number(dlg.__fwDragY || 0);
        if (typeof header.setPointerCapture === 'function' && ev.pointerId != null) {
            try { header.setPointerCapture(ev.pointerId); } catch (e) {}
        }
    });

    doc.addEventListener('pointermove', function (ev) {
        if (!activeDlg) return;
        const nx = baseX + (ev.clientX - startX);
        const ny = baseY + (ev.clientY - startY);
        activeDlg.__fwDragX = nx;
        activeDlg.__fwDragY = ny;
        activeDlg.style.transform = 'translate3d(' + nx + 'px,' + ny + 'px,0)';
    });

    function endDrag() {
        activeDlg = null;
    }

    doc.addEventListener('pointerup', endDrag);
    doc.addEventListener('pointercancel', endDrag);

    function toggleExpand(modal) {
        if (!modal || modal.getAttribute('data-fwwebex-expandable') === 'false') return false;
        const dlg = modal.querySelector ? modal.querySelector('.modal-dialog') : null;
        if (!dlg || !dlg.classList) return false;
        const isFull = dlg.classList.toggle('modal-fullscreen');
        const content = dlg.querySelector ? dlg.querySelector('.modal-content') : null;
        if (isFull) {
            dlg.__fwDragX = 0;
            dlg.__fwDragY = 0;
            dlg.style.transform = '';
            if (content && content.style) {
                content.style.width = '';
                content.style.height = '';
            }
        }
        const btn = modal.querySelector('[data-fwwebex-modal-expand="true"]');
        if (btn) {
            btn.setAttribute('aria-pressed', isFull ? 'true' : 'false');
            btn.setAttribute('title', isFull ? 'Restaurar' : 'Expandir');
        }
        return isFull;
    }

    doc.addEventListener('click', function (ev) {
        const btn = ev.target && ev.target.closest ? ev.target.closest('[data-fwwebex-modal-expand="true"]') : null;
        if (!btn) return;
        const modal = btn.closest('.fwwebex-modal');
        if (modal) toggleExpand(modal);
    });

    doc.addEventListener('dblclick', function (ev) {
        const header = ev.target && ev.target.closest ? ev.target.closest('.fwwebex-modal[data-fwwebex-expandable="true"] .modal-header') : null;
        if (!header) return;
        if (ev.target.closest('button, input, select, textarea, a, .btn-close')) return;
        const modal = header.closest('.fwwebex-modal');
        if (modal) toggleExpand(modal);
    });

    doc.addEventListener('show.bs.modal', function (ev) {
        const modal = ev.target;
        if (!modal || !modal.style || !doc.querySelectorAll) return;
        const openCount = doc.querySelectorAll('.modal.show').length;
        const baseZ = 1055 + (openCount * 10);
        modal.style.zIndex = String(baseZ);
        setTimeout(function () {
            const backs = doc.querySelectorAll('.modal-backdrop');
            if (backs.length > 0) {
                backs[backs.length - 1].style.zIndex = String(baseZ - 5);
            }
        }, 0);
    });

    doc.addEventListener('hidden.bs.modal', function (ev) {
        const modal = ev.target;
        if (modal && modal.style) {
            modal.style.zIndex = '';
        }
        if (doc.querySelectorAll && doc.body && doc.body.classList && doc.querySelectorAll('.modal.show').length > 0) {
            doc.body.classList.add('modal-open');
        }
        const dlg = modal && modal.querySelector ? modal.querySelector('.modal-dialog') : null;
        if (dlg) {
            dlg.__fwDragX = 0;
            dlg.__fwDragY = 0;
            dlg.style.transform = '';
            if (dlg.classList) dlg.classList.remove('modal-fullscreen');
        }
        const btn = modal && modal.querySelector ? modal.querySelector('[data-fwwebex-modal-expand="true"]') : null;
        if (btn) {
            btn.setAttribute('aria-pressed', 'false');
            btn.setAttribute('title', 'Expandir / Restaurar');
        }
    });

    function renderHeaderControls(opts) {
        const o = opts || {};
        const isMax = !!o.maximized;
        const expandable = o.expandable !== false;
        const expAttr = o.expandAttr ? (' ' + o.expandAttr) : ' data-fwwebex-modal-expand="true"';
        const clsAttr = o.closeAttr ? (' ' + o.closeAttr) : ' data-bs-dismiss="modal"';
        const expLabel = isMax ? 'Restaurar' : 'Maximizar';
        let out = '';
        if (expandable) {
            out += '<button type="button" class="btn btn-sm btn-link p-1 fwwebex-modal-expand-btn"' + expAttr + ' aria-label="' + expLabel + '" title="' + expLabel + '">' + (isMax ? '&#x2750;' : '&#x26F6;') + '</button>';
        }
        out += '<button type="button" class="btn-close"' + clsAttr + ' aria-label="Fechar" title="Fechar"></button>';
        return out;
    }

    function renderWindow(opts) {
        const o = opts || {};
        const isMax = !!o.maximized;
        const dx = Number(o.dx || 0);
        const dy = Number(o.dy || 0);
        const styles = [];
        if (!isMax && o.maxWidth) styles.push('max-width:' + o.maxWidth);
        if (!isMax && (dx || dy)) styles.push('transform:translate(' + dx + 'px,' + dy + 'px)');
        const styleAttr = styles.length ? (' style="' + styles.join(';') + '"') : '';
        const backdropStyle = o.zIndex ? (' style="z-index:' + Number(o.zIndex) + '"') : '';
        const backdropCls = 'fwwebex-win-backdrop' + (o.backdropClass ? (' ' + o.backdropClass) : '');
        const winCls = 'fwwebex-win' + (isMax ? ' fwwebex-win-max' : '') + (o.modalClass ? (' ' + o.modalClass) : '') + (isMax && o.maxClass ? (' ' + o.maxClass) : '');
        const hdrCls = 'fwwebex-win-header' + (o.headerClass ? (' ' + o.headerClass) : '');
        const bodyCls = 'fwwebex-win-body' + (o.bodyClass ? (' ' + o.bodyClass) : '');
        const ftrCls = 'fwwebex-win-footer' + (o.footerClass ? (' ' + o.footerClass) : '');
        const modalAttr = o.modalAttr ? (' ' + o.modalAttr) : '';
        const headerAttr = o.headerAttr ? (' ' + o.headerAttr) : '';
        let html = '<div class="' + backdropCls + '"' + backdropStyle + '>';
        html += '<div class="' + winCls + '"' + modalAttr + styleAttr + '>';
        html += '<div class="' + hdrCls + '"' + headerAttr + '>';
        html += '<div class="d-flex align-items-center gap-2">' + (o.titleHtml || '') + '</div>';
        html += '<div class="d-flex align-items-center gap-2">' + (o.headerExtraHtml || '') + renderHeaderControls(o) + '</div>';
        html += '</div>';
        html += '<div class="' + bodyCls + '">' + (o.bodyHtml || '') + '</div>';
        if (o.footerHtml) {
            html += '<div class="' + ftrCls + '">' + o.footerHtml + '</div>';
        }
        html += '</div></div>';
        return html;
    }

    function bindDrag(headerEl, modalEl, opts) {
        if (!headerEl || !modalEl || !doc) return;
        const o = opts || {};
        headerEl.addEventListener('mousedown', function (ev) {
            if (typeof o.isMaximized === 'function' && o.isMaximized()) return;
            if (ev.target && ev.target.closest && ev.target.closest('button, input, select, textarea, a, .btn-close')) return;
            ev.preventDefault();
            const pos = typeof o.getPos === 'function' ? o.getPos() : { dx: 0, dy: 0 };
            const sx = ev.clientX;
            const sy = ev.clientY;
            const bdx = Number(pos && pos.dx || 0);
            const bdy = Number(pos && pos.dy || 0);
            function onMove(mv) {
                const nx = bdx + (mv.clientX - sx);
                const ny = bdy + (mv.clientY - sy);
                modalEl.style.transform = 'translate(' + nx + 'px,' + ny + 'px)';
                if (typeof o.onMove === 'function') o.onMove(nx, ny);
            }
            function onUp() {
                doc.removeEventListener('mousemove', onMove);
                doc.removeEventListener('mouseup', onUp);
            }
            doc.addEventListener('mousemove', onMove);
            doc.addEventListener('mouseup', onUp);
        });
        if (typeof o.onToggleMaximize === 'function') {
            headerEl.addEventListener('dblclick', function (ev) {
                if (ev.target && ev.target.closest && ev.target.closest('button, input, select, textarea, a, .btn-close')) return;
                o.onToggleMaximize();
            });
        }
    }

    root.FWWebEx.Modal = {
        toggleExpand: toggleExpand,
        renderHeaderControls: renderHeaderControls,
        renderWindow: renderWindow,
        bindDrag: bindDrag
    };
})(typeof window !== 'undefined' ? window : globalThis);
