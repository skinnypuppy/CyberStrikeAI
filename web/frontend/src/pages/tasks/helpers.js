/** 任务页私有工具：状态字典、进度计算、错误文本归一化。 */
import { latestT } from '../../lib/i18n';

const meta = (key, fallback) => ({ key, fallback });
const resolve = (item, t) => (t ? t(item.key, null, item.fallback) : item.fallback);

export const QUEUE_STATUS = {
    pending: { key: 'tasks.statusPending', fallback: '待执行', color: 'amber' },
    running: { key: 'tasks.statusRunning', fallback: '执行中', color: 'blue' },
    paused: { key: 'tasks.statusPaused', fallback: '已暂停', color: 'grey' },
    completed: { key: 'tasks.statusCompleted', fallback: '已完成', color: 'green' },
    cancelled: { key: 'tasks.statusCancelled', fallback: '已取消', color: 'grey' }
};

export const TASK_STATUS = {
    pending: { key: 'tasks.statusPending', fallback: '待执行', color: 'amber' },
    running: { key: 'tasks.statusRunning', fallback: '执行中', color: 'blue' },
    completed: { key: 'tasks.statusCompleted', fallback: '已完成', color: 'green' },
    failed: { key: 'tasks.statusFailed', fallback: '失败', color: 'red' },
    cancelled: { key: 'tasks.statusCancelled', fallback: '已取消', color: 'grey' },
    blocked: { key: 'tasks.statusBlocked', fallback: '受阻', color: 'orange' }
};

export function taskStatusLabel(t, status) {
    const item = TASK_STATUS[String(status || '').toLowerCase()];
    return item ? resolve(item, t) : (status || '—');
}

const AGENT_MODE_META = [
    { value: 'single', meta: meta('tasks.modeSingle', '单代理（Pi SDK）') },
    { value: 'deep', meta: meta('tasks.modeDeep', 'Deep（DeepAgent）') },
    { value: 'plan_execute', meta: meta('tasks.modePlanExecute', 'Plan-Execute') },
    { value: 'supervisor', meta: meta('tasks.modeSupervisor', 'Supervisor（专家路由）') }
];

const HITL_POLICY_META = [
    { value: '', meta: meta('tasks.hitlInherit', '沿用全局设置') },
    { value: 'off', meta: meta('tasks.hitlOff', '关闭审批') },
    { value: 'human', meta: meta('tasks.hitlHuman', '人工审批') },
    { value: 'audit_agent', meta: meta('tasks.hitlAudit', 'Agent 审批') },
    { value: 'review_edit', meta: meta('tasks.hitlReviewEdit', 'Agent 审查编辑') }
];

const SCHEDULE_MODE_META = [
    { value: 'manual', meta: meta('tasks.scheduleManual', '手工执行') },
    { value: 'cron', meta: meta('tasks.scheduleCron', 'Cron 调度') }
];

const QUEUE_STATUS_FILTER_META = [
    { value: 'all', meta: meta('tasks.filterAll', '全部状态') },
    { value: 'pending', meta: meta('tasks.statusPending', '待执行') },
    { value: 'running', meta: meta('tasks.statusRunning', '执行中') },
    { value: 'paused', meta: meta('tasks.statusPaused', '已暂停') },
    { value: 'completed', meta: meta('tasks.statusCompleted', '已完成') },
    { value: 'cancelled', meta: meta('tasks.statusCancelled', '已取消') }
];

/** 兼容旧用法：meta 数组带 { value }，label 需经 t() 解析；用 agentModeOptions(t) 等构造已解析选项。 */
export const AGENT_MODES = AGENT_MODE_META;
export const HITL_POLICIES = HITL_POLICY_META;
export const SCHEDULE_MODES = SCHEDULE_MODE_META;

export function agentModeOptions(t) { return AGENT_MODE_META.map(item => ({ value: item.value, label: resolve(item.meta, t) })); }
export function hitlPolicyOptions(t) { return HITL_POLICY_META.map(item => ({ value: item.value, label: resolve(item.meta, t) })); }
export function scheduleModeOptions(t) { return SCHEDULE_MODE_META.map(item => ({ value: item.value, label: resolve(item.meta, t) })); }
export function queueStatusFilters(t) { return QUEUE_STATUS_FILTER_META.map(item => ({ value: item.value, label: resolve(item.meta, t) })); }
export function agentModeOptionsRaw() { return AGENT_MODE_META.map(item => ({ value: item.value, meta: item.meta })); }

