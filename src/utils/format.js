import { DEMO_TODAY, OWNER_OPTIONS } from '@/data/mock'

/** 解析 YYYY-MM-DD，避免不同浏览器对日期字符串的时区解析差异 */
export function parseDate(dateStr) {
  if (!dateStr) return null
  const [year, month, day] = String(dateStr).split('-').map(Number)
  if (!year || !month || !day) return null
  return new Date(year, month - 1, day)
}

/** 2026-12-22 -> 12月22日 */
export function formatMonthDay(dateStr) {
  const date = parseDate(dateStr)
  if (!date) return '待定'
  return `${date.getMonth() + 1}月${date.getDate()}日`
}

/** 2026-12-22 -> 2026年12月22日 */
export function formatFullDate(dateStr) {
  const date = parseDate(dateStr)
  if (!date) return '待定'
  return `${date.getFullYear()}年${date.getMonth() + 1}月${date.getDate()}日`
}

/** 2026-12-22 -> 2026.12.22 */
export function formatDotDate(dateStr) {
  const date = parseDate(dateStr)
  if (!date) return '—'
  const mm = String(date.getMonth() + 1).padStart(2, '0')
  const dd = String(date.getDate()).padStart(2, '0')
  return `${date.getFullYear()}.${mm}.${dd}`
}

export function getOwnerMeta(name) {
  return (
    OWNER_OPTIONS.find((owner) => owner.name === name) || {
      name,
      role: '',
      department: '',
      color: '#2458e6',
      bg: '#eaf0ff',
    }
  )
}

/** 根据负责人姓名获取所属部门（用于表单联动与任务流转） */
export function getDepartmentByOwner(name) {
  return getOwnerMeta(name).department || '研发部'
}

function pad2(value) {
  return String(value).padStart(2, '0')
}

/** 当前时间格式化为 YYYY-MM-DD HH:mm */
export function formatDateTime(date = new Date()) {
  const d = date instanceof Date ? date : new Date(date)
  if (Number.isNaN(d.getTime())) return ''
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())} ${pad2(d.getHours())}:${pad2(d.getMinutes())}`
}

/** 当前日期格式化为 YYYY-MM-DD */
export function formatDateISO(date = new Date()) {
  const d = date instanceof Date ? date : new Date(date)
  if (Number.isNaN(d.getTime())) return ''
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`
}

/** 相距演示基准日（2026-12-18）的天数：正数为未来，负数为已过去 */
export function daysFromDemo(dateStr) {
  const target = parseDate(dateStr)
  if (!target) return null
  const base = parseDate(DEMO_TODAY)
  return Math.round((target - base) / 86400000)
}

/** 两个日期字符串之间的天数差（to - from） */
export function diffDays(fromStr, toStr) {
  const from = parseDate(fromStr)
  const to = parseDate(toStr)
  if (!from || !to) return null
  return Math.round((to - from) / 86400000)
}

export function clampNumber(value, min, max) {
  const num = Number(value)
  if (Number.isNaN(num)) return min
  return Math.min(max, Math.max(min, Math.round(num)))
}

/** 今天是演示基准日之后的第几天描述，用于逾期/临期展示 */
export function getDueInfo(dateStr, demoToday = DEMO_TODAY) {
  if (!dateStr) return { text: '未设置', tone: 'normal', days: null }
  const target = parseDate(dateStr)
  const base = parseDate(demoToday)
  if (!target || !base) return { text: '未设置', tone: 'normal', days: null }
  const days = Math.round((target - base) / 86400000)
  if (days < 0) return { text: `已逾期 ${Math.abs(days)} 天`, tone: 'overdue', days }
  if (days === 0) return { text: '今天到期', tone: 'soon', days }
  if (days <= 7) return { text: `${days} 天后到期`, tone: 'soon', days }
  return { text: `${days} 天后`, tone: 'normal', days }
}

/** 下载文本文件（用于周报导出） */
export function downloadTextFile(filename, content, mime = 'text/plain;charset=utf-8') {
  try {
    const blob = new Blob([content], { type: mime })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = filename
    link.style.display = 'none'
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
    window.setTimeout(() => URL.revokeObjectURL(url), 1000)
    return true
  } catch {
    return false
  }
}

/** 头像展示文字：中文姓名取后两字，英文取首字母 */
export function getAvatarText(name = '') {
  const trimmed = String(name).trim()
  if (!trimmed) return '?'
  if (/^[\u4e00-\u9fa5]+$/.test(trimmed)) return trimmed.slice(-2)
  return trimmed.slice(0, 2).toUpperCase()
}

/** 复制文本，兼容非安全上下文 */
export async function copyText(text) {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text)
      return true
    }
  } catch {
    // 继续走降级方案
  }

  try {
    const textarea = document.createElement('textarea')
    textarea.value = text
    textarea.setAttribute('readonly', '')
    textarea.style.position = 'fixed'
    textarea.style.opacity = '0'
    document.body.appendChild(textarea)
    textarea.select()
    const ok = document.execCommand('copy')
    document.body.removeChild(textarea)
    return ok
  } catch {
    return false
  }
}
