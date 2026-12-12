(function(){
    function bindValidation() {
        const form = document.getElementById('__FORM_ID__');

        if (!form || form.__fwwebexDataTableFormValidationBound) {
            return;
        }

        form.__fwwebexDataTableFormValidationBound = true;

        form.addEventListener('submit',function(e) {
            let valid = true;
            const requiredFields = form.querySelectorAll('[required]');

            requiredFields.forEach(field => {
                const emptyValue = field.type === 'checkbox' ? !field.checked : !String(field.value || '').trim();

                if (emptyValue) {
                    valid = false;
                    field.classList.add('is-invalid');
                } else {
                    field.classList.remove('is-invalid');
                }
            });

            if (!valid) {
                e.preventDefault();
                e.stopPropagation();
                if (e.stopImmediatePropagation) {
                    e.stopImmediatePropagation();
                }
                FWWebExAlert('Preencha todos os campos obrigatorios!','Validacao','warning',{ dismissible: true });
            }
        });
    }

    if (window.FWWebEx && FWWebEx.ready) {
        FWWebEx.ready(bindValidation);
    } else {
        document.addEventListener('DOMContentLoaded',bindValidation);
    }
})();
