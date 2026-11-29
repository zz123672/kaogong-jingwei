import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../lib/api.js';

/* ---------------- 基础元件 ---------------- */

export function Badge({ children, tone = 'slate', className = '' }) {
  const tones = {
    slate: 'bg-slate-100 text-slate-600 ring-slate-200',
    navy: 'bg-navy-50 text-navy ring-navy-100',
    official: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
    warn: 'bg-amber-50 text-amber-700 ring-amber-200',
    danger: 'bg-rose-50 text-rose-700 ring-rose-200',
    dark: 'bg-navy text-white ring-navy',
  };
  return (
    <span className={`inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[11px] font-medium ring-1 ring-inset ${tones[tone]} ${className}`}>
      {children}
    </span>
  );
}

/** 数据核验状态：措辞必须与核验程度一致 */
export function DataStatusBadge({ status }) {
  const map = {
    verified: { tone: 'official', text: '官方原文核对' },
    mirror: { tone: 'official', text: '官方简章镜像导入' },
    unverified: { tone: 'warn', text: '待核实' },
    sample: { tone: 'warn', text: '示例数据' },
  };
  const m = map[status] || map.unverified;
  return <Badge tone={m.tone}>{m.text}</Badge>;
}

export function Card({ children, className = '', as: As = 'div', ...rest }) {
  return (
    <As className={`rounded-lg border border-line bg-white ${className}`} {...rest}>
      {children}
    </As>
  );
}

export function Button({ children, variant = 'primary', size = 'md', className = '', as: As = 'button', ...rest }) {
  const variants = {
    primary: 'bg-navy text-white hover:bg-navy-dark disabled:bg-slate-300',
    ghost: 'text-slate-600 hover:bg-slate-100',
    outline: 'border border-line bg-white text-slate-700 hover:border-navy-300 hover:text-navy',
    official: 'border border-emerald-300 bg-emerald-50 text-emerald-800 hover:bg-emerald-100',
    danger: 'bg-rose-600 text-white hover:bg-rose-700',
  };
  const sizes = { sm: 'h-7 px-2.5 text-[12px]', md: 'h-8 px-3 text-[13px]', lg: 'h-10 px-5 text-[14px]' };
  return (
    <As
      className={`inline-flex items-center justify-center gap-1.5 rounded-md font-medium transition-colors disabled:cursor-not-allowed ${variants[variant]} ${sizes[size]} ${className}`}
      {...rest}
    >
      {children}
    </As>
  );
}

export function Spinner({ label = '加载中' }) {
  return (
    <div className="flex items-center gap-2 py-8 text-[13px] text-slate-400">
      <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-slate-300 border-t-transparent" />
      {label}
    </div>
  );
}

export function ErrorBox({ error, onRetry }) {
  if (!error) return null;
  return (
    <div className="rounded-md border border-rose-200 bg-rose-50 px-3 py-2 text-[13px] text-rose-700">
      {error.message || '出错了'}
      {onRetry && (
        <button onClick={onRetry} className="ml-2 underline decoration-rose-300 underline-offset-2">重试</button>
      )}
    </div>
  );
}

export function NotCovered({ title = '暂未覆盖', reason, className = '' }) {
  return (
    <div className={`rounded-lg border border-dashed border-slate-300 bg-white px-4 py-5 text-center ${className}`}>
      <div className="text-[13px] font-semibold text-slate-500">{title}</div>
      {reason && <p className="mx-auto mt-1.5 max-w-lg text-[12.5px] leading-6 text-slate-500">{reason}</p>}
    </div>
  );
}

/* ---------------- 页面骨架 ---------------- */

export function Breadcrumb({ items = [], className = '' }) {
  return (
    <nav className={`mb-3 flex flex-wrap items-center gap-1.5 text-[12.5px] text-slate-400 ${className}`}>
      <Link to="/" className="hover:text-navy">首页</Link>
      {items.map((it, i) => (
        <span key={i} className="flex items-center gap-1.5">
          <span className="text-slate-300">›</span>
          {it.to ? <Link to={it.to} className="hover:text-navy">{it.label}</Link> : <span className="text-slate-600">{it.label}</span>}
        </span>
      ))}
    </nav>
  );
}

