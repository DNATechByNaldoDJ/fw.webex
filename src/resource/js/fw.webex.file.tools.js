document.addEventListener("DOMContentLoaded",()=>{
    document.querySelectorAll("[data-toggledump]").forEach(el=>{
        el.addEventListener("click",()=>{
        ["dumpdata","dump","dumpclone"].forEach(id=>{
            document.getElementById(id).style.display = (id === el.dataset.toggledump) ? "block" : "none";
            });
        });
    });
});
document.addEventListener("DOMContentLoaded", ()=>{
    const sidebar = document.getElementById("webex-sidebar");
    const brand = document.querySelector(".navbar-brand");

    const observer = new MutationObserver(() => {
        if (!sidebar.classList.contains("show")) {
            brand.classList.add("collapse-hide");
        } else {
            brand.classList.remove("collapse-hide");
        }
    });

    observer.observe(sidebar, { attributes: true, attributeFilter: ["class"] });
});
