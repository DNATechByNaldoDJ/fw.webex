(function(){
    function bindSubmit() {
        const form = document.getElementById('__FORM_ID__');

        if (!form || form.__fwwebexDataTableFormSubmitBound) {
            return;
        }

        form.__fwwebexDataTableFormSubmitBound = true;

        form.addEventListener('submit',function(e) {
            e.preventDefault();

            const formData = new FormData(form);
            const payload = {};

            formData.forEach(function(value,key) {
                payload[key] = value;
            });

            form.querySelectorAll('input[type="checkbox"][name]').forEach(function(field) {
                payload[field.name] = field.checked;
            });

            function reloadDataTable() {
                const tableSelector = '#__DATATABLE_ID__';

                if (
                    '__DATATABLE_ID__' &&
                    window.jQuery &&
                    $.fn &&
                    $.fn.DataTable &&
                    $.fn.DataTable.isDataTable(tableSelector)
                ) {
                    const table = $(tableSelector).DataTable();
                    const settings = table.settings ? table.settings()[0] : null;
                    const hasAjax = !!(settings && settings.oInit && settings.oInit.ajax);

                    if (hasAjax && table.ajax && table.ajax.reload) {
                        table.ajax.reload(null,false);
                    } else if (table.draw) {
                        table.draw(false);
                    }
                }
            }

            function closeModal() {
                const modalElement = document.getElementById('__MODAL_ID__');

                if (modalElement && window.bootstrap && bootstrap.Modal) {
                    const modal = bootstrap.Modal.getInstance(modalElement) || new bootstrap.Modal(modalElement);
                    modal.hide();
                }
            }

            function finish(result) {
                if (window.FWWebEx && FWWebEx.Events) {
                    FWWebEx.Events.emit('FWWebEx:datatable-form:submit', {
                        form: form,
                        data: payload,
                        result: result || {}
                    });
                }

                reloadDataTable();
                closeModal();
            }

            function fail(error) {
                console.error('[FWWebEx] DataTable form update error:',error);
                FWWebExAlert('Erro ao atualizar: '+(error.message || error),'Erro','danger',{ dismissible: true });
            }

            const updateTarget = '__UPDATE_ENDPOINT__';
            let parentUpdateTarget = null;

            try {
                parentUpdateTarget = window.parent && window.parent !== window ? window.parent[updateTarget] : null;
            } catch (error) {
                parentUpdateTarget = null;
            }

            if (!updateTarget) {
                finish({ success: true, local: true });
            } else if (typeof window[updateTarget] === 'function') {
                Promise.resolve(window[updateTarget](payload,form)).then(finish).catch(fail);
            } else if (typeof parentUpdateTarget === 'function') {
                Promise.resolve(parentUpdateTarget(payload,form)).then(finish).catch(fail);
            } else {
                fetch(updateTarget,{
                    method: 'POST',
                    body: formData
                }).then(response => response.json()).then(function(data) {
                    if (data && data.success === false) {
                        throw new Error(data.error || 'Falha no processamento.');
                    }

                    finish(data || { success: true });
                }).catch(fail);
            }
        });
    }

    if (window.FWWebEx && FWWebEx.ready) {
        FWWebEx.ready(bindSubmit);
    } else {
        document.addEventListener('DOMContentLoaded',bindSubmit);
    }
})();
