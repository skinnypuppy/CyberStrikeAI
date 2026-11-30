/**
 * 角色显示名国际化：内置角色的 name 为中文数据（同时作为绑定/接口的 key），
 * 仅对展示层做翻译，保持 value/rowKey 仍为原始 name。
 */
export function roleDisplayName(t, name) {
    if (!name) return name;
    return t(`roleNames.${name}`, null, name);
}

export function roleDescription(t, name) {
    if (!name) return '';
    return t(`roleDescriptions.${name}`, null, '');
}