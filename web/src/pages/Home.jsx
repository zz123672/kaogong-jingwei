import { Link } from 'react-router-dom';
import { useFetch } from '../lib/api.js';
import { IconMatch, IconPolicy, IconTimeline, IconBlog, IconArrow } from '../components/Icons.jsx';
import HomePanel from '../components/HomePanel.jsx';

const ENTRIES = [
  {
    to: '/match',
    icon: IconMatch,
    title: '职位匹配',
    desc: '筛出可报、待确认、不可报',
  },
  {
    to: '/policy',
    icon: IconPolicy,
    title: '政策解读',
    desc: '只依据已收录原文，附出处',
  },
  {
    to: '/timeline',
    icon: IconTimeline,
    title: '时间线',
    desc: '官方节点倒计时与待办',
  },
  {
    to: '/blog',
    icon: IconBlog,
    title: '博客交流',
    desc: '用户分享，先审后发',
  },
];

export default function Home() {
  const stats = useFetch('/meta/stats');
  const s = stats.data;

  return (
    <div>
      {/* 首屏：左边一句话说清是什么，右边一块真实数据 */}
      <section className="mx-auto max-w-page px-4 pb-10 pt-10 sm:pt-14">
        <div className="grid items-start gap-8 lg:grid-cols-[1.02fr_0.98fr] lg:gap-12">
          <div className="lg:pt-1">
            <div className="fade-up text-[11px] tracking-[0.18em] text-slate-400">
              2027 国考 · 浙江省考
            </div>
            <h1
              className="fade-up mt-3 text-[30px] font-semibold leading-[1.3] tracking-[-0.022em] text-navy sm:text-[40px] sm:leading-[1.26]"
              style={{ animationDelay: '60ms' }}
            >
              先把能报的看清楚，<br />再决定怎么准备
            </h1>
            <p
              className="fade-up mt-4 max-w-[31em] text-[14px] leading-[1.85] text-slate-600"
              style={{ animationDelay: '120ms' }}
            >
              {s
                ? `${s.positions.toLocaleString()} 个 2027 国考职位，`
                : '2027 国考职位，'}
              按你的学历、专业、政治面貌过一遍，能报的、待确认的、不能报的分开列。每个结论都能点回官网原文核对，查不到的直接说查不到。
            </p>
            <div
              className="fade-up mt-6 flex flex-wrap items-center gap-x-5 gap-y-3"
              style={{ animationDelay: '180ms' }}
            >
              <Link
                to="/match"
                className="inline-flex items-center gap-1.5 rounded-md bg-navy px-4 py-2 text-[13.5px] font-medium text-white transition-colors hover:bg-navy-dark"
              >
                开始匹配 <IconArrow size={13} />
              </Link>
              <Link
                to="/sources"
                className="text-[13.5px] text-slate-500 underline-offset-4 transition-colors hover:text-navy hover:underline"
              >
                已收录了什么
              </Link>
            </div>
            <p
              className="fade-up mt-8 text-[11px] leading-5 tabular-nums text-slate-400"
              style={{ animationDelay: '240ms' }}
            >
              {s
                ? `${s.policy_chunks} 条政策原文 · ${s.cutoff_years} 年国考合格线 · ${s.depts} 个招录部门`
                : '官方原文 · 历年合格线 · 招录部门'}
            </p>
          </div>

          <HomePanel s={s} />
        </div>
      </section>

      {/* 四个功能入口：等高、单行说明、只有一个视觉重心 */}
      <section className="mx-auto grid max-w-page gap-4 px-4 sm:grid-cols-2 lg:grid-cols-4">
        {ENTRIES.map((e, i) => {
          const Icon = e.icon;
          return (
            <Link
              key={e.to}
              to={e.to}
              className="fade-up group flex h-full flex-col rounded-lg border border-line bg-white p-5 transition-[border-color,transform] duration-200 hover:-translate-y-0.5 hover:border-navy/40"
              style={{ animationDelay: `${240 + i * 60}ms` }}
            >
              <span className="text-navy transition-transform duration-200 group-hover:-translate-y-0.5">
                <Icon />
              </span>
              <h2 className="mt-4 text-[15.5px] font-semibold text-ink group-hover:text-navy">{e.title}</h2>
              <p className="mt-1.5 text-[12.5px] leading-[1.7] text-slate-500">{e.desc}</p>
              <span className="mt-auto inline-flex items-center gap-1 pt-4 text-[12.5px] text-slate-400 transition-colors group-hover:text-navy">
                进入 <IconArrow size={12} />
              </span>
            </Link>
          );
        })}
      </section>

      {/* 已收录范围：说清边界，不承诺全国全量 */}
      <section className="mx-auto mt-9 max-w-page px-4 pb-2">
        <div className="rounded-md border border-line bg-white/60 px-4 py-3 text-[12px] leading-6 text-slate-500">
          <span className="mr-1 text-slate-400">已收录</span>
          <Link to="/positions" className="text-slate-700 hover:text-navy hover:underline">
            {s ? `2027 国考职位表 ${s.positions.toLocaleString()} 个` : '2027 国考职位表'}
          </Link>
          <span className="mx-1.5 text-slate-300">·</span>
          <Link to="/cutoffs" className="text-slate-700 hover:text-navy hover:underline">
            国考 2021–2026 合格线
          </Link>
          <span className="mx-1.5 text-slate-300">·</span>
          浙江省考 2026 合格线
          <span className="mx-1.5 text-slate-300">·</span>
          <span className="text-slate-400">未收录的显示「暂未覆盖」</span>
        </div>
      </section>
    </div>
  );
}
