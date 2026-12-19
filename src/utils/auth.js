/**
 * 演示登录状态（无真实注册与鉴权，仅用于作品集演示入口）。
 * 账号、密码与身份均为模拟信息，不连接任何服务端。
 */
const AUTH_KEY = 'projectflow-ai:demo-auth'

export function isDemoAuthed() {
  try {
    return window.localStorage.getItem(AUTH_KEY) === '1'
  } catch {
    return false
  }
}

export function loginDemo() {
  try {
    window.localStorage.setItem(AUTH_KEY, '1')
  } catch {
    // ignore
  }
}

export function logoutDemo() {
  try {
    window.localStorage.removeItem(AUTH_KEY)
  } catch {
    // ignore
  }
}
