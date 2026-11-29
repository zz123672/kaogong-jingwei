/**
 * DeepSeek 客户端（唯一出口）
 * ---------------------------------------------------------------
 * 严格按 DeepSeek 官方 Node.js 示例：
 *   const openai = new OpenAI({ baseURL: 'https://api.deepseek.com', apiKey: process.env.DEEPSEEK_API_KEY });
 *   const completion = await openai.chat.completions.create({ messages, model: 'deepseek-flash', stream: false });
 * API Key 只存在于服务端进程，任何接口都不会把它返回给浏览器。
 */
import OpenAI from 'openai';

export const MODEL = process.env.DEEPSEEK_MODEL || 'deepseek-flash';
export const BASE_URL = process.env.DEEPSEEK_BASE_URL || 'https://api.deepseek.com';

let client = null;

export function isAiEnabled() {
  return Boolean(process.env.DEEPSEEK_API_KEY && process.env.DEEPSEEK_API_KEY.trim());
}

export function getClient() {
  if (!isAiEnabled()) {
    const err = new Error('服务端未配置 DEEPSEEK_API_KEY');
    err.code = 'AI_NOT_CONFIGURED';
    throw err;
  }
  if (!client) {
    client = new OpenAI({ baseURL: BASE_URL, apiKey: process.env.DEEPSEEK_API_KEY });
  }
  return client;
}

/**
 * 非流式对话。失败时抛出带 code 的错误，由上层决定降级策略。
 */
export async function chatCompletion(messages, { model = MODEL, temperature = 0.2, maxTokens = 1200 } = {}) {
  const openai = getClient();
  const completion = await openai.chat.completions.create({
    messages,
    model,
    stream: false,
    temperature,
    max_tokens: maxTokens,
  });
  return {
    content: completion.choices?.[0]?.message?.content ?? '',
    usage: completion.usage ?? null,
    model: completion.model || model,
  };
}

/**
 * 流式对话。返回 async iterator（逐条 delta 文本）。
 */
export async function chatStream(messages, { model = MODEL, temperature = 0.2, maxTokens = 1200 } = {}) {
  const openai = getClient();
  return openai.chat.completions.create({
    messages,
    model,
    stream: true,
    temperature,
    max_tokens: maxTokens,
  });
}
