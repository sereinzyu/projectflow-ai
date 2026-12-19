/**
 * 浏览器本地持久化：将业务数据写入 localStorage，刷新页面后仍然保留。
 * 仅保存业务数据集合，不保存抽屉开关等临时 UI 状态。
 */
import {
  INITIAL_ACTIVITIES,
  INITIAL_ISSUES,
  INITIAL_MEETINGS,
  INITIAL_MILESTONES,
  INITIAL_NOTIFICATIONS,
  INITIAL_PROJECTS,
  INITIAL_REPORTS,
  INITIAL_RISKS,
  INITIAL_TASKS,
} from '@/data/seed'

export const DATA_VERSION = 1
export const DATA_STORAGE_KEY = 'projectflow-ai:data:v1'

export const DATA_KEYS = [
  'projects',
  'tasks',
  'milestones',
  'risks',
  'issues',
  'meetings',
  'reports',
  'notifications',
  'activities',
]

export function deepClone(value) {
  return JSON.parse(JSON.stringify(value))
}

/** 创建一份全新的初始演示数据 */
export function createSeedState() {
  return deepClone({
    projects: INITIAL_PROJECTS,
    tasks: INITIAL_TASKS,
    milestones: INITIAL_MILESTONES,
    risks: INITIAL_RISKS,
    issues: INITIAL_ISSUES,
    meetings: INITIAL_MEETINGS,
    reports: INITIAL_REPORTS,
    notifications: INITIAL_NOTIFICATIONS,
    activities: INITIAL_ACTIVITIES,
  })
}

function isValidSnapshot(snapshot) {
  if (!snapshot || typeof snapshot !== 'object') return false
  if (snapshot.version !== DATA_VERSION) return false
  return DATA_KEYS.every((key) => Array.isArray(snapshot[key]))
}

/**
 * 读取本地数据；若不存在、版本不一致或结构损坏，返回 null 由调用方回退到初始数据。
 */
export function loadPersistedState() {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return null
    const raw = window.localStorage.getItem(DATA_STORAGE_KEY)
    if (!raw) return null
    const snapshot = JSON.parse(raw)
    if (!isValidSnapshot(snapshot)) return null
    const data = {}
    for (const key of DATA_KEYS) data[key] = snapshot[key]
    return data
  } catch {
    return null
  }
}

/** 将当前业务数据写入 localStorage */
export function savePersistedState(state) {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return false
    const snapshot = { version: DATA_VERSION, savedAt: new Date().toISOString() }
    for (const key of DATA_KEYS) {
      snapshot[key] = state[key] || []
    }
    window.localStorage.setItem(DATA_STORAGE_KEY, JSON.stringify(snapshot))
    return true
  } catch {
    // 无痕模式或存储配额不足时忽略异常，页面仍可在内存中正常使用
    return false
  }
}

export function clearPersistedState() {
  try {
    window.localStorage.removeItem(DATA_STORAGE_KEY)
  } catch {
    // ignore
  }
}
