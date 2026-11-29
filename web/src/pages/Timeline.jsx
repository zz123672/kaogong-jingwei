import { useMemo, useState } from 'react';
import { api, useFetch } from '../lib/api.js';
import {
  Badge, Breadcrumb, Button, Card, ErrorBox, PageHeader, Spinner, Tabs, useToast, SourceLine,
} from '../components/ui.jsx';
import { countdown, fmtDateTime } from '../lib/format.jsx';

const PHASE = {
  upcoming: { tone: 'navy', text: '未开始' },
  ongoing: { tone: 'official', text: '进行中' },
  finished: { tone: 'slate', text: '已结束' },
  tbd: { tone: 'warn', text: '待公布' },
};

export default function Timeline() {
  const cycles = useFetch('/timeline/cycles');
  const [cycle, setCycle] = useState('gk2027');
  const tl = useFetch(`/timeline?cycle=${cycle}`);
  const todos = useFetch('/todos');
  const [toast, setToast] = useToast();
  const [busy, setBusy] = useState(false);

  // 未开始优先；否则取"最近开始"的进行中节点（考试当天准考证打印期与笔试重叠，应显示笔试）
  const ongoing = (tl.data?.events || [])
    .filter((e) => e.phase === 'ongoing')
    .sort((a, b) => Date.parse(b.startAt) - Date.parse(a.startAt));
  const nextEvent = tl.data?.events.find((e) => e.phase === 'upcoming') || ongoing[0];
  const isOngoing = nextEvent?.phase === 'ongoing';
  const cd = countdown(isOngoing ? nextEvent?.endAt || nextEvent?.startAt : nextEvent?.startAt);

  const addedIds = useMemo(
    () => new Set((todos.data?.items || []).map((t) => t.timelineEventId).filter(Boolean)),
    [todos.data]
  );

  const genTodos = async () => {
    setBusy(true);
    try {
      const r = await api.post('/todos/from-timeline', { cycle });
      setToast(r.added ? `已生成 ${r.added} 条待办` : '这一批次的待办已经都在清单里了');
      todos.refetch();
    } catch (e) {
      setToast(e.message);
    } finally {
      setBusy(false);
    }
  };

  const addOne = async (e) => {
    try {
      await api.post('/todos', {
        cycleCode: cycle,
        timelineEventId: e.id,
        title: `${e.stage}：${e.title}`,
        dueAt: e.endAt || e.startAt || null,
      });
      setToast('已加入我的待办');
      todos.refetch();
    } catch (err) {
      setToast(err.status === 409 ? '这条待办已经在清单里了' : err.message);
    }
  };

  const toggle = async (t) => {
    try {
      await api.patch(`/todos/${t.id}`, { done: !t.done });
      todos.refetch();
    } catch (e) {
      setToast(e.message);
    }
  };

  return (
    <div>
      <Breadcrumb items={[{ label: '时间线' }]} />
      <PageHeader
        title="时间线"
        desc="节点全部来自官方公告原文。官方尚未公布日期的环节标为「待公布」，本产品不预测日期。"
        actions={<Button variant="outline" onClick={genTodos} disabled={busy}>{busy ? '生成中…' : '按官方节点生成待办'}</Button>}
      />

      <Tabs
        variant="pill"
        value={cycle}
        onChange={setCycle}
        items={(cycles.data?.items || [
          { code: 'gk2027', short: '国考', year: 2027 },
          { code: 'zj2026', short: '浙江', year: 2026 },
        ]).map((c) => ({ value: c.code, label: `${c.short} ${c.year}` }))}
        className="mb-4"
      />

      {tl.data?.coverageNote && (
        <p className="mb-4 text-[12px] leading-6 text-slate-500">收录范围：{tl.data.coverageNote}</p>
      )}

      {/* 倒计时 */}
      {cd && nextEvent && (
        <Card className="mb-5 border-navy-100 bg-navy-50/60 p-4">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <div className="text-[12px] text-navy">{isOngoing ? '正在进行' : '最近一个节点'}</div>
              <div className="mt-1 text-[16px] font-semibold text-ink">{nextEvent.title}</div>
              <div className="mt-1 text-[12px] text-slate-600">
                {nextEvent.startAt ? fmtDateTime(nextEvent.startAt) : '日期待官方公布'}
                {nextEvent.endAt ? ` 至 ${fmtDateTime(nextEvent.endAt)}` : ''}
              </div>
            </div>
            <div className="text-right">
              <div className="text-[12px] text-slate-500">{isOngoing ? '距结束' : '倒计时'}</div>
              <div className="text-[22px] font-semibold tracking-tight text-navy">{cd.past ? '已结束' : cd.text}</div>
            </div>
          </div>
        </Card>
      )}

      {tl.data && !nextEvent && (
        <Card className="mb-5 px-4 py-5 text-[13px] leading-6 text-slate-600">
          本批次官方已公布的节点都已结束。下一批次公告发布后，这里会自动更新。
        </Card>
      )}

      <ErrorBox error={tl.error} onRetry={tl.refetch} />
      {tl.loading && <Spinner label="读取官方时间节点" />}

      {/* 纵向时间轴 */}
      {tl.data && (
        <Card className="p-5">
          <ol className="ml-1.5 border-l-2 border-slate-200 pl-6">
            {tl.data.events.map((e) => {
              const ph = PHASE[e.phase] || PHASE.tbd;
              const c = countdown(e.phase === 'ongoing' ? e.endAt : e.startAt);
              const added = addedIds.has(e.id);
              return (
                <li key={e.id} className="relative pb-6 last:pb-1">
                  <span
                    className={`absolute -left-[29px] top-1.5 h-2.5 w-2.5 rounded-full ring-2 ring-white ${
                      e.phase === 'finished' ? 'bg-slate-400' : e.phase === 'ongoing' ? 'bg-emerald-600' : e.phase === 'upcoming' ? 'bg-navy' : 'bg-amber-400'
                    }`}
                  />
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-[12px] font-medium text-slate-400">{e.stage}</span>
                        <span className="text-[14px] font-semibold text-ink">{e.title}</span>
                        <Badge tone={ph.tone}>{ph.text}</Badge>
                        {!e.confirmed && <Badge tone="warn">官方未公布日期</Badge>}
                      </div>
                      <div className="mt-1 text-[12.5px] text-slate-600">
                        {e.startAt ? fmtDateTime(e.startAt) : '日期待官方公布'}
                        {e.endAt ? ` 至 ${fmtDateTime(e.endAt)}` : ''}
                        {e.phase === 'upcoming' && c && !c.past && <span className="ml-2 text-navy">还有 {c.text}</span>}
                        {e.phase === 'ongoing' && c && !c.past && <span className="ml-2 text-emerald-700">距结束 {c.text}</span>}
                      </div>
                      {e.note && <div className="mt-1 text-[12px] leading-6 text-slate-500">{e.note}</div>}
                      <SourceLine
                        className="mt-2"
                        url={e.sourceUrl}
                        targetType="timeline"
                        targetId={e.id}
                        targetLabel={`${e.stage}：${e.title}`}
                      />
                    </div>
                    <Button
                      size="sm"
                      variant={added ? 'ghost' : 'outline'}
                      disabled={added || !e.confirmed}
                      onClick={() => addOne(e)}
                      className="shrink-0"
                    >
                      {added ? '已加入待办' : e.confirmed ? '加入我的待办' : '日期未公布'}
                    </Button>
                  </div>
                </li>
              );
            })}
          </ol>
        </Card>
      )}

      {/* 我的待办 */}
      <section className="mt-6">
        <div className="mb-2 flex items-end justify-between gap-2">
          <h2 className="text-[15px] font-semibold text-ink">我的待办</h2>
          <span className="text-[12px] text-slate-400">
            {todos.data ? `已完成 ${todos.data.stats.done} / ${todos.data.stats.total}` : ''}
          </span>
        </div>

        {todos.loading && <Spinner label="加载待办" />}
        {todos.data && todos.data.items.length === 0 && (
          <Card className="px-4 py-8 text-center text-[12.5px] leading-6 text-slate-500">
            还没有待办。点节点右侧「加入我的待办」，或右上角按官方节点一键生成。
          </Card>
        )}

        {todos.data && todos.data.items.length > 0 && (
          <Card className="divide-y divide-line">
            {todos.data.items.map((t) => (
              <label
                key={t.id}
                className={`flex cursor-pointer items-start gap-3 px-4 py-2.5 hover:bg-mist ${t.done ? 'opacity-60' : ''}`}
              >
                <input
                  type="checkbox"
                  checked={t.done}
                  onChange={() => toggle(t)}
                  className="mt-1 h-4 w-4 shrink-0 accent-[#1e3a5f]"
                />
                <span className="min-w-0 flex-1">
                  <span className={`block text-[13px] ${t.done ? 'text-slate-400 line-through' : 'text-slate-700'}`}>{t.title}</span>
                  <span className="text-[11.5px] text-slate-400">
                    截止 {t.dueAt ? fmtDateTime(t.dueAt) : '日期待官方公布'}
                    {t.cycleCode ? ` · ${t.cycleCode === 'gk2027' ? '国考' : '省考'}` : ''}
                  </span>
                </span>
                {t.sourceUrl && (
                  <a href={t.sourceUrl} target="_blank" rel="noreferrer noopener" className="text-[11.5px] text-navy hover:underline">
                    原文 ↗
                  </a>
                )}
              </label>
            ))}
          </Card>
        )}
        <p className="mt-2 text-[11.5px] text-slate-400">勾选状态保存在数据库，刷新不丢；已完成的待办会排到列表底部。</p>
      </section>

      {toast}
    </div>
  );
}
