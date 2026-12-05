/**
 * 资产共用常量：枚举文案、筛选项、导入表头别名。
 * 仅被 asset-overview / asset-library / info-collect 三个页面目录引用。
 * 文案统一走 i18n：meta 形如 { key, fallback }，构建选项时用 t() 解析。
 */

export const ASSET_PAGE_SIZE_OPTIONS = [10, 20, 50, 100];
export const ASSET_DEFAULT_PAGE_SIZE = 20;

const meta = (key, fallback) => ({ key, fallback });
const resolve = (item, t) => (t ? t(item.key, null, item.fallback) : item.fallback);
const entriesOf = (map, t) => Object.entries(map).map(([value, item]) => ({ value, label: resolve(item, t) }));

export const STATUS_LABELS = {
    active: meta('assets.statusActive', '活跃'),
    inactive: meta('assets.statusInactive', '停用')
};

export const statusOptions = t => entriesOf(STATUS_LABELS, t);

export const ENVIRONMENT_LABELS = {
    production: meta('assets.environmentProduction', '生产'),
    staging: meta('assets.environmentStaging', '预发布'),
    testing: meta('assets.environmentTesting', '测试'),
    development: meta('assets.environmentDevelopment', '开发'),
    other: meta('assets.environmentOther', '其他')
};

export const environmentOptions = t => entriesOf(ENVIRONMENT_LABELS, t);

export const CRITICALITY_LABELS = {
    critical: meta('assets.criticalityCritical', '核心'),
    high: meta('assets.criticalityHigh', '重要'),
    medium: meta('assets.criticalityMedium', '一般'),
    low: meta('assets.criticalityLow', '低')
};

export const criticalityOptions = t => entriesOf(CRITICALITY_LABELS, t);

export const RISK_LABELS = {
    critical: meta('assets.riskCritical', '严重'),
    high: meta('assets.riskHigh', '高危'),
    medium: meta('assets.riskMedium', '中危'),
    low: meta('assets.riskLow', '低危'),
    info: meta('assets.riskInfo', '提示'),
    normal: meta('assets.riskNormal', '正常'),
    unassessed: meta('assets.riskUnassessed', '未评估')
};

export const RISK_COLORS = {
    critical: 'red',
    high: 'orange',
    medium: 'amber',
    low: 'blue',
    info: 'grey',
    normal: 'green',
    unassessed: 'grey'
};

export const riskOptions = t => entriesOf(RISK_LABELS, t);

export function riskLevelOf(asset) {
    const level = String(asset?.risk_level || '').toLowerCase();
    return RISK_LABELS[level] ? level : 'unassessed';
}

export function riskLabel(level, t) {
    const item = RISK_LABELS[String(level || '').toLowerCase()];
    return item ? resolve(item, t) : resolve(RISK_LABELS.unassessed, t);
}

export function statusLabel(value, t) {
    const item = STATUS_LABELS[String(value || '').toLowerCase()];
    return item ? resolve(item, t) : (value || '');
}

export function environmentLabel(value, t) {
    const item = ENVIRONMENT_LABELS[value];
    return item ? resolve(item, t) : (value || '');
}

export function criticalityLabel(value, t) {
    const item = CRITICALITY_LABELS[value];
    return item ? resolve(item, t) : (value || '');
}

/** 常见协议（FOFA/资产库里的 protocol 字段值）。 */
export const PROTOCOL_OPTIONS = [
    'http', 'https', 'ssh', 'ftp', 'smtp', 'dns', 'ldap', 'smb',
    'telnet', 'rdp', 'mysql', 'postgresql', 'mssql', 'redis', 'mongodb'
].map(value => ({ value, label: value }));

export const SORT_OPTIONS = [
    { value: 'last_seen_at:desc', meta: meta('assets.sortLastSeenDesc', '最近发现（新到旧）') },
    { value: 'last_seen_at:asc', meta: meta('assets.sortLastSeenAsc', '最近发现（旧到新）') },
    { value: 'last_scan_at:asc', meta: meta('assets.sortLastScanAsc', '最久未扫描优先') },
    { value: 'last_scan_at:desc', meta: meta('assets.sortLastScanDesc', '最近扫描优先') },
    { value: 'risk_level:desc', meta: meta('assets.sortRiskDesc', '风险从高到低') },
    { value: 'vulnerability_count:desc', meta: meta('assets.sortVulnerabilityDesc', '漏洞数量从多到少') },
    { value: 'first_seen_at:desc', meta: meta('assets.sortFirstSeenDesc', '首次发现（新到旧）') },
    { value: 'first_seen_at:asc', meta: meta('assets.sortFirstSeenAsc', '首次发现（旧到新）') },
    { value: 'host:asc', meta: meta('assets.sortHostAsc', '目标名称') },
    { value: 'port:asc', meta: meta('assets.sortPortAsc', '端口') }
];

export const sortOptions = t => SORT_OPTIONS.map(item => ({ value: item.value, label: resolve(item, t) }));

/** 扫描状态筛选：never / scanned / overdue:N，对应 handler 的 scan_state 与 scan_overdue_days。 */
export const SCAN_STATE_OPTIONS = [
    { value: '', meta: meta('assets.scanStateAll', '全部') },
    { value: 'never', meta: meta('assets.scanNever', '从未扫描') },
    { value: 'scanned', meta: meta('assets.scannedFilter', '已扫描') },
    { value: 'overdue:30', meta: meta('assets.scanOverdue', '30 天未扫描') },
    { value: 'overdue:60', meta: meta('assets.scanOverdue', '60 天未扫描') },
    { value: 'overdue:90', meta: meta('assets.scanOverdue', '90 天未扫描') }
];

