/**
 * AI 能力统一入口：
 * - 未配置 VITE_AI_PROXY_URL 时：使用 aiLocal.js 的本地规则生成（默认、明确标注）。
 * - 配置 VITE_AI_PROXY_URL 后：通过自有后端代理转发至 DeepSeek 等模型；
 *   前端不保存任何 API Key，代理地址与请求格式见 README。
 */
import axios from 'axios'

export const AI_PROXY_URL = String(import.meta.env.VITE_AI_PROXY_URL || '').trim()
export const AI_MODEL_NAME = String(import.meta.env.VITE_AI_MODEL || '').trim()

export function getAIProviderInfo() {
  return {
    mode: AI_PROXY_URL ? 'proxy' : 'local',
    proxyUrl: AI_PROXY_URL,
    model: AI_MODEL_NAME || '由后端代理指定',
  }
}

function extractRemoteText(payload) {
  if (!payload) return ''
  if (typeof payload === 'string') return payload
  if (typeof payload.text === 'string') return payload.text
  if (typeof payload.content === 'string') return payload.content
  if (typeof payload.data?.text === 'string') return payload.data.text
  const choice = Array.isArray(payload.choices) ? payload.choices[0] : null
  if (choice?.message?.content) return choice.message.content
  return ''
}

/**
 * 调用 AI 生成。无论本地还是远程，均返回 { text, source }，source 用于页面如实标注来源。
 * @param {{ task: string, localText: string, payload?: object }} options
 * @returns {Promise<{ text: string, source: 'local' | 'proxy' | 'local-fallback', reason?: string }>}
 */
export async function generateWithAI({ task, localText, payload = {} }) {
  if (AI_PROXY_URL) {
    try {
      const response = await axios.post(
        AI_PROXY_URL,
        { task, model: AI_MODEL_NAME || undefined, ...payload },
        { timeout: 45000, headers: { 'Content-Type': 'application/json' } },
      )
      const text = extractRemoteText(response.data).trim()
      if (!text) throw new Error('代理接口未返回有效文本')
      return { text, source: 'proxy' }
    } catch (error) {
      const reason = error?.response?.status
        ? `代理接口返回 ${error.response.status}`
        : error?.message || '网络异常'
      return { text: localText, source: 'local-fallback', reason }
    }
  }

  // 本地演示：稍作延迟模拟生成过程，实际由前端规则模板即时生成
  await new Promise((resolve) => window.setTimeout(resolve, 420))
  return { text: localText, source: 'local' }
}
