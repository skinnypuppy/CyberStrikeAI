export const CONNECTION_STATUS = {
    connected: { color: 'green', key: 'mcp.connected' },
    connecting: { color: 'blue', key: 'mcp.connecting' },
    disconnected: { color: 'amber', key: 'mcp.disconnected' },
    disabled: { color: 'grey', key: 'mcp.disabled' },
    error: { color: 'red', key: 'mcp.connectionFailed' }
};

export function connectionMeta(status, t) {
    const entry = CONNECTION_STATUS[String(status || '').toLowerCase()];
    if (!entry) return { color: 'grey', label: t ? t('mcp.unknownStatus', null, 'Unknown') : 'Unknown' };
    return { color: entry.color, label: t ? t(entry.key) : entry.key };
}

export function transportOf(config) {
    if (!config) return 'http';
    return String(config.type || config.transport || (config.command ? 'stdio' : 'http')).toLowerCase();
}

export function toolKeyOf(tool) {
    if (!tool) return '';
    if (tool.is_external && tool.external_mcp) return `${tool.external_mcp}::${tool.name}`;
    return tool.name || '';
}

export function sourceLabel(tool, t) {
    if (!tool) return '—';
    if (tool.is_external) return `External · ${tool.external_mcp || (t ? t('mcp.unknown', null, 'Unknown') : 'Unknown')}`;
    return t ? t('mcp.builtin', null, 'Built-in') : 'Built-in';
}

export function parseToolListInput(text) {
    return String(text || '')
        .split(/[\n,;]/)
        .map(item => item.trim())
        .filter(Boolean);
}
