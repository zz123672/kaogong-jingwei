import { useFetch } from '../lib/api.js';
import {
  Badge, Breadcrumb, Card, ErrorBox, FeedbackButton, NotCovered, PageHeader, SectionTitle, Spinner,
} from '../components/ui.jsx';

const DOC_TYPE = {
  positions: '职位表', announcement: '招考公告', guide: '报考指南', cutoff: '合格线', timeline: '时间节点', notice: '通知',
};

function yearOf(code) {
  const m = /(\d{4})/.exec(code || '');
  return m ? `${m[1]} 年度` : '—';
}

export default function Sources() {
  const src = useFetch('/meta/sources');
  const cov = useFetch('/meta/coverage');

  const rows = [];
  for (const s of src.data?.sources || []) {
    for (const d of s.documents) {
      rows.push({
        key: `${s.code}-${d.id}`,
        category: DOC_TYPE[d.doc_type] || d.doc_type,
        org: s.org,
        orgUrl: s.base_url,
        coverage: yearOf(d.cycle_code),
        coverageLevel: d.coverage,
        collectedAt: d.fetched_at,
        url: d.url,
        title: d.title,
      });
    }
  }

  return (
    <div>
      <Breadcrumb items={[{ label: '数据来源' }]} />
      <PageHeader
        title="数据来源说明"
        desc="这里列出本产品全部数据的出处、覆盖年份和采集日期。我们只承诺「已收录的范围」，没收录的明确写「暂未覆盖」，不承诺全国全量。"
      />

      <div className="mb-4 rounded-md border border-line bg-mist px-3 py-2.5 text-[11.5px] leading-6 text-slate-500">
        <span className="font-medium text-slate-600">关于浏览器的「不安全」提示：</span>
        国家公务员局专题网站和浙江省考录用网目前只提供 http 访问，没有部署证书，点进去时浏览器会在地址栏标「不安全」或提示「连接不是私密连接」。
        这是对方站点的配置问题，链接已按各站实际支持的协议生成，可以正常打开。
      </div>

      <ErrorBox error={src.error} onRetry={src.refetch} />
      {src.loading && <Spinner />}

      {/* 数据源 */}
      <div className="mb-6 grid gap-3 sm:grid-cols-2">
        {(src.data?.sources || []).map((s) => (
          <Card key={s.code} className="p-4">
            <div className="flex items-center gap-2">
              <Badge tone={s.exam_type === 'national' ? 'official' : 'navy'}>
                {s.exam_type === 'national' ? '国考' : '省考'}
              </Badge>
              <span className="text-[14px] font-semibold text-ink">{s.name}</span>
            </div>
            <p className="mt-1.5 text-[12px] leading-6 text-slate-500">
              发布方：{s.org}
              <br />
              官网：
              <a href={s.base_url} target="_blank" rel="noreferrer noopener" className="text-navy hover:underline">
                {s.base_url}
              </a>
              {s.base_url.startsWith('http://') && (
                <span className="ml-1 text-slate-400">（该站未启用 HTTPS）</span>
              )}
            </p>
            <p className="mt-1.5 text-[12px] leading-6 text-slate-500">收录：{s.coverage_note}</p>
          </Card>
        ))}
      </div>

      {/* 明细表 */}
      <SectionTitle sub="每条数据都对应一份可公开访问的官方原文">已收录数据明细</SectionTitle>
      <Card className="table-scroll overflow-x-auto">
        <table className="w-full min-w-[760px] text-left text-[12.5px]">
          <thead className="bg-mist text-[11.5px] text-slate-500">
            <tr>
              <th className="whitespace-nowrap px-3 py-2 font-medium">数据类别</th>
              <th className="whitespace-nowrap px-3 py-2 font-medium">来源官网</th>
              <th className="whitespace-nowrap px-3 py-2 font-medium">覆盖年份</th>
              <th className="whitespace-nowrap px-3 py-2 font-medium">采集日期</th>
              <th className="whitespace-nowrap px-3 py-2 font-medium">原文链接</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.key} className="border-t border-line align-top">
                <td className="px-3 py-2.5">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="font-medium text-slate-800">{r.category}</span>
                    <span className="rounded bg-slate-100 px-1 py-0.5 text-[10.5px] text-slate-500">{r.coverageLevel}</span>
                  </div>
                  <div className="mt-0.5 line-clamp-2 max-w-[240px] text-[11px] text-slate-400">{r.title}</div>
                </td>
                <td className="px-3 py-2.5 text-slate-600">
                  <a href={r.orgUrl} target="_blank" rel="noreferrer noopener" className="hover:text-navy hover:underline">
                    {r.org}
                  </a>
                </td>
                <td className="px-3 py-2.5 text-slate-600">{r.coverage}</td>
                <td className="px-3 py-2.5 text-slate-600">{r.collectedAt || '—'}</td>
                <td className="px-3 py-2.5">
                  <a href={r.url} target="_blank" rel="noreferrer noopener" className="whitespace-nowrap text-navy hover:underline">
                    查看原文 ↗
                  </a>
                </td>
              </tr>
            ))}
            {rows.length === 0 && !src.loading && (
              <tr><td colSpan={5} className="px-3 py-8 text-center text-slate-400">暂无数据</td></tr>
            )}
          </tbody>
        </table>
      </Card>

      {/* 已收录范围 */}
      <section className="mt-7">
        <SectionTitle sub="已收录批次及各自的数据量">已收录范围</SectionTitle>
        {cov.loading && <Spinner />}
        {cov.data && (
          <Card className="table-scroll overflow-x-auto">
            <table className="w-full min-w-[640px] text-left text-[12.5px]">
              <thead className="bg-mist text-[11.5px] text-slate-500">
                <tr>
                  <th className="px-3 py-2 font-medium">批次</th>
                  <th className="whitespace-nowrap px-3 py-2 text-center font-medium">职位</th>
                  <th className="whitespace-nowrap px-3 py-2 text-center font-medium">招录人数</th>
                  <th className="whitespace-nowrap px-3 py-2 text-center font-medium">合格线</th>
                  <th className="whitespace-nowrap px-3 py-2 text-center font-medium">省考进面分</th>
                  <th className="whitespace-nowrap px-3 py-2 text-center font-medium">时间节点</th>
                  <th className="whitespace-nowrap px-3 py-2 text-center font-medium">政策问答块</th>
                </tr>
              </thead>
              <tbody>
                {cov.data.cycles.map((c) => (
                  <tr key={c.code} className="border-t border-line">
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

      {/* 未覆盖 */}
      <section className="mt-7">
        <SectionTitle sub="这些数据我们没有，也不会假装有">未收录范围（暂未覆盖）</SectionTitle>
        {cov.data && (
          <div className="space-y-2">
            {cov.data.not_covered.map((n) => (
              <Card key={n.item} className="border-amber-200 bg-amber-50/50 px-3.5 py-2.5">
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

        <p className="mt-3 text-[12px] leading-6 text-slate-500">
          未收录范围暂未覆盖，可
          <FeedbackButton targetType="other" targetId={null} targetLabel="数据收录需求" label="提交需求反馈" />。
        </p>
      </section>

      <Card className="mt-6 bg-mist px-3.5 py-3 text-[12px] leading-6 text-slate-500">
        {cov.data?.scope_statement}
      </Card>
    </div>
  );
}
