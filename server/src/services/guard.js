/**
 * 免责声明守卫（红线执行层）
 * ---------------------------------------------------------------
 * 规则：
 *   1) 声明文字由后端生成，永远不依赖模型输出；
 *   2) 模型自己写的任何"免责声明/仅供参考"话术会被剥离，防止它改写措辞或与官方出处冲突；
 *   3) 出处列表来自服务端检索结果（数据库里的官方原文），不接受模型给的链接；
 *   4) 流式场景：尾部保留 300 字符缓冲，结束时对缓冲区做同样的剥离，再补齐声明。
 */

export const DISCLAIMER_CORE = '仅供参考，以原文为准';

/** 判断一段短文本是不是模型自行写的免责声明 */
function looksLikeDisclaimer(text) {
  const t = text.trim();
  if (t.length > 120) return false; // 长段落不用剥离，避免误删正文
  return /仅供参考|以原文为准|免责声明|不构成.{0,6}建议|请以官方|以上内容仅|本回答仅/.test(t);
}

/**
 * 剥离模型自己写的免责声明（按段落 / 按行）
 * 只处理"短行/短段"，不会误删正文论证。
 */
export function stripModelDisclaimer(text) {
  if (!text) return '';
  const blocks = text.split(/\n{2,}/);
  const kept = blocks.filter((b) => {
    // 引用块整体交给后端生成，模型自带的引用出处一律丢弃，避免出现伪造链接
    if (/^>\s*/m.test(b) && /https?:\/\//.test(b)) return false;
    const lines = b.split('\n').filter((l) => l.trim());
    if (lines.length && lines.every((l) => looksLikeDisclaimer(l))) return false;
    return true;
  });
  let out = kept.join('\n\n');
  // 去掉结尾的分隔线/空引用
  out = out.replace(/(\n\s*(---+|___+)\s*)+$/g, '').replace(/(\n\s*>\s*)+$/g, '');
  // 去掉单独的"出处：""来源："占位（真出处由后端补）
  out = out.replace(/^\s*(出处|来源|参考资料)[:：]\s*$/gm, '');
  return out.trim();
}

/**
 * 生成强制声明 + 出处清单
 * @param {Array<{short:string,title:string,url:string,publisher?:string,published_at?:string}>} sources
 */
export function buildFooter(sources) {
  if (!sources || !sources.length) return '';
  const names = [...new Set(sources.map((s) => `《${s.short || s.title}》`))].join('、');
  const list = sources
    .map((s, i) => {
      const meta = [
        s.publisher,
        s.published_at ? `发布 ${s.published_at}` : null,
        s.collected_at ? `采集 ${s.collected_at}` : null,
      ].filter(Boolean).join('，');
      return `> **[${i + 1}] ${s.title}**${meta ? `（${meta}）` : ''}  \n> ${s.url}`;
    })
    .join('\n>\n');
  return `\n\n---\n\n> **基于${names}原文，${DISCLAIMER_CORE}。**\n>\n${list}`;
}

/**
 * 组装最终回答：剥离模型声明 → 拼接后端声明 → 返回结构化结果
 */
export function composeAnswer(rawContent, sources) {
  const cleaned = stripModelDisclaimer(rawContent || '');
  const footer = buildFooter(sources);
  return {
    content: `${cleaned}${footer}`,
    disclaimer: footer,
    sources,
    hasSources: sources.length > 0,
  };
}

/**
 * 流式输出时的尾部缓冲：
 *   push(token) 返回"可以安全下发"的文本（保留最后 keep 个字符不下发）
 *   flush() 返回剩余部分（已剥离模型自带声明），由路由追加后端声明
 */
export function createTailBuffer(keep = 300) {
  let buf = '';
  return {
    push(token) {
      buf += token;
      if (buf.length <= keep) return '';
      const cut = buf.length - keep;
      const safe = buf.slice(0, cut);
      buf = buf.slice(cut);
      return safe;
    },
    flush() {
      const rest = stripModelDisclaimer(buf);
      buf = '';
      return rest;
    },
    peek() {
      return buf;
    },
  };
}
