import { Link } from 'react-router-dom';
import { useFetch } from '../lib/api.js';
import { fmtDateTime } from '../lib/format.jsx';
import { Badge, Breadcrumb, Card, ErrorBox, PageHeader, Spinner } from '../components/ui.jsx';

const TONE = { 待处理: 'warn', 已采纳: 'brand', 已修复: 'official' };

export default function MyFeedback() {
  const { data, loading, error, refetch } = useFetch('/feedbacks/mine');

  return (
    <div className="space-y-4">
      <Breadcrumb items={[{ label: '我的反馈' }]} />
      <PageHeader
        title="我的反馈"
        desc="状态流转：待处理 → 已采纳 → 已修复。反馈和具体数据条目绑定，其他用户在对应条目下也能看到处理进度。"
      />

      <ErrorBox error={error} onRetry={refetch} />
      {loading && <Spinner />}

      {data && data.items.length === 0 && (
        <Card className="py-10 text-center text-[13px] text-slate-500">
          还没有提交过反馈。在任意职位、合格线、时间节点下方都有「反馈问题」入口。
        </Card>
      )}

      <div className="space-y-2">
        {data?.items.map((f) => (
          <Card key={f.id} className="p-3.5">
            <div className="flex flex-wrap items-center gap-2">
              <Badge tone={TONE[f.status]}>{f.status}</Badge>
              <span className="text-[12.5px] font-medium text-slate-700">{f.kind}</span>
              <span className="text-[11.5px] text-slate-400">#{f.id} · {fmtDateTime(f.created_at)}</span>
            </div>
            <div className="mt-1 text-[12px] text-slate-500">对象：{f.target_label || f.target_type}</div>
            <div className="mt-1 text-[13px] leading-6 text-slate-700">{f.content}</div>
            {f.admin_note && (
              <div className="mt-1.5 rounded-lg bg-emerald-50 px-2.5 py-1.5 text-[12px] text-emerald-800">处理说明：{f.admin_note}</div>
            )}
          </Card>
        ))}
      </div>

      <p className="pt-2 text-[11.5px] text-slate-400">
        管理员处理入口：<Link to="/admin" className="text-slate-500 underline hover:text-navy">管理后台</Link>
      </p>
    </div>
  );
}
