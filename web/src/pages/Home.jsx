import { Link } from 'react-router-dom';
import { useFetch } from '../lib/api.js';
import { IconMatch, IconPolicy, IconTimeline, IconBlog, IconArrow } from '../components/Icons.jsx';

const ENTRIES = [
  {
    to: '/match',
    icon: IconMatch,
    title: '职位匹配',
    desc: '录入条件，查看可报岗位',
  },
  {
    to: '/policy',
    icon: IconPolicy,
    title: '政策解读',
    desc: '应届生身份、基层经历，基于原文回答',
  },
  {
    to: '/timeline',
    icon: IconTimeline,
    title: '时间线',
    desc: '报名倒计时与待办清单',
  },
  {
    to: '/blog',
    icon: IconBlog,
    title: '博客交流',
    desc: '国考 / 省考分区，用户分享',
  },
];

export default function Home() {
  const stats = useFetch('/meta/stats');
  const s = stats.data;

  return (
    <div>
      {/* 主视觉：只讲产品是什么，不放任何操作表单 */}
      <section className="mx-auto max-w-[900px] px-2 pb-10 pt-10 text-center sm:pb-14 sm:pt-16">
        <h1 className="text-[23px] font-semibold leading-[1.45] tracking-tight text-navy sm:text-[31px] sm:leading-[1.35]">
          <span className="whitespace-nowrap">国考职位匹配</span>
          <span className="text-slate-300"> · </span>
          <span className="whitespace-nowrap">政策解读</span>
          <span className="text-slate-300"> · </span>
          <span className="whitespace-nowrap">时间线提醒</span>
        </h1>
        <p className="mt-3 text-[13.5px] leading-6 text-slate-500 sm:text-[14px]">
          每条官方信息附原文链接，可点回官网核实
        </p>
      </section>

      {/* 四个功能入口：等高、单行说明、只有一个视觉重心 */}
      <section className="mx-auto grid max-w-[980px] gap-4 sm:grid-cols-2">
        {ENTRIES.map((e) => {
          const Icon = e.icon;
          return (
            <Link
              key={e.to}
              to={e.to}
              className="group flex h-full flex-col rounded-lg border border-line bg-white p-5 transition-colors hover:border-navy sm:p-6"
            >
              <span className="text-navy"><Icon /></span>
              <h2 className="mt-4 text-[16px] font-semibold text-ink group-hover:text-navy">{e.title}</h2>
              <p className="mt-1 text-[13px] leading-6 text-slate-500">{e.desc}</p>
              <span className="mt-auto inline-flex items-center gap-1 pt-4 text-[13px] text-navy">
                进入 <IconArrow size={13} />
              </span>
            </Link>
          );
        })}
      </section>

      {/* 已收录范围：说清边界，不承诺全国全量 */}
      <section className="mx-auto mt-10 max-w-[980px] rounded-md border border-line bg-white/60 px-4 py-3 text-center text-[12px] leading-6 text-slate-500 sm:mt-12">
        已收录：
        <Link to="/positions" className="text-slate-700 hover:text-navy hover:underline">
          {s ? `2027 国考职位表 ${s.positions.toLocaleString()} 个` : '2027 国考职位表'}
        </Link>
        <span className="mx-1 text-slate-300">·</span>
        <Link to="/cutoffs" className="text-slate-700 hover:text-navy hover:underline">
          国考 2021–2026 合格线
        </Link>
        <span className="mx-1 text-slate-300">|</span>
        浙江省考 2026 合格线
        <span className="mx-1 text-slate-300">|</span>
        未收录显示「暂未覆盖」
      </section>
    </div>
  );
}
