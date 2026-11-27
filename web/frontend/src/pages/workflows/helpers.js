/** 工作流页私有工具：图解析、节点字典、运行状态、工作流包错误码映射。 */
import { latestT } from '../../lib/i18n';

const resolve = (item, t) => (t ? t(item.key, null, item.fallback) : item.fallback);

export const NODE_TYPES = [
    { value: 'start', key: 'workflows.nodeTypeStart', fallback: '开始' },
    { value: 'tool', key: 'workflows.nodeTypeTool', fallback: '工具' },
    { value: 'agent', label: 'Agent' },
    { value: 'condition', key: 'workflows.nodeTypeCondition', fallback: '条件' },
    { value: 'hitl', key: 'workflows.nodeTypeHitl', fallback: '审批' },
    { value: 'output', key: 'workflows.nodeTypeOutput', fallback: '输出' },
    { value: 'end', key: 'workflows.nodeTypeEnd', fallback: '结束' }
];

export function nodeTypeLabel(value, t) {
    const item = NODE_TYPES.find(item => item.value === value);
    if (!item) return value || '—';
    return item.key ? resolve(item, t) : item.label;
}

export const NODE_TYPE_LABEL = Object.fromEntries(NODE_TYPES.map(item => [item.value, item.key ? item.fallback : item.label]));

export const RUN_STATUS = {
    running: { key: 'tasks.statusRunning', fallback: '执行中', color: 'blue' },
    awaiting_hitl: { key: 'tasks.statusAwaitingHitl', fallback: '等待审批', color: 'amber' },
    completed: { key: 'tasks.statusCompleted', fallback: '已完成', color: 'green' },
    failed: { key: 'tasks.statusFailed', fallback: '失败', color: 'red' },
    cancelled: { key: 'tasks.statusCancelled', fallback: '已取消', color: 'grey' },
    pending: { key: 'tasks.statusPending', fallback: '待执行', color: 'amber' }
};

export function runStatusLabel(t, status) {
    const item = RUN_STATUS[String(status || '').toLowerCase()];
    return item ? resolve(item, t) : (status || '—');
}

export const GRAPH_TEMPLATE = {
    nodes: [
        { id: 'start', type: 'start', label: latestT('workflows.nodeTypeStart', null, '开始'), position: { x: 80, y: 140 }, config: {} },
        { id: 'out', type: 'output', label: latestT('workflows.nodeTypeOutput', null, '输出'), position: { x: 380, y: 140 }, config: { output_key: 'result' } }
    ],
    edges: [{ id: 'e1', source: 'start', target: 'out', label: '' }],
    config: {}
};

export const PACKAGE_ERROR_KEYS = {
    WFPKG_FILE_REQUIRED: 'workflows.package.errors.fileRequired',
    WFPKG_FILE_TOO_LARGE: 'workflows.package.errors.fileTooLarge',
    WFPKG_UNSUPPORTED_FORMAT: 'workflows.package.errors.unsupportedFormat',
    WFPKG_INVALID_ARCHIVE: 'workflows.package.errors.invalidArchive',
    WFPKG_INVALID_MANIFEST: 'workflows.package.errors.invalidManifest',
    WFPKG_CHECKSUM_MISMATCH: 'workflows.package.errors.checksumMismatch',
    WFPKG_MULTIPLE_WORKFLOWS: 'workflows.package.errors.multipleWorkflows',
    WFPKG_WORKFLOW_INVALID: 'workflows.package.errors.workflowInvalid',
    WFPKG_INSPECTION_NOT_FOUND: 'workflows.package.errors.inspectionNotFound',
    WFPKG_INSPECTION_EXPIRED: 'workflows.package.errors.inspectionExpired',
    WFPKG_INSPECTION_CONSUMED: 'workflows.package.errors.inspectionConsumed',
    WFPKG_CONFLICT_CHANGED: 'workflows.package.errors.conflictChanged',
    WFPKG_ID_CONFLICT: 'workflows.package.errors.idConflict',
    WFPKG_INVALID_ACTION: 'workflows.package.errors.invalidAction',
    WFPKG_INVALID_RENAME_ID: 'workflows.package.errors.invalidRenameId',
    WFPKG_OVERWRITE_CONFIRMATION_REQUIRED: 'workflows.package.errors.overwriteConfirmationRequired',
    WFPKG_IDEMPOTENCY_KEY_REQUIRED: 'workflows.package.errors.idempotencyKeyRequired',
    WFPKG_IDEMPOTENCY_KEY_REUSED: 'workflows.package.errors.idempotencyKeyReused',
    WFPKG_IMPORT_FAILED: 'workflows.package.errors.importFailed'
};

