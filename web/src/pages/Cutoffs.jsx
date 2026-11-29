import { useState } from 'react';
import { useFetch } from '../lib/api.js';
import { Badge, Card, Spinner, ErrorBox, SourceLine, NotCovered, SectionTitle, Tabs } from '../components/ui.jsx';

function CutoffTable({ group }) {
  return (
    <Card className="overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-4 py-3">
        <div>
          <div className="text-[14px] font-semibold">{group.label}</div>
          <div className="mt-0.5 text-[11.5px] text-slate-500">
            {group.docTitle} · 发布 {group.publishedAt || '—'}
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Badge tone={group.examType === 'national' ? 'official' : 'brand'}>
            {group.examType === 'national' ? '国考' : '省考'}
          </Badge>
          {group.region && <span className="text-[11.5px] text-slate-500">{group.region}</span>}
        </div>
      </div>

      <div className="table-scroll overflow-x-auto">
        <table className="w-full min-w-[560px] text-left text-[13px]">
          <thead className="bg-slate-50 text-[11.5px] text-slate-500">
            <tr>
              <th className="px-4 py-2 font-medium">职位类别（官方原文表述）</th>
              <th className="px-3 py-2 text-center font-medium">总分</th>
              <th className="px-3 py-2 text-center font-medium">行测</th>
              <th className="px-3 py-2 text-center font-medium">专业科目</th>
            </tr>
          </thead>
          <tbody>
            {group.rows.map((r) => (
              <tr key={r.id} className="border-t border-slate-100 align-top">
                <td className="px-4 py-2.5">
                  <div className="leading-6 text-slate-700">{r.category}</div>
                  {r.note && <div className="mt-0.5 text-[11.5px] leading-5 text-slate-400">{r.note}</div>}
                </td>
                <td className="px-3 py-2.5 text-center font-semibold text-ink">{r.total ?? '—'}</td>
                <td className="px-3 py-2.5 text-center text-slate-600">{r.xingce ?? '—'}</td>
                <td className="px-3 py-2.5 text-center text-slate-600">{r.specialty ?? '—'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="border-t border-slate-100 px-4 py-2.5">
        <SourceLine
          url={group.sourceUrl}
          publishedAt={group.publishedAt}
          collectedAt={group.collectedAt}
          targetType="cutoff"
          targetId={group.rows[0]?.id}
          targetLabel={`${group.label} 合格线`}
        />
      </div>
    </Card>
  );
}

export default function Cutoffs() {
  const [tab, setTab] = useState('national');
  const { data, loading, error, refetch } = useFetch('/cutoffs');
  const prov = useFetch('/province-scores?cycle=zj2026');

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-[20px] font-semibold tracking-tight">历年合格线</h1>
        <p className="mt-1 text-[13px] leading-6 text-slate-600">
          每条都附官方公告链接与发布日期。注意：国考是「总分 + 行测」双线，浙江省考是分类别的单科总分线，两种口径不能直接比。
        </p>
      </div>

      <Tabs
        value={tab}
        onChange={setTab}
        items={[
          { value: 'national', label: '国考', count: data?.national?.length },
          { value: 'province', label: '省考（已收录：浙江）', count: data?.province?.length },
        ]}
      />

      <ErrorBox error={error} onRetry={refetch} />
      {loading && <Spinner />}

      {data && tab === 'national' && (
        <div className="space-y-3">
          <div className="rounded-lg border border-brand-100 bg-brand-50/60 px-3 py-2 text-[12.5px] leading-6 text-brand-900">
            已收录 <b>{data.national.length}</b> 个年度的国考合格线（2021–2026）。近三年各档分数线保持稳定，2021 年度为「分层划线」，原文未单列行政执法类，此处按原文表述入库。
          </div>
          {data.national.map((g) => <CutoffTable key={g.cycle} group={g} />)}
        </div>
      )}

      {data && tab === 'province' && (
        <div className="space-y-4">
          <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-[12.5px] leading-6 text-amber-900">
            省考模块目前<b>只收录浙江省（2026 年度）</b>。其他省份显示「暂未覆盖」，不是因为那里没有数据，而是本产品还没采集。
          </div>
          {data.province.map((g) => <CutoffTable key={g.cycle} group={g} />)}

          <section>
            <SectionTitle sub="需要从各招录单位的面试名单中逐职位提取，本产品尚未采集">各职位进面最低分</SectionTitle>
            {prov.loading && <Spinner />}
            {prov.data && !prov.data.covered && <NotCovered title="暂未覆盖" reason={prov.data.notCoveredReason} />}
            {prov.data?.covered && (
              <Card className="divide-y divide-slate-100">
                {prov.data.items.map((it) => (
                  <div key={it.id} className="flex items-center justify-between px-4 py-2.5 text-[13px]">
                    <div>
                      <div className="font-medium text-slate-700">{it.positionName}</div>
                      <div className="text-[11.5px] text-slate-400">{it.deptName}</div>
                    </div>
                    <div className="font-semibold text-ink">{it.minScore}</div>
                  </div>
                ))}
              </Card>
            )}
          </section>
        </div>
      )}

      <Card className="bg-slate-50/60 p-4 text-[12px] leading-6 text-slate-500">
        合格线只说明「有资格进入下一环节」，不等于能进面。进面线取决于该职位报考者的成绩排名，官方不统一公布进面分，本产品也不做第三方整理的「报录比」。
      </Card>
    </div>
  );
}
