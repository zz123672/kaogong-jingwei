import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { api, useFetch } from '../lib/api.js';
import { Badge, Card, Button, Spinner, ErrorBox, UgcBanner, useToast, FeedbackButton } from '../components/ui.jsx';

export default function PostDetail() {
  const { id } = useParams();
  const { data, loading, error, refetch } = useFetch(`/posts/${id}`);
  const [comment, setComment] = useState('');
  const [summary, setSummary] = useState(null);
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useToast();

  const addComment = async () => {
    if (comment.trim().length < 2) return;
    try {
      await api.post(`/posts/${id}/comments`, { body: comment });
      setComment('');
      refetch();
    } catch (e) {
      toast(e.message);
    }
  };

  const doSummary = async () => {
    setBusy(true);
    try {
      const r = await api.post(`/posts/${id}/summary`, {});
      setSummary(r);
    } catch (e) {
      toast(e.message);
    } finally {
      setBusy(false);
    }
  };

  const publish = async () => {
    try {
      await api.patch(`/posts/${id}`, { status: 'published' });
      toast('已发布');
      refetch();
    } catch (e) {
      toast(e.message);
    }
  };

  if (loading) return <Spinner />;
  if (error) return <ErrorBox error={error} onRetry={refetch} />;
  const p = data.post;
  const shown = summary || (p.summary ? { summary: p.summary, meta: p.summaryMeta, label: '基于用户原帖，非官方信息' } : null);

  return (
    <div className="space-y-4">
      <Link to="/blog" className="text-[12.5px] text-slate-500 hover:text-brand-700">← 返回交流区</Link>
      <UgcBanner />

      <Card className="p-4">
        <div className="flex flex-wrap items-center gap-1.5">
          <h1 className="text-[19px] font-semibold leading-snug">{p.title}</h1>
          <Badge tone={p.status === 'approved' ? 'official' : p.status === 'draft' ? 'slate' : 'brand'}>{p.statusLabel}</Badge>
          {p.status === 'draft' && p.isMine && <Button size="sm" onClick={publish}>发布这条草稿</Button>}
        </div>
        <div className="mt-1 flex flex-wrap gap-x-3 text-[11.5px] text-slate-400">
          <span>{p.author}</span>
          {p.topicName && <span>#{p.topicName}</span>}
          <span>{(p.createdAt || '').slice(0, 16).replace('T', ' ')}</span>
        </div>

        <div className="readable mt-3 whitespace-pre-wrap">{p.body}</div>

        <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3">
          <Button size="sm" variant="outline" onClick={doSummary} disabled={busy}>
            {busy ? '生成中…' : '把长帖摘要成要点'}
          </Button>
          <FeedbackButton targetType="other" targetId={p.id} targetLabel={`帖子《${p.title}》`} label="举报/反馈这条帖子" />
          <span className="text-[11.5px] text-slate-400">摘要只压缩作者自己的表述，不会生成考公事实</span>
        </div>

        {shown && (
          <div className="mt-3 rounded-lg border border-slate-200 bg-slate-50 p-3">
            <div className="flex items-center gap-1.5">
              <Badge tone="slate">{shown.label || '基于用户原帖，非官方信息'}</Badge>
              <span className="text-[11px] text-slate-400">
                {shown.meta?.engine === 'deepseek' ? 'DeepSeek 摘要' : '规则摘要（未启用 AI）'}
              </span>
            </div>
            <div className="readable mt-1.5">{shown.summary}</div>
          </div>
        )}
      </Card>

      <Card className="p-4">
        <div className="text-[13.5px] font-semibold">评论（{data.comments.length}）</div>
        <ul className="mt-2 space-y-2">
          {data.comments.map((c) => (
            <li key={c.id} className="rounded-lg bg-slate-50 px-3 py-2">
              <div className="text-[11.5px] text-slate-400">{c.author} · {c.createdAt?.slice(0, 16).replace('T', ' ')}</div>
              <div className="mt-0.5 text-[13px] leading-6 text-slate-700">{c.body}</div>
            </li>
          ))}
          {data.comments.length === 0 && <li className="py-2 text-[12.5px] text-slate-400">还没有评论。</li>}
        </ul>
        <div className="mt-3 flex gap-2">
          <input
            value={comment}
            onChange={(e) => setComment(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && addComment()}
            placeholder="说点具体的，比如你的专业/学历/报考地区，别人才能帮你判断"
            className="flex-1 rounded-lg border border-slate-300 px-3 py-2 text-[13px] outline-none focus:border-brand-500"
          />
          <Button onClick={addComment}>评论</Button>
        </div>
      </Card>
      {toast}
    </div>
  );
}