export function PageHeader({ title, desc, actions, children }) {
  return (
    <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
      <div className="min-w-0">
        <h1 className="text-[22px] font-semibold tracking-tight text-ink">{title}</h1>
        {desc && <p className="mt-1.5 max-w-3xl text-[13px] leading-6 text-slate-500">{desc}</p>}
        {children}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

export function SectionTitle({ children, sub, right }) {
  return (
    <div className="mb-3 flex items-end justify-between gap-3">
      <div>
        <h2 className="text-[15px] font-semibold text-ink">{children}</h2>
        {sub && <p className="mt-1 text-[12.5px] text-slate-500">{sub}</p>}
      </div>
      {right}
    </div>
  );
}

/** 表单控件 */
export function Field({ label, hint, children, className = '' }) {
  return (
    <label className={`block ${className}`}>
      <span className="mb-1 block text-[12px] text-slate-500">{label}</span>
      {children}
      {hint && <span className="mt-1 block text-[11px] text-slate-400">{hint}</span>}
    </label>
  );
}

const control = 'h-8 w-full rounded-md border border-line bg-white px-2.5 text-[13px] text-ink outline-none transition-colors focus:border-navy disabled:bg-slate-50';

export function Input(props) {
  return <input {...props} className={`${control} ${props.className || ''}`} />;
}

export function Select({ children, ...props }) {
  return <select {...props} className={`${control} ${props.className || ''}`}>{children}</select>;
}

/* ---------------- 出处与反馈 ---------------- */

/**
 * 每条官方信息下方固定渲染：「查看原文」+ 发布/采集日期 + 「反馈问题」
 * 这是产品承诺，任何页面都不允许省略。
 */
export function SourceLine({
  url, title, publisher, publishedAt, collectedAt, targetType, targetId, targetLabel, className = '', extra,
}) {
  return (
    <div className={`flex flex-wrap items-center gap-x-3 gap-y-1.5 text-[12px] text-slate-500 ${className}`}>
      {url && (
        <a
          href={url}
          target="_blank"
          rel="noreferrer noopener"
          className="inline-flex items-center gap-1 rounded border border-line bg-white px-2 py-0.5 font-medium text-slate-700 hover:border-navy hover:text-navy"
        >
          查看原文 ↗
        </a>
      )}
      {publisher && <span className="truncate">{publisher}</span>}
      {publishedAt && <span>发布 <span className="text-slate-700">{publishedAt}</span></span>}
      {collectedAt && <span>采集 <span className="text-slate-700">{collectedAt}</span></span>}
      {extra}
      {targetType && (
        <FeedbackButton targetType={targetType} targetId={targetId} targetLabel={targetLabel || title} />
      )}
    </div>
  );
}

export function FeedbackButton({ targetType, targetId, targetLabel, label = '反馈问题' }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        onClick={() => setOpen(true)}
        className="text-[12px] text-slate-500 underline decoration-slate-300 underline-offset-2 hover:text-rose-600"
      >
        {label}
      </button>
      {open && (
        <FeedbackDialog
          targetType={targetType}
          targetId={targetId}
          targetLabel={targetLabel}
          onClose={() => setOpen(false)}
        />
      )}
    </>
  );
}

const KINDS = ['信息有误', '信息过期', '缺少原文链接', '分类/筛选不对', '其他'];

export function FeedbackDialog({ targetType, targetId, targetLabel, onClose }) {
  const [kind, setKind] = useState(KINDS[0]);
  const [content, setContent] = useState('');
  const [state, setState] = useState({ loading: false, error: null, ok: null });

  const submit = async () => {
    setState({ loading: true, error: null, ok: null });
    try {
      const r = await api.post('/feedbacks', { targetType, targetId, targetLabel, kind, content });
      setState({ loading: false, error: null, ok: r });
    } catch (e) {
      setState({ loading: false, error: e, ok: null });
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/40 p-0 sm:items-center sm:p-4" onClick={onClose}>
      <div
        className="w-full max-w-md rounded-t-lg bg-white p-4 shadow-float sm:rounded-lg"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-1 text-[15px] font-semibold">反馈这条信息</div>
        <p className="mb-3 text-[12px] leading-5 text-slate-500">
          反馈对象：<span className="text-slate-700">{targetLabel}</span>
          <br />
          处理进度（待处理 → 已采纳 → 已修复）会显示在这条信息和「我的反馈」里。
        </p>

        {state.ok ? (
          <div className="rounded-md bg-emerald-50 px-3 py-2 text-[13px] text-emerald-800">
            已提交（编号 #{state.ok.id}），当前状态：{state.ok.status}。
            <div className="mt-2 text-right">
              <Button size="sm" variant="outline" onClick={onClose}>知道了</Button>
            </div>
          </div>
        ) : (
          <>
            <div className="mb-2 flex flex-wrap gap-1.5">
              {KINDS.map((k) => (
                <button
                  key={k}
                  onClick={() => setKind(k)}
                  className={`rounded border px-2.5 py-1 text-[12px] ${kind === k ? 'border-navy bg-navy-50 text-navy' : 'border-line text-slate-600'}`}
                >
                  {k}
                </button>
              ))}
            </div>
            <textarea
              value={content}
              onChange={(e) => setContent(e.target.value)}
              rows={3}
              placeholder="具体哪里不对？比如：这条职位要求写的是「硕士研究生及以上」，但简章原文是「本科及以上」。"
              className="w-full resize-none rounded-md border border-line px-3 py-2 text-[13px] outline-none focus:border-navy"
            />
            {state.error && <div className="mt-2 text-[12px] text-rose-600">{state.error.message}</div>}
            <div className="mt-3 flex justify-end gap-2">
              <Button variant="ghost" onClick={onClose}>取消</Button>
              <Button onClick={submit} disabled={state.loading || content.trim().length < 5}>
                {state.loading ? '提交中…' : '提交反馈'}
              </Button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

/* ---------------- AI 免责声明 ---------------- */

/**
 * 后端生成的强制声明块。前端只负责"锁死"展示：
 * 绿色左实线 + 「系统追加」标记，模型正文里的同类话术已被后端剥离。
 */
export function Disclaimer({ text, engine, note }) {
  if (!text && !note) return null;
  if (note && !text) {
    return (
      <div className="mt-3 rounded-md border border-line bg-mist px-3 py-2 text-[12.5px] leading-6 text-slate-500">
        {note}
      </div>
    );
  }

  const lines = text
    .split('\n')
    .map((l) => l.replace(/^>\s?/, '').trim())
    .filter((l) => l && !/^-{3,}$/.test(l));

  const plain = lines.map((l) => l.replace(/\*\*/g, '').trim()).filter(Boolean);
  const headline = plain.find((l) => /仅供参考|以原文为准/.test(l)) || plain[0] || '';
  const entries = [];
  for (let i = 0; i < plain.length; i++) {
    const m = /^\[(\d+)\]\s*(.+)$/.exec(plain[i]);
    if (!m) continue;
    const next = plain[i + 1] || '';
    const isUrl = /^https?:\/\//.test(next);
    entries.push({ n: m[1], label: m[2].trim(), url: isUrl ? next : null });
    if (isUrl) i++;
  }

  return (
    <div className="disclaimer-block">
      <div className="mb-1">
        <span className="lock-mark">系统追加</span>
        <span className="font-semibold">{headline}</span>
      </div>
      <ol className="list-none space-y-1 p-0">
        {entries.map((e) => (
          <li key={e.n} className="flex gap-1.5">
            <span className="mt-1 inline-flex h-4 w-4 shrink-0 items-center justify-center rounded bg-emerald-700 text-[10px] font-bold text-white">
              {e.n}
            </span>
            <span className="min-w-0">
              <span className="block text-[12.5px] font-medium text-emerald-950">{e.label}</span>
              {e.url && (
                <span className="block truncate">
                  <a href={e.url} target="_blank" rel="noreferrer noopener" className="text-[11.5px] text-emerald-700 underline underline-offset-2 hover:text-emerald-900">
                    {e.url}
                  </a>
                </span>
              )}
            </span>
          </li>
        ))}
      </ol>
      {engine && (
        <div className="mt-1.5 text-[11px] text-emerald-700/70">
          生成方式：{engine === 'deepseek' ? 'DeepSeek 解读 + 后端强制拼接出处' : engine === 'retrieval' ? '未启用 AI，原文照录' : engine}
        </div>
      )}
    </div>
  );
}

/** UGC 区固定提示条（页面顶部只出现一次） */
export function UgcBanner() {
  return (
    <div className="mb-4 flex items-start gap-2 rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-[12.5px] leading-6 text-amber-900">
      <span className="mt-0.5 inline-flex shrink-0 items-center rounded bg-amber-500 px-1.5 py-0.5 text-[10px] font-semibold text-white">
        非官方
      </span>
      <span>以下为用户分享，非官方信息，请以官网原文为准。</span>
    </div>
  );
}

/* ---------------- 标签页 ---------------- */

export function Tabs({ value, onChange, items, variant = 'line', className = '' }) {
  if (variant === 'pill') {
    return (
      <div className={`inline-flex flex-wrap gap-1 rounded-md bg-slate-100 p-1 ${className}`}>
        {items.map((it) => (
          <button
            key={it.value}
            onClick={() => onChange(it.value)}
            className={`rounded px-3 py-1 text-[12.5px] font-medium transition-colors ${
              value === it.value ? 'bg-white text-navy shadow-sm' : 'text-slate-500 hover:text-slate-700'
            }`}
          >
            {it.label}
            {it.count !== undefined && <span className="ml-1 text-[11px] text-slate-400">{it.count}</span>}
          </button>
        ))}
      </div>
    );
  }
  return (
    <div className={`flex flex-wrap gap-0 border-b border-line ${className}`}>
      {items.map((it) => {
        const active = value === it.value;
        return (
          <button
            key={it.value}
            onClick={() => onChange(it.value)}
            className={`-mb-px border-b-2 px-3.5 py-2 text-[13px] font-medium transition-colors ${
              active ? 'border-navy text-navy' : 'border-transparent text-slate-500 hover:text-slate-700'
            }`}
          >
            {it.label}
            {it.count !== undefined && <span className={`ml-1 text-[11.5px] ${active ? 'text-navy/60' : 'text-slate-400'}`}>({it.count})</span>}
          </button>
        );
      })}
    </div>
  );
}

/* ---------------- 轻量提示 ---------------- */

export function useToast() {
  const [msg, setMsg] = useState(null);
  useEffect(() => {
    if (!msg) return;
    const t = setTimeout(() => setMsg(null), 2800);
    return () => clearTimeout(t);
  }, [msg]);
  const node = msg ? (
    <div className="fixed bottom-6 left-1/2 z-50 -translate-x-1/2 rounded-md bg-navy px-3.5 py-2 text-[13px] text-white shadow-float">
      {msg}
    </div>
  ) : null;
  return [node, setMsg];
}

/** 数据缺字段时的占位：「暂未收录」+ 反馈入口 */
export function MissingField({ label = '该字段暂未收录', targetType = 'other', targetId = null, targetLabel = '' }) {
  return (
    <span className="inline-flex items-center gap-1 text-[12px] text-amber-700">
      {label}
      <FeedbackButton targetType={targetType} targetId={targetId} targetLabel={targetLabel} label="点击反馈补充" />
    </span>
  );
}

