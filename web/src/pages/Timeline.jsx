import { useState } from 'react';
import { api, useFetch } from '../lib/api.js';
import { Badge, Card, Button, Spinner, ErrorBox, SourceLine, SectionTitle, useToast } from '../components/ui.jsx';
import { countdown, fmtDateTime } from '../lib/format.jsx';

const PHASE = {
  upcoming: { tone: 'brand', text: '未开始' },
  ongoing: { tone: 'official', text: '进行中' },
  finished: { tone: 'slate', text: '已结束' },
  tbd: { tone: 'warn', text: '待公布' },
};

export default function Timeline() {
  const [cycle] = useState('gk2027');
  const tl = useFetch(`/timeline?cycle=${cycle}`);
  const todos = useFetch('/todos');
  const [toast, setToast] = useToast();
  const [busy, setBusy] = useState(false);

  // 优先展示"未开始"的节点；如果今天正好在某个节点区间内，就展示进行中的那个
  const nextEvent =
    tl.data?.events.find((e) => e.phase === 'upcoming') ||
    tl.data?.events.find((e) => e.phase === 'ongoing');
  const isOngoing = nextEvent?.phase === 'ongoing';
  const cd = countdown(isOngoing ? nextEvent?.endAt || nextEvent?.startAt : nextEvent?.startAt);

  const genTodos = async () => {
    setBusy(true);
    try {
      const r = await api.post('/todos/from-timeline', { cycle });
      setToast(r.added ? `已生成 ${r.added} 条待办` : '待办已经是最新的了');
      todos.refetch();
    } catch (e) {
      setToast(e.message);
    } finally {
      setBusy(false);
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
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-[20px] font-semibold tracking-tight">时间线与倒计时</h1>
          <p className="mt-1 text-[13px] leading-6 text-slate-600">
            节点全部来自《2027 年度招考公告》原文。官方还没公布日期的环节标为「待公布」，不猜日期。
          </p>
        </div>
        <Button variant="official" onClick={genTodos} disabled={busy}>
          {busy ? '生成中…' : '按官方节点生成待办'}
        </Button>
      </div>

      {cd && nextEvent && (
        <Card className="border-brand-200 bg-brand-50/50 p-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="text-[12px] text-brand-700">{isOngoing ? '正在进行' : '最近一个节点'}</div>
              <div className="mt-1 text-[16px] font-semibold text-ink">{nextEvent.title}</div>
              <div className="mt-1 text-[12px] text-slate-600">{fmtDateTime(nextEvent.startAt)}{nextEvent.endAt ? ` 至 ${fmtDateTime(nextEvent.endAt)}` : ''}</div>
            </div>
            <div className="text-right">
              <div className="text-[12px] text-slate-500">{isOngoing ? '距结束' : '倒计时'}</div>
              <div className="text-[22px] font-bold tracking-tight text-brand-700">{cd.past ? '已结束' : cd.text}</div>
            </div>
          </div>
        </Card>
      )}

      <ErrorBox error={tl.error} onRetry={tl.refetch} />
      {tl.loading && <Spinner />}

      {tl.data && (
        <Card className="divide-y divide-slate-100">
          {tl.data.events.map((e) => {
            const ph = PHASE[e.phase] || PHASE.tbd;
            const c = countdown(e.startAt);
            return (
              <div key={e.id} className="px-4 py-3">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge tone={ph.tone}>{ph.text}</Badge>
                  <span className="text-[12px] font-medium text-slate-500">{e.stage}</span>
                  <span className="text-[13.5px] font-semibold text-ink">{e.title}</span>
                  {!e.confirmed && <Badge tone="warn">官方未公布日期</Badge>}
                </div>
                <div className="mt-1 text-[12.5px] text-slate-600">
                  {e.startAt ? fmtDateTime(e.startAt) : '日期待官方公布'}
                  {e.endAt ? ` 至 ${fmtDateTime(e.endAt)}` : ''}
                  {e.phase === 'upcoming' && c && <span className="ml-2 text-brand-700">（还有 {c.text}）</span>}
                </div>
                {e.note && <div className="mt-1 text-[12px] leading-6 text-slate-500">{e.note}</div>}
                <SourceLine className="mt-1.5" url={e.sourceUrl} targetType="timeline" targetId={e.id} targetLabel={`${e.stage}：${e.title}`} />
              </div>
            );
          })}
        </Card>
      )}

      <section>
        <SectionTitle
          sub={todos.data ? `已完成 ${todos.data.stats.done} / ${todos.data.stats.total}` : undefined}
          right={<span className="text-[12px] text-slate-400">勾选状态会保存到数据库</span>}
        >
          我的待办
        </SectionTitle>
        {todos.loading && <Spinner label="加载待办" />}
        {todos.data && todos.data.items.length === 0 && (
          <Card className="px-4 py-6 text-center text-[12.5px] text-slate-500">
            还没有待办。点右上角「按官方节点生成待办」，会按公告里的 6 个已公布节点生成。
          </Card>
        )}
        {todos.data && todos.data.items.length > 0 && (
          <Card className="divide-y divide-slate-100">
            {todos.data.items.map((t) => (
              <label key={t.id} className="flex cursor-pointer items-start gap-3 px-4 py-2.5 hover:bg-slate-50">
                <input type="checkbox" checked={t.done} onChange={() => toggle(t)} className="mt-1 h-4 w-4 accent-brand-600" />
                <span className="min-w-0 flex-1">
                  <span className={`block text-[13px] ${t.done ? 'text-slate-400 line-through' : 'text-slate-700'}`}>{t.title}</span>
                  <span className="text-[11.5px] text-slate-400">截止 {t.dueAt ? fmtDateTime(t.dueAt) : '—'}</span>
                </span>
                {t.sourceUrl && <a href={t.sourceUrl} target="_blank" rel="noreferrer" className="text-[11.5px] text-brand-600">原文</a>}
              </label>
            ))}
          </Card>
        )}
      </section>
      {toast}
    </div>
  );
}
