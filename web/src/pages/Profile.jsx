import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api, useFetch } from '../lib/api.js';
import { Card, Button, Spinner, ErrorBox, useToast, Badge } from '../components/ui.jsx';

export default function Profile() {
  const { data, loading, error, refetch } = useFetch('/profile');
  const [form, setForm] = useState(null);
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useToast();

  useEffect(() => {
    if (data) {
      setForm({
        education: data.profile?.education || '',
        degree: data.profile?.degree || '',
        major: data.profile?.major || '',
        political: data.profile?.political || '',
        fresh_grad: data.profile?.fresh_grad || '',
        graduation_year: data.profile?.graduation_year || '',
        grassroots_years: data.profile?.grassroots_years ?? 0,
        grassroots_type: data.profile?.grassroots_type || '',
      });
    }
  }, [data]);

  const save = async () => {
    setSaving(true);
    try {
      await api.put('/profile', form);
      setToast('已保存到数据库，刷新不会丢');
      refetch();
    } catch (e) {
      setToast(e.message);
    } finally {
      setSaving(false);
    }
  };

  if (loading || !form) return <Spinner />;
  if (error) return <ErrorBox error={error} onRetry={refetch} />;

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));
  const opt = data.options;

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-[20px] font-semibold tracking-tight">我的条件</h1>
        <p className="mt-1 text-[13px] leading-6 text-slate-600">
          这些条件只用于本机匹配，保存在数据库里，随浏览器匿名身份持久化（无需注册）。填完去「职位匹配」。
        </p>
      </div>

      <Card className="p-4">
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="block">
            <span className="mb-1 block text-[12px] text-slate-500">学历（最高学历）</span>
            <select value={form.education} onChange={set('education')} className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-[13px] outline-none focus:border-brand-500">
              <option value="">请选择</option>
              {opt.education.map((x) => <option key={x} value={x}>{x}</option>)}
            </select>
          </label>
          <label className="block">
            <span className="mb-1 block text-[12px] text-slate-500">专业（写全称更有用）</span>
            <input value={form.major} onChange={set('major')} placeholder="如 计算机科学与技术" className="w-full rounded-lg border border-slate-300 px-2.5 py-2 text-[13px] outline-none focus:border-brand-500" />
          </label>
          <label className="block">
            <span className="mb-1 block text-[12px] text-slate-500">政治面貌</span>
            <select value={form.political} onChange={set('political')} className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-[13px] outline-none focus:border-brand-500">
              <option value="">请选择</option>
              {opt.political.map((x) => <option key={x} value={x}>{x}</option>)}
            </select>
          </label>
          <label className="block">
            <span className="mb-1 block text-[12px] text-slate-500">应届身份</span>
            <select value={form.fresh_grad} onChange={set('fresh_grad')} className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-[13px] outline-none focus:border-brand-500">
              <option value="">请选择</option>
              {opt.fresh.map((x) => <option key={x.value} value={x.value}>{x.label}</option>)}
            </select>
          </label>
          <label className="block">
            <span className="mb-1 block text-[12px] text-slate-500">毕业年份</span>
            <input type="number" value={form.graduation_year} onChange={set('graduation_year')} placeholder="2027" className="w-full rounded-lg border border-slate-300 px-2.5 py-2 text-[13px] outline-none focus:border-brand-500" />
          </label>
          <label className="block">
            <span className="mb-1 block text-[12px] text-slate-500">基层工作经历（累计年数）</span>
            <input type="number" min="0" max="40" value={form.grassroots_years} onChange={set('grassroots_years')} className="w-full rounded-lg border border-slate-300 px-2.5 py-2 text-[13px] outline-none focus:border-brand-500" />
          </label>
        </div>

        <div className="mt-3 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-[12px] leading-6 text-slate-600">
          不确定「算不算应届」「基层经历怎么算」？先去{' '}
          <Link to="/chat" className="text-brand-600 hover:underline">政策问答</Link>{' '}
          问一句，回答会带《2027 年度报考指南》原文条款，比凭感觉填靠谱。
        </div>

        <div className="mt-3 flex items-center gap-2">
          <Button onClick={save} disabled={saving}>{saving ? '保存中…' : '保存条件'}</Button>
          <Link to="/match"><Button variant="outline">去跑职位匹配 →</Button></Link>
          {data.complete && <Badge tone="official">资料完整</Badge>}
        </div>
      </Card>
      {toast}
    </div>
  );
}
