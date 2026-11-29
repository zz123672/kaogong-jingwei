import { useCallback, useEffect, useState } from 'react';
import { api } from '../lib/api.js';
import { Badge, Card, Button, Spinner, ErrorBox, useToast } from '../components/ui.jsx';

const TONE = { 待处理: 'warn', 已采纳: 'brand', 已修复: 'official' };
const NEXT = { 待处理: '已采纳', 已采纳: '已修复' };

export default function Admin() {
  const [token, setToken] = useState(() => localStorage.getItem('admin_token') || '');
  const [items, setItems] = useState(null);
  const [stats, setStats] = useState([]);
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(false);
  const [note, setNote] = useState({});
  const [toast, setToast] = useToast();

  const load = useCallback(async (tk) => {
    if (!tk) return;
    setLoading(true);
    setError(null);
    try {
      const r = await api.get('/admin/feedbacks', { headers: { 'x-admin-token': tk } });
      setItems(r.items);
      setStats(r.stats);
      localStorage.setItem('admin_token', tk);
    } catch (e) {
      setError(e);
      setItems(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(token); }, [load, token]);

  const advance = async (f, to) => {
    try {
      await api.patch(`/admin/feedbacks/${f.id}`, { status: to, adminNote: note[f.id] || undefined }, { headers: { 'x-admin-token': token } });
      toast(`#${f.id} 已更新为「${to}」`);
      load(token);
    } catch (e) {
      toast(e.message);
    }
  };

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-[20px] font-semibold tracking-tight">反馈后台</h1>
        <p className="mt-1 text-[13px] leading-6 text-slate-600">
          管理员通过请求头 <code className="rounded bg-slate-100 px-1">x-admin-token</code> 鉴权，令牌在服务端环境变量{' '}
          <code className="rounded bg-slate-100 px-1">ADMIN_TOKEN</code> 配置。默认开发令牌为 <code className="rounded bg-slate-100 px-1">kaogong-admin</code>。
        </p>
      </div>

      <Card className="p-3.5">
        <div className="flex flex-wrap items-end gap-2">
          <label className="flex-1">
            <span className="mb-1 block text-[11.5px] text-slate-500">管理员令牌</span>
            <input
              value={token}
              onChange={(e) => setToken(e.target.value)}
              type="password"
              placeholder="x-admin-token"
              className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-[13px] outline-none focus:border-brand-500"
            />
          </label>
          <Button onClick={() => load(token)}>进入</Button>
        </div>
        {stats.length > 0 && (
          <div className="mt-2 flex flex-wrap gap-1.5">
            {stats.map((s) => <Badge key={s.status} tone={TONE[s.status]}>{s.status} {s.n}</Badge>)}
          </div>
        )}
      </Card>

      <ErrorBox error={error} onRetry={() => load(token)} />
      {loading && <Spinner />}

      {items && items.length === 0 && <Card className="py-8 text-center text-[13px] text-slate-500">暂无反馈。</Card>}

      <div className="space-y-2">
        {items?.map((f) => (
          <Card key={f.id} className="p-3.5">
            <div className="flex flex-wrap items-center gap-2">
              <Badge tone={TONE[f.status]}>{f.status}</Badge>
              <span className="text-[12.5px] font-medium">{f.kind}</span>
              <span className="text-[11.5px] text-slate-400">#{f.id} · {f.created_at}</span>
              <span className="ml-auto text-[11.5px] text-slate-400">{f.nickname || `用户#${f.user_id}`}</span>
            </div>
            <div className="mt-1 text-[12px] text-slate-500">
              对象：{f.target_label || f.target_type}
              {f.target_id ? `（${f.target_type}#${f.target_id}）` : ''}
            </div>
            <div className="mt-1 text-[13px] leading-6 text-slate-700">{f.content}</div>
            {f.admin_note && <div className="mt-1 text-[12px] text-emerald-800">上次说明：{f.admin_note}</div>}

            {NEXT[f.status] && (
              <div className="mt-2 flex flex-wrap items-center gap-2">
                <input
                  value={note[f.id] || ''}
                  onChange={(e) => setNote((n) => ({ ...n, [f.id]: e.target.value }))}
                  placeholder="处理说明（会展示给提交者）"
                  className="flex-1 rounded-lg border border-slate-300 px-2.5 py-1.5 text-[12.5px] outline-none focus:border-brand-500"
                />
                <Button size="sm" onClick={() => advance(f, NEXT[f.status])}>标记为「{NEXT[f.status]}」</Button>
              </div>
            )}
          </Card>
        ))}
      </div>
      {toast}
    </div>
  );
}
