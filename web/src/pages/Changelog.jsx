import { useFetch } from '../lib/api.js';
import { Badge, Card, Spinner, ErrorBox } from '../components/ui.jsx';

const COLORS = ['border-slate-300', 'border-brand-400', 'border-emerald-400'];

export default function Changelog() {
  const { data, loading, error, refetch } = useFetch('/meta/changelog');

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-[20px] font-semibold tracking-tight">更新日志 · 三轮迭代</h1>
        <p className="mt-1 max-w-3xl text-[13px] leading-6 text-slate-600">
          每一轮都按「依据 → 改了什么 → 效果如何」写清楚。依据只写可核实的事实：官方公告的发布时间、原文条款、以及本产品在导入和核验数据时实际发现的问题。
        </p>
      </div>

      <ErrorBox error={error} onRetry={refetch} />
      {loading && <Spinner />}

      {data?.entries?.map((e, i) => (
        <Card key={e.id} className={`border-l-4 p-4 ${COLORS[i % COLORS.length]}`}>
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone={i === 0 ? 'slate' : i === 1 ? 'brand' : 'official'}>{e.version}</Badge>
            <h2 className="text-[15px] font-semibold">{e.title}</h2>
            <span className="ml-auto text-[11.5px] text-slate-400">{e.released_at}</span>
          </div>

          <div className="mt-3 space-y-3">
            <div>
              <div className="mb-1 text-[11.5px] font-semibold tracking-wide text-slate-400">依据</div>
              <p className="text-[13px] leading-7 text-slate-600">{e.basis}</p>
            </div>
            <div>
              <div className="mb-1 text-[11.5px] font-semibold tracking-wide text-slate-400">改了什么</div>
              <p className="text-[13px] leading-7 text-slate-600">{e.changes}</p>
            </div>
            <div>
              <div className="mb-1 text-[11.5px] font-semibold tracking-wide text-slate-400">效果如何</div>
              <p className="text-[13px] leading-7 text-slate-600">{e.effect}</p>
            </div>
            {e.commit_ref && (
              <div className="text-[11.5px] text-slate-400">代码提交：<code className="rounded bg-slate-100 px-1">{e.commit_ref}</code></div>
            )}
          </div>
        </Card>
      ))}

      {data?.note && (
        <Card className="bg-slate-50/70 p-3 text-[12px] leading-6 text-slate-500">{data.note}</Card>
      )}
    </div>
  );
}
