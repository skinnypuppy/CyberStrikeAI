/** HITL 页共用：决策/审批方映射、载荷解析、审批时效文案。 */
import { formatDateTime } from '../../lib/format';
import { latestT } from '../../lib/i18n';

const resolve = (item, t) => (t ? t(item.key, null, item.fallback) : item.fallback);

export const HITL_MODES = [
    { value: 'off', key: 'hitl.modeOff', fallback: '关闭', hintKey: 'hitl.modeOffHint', hintFallback: '不拦截工具调用' },
    { value: 'approval', key: 'hitl.modeApproval', fallback: '审批模式', hintKey: 'hitl.modeApprovalHint', hintFallback: '只裁决通过/拒绝' },
    { value: 'review_edit', key: 'hitl.modeReviewEdit', fallback: '审查编辑模式', hintKey: 'hitl.modeReviewEditHint', hintFallback: '可收窄参数后放行' }
];

export function hitlModeOptions(t) { return HITL_MODES.map(item => ({ value: item.value, label: resolve(item, t), hint: resolve({ key: item.hintKey, fallback: item.hintFallback }, t) })); }

const DECISION_LABEL = { approve: { key: 'hitl.decisionApprove', fallback: '通过' }, reject: { key: 'hitl.decisionReject', fallback: '拒绝' } };
const DECISION_COLOR = { approve: 'green', reject: 'red' };
const DECIDED_BY_LABEL = {
    human: { key: 'hitl.reviewerHuman', fallback: '人工' },
    audit_agent: { key: 'hitl.reviewerAuditAgent', fallback: '审计 Agent' },
    system: { key: 'hitl.reviewerSystem', fallback: '系统' },
    manual: { key: 'hitl.reviewerManual', fallback: '手动录入' }
};

export function normalizeMode(mode) {
    const value = String(mode || '').trim().toLowerCase().replace(/-/g, '_');
    if (value === 'feedback' || value === 'followup') return 'approval';
    return ['off', 'approval', 'review_edit'].includes(value) ? value : 'off';
}

export function modeLabel(mode, t) {
    const item = HITL_MODES.find(item => item.value === normalizeMode(mode));
    return item ? resolve(item, t) : (mode || '—');
}


export function reviewerValue(reviewer) {
    const value = String(reviewer || '').trim().toLowerCase();
    return value === 'audit_agent' || value === 'agent' || value === 'ai' ? 'audit_agent' : 'human';
}

export function reviewerLabel(reviewer, t) {
    const tt = t || latestT;
    return reviewerValue(reviewer) === 'audit_agent' ? tt('hitl.reviewerAuditAgentLine', null, '审计 Agent 审批') : tt('hitl.reviewerHumanLine', null, '人工审批');
}

export function decisionLabel(decision, t) {
    const value = String(decision || '').trim().toLowerCase();
    const item = DECISION_LABEL[value];
    return item ? resolve(item, t) : (value || '—');
}

export function decisionColor(decision) {
    return DECISION_COLOR[String(decision || '').toLowerCase()] || 'grey';
}

export function decidedByLabel(value, t) {
    const key = String(value || '').trim().toLowerCase();
    const item = DECIDED_BY_LABEL[key];
    return item ? resolve(item, t) : (value || '—');
}

export function decisionStatusLabel(status, t) {
    const tt = t || latestT;
    const key = String(status || '').trim().toLowerCase();
    if (key === 'pending') return tt('hitl.statusPendingLabel', null, '待审批');
    if (key === 'decided') return tt('hitl.statusDecidedLabel', null, '已裁决');
    if (key === 'timeout') return tt('hitl.statusTimeoutLabel', null, '超时自动拒绝');
    if (key === 'cancelled') return tt('hitl.statusCancelledLabel', null, '已取消');
    return status || '—';
}

/** payload 在库中是 JSON 字符串；旧会话也可能是对象。 */
export function parsePayload(raw) {
    if (!raw) return {};
    if (typeof raw === 'object') return raw;
    try {
        const parsed = JSON.parse(String(raw));
        return parsed && typeof parsed === 'object' ? parsed : {};
    } catch (error) {
        return {};
    }
}

/** 优先取结构化参数 argumentsObj，其次解析 arguments 字符串。 */
export function payloadArguments(payload) {
    if (!payload || typeof payload !== 'object') return null;
    if (payload.argumentsObj && typeof payload.argumentsObj === 'object') return payload.argumentsObj;
    if (typeof payload.arguments === 'string' && payload.arguments.trim()) {
        try {
            const parsed = JSON.parse(payload.arguments);
            if (parsed && typeof parsed === 'object') return parsed;
        } catch (error) {
            return { raw: payload.arguments };
        }
    }
    if (payload.arguments && typeof payload.arguments === 'object') return payload.arguments;
    return null;
}

export function contextBlocks(payload) {
    if (!payload || typeof payload !== 'object') return [];
    return [
        { key: 'userMessage', keyName: 'hitl.ctxUserMessage', fallbackName: '用户消息', value: payload.userMessage },
        { key: 'thinking', keyName: 'hitl.ctxThinking', fallbackName: '思考', value: payload.thinking },
        { key: 'reasoningChain', keyName: 'hitl.ctxReasoningChain', fallbackName: '推理链', value: payload.reasoningChain },
        { key: 'planning', keyName: 'hitl.ctxPlanning', fallbackName: '计划', value: payload.planning }
    ].filter(item => String(item.value || '').trim());
}

export function executionResult(payload) {
    const result = payload?.executionResult;
    if (!result || typeof result !== 'object') return null;
    const text = String(result.result || '').trim();
    if (!text) return null;
    return { success: result.success === true, text };
}

export function approvalDeadlineText(payload) {
    const approval = payload?.hitlApproval;
    if (!approval || typeof approval !== 'object') return '';
    const timeoutSeconds = Number(approval.timeoutSeconds) || 0;
    if (timeoutSeconds <= 0) return latestT('hitl.noTimeout', null, '无超时限制');
    const expiresAt = approval.expiresAt ? new Date(approval.expiresAt) : null;
    if (expiresAt && Number.isFinite(expiresAt.getTime())) {
        if (expiresAt.getTime() <= Date.now()) return latestT('hitl.expiredAt', { time: formatDateTime(expiresAt) }, `已于 ${formatDateTime(expiresAt)} 到期`);
            return latestT('hitl.deadlineAt', { time: formatDateTime(expiresAt) }, `${formatDateTime(expiresAt)} 截止`);
    }
    return latestT('hitl.urgentWithin', { n: timeoutSeconds }, `${timeoutSeconds} 秒内需裁决`);
}

export function formatHitlTime(value) {
    return value ? formatDateTime(value) : '—';
}

export function parseToolTokens(text) {
    return String(text || '')
        .split(/[\n,，;；]/)
        .map(item => item.trim())
        .filter(Boolean)
        .filter((item, index, list) => list.indexOf(item) === index);
}

export function summarizePayload(payload) {
    const parts = [];
    if (payload?.userMessage) parts.push(latestT('hitl.ctxUserMessage', null, '用户消息'));
    if (payload?.thinking) parts.push(latestT('hitl.ctxThinking', null, '思考'));
    if (payload?.executionResult) parts.push(latestT('hitl.fieldExecutionResultShort', null, '执行结果'));
    return parts.length ? parts.join(' · ') : '—';
}
