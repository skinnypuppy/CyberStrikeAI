import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button, Input, Progress, Select, Space, Tag, Typography } from '@douyinfe/semi-ui';
import {
    IconArrowRight, IconCloudUploadStroked, IconPlus, IconSearch, IconShield, IconStop, IconSync
} from '@douyinfe/semi-icons';
import { useAuth } from '../../lib/auth';
import { useT } from '../../lib/i18n';
import { formatDateTime } from '../../lib/format';
import { DataTable, ErrorBanner, SectionCard, confirmAction, toastError, toastSuccess } from '../../components/ui';
import { asmApi, providerMeta, syncStatusMeta, taskStatusMeta } from './api';

const { Text } = Typography;

export default function TasksTab({
    tasksRes, filters, setFilters, resources, projects,
    canManage, canImportAssets, canImportVulns,
    onOpenCreate, onOpenAddResource, onSelectTask, onOpenImportAssets, onOpenImportVulns
}) {
    const t = useT();
    const navigate = useNavigate();
    const { hasPermission } = useAuth();
    const canAssess = hasPermission('assessments:write');
    const [queryDraft, setQueryDraft] = useState(filters.query || '');
    const [syncingId, setSyncingId] = useState('');

    const statusLabel = meta => t(`asmScan.taskStatus.${meta.key}`, null, meta.label);

    const PROVIDER_FILTER_OPTIONS = [
        { value: '', label: t('asmScan.filter.allProviders', null, '全部平台') },
        { value: 'arl', label: t('asmScan.provider.arl.label', null, 'ARL / 灯塔') },
        { value: 'xingrin', label: t('asmScan.provider.xingrin.label', null, 'XingRin / 星环') },
        { value: 'scopesentry', label: t('asmScan.provider.scopesentry.label', null, 'ScopeSentry') }
    ];

    const STATUS_FILTER_OPTIONS = [
        { value: '', label: t('asmScan.filter.allStatus', null, '全部任务状态') },
        { value: 'running', label: statusLabel(taskStatusMeta('running')) },
        { value: 'submitted', label: statusLabel(taskStatusMeta('submitted')) },
        { value: 'completed', label: statusLabel(taskStatusMeta('completed')) },
        { value: 'scheduled', label: statusLabel(taskStatusMeta('scheduled')) },
        { value: 'stopped', label: statusLabel(taskStatusMeta('stopped')) },
        { value: 'failed', label: statusLabel(taskStatusMeta('failed')) }
    ];

    const items = Array.isArray(tasksRes.data?.tasks)
        ? tasksRes.data.tasks
        : (Array.isArray(tasksRes.data?.items) ? tasksRes.data.items : []);
    const total = Number(tasksRes.data?.total || 0);
    const resourceOptions = [
        { value: '', label: t('asmScan.filter.allResources', null, '全部 ASM 资源') },
        ...(Array.isArray(resources) ? resources.map(r => ({ value: r.id, label: r.name })) : [])
    ];
    const projectMap = useMemo(() => {
        const m = new Map();
        (Array.isArray(projects) ? projects : []).forEach(p => { if (p?.id) m.set(p.id, p.name || p.id); });
        return m;
    }, [projects]);
    const projectOptions = useMemo(() => [
        { value: '', label: t('asmScan.filter.allProjects', null, '全部项目') },
        ...(Array.isArray(projects) ? projects.map(p => ({ value: p.id, label: p.name || p.id })) : [])
    ], [projects, t]);

    const quickSync = async item => {
        setSyncingId(item.id);
        try {
            await asmApi.syncTask(item.id);
            toastSuccess(t('asmScan.toast.syncSuccess', null, '已同步任务状态'));
            tasksRes.reload({ silent: true });
        } catch (err) {
            toastError(err, t('asmScan.toast.syncFail', null, '同步任务状态失败'));
        } finally {
            setSyncingId('');
        }
    };

    const quickStop = item => {
        confirmAction({
            title: t('asmScan.confirm.stopTask', { name: item.name || item.target }, '确定停止任务「{{name}}」？'),
            onOk: async () => {
                try {
                    await asmApi.stopTask(item.id);
                    toastSuccess(t('asmScan.toast.stopSent', null, '已发送停止指令'));
                    tasksRes.reload({ silent: true });
                } catch (err) {
                    toastError(err, t('asmScan.toast.stopFail', null, '停止任务失败'));
                }
            }
        });
    };

    const columns = [
        {
            title: t('asmScan.col.taskName', null, '任务名称 / 目标'),
            dataIndex: 'name',
            render: (_, item) => {
                const meta = providerMeta(item.provider);
                return (
                    <div className="asm-provider-badge">
                        {meta.logo && <img src={meta.logo} alt={meta.label} className="asm-provider-logo" />}
                        <div>
                            <Space spacing={6} wrap>
                                <Text strong>{item.name || item.target || item.id}</Text>
                                {item.project_id && (
                                    <Tag size="small" color="blue">{projectMap.get(item.project_id) || item.project_id}</Tag>
                                )}
                                {item.batch_size > 1 && (
                                    <Tag size="small" color="purple">
                                        {t('asmScan.tag.batch', { i: item.batch_index + 1, n: item.batch_size }, '批次 {{i}}/{{n}}')}
                                    </Tag>
                                )}
                                {item.creation_source === 'agent_mcp' && (
                                    <Tag size="small" color="cyan">{t('asmScan.tag.agentSource', null, 'Agent 下发')}</Tag>
                                )}
                            </Space>
                            <div className="asm-mono">
                                <Text type="tertiary" size="small">{item.target}</Text>
                            </div>
                        </div>
                    </div>
                );
            }
        },
        {
            title: t('asmScan.col.resource', null, '所属资源'),
            dataIndex: 'resource_name',
            width: 160,
            render: (_, item) => (
                <div>
                    <div><Text size="small" strong>{item.resource_name || item.resource_id}</Text></div>
                    <Text type="tertiary" size="small">{providerMeta(item.provider).label}</Text>
                </div>
            )
        },
        {
            title: t('asmScan.col.progress', null, '扫描进度'),
            dataIndex: 'status',
            width: 175,
            render: (_, item) => {
                const st = taskStatusMeta(item.status);
                return (
                    <Space vertical align="start" spacing={4} style={{ width: '100%' }}>
                        <Space spacing={6}>
                            <Tag color={st.color}>{statusLabel(st)}</Tag>
                            {item.stage && <Text type="tertiary" size="small">{item.stage}</Text>}
                        </Space>
                        <Progress percent={Number(item.progress || 0)} size="small" style={{ width: 130 }} aria-label={t('asmScan.aria.taskProgress', null, '任务进度')} />
                    </Space>
                );
            }
        },
        {
            title: t('asmScan.col.resultSync', null, '结果与生态同步'),
            dataIndex: 'result_sync',
            width: 195,
            render: (sync, item) => {
                const sm = syncStatusMeta(sync?.status);
                const hasIngested = Number(item.ingested_assets || 0) > 0 || Number(item.ingested_vulns || 0) > 0;
                return (
                    <Space vertical align="start" spacing={2}>
                        <Space spacing={4} wrap>
                            <Tag color={sm.color}>{t(`asmScan.syncStatus.${sm.key}`, null, sm.label)}</Tag>
                            {hasIngested && (
                                <Tag size="small" color="green">
                                    {t('asmScan.tag.ingested', { a: item.ingested_assets || 0, v: item.ingested_vulns || 0 }, '已汇入 {{a}} 资产 / {{v}} 漏洞')}
                                </Tag>
                            )}
                        </Space>
                        <Text type="tertiary" size="small">
                            {t('asmScan.text.syncCount', { done: sync?.completed_types || 0, total: sync?.total_types || 0, n: sync?.item_count || 0 }, '{{done}}/{{total}} 类 · {{n}} 条本地记录')}
                        </Text>
                    </Space>
                );
            }
        },
        {
            title: t('asmScan.col.createdAt', null, '创建时间'),
            dataIndex: 'created_at',
            width: 155,
            render: v => formatDateTime(v)
        },
        {
            title: t('asmScan.col.actions', null, '操作'),
            key: 'actions',
            width: 300,
            render: (_, item) => (
                <Space wrap spacing={6}>
                    <Button size="small" type="primary" theme="light" onClick={() => onSelectTask(item.id)}>
                        {t('asmScan.btn.results', null, '结果与详情')}
                    </Button>
                    {canImportAssets && (
                        <Button
                            size="small"
                            icon={<IconCloudUploadStroked />}
                            onClick={() => onOpenImportAssets(item, [])}
                            title={t('asmScan.title.importAssets', null, '导入统一资产库')}
                        >
                            {t('asmScan.btn.importAssets', null, '入资产库')}
                        </Button>
                    )}
                    {canImportVulns && (
                        <Button
                            size="small"
                            icon={<IconShield />}
                            onClick={() => onOpenImportVulns(item, [])}
                            title={t('asmScan.title.importVulns', null, '导入漏洞管理')}
                        >
                            {t('asmScan.btn.importVulns', null, '入漏洞库')}
                        </Button>
                    )}
                    {canAssess && item.project_id && (
                        <Button
                            size="small"
                            icon={<IconArrowRight />}
                            onClick={() => navigate(`/deep-assessments?create=1&project_id=${encodeURIComponent(item.project_id)}`)}
                            title={t('asmScan.title.assess', null, '基于该项目资产发起深度测评')}
                        >
                            {t('asmScan.btn.assess', null, '深度测评')}
                        </Button>
                    )}
                    <Button
                        size="small"
                        theme="borderless"
                        icon={<IconSync />}
                        loading={syncingId === item.id}
                        onClick={() => quickSync(item)}
                        aria-label={t('asmScan.aria.sync', null, '同步进度')}
                    />
                    {canManage && ['running', 'submitted', 'waiting'].includes(item.status) && (
                        <Button
                            size="small"
                            theme="borderless"
                            type="danger"
                            icon={<IconStop />}
                            onClick={() => quickStop(item)}
                            aria-label={t('asmScan.aria.stop', null, '停止任务')}
                        />
                    )}
                </Space>
            )
        }
    ];

    const hasNoResourcesAndNoTasks = !tasksRes.loading && resources.length === 0 && items.length === 0 && !filters.query && !filters.status && !filters.provider;

    return (
        <>
            <ErrorBanner error={tasksRes.error} onRetry={tasksRes.reload} />
            <SectionCard
                title={t('asmScan.section.taskList', null, '扫描任务列表')}
                extra={<Text type="tertiary" size="small">{t('asmScan.text.totalTasks', { n: total }, '共 {{n}} 个任务')}</Text>}
            >
                {hasNoResourcesAndNoTasks ? (
                    <div className="asm-empty-guide">
                        <Text strong>{t('asmScan.empty.taskList.title', null, '尚未配置外部 ASM 测绘资源')}</Text>
                        <Text type="tertiary" size="small">
                            {t('asmScan.empty.taskList.desc', null, '先接入 ARL（灯塔）、XingRin（星环）或 ScopeSentry 服务连接，即可在此统一下发扫描、浏览本地快照或交由 Pi Agent 自动复核。')}
                        </Text>
                        {canManage && onOpenAddResource && (
                            <Button theme="solid" type="primary" icon={<IconPlus />} onClick={onOpenAddResource}>
                                {t('asmScan.addAsmResource', null, '新增 ASM 资源')}
                            </Button>
                        )}
                    </div>
                ) : (
                    <>
                        <div className="asm-toolbar">
                            <div className="asm-filter-bar">
                                {projectOptions.length > 1 && (
                                    <Select
                                        optionList={projectOptions}
                                        value={filters.projectId || ''}
                                        onChange={val => setFilters(prev => ({ ...prev, projectId: val || '', page: 1 }))}
                                        filter
                                        style={{ width: 160 }}
                                    />
                                )}
                                <Select
                                    optionList={PROVIDER_FILTER_OPTIONS}
                                    value={filters.provider}
                                    onChange={val => setFilters(prev => ({ ...prev, provider: val || '', page: 1 }))}
                                    style={{ width: 145 }}
                                />
                                <Select
                                    optionList={resourceOptions}
                                    value={filters.resourceId}
                                    onChange={val => setFilters(prev => ({ ...prev, resourceId: val || '', page: 1 }))}
                                    style={{ width: 165 }}
                                />
                                <Select
                                    optionList={STATUS_FILTER_OPTIONS}
                                    value={filters.status}
                                    onChange={val => setFilters(prev => ({ ...prev, status: val || '', page: 1 }))}
                                    style={{ width: 145 }}
                                />
                                <Input
                                    prefix={<IconSearch />}
                                    value={queryDraft}
                                    onChange={setQueryDraft}
                                    onEnterPress={() => setFilters(prev => ({ ...prev, query: queryDraft.trim(), page: 1 }))}
                                    placeholder={t('asmScan.placeholder.searchTasks', null, '搜索任务名、目标或任务 ID')}
                                    style={{ width: 240 }}
                                    showClear
                                />
                                <Button onClick={() => setFilters(prev => ({ ...prev, query: queryDraft.trim(), page: 1 }))}>
                                    {t('asmScan.btn.query', null, '查询')}
                                </Button>
                            </div>
                        </div>
                        <DataTable
                            columns={columns}
                            dataSource={items}
                            loading={tasksRes.loading}
                            emptyText={t('asmScan.table.emptyTasks', null, '暂无符合条件的 ASM 扫描任务')}
                            pagination={{
                                currentPage: filters.page,
                                pageSize: filters.pageSize,
                                total,
                                onPageChange: page => setFilters(prev => ({ ...prev, page })),
                                onPageSizeChange: pageSize => setFilters(prev => ({ ...prev, page: 1, pageSize }))
                            }}
                        />
                    </>
                )}
            </SectionCard>
        </>
    );
}
