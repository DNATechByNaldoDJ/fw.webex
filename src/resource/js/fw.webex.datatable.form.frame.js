(function(){
    const frameName = '__FRAME_NAME__';
    const formId = '__FORM_ID__';

    function getForm() {
        return document.getElementById(formId);
    }

    function truthy(value) {
        return value === true || value === 'true' || value === '1' || value === 'T' || value === 'S';
    }

    function normalizeElements(elements) {
        if (!elements) {
            return [];
        }

        if (elements.tagName) {
            return [elements];
        }

        return Array.prototype.slice.call(elements);
    }

    function notifyParent(type, detail) {
        if (!window.parent || window.parent === window) {
            return;
        }

        const message = {
            source: 'FWWebExDataTableForm',
            type: type,
            frameName: frameName,
            formId: formId
        };

        if (detail && typeof detail === 'object') {
            if (Object.prototype.hasOwnProperty.call(detail,'data')) {
                message.data = detail.data;
            }

            if (Object.prototype.hasOwnProperty.call(detail,'result')) {
                message.result = detail.result;
            }

            if (!Object.prototype.hasOwnProperty.call(message,'data')) {
                message.data = detail;
            }
        }

        window.parent.postMessage(message,'*');
    }

    function setField(form, name, value) {
        const fields = normalizeElements(form.elements[name]);

        fields.forEach(function(field) {
            if (field.type === 'checkbox') {
                field.checked = truthy(value);
            } else if (field.type === 'radio') {
                field.checked = String(field.value) === String(value == null ? '' : value);
            } else {
                field.value = value == null ? '' : value;
            }

            field.dispatchEvent(new Event('change',{ bubbles: true }));
        });
    }

    function loadData(data) {
        const form = getForm();

        if (!form || !data) {
            return;
        }

        Object.keys(data).forEach(function(name) {
            setField(form,name,data[name]);
        });

        notifyParent('FWWebEx:datatable-form:loaded',{ data: data });
    }

    function bindParentMessages() {
        if (window.__fwwebexDataTableFormParentMessagesBound) {
            return;
        }

        window.__fwwebexDataTableFormParentMessagesBound = true;

        window.addEventListener('message',function(event) {
            const message = event.data || {};

            if (message.source !== 'FWWebExDataTableFormParent') {
                return;
            }

            if (message.frameName && message.frameName !== frameName) {
                return;
            }

            if (message.type === 'FWWebEx:datatable-form:load') {
                loadData(message.data || {});
            }
        });
    }

    function bindCloseButtons() {
        const form = getForm();

        if (!form) {
            return;
        }

        form.querySelectorAll('[data-bs-dismiss="modal"]').forEach(function(button) {
            if (button.__fwwebexDataTableFormCloseBound) {
                return;
            }

            button.__fwwebexDataTableFormCloseBound = true;
            button.addEventListener('click',function(event) {
                event.preventDefault();
                event.stopPropagation();
                notifyParent('FWWebEx:datatable-form:close',{});
            });
        });
    }

    function bindSubmitEvents() {
        if (!window.FWWebEx || !FWWebEx.Events || window.__fwwebexDataTableFormSubmitBridgeBound) {
            return;
        }

        window.__fwwebexDataTableFormSubmitBridgeBound = true;

        FWWebEx.Events.on('FWWebEx:datatable-form:submit',function(event) {
            notifyParent('FWWebEx:datatable-form:submit',event.detail || {});
        });
    }

    function boot() {
        bindParentMessages();
        bindCloseButtons();
        bindSubmitEvents();
        notifyParent('FWWebEx:datatable-form:ready',{});
    }

    if (window.FWWebEx && FWWebEx.ready) {
        FWWebEx.ready(boot);
    } else {
        document.addEventListener('DOMContentLoaded',boot);
    }
})();