export const PACKAGE_ACTIONS = {
    create: { key: 'workflows.importCreate', fallback: '创建导入', hintKey: 'workflows.importCreateHint', hintFallback: '导入后会创建一个新的本地工作流。' },
    keep_existing: { key: 'workflows.importKeep', fallback: '保留本地版本', hintKey: 'workflows.importKeepHint', hintFallback: '不修改当前本地工作流；导入记录会保留。' },
    overwrite: { key: 'workflows.importOverwrite', fallback: '覆盖本地版本', hintKey: 'workflows.importOverwriteHint', hintFallback: '替换名称、描述、图定义和启用状态；需要再次确认。' },
    rename: { key: 'workflows.importRename', fallback: '另存为新 ID', hintKey: 'workflows.importRenameHint', hintFallback: '保留当前本地工作流，并以新的 ID 创建副本。' }
};

export const CONFLICT_ACTIONS = {
    none: ['create'],
    identical: ['keep_existing'],
    id_conflict: ['keep_existing', 'overwrite', 'rename']
};

export function allowedActions(conflictState) {
    return (CONFLICT_ACTIONS[conflictState] || []).slice();
}

export function parseGraph(raw) {
    if (!raw || !String(raw).trim()) return { graph: null, error: latestT('workflows.graphRequired', null, '图定义不能为空') };
    try {
        const parsed = JSON.parse(raw);
        if (!parsed || typeof parsed !== 'object') return { graph: null, error: latestT('workflows.graphMustBeObject', null, '图定义必须是 JSON 对象') };
        return {
            graph: {
                nodes: Array.isArray(parsed.nodes) ? parsed.nodes : [],
                edges: Array.isArray(parsed.edges) ? parsed.edges : [],
                config: parsed.config || {}
            },
            error: null
        };
    } catch (error) {
        return { graph: null, error: error.message || latestT('common.importJsonFailed', null, 'JSON 解析失败') };
    }
}

export function graphSummary(raw) {
    const { graph, error } = parseGraph(raw);
    if (!graph) return { nodes: [], edges: [], error };
    return { nodes: graph.nodes, edges: graph.edges, error: null };
}

export function shortHash(value, size = 12) {
    const text = String(value || '');
    if (!text) return '—';
    const body = text.startsWith('sha256:') ? text.slice(7) : text;
    return body.length > size ? `${body.slice(0, size)}…` : body;
}

export function errText(error, fallback = '操作失败') {
    if (!error) return fallback;
    if (typeof error === 'string') return error;
    const payload = error.payload;
    if (payload && typeof payload === 'object') {
        const body = payload.error;
        if (typeof body === 'string' && body) return body;
        if (body && typeof body === 'object') {
            const message = typeof body.message === 'string' ? body.message : '';
            const code = typeof body.code === 'string' ? body.code : '';
            if (message) return code ? `${message}（${code}）` : message;
        }
        if (typeof payload.message === 'string' && payload.message) return payload.message;
    }
    if (typeof error.message === 'string' && error.message && error.message !== '[object Object]') return error.message;
    return fallback;
}

export function errorProp(error, fallback = '加载失败') {
    if (!error) return null;
    return { message: errText(error, fallback) };
}

export function packageErrorCode(error) {
    const body = error?.payload?.error;
    if (body && typeof body === 'object' && typeof body.code === 'string') return body.code;
    return '';
}

/** 工作流包接口用 {error:{code,message}}，优先按 code 取本地化提示。 */
export function packageErrorText(error, t) {
    const code = packageErrorCode(error);
    if (code && PACKAGE_ERROR_KEYS[code]) {
        const text = t?.(PACKAGE_ERROR_KEYS[code], null, '');
        if (text) return text;
    }
    return errText(error, '操作未完成，请稍后重试。');
}

export function createIdempotencyKey() {
    const cryptoApi = typeof globalThis !== 'undefined' ? globalThis.crypto : null;
    if (!cryptoApi || typeof cryptoApi.randomUUID !== 'function') return '';
    return cryptoApi.randomUUID();
}
