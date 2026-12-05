import { api } from '../../lib/http';

// Meta labels below stay in Chinese: they are i18n fallbacks. Components render
// them through t(`asmScan.<group>.<key>`, null, meta.label).
export const PROVIDER_META = {
    arl: {
        id: 'arl',
        key: 'arl',
        label: 'ARL / 灯塔',
        version: '2.6.3',
        logo: '/static/images/asm/arl.png',
        supportsPresets: true,
        defaultAuthType: 'password',
        summary: '资产灯塔系统，支持子域爆破、端口/服务指纹、站点识别、文件泄露、Nuclei 与弱口令策略。'
    },
    xingrin: {
        id: 'xingrin',
        key: 'xingrin',
        label: 'XingRin / 星环',
        version: 'v1.5.8',
        logo: '/static/images/asm/xingrin.png',
        supportsPresets: false,
        defaultAuthType: 'password',
        summary: '星环流水线扫描平台，支持 Subfinder/Naabu/HTTPX/Katana/FFUF/Playwright/Nuclei。'
    },
    scopesentry: {
        id: 'scopesentry',
        key: 'scopesentry',
        label: 'ScopeSentry',
        version: 'v1.9.3',
        logo: '/static/images/asm/scopesentry.png',
        supportsPresets: true,
        defaultAuthType: 'password',
        summary: '分布式攻击面管理平台，支持多节点模板扫描、子域接管、爬虫、敏感信息与 POC 扫描。'
    }
};

export function providerMeta(provider) {
    const key = String(provider || '').toLowerCase();
    return PROVIDER_META[key] || {
        id: key || 'unknown',
        key: 'unknown',
        label: provider || '未知平台',
        version: '',
        logo: '',
        supportsPresets: false,
        defaultAuthType: 'password',
        summary: ''
    };
}

export const TASK_STATUS_META = {
    submitted: { color: 'blue', key: 'submitted', label: '已提交' },
    running: { color: 'blue', key: 'running', label: '扫描中' },
    waiting: { color: 'cyan', key: 'waiting', label: '排队等待' },
    scheduled: { color: 'purple', key: 'scheduled', label: '定时定义' },
    completed: { color: 'green', key: 'completed', label: '已完成' },
    stopped: { color: 'amber', key: 'stopped', label: '已停止' },
    failed: { color: 'red', key: 'failed', label: '失败' }
};

export function taskStatusMeta(status) {
    const key = String(status || '').toLowerCase();
    return TASK_STATUS_META[key] || { color: 'grey', key: 'unknown', label: status || '未知' };
}

export const SYNC_STATUS_META = {
    waiting: { color: 'grey', key: 'waiting', label: '等待完成' },
    pending: { color: 'cyan', key: 'pending', label: '待本地化' },
    syncing: { color: 'blue', key: 'syncing', label: '本地化中' },
    completed: { color: 'green', key: 'completed', label: '已本地化' },
    partial: { color: 'amber', key: 'partial', label: '部分完成' },
    failed: { color: 'red', key: 'failed', label: '同步失败' }
};

export function syncStatusMeta(status) {
    const key = String(status || '').toLowerCase();
    return SYNC_STATUS_META[key] || { color: 'grey', key: 'unknown', label: status || '未知' };
}

export const CONTINUATION_STATUS_META = {
    waiting: { color: 'cyan', key: 'waiting', label: '等待扫描与本地化' },
    ready: { color: 'blue', key: 'ready', label: '就绪待投递' },
    queued: { color: 'blue', key: 'queued', label: '等待当前回合空闲' },
    running: { color: 'indigo', key: 'running', label: '正在续跑 Agent' },
    retry: { color: 'amber', key: 'retry', label: '等待重试' },
    completed: { color: 'green', key: 'completed', label: '已唤醒完成' },
    agent_consumed: { color: 'teal', key: 'agent_consumed', label: 'Agent 已主动读取' },
    user_stopped: { color: 'amber', key: 'user_stopped', label: '用户停止对话已取消' },
    cancelled: { color: 'grey', key: 'cancelled', label: '扫描终止已取消' },
    failed: { color: 'red', key: 'failed', label: '唤醒失败' }
};

