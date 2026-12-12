function __cID___expandRow(button) {
    const tr = button.closest('tr');
    if (tr.nextSibling && tr.nextSibling.classList.contains('child-row')) {
        tr.nextSibling.remove();
        button.innerText = '+';
        return;
    }
    const td = document.createElement('td');
    td.colSpan = tr.children.length;
    td.innerHTML = button.getAttribute('data-html') || '<div class=\"text-muted\">Loading...</div>';
    const newRow = document.createElement('tr');
    newRow.classList.add('child-row');
    newRow.appendChild(td);
    tr.parentNode.insertBefore(newRow, tr.nextSibling);
    button.innerText = '-';
}
