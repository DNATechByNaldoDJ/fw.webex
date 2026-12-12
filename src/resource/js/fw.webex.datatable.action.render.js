function (data, type, row) {
    let buttons = "";
    buttons += '<button id="__ID__" type="button" class="__CLASS__" onclick="__ON_CLICK__" style="__STYLE__">';
    if (__HAS_ICON__) {
        buttons += '<i id="__ID_ICON__" class="__ICON__ me-1"></i>';
    }
    buttons += '__LABEL__</button>';
    return buttons;
}