export function continuationStatusMeta(status) {
    const key = String(status || '').toLowerCase();
    return CONTINUATION_STATUS_META[key] || { color: 'grey', key: 'unknown', label: status || '未知' };
}

export const RESOURCE_STATUS_META = {
    connected: { color: 'green', key: 'connected', label: '连接正常' },
    ok: { color: 'green', key: 'connected', label: '连接正常' },
    error: { color: 'red', key: 'error', label: '连接异常' },
    failed: { color: 'red', key: 'error', label: '连接异常' },
    unknown: { color: 'grey', key: 'untested', label: '未测试' }
};

export function resourceStatusMeta(status, enabled = true) {
    if (!enabled) return { color: 'grey', key: 'disabled', label: '已停用' };
    const key = String(status || '').toLowerCase();
    return RESOURCE_STATUS_META[key] || { color: 'grey', key: 'untested', label: status || '未测试' };
}

export const PRESET_META = {
    quick_discovery: { color: 'cyan', key: 'quick_discovery', badge: '低负载' },
    information_collection: { color: 'blue', key: 'information_collection', badge: '信息收集' },
    vulnerability_assessment: { color: 'orange', key: 'vulnerability_assessment', badge: '漏洞巡检' },
    full_scan: { color: 'red', key: 'full_scan', badge: '全量扫描' }
};

export const DEFAULT_TASK_CENTER_PROMPT = `ASM 扫描结果已完成并已本地化。
平台：{{provider}}
资源 ID：{{resource_id}}
类型：{{task_type}}
任务 ID：{{task_id}}
任务名称：{{task_name}}
目标：{{targets}}
结果同步状态：{{sync_status}}

这是由 ASM 任务中心在扫描结果与截图全部本地化后启动的自动分析任务。请使用上述资源 ID 和任务 ID，通过 ASM MCP 读取本地化的资产、漏洞与截图结果，必要时调用 asm_import_assets / asm_import_vulnerabilities 沉淀到项目资产库和漏洞管理，并给出安全结论。`;

export const asmApi = {
    listResources: () => api.get('/asm/resources'),
    createResource: body => api.post('/asm/resources', body),
    updateResource: (id, body) => api.put(`/asm/resources/${encodeURIComponent(id)}`, body),
    deleteResource: id => api.del(`/asm/resources/${encodeURIComponent(id)}`),
    testResource: id => api.post(`/asm/resources/${encodeURIComponent(id)}/test`),
    getTaskProfile: id => api.get(`/asm/resources/${encodeURIComponent(id)}/task-profile`),
    listTaskOptions: (id, query) => api.get(`/asm/resources/${encodeURIComponent(id)}/task-options`, query),
    createTemplate: (id, body) => api.post(`/asm/resources/${encodeURIComponent(id)}/templates`, body),
    createTask: (id, body) => api.post(`/asm/resources/${encodeURIComponent(id)}/tasks`, body),

    listTasks: query => api.get('/asm/tasks', query),
    getTask: id => api.get(`/asm/tasks/${encodeURIComponent(id)}`),
    syncTask: id => api.post(`/asm/tasks/${encodeURIComponent(id)}/sync`),
    stopTask: id => api.post(`/asm/tasks/${encodeURIComponent(id)}/stop`),
    listTaskResults: (id, query) => api.get(`/asm/tasks/${encodeURIComponent(id)}/results`, query),
    getTaskResultDetail: (id, query) => api.get(`/asm/tasks/${encodeURIComponent(id)}/results/detail`, query),
    syncTaskResults: id => api.post(`/asm/tasks/${encodeURIComponent(id)}/results/sync`),
    syncTaskScreenshots: id => api.post(`/asm/tasks/${encodeURIComponent(id)}/screenshots/sync`),

    importTaskAssets: (id, body) => api.post(`/asm/tasks/${encodeURIComponent(id)}/import-assets`, body),
    importTaskVulnerabilities: (id, body) => api.post(`/asm/tasks/${encodeURIComponent(id)}/import-vulnerabilities`, body),

    listContinuations: query => api.get('/asm/agent-continuations', query),
    fetchScreenshotBlobUrl: async screenshotId => {
        const res = await api.raw(`/asm/screenshots/${encodeURIComponent(screenshotId)}/content`);
        const blob = await res.blob();
        return URL.createObjectURL(blob);
    }
};
