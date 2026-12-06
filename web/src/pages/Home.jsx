import { Link } from 'react-router-dom';
import { useFetch } from '../lib/api.js';
import { IconMatch, IconPolicy, IconTimeline, IconBlog, IconArrow } from '../components/Icons.jsx';
import AssistantMascot from '../components/AssistantMascot.jsx';
import FirstRunGuide from '../components/FirstRunGuide.jsx';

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
      {/* 主视觉：只讲产品是什么，不放任何操作表单。右侧留给智能体形象 */}
      <section className="relative mx-auto max-w-[980px] px-4 pb-10 pt-12 sm:pb-[300px] sm:pt-16">
        <div className="text-center">
          <h1 className="fade-up font-serif-cn text-[25px] font-semibold leading-[1.42] tracking-[0.01em] text-navy sm:text-[42px] sm:leading-[1.28]">
            <span className="whitespace-nowrap">国考职位匹配</span>
            <span className="mx-1.5 align-middle text-[0.62em] text-slate-300 sm:mx-2.5">·</span>
            <span className="whitespace-nowrap">政策解读</span>
            <span className="mx-1.5 align-middle text-[0.62em] text-slate-300 sm:mx-2.5">·</span>
            <span className="whitespace-nowrap">时间线提醒</span>
          </h1>
        </div>

        {/* 智能体「经纬」：标题下方、卡片上方的右侧。
            台词放左侧而非头顶——头顶会撞到标题末尾，左侧与标题不在同一水平线 */}
        <Link
          to="/policy"
          aria-label="向 AI 助手「经纬」提问"
          className="group absolute bottom-4 right-3 hidden select-none items-center gap-2.5 sm:flex"
        >
          <div className="relative mb-6 max-w-[200px] rounded-lg border border-line bg-white px-3 py-2.5 text-left shadow-card transition-colors group-hover:border-navy/30">
            <p className="text-[12.5px] leading-[1.65] text-slate-600">
              报哪个、能不能报，问我就行
            </p>
            <p className="mt-1 text-[10.5px] tracking-[0.04em] text-slate-400">
              经纬 · AI 助手
            </p>
            {/* 指向形象的三角 */}
            <span
              className="absolute -right-[5px] top-[22px] h-2 w-2 rotate-45 border-r border-t border-line bg-white transition-colors group-hover:border-navy/30"
              aria-hidden="true"
            />
          </div>
          {/* 注意：外层不要再加 transform（如 group-hover:-translate-y-1），
              它会隔离 mix-blend-mode，导致视频的白底露出 */}
          <span className="block">
            <AssistantMascot height={230} />
          </span>
        </Link>
      </section>

      {/* 首次访问引导：放在首屏内、功能入口之前——新用户第一眼就该知道怎么开始。
          只出现一次，关掉后不再打扰 */}
      <section className="mx-auto mt-8 max-w-[980px] px-4 sm:mt-10">
        <FirstRunGuide />
      </section>

      {/* 四个功能入口：等高、单行说明、只有一个视觉重心 */}
      <section className="mx-auto grid max-w-[980px] gap-4 px-4 sm:grid-cols-2">
        {ENTRIES.map((e, i) => {
          const Icon = e.icon;
          return (
            <Link
              key={e.to}
              to={e.to}
              className="fade-up group flex h-full flex-col rounded-lg border border-line bg-white p-5 transition-[border-color,transform] duration-200 hover:-translate-y-0.5 hover:border-navy/40 sm:p-6"
              style={{ animationDelay: `${260 + i * 60}ms` }}
            >
              <span className="text-navy transition-transform duration-200 group-hover:-translate-y-0.5">
                <Icon size={26} />
              </span>
              <h2 className="mt-4 text-[17px] font-semibold text-ink group-hover:text-navy">{e.title}</h2>
              <p className="mt-2 text-[13.5px] leading-[1.7] text-slate-500">{e.desc}</p>
              <span className="mt-auto inline-flex items-center gap-1 pt-4 text-[13px] text-slate-400 transition-colors group-hover:text-navy">
                进入 <IconArrow size={13} />
              </span>
            </Link>
          );
        })}
      </section>

      {/* 已收录范围：说清边界，不承诺全国全量 */}
      <section className="mx-auto mt-10 max-w-[980px] px-4 sm:mt-12">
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
