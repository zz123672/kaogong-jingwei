import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { api, useFetch } from '../lib/api.js';
import { Badge, Breadcrumb, Button, Card, DataStatusBadge, ErrorBox, FeedbackButton, SourceLine, Spinner, useToast } from '../components/ui.jsx';

function Row({ label, children }) {
  return (
    <div className="grid grid-cols-[86px_1fr] gap-2 border-b border-slate-100 py-2 last:border-0">
      <div className="text-[12.5px] text-slate-400">{label}</div>
      <div className="text-[13px] leading-6 text-slate-700">{children || '—'}</div>
    </div>
  );
}

export default function PositionDetail() {
  const { id } = useParams();
  const { data, loading, error, refetch } = useFetch(`/positions/${id}`);
  const [toast, setToast] = useToast();
  const [saving, setSaving] = useState(false);

  const save = async () => {
    setSaving(true);
    try {
      await api.post('/favorites', { positionId: Number(id) });
      setToast('已加入收藏');
    } catch (e) {
      setToast(e.status === 409 ? '已经收藏过了' : e.message);
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <Spinner />;
  if (error) return <ErrorBox error={error} onRetry={refetch} />;
  const p = data.position;
  const s = data.source;

  return (
    <div className="space-y-4">
      <Breadcrumb items={[{ label: '职位匹配', to: '/match' }, { label: '完整职位表', to: '/positions' }, { label: '职位详情' }]} />

      <Card className="p-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="text-[19px] font-semibold leading-snug">{p.deptName}</h1>
            <div className="mt-1 text-[14px] text-slate-700">{p.positionName}</div>
            <div className="mt-2 flex flex-wrap items-center gap-1.5">
              <Badge tone="slate">{p.positionAttr || '普通职位'}</Badge>
              <Badge tone="slate">{p.examCategory || '—'}</Badge>
              <DataStatusBadge status={p.dataStatus} />
              {p.freshGradRule?.includes('限2027') && <Badge tone="warn">限 2027 届毕业生</Badge>}
            </div>
          </div>
          <Button onClick={save} disabled={saving}>{saving ? '收藏中…' : '收藏这个职位'}</Button>
        </div>

        <div className="mt-3">
          <Row label="职位代码">{p.positionCode}</Row>
          <Row label="用人司局">{p.bureau}</Row>
          <Row label="招录人数"><b>{p.headcount}</b> 人 · 面试人员比例 {p.interviewRatio || '—'}</Row>
          <Row label="专业要求">{p.majorRaw}</Row>
          <Row label="学历学位">{p.education} / {p.degree}</Row>
          <Row label="政治面貌">{p.political}</Row>
          <Row label="基层经历">{p.grassroots}</Row>
          <Row label="服务基层项目">{p.serviceProject}</Row>
          <Row label="专业能力测试">{p.profTest}</Row>
          <Row label="工作地点">{p.workLocation}（落户：{p.settleLocation || '—'}）</Row>
          <Row label="职位简介">{p.summary}</Row>
          <Row label="备注">
            <div className="whitespace-pre-wrap">{p.remark}</div>
            <div className="mt-1 text-[11.5px] text-slate-400">
              备注栏常藏着关键限制（如「限男性」「需体测」「最低服务年限」），报名前务必逐条读。
            </div>
          </Row>
          <Row label="联系方式">{p.phone || '见简章原文'}</Row>
        </div>
      </Card>

      {s && (
        <Card className="border-emerald-200 bg-emerald-50/40 p-4">
          <div className="flex items-center gap-2">
            <Badge tone="official">数据出处</Badge>
            <span className="text-[12.5px] text-emerald-900">这一条来自下面这份官方文件，可以点开核对</span>
          </div>
          <div className="mt-2 text-[13px] font-medium text-slate-800">{s.title}</div>
          <div className="mt-1 text-[12px] leading-6 text-slate-600">
            发布：{s.publishedAt || '—'} · 采集入库：{s.fetchedAt || p.collectedAt} · 收录方式：{s.coverage}
            <br />
            {s.note}
          </div>
          <div className="mt-2">
            <SourceLine
              url={s.url}
              targetType="position"
              targetId={p.id}
              targetLabel={`${p.deptName} · ${p.positionName}`}
              extra={<span>官方专题网站：{s.orgUrl}</span>}
            />
          </div>
        </Card>
      )}

      <Card className="p-4">
        <div className="flex items-center justify-between">
          <div className="text-[13.5px] font-semibold">这条信息的反馈</div>
          <FeedbackButton targetType="position" targetId={p.id} targetLabel={`${p.deptName} · ${p.positionName}`} />
        </div>
        {data.feedbacks.length === 0 ? (
          <p className="mt-2 text-[12.5px] text-slate-400">还没有人反馈过这条信息。</p>
        ) : (
          <ul className="mt-2 space-y-2">
            {data.feedbacks.map((f) => (
              <li key={f.id} className="rounded-lg bg-slate-50 px-3 py-2">
                <div className="flex items-center gap-2 text-[12px]">
                  <Badge tone={f.status === '已修复' ? 'official' : f.status === '已采纳' ? 'brand' : 'warn'}>{f.status}</Badge>
                  <span className="text-slate-500">{f.kind}</span>
                  <span className="text-slate-400">#{f.id}</span>
                </div>
                <div className="mt-1 text-[12.5px] leading-6 text-slate-700">{f.content}</div>
                {f.admin_note && <div className="mt-1 text-[12px] text-emerald-800">处理说明：{f.admin_note}</div>}
              </li>
            ))}
          </ul>
        )}
      </Card>
      {toast}
    </div>
  );
}
