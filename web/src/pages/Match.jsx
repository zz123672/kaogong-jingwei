import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api, useFetch } from '../lib/api.js';
import {
  Badge, Breadcrumb, Button, Card, ErrorBox, FeedbackButton, MissingField, PageHeader, Spinner, Tabs, useToast,
} from '../components/ui.jsx';

const BUCKETS = [
  { key: 'ok', label: '可报岗位', tone: 'official' },
  { key: 'pending', label: '待确认', tone: 'warn' },
  { key: 'no', label: '不可报', tone: 'slate' },
];

const MAJOR_TIPS = [
  '计算机科学与技术', '软件工程', '会计学', '财务管理', '法学', '经济学', '金融学',
  '汉语言文学', '新闻学', '行政管理', '统计学', '数学与应用数学', '电子信息工程',
  '通信工程', '土木工程', '临床医学', '药学', '英语', '人力资源管理', '审计学',
];

export default function Match() {
  const profile = useFetch('/profile');
  const latest = useFetch('/match/latest');
  const [form, setForm] = useState(null);
  const [result, setResult] = useState(null);
  const [running, setRunning] = useState(false);
  const [tab, setTab] = useState('ok');
  const [saved, setSaved] = useState(() => new Set());
  const [toast, setToast] = useToast();

  useEffect(() => {
    api.get('/favorites').then((r) => setSaved(new Set((r.items || []).map((x) => x.positionId)))).catch(() => {});
  }, []);

  useEffect(() => {
    if (profile.data) {
      const p = profile.data.profile || {};
      setForm({
        education: p.education || '',
        major: p.major || '',
        political: p.political || '',
        fresh_grad: p.fresh_grad || '',
        grassroots_years: p.grassroots_years ?? 0,
      });
    }
  }, [profile.data]);

  useEffect(() => {
    if (latest.data?.run && !result) setResult(latest.data);
  }, [latest.data, result]);

  const complete = Boolean(form?.education && form?.major.trim() && form?.political && form?.fresh_grad);
  const counts = result?.counts || (result?.run ? {
    ok: result.run.ok_count, pending: result.run.pending_count, no: result.run.no_count,
  } : null);

  const itemsOf = (key) => {
    if (!result) return [];
    if (Array.isArray(result[key])) return result[key];
    if (Array.isArray(result.items)) return result.items.filter((x) => x.bucket === key);
    return [];
  };

  const run = async () => {
    if (!complete) {
      setToast('请先把学历、专业、政治面貌、应届身份填完');
      return;
    }
    setRunning(true);
    try {
      await api.put('/profile', form);
      const r = await api.post('/match', {});
      setResult(r);
      setTab('ok');
      setToast(`匹配完成：可报 ${r.counts.ok} / 待确认 ${r.counts.pending} / 不可报 ${r.counts.no}`);
      profile.refetch();
    } catch (e) {
      setToast(e.message);
      if (e.data?.needProfile) profile.refetch();
    } finally {
      setRunning(false);
    }
  };

  const save = async (id, label) => {
    try {
      await api.post('/favorites', { positionId: id });
      setSaved((prev) => new Set(prev).add(id));
      setToast(`已收藏：${label}`);
    } catch (e) {
      if (e.status === 409) {
        setSaved((prev) => new Set(prev).add(id));
        setToast('已经收藏过了');
      } else {
        setToast(e.message);
      }
    }
  };

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));
  const opt = profile.data?.options;

  return (
    <div>
      <Breadcrumb items={[{ label: '职位匹配' }]} />
      <PageHeader
        title="职位匹配"
        desc="录入你的条件，按《2027 年度招考简章》原文分成可报、待确认、不可报三类。专业只判字面命中，拿不准的一律进「待确认」，不替你否决。"
        actions={
          <Link to="/favorites" className="inline-flex h-8 items-center rounded-md border border-line bg-white px-3 text-[13px] text-slate-700 hover:border-navy hover:text-navy">
            我的收藏
          </Link>
        }
      />

      {/* 条件录入：横向一行（窄屏折行），不占左侧整列 */}
      <Card className="p-4">
        {profile.loading || !form ? (
          <Spinner label="读取条件" />
        ) : (
          <>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-[0.9fr_1.3fr_1fr_1fr_0.8fr_auto] lg:items-end">
              <label className="block">
                <span className="mb-1 block text-[12px] text-slate-500">学历</span>
                <select value={form.education} onChange={set('education')} className="h-8 w-full rounded-md border border-line bg-white px-2 text-[13px] outline-none focus:border-navy">
                  <option value="">请选择</option>
                  {(opt?.education || []).map((x) => <option key={x} value={x}>{x}</option>)}
                </select>
              </label>

              <label className="block">
                <span className="mb-1 block text-[12px] text-slate-500">专业</span>
                <input
                  list="major-tips"
                  value={form.major}
                  onChange={set('major')}
                  placeholder="写全称，如 计算机科学与技术"
                  className="h-8 w-full rounded-md border border-line bg-white px-2.5 text-[13px] outline-none focus:border-navy"
                />
                <datalist id="major-tips">
                  {MAJOR_TIPS.map((m) => <option key={m} value={m} />)}
                </datalist>
              </label>

              <label className="block">
                <span className="mb-1 block text-[12px] text-slate-500">政治面貌</span>
                <select value={form.political} onChange={set('political')} className="h-8 w-full rounded-md border border-line bg-white px-2 text-[13px] outline-none focus:border-navy">
                  <option value="">请选择</option>
                  {(opt?.political || []).map((x) => <option key={x} value={x}>{x}</option>)}
                </select>
              </label>

              <label className="block">
                <span className="mb-1 block text-[12px] text-slate-500">应届生身份</span>
                <select value={form.fresh_grad} onChange={set('fresh_grad')} className="h-8 w-full rounded-md border border-line bg-white px-2 text-[13px] outline-none focus:border-navy">
                  <option value="">请选择</option>
                  {(opt?.fresh || []).map((x) => <option key={x.value} value={x.value}>{x.label}</option>)}
                </select>
              </label>

              <label className="block">
                <span className="mb-1 block text-[12px] text-slate-500">基层经历（年）</span>
                <input
                  type="number" min="0" max="40"
                  value={form.grassroots_years}
                  onChange={(e) => setForm((f) => ({ ...f, grassroots_years: e.target.value }))}
                  className="h-8 w-full rounded-md border border-line bg-white px-2.5 text-[13px] outline-none focus:border-navy"
                />
              </label>

              <Button onClick={run} disabled={running} className="h-8 px-4 lg:mb-0">
                {running ? '匹配中…' : '开始匹配'}
              </Button>
            </div>

            <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-[11.5px] text-slate-400">
              <span>匹配依据：2027 年国考职位表原文，每条附原文片段与官方链接</span>
              <Link to="/positions" className="text-navy hover:underline">不限条件看完整职位表 →</Link>
            </div>
          </>
        )}
      </Card>

      <ErrorBox error={profile.error || latest.error} onRetry={() => { profile.refetch(); latest.refetch(); }} />

      {/* 结果区 */}
      <div className="mt-5">
        {running && (
          <Card className="flex items-center gap-2 p-4 text-[13px] text-slate-600">
            <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-navy-100 border-t-navy" />
            正在对 19426 个职位逐条比对……
          </Card>
        )}

        {!running && !counts && (
          <Card className="px-4 py-12 text-center">
            <p className="text-[13.5px] text-slate-500">请先填写条件后开始匹配</p>
            {latest.loading && <p className="mt-2 text-[12px] text-slate-400">正在读取上次结果…</p>}
          </Card>
        )}

        {counts && !running && (
          <>
            <Tabs
              value={tab}
              onChange={setTab}
              items={BUCKETS.map((b) => ({ value: b.key, label: b.label, count: counts[b.key] }))}
            />

            {result?.summary && (
              <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-[12px] leading-6 text-slate-500">
                <span>{result.summary || result.run?.summary}</span>
                <span className="text-slate-400">
                  引擎：{result.engine === 'rule+deepseek' ? '规则 + DeepSeek 复核' : '规则引擎'}
                  {result.totalCandidates ? ` · 候选 ${result.totalCandidates.toLocaleString()} 个` : ''}
                </span>
              </div>
            )}

            {result?.aiNote && (
              <div className="mt-2.5 flex items-start gap-2 rounded-md border border-line bg-mist px-3 py-2 text-[11.5px] leading-6 text-slate-600">
                <span className="mt-0.5 shrink-0 rounded border border-line bg-white px-1.5 text-[10px] font-medium tracking-wide text-navy">
                  AI
                </span>
                <span>{result.aiNote}</span>
              </div>
            )}

            {tab === 'pending' && (
              <div className="mt-3 rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-[12px] leading-6 text-amber-900">
                「待确认」不是「不能报」。专业原文里出现了与你专业相关的字眼，但没有直接包含全称，
                请对照《专业目录》或直接致电招录机关确认——这是最容易误判的一档。
              </div>
            )}

            {counts[tab] > itemsOf(tab).length && (
              <p className="mt-2 text-[11.5px] text-slate-400">
                共 {counts[tab].toLocaleString()} 个符合条件，列表按招录人数展示前 {itemsOf(tab).length} 个；
                想看全部可以用「不限条件看完整职位表」逐条筛。
              </p>
            )}

            <ResultTable
              rows={itemsOf(tab)}
              bucket={tab}
              empty="这一档没有职位。"
              onSave={save}
              saved={saved}
            />
          </>
        )}
      </div>

      {toast}
    </div>
  );
}

