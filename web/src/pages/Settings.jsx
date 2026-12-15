import { useEffect, useState } from 'react';
import { api } from '../lib/api.js';
import { Badge, Breadcrumb, Button, Card, ErrorBox, PageHeader, Spinner, useToast } from '../components/ui.jsx';

/**
 * 设置页 → AI 设置
 * 桌面版安装包里不带 Key（别人拿到安装包就等于拿到 Key）。
 * 使用者在自己的电脑上填自己的 DeepSeek Key，只写本机用户数据目录，保存后立即生效。
 */
export default function Settings() {
  const [state, setState] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [key, setKey] = useState('');
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useToast();

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      setState(await api.get('/settings/ai'));
    } catch (e) {
      setError(e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  const save = async () => {
    if (!key.trim()) return;
    setBusy(true);
    try {
      const next = await api.post('/settings/ai', { key: key.trim() });
      setState(next);
      setKey('');
      setToast('已保存，AI 现在就可以用了');
    } catch (e) {
      setToast(e.message || '保存失败');
    } finally {
      setBusy(false);
    }
  };

  const clear = async () => {
    if (!window.confirm('清除后 AI 解读会退回「原文照录」，职位匹配只用规则引擎。确定清除这把 Key 吗？')) return;
    setBusy(true);
    try {
      setState(await api.del('/settings/ai'));
      setToast('已清除');
    } catch (e) {
      setToast(e.message || '清除失败');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div>
      {toast}
      <Breadcrumb items={[{ label: '设置' }]} />
      <PageHeader
        title="设置"
        desc="这里的配置只保存在这台电脑上，不会上传到任何服务器，也不会写进安装包。"
      />

      <ErrorBox error={error} onRetry={load} />
      {loading && !state && <Spinner />}

      {state && (
        <Card className="max-w-[760px] p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-[15px] font-semibold text-ink">AI 解读（DeepSeek）</h2>
              <p className="mt-1 text-[12.5px] leading-6 text-slate-500">
                政策解读、职位匹配复核、帖子摘要三处都会用到这把 Key；不配置也能用，只是按「原文照录 / 纯规则匹配」降级。
              </p>
            </div>
            {state.enabled ? (
              <Badge tone="official">已启用 · {state.model}</Badge>
            ) : (
              <Badge tone="warn">未启用 · 降级模式</Badge>
            )}
          </div>

          {state.enabled && (
            <div className="mt-4 flex flex-wrap items-center gap-3 rounded-md border border-line bg-mist px-3 py-2 text-[13px]">
              <span className="text-slate-600">当前 Key</span>
              <code className="rounded bg-white px-1.5 py-0.5 text-[12.5px] text-ink ring-1 ring-line">{state.masked || '已配置'}</code>
              <Button variant="ghost" size="sm" onClick={clear} disabled={busy} className="ml-auto text-rose-600 hover:bg-rose-50">
                清除
              </Button>
            </div>
          )}

          {!state.configurable ? (
            <p className="mt-4 rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-[12.5px] leading-6 text-amber-800">
              当前不是桌面端运行（例如直接用浏览器打开开发服务），Key 请改在项目根目录的 <code>.env</code> 里配置 <code>DEEPSEEK_API_KEY</code>，改完重启服务。
            </p>
          ) : (
            <>
              <div className="mt-4">
                <label className="mb-1 block text-[12px] text-slate-500" htmlFor="ai-key">
                  {state.enabled ? '换一把 Key' : '填入你的 DeepSeek API Key'}
                </label>
                <div className="flex flex-wrap gap-2">
                  <input
                    id="ai-key"
                    type="password"
                    autoComplete="off"
                    spellCheck={false}
                    value={key}
                    onChange={(e) => setKey(e.target.value)}
                    onKeyDown={(e) => { if (e.key === 'Enter') save(); }}
                    placeholder="sk-..."
                    className="h-9 min-w-[260px] flex-1 rounded-md border border-line bg-white px-3 text-[13px] text-ink outline-none placeholder:text-slate-400 focus:border-navy"
                  />
                  <Button size="lg" onClick={save} disabled={busy || !key.trim()}>
                    {busy ? '保存中…' : '保存并启用'}
                  </Button>
                </div>
                <p className="mt-1.5 text-[11.5px] leading-5 text-slate-400">
                  保存后立即生效，不用重启软件。Key 只写入本机用户数据目录，界面不会回显完整 Key。
                </p>
              </div>

              <div className="mt-4 rounded-md border border-line px-3.5 py-3 text-[12.5px] leading-6 text-slate-600">
                <div className="font-medium text-slate-700">怎么拿到一把 Key</div>
                <ol className="mt-1 list-decimal space-y-0.5 pl-4">
                  <li>打开 DeepSeek 开放平台（platform.deepseek.com）注册并登录；</li>
                  <li>进入「API keys」，新建一个 Key，复制下来（只显示一次）；</li>
                  <li>回到这个页面粘贴、保存，然后去「政策解读」随便问一句验证。</li>
                </ol>
                <p className="mt-1.5 text-slate-400">
                  Key 是个人账号按量计费的，请用自己的；校园网打不开时可以换手机热点再试。
                </p>
              </div>
            </>
          )}
        </Card>
      )}
    </div>
  );
}
