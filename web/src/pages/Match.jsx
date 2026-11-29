import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api, useFetch } from '../lib/api.js';
import { Badge, Card, Button, Spinner, ErrorBox, SourceLine, Tabs, useToast } from '../components/ui.jsx';

const BUCKETS = [
  { key: 'ok', label: '可报', tone: 'official' },
  { key: 'pending', label: '待确认', tone: 'warn' },
  { key: 'no', label: '不可报', tone: 'slate' },
];

export default function Match() {
  const profile = useFetch('/profile');
  const latest = useFetch('/match/latest');
  const [result, setResult] = useState(null);
  const [running, setRunning] = useState(false);
  const [tab, setTab] = useState('ok');
  const [toast, setToast] = useToast();

  useEffect(() => {
    if (latest.data?.run && !result) setResult(latest.data);
  }, [latest.data, result]);

  const run = async () => {
    setRunning(true);
    try {
      const r = await api.post('/match', {});
      setResult(r);
      setTab('ok');
      setToast(`匹配完成：可报 ${r.counts.ok} / 待确认 ${r.counts.pending} / 不可报 ${r.counts.no}`);
    } catch (e) {
      setToast(e.message);
      if (e.data?.needProfile) profile.refetch();
    } finally {
      setRunning(false);
    }
  };

  const save = async (id) => {
    try {
      await api.post('/favorites', { positionId: id });
      setToast('已加入收藏');
    } catch (e) {
      setToast(e.status === 409 ? '已经收藏过了' : e.message);
    }
  };

  const complete = profile.data?.complete;
  const counts = result?.counts || (result?.run ? {
    ok: result.run.ok_count, pending: result.run.pending_count, no: result.run.no_count,
  } : null);

  const itemsOf = (key) => {
    if (!result) return [];
    if (Array.isArray(result[key])) return result[key];
    if (Array.isArray(result.items)) return result.items.filter((x) => x.bucket === key);
    return [];
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-[20px] font-semibold tracking-tight">职位匹配</h1>
          <p className="mt-1 max-w-2xl text-[13px] leading-6 text-slate-600">
            规则引擎先按学历 / 政治面貌 / 基层年限 / 应届身份做硬条件判定；专业只判「是否字面命中」，未命中一律进「待确认」，
            <b>不判死</b>——因为专业目录有一级门类、二级大类的层级差异，程序判错了会让人白白放弃机会。
          </p>
        </div>
        <div className="flex gap-2">
          <Link to="/profile"><Button variant="outline">改条件</Button></Link>
          <Button onClick={run} disabled={running || !complete}>{running ? '匹配中…' : '运行匹配'}</Button>
        </div>
      </div>

      {!complete && !profile.loading && (
        <Card className="border-amber-200 bg-amber-50 p-4 text-[13px] text-amber-900">
          还没填「我的条件」。匹配需要学历、专业、政治面貌、应届身份四项，
          <Link to="/profile" className="mx-1 underline">去填写 →</Link>
        </Card>
      )}

      {!complete && !profile.loading && (
        <Card className="p-4">
          <div className="text-[13px] font-semibold">匹配会给你什么</div>
          <div className="mt-2 grid gap-2 sm:grid-cols-3">
            {[
              { t: '可报', d: '学历、政治面貌、基层年限、应届身份全部符合，且专业在简章原文里直接命中', tone: 'official' },
              { t: '待确认', d: '硬条件都过，但专业只“字面相关”，需要你对照专业目录或打电话确认', tone: 'warn' },
              { t: '不可报', d: '有硬条件明确不符（如仅限硕士、要求党员、要求 2 年基层经历）', tone: 'slate' },
            ].map((x) => (
              <div key={x.t} className="rounded-lg border border-slate-200 p-3">
                <Badge tone={x.tone}>{x.t}</Badge>
                <p className="mt-1.5 text-[12px] leading-6 text-slate-500">{x.d}</p>
              </div>
            ))}
          </div>
          <p className="mt-2 text-[11.5px] leading-6 text-slate-400">
            每条结果都会附上简章原文片段和官方链接；结果会存进数据库，刷新、换页都不丢。
          </p>
        </Card>
      )}

      {running && (
        <Card className="p-4">
          <div className="flex items-center gap-2 text-[13px] text-slate-600">
            <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-brand-300 border-t-transparent" />
            正在对 19426 个职位逐条比对……
          </div>
        </Card>
      )}

      <ErrorBox error={profile.error || latest.error} onRetry={() => { profile.refetch(); latest.refetch(); }} />

      {counts && (
        <div className="grid gap-3 sm:grid-cols-3">
          {BUCKETS.map((b) => (
            <Card key={b.key} className="p-3.5">
              <div className="flex items-center justify-between">
                <span className="text-[12.5px] text-slate-500">{b.label}</span>
                <Badge tone={b.tone}>{b.key === 'ok' ? '硬条件全过 + 专业命中' : b.key === 'pending' ? '硬条件过，专业待核' : '硬条件不符'}</Badge>
              </div>
              <div className="mt-1 text-[24px] font-bold tracking-tight text-ink">{counts[b.key]?.toLocaleString()}</div>
            </Card>
          ))}
        </div>
      )}

      {result && (
        <>
          <Card className="p-3.5">
            <div className="text-[12.5px] leading-6 text-slate-600">
              <b>本次匹配</b>：{result.summary || result.run?.summary}
              <span className="ml-2 text-slate-400">
                引擎：{result.engine === 'rule+deepseek' ? '规则 + DeepSeek 复核' : '规则引擎'}
                {result.run?.created_at ? ` · ${result.run.created_at}` : ''}
              </span>
            </div>
            {result.aiNote && (
              <div className="mt-1.5 rounded-lg border border-brand-100 bg-brand-50/60 px-2.5 py-1.5 text-[12px] text-brand-900">{result.aiNote}</div>
            )}
            <div className="mt-2 text-[11.5px] leading-6 text-slate-400">
              {result.method || '三档结果都只是「初筛」，最终以招录机关资格审查结论为准。每条结果都附简章原文片段，可点开核对。'}
            </div>
          </Card>

          <Tabs
            value={tab}
            onChange={setTab}
            items={BUCKETS.map((b) => ({ value: b.key, label: b.label }))}
          />

          {tab === 'pending' && (
            <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-[12.5px] leading-6 text-amber-900">
              「待确认」不是「不能报」：专业原文里出现了与你专业相关的字眼，但没有直接包含全称。请对照《专业目录》或直接打职位表里的招录机关电话确认——
              <b>这是最容易误判的一档，别自己替自己否决</b>。列表已按专业字面相关度排序。
            </div>
          )}

          <div className="space-y-2.5">
            {itemsOf(tab).map((x) => (
              <Card key={`${x.positionId}-${x.positionCode}`} className="p-3.5">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <Link to={`/positions/${x.positionId}`} className="text-[14px] font-semibold hover:text-brand-700">
                        {x.deptName} · {x.positionName}
                      </Link>
                      <Badge tone={tab === 'ok' ? 'official' : tab === 'pending' ? 'warn' : 'slate'}>
                        {BUCKETS.find((b) => b.key === tab)?.label}
                      </Badge>
                    </div>
                    <div className="mt-0.5 text-[12px] text-slate-500">
                      {x.bureau} · {x.workLocation} · 招 {x.headcount} 人
                    </div>
                  </div>
                  <Button size="sm" variant="outline" onClick={() => save(x.positionId)}>收藏</Button>
                </div>

                <ul className="mt-2 space-y-1">
                  {(x.reasons || []).map((r, i) => (
                    <li key={i} className="flex gap-1.5 text-[12.5px] leading-6 text-slate-600">
                      <span className={tab === 'no' ? 'text-rose-500' : tab === 'pending' ? 'text-amber-500' : 'text-emerald-600'}>·</span>
                      {r}
                    </li>
                  ))}
                </ul>

                <details className="mt-1.5">
                  <summary className="cursor-pointer text-[12px] text-slate-500 hover:text-brand-700">查看简章原文片段</summary>
                  <div className="mt-1.5 rounded-lg bg-slate-50 px-2.5 py-2 text-[12px] leading-6 text-slate-600">{x.evidence}</div>
                </details>

                <SourceLine
                  className="mt-2 border-t border-slate-100 pt-2"
                  url={x.sourceUrl}
                  collectedAt={x.collectedAt || null}
                  targetType="position"
                  targetId={x.positionId}
                  targetLabel={`${x.deptName} · ${x.positionName}`}
                />
              </Card>
            ))}
          </div>

          {itemsOf(tab).length === 0 && (
            <Card className="py-8 text-center text-[13px] text-slate-500">这一档没有职位。</Card>
          )}
        </>
      )}

      {!result && !running && latest.loading && <Spinner label="读取上次匹配结果" />}
      {!result && !running && !latest.loading && complete && !latest.data?.run && (
        <Card className="py-8 text-center text-[13px] text-slate-500">还没有匹配记录，点右上角「运行匹配」。</Card>
      )}
      {latest.data?.run && result?.run && (
        <div className="text-center text-[11.5px] text-slate-400">这是你上次的运行结果（已持久化到数据库，刷新不丢）</div>
      )}
      {toast}
    </div>
  );
}
