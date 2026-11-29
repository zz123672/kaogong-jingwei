import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useFetch } from '../lib/api.js';
import { Badge, Card, Button, SectionTitle, Spinner } from '../components/ui.jsx';
import { countdown } from '../lib/format.jsx';

const ENTRIES = [
  { to: '/positions', title: '职位检索', desc: '19426 个职位，按专业/学历/政治面貌/应届/基层经历筛', tag: '官方数据' },
  { to: '/cutoffs', title: '历年合格线', desc: '国考 2021–2026 六年合格线 + 浙江省考分类别分数线', tag: '官方数据' },
  { to: '/timeline', title: '时间线与倒计时', desc: '报名、缴费、准考证、笔试，官方节点 + 待办公', tag: '官方数据' },
  { to: '/chat', title: '政策问答', desc: '应届生身份、基层经历怎么算，回答强制附原文出处', tag: 'AI 解读' },
  { to: '/match', title: '职位匹配', desc: '按你的条件分「可报 / 待确认 / 不可报」，附原文片段', tag: 'AI + 规则' },
  { to: '/favorites', title: '报名状态跟踪', desc: '收藏岗位，状态从待报名一路推到已录用', tag: '个人状态' },
];

export default function Home() {
  const nav = useNavigate();
  const [q, setQ] = useState('');
  const stats = useFetch('/meta/stats');
  const examples = useFetch('/chat/examples');

  const s = stats.data;
  const cur = s?.current_stage;
  const next = s?.next_stage;
  const cd = countdown(next?.start_at);

  const ask = (text) => {
    const question = (text ?? q).trim();
    if (!question) return;
    nav(`/chat?q=${encodeURIComponent(question)}`);
  };

  return (
    <div className="space-y-6">
      {/* ---------- 对话式入口 ---------- */}
      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-gradient-to-b from-white to-slate-50/60 shadow-card">
        <div className="px-5 pb-5 pt-7 sm:px-8 sm:pb-7 sm:pt-9">
          <div className="flex items-center gap-2">
            <Badge tone="official">官方原文可点回核实</Badge>
            {s && <Badge tone="slate">2027 年度国考进行中</Badge>}
          </div>
          <h1 className="mt-3 text-[26px] font-semibold leading-tight tracking-tight sm:text-[32px]">
            你好，我是考公小助手
          </h1>
          <p className="mt-2 max-w-2xl text-[14px] leading-7 text-slate-600">
            考公信息散落在国家公务员局和各省人事考试网，职位表是几千行 Excel，政策长文读不懂。
            我把它们整理成能筛、能查、能点回原文的样子 —— 每条官方信息都带来源链接和采集日期，AI 的每句解读都必须挂着原文出处。
          </p>

          <div className="mt-5 flex flex-col gap-2 sm:flex-row">
            <div className="relative flex-1">
              <input
                value={q}
                onChange={(e) => setQ(e.target.value)}
                onKeyDown={(e) => { if (e.key === 'Enter') ask(); }}
                placeholder="例如：我 2026 年毕业没签工作，还算应届生吗？"
                className="w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-[14px] outline-none placeholder:text-slate-400 focus:border-brand-500 focus:ring-4 focus:ring-brand-50"
              />
            </div>
            <Button size="lg" className="rounded-xl" onClick={() => ask()}>
              问一下
            </Button>
          </div>

          {examples.data && (
            <div className="mt-3 flex flex-wrap items-center gap-1.5">
              <span className="text-[12px] text-slate-400">热门问题</span>
              {examples.data.examples.slice(0, 4).map((e) => (
                <button
                  key={e.q}
                  onClick={() => ask(e.q)}
                  className="rounded-full border border-slate-200 bg-white px-2.5 py-1 text-[12px] text-slate-600 hover:border-brand-300 hover:text-brand-700"
                >
                  {e.q.length > 22 ? `${e.q.slice(0, 22)}…` : e.q}
                </button>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* ---------- 当前阶段 / 倒计时 ---------- */}
      {stats.loading && <Spinner />}
      {s && (
        <div className="grid gap-3 sm:grid-cols-3">
          <Card className="p-4 sm:col-span-2">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <div className="text-[12px] text-slate-500">当前阶段（2027 年度国考）</div>
                <div className="mt-1 text-[17px] font-semibold">{cur?.title || '报名流程已结束'}</div>
                <div className="mt-1 text-[12.5px] text-slate-500">
                  {cur?.start_at ? `${cur.start_at.slice(0, 10)} 起` : ''}
                  {cur?.end_at ? ` · 至 ${cur.end_at.slice(0, 10)}` : ''}
                  {cur?.note ? ` · ${cur.note}` : ''}
                </div>
              </div>
              <div className="text-right">
                <div className="text-[12px] text-slate-500">下一节点</div>
                <div className="text-[13px] font-medium">{next?.title || '官方尚未公布'}</div>
                {cd && (
                  <div className={`mt-1 text-[13px] font-semibold ${cd.past ? 'text-slate-400' : 'text-brand-700'}`}>
                    {cd.past ? `${cd.text}前` : `还有 ${cd.text}`}
                  </div>
                )}
              </div>
            </div>
            <div className="mt-3 flex flex-wrap gap-2 text-[12px]">
              <Link to="/timeline" className="text-brand-600 hover:underline">查看完整时间线 →</Link>
              <Link to="/timeline" className="text-slate-500 hover:text-slate-700">生成待办清单</Link>
            </div>
          </Card>

          <Card className="p-4">
            <div className="text-[12px] text-slate-500">已收录范围</div>
            <ul className="mt-2 space-y-1.5 text-[12.5px] text-slate-700">
              <li className="flex justify-between"><span>2027 国考职位</span><b>{s.positions.toLocaleString()} 个 / {s.headcount?.toLocaleString()} 人</b></li>
              <li className="flex justify-between"><span>招录部门</span><b>{s.depts} 个</b></li>
              <li className="flex justify-between"><span>国考合格线</span><b>{s.cutoff_years} 个年度</b></li>
              <li className="flex justify-between"><span>官方政策问答块</span><b>{s.policy_chunks} 条</b></li>
            </ul>
            <Link to="/sources" className="mt-2 inline-block text-[12px] text-brand-600 hover:underline">未收录范围（暂未覆盖）→</Link>
          </Card>
        </div>
      )}

      {/* ---------- 分类入口 ---------- */}
      <section>
        <SectionTitle sub="官方信息层与用户分享层分开摆放，不混着来">从哪里开始</SectionTitle>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {ENTRIES.map((e) => (
            <Link key={e.to} to={e.to}>
              <Card className="group h-full p-4 transition-colors hover:border-brand-300">
                <div className="flex items-center justify-between">
                  <div className="text-[14px] font-semibold group-hover:text-brand-700">{e.title}</div>
                  <Badge tone={e.tag.includes('AI') ? 'brand' : e.tag.includes('个人') ? 'slate' : 'official'}>{e.tag}</Badge>
                </div>
                <p className="mt-1.5 text-[12.5px] leading-6 text-slate-500">{e.desc}</p>
              </Card>
            </Link>
          ))}
        </div>
      </section>

      {/* ---------- 两层分区说明 ---------- */}
      <section className="grid gap-3 lg:grid-cols-2">
        <Card className="p-4">
          <div className="flex items-center gap-2">
            <Badge tone="official">官方信息层</Badge>
            <span className="text-[13px] font-semibold">可核实、有出处、有采集日期</span>
          </div>
          <ul className="mt-2 space-y-1.5 text-[12.5px] leading-6 text-slate-600">
            <li>· 职位表来自《2027 年度招考简章》原件导入，19426 个职位、35691 人</li>
            <li>· 合格线来自国家公务员局公告，每条附原文链接与发布日期</li>
            <li>· AI 解读只依据已入库的官方原文，检索不到就拒答</li>
            <li>· 每条信息下方都能「查看原文」和「反馈问题」</li>
          </ul>
        </Card>
        <Card className="p-4">
          <div className="flex items-center gap-2">
            <Badge tone="warn">用户交流区</Badge>
            <span className="text-[13px] font-semibold">先审后发 + 非官方提示条</span>
          </div>
          <ul className="mt-2 space-y-1.5 text-[12.5px] leading-6 text-slate-600">
            <li>· 分国考区 / 省考区，帖子状态为 草稿 → 已发布 → 已审核</li>
            <li>· 顶部固定「用户分享，非官方信息」提示，不会和官方数据混排</li>
            <li>· AI 只帮长帖做摘要，标注「基于用户原帖」，不在博客区生成考公事实</li>
            <li>
              <Link to="/blog" className="text-brand-600 hover:underline">去看看 →</Link>
            </li>
          </ul>
        </Card>
      </section>

      <Card className="border-slate-200 bg-slate-50/60 p-4 text-[12px] leading-6 text-slate-500">
        本产品的迭代记录（v1 → v2 → v3）在{' '}
        <Link to="/changelog" className="text-brand-600 hover:underline">更新日志</Link>{' '}
        页，每轮都写清了依据、改了什么、效果如何；数据边界写在{' '}
        <Link to="/sources" className="text-brand-600 hover:underline">数据来源说明</Link> 页。
      </Card>
    </div>
  );
}
