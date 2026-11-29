import { useFetch } from '../lib/api.js';
import { Badge, Card, Spinner, ErrorBox, SourceLine, SectionTitle, NotCovered } from '../components/ui.jsx';

const DOC_TYPE = {
  positions: '职位表', announcement: '公告', guide: '报考指南', cutoff: '合格线', timeline: '时间节点', notice: '通知',
};

export default function Sources() {
  const src = useFetch('/meta/sources');
  const cov = useFetch('/meta/coverage');

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-[20px] font-semibold tracking-tight">数据来源说明</h1>
        <p className="mt-1 max-w-3xl text-[13px] leading-6 text-slate-600">
          这里是本产品全部数据的出处清单。每条数据都标注了来源链接、发布方、发布日期和采集日期。
          我们只承诺「已收录的范围」，没收录的会明确写「暂未覆盖」。
        </p>
      </div>

      <ErrorBox error={src.error} onRetry={src.refetch} />
      {src.loading && <Spinner />}

      {src.data?.sources.map((s) => (
        <Card key={s.code} className="p-4">
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone={s.exam_type === 'national' ? 'official' : 'brand'}>{s.exam_type === 'national' ? '国考' : '省考'}</Badge>
            <span className="text-[14.5px] font-semibold">{s.name}</span>
          </div>
          <div className="mt-1 text-[12px] text-slate-500">
            发布方：{s.org} · 官网：<a href={s.base_url} target="_blank" rel="noreferrer" className="text-brand-600 hover:underline">{s.base_url}</a>
          </div>
          <p className="mt-2 rounded-lg bg-slate-50 px-3 py-2 text-[12.5px] leading-6 text-slate-600">
            <b>收录范围：</b>{s.coverage_note}
          </p>

          <div className="mt-3 space-y-1.5">
            {s.documents.map((d) => (
              <div key={d.id} className="rounded-lg border border-slate-200 px-3 py-2">
                <div className="flex flex-wrap items-center gap-1.5">
                  <Badge tone="slate">{DOC_TYPE[d.doc_type] || d.doc_type}</Badge>
                  <span className="text-[13px] font-medium text-slate-800">{d.title}</span>
                  <Badge tone={d.coverage === '全文' ? 'official' : 'warn'}>{d.coverage}</Badge>
                </div>
                <SourceLine
                  className="mt-1"
                  url={d.url}
                  publisher={d.publisher}
                  publishedAt={d.published_at}
                  collectedAt={d.fetched_at}
                />
                {d.note && <div className="mt-1 text-[11.5px] leading-6 text-slate-400">{d.note}</div>}
              </div>
            ))}
          </div>
        </Card>
      ))}

      <section>
        <SectionTitle sub="已收录的批次及各自的数据量">已收录范围</SectionTitle>
        {cov.loading && <Spinner />}
        {cov.data && (
          <Card className="table-scroll overflow-x-auto">
            <table className="w-full min-w-[640px] text-left text-[13px]">
              <thead className="bg-slate-50 text-[11.5px] text-slate-500">
                <tr>
                  <th className="px-3 py-2 font-medium">批次</th>
                  <th className="px-3 py-2 text-center font-medium">职位</th>
                  <th className="px-3 py-2 text-center font-medium">招录人数</th>
                  <th className="px-3 py-2 text-center font-medium">合格线</th>
                  <th className="px-3 py-2 text-center font-medium">省考进面分</th>
                  <th className="px-3 py-2 text-center font-medium">时间节点</th>
                  <th className="px-3 py-2 text-center font-medium">政策问答块</th>
                </tr>
              </thead>
              <tbody>
                {cov.data.cycles.map((c) => (
                  <tr key={c.code} className="border-t border-slate-100">
                    <td className="px-3 py-2">
                      <div className="font-medium text-slate-800">{c.label}</div>
                      <div className="text-[11px] text-slate-400">{c.coverage_note}</div>
                    </td>
                    <td className="px-3 py-2 text-center">{c.stats.positions || '—'}</td>
                    <td className="px-3 py-2 text-center">{c.stats.headcount || '—'}</td>
                    <td className="px-3 py-2 text-center">{c.stats.cutoffs || '—'}</td>
                    <td className="px-3 py-2 text-center">
                      {c.stats.province_scores ? c.stats.province_scores : <span className="text-amber-600">暂未覆盖</span>}
                    </td>
                    <td className="px-3 py-2 text-center">
                      {c.stats.timeline_total ? `${c.stats.timeline_confirmed}/${c.stats.timeline_total}` : '—'}
                    </td>
                    <td className="px-3 py-2 text-center">{c.stats.policy_chunks || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Card>
        )}
      </section>

      <section>
        <SectionTitle sub="这些数据我们没有，也不会假装有">未收录范围（暂未覆盖）</SectionTitle>
        {cov.data && (
          <div className="space-y-1.5">
            {cov.data.not_covered.map((n) => (
              <Card key={n.item} className="border-amber-200 bg-amber-50/50 px-3 py-2">
                <div className="text-[13px] font-medium text-amber-900">{n.item}</div>
                <div className="mt-0.5 text-[12px] leading-6 text-amber-800/80">{n.reason}</div>
              </Card>
            ))}
            <NotCovered
              title="关于「报录比 / 竞争比」"
              reason="官方不统一公开该数据，本产品既不做，也不使用第三方整理数据冒充官方。如你在别处看到具体数字，请先确认它的来源。"
            />
          </div>
        )}
      </section>

      <Card className="bg-slate-50/70 p-3 text-[12px] leading-6 text-slate-500">
        {cov.data?.scope_statement}
      </Card>
    </div>
  );
}