export function scanStateOptions(t) {
    return SCAN_STATE_OPTIONS.map(item => {
        const overdue = item.value.match(/^overdue:(\d+)$/);
        const label = overdue && t
            ? t(item.meta.key, { n: overdue[1] }, item.meta.fallback)
            : resolve(item, t);
        return { value: item.value, label };
    });
}

export function applyScanStateParam(query, value) {
    const raw = String(value || '');
    if (!raw) return query;
    const overdue = raw.match(/^overdue:(\d+)$/);
    if (overdue) return { ...query, scan_overdue_days: overdue[1] };
    return { ...query, scan_state: raw };
}

/** 批量导入列（与旧版模板一致）。 */
export const IMPORT_COLUMNS = [
    'target', 'project', 'tags', 'host', 'ip', 'domain', 'port', 'protocol', 'title',
    'server', 'country', 'province', 'city', 'responsible_person', 'department',
    'business_system', 'environment', 'criticality', 'status'
];

export const IMPORT_HEADER_ALIASES = {
    target: ['target', 'asset', 'assetaddress', '目标', '资产', '资产地址'],
    project: ['project', 'projectname', 'projectid', '项目', '项目名称', '项目id', '所属项目'],
    tags: ['tags', 'tag', '标签'],
    host: ['host', 'url', '完整url', '完整urlhost', '主机'],
    ip: ['ip', 'ipaddress', 'ip地址'],
    domain: ['domain', '域名'],
    port: ['port', '端口'],
    protocol: ['protocol', 'scheme', '协议'],
    title: ['title', 'pagetitle', '标题', '页面标题', '标题指纹'],
    server: ['server', 'service', 'product', '服务', '产品', '服务指纹'],
    country: ['country', 'countryregion', '国家', '国家地区'],
    province: ['province', 'state', '省份', '省份州', '州'],
    city: ['city', '城市'],
    responsible_person: ['responsibleperson', 'owner', '负责人', '责任人'],
    department: ['department', '部门'],
    business_system: ['businesssystem', 'system', '业务系统', '系统'],
    environment: ['environment', 'env', '环境'],
    source: ['source', '来源'],
    criticality: ['criticality', 'importance', '重要性', '重要等级'],
    status: ['status', '状态']
};

export const MAX_IMPORT_ROWS = 100000;

/** 导出列与表头（CSV 全字段）。 */
export const EXPORT_COLUMNS = [
    ['target', meta('assets.exportColTarget', '目标')],
    ['host', meta('assets.exportColHost', '完整 URL / Host')],
    ['ip', meta('assets.exportColIp', 'IP 地址')],
    ['domain', meta('assets.exportColDomain', '域名')],
    ['port', meta('assets.exportColPort', '端口')],
    ['protocol', meta('assets.exportColProtocol', '协议')],
    ['title', meta('assets.exportColTitle', '标题/指纹')],
    ['server', meta('assets.exportColServer', '服务指纹')],
    ['project', meta('assets.exportColProject', '所属项目')],
    ['responsible_person', meta('assets.exportColOwner', '负责人')],
    ['department', meta('assets.exportColDepartment', '部门')],
    ['business_system', meta('assets.exportColBusinessSystem', '业务系统')],
    ['environment', meta('assets.environment', '环境')],
    ['criticality', meta('assets.criticality', '重要性')],
    ['country', meta('assets.exportColCountry', '国家/地区')],
    ['province', meta('assets.exportColProvince', '省份/州')],
    ['city', meta('assets.exportColCity', '城市')],
    ['source', meta('assets.exportColSource', '来源')],
    ['status', meta('assets.status', '状态')],
    ['tags', meta('assets.exportColTags', '标签')],
    ['risk_level', meta('assets.riskLevel', '风险等级')],
    ['vulnerability_count', meta('assets.exportVulnerabilityCount', '漏洞数量')],
    ['first_seen_at', meta('assets.exportColFirstSeen', '首次发现')],
    ['last_seen_at', meta('assets.exportColLastSeen', '最近发现')],
    ['last_scan_at', meta('assets.exportColLastScan', '上次扫描')]
];

export const SOURCE_LABELS = {
    'asm:arl': meta('assets.sourceAsmArl', 'ASM · ARL (Lighthouse)'),
    'asm:xingrin': meta('assets.sourceAsmXingrin', 'ASM · XingRin'),
    'asm:scopesentry': meta('assets.sourceAsmScopeSentry', 'ASM · ScopeSentry'),
    fofa: meta('assets.sourceFofa', 'FOFA'),
    quake: meta('assets.sourceQuake', 'Quake'),
    zoomeye: meta('assets.sourceZoomEye', 'ZoomEye'),
    shodan: meta('assets.sourceShodan', 'Shodan'),
    manual: meta('assets.sourceManual', 'Manual entry')
};

export function sourceLabel(value, t) {
    const raw = String(value || '').trim();
    if (!raw) return '';
    const item = SOURCE_LABELS[raw.toLowerCase()];
    return item ? resolve(item, t) : raw;
}

export function exportColumns(t) {
    return EXPORT_COLUMNS.map(([key, item]) => [key, resolve(item, t)]);
}