export function queueStats(queue) {
    const tasks = Array.isArray(queue?.tasks) ? queue.tasks : [];
    const total = tasks.length;
    const completed = tasks.filter(task => task.status === 'completed').length;
    const failed = tasks.filter(task => task.status === 'failed').length;
    const cancelled = tasks.filter(task => task.status === 'cancelled').length;
    const blocked = tasks.filter(task => task.status === 'blocked').length;
    const running = tasks.filter(task => task.status === 'running').length;
    const pending = tasks.filter(task => task.status === 'pending').length;
    const done = completed + failed + cancelled + blocked;
    const percent = total ? Math.round((done / total) * 100) : 0;
    return { total, completed, failed, cancelled, blocked, running, pending, done, percent };
}

export function hitlPolicyLabel(mode, t) {
    const item = HITL_POLICY_META.find(item => item.value === String(mode || ''));
    return item ? resolve(item.meta, t) : (mode || '—');
}

export function agentModeLabel(mode, t) {
    const item = AGENT_MODE_META.find(item => item.value === String(mode || 'single')) || AGENT_MODE_META[0];
    return resolve(item.meta, t);
}

/** 状态展示：Cron 队列在「本轮完成」时强调循环调度，底层 status 不变。 */
export function queueStatusView(queue, t) {
    const tt = t || latestT;
    const baseItem = QUEUE_STATUS[String(queue?.status || '')];
    const base = baseItem
        ? { ...baseItem, label: resolve(baseItem, tt) }
        : { label: queue?.status || '—', color: 'grey' };
    const cronOn = queue?.scheduleMode === 'cron' && queue?.scheduleEnabled !== false;
    const nextRun = queue?.nextRunAt ? new Date(queue.nextRunAt) : null;
    const nextText = nextRun && Number.isFinite(nextRun.getTime()) ? nextRun.toLocaleString('zh-CN', { hour12: false }) : '';
    const stats = queueStats(queue);
    const blockedNote = stats.blocked > 0 ? (queue?.lastRunError || tt('tasks.blockedSubNote', { count: stats.blocked }, `${stats.blocked} 项受阻`)) : '';
    if (stats.blocked > 0 && stats.completed === 0 && stats.failed === 0) {
        return { ...base, label: tt('tasks.blockedLabel', { count: stats.blocked }, `受阻（${stats.blocked} 项）`), color: 'orange', sublabel: blockedNote };
    }
    if (cronOn && queue?.status === 'completed') {
        const unfinished = stats.failed > 0 || stats.blocked > 0;
        return {
            ...base,
            label: unfinished ? tt('tasks.cronRoundRunningLabel', null, '本轮已结束 · 定时循环中') : tt('tasks.statusCronCycleIdle', null, '本轮已完成 · 定时循环中'),
            color: stats.failed > 0 ? 'red' : (stats.blocked > 0 ? 'orange' : base.color),
            sublabel: blockedNote || (nextText ? tt('tasks.nextRunPrefix', { time: nextText }, `下次执行：${nextText}`) : ''),
            note: tt('tasks.cronRoundDoneProgressHint', null, '定时队列：子任务已跑完，到点将自动下一轮')
        };
    }
    if (cronOn && queue?.status === 'pending' && nextText) {
        return { ...base, sublabel: tt('tasks.cronPendingScheduled', { time: nextText }, `Cron 已排程 · 下次 ${nextText}`) };
    }
    if (queue?.status === 'completed' && stats.failed > 0) {
        const blockedText = stats.blocked > 0 ? tt('tasks.blockedNote', { count: stats.blocked }, `，${stats.blocked} 项受阻`) : '';
        return { ...base, label: tt('tasks.statusEndedWithFailures', { count: stats.failed }, `已结束（${stats.failed} 项失败）`) + blockedText, color: 'red', sublabel: blockedNote };
    }
    if (queue?.status === 'completed' && stats.blocked > 0) {
        return { ...base, label: tt('tasks.endedWithBlocked', { count: stats.blocked }, `已结束（${stats.blocked} 项受阻）`), color: 'orange', sublabel: blockedNote };
    }
    return { ...base, sublabel: '' };
}

export function durationText(start, end) {
    if (!start) return '—';
    const from = new Date(start).getTime();
    const to = end ? new Date(end).getTime() : Date.now();
    if (!Number.isFinite(from) || !Number.isFinite(to) || to < from) return '—';
    const seconds = Math.round((to - from) / 1000);
    const tt = latestT;
    if (seconds < 60) return tt('tasks.durationSeconds', { n: seconds }, `${seconds} 秒`);
    if (seconds < 3600) return tt('common.minutesSeconds', { m: Math.floor(seconds / 60) % 60, s: seconds % 60 }, `${Math.floor(seconds / 60) % 60} 分 ${seconds % 60} 秒`);
    const hours = Math.floor(seconds / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);
    return `${tt('tasks.durationHours', { n: hours }, `${hours} 小时`)} ${tt('tasks.durationMinutes', { n: minutes }, `${minutes} 分`)}`;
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
