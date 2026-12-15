import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { api } from '../lib/api.js';
import { useAuth } from '../lib/auth.jsx';
import { Badge, Breadcrumb, Button, Card, Disclaimer, FeedbackButton, PageHeader, useToast } from '../components/ui.jsx';
import { IconInfo } from '../components/Icons.jsx';
import { fmtDateTime, renderRich } from '../lib/format.jsx';

const HOT = [
  '应届生身份怎么认定',
  '基层工作经历怎么算',
  '服务基层项目人员是什么',
  '留学回国人员能报吗',
  '报名后还能改报职位吗',
  '2026 年度国考市地级合格线是多少',
];

export default function Policy() {
  const [sp] = useSearchParams();
  const { isAuthed } = useAuth();
  const [input, setInput] = useState('');
  const [msgs, setMsgs] = useState([]);
  const [busy, setBusy] = useState(false);
  const [history, setHistory] = useState([]);
  const [toast, setToast] = useToast();
  const bottom = useRef(null);
  const inputRef = useRef(null);
  const started = useRef(false);

  const loadHistory = useCallback(async () => {
    try {
      const r = await api.get('/chat/history');
      setHistory(r.items || []);
    } catch {
      /* 历史读取失败不影响提问 */
    }
  }, []);

  /** 删除单条提问记录 */
  const removeHistory = async (hid) => {
    if (!window.confirm('删除这条提问记录？回答与出处会一起删除，不可恢复。')) return;
    try {
      await api.del(`/chat/history/${hid}`);
      setHistory((list) => list.filter((x) => x.id !== hid));
      setToast('已删除这条记录');
    } catch (e) {
      setToast(e.message);
    }
  };

  /** 清空全部提问记录 */
  const clearHistory = async () => {
    if (!history.length) return;
    if (!window.confirm(`清空全部 ${history.length} 条提问记录？此操作不可恢复。`)) return;
    try {
      await api.del('/chat/history?confirm=1');
      setHistory([]);
      setToast('提问历史已清空');
    } catch (e) {
      setToast(e.message);
    }
  };

  useEffect(() => { loadHistory(); }, [loadHistory]);
  useEffect(() => { bottom.current?.scrollIntoView({ behavior: 'smooth', block: 'end' }); }, [msgs]);

  const send = async (text) => {
    const question = (text ?? input).trim();
    if (!question || busy) return;
    setInput('');
    setBusy(true);
    const idx = msgs.length + 1;
    setMsgs((m) => [
      ...m,
      { role: 'user', content: question },
      { role: 'assistant', content: '', meta: null, disclaimer: null, streaming: true },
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
        patch((x) => ({ ...x, content: `出错了：${err.error}`, streaming: false, failed: true }));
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
      let qaId = null;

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
          else if (ev === 'saved') { qaId = data.id; patch((x) => ({ ...x, qaId: data.id })); }
          else if (ev === 'error') { errorMsg = data.message; }
          else if (ev === 'done') { patch((x) => ({ ...x, streaming: false, done: data, errorMsg })); }
        }
      }
      patch((x) => ({ ...x, content: text, meta, disclaimer, streaming: false, errorMsg, qaId }));
      loadHistory();
    } catch (e) {
      patch((x) => ({ ...x, content: `网络异常：${e.message}`, streaming: false, failed: true }));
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

  const openHistory = (h) => {
    setMsgs((m) => [
      ...m,
      { role: 'user', content: h.question },
      {
        role: 'assistant', content: h.answer || '', meta: { engine: h.engine, sources: h.sources },
        disclaimer: h.disclaimer ? { text: h.disclaimer } : null, qaId: h.id, helpful: h.helpful, streaming: false,
      },
    ]);
  };

  const rate = async (msg, helpful) => {
    if (!msg.qaId) return;
    try {
      await api.post(`/chat/history/${msg.qaId}/helpful`, { helpful });
      setMsgs((m) => m.map((x) => (x.qaId === msg.qaId ? { ...x, helpful: helpful ? 1 : 0 } : x)));
      setHistory((h) => h.map((x) => (x.id === msg.qaId ? { ...x, helpful: helpful ? 1 : 0 } : x)));
    } catch {
      /* 忽略评分失败，不影响正文 */
    }
  };

  return (
    <div>
      {toast}
      <Breadcrumb items={[{ label: '政策解读' }]} />
      <PageHeader
        title="政策解读"
        desc="用自然语言提问，AI 只依据已收录的官方公告原文回答。检索不到依据时会直接说不回答，不猜。"
      />

      <div className="mb-5 flex items-start gap-2 rounded-md border border-navy-100 bg-navy-50 px-3 py-2 text-[12.5px] leading-6 text-navy">
        <span className="mt-0.5 shrink-0"><IconInfo /></span>
        <span>AI 基于已收录官方公告原文回答，仅供参考，以原文为准。 AI 未启用时显示的是原文照录，<Link to="/settings" className="ml-1 underline decoration-navy/30 underline-offset-2 hover:decoration-navy">去设置里填 Key</Link>。</span>
      </div>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_280px]">
        <div className="min-w-0">
          {/* 提问区 */}
          <Card className="mx-auto w-full max-w-[800px] p-4">
            <textarea
              ref={inputRef}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(); }
              }}
              rows={3}
              placeholder="例如：我 2026 年毕业没签工作，档案还在学校，算应届生吗？"
              className="w-full resize-none rounded-md border border-line px-3 py-2.5 text-[14px] leading-6 outline-none placeholder:text-slate-400 focus:border-navy"
            />
            <div className="mt-2 flex items-center justify-between gap-2">
              <span className="text-[11.5px] text-slate-400">Enter 发送 · Shift + Enter 换行</span>
              <Button size="lg" onClick={() => send()} disabled={busy || !input.trim()}>
                {busy ? '生成中…' : '提问'}
              </Button>
            </div>
            <div className="mt-3 flex flex-wrap gap-1.5">
              {HOT.map((q) => (
                <button
                  key={q}
                  onClick={() => { setInput(q); inputRef.current?.focus(); }}
                  className="rounded border border-line bg-white px-2.5 py-1 text-[12px] text-slate-600 hover:border-navy hover:text-navy"
                >
                  {q}
                </button>
              ))}
            </div>
          </Card>

          {/* 回答区 */}
          <div className="mx-auto mt-4 w-full max-w-[800px] space-y-4">
            {msgs.map((m, i) =>
              m.role === 'user' ? (
                <div key={i} className="flex justify-end">
                  <div className="max-w-[88%] rounded-md rounded-br-none bg-navy px-3.5 py-2 text-[13.5px] leading-6 text-white">
                    {m.content}
                  </div>
                </div>
              ) : (
                <Card key={i} className="p-4">
                  <div className="mb-2 flex flex-wrap items-center gap-1.5">
                    <span className="text-[13px] font-semibold text-navy">政策解读</span>
                    {m.meta?.engine === 'deepseek' && <Badge tone="navy">DeepSeek 解读</Badge>}
                    {m.meta?.engine === 'retrieval' && <Badge tone="warn">未启用 AI · 原文照录</Badge>}
                    {m.meta?.engine === 'none' && <Badge tone="slate">无原文依据</Badge>}
                    {m.streaming && <span className="text-[11.5px] text-slate-400">生成中…</span>}
                  </div>

                  {m.meta?.notice && (
                    <div className="mb-2 rounded border border-amber-200 bg-amber-50 px-2.5 py-1.5 text-[12px] leading-6 text-amber-900">
                      {m.meta.notice}
                    </div>
                  )}

                  <div className="readable">
                    {renderRich(m.content) || (m.streaming ? <span className="text-slate-400">…</span> : null)}
                  </div>

                  {m.errorMsg && (
                    <div className="mt-3 rounded-md border border-rose-200 bg-rose-50 px-3 py-2 text-[12.5px] leading-6 text-rose-700">
                      {m.errorMsg}
                      <div className="mt-1">
                        <Link to="/sources" className="text-rose-800 underline">查看已收录的政策原文 →</Link>
                      </div>
                    </div>
                  )}

                  {m.disclaimer && (
                    <Disclaimer text={m.disclaimer.text} note={m.disclaimer.note} engine={m.meta?.engine} />
                  )}

                  {/* 超出已收录范围：给反馈入口 */}
                  {m.meta?.engine === 'none' && !m.streaming && (
                    <div className="mt-3 rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-[12.5px] leading-6 text-amber-900">
                      暂未收录该政策。
                      <FeedbackButton
                        targetType="policy"
                        targetId={m.qaId || null}
                        targetLabel={msgs[i - 1]?.content || '政策问题'}
                        label="提交需求反馈 →"
                      />
                    </div>
                  )}

                  {!m.streaming && (
                    <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-line pt-2.5">
                      <span className="text-[11.5px] text-slate-400">AI 解读仅供参考，以原文为准</span>
                      {m.qaId ? (
                        <div className="flex items-center gap-2 text-[12px] text-slate-500">
                          <span>这条回答有帮助吗？</span>
                          <button
                            onClick={() => rate(m, true)}
                            className={`rounded border px-2 py-0.5 ${m.helpful === 1 ? 'border-emerald-300 bg-emerald-50 text-emerald-700' : 'border-line hover:border-navy hover:text-navy'}`}
                          >
                            有用
                          </button>
                          <button
                            onClick={() => rate(m, false)}
                            className={`rounded border px-2 py-0.5 ${m.helpful === 0 ? 'border-amber-300 bg-amber-50 text-amber-700' : 'border-line hover:border-navy hover:text-navy'}`}
                          >
                            没用
                          </button>
                        </div>
                      ) : null}
                    </div>
                  )}
                </Card>
              )
            )}
            <div ref={bottom} />
          </div>
        </div>

        {/* 提问历史 */}
        <aside className="lg:sticky lg:top-20 lg:self-start">
          <div className="mb-2 flex items-center justify-between">
            <h2 className="text-[13px] font-semibold text-ink">我的提问历史</h2>
            <div className="flex items-center gap-2">
              <span className="text-[11px] text-slate-400">{history.length} 条</span>
              {history.length > 0 && (
                <button
                  type="button"
                  onClick={clearHistory}
                  className="rounded px-1 text-[11px] text-slate-400 transition-colors hover:text-rose-600"
                >
                  清空
                </button>
              )}
            </div>
          </div>
          <Card className="divide-y divide-line">
            {history.length === 0 && (
              <div className="px-3 py-6 text-center text-[12px] leading-6 text-slate-400">
                还没有提问记录。<br />这里的问答会保存到数据库，刷新不丢。
              </div>
            )}
            {history.slice(0, 12).map((h) => (
              <div key={h.id} className="group flex items-start gap-1 pr-1.5 hover:bg-mist">
                <button
                  onClick={() => openHistory(h)}
                  className="block min-w-0 flex-1 px-3 py-2.5 text-left"
                >
                  <span className="line-clamp-2 text-[12.5px] leading-5 text-slate-700">{h.question}</span>
                  <span className="mt-1 flex items-center justify-between text-[11px] text-slate-400">
                    <span>{fmtDateTime(h.createdAt)}</span>
                    <span>{h.helpful === 1 ? '有用' : h.helpful === 0 ? '没用' : ''}</span>
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => removeHistory(h.id)}
                  aria-label="删除这条记录"
                  title="删除这条记录"
                  className="mt-2.5 shrink-0 rounded px-1 py-0.5 text-[11px] text-slate-300 transition-colors hover:bg-rose-50 hover:text-rose-600 sm:opacity-0 sm:group-hover:opacity-100 sm:focus:opacity-100"
                >
                  删除
                </button>
              </div>
            ))}
          </Card>
          <p className="mt-2 text-[11px] leading-5 text-slate-400">
            {isAuthed
              ? '提问历史已保存到你的账号，换设备登录后仍可查看。'
              : '历史保存在当前浏览器；登录后可跟着账号走，换设备也能看到。'}
          </p>
        </aside>
      </div>
    </div>
  );
}
