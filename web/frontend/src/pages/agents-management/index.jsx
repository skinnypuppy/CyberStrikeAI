import { useState } from 'react';
import { Button, Form, Input, Select, Space, Switch, Tag, Typography } from '@douyinfe/semi-ui';
import { IconDelete, IconEdit, IconPlus, IconRefresh, IconSearch } from '@douyinfe/semi-icons';
import { api } from '../../lib/http';
import { useAuth } from '../../lib/auth';
import { useT } from '../../lib/i18n';
import { useResource } from '../../components/hooks';
import { DataTable, ErrorBanner, JsonViewer, KeyValueList, MarkdownView, PageHeader, SectionCard, confirmAction, toastError, toastSuccess, Drawer } from '../../components/ui';

const { Text } = Typography;

function extractEnglishDesc(desc) {
    if (!desc) return desc;
    const parts = desc.split('。');
    if (parts.length > 1) return parts[parts.length - 1].trim();
    return desc;
}

function agentDisplayName(t, name) {
    if (!name) return name;
    return t('agentNames.' + name, null, name);
}

export default function AgentsManagementPage() {
    const t = useT();
    const { hasPermission } = useAuth();
    const canWrite = hasPermission('agents:write');
    const canDelete = hasPermission('agents:delete');
    const [search, setSearch] = useState('');
    const [detail, setDetail] = useState(null);
    const [editor, setEditor] = useState(null);
    const [saving, setSaving] = useState(false);

    const agents = useResource(() => api.get('/multi-agent/markdown-agents'), []);
    const rows = (Array.isArray(agents.data?.agents) ? agents.data.agents : []).filter(item => {
        if (!search) return true;
        const needle = search.toLowerCase();
        return [item.name, item.id, item.filename, item.description].some(value => String(value || '').toLowerCase().includes(needle));
    });

    const openDetail = async record => {
        try {
            setDetail(await api.get(`/multi-agent/markdown-agents/${encodeURIComponent(record.filename)}`));
        } catch (error) {
            toastError(error, t('agentsPage.loadOneFailed', null, '读取智能体失败'));
        }
    };

    const save = async () => {
        const values = await editor.form.validate();
        setSaving(true);
        try {
            await api.post('/multi-agent/markdown-agents', {
                filename: values.filename?.trim() || '',
                name: values.name.trim(),
                description: values.description?.trim() || '',
                instruction: values.instruction,
                kind: values.kind || 'sub',
                tools: String(values.tools || '').split(',').map(item => item.trim()).filter(Boolean)
            });
            toastSuccess(t('agentsPage.saveOk', null, '智能体已保存'));
            setEditor(null);
            agents.reload();
        } catch (error) {
            toastError(error, t('agentsPage.saveFailed', null, '保存智能体失败'));
        } finally {
            setSaving(false);
        }
    };

    const remove = row => confirmAction({
        title: t('agentsPage.deleteConfirm', { name: row.name || row.filename }, `删除智能体「${row.name || row.filename}」？`),
        onOk: async () => {
            await api.del(`/multi-agent/markdown-agents/${encodeURIComponent(row.filename)}`);
            toastSuccess(t('agentsPage.deleteOk', null, '已删除'));
            agents.reload();
        }
    });

    const columns = [
        {
            title: t('agentsPage.title', null, '智能体'), dataIndex: 'name', render: (value, record) => (
                <Space vertical spacing={0} align="start">
                    <Space>
                        <Text strong>{agentDisplayName(t, value) || record.id}</Text>
                        {record.is_orchestrator && <Tag size="small" color="purple">{t('agentsPage.badgeOrchestrator', null, '编排器')}</Tag>}
                    </Space>
                    <Text type="tertiary">{record.filename}</Text>
                </Space>
            )
        },
        { title: t('agentsPage.fieldRole', null, '类型'), dataIndex: 'kind', width: 110, render: value => <Tag size="small">{value || 'sub'}</Tag> },
        { title: t('agentsPage.fieldDesc', null, '描述'), dataIndex: 'description', render: value => <Text type="tertiary" ellipsis={{ showTooltip: true }} style={{ maxWidth: 460 }}>{extractEnglishDesc(value) || '—'}</Text> },
        {
            title: t('common.actions', null, '操作'), width: 180, render: (_, record) => (
                <Space>
                    <Button size="small" theme="borderless" onClick={() => openDetail(record)}>{t('common.view', null, '详情')}</Button>
                    {canWrite && <Button size="small" theme="borderless" icon={<IconEdit />} onClick={() => setEditor({ record, form: {} })} />}
                    {canDelete && <Button size="small" theme="borderless" type="danger" icon={<IconDelete />} onClick={() => remove(record)} />}
                </Space>
            )
        }
    ];

    return (
        <div>
            <PageHeader
                title={t('agentsPage.title', null, '智能体管理')}
                description={agents.data?.dir ? `${t('agentsPage.dirLabel', null, '目录')}：${agents.data.dir}` : t('agentsPage.hint', null, '以 Markdown 文件定义的子智能体与编排器。')}
                extra={(
                    <Space>
                        <Button icon={<IconRefresh />} onClick={() => agents.reload()} loading={agents.loading}>{t('common.refresh', null, '刷新')}</Button>
                        {canWrite && <Button theme="solid" type="primary" icon={<IconPlus />} onClick={() => setEditor({ record: null, form: {} })}>{t('agentsPage.create', null, '新建智能体')}</Button>}
                    </Space>
                )}
            />
            {agents.data?.error && <ErrorBanner error={agents.data.error} />}
            <SectionCard title={`${t('agentsPage.title', null, '智能体')}（${rows.length}）`}>
                <ErrorBanner error={agents.error} onRetry={() => agents.reload()} />
                <DataTable
                    columns={columns}
                    dataSource={rows}
                    rowKey="filename"
                    loading={agents.loading}
                    pagination={{ pageSize: 20 }}
                    toolbar={<Input prefix={<IconSearch />} value={search} onChange={setSearch} placeholder={t('agentsPage.searchPlaceholder', null, '搜索名称或文件名')} style={{ width: 280 }} />}
                />
            </SectionCard>

            <Drawer
                title={editor?.record ? t('agentsPage.editTitle', null, '编辑智能体') : t('agentsPage.createTitle', null, '新建智能体')}
                visible={Boolean(editor)}
                key={editor?.record?.filename || 'new-agent'}
                onCancel={() => setEditor(null)}
                onOk={save}
                confirmLoading={saving}
                width={760}
            >
                <Form
                    getFormApi={form => setEditor(current => (current ? { ...current, form } : current))}
                    initValues={editor?.record ? {
                        filename: editor.record.filename,
                        name: editor.record.name,
                        description: editor.record.description,
                        kind: editor.record.kind || 'sub'
                    } : { kind: 'sub' }}
                >
                    <Form.Input field="filename" label={t('agentsPage.filename', null, '文件名（留空自动生成）')} placeholder={t('agentsPage.filenamePlaceholder', null, '例如 recon.md')} />
                    <Form.Input field="name" label={t('agentsPage.fieldName', null, '名称')} rules={[{ required: true, message: t('agentsPage.nameRequired', null, '请输入名称') }]} />
                    <Form.Input field="description" label={t('agentsPage.fieldDesc', null, '描述')} />
                    <Form.Select field="kind" label={t('agentsPage.fieldRole', null, '类型')} optionList={[
                        { value: 'sub', label: t('agentsPage.roleSub', null, '子智能体') },
                        { value: 'orchestrator', label: t('agentsPage.badgeOrchestrator', null, '编排器') },
                        { value: 'plan_execute', label: t('agentsPage.planExecute', null, '计划执行') }
                    ]} />
                    <Form.Input field="tools" label={t('agentsPage.fieldTools', null, '工具（逗号分隔）')} placeholder="toolName, mcp::tool" />
                    <Form.TextArea field="instruction" label={t('agentsPage.fieldInstruction', null, '指令（Markdown）')} autosize={{ minRows: 8, maxRows: 20 }} />
                </Form>
            </Drawer>

            <Drawer title={detail?.name ? agentDisplayName(t, detail.name) : t('agentsPage.detailTitle', null, '智能体详情')} visible={Boolean(detail)} onCancel={() => setDetail(null)} width={720}>
                {detail && (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                        <KeyValueList items={[
                            { label: t('agentsPage.filename', null, '文件名'), value: detail.filename },
                            { label: 'ID', value: detail.id },
                            { label: t('agentsPage.fieldRole', null, '类型'), value: detail.kind },
                            { label: t('agentsPage.fieldBindRole', null, '绑定角色'), value: detail.bind_role || '—' },
                            { label: t('agentsPage.fieldMaxIter', null, '最大迭代'), value: detail.max_iterations ?? '—' },
                            { label: t('agentsPage.fieldTools', null, '工具'), value: Array.isArray(detail.tools) && detail.tools.length ? detail.tools.join('、') : '—' }
                        ]} />
                        <MarkdownView content={detail.instruction || detail.raw || ''} />
                        <JsonViewer value={detail.raw || detail} title={t('agentsPage.rawMarkdown', null, '原始 Markdown')} collapsed />
                    </div>
                )}
            </Drawer>
        </div>
    );
}
