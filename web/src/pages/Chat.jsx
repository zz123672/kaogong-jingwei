import { useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useFetch } from '../lib/api.js';
import { Badge, Card, Button, Disclaimer } from '../components/ui.jsx';
import { renderRich } from '../lib/format.jsx';

function SourceChips({ sources }) {
  if (!sources?.length) return null;
  return (
    <div className="mt-2 space-y-1.5">
      {sources.map((s, i) => (
        <a
          key={i}
          href={s.url}
          target="_blank"
          rel="noreferrer noopener"
          className="flex items-start gap-2 rounded-lg border border-emerald-200 bg-emerald-50/60 px-2.5 py-1.5 text-[12px] text-emerald-900 hover:border-emerald-300"
        >
          <span className="mt-0.5 grid h-4 w-4 shrink-0 place-items-center rounded bg-emerald-700 text-[10px] font-bold text-white">{i + 1}</span>
          <span className="min-w-0">
            <span className="block truncate font-medium">{s.title}</span>
            <span className="block text-[11px] text-emerald-700/80">
              {[s.publisher, s.published_at].filter(Boolean).join('，')} · 点开核实原文 ↗
            </span>
          </span>
        </a>
      ))}
    </div>
  );
}

export default function Chat() {
  const [sp] = useSearchParams();
  const examples = useFetch('/chat/examples');
  const [input, setInput] = useState('');
  const [msgs, setMsgs] = useState([]);
  const [busy, setBusy] = useState(false);
  const bottom = useRef(null);
  const started = useRef(false);

  useEffect(() => {
    bottom.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [msgs]);

  const send = async (text) => {
    const question = (text ?? input).trim();
    if (!question || busy) return;
    setInput('');
    setBusy(true);
    const idx = msgs.length + 1;
    setMsgs((m) => [
      ...m,
      { role: 'user', content: question },
      { role: 'assistant', content: '', meta: null, streaming: true },
    ]);

    const patch = (fn) => setMsgs((m) => m.map((x, i) => (i === idx ? fn(x) : x)));

    try {
      const res = await fetch('/api/chat', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ question }),
      });
      if (!res.ok || !res.body) {
        const err = await res.json().catch(() => ({ error: '请求失败' }));
        patch((x) => ({ ...x, content: `出错了：${err.error}`, streaming: false }));
        setBusy(false);
        return;
      }
      const reader = res.body.getReader();
      const dec = new TextDecoder();
      let buf = '';
      let text = '';
      let meta = null;
      let disclaimer = null;
      let errorMsg = null;

      for (;;) {
        const { value, done } = await reader.read();
        if (done) break;
        buf += dec.decode(value, { stream: true });
        const parts = buf.split('\n\n');
        buf = parts.pop();
        for (const part of parts) {
          const ev = /^event: (.+)$/m.exec(part)?.[1];
          const dataLine = /^data: (.+)$/m.exec(part)?.[1];
          if (!ev || !dataLine) continue;
          let data;
          try { data = JSON.parse(dataLine); } catch { continue; }
          if (ev === 'meta') { meta = data; patch((x) => ({ ...x, meta: data })); }
          else if (ev === 'token') { text += data.text; patch((x) => ({ ...x, content: text })); }
          else if (ev === 'disclaimer') { disclaimer = data; patch((x) => ({ ...x, disclaimer: data })); }
          else if (ev === 'error') { errorMsg = data.message; }
          else if (ev === 'done') { patch((x) => ({ ...x, streaming: false, done: data })); }
        }
      }
      patch((x) => ({
        ...x,
        content: text,
        meta,
        disclaimer,
        streaming: false,
        errorMsg,
      }));
    } catch (e) {
      patch((x) => ({ ...x, content: `网络异常：${e.message}`, streaming: false }));
    } finally {
      setBusy(false);
    }
  };

  useEffect(() => {
    const q = sp.get('q');
    if (q && !started.current) {
      started.current = true;
      send(q);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-[20px] font-semibold tracking-tight">政策问答</h1>
        <p className="mt-1 text-[13px] leading-6 text-slate-600">
          只依据已入库的官方原文回答（2027 年度国考公告、报考指南全文、历年合格线公告、浙江省考公告）。
          检索不到依据时会直接说「没有这一条」，不猜。
          <span className="ml-1 text-emerald-700">每条回答的出处由后端强制拼接，模型改不掉。</span>
        </p>
      </div>

      {msgs.length === 0 && (
        <Card className="p-4">
          <div className="text-[13px] font-semibold">试试这些</div>
          <div className="mt-2 grid gap-2 sm:grid-cols-2">
            {(examples.data?.examples || []).map((e) => (
              <button
                key={e.q}
                onClick={() => send(e.q)}
                className="rounded-lg border border-slate-200 px-3 py-2 text-left text-[12.5px] leading-6 text-slate-600 hover:border-brand-300 hover:text-brand-700"
              >
                <span className="mr-1 rounded bg-slate-100 px-1.5 py-0.5 text-[10.5px] text-slate-500">{e.tag}</span>
                {e.q}
              </button>
            ))}
          </div>
          {examples.data && !examples.data.aiEnabled && (
            <div className="mt-3 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-[12px] leading-6 text-amber-900">
              当前服务端未配置 <code className="rounded bg-white px-1">DEEPSEEK_API_KEY</code>，回答会走「原文检索 + 原文照录」模式，
              <b>不生成 AI 解读</b>。配置后自动切换为 DeepSeek 解读（仍然强制附出处）。
            </div>
          )}
        </Card>
      )}

      <div className="space-y-3">
        {msgs.map((m, i) =>
          m.role === 'user' ? (
            <div key={i} className="flex justify-end">
              <div className="max-w-[85%] rounded-2xl rounded-br-sm bg-brand-600 px-3.5 py-2 text-[13.5px] leading-6 text-white">
                {m.content}
              </div>
            </div>
          ) : (
            <Card key={i} className="p-3.5">
              <div className="mb-2 flex flex-wrap items-center gap-1.5">
                <span className="grid h-5 w-5 place-items-center rounded bg-brand-600 text-[10px] font-bold text-white">考</span>
                <span className="text-[12.5px] font-medium text-slate-700">考公小助手</span>
                {m.meta?.engine === 'deepseek' && <Badge tone="brand">DeepSeek 解读</Badge>}
                {m.meta?.engine === 'retrieval' && <Badge tone="warn">未启用 AI · 原文照录</Badge>}
                {m.meta?.engine === 'none' && <Badge tone="slate">无原文依据</Badge>}
                {m.streaming && <span className="text-[11px] text-slate-400">生成中…</span>}
              </div>

              {m.meta?.notice && (
                <div className="mb-2 rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1.5 text-[12px] text-amber-900">
                  {m.meta.notice}
                </div>
              )}

              <div className="readable">{renderRich(m.content) || (m.streaming ? <span className="text-slate-400">…</span> : null)}</div>

              {m.errorMsg && (
                <div className="mt-2 rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-[12px] text-rose-700">{m.errorMsg}</div>
              )}

              <SourceChips sources={m.meta?.sources} />
              {m.disclaimer && <Disclaimer text={m.disclaimer.text} note={m.disclaimer.note} engine={m.meta?.engine} />}
            </Card>
          )
        )}
        <div ref={bottom} />
      </div>

      <div className="sticky bottom-3 z-10">
        <Card className="p-2 shadow-lg">
          <div className="flex items-end gap-2">
            <textarea
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(); }
              }}
              rows={2}
              placeholder="问关于应届生身份、基层经历、报名流程、合格线的问题…（Enter 发送，Shift+Enter 换行）"
              className="max-h-32 flex-1 resize-none rounded-lg border border-slate-200 px-3 py-2 text-[13.5px] outline-none focus:border-brand-500"
            />
            <Button onClick={() => send()} disabled={busy || !input.trim()} className="h-9">
              {busy ? '生成中' : '发送'}
            </Button>
          </div>
          <div className="px-1 pt-1 text-[11px] text-slate-400">
            回答由 AI 依据官方原文生成，后端强制附加出处；仅供参考，以原文为准。
          </div>
        </Card>
      </div>
    </div>
  );
}
