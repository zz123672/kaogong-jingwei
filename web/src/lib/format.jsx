export function fmtDate(iso) {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function fmtDateTime(iso) {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return `${fmtDate(iso)} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

/** 距离目标时间的人话倒计时 */
export function countdown(targetIso) {
  if (!targetIso) return null;
  const t = new Date(targetIso).getTime();
  if (Number.isNaN(t)) return null;
  const diff = t - Date.now();
  const abs = Math.abs(diff);
  const days = Math.floor(abs / 86400000);
  const hours = Math.floor((abs % 86400000) / 3600000);
  const mins = Math.floor((abs % 3600000) / 60000);
  let text;
  if (days > 0) text = `${days} 天 ${hours} 小时`;
  else if (hours > 0) text = `${hours} 小时 ${mins} 分钟`;
  else text = `${mins} 分钟`;
  return { past: diff < 0, text, days: diff < 0 ? -days : days };
}

/** 只做极轻量的标记渲染：**加粗**、换行、引用块、- 列表。不引入 markdown 依赖。 */
export function renderRich(text) {
  if (!text) return null;
  const lines = String(text).split('\n');
  const out = [];
  let list = [];
  const flush = (key) => {
    if (list.length) {
      out.push(
        <ul key={`ul-${key}`} className="my-2 list-disc space-y-1 pl-5">
          {list.map((li, i) => <li key={i}>{inline(li)}</li>)}
        </ul>
      );
      list = [];
    }
  };
  lines.forEach((raw, idx) => {
    const line = raw.replace(/\s+$/, '');
    if (/^\s*[-*]\s+/.test(line)) {
      list.push(line.replace(/^\s*[-*]\s+/, ''));
      return;
    }
    flush(idx);
    if (!line.trim()) { out.push(<div key={idx} className="h-2" />); return; }
    if (/^>\s?/.test(line)) {
      const content = line.replace(/^>\s?/, '');
      if (!content.trim()) return;
      out.push(
        <div key={idx} className="my-1 border-l-2 border-emerald-300 pl-3 text-[13.5px] text-emerald-900">
          {inline(content)}
        </div>
      );
      return;
    }
    if (/^\s*(---+|___+)\s*$/.test(line)) { out.push(<hr key={idx} className="my-3 border-slate-200" />); return; }
    if (/^【原文\d+】/.test(line)) {
      out.push(<div key={idx} className="mt-3 text-[13px] font-semibold text-slate-500">{line}</div>);
      return;
    }
    out.push(<p key={idx} className="my-1">{inline(line)}</p>);
  });
  flush('end');
  return out;
}

function inline(text) {
  const parts = String(text).split(/(\*\*[^*]+\*\*)/g);
  return parts.map((p, i) => {
    if (/^\*\*[^*]+\*\*$/.test(p)) return <strong key={i}>{p.slice(2, -2)}</strong>;
    return <span key={i}>{p}</span>;
  });
}
