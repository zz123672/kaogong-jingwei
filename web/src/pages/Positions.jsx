import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { api, useFetch, qs } from '../lib/api.js';
import { Badge, Card, Button, Spinner, ErrorBox, SourceLine, DataStatusBadge, useToast } from '../components/ui.jsx';

const EDU = ['大专', '本科', '硕士', '博士'];
const POL = ['中共党员', '共青团员', '群众', '民主党派'];
const FRESH = [
  { value: 'yes', label: '我是应届（或择业期内未落实工作）' },
  { value: 'no', label: '我是往届且已工作' },
];

export default function Positions() {
  const [sp, setSp] = useSearchParams();
  const [toast, setToast] = useToast();

  const [form, setForm] = useState({
    major: sp.get('major') || '',
    education: sp.get('education') || '',
    political: sp.get('political') || '',
    fresh: sp.get('fresh') || '',
    grassroots: sp.get('grassroots') || '',
    q: sp.get('q') || '',
  });
  const [applied, setApplied] = useState(form);
  const [page, setPage] = useState(1);

  const path = useMemo(() => `/positions${qs({ ...applied, page, pageSize: 15 })}`, [applied, page]);
  const { data, loading, error, refetch } = useFetch(path);

  useEffect(() => {
    setSp(qs(applied).replace(/^\?/, ''), { replace: true });
    setPage(1);
  }, [applied, setSp]);

  const apply = () => setApplied({ ...form });
  const reset = () => {
    const empty = { major: '', education: '', political: '', fresh: '', grassroots: '', q: '' };
    setForm(empty);
    setApplied(empty);
  };

  const save = async (id) => {
    try {
      await api.post('/favorites', { positionId: id });
      setToast('已加入收藏，可以在「收藏与状态」里跟踪报名进度');
    } catch (e) {
      setToast(e.status === 409 ? '已经收藏过了' : e.message);
    }
  };

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-[20px] font-semibold tracking-tight">职位检索</h1>
        <p className="mt-1 text-[13px] leading-6 text-slate-600">
          数据来自国家公务员局《2027 年度招考简章》原件导入，共 <b>19426</b> 个职位、<b>35691</b> 人，字段未增删。
          下面的筛选是「按你的条件过滤」，筛出来的是<b>硬条件符合</b>的职位；专业口径仍要看原文。
        </p>
      </div>

      {/* ---------- 筛选 ---------- */}
      <Card className="p-3.5">
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
          <label className="block">
            <span className="mb-1 block text-[11.5px] text-slate-500">专业关键词</span>
            <input
              value={form.major}
              onChange={(e) => setForm((f) => ({ ...f, major: e.target.value }))}
              onKeyDown={(e) => e.key === 'Enter' && apply()}
              placeholder="如 计算机、会计、法学"
              className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-[13px] outline-none focus:border-brand-500"
            />
          </label>
          <label className="block">
            <span className="mb-1 block text-[11.5px] text-slate-500">学历</span>
            <select
              value={form.education}
              onChange={(e) => setForm((f) => ({ ...f, education: e.target.value }))}
              className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-[13px] outline-none focus:border-brand-500"
            >
              <option value="">不限</option>
              {EDU.map((x) => <option key={x} value={x}>{x}</option>)}
            </select>
          </label>
          <label className="block">
            <span className="mb-1 block text-[11.5px] text-slate-500">政治面貌</span>
            <select
              value={form.political}
              onChange={(e) => setForm((f) => ({ ...f, political: e.target.value }))}
              className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-[13px] outline-none focus:border-brand-500"
            >
              <option value="">不限</option>
              {POL.map((x) => <option key={x} value={x}>{x}</option>)}
            </select>
          </label>
          <label className="block">
            <span className="mb-1 block text-[11.5px] text-slate-500">应届身份</span>
            <select
              value={form.fresh}
              onChange={(e) => setForm((f) => ({ ...f, fresh: e.target.value }))}
              className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-[13px] outline-none focus:border-brand-500"
            >
              <option value="">不限</option>
              {FRESH.map((x) => <option key={x.value} value={x.value}>{x.label}</option>)}
            </select>
          </label>
          <label className="block">
            <span className="mb-1 block text-[11.5px] text-slate-500">基层工作经历（年）</span>
            <input
              type="number"
              min="0"
              max="40"
              value={form.grassroots}
              onChange={(e) => setForm((f) => ({ ...f, grassroots: e.target.value }))}
              placeholder="0"
              className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-[13px] outline-none focus:border-brand-500"
            />
          </label>
          <label className="block sm:col-span-2">
            <span className="mb-1 block text-[11.5px] text-slate-500">关键词（部门 / 职位 / 工作地点 / 备注）</span>
            <input
              value={form.q}
              onChange={(e) => setForm((f) => ({ ...f, q: e.target.value }))}
              onKeyDown={(e) => e.key === 'Enter' && apply()}
              placeholder="如 海关、税务局、杭州"
              className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-[13px] outline-none focus:border-brand-500"
            />
          </label>
          <div className="flex items-end gap-2">
            <Button onClick={apply} className="flex-1">筛选</Button>
            <Button variant="outline" onClick={reset}>重置</Button>
          </div>
        </div>
        <div className="mt-2 text-[11.5px] text-slate-400">
          提示：专业要求写成「0809电子科学与技术、0812计算机科学与技术…」这种代码清单，关键词能命中；不命中不等于不能报，去「职位匹配」用规则 + AI 复核更准。
        </div>
      </Card>

      {/* ---------- 结果 ---------- */}
      <ErrorBox error={error} onRetry={refetch} />
      {data?.notes?.length > 0 && (
        <div className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-[12px] leading-6 text-slate-500">
          {data.notes.map((n, i) => <div key={i}>· {n}</div>)}
        </div>
      )}

      {loading && <Spinner label="检索中" />}

      {data && (
        <>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="text-[13px] text-slate-600">
              共 <b className="text-ink">{data.total.toLocaleString()}</b> 条
              {data.total > 0 && <span className="text-slate-400">（第 {data.page} / {data.totalPages} 页）</span>}
            </div>
            <DataStatusBadge status={data.dataStatus} />
          </div>

          <div className="space-y-2.5">
            {data.items.map((p) => (
              <Card key={p.id} className="p-3.5">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <Link to={`/positions/${p.id}`} className="text-[14.5px] font-semibold hover:text-brand-700">
                        {p.deptName} · {p.positionName}
                      </Link>
                      <Badge tone="slate">{p.positionAttr || '普通职位'}</Badge>
                      {p.freshGradRule?.includes('限2027') && <Badge tone="warn">限2027届</Badge>}
                    </div>
                    <div className="mt-1 text-[12px] text-slate-500">
                      {p.bureau} · {p.workLocation} · 招 <b className="text-slate-700">{p.headcount}</b> 人 · 面试比 {p.interviewRatio || '—'}
                    </div>
                  </div>
                  <Button size="sm" variant="outline" onClick={() => save(p.id)}>收藏</Button>
                </div>

                <dl className="mt-2 grid gap-x-4 gap-y-1 text-[12.5px] sm:grid-cols-2">
                  <div className="flex gap-1.5"><dt className="shrink-0 text-slate-400">专业</dt><dd className="line-clamp-2 text-slate-600">{p.majorRaw || '—'}</dd></div>
                  <div className="flex gap-1.5"><dt className="shrink-0 text-slate-400">学历</dt><dd className="text-slate-600">{p.education || '—'} / {p.degree || '—'}</dd></div>
                  <div className="flex gap-1.5"><dt className="shrink-0 text-slate-400">政治面貌</dt><dd className="text-slate-600">{p.political || '—'}</dd></div>
                  <div className="flex gap-1.5"><dt className="shrink-0 text-slate-400">基层经历</dt><dd className="text-slate-600">{p.grassroots || '—'}</dd></div>
                </dl>

                <SourceLine
                  className="mt-2 border-t border-slate-100 pt-2"
                  url={p.sourceUrl}
                  collectedAt={p.collectedAt}
                  targetType="position"
                  targetId={p.id}
                  targetLabel={`${p.deptName} · ${p.positionName}`}
                  extra={<Link to={`/positions/${p.id}`} className="text-brand-600 hover:underline">查看简章原文片段 →</Link>}
                />
              </Card>
            ))}
          </div>

          {data.total === 0 && (
            <Card className="py-10 text-center text-[13px] text-slate-500">
              没有符合条件的职位。试试放宽学历/政治面貌，或减少关键词。
            </Card>
          )}

          {data.totalPages > 1 && (
            <div className="flex items-center justify-center gap-2 pt-1">
              <Button variant="outline" size="sm" disabled={data.page <= 1} onClick={() => setPage((p) => p - 1)}>上一页</Button>
              <span className="text-[12px] text-slate-500">{data.page} / {data.totalPages}</span>
              <Button variant="outline" size="sm" disabled={data.page >= data.totalPages} onClick={() => setPage((p) => p + 1)}>下一页</Button>
            </div>
          )}
        </>
      )}
      {toast}
    </div>
  );
}
