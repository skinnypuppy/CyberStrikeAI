import { useEffect, useState } from 'react';
import { Banner, Button, Input, Space, Switch, Table, Tag, Typography } from '@douyinfe/semi-ui';
import { api } from '../../../lib/http';
import { useAuth } from '../../../lib/auth';
import { useT } from '../../../lib/i18n';
import { useResource } from '../../../components/hooks';
import { ErrorBanner, SectionCard, toastSuccess } from '../../../components/ui';
import { LoadingBlock, PermissionBanner } from './common';

export default function OperationsSection() {
    const t = useT();
    const { hasPermission } = useAuth();
    const canRead = hasPermission('config:read'), canWrite = hasPermission('config:write');
    const resource = useResource(() => api.get('/config/operations'), [], { skip: !canRead });
    const [form, setForm] = useState(null), [busy, setBusy] = useState(false), [error, setError] = useState(null), [status, setStatus] = useState(null), [health, setHealth] = useState(null), [healthBusy, setHealthBusy] = useState(false);
    useEffect(() => { if (resource.data) setForm(resource.data); }, [resource.data]);
    if (!canRead) return <PermissionBanner permission="config:read" />;
    if (resource.loading) return <LoadingBlock />;
    if (!form) return <ErrorBanner error={resource.error} />;
    const locked = busy || !canWrite;
    const update = (key, value) => setForm(prev => {
        const next = { ...prev, [key]: value };
        // Enabling HTTP request or web_fetch turns on HTTP evidence persistence by default
        // when neither was previously active, avoiding empty evidence_id confusion.
        if ((key === 'http_enabled' || key === 'fetch_enabled') && value && !prev.http_enabled && !prev.fetch_enabled && !prev.record_http) {
            next.record_http = true;
        }
        return next;
    });
    const sandbox = (key, value) => setForm(prev => ({ ...prev, sandbox: { ...prev.sandbox, [key]: value } }));
    const save = async () => {
        setBusy(true); setError(null);
        try {
            const saved = await api.put('/config/operations', form);
            resource.setData(saved);
            toastSuccess(t('operations.saved', null, 'Global capabilities configuration saved'));
        } catch (e) { setError(e); } finally { setBusy(false); }
    };
    const switches = [
        ['fetch_enabled', t('operations.fetchEnabled', null, 'Enable public page reader web_fetch')],
        ['http_enabled', t('operations.httpEnabled', null, 'Enable HTTP request & repeater tools')],
        ['record_http', t('operations.recordHttp', null, 'Persist HTTP evidence')],
        ['record_llm', t('operations.recordLlm', null, 'Persist model request diagnostics')],
        ['script_review', t('operations.scriptReview', null, 'Review script snapshots during HITL approval')],
        ['allow_private_http', t('operations.allowPrivateHttp', null, 'Allow HTTP request tool to access private networks')]
    ];
    return <>
        <SectionCard
            title={t('operations.researchTitle', null, 'Global Research & Evidence')}
            description={t('operations.researchDesc', null, 'Shared across chat, Pi multi-agent, batch tasks, and deep assessments.')}
        >
            {switches.map(([key, label]) => (
                <div key={key} style={{ marginBottom: 16 }}>
                    <Space>
                        <Switch aria-label={label} checked={!!form[key]} disabled={locked} onChange={v => update(key, v)} />
                        <Typography.Text>{label}</Typography.Text>
                    </Space>
                </div>
            ))}
            <Banner
                type="info"
                closeIcon={null}
                description={t('operations.researchBanner', null, 'WebFetch only reads public addresses. HTTP requests do not auto-retry or follow redirects; HTTP evidence recording covers http_request, http-framework-test, and web_fetch. Model diagnostics use Pi native provider callbacks with encrypted payloads and credential redaction.')}
            />
            <div className="settings-vision-grid" style={{ marginTop: 16 }}>
                <label className="settings-field">
                    {t('operations.retentionDays', null, 'Retention days')}
                    <Input type="number" min={1} max={365} value={String(form.retention_days)} disabled={locked} onChange={v => update('retention_days', Number(v))} />
                </label>
                <label className="settings-field">
                    {t('operations.maxBodyBytes', null, 'Max body bytes per payload')}
                    <Input type="number" min={4096} max={2097152} value={String(form.max_body_bytes)} disabled={locked} onChange={v => update('max_body_bytes', Number(v))} />
                </label>
            </div>
            <Typography.Paragraph type="tertiary">
                {t('operations.retentionHint', null, 'Evidence bound to vulnerabilities is exempt from retention purge. Model diagnostics are restricted to accounts with global config and monitor read access.')}
            </Typography.Paragraph>
        </SectionCard>
        <SectionCard
            title={t('operations.sandboxTitle', null, 'Task Container')}
            description={t('operations.sandboxDesc', null, 'Pi uses native tools and operations; commands run inside isolated non-root Docker containers.')}
        >
            <Space>
                <Switch aria-label={t('operations.sandboxEnabled', null, 'Enable task container')} checked={!!form.sandbox?.enabled} disabled={locked} onChange={v => sandbox('enabled', v)} />
                <Typography.Text>{t('operations.sandboxEnabled', null, 'Enable task container')}</Typography.Text>
            </Space>
            <div className="settings-vision-grid" style={{ marginTop: 16 }}>
                <label className="settings-field settings-field-wide">
                    {t('operations.sandboxImage', null, 'Tool image')}
                    <Input value={form.sandbox?.image || ''} disabled={locked} onChange={v => sandbox('image', v)} />
                </label>
                <label className="settings-field">
                    {t('operations.sandboxNetwork', null, 'Docker network')}
                    <Input value={form.sandbox?.network || 'none'} disabled={locked} onChange={v => sandbox('network', v)} />
                </label>
                {[
                    ['memory_mib', t('operations.sandboxMemory', null, 'Memory limit (MiB)')],
                    ['cpus', t('operations.sandboxCpus', null, 'CPU limit')],
                    ['pids', t('operations.sandboxPids', null, 'PID limit')]
                ].map(([key, label]) => (
                    <label className="settings-field" key={key}>
                        {label}
                        <Input type="number" value={String(form.sandbox?.[key] ?? '')} disabled={locked} onChange={v => sandbox(key, Number(v))} />
                    </label>
                ))}
            </div>
            <Banner
                type="info"
                closeIcon={null}
                description={t('operations.sandboxBanner', null, 'Defaults to none (no network). Containers only mount the conversation workspace (skills directory is read-only). Fails closed if Docker is unavailable.')}
            />
            <Button style={{ marginTop: 12 }} onClick={async () => { setError(null); try { setStatus(await api.get('/config/operations/sandbox')); } catch (e) { setError(e); } }}>
                {t('operations.checkSandbox', null, 'Check Docker & active containers')}
            </Button>
            {status && (
                <Typography.Paragraph>
                    {status.available ? t('operations.dockerAvailable', null, 'Docker available') : t('operations.dockerUnavailable', null, 'Docker unavailable')}
                    {' · '}
                    {t('operations.managedContainers', { count: status.instances?.length || 0 }, `{{count}} managed containers`)}
                </Typography.Paragraph>
            )}
        </SectionCard>
        <SectionCard
            title={t('operations.healthTitle', null, '跨入口能力与边界巡检')}
            description={t('operations.healthDesc', null, '核查当前开关、备份加密姿态、运行时限速器状态，以及各执行入口实际落地的安全与证据控制边界。')}
        >
            <Button
                loading={healthBusy}
                onClick={async () => {
                    setHealthBusy(true);
                    setError(null);
                    try {
                        setHealth(await api.get('/config/operations/health'));
                    } catch (e) {
                        setError(e);
                    } finally {
                        setHealthBusy(false);
                    }
                }}
            >
                {t('operations.runHealthCheck', null, '运行能力与边界巡检')}
            </Button>
            {health && (
                <div style={{ marginTop: 16 }}>
                    <Space wrap style={{ marginBottom: 12 }}>
                        <Tag color="green">{t('operations.healthBackupEnc', null, '备份强制口令加密')}</Tag>
                        <Tag color="green">{t('operations.healthKeyExcluded', null, '备份排除 secret.key')}</Tag>
                        <Tag color={health.backup_posture?.external_secret_key ? 'blue' : 'amber'}>
                            {health.backup_posture?.external_secret_key
                                ? t('operations.healthExtKey', null, '使用外部 CSAI_SECRET_KEY')
                                : t('operations.healthLocalKey', null, '使用本地 data/secret.key')}
                        </Tag>
                        <Tag color={health.sandbox?.available ? 'green' : 'grey'}>
                            {health.sandbox?.available ? 'Docker 可用' : 'Docker 不可用'} ({health.sandbox?.network_mode || 'none'})
                        </Tag>
                        <Tag color="indigo">
                            {t('operations.healthNoise', null, `限速跟踪主机 ${health.noise_governor?.active_hosts || 0} · 活跃退避 ${health.noise_governor?.active_backoffs || 0} · 累计限速 ${health.noise_governor?.total_throttled || 0}`)}
                        </Tag>
                        {health.external_mcp_trust && (
                            <Tag color={(health.external_mcp_trust.drifted || 0) > 0 ? 'red' : 'blue'}>
                                {t('operations.healthExtMCP', null, `外部 MCP 信任：已批准 ${health.external_mcp_trust.trusted || 0} / 漂移 ${health.external_mcp_trust.drifted || 0} / 待审 ${health.external_mcp_trust.unreviewed || 0}`)}
                            </Tag>
                        )}
                    </Space>
                    {(health.external_mcp_trust?.drifted || 0) > 0 && (
                        <Banner
                            type="danger"
                            closeIcon={null}
                            style={{ marginBottom: 12 }}
                            description={`检测到外部 MCP 工具定义或 Schema 发生漂移：${(health.external_mcp_trust.drifted_servers || []).join(', ')}。请通过 /api/external-mcp/:name/trust 复核差异后再重新批准。`}
                        />
                    )}
                    {health.sandbox?.host_bypass_note && (
                        <Banner type="warning" closeIcon={null} style={{ marginBottom: 12 }} description={health.sandbox.host_bypass_note} />
                    )}
                    <Table
                        size="small"
                        pagination={false}
                        scroll={{ x: 960 }}
                        rowKey="entry"
                        dataSource={health.entry_matrix || []}
                        columns={[
                            { title: '执行入口', dataIndex: 'label', width: 130 },
                            { title: 'RBAC', dataIndex: 'rbac', width: 110 },
                            { title: '排除门禁', dataIndex: 'scope_exclude', width: 150 },
                            { title: '白名单严格模式', dataIndex: 'strict_targets', width: 130 },
                            { title: '节奏治理', dataIndex: 'noise_governor', width: 170 },
                            { title: 'HTTP 证据', dataIndex: 'http_evidence', width: 170 },
                            { title: '容器/网络边界', dataIndex: 'sandbox', width: 150 }
                        ]}
                    />
                </div>
            )}
        </SectionCard>
        <ErrorBanner error={error} />
        <Button theme="solid" disabled={locked} loading={busy} onClick={save}>{t('operations.save', null, 'Save global capabilities')}</Button>
    </>;
}
