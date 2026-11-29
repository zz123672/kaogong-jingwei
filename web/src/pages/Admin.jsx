import { useCallback, useEffect, useState } from 'react';
import { api } from '../lib/api.js';
import { fmtDateTime } from '../lib/format.jsx';
import { Badge, Breadcrumb, Button, Card, ErrorBox, PageHeader, Spinner, Tabs, useToast } from '../components/ui.jsx';

const F_TONE = { 待处理: 'warn', 已采纳: 'navy', 已修复: 'official' };
const F_NEXT = { 待处理: '已采纳', 已采纳: '已修复' };

export default function Admin() {
  const [token, setToken] = useState(() => localStorage.getItem('admin_token') || '');
  const [tab, setTab] = useState('posts');
  const [feedbacks, setFeedbacks] = useState(null);
  const [posts, setPosts] = useState(null);
  const [postStats, setPostStats] = useState([]);
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(false);
  const [note, setNote] = useState({});
  const [reject, setReject] = useState({});
  const [toast, setToast] = useToast();

  const load = useCallback(async (tk) => {
    if (!tk) return;
    setLoading(true);
    setError(null);
    try {
      const [f, p] = await Promise.all([
        api.get('/admin/feedbacks', { headers: { 'x-admin-token': tk } }),
        api.get('/admin/posts?status=pending', { headers: { 'x-admin-token': tk } }),
      ]);
      setFeedbacks(f.items);
      setPosts(p.items);
      setPostStats(p.stats || []);
      localStorage.setItem('admin_token', tk);
    } catch (e) {
      setError(e);
      setFeedbacks(null);
      setPosts(null);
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

  const moderate = async (p, status) => {
    try {
      await api.patch(`/posts/${p.id}`, { status, moderationNote: status === 'draft' ? (reject[p.id] || '内容不符合本区规则，请补充具体信息后重试') : undefined }, { headers: { 'x-admin-token': token } });
      toast(status === 'published' ? `#${p.id} 已通过审核` : `#${p.id} 已退回作者修改`);
      load(token);
    } catch (e) {
      toast(e.message);
    }
  };

  return (
    <div>
      <Breadcrumb items={[{ label: '管理后台' }]} />
      <PageHeader
        title="管理后台"
        desc="反馈处理与帖子审核。管理员令牌通过请求头 x-admin-token 传递，服务端从 ADMIN_TOKEN 环境变量读取。"
      />

      <Card className="p-3.5">
        <div className="flex flex-wrap items-end gap-2">
          <label className="flex-1">
            <span className="mb-1 block text-[12px] text-slate-500">管理员令牌</span>
            <input
              value={token}
              onChange={(e) => setToken(e.target.value)}
              type="password"
              placeholder="x-admin-token"
              className="h-8 w-full rounded-md border border-line px-2.5 text-[13px] outline-none focus:border-navy"
            />
          </label>
          <Button onClick={() => load(token)}>进入</Button>
        </div>
        {postStats.length > 0 && (
          <div className="mt-2 flex flex-wrap gap-1.5">
            {postStats.map((s) => (
              <Badge key={s.status} tone={s.status === 'pending' ? 'warn' : s.status === 'published' ? 'official' : 'slate'}>
                {s.status === 'pending' ? '待审核' : s.status === 'published' ? '已发布' : s.status === 'draft' ? '草稿' : '已屏蔽'} {s.n}
              </Badge>
            ))}
          </div>
        )}
      </Card>

      <ErrorBox error={error} onRetry={() => load(token)} />
      {loading && <Spinner />}

      <Tabs
        className="mt-4"
        value={tab}
        onChange={setTab}
        items={[
          { value: 'posts', label: '待审核帖子', count: posts?.length },
          { value: 'feedbacks', label: '反馈处理' },
        ]}
      />

      {tab === 'posts' && (
        <div className="mt-3 space-y-2">
          {posts && posts.length === 0 && <Card className="py-8 text-center text-[13px] text-slate-500">没有待审核的帖子。</Card>}
          {posts?.map((p) => (
            <Card key={p.id} className="p-4">
              <div className="flex flex-wrap items-center gap-2">
                <Badge tone="warn">{p.statusLabel}</Badge>
                <span className="text-[13.5px] font-medium text-ink">{p.title}</span>
                <span className="text-[11.5px] text-slate-400">#{p.id} · {p.author} · {fmtDateTime(p.createdAt)}</span>
              </div>
              <p className="mt-1.5 line-clamp-3 text-[12.5px] leading-6 text-slate-600">{p.body}</p>
              <div className="mt-2 flex flex-wrap items-center gap-2">
                <Button size="sm" onClick={() => moderate(p, 'published')}>通过审核</Button>
                <input
                  value={reject[p.id] || ''}
                  onChange={(e) => setReject((n) => ({ ...n, [p.id]: e.target.value }))}
                  placeholder="退回原因（会展示给作者）"
                  className="h-7 min-w-[200px] flex-1 rounded-md border border-line px-2 text-[12px] outline-none focus:border-navy"
                />
                <Button size="sm" variant="outline" onClick={() => moderate(p, 'draft')}>退回修改</Button>
              </div>
            </Card>
          ))}
        </div>
      )}

      {tab === 'feedbacks' && (
        <div className="mt-3 space-y-2">
          {feedbacks && feedbacks.length === 0 && <Card className="py-8 text-center text-[13px] text-slate-500">暂无反馈。</Card>}
          {feedbacks?.map((f) => (
            <Card key={f.id} className="p-4">
              <div className="flex flex-wrap items-center gap-2">
                <Badge tone={F_TONE[f.status]}>{f.status}</Badge>
                <span className="text-[12.5px] font-medium">{f.kind}</span>
                <span className="text-[11.5px] text-slate-400">#{f.id} · {fmtDateTime(f.created_at)}</span>
                <span className="ml-auto text-[11.5px] text-slate-400">{f.nickname || `用户#${f.user_id}`}</span>
              </div>
              <div className="mt-1 text-[12px] text-slate-500">
                对象：{f.target_label || f.target_type}{f.target_id ? `（${f.target_type}#${f.target_id}）` : ''}
              </div>
              <div className="mt-1 text-[13px] leading-6 text-slate-700">{f.content}</div>
              {f.admin_note && <div className="mt-1 text-[12px] text-emerald-800">上次说明：{f.admin_note}</div>}
              {F_NEXT[f.status] && (
                <div className="mt-2 flex flex-wrap items-center gap-2">
                  <input
                    value={note[f.id] || ''}
                    onChange={(e) => setNote((n) => ({ ...n, [f.id]: e.target.value }))}
                    placeholder="处理说明（会展示给提交者）"
                    className="h-7 flex-1 rounded-md border border-line px-2 text-[12px] outline-none focus:border-navy"
                  />
                  <Button size="sm" onClick={() => advance(f, F_NEXT[f.status])}>标记为「{F_NEXT[f.status]}」</Button>
                </div>
              )}
            </Card>
          ))}
        </div>
      )}

      {toast}
    </div>
  );
}
