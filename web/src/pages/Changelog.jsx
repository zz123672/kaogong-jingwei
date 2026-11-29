import { useFetch } from '../lib/api.js';
import { Badge, Breadcrumb, Card, ErrorBox, PageHeader, Spinner } from '../components/ui.jsx';

const ROW = [
  { key: 'basis', label: '依据' },
  { key: 'changes', label: '改了什么' },
  { key: 'effect', label: '效果如何' },
];

export default function Changelog() {
  const { data, loading, error, refetch } = useFetch('/meta/changelog');
  const rounds = data?.entries?.length;

  return (
    <div>
      <Breadcrumb items={[{ label: '更新日志' }]} />
      <PageHeader
        title="更新日志"
        desc={`${rounds ? `共 ${rounds} 轮迭代，` : ''}每轮都按「依据 → 改了什么 → 效果如何」写清楚。依据只写可核实的事实：官方公告的发布时间、原文条款，以及导入和核验数据时实际发现的问题。`}
      />

      <ErrorBox error={error} onRetry={refetch} />
      {loading && <Spinner />}

      {(data?.entries || []).length > 0 && (
        <ol className="ml-1.5 border-l-2 border-slate-200 pl-6">
          {(data?.entries || []).map((e) => (
            <li key={e.id} className="relative pb-6 last:pb-0">
              <span className="absolute -left-[29px] top-2 h-2.5 w-2.5 rounded-full bg-navy ring-2 ring-white" />
              <div className="mb-2 flex flex-wrap items-center gap-2">
                <Badge tone="navy">{e.version}</Badge>
                <span className="text-[15px] font-semibold text-ink">{e.title}</span>
                <span className="text-[11.5px] text-slate-400">{e.released_at}</span>
              </div>

              <Card className="p-4">
                <dl className="space-y-3">
                  {ROW.map((r) => (
                    <div key={r.key} className="sm:grid sm:grid-cols-[84px_minmax(0,1fr)] sm:gap-3">
                      <dt className="mb-0.5 text-[12px] font-medium text-slate-400 sm:mb-0 sm:pt-0.5">{r.label}</dt>
                      <dd className="text-[13px] leading-7 text-slate-600">{e[r.key]}</dd>
                    </div>
                  ))}
                </dl>
                {e.commit_ref && (
                  <div className="mt-3 border-t border-line pt-2 text-[11.5px] text-slate-400">
                    代码提交：<code className="rounded bg-mist px-1 py-0.5 text-slate-600">{e.commit_ref}</code>
                  </div>
                )}
              </Card>
            </li>
          ))}
        </ol>
      )}

      {data?.note && (
        <Card className="mt-2 bg-mist px-3.5 py-3 text-[12px] leading-6 text-slate-500">{data.note}</Card>
      )}
    </div>
  );
}
