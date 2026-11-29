import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { api, useFetch } from '../lib/api.js';
import {
  Badge, Breadcrumb, Button, Card, ErrorBox, FeedbackButton, Spinner, UgcBanner, useToast,
} from '../components/ui.jsx';

const TONE = { draft: 'slate', pending: 'warn', published: 'official', blocked: 'danger' };

export default function PostDetail() {
  const { id } = useParams();
  const { data, loading, error, refetch } = useFetch(`/posts/${id}`);
  const [comment, setComment] = useState('');
  const [summary, setSummary] = useState(null);
  const [busy, setBusy] = useState(false);
  const [edit, setEdit] = useState(null);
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
      setSummary(await api.post(`/posts/${id}/summary`, {}));
    } catch (e) {
      toast(e.message);
    } finally {
      setBusy(false);
    }
  };

  const resubmit = async () => {
    try {
      await api.patch(`/posts/${id}`, { ...edit, status: 'pending' });
      toast('已重新提交审核');
      setEdit(null);
      refetch();
    } catch (e) {
      toast(e.message);
    }
  };

  if (loading) return <Spinner />;
  if (error) return <ErrorBox error={error} onRetry={refetch} />;

  const p = data.post;
  const shown = summary || (p.summary ? { summary: p.summary, meta: p.summaryMeta, label: '基于用户原帖，非官方信息' } : null);
  const isDraft = p.status === 'draft';
  const ownerNote = p.isMine && p.status !== 'published';

  return (
    <div>
      <Breadcrumb items={[{ label: '博客交流', to: '/blog' }, { label: '帖子详情' }]} />
      <UgcBanner />

      <Card className="p-5">
        <div className="flex flex-wrap items-center gap-2">
          <h1 className="text-[20px] font-semibold leading-snug text-ink">{p.title}</h1>
          <Badge tone={TONE[p.status] || 'slate'}>{p.statusLabel}</Badge>
        </div>
        <div className="mt-1.5 flex flex-wrap gap-x-3 text-[11.5px] text-slate-400">
          <span>{p.author}</span>
          {p.topicName && <span>#{p.topicName}</span>}
          <span>{(p.createdAt || '').slice(0, 16).replace('T', ' ')}</span>
        </div>

        {ownerNote && (
          <div className="mt-3 rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-[12.5px] leading-6 text-amber-900">
            {p.status === 'pending' && '已提交审核，审核通过后其他人才会看到这篇帖子。'}
            {p.status === 'draft' && (p.moderationNote
              ? <>审核未通过：{p.moderationNote}。修改后可重新提交。</>
              : '这是你的草稿，只有你自己能看到。')}
            {p.status === 'blocked' && (p.moderationNote
              ? `该帖子已被屏蔽：${p.moderationNote}`
              : '该帖子已被屏蔽，仅你自己可见。')}
          </div>
        )}

        {isDraft && p.isMine && (
          <div className="mt-2">
            {edit ? (
              <div className="space-y-2">
                <input
                  value={edit.title}
                  onChange={(e) => setEdit((x) => ({ ...x, title: e.target.value }))}
                  className="h-9 w-full rounded-md border border-line px-3 text-[13.5px] outline-none focus:border-navy"
                />
                <textarea
                  value={edit.body}
                  onChange={(e) => setEdit((x) => ({ ...x, body: e.target.value }))}
                  rows={8}
                  className="w-full resize-y rounded-md border border-line px-3 py-2 text-[13.5px] leading-7 outline-none focus:border-navy"
                />
                <div className="flex gap-2">
                  <Button size="sm" onClick={resubmit}>重新提交审核</Button>
                  <Button size="sm" variant="ghost" onClick={() => setEdit(null)}>取消</Button>
                </div>
              </div>
            ) : (
              <Button size="sm" variant="outline" onClick={() => setEdit({ title: p.title, body: p.body })}>
                修改并重新提交
              </Button>
            )}
          </div>
        )}

        <div className="readable mt-4 whitespace-pre-wrap">{p.body}</div>

        <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-line pt-3">
          <Button size="sm" variant="outline" onClick={doSummary} disabled={busy}>
            {busy ? '生成中…' : '帮我把这帖摘要成要点'}
          </Button>
          <FeedbackButton targetType="other" targetId={p.id} targetLabel={`帖子《${p.title}》`} label="举报这条帖子" />
          <span className="text-[11.5px] text-slate-400">摘要只压缩作者自己的表述，不生成考公事实</span>
        </div>

        {shown && (
          <div className="mt-3 rounded-md border border-line bg-mist p-3">
            <div className="flex flex-wrap items-center gap-1.5">
              <Badge tone="warn">{shown.label || '基于用户原帖，非官方信息'}</Badge>
              <span className="text-[11px] text-slate-400">
                {shown.meta?.engine === 'deepseek' ? 'DeepSeek 摘要' : '规则摘要（未启用 AI）'}
              </span>
            </div>
            <div className="readable mt-1.5">{shown.summary}</div>
          </div>
        )}
      </Card>

      <Card className="mt-4 p-5">
        <div className="text-[13.5px] font-semibold">评论（{data.comments.length}）</div>
        {p.status !== 'published' ? (
          <p className="mt-2 text-[12.5px] text-slate-500">帖子审核通过后开放评论。</p>
        ) : (
          <>
            <ul className="mt-2 space-y-2">
              {data.comments.map((c) => (
                <li key={c.id} className="rounded-md bg-mist px-3 py-2">
                  <div className="text-[11.5px] text-slate-400">{c.author} · {(c.createdAt || '').slice(0, 16).replace('T', ' ')}</div>
                  <div className="mt-0.5 text-[13px] leading-6 text-slate-700">{c.body}</div>
                </li>
              ))}
              {data.comments.length === 0 && <li className="py-2 text-[12.5px] text-slate-400">还没有评论。</li>}
            </ul>
            <div className="mt-3 flex flex-col gap-2 sm:flex-row">
              <input
                value={comment}
                onChange={(e) => setComment(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && addComment()}
                placeholder="说点具体的，比如你的专业 / 学历 / 报考地区，别人才能帮你判断"
                className="h-9 flex-1 rounded-md border border-line px-3 text-[13px] outline-none focus:border-navy"
              />
              <Button onClick={addComment}>评论</Button>
            </div>
          </>
        )}
      </Card>

      <div className="mt-3">
        <Link to="/blog" className="text-[12.5px] text-slate-500 hover:text-navy">← 返回博客交流</Link>
      </div>

      {toast}
    </div>
  );
}
