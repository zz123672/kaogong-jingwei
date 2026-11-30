import { useState } from 'react';
import { Link } from 'react-router-dom';

const KEY = 'gk_welcomed_v1';

const STEPS = [
  { n: '01', text: '在「职位匹配」填专业、学历、政治面貌，看能报哪些岗' },
  { n: '02', text: '收藏想报的岗位，报名状态和时间线提醒都在那里' },
  { n: '03', text: '政策有疑问直接问「政策解读」，答案都带官方原文出处' },
];

/**
 * 首次打开的一次性引导条。
 * 只出现一次（localStorage 记住），关掉就不再打扰；不想要的人点一下「知道了」即可。
 */
export default function FirstRunGuide({ className = '' }) {
  const [open, setOpen] = useState(() => {
    try {
      return !window.localStorage.getItem(KEY);
    } catch {
      // 隐私模式下 localStorage 不可用，宁可不显示，也不要每次刷新都弹
      return false;
    }
  });

  if (!open) return null;

  const close = () => {
    try {
      window.localStorage.setItem(KEY, '1');
    } catch {
      /* 存不进去也没关系，本次会话内关掉即可 */
    }
    setOpen(false);
  };

  return (
    <div className={`rounded-lg border border-line bg-white px-4 py-3.5 sm:px-5 ${className}`}>
      <div className="flex items-start justify-between gap-3">
        <div className="text-[13px] font-medium text-ink">第一次来？三步就能用起来</div>
        <button
          type="button"
          onClick={close}
          className="-mr-1 -mt-0.5 shrink-0 rounded px-1 text-[12px] text-slate-400 transition-colors hover:text-navy"
        >
          知道了
        </button>
      </div>

      <ol className="mt-2.5 space-y-1">
        {STEPS.map((s) => (
          <li key={s.n} className="flex items-baseline gap-2 text-[12px] leading-5 text-slate-500">
            <span className="w-4 shrink-0 font-mono text-[10.5px] tabular-nums text-slate-400">{s.n}</span>
            <span>{s.text}</span>
          </li>
        ))}
      </ol>

      <div className="mt-3 flex items-center gap-3">
        <Link
          to="/match"
          className="inline-flex h-7 items-center rounded-md bg-navy px-2.5 text-[12px] font-medium text-white hover:bg-navy-dark"
        >
          开始职位匹配
        </Link>
        <span className="text-[11px] text-slate-400">也可以先去「职位检索」随便看看</span>
      </div>
    </div>
  );
}
