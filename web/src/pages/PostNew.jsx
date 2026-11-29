import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api, useFetch } from '../lib/api.js';
import { Breadcrumb, Button, Card, PageHeader, UgcBanner, useToast } from '../components/ui.jsx';

export default function PostNew() {
  const nav = useNavigate();
  const topics = useFetch('/topics');
  const [form, setForm] = useState({ zone: 'national', title: '', body: '', topicId: '' });
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useToast();

  const submit = async (asDraft) => {
    setBusy(true);
    try {
      const r = await api.post('/posts', {
        ...form,
        topicId: form.topicId || null,
        status: asDraft ? 'draft' : 'pending',
      });
      toast(r.note);
      nav(`/blog/${r.id}`);
    } catch (e) {
      toast(e.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div>
      <Breadcrumb items={[{ label: '博客交流', to: '/blog' }, { label: '发帖' }]} />
      <PageHeader title="发帖" desc="先审后发：提交后进入待审核，管理员审核通过才会公开显示。" />

      <UgcBanner />

      <Card className="p-4">
        <div className="grid gap-4">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[12px] text-slate-500">分区</span>
            {[
              { v: 'national', l: '国考区' },
              { v: 'province', l: '省考区（浙江）' },
            ].map((z) => (
              <button
                key={z.v}
                onClick={() => setForm((f) => ({ ...f, zone: z.v, topicId: '' }))}
                className={`rounded border px-3 py-1 text-[12.5px] ${form.zone === z.v ? 'border-navy bg-navy-50 text-navy' : 'border-line text-slate-600'}`}
              >
                {z.l}
              </button>
            ))}
          </div>

          <label className="block">
            <span className="mb-1 block text-[12px] text-slate-500">话题（可选）</span>
            <select
              value={form.topicId}
              onChange={(e) => setForm((f) => ({ ...f, topicId: e.target.value }))}
              className="h-8 w-full max-w-xs rounded-md border border-line bg-white px-2 text-[13px] outline-none focus:border-navy"
            >
              <option value="">不选</option>
              {(topics.data?.topics || []).filter((t) => t.zone === form.zone).map((t) => (
                <option key={t.id} value={t.id}>#{t.name}</option>
              ))}
            </select>
          </label>

          <label className="block">
            <span className="mb-1 block text-[12px] text-slate-500">标题</span>
            <input
              value={form.title}
              onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
              placeholder="把问题说具体，比如「计算机本科、党员、无基层经历，税局岗位能报哪些」"
              className="h-9 w-full rounded-md border border-line px-3 text-[13.5px] outline-none focus:border-navy"
            />
          </label>

          <label className="block">
            <span className="mb-1 block text-[12px] text-slate-500">正文</span>
            <textarea
              value={form.body}
              onChange={(e) => setForm((f) => ({ ...f, body: e.target.value }))}
              rows={12}
              placeholder={'建议写清：学历 / 专业 / 政治面貌 / 是否应届 / 目标地区。\n\n注意：这里是你个人经验的分享，不要写成「官方规定」。如果引用政策，请把官网链接贴上，让读者自己核实。'}
              className="w-full resize-y rounded-md border border-line px-3 py-2 text-[13.5px] leading-7 outline-none focus:border-navy"
            />
          </label>

          <div className="flex flex-wrap items-center gap-2">
            <Button onClick={() => submit(false)} disabled={busy}>{busy ? '提交中…' : '提交审核'}</Button>
            <Button variant="outline" onClick={() => submit(true)} disabled={busy}>存为草稿</Button>
            <span className="text-[11.5px] text-slate-400">审核通过后状态变为「已发布」</span>
          </div>

          <p className="text-[11.5px] leading-6 text-slate-400">
            发帖即表示你确认：内容为个人经验，不含虚假信息；涉及他人隐私的内容请自行脱敏。所有帖子均带「非官方」标识展示。
          </p>
        </div>
      </Card>
      {toast}
    </div>
  );
}
