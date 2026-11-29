import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useFetch } from '../lib/api.js';
import { fmtDate } from '../lib/format.jsx';
import { Badge, Breadcrumb, Button, Card, ErrorBox, PageHeader, Spinner, Tabs, UgcBanner } from '../components/ui.jsx';

const STATUS_TONE = { draft: 'slate', pending: 'warn', published: 'official', blocked: 'danger' };

export default function Blog() {
  const [zone, setZone] = useState('national');
  const [mine, setMine] = useState(false);
  const { data, loading, error, refetch } = useFetch(`/posts?zone=${zone}${mine ? '&mine=1' : ''}`);

  return (
    <div>
      <Breadcrumb items={[{ label: '博客交流' }]} />
      <PageHeader
        title="博客交流"
        desc="分享备考经验、提问互助。先审后发，与官方信息区严格分开。"
        actions={<Link to="/blog/new"><Button>发帖</Button></Link>}
      />

      <UgcBanner />

      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <Tabs
          variant="pill"
          value={zone}
          onChange={setZone}
          items={[
            { value: 'national', label: '国考区' },
            { value: 'province', label: '省考区（浙江）' },
          ]}
        />
        <label className="flex items-center gap-1.5 text-[12px] text-slate-500">
          <input
            type="checkbox"
            checked={mine}
            onChange={(e) => setMine(e.target.checked)}
            className="h-3.5 w-3.5 accent-[#1e3a5f]"
          />
          只看我发的（含草稿、待审核）
        </label>
      </div>

      <ErrorBox error={error} onRetry={refetch} />
      {loading && <Spinner />}

      <Card className="overflow-hidden">
        <div className="hidden grid-cols-[minmax(0,1fr)_110px_90px_80px_70px] gap-3 border-b border-line bg-mist px-4 py-2 text-[11.5px] text-slate-500 sm:grid">
          <span>标题</span>
          <span>作者</span>
          <span>发布时间</span>
          <span>评论</span>
          <span>状态</span>
        </div>

        <div className="divide-y divide-line">
          {(data?.items || []).map((p) => (
            <Link key={p.id} to={`/blog/${p.id}`} className="block px-4 py-3 hover:bg-mist">
              <div className="sm:grid sm:grid-cols-[minmax(0,1fr)_110px_90px_80px_70px] sm:items-start sm:gap-3">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-[13.5px] font-medium text-ink">{p.title}</span>
                    {p.isMine && <Badge tone="slate">我发的</Badge>}
                    {p.topicName && <span className="text-[11px] text-slate-400">#{p.topicName}</span>}
                  </div>
                  <p className="mt-1 line-clamp-1 text-[12px] leading-5 text-slate-500">{p.body}</p>
                </div>
                <div className="mt-1 text-[12px] text-slate-500 sm:mt-0 sm:pt-0.5">{p.author}</div>
                <div className="text-[12px] text-slate-400 sm:pt-0.5">{fmtDate(p.createdAt)}</div>
                <div className="text-[12px] text-slate-400 sm:pt-0.5">{p.commentCount} 条</div>
                <div className="mt-1 sm:mt-0 sm:pt-0.5">
                  <Badge tone={STATUS_TONE[p.status] || 'slate'}>{p.statusLabel}</Badge>
                </div>
              </div>
            </Link>
          ))}
        </div>

        {data && data.items.length === 0 && (
          <div className="px-4 py-12 text-center text-[13px] leading-6 text-slate-500">
            {mine ? '你还没有发过帖子。' : '这个区还没有通过审核的帖子，你可以发第一条。'}
            <div className="mt-2">
              <Link to="/blog/new" className="text-[12.5px] text-navy hover:underline">去发帖 →</Link>
            </div>
          </div>
        )}
      </Card>

      <p className="mt-3 text-[11.5px] leading-5 text-slate-400">
        帖子状态：草稿 → 待审核 → 已发布；被举报或违规的帖子会变为已屏蔽。审核意见在帖子详情里可见。
      </p>
    </div>
  );
}
