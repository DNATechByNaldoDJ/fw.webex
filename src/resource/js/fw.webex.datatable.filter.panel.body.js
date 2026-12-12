function FWWebExAddFilterRow___ID_CONTAINER__(){
    const container = document.getElementById("__ID_CONTAINER___rows");
    const row = document.createElement("div");
    row.className = "input-group input-group-sm mb-2";
    row.innerHTML = `
    <select class="form-select FWWebExField___ID_CONTAINER__"></select>
    <input type="search" class="form-control FWWebExValue___ID_CONTAINER__" placeholder="...">
    <button class="btn btn-outline-danger" type="button" onclick="this.parentElement.remove()">x</button>
    `;
    container.appendChild(row);
    const select = row.querySelector(".FWWebExField___ID_CONTAINER__");
    const fields = __FIELDS__;
    fields.fields.forEach(function(field){
        const opt = document.createElement("option");
        opt.value = field.data.trim();
        opt.textContent = field.title.trim();
        select.appendChild(opt);
    });
}
