import { createRouter, createWebHashHistory } from 'vue-router'
import { isDemoAuthed } from '@/utils/auth'

const routes = [
  {
    path: '/login',
    name: 'login',
    component: () => import('@/views/LoginView.vue'),
    meta: { public: true, standalone: true, title: '演示登录' },
  },
  {
    path: '/',
    name: 'dashboard',
    component: () => import('@/views/DashboardView.vue'),
    meta: { section: '工作台', title: '项目总览', moduleKey: 'dashboard' },
  },
  {
    path: '/projects',
    name: 'projects',
    component: () => import('@/views/ProjectsView.vue'),
    meta: { section: '项目协同', title: '项目管理', moduleKey: 'projects' },
  },
  {
    path: '/tasks',
    name: 'tasks',
    component: () => import('@/views/TasksView.vue'),
    meta: { section: '项目协同', title: '任务管理', moduleKey: 'tasks' },
  },
  {
    path: '/milestones',
    name: 'milestones',
    component: () => import('@/views/MilestonesView.vue'),
    meta: { section: '项目协同', title: '里程碑', moduleKey: 'milestones' },
  },
  {
    path: '/risks',
    name: 'risks',
    component: () => import('@/views/RisksView.vue'),
    meta: { section: '风险与智能', title: '风险管理', moduleKey: 'risks' },
  },
  {
    path: '/issues',
    name: 'issues',
    component: () => import('@/views/IssuesView.vue'),
    meta: { section: '风险与智能', title: '问题追踪', moduleKey: 'issues' },
  },
  {
    path: '/meetings',
    name: 'meetings',
    component: () => import('@/views/MeetingsView.vue'),
    meta: { section: '项目协同', title: '会议纪要', moduleKey: 'meetings' },
  },
  {
    path: '/ai-assistant',
    name: 'ai-assistant',
    component: () => import('@/views/AiAssistantView.vue'),
    meta: { section: '风险与智能', title: 'AI 助理', moduleKey: 'ai' },
  },
  {
    path: '/reports',
    name: 'reports',
    component: () => import('@/views/ReportsView.vue'),
    meta: { section: '项目协同', title: '周报中心', moduleKey: 'reports' },
  },
  {
    path: '/about',
    name: 'about',
    component: () => import('@/views/AboutView.vue'),
    meta: { section: '关于项目', title: '系统介绍', moduleKey: 'about' },
  },
  {
    path: '/:pathMatch(.*)*',
    redirect: '/',
  },
]

// 使用 hash 路由：构建产物可直接部署到任意静态托管环境或本地打开预览，无需服务端回退配置。
const router = createRouter({
  history: createWebHashHistory(),
  routes,
  scrollBehavior() {
    return { top: 0, behavior: 'auto' }
  },
})

router.beforeEach((to) => {
  const authed = isDemoAuthed()
  if (to.meta.public) {
    if (to.path === '/login' && authed) return '/'
    return true
  }
  if (!authed) {
    return {
      path: '/login',
      query: to.fullPath && to.fullPath !== '/' ? { redirect: to.fullPath } : {},
    }
  }
  return true
})

router.afterEach((to) => {
  document.title = `${to.meta.title || '项目总览'} · ProjectFlow AI`
})

export default router