function ResultTable({ rows, bucket, empty, onSave, saved }) {
  if (!rows.length) {
    return <Card className="mt-3 px-4 py-10 text-center text-[13px] text-slate-500">{empty}</Card>;
  }

  const tone = bucket === 'ok' ? 'official' : bucket === 'pending' ? 'warn' : 'slate';
  const label = bucket === 'ok' ? '可报' : bucket === 'pending' ? '待确认' : '不可报';

  return (
    <Card className="mt-3 overflow-hidden">
      {/* 桌面端表头 */}
      <div className="hidden grid-cols-[1.05fr_1.35fr_1.5fr_0.8fr_0.55fr_0.7fr_1fr] gap-3 border-b border-line bg-mist px-4 py-2 text-[11.5px] text-slate-500 lg:grid">
        <span>部门</span>
        <span>岗位</span>
        <span>专业要求</span>
        <span>学历</span>
        <span>招录</span>
        <span>状态</span>
        <span className="text-right">操作</span>
      </div>

      <div className="divide-y divide-line">
        {rows.map((x) => (
          <div key={`${x.positionId}-${x.positionCode}`} className="px-4 py-3">
            <div className="grid gap-x-3 gap-y-1.5 lg:grid-cols-[1.05fr_1.35fr_1.5fr_0.8fr_0.55fr_0.7fr_1fr] lg:items-start">
              <div className="min-w-0">
                <div className="text-[13px] font-medium text-ink">{x.deptName}</div>
                <div className="truncate text-[11.5px] text-slate-400">{x.bureau}</div>
              </div>

              <div className="min-w-0">
                <Link to={`/positions/${x.positionId}`} className="text-[13px] text-ink hover:text-navy hover:underline">
                  {x.positionName}
                </Link>
                <div className="truncate text-[11.5px] text-slate-400">{x.workLocation || '—'}</div>
              </div>

              <div className="min-w-0 text-[12.5px] leading-5 text-slate-600">
                <span className="lg:hidden text-slate-400">专业：</span>
                {x.majorRaw
                  ? <span className="line-clamp-2">{x.majorRaw}</span>
                  : <MissingField targetType="position" targetId={x.positionId} targetLabel={`${x.deptName} · ${x.positionName}`} />}
              </div>

              <div className="text-[12.5px] text-slate-600">
                <span className="lg:hidden text-slate-400">学历：</span>
                {x.education || <MissingField targetType="position" targetId={x.positionId} targetLabel={`${x.deptName} · ${x.positionName}`} />}
              </div>

              <div className="text-[12.5px] text-slate-600">
                <span className="lg:hidden text-slate-400">招录：</span>{x.headcount} 人
              </div>

              <div>
                <Badge tone={tone}>{label}</Badge>
              </div>

              <div className="flex flex-wrap items-center gap-2 lg:flex-col lg:items-end lg:gap-1.5">
                <Button
                  size="sm"
                  variant={saved.has(x.positionId) ? 'ghost' : 'outline'}
                  disabled={saved.has(x.positionId)}
                  onClick={() => onSave(x.positionId, `${x.deptName} · ${x.positionName}`)}
                >
                  {saved.has(x.positionId) ? '已收藏' : '收藏'}
                </Button>
                <div className="flex items-center gap-2 text-[11.5px] leading-none">
                  {x.sourceUrl && (
                    <a href={x.sourceUrl} target="_blank" rel="noreferrer noopener" className="text-navy hover:underline">
                      查看原文 ↗
                    </a>
                  )}
                  <span className="text-slate-300">|</span>
                  <FeedbackButton
                    targetType="position"
                    targetId={x.positionId}
                    targetLabel={`${x.deptName} · ${x.positionName}`}
                    label="反馈问题"
                  />
                </div>
              </div>
            </div>

            <details className="mt-1.5">
              <summary className="cursor-pointer select-none text-[11.5px] text-slate-400 hover:text-navy">
                匹配依据（{(x.reasons || []).length} 条）
              </summary>
              <div className="mt-1.5 space-y-1.5 rounded-md bg-mist px-3 py-2">
                {(x.reasons || []).map((r, i) => (
                  <div key={i} className="flex gap-1.5 text-[12px] leading-6 text-slate-600">
                    <span className={bucket === 'no' ? 'text-rose-500' : bucket === 'pending' ? 'text-amber-500' : 'text-emerald-600'}>·</span>
                    {r}
                  </div>
                ))}
                {x.evidence && (
                  <div className="border-t border-line pt-1.5 text-[11.5px] leading-6 text-slate-500">
                    <span className="text-slate-400">简章原文：</span>{x.evidence}
                  </div>
                )}
              </div>
            </details>
          </div>
        ))}
      </div>
    </Card>
  );
}
