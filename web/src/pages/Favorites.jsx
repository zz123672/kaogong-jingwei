import { useState } from 'react';
import { Link } from 'react-router-dom';
import { api, useFetch } from '../lib/api.js';
import { Badge, Breadcrumb, Button, Card, ErrorBox, PageHeader, SourceLine, Spinner, useToast } from '../components/ui.jsx';

const FLOW = ['待报名', '已报名', '已缴费', '已截止', '已笔试', '已出分', '已进面', '已录用'];

function Stepper({ current }) {
  const idx = FLOW.indexOf(current);
  return (
    <div className="mt-2 flex flex-wrap items-center gap-1">
      {FLOW.map((s, i) => {
        const done = i < idx;
        const now = i === idx;
        return (
          <span key={s} className="flex items-center gap-1">
            <span
              className={`rounded px-1.5 py-0.5 text-[11px] ${
                now ? 'bg-brand-600 text-white' : done ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-400'
              }`}
            >
              {s}
            </span>
            {i < FLOW.length - 1 && <span className="text-[10px] text-slate-300">→</span>}
          </span>
        );
      })}
    </div>
  );
}

export default function Favorites() {
  const { data, loading, error, refetch } = useFetch('/favorites');
  const [toast, setToast] = useToast();
  const [busy, setBusy] = useState(null);

  /** 空收藏时一键加 3 个真实岗位，避免新用户面对白页 */
  const addSamples = async () => {
    setBusy('samples');
    try {
      const d = await api.post('/favorites/samples');
      setToast(d.message || `已添加 ${d.added} 个示例岗位`);
      refetch();
    } catch (e) {
      setToast(e.message);
    } finally {
      setBusy(null);
    }
  };

  const move = async (item, to) => {
    setBusy(item.id);
    try {
      await api.patch(`/favorites/${item.id}`, { status: to });
      toast(`已更新为「${to}」`);
      refetch();
    } catch (e) {
      toast(e.message);
    } finally {
      setBusy(null);
    }
  };

  const remove = async (item) => {
    if (!confirm('确定取消收藏？状态记录会一起删除。')) return;
    try {
      await api.del(`/favorites/${item.id}`);
      toast('已取消收藏');
      refetch();
    } catch (e) {
      toast(e.message);
    }
  };

  return (
    <div className="space-y-4">
      <Breadcrumb items={[{ label: '职位匹配', to: '/match' }, { label: '我的收藏' }]} />
      <PageHeader
        title="我的收藏与报名状态"
        desc="状态只能按顺序往前走，不能退回。报名到缴费之间隔一周、缴费期只有 6 天，逾期未缴费视为自动放弃——这里把「我到底报没报名」记死。"
      />

      <ErrorBox error={error} onRetry={refetch} />
      {loading && <Spinner />}

      {data && data.items.length === 0 && (
        <Card className="py-10 text-center">
          <p className="text-[13px] text-slate-500">
            还没有收藏。去
            <Link to="/positions" className="mx-1 text-brand-600 hover:underline">职位检索</Link>或
            <Link to="/match" className="mx-1 text-brand-600 hover:underline">职位匹配</Link>里挑。
          </p>
          <div className="mt-4">
            <Button
              variant="outline"
              size="md"
              onClick={addSamples}
              disabled={busy === 'samples'}
            >
              {busy === 'samples' ? '添加中…' : '先加 3 个示例岗位看看'}
            </Button>
          </div>
          <p className="mt-2.5 text-[11.5px] text-slate-400">
            示例取自 2027 国考官方职位表，不是编的数据，可以像普通收藏一样删除
          </p>
        </Card>
      )}

      <div className="space-y-2.5">
        {data?.items.map((item) => {
          const idx = FLOW.indexOf(item.status);
          const next = FLOW[idx + 1];
          const canCutoff = idx >= 0 && idx < 3;
          return (
            <Card key={item.id} className="p-3.5">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0">
                  <Link to={`/positions/${item.positionId}`} className="text-[14px] font-semibold hover:text-brand-700">
                    {item.position.deptName} · {item.position.positionName}
                  </Link>
                  <div className="mt-0.5 text-[12px] text-slate-500">
                    {item.position.bureau} · {item.position.workLocation} · 招 {item.position.headcount} 人
                  </div>
                  {item.note && (
                    <div className="mt-1 inline-flex rounded bg-amber-50 px-1.5 py-0.5 text-[11px] text-amber-700 ring-1 ring-inset ring-amber-200">
                      {item.note}
                    </div>
                  )}
                </div>
                <div className="flex items-center gap-1.5">
                  <Badge tone={item.status === '已缴费' ? 'official' : item.status === '待报名' ? 'warn' : 'brand'}>{item.status}</Badge>
                  <button onClick={() => remove(item)} className="text-[11.5px] text-slate-400 hover:text-rose-600">取消收藏</button>
                </div>
              </div>

              <Stepper current={item.status} />

              <div className="mt-2 flex flex-wrap gap-1.5">
                {next && (
                  <Button size="sm" disabled={busy === item.id} onClick={() => move(item, next)}>
                    推进到「{next}」
                  </Button>
                )}
                {canCutoff && (
                  <Button size="sm" variant="outline" disabled={busy === item.id} onClick={() => move(item, '已截止')}>
                    标记为「已截止」（错过了）
                  </Button>
                )}
                {!next && <Badge tone="official">流程走完了</Badge>}
              </div>

              {item.history?.length > 1 && (
                <details className="mt-1.5">
                  <summary className="cursor-pointer text-[11.5px] text-slate-400">状态变更记录（{item.history.length} 次）</summary>
                  <ul className="mt-1 space-y-0.5 text-[11.5px] text-slate-500">
                    {item.history.map((h, i) => (
                      <li key={i}>{h.at?.slice(0, 19).replace('T', ' ')} → {h.status}</li>
                    ))}
                  </ul>
                </details>
              )}

              <SourceLine
                className="mt-2 border-t border-slate-100 pt-2"
                url={item.position.sourceUrl}
                targetType="position"
                targetId={item.positionId}
                targetLabel={`${item.position.deptName} · ${item.position.positionName}`}
              />
            </Card>
          );
        })}
      </div>
      {toast}
    </div>
  );
}
