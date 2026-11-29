import { useEffect, useMemo, useState } from 'react';

const REDUCE =
  typeof window !== 'undefined' &&
  window.matchMedia &&
  window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** 数字滚动：ease-out，600ms。respects prefers-reduced-motion */
function useCountUp(target, duration = 700) {
  const [v, setV] = useState(REDUCE ? target : 0);
  useEffect(() => {
    if (!Number.isFinite(target)) return;
    if (REDUCE) { setV(target); return; }
    let raf;
    const t0 = performance.now();
    const tick = (t) => {
      const p = Math.min(1, (t - t0) / duration);
      setV(target * (1 - Math.pow(1 - p, 3)));
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [target, duration]);
  return v;
}

/** 官方学历表述较长，图表里用等义短标签，避免截断；完整表述见 /positions 列表 */
const SHORT = {
  本科及以上: '本科及以上',
  仅限本科: '仅限本科',
  '硕士研究生及以上': '硕士及以上',
  '本科或硕士研究生': '本科或硕士',
  '仅限硕士研究生': '仅限硕士',
  '仅限博士研究生': '仅限博士',
  大专及以上: '大专及以上',
  仅限大专: '仅限大专',
  大专或本科: '大专或本科',
};

/** 条形：挂载后再给宽度，让 CSS transition 跑起来 */
function Bar({ label, count, total, delay = 0, tone = 'navy' }) {
  const pct = total ? (count / total) * 100 : 0;
  const [w, setW] = useState(REDUCE ? pct : 0);
  useEffect(() => {
    const id = setTimeout(() => setW(pct), 80 + delay);
    return () => clearTimeout(id);
  }, [pct, delay]);
  const fill = tone === 'navy' ? 'bg-navy/80' : 'bg-slate-300';
  return (
    <div className="flex items-center gap-3">
      <span className="w-[78px] shrink-0 text-[11.5px] text-slate-500">{label}</span>
      <span className="relative h-[6px] flex-1 overflow-hidden rounded-full bg-slate-200/60">
        <span
          className={`absolute inset-y-0 left-0 rounded-full ${fill}`}
          style={{ width: `${w}%`, transition: 'width .7s cubic-bezier(.2,.7,.2,1)' }}
        />
      </span>
      <span className="w-[42px] shrink-0 text-right text-[11.5px] tabular-nums text-slate-600">
        {pct.toFixed(1)}%
      </span>
    </div>
  );
}

/** 阶段进度：起止都有时间才给百分比，只有开始时间则视为刚开始 */
function stageProgress(stage) {
  if (!stage || !stage.start_at) return null;
  const s = Date.parse(stage.start_at);
  if (Number.isNaN(s)) return null;
  const e = stage.end_at ? Date.parse(stage.end_at) : null;
  const now = Date.now();
  if (now < s) return { pct: 0, state: 'before' };
  if (e && now > e) return { pct: 100, state: 'done' };
  return { pct: e ? Math.min(100, ((now - s) / (e - s)) * 100) : 6, state: 'doing' };
}

function dayLabel(iso) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const today = new Date();
  const same =
    d.getFullYear() === today.getFullYear() &&
    d.getMonth() === today.getMonth() &&
    d.getDate() === today.getDate();
  const md = `${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const hm = `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  return same ? `今天 ${hm}` : `${md} ${hm}`;
}

function stageTime(stage) {
  if (!stage?.start_at) return '';
  const sameDay =
    stage.end_at &&
    new Date(stage.start_at).toDateString() === new Date(stage.end_at).toDateString();
  const end = stage.end_at
    ? sameDay
      ? `${String(new Date(stage.end_at).getHours()).padStart(2, '0')}:${String(new Date(stage.end_at).getMinutes()).padStart(2, '0')}`
      : dayLabel(stage.end_at)
    : '';
  return end ? `${dayLabel(stage.start_at)} – ${end}` : dayLabel(stage.start_at);
}

export default function HomePanel({ s }) {
  const el = s?.eligibility;
  const edu = useMemo(() => (s?.education || []).slice(0, 4), [s]);
  const total = el?.total || s?.positions || 0;
  const ratio = useCountUp(el ? el.bachelor_ok_ratio * 100 : 0, 900);
  const cur = s?.current_stage;
  const next = s?.next_stage;
  const prog = stageProgress(cur);

  if (!s) {
    return <div className="h-[330px] animate-pulse rounded-lg border border-line bg-white/70" />;
  }

  return (
    <div className="fade-up rounded-lg border border-line bg-white p-5 shadow-card sm:p-6">
      {/* 1. 当前阶段 */}
      <div>
        <div className="flex items-center justify-between">
          <span className="text-[11px] tracking-[0.14em] text-slate-400">2027 国考 · 现在</span>
          {prog?.state === 'doing' && (
            <span className="inline-flex items-center gap-1.5 text-[11.5px] text-warn">
              <span className="pulse-dot h-1.5 w-1.5 rounded-full bg-warn" />
              进行中
            </span>
          )}
          {prog?.state === 'before' && <span className="text-[11.5px] text-slate-400">未开始</span>}
          {prog?.state === 'done' && <span className="text-[11.5px] text-official">已结束</span>}
        </div>

        <div className="mt-2 flex items-baseline gap-2">
          <span className="text-[17px] font-semibold text-ink">
            {cur ? cur.stage : next ? next.stage : '暂无已公布节点'}
          </span>
          <span className="text-[12px] text-slate-500">{cur ? stageTime(cur) : ''}</span>
        </div>

        {prog ? (
          <div className="mt-3 h-[3px] w-full overflow-hidden rounded-full bg-slate-200/60">
            <div
              className={`h-full rounded-full ${prog.state === 'doing' ? 'bg-warn' : 'bg-slate-300'}`}
              style={{
                width: `${prog.pct}%`,
                transition: 'width 1s cubic-bezier(.2,.7,.2,1)',
                minWidth: prog.state === 'doing' ? 3 : 0,
              }}
            />
          </div>
        ) : (
          <p className="mt-3 text-[12px] leading-5 text-slate-500">
            {next ? `下一节点：${next.stage}（${dayLabel(next.start_at)}）` : '成绩与面试时间以官方公告为准'}
          </p>
        )}
      </div>

      <div className="my-4 h-px bg-line" />

      {/* 2. 一个能立住的数字 */}
      <div>
        <div className="text-[11px] tracking-[0.14em] text-slate-400">学历门槛 · 本科可报</div>
        <div className="mt-1 flex items-baseline gap-2">
          <span className="text-[34px] font-semibold leading-none tracking-[-0.02em] tabular-nums text-navy">
            {ratio.toFixed(1)}
          </span>
          <span className="text-[13px] text-slate-400">%</span>
        </div>
        <p className="mt-2 text-[11.5px] leading-5 text-slate-500">
          {(el?.bachelor_ok ?? 0).toLocaleString()} / {total.toLocaleString()} 个职位，
          另有 {(el?.master_only ?? 0).toLocaleString()} 个要求研究生及以上
        </p>
        <p className="mt-1 text-[10.5px] leading-4 text-slate-400">
          仅按学历要求统计，专业、政治面貌等条件另计
        </p>
      </div>

      <div className="my-4 h-px bg-line" />

      {/* 3. 学历要求分布 */}
      <div>
        <div className="mb-2.5 flex items-center justify-between">
          <span className="text-[11px] tracking-[0.14em] text-slate-400">学历要求分布</span>
          <span className="text-[10.5px] text-slate-300">按职位数</span>
        </div>
        <div className="space-y-2">
          {edu.map((e, i) => (
            <Bar
              key={e.k}
              label={SHORT[e.k] || e.k}
              count={e.c}
              total={total}
              delay={i * 90}
              tone={i === 0 ? 'navy' : 'soft'}
            />
          ))}
        </div>
      </div>

      <div className="my-4 h-px bg-line" />

      {/* 4. 两枚小比例 */}
      <div className="grid grid-cols-2 gap-3">
        <div>
          <div className="text-[11px] text-slate-400">不限政治面貌</div>
          <div className="mt-0.5 text-[15px] font-medium tabular-nums text-ink">
            {((el?.political_free_ratio ?? 0) * 100).toFixed(1)}%
          </div>
        </div>
        <div>
          <div className="text-[11px] text-slate-400">不限基层年限</div>
          <div className="mt-0.5 text-[15px] font-medium tabular-nums text-ink">
            {((el?.grassroots_free_ratio ?? 0) * 100).toFixed(1)}%
          </div>
        </div>
      </div>
    </div>
  );
}
