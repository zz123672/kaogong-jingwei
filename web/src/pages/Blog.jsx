import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useFetch } from '../lib/api.js';
import { Badge, Card, Button, Spinner, ErrorBox, UgcBanner, Tabs, SectionTitle } from '../components/ui.jsx';

export default function Blog() {
  const [zone, setZone] = useState('national');
  const [mine, setMine] = useState(false);
  const { data, loading, error, refetch } = useFetch(`/posts?zone=${zone}${mine ? '&mine=1' : ''}`);
  const topics = useFetch('/topics');

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-[20px] font-semibold tracking-tight">交流区</h1>
          <p className="mt-1 text-[13px] leading-6 text-slate-600">国考区和省考区分开。帖子先审后发，顶部固定「非官方」提示。</p>
        </div>
        <Link to="/blog/new"><Button>发帖</Button></Link>
      </div>

      <UgcBanner />

      <div className="flex flex-wrap items-center justify-between gap-2">
        <Tabs
          value={zone}
          onChange={(v) => { setZone(v); }}
          items={[
            { value: 'national', label: '国考区' },
            { value: 'province', label: '省考区（浙江）' },
          ]}
        />
        <label className="flex items-center gap-1.5 text-[12px] text-slate-500">
          <input type="checkbox" checked={mine} onChange={(e) => setMine(e.target.checked)} className="h-3.5 w-3.5 accent-brand-600" />
          只看我发的（含草稿）
        </label>
      </div>

      <ErrorBox error={error} onRetry={refetch} />
      {loading && <Spinner />}

      <div className="space-y-2">
        {data?.items.map((p) => (
          <Card key={p.id} className="p-3.5">
            <div className="flex flex-wrap items-center gap-1.5">
              <Link to={`/blog/${p.id}`} className="text-[14px] font-semibold hover:text-brand-700">{p.title}</Link>
              <Badge tone={p.status === 'approved' ? 'official' : p.status === 'draft' ? 'slate' : 'brand'}>{p.statusLabel}</Badge>
              {p.isMine && <Badge tone="slate">我发的</Badge>}
            </div>
            <p className="mt-1 line-clamp-2 text-[12.5px] leading-6 text-slate-500">{p.body}</p>
            <div className="mt-1.5 flex flex-wrap items-center gap-x-3 text-[11.5px] text-slate-400">
              <span>{p.author}</span>
              {p.topicName && <span>#{p.topicName}</span>}
              <span>{p.commentCount} 条评论</span>
              <span>{(p.createdAt || '').slice(0, 10)}</span>
            </div>
          </Card>
        ))}
      </div>

      {data && data.items.length === 0 && (
        <Card className="py-10 text-center text-[13px] text-slate-500">这个区还没有帖子，你可以发第一条。</Card>
      )}

      <section>
        <SectionTitle sub="话题只是分类标签，不代表任何官方口径">话题</SectionTitle>
        <div className="flex flex-wrap gap-1.5">
          {(topics.data?.topics || []).filter((t) => t.zone === zone).map((t) => (
            <span key={t.id} className="rounded-full border border-slate-200 bg-white px-2.5 py-1 text-[12px] text-slate-600">
              #{t.name}
            </span>
          ))}
        </div>
      </section>
    </div>
  );
}
