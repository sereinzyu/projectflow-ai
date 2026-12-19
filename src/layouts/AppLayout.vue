<script setup>
import { computed, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import {
  Aim,
  ArrowDown,
  Bell,
  ChatLineSquare,
  DataBoard,
  Document,
  Expand,
  Flag,
  Fold,
  FolderOpened,
  InfoFilled,
  List,
  MagicStick,
  RefreshLeft,
  Search,
  SwitchButton,
  Timer,
  Warning,
  WarningFilled,
} from '@element-plus/icons-vue'
import { CURRENT_USER, HEALTH_META } from '@/data/mock'
import { useProjectStore } from '@/stores/projectStore'
import { logoutDemo } from '@/utils/auth'
import BrandMark from '@/components/BrandMark.vue'
import ProjectDrawer from '@/components/ProjectDrawer.vue'
import SparkleIcon from '@/components/SparkleIcon.vue'

const STORAGE_KEY = 'pf-sidebar-collapsed'

const NAV_SECTIONS = [
  {
    label: '工作台',
    items: [{ label: '项目总览', path: '/', icon: DataBoard }],
  },
  {
    label: '项目协同',
    items: [
      { label: '项目管理', path: '/projects', icon: FolderOpened },
      { label: '任务管理', path: '/tasks', icon: List },
      { label: '里程碑', path: '/milestones', icon: Flag },
      { label: '会议纪要', path: '/meetings', icon: ChatLineSquare },
      { label: '周报中心', path: '/reports', icon: Document },
    ],
  },
  {
    label: '风险与智能',
    items: [
      { label: '风险管理', path: '/risks', icon: Warning },
      { label: '问题追踪', path: '/issues', icon: Aim },
      { label: 'AI 助理', path: '/ai-assistant', icon: MagicStick, badge: 'AI' },
    ],
  },
  {
    label: '关于项目',
    items: [{ label: '系统介绍', path: '/about', icon: InfoFilled }],
  },
]

const NOTIFICATION_META = {
  risk: { icon: WarningFilled, color: '#d6383e', bg: '#feefef' },
  task: { icon: Timer, color: '#c77700', bg: '#fff4e3' },
  issue: { icon: Aim, color: '#b86a00', bg: '#fff4e3' },
  milestone: { icon: Flag, color: '#2458e6', bg: '#eaf0ff' },
  report: { icon: Document, color: '#0b8a83', bg: '#e6f7f5' },
}

const route = useRoute()
const router = useRouter()
const store = useProjectStore()

const user = CURRENT_USER
const collapsed = ref(false)
const notifOpen = ref(false)
const searchText = ref('')

const unreadCount = computed(() => store.unreadCount)
const currentTitle = computed(() => route.meta.title || '项目总览')
const currentSection = computed(() => route.meta.section || '工作台')

function healthOf(project) {
  const key = store.healthMap[project.id] || 'healthy'
  return HEALTH_META[key] || HEALTH_META.healthy
}

onMounted(() => {
  let stored = null
  try {
    stored = window.localStorage.getItem(STORAGE_KEY)
  } catch {
    stored = null
  }
  collapsed.value = stored === null ? window.innerWidth < 1260 : stored === '1'
})

function toggleSidebar() {
  collapsed.value = !collapsed.value
  try {
    window.localStorage.setItem(STORAGE_KEY, collapsed.value ? '1' : '0')
  } catch {
    // 忽略隐私模式下可能出现的存储异常
  }
}

watch(
  () => route.fullPath,
  () => {
    notifOpen.value = false
  },
)

function querySearch(queryString, callback) {
  const keyword = (queryString || '').trim().toLowerCase()
  const results = store.projects
    .filter((project) => {
      if (!keyword) return true
      return [project.name, project.id, project.category, project.owner, project.department, project.description].some(
        (field) => String(field || '').toLowerCase().includes(keyword),
      )
    })
    .slice(0, 6)
    .map((project) => ({ value: project.name, project }))

  callback(results)
}

function handleSearchSelect(item) {
  if (!item?.project) return
  store.openProject(item.project.id)
  searchText.value = ''
}

function handleNotificationClick(notification) {
  store.markNotificationRead(notification.id)
  notifOpen.value = false
  if (notification.projectId) store.openProject(notification.projectId)
}

function handleMarkAllRead() {
  if (unreadCount.value === 0) return
  store.markAllNotificationsRead()
  ElMessage({
    type: 'success',
    message: '已将全部通知标为已读',
    duration: 2000,
  })
}

async function handleResetData() {
  try {
    await ElMessageBox.confirm(
      '将清除你在当前浏览器中新增、修改或删除的全部数据，并恢复到初始模拟演示数据。此操作不可撤销，是否继续？',
      '恢复初始演示数据',
      {
        type: 'warning',
        confirmButtonText: '确认恢复',
        cancelButtonText: '取消',
        confirmButtonClass: 'el-button--danger',
      },
    )
  } catch {
    return
  }
  store.resetAllData()
  notifOpen.value = false
  searchText.value = ''
  ElMessage({ type: 'success', message: '已恢复初始演示数据', duration: 2400 })
}

async function handleLogout() {
  try {
    await ElMessageBox.confirm('退出后将返回演示登录页，本地保存的数据不会被清除。', '退出演示登录', {
      type: 'info',
      confirmButtonText: '退出登录',
      cancelButtonText: '取消',
    })
  } catch {
    return
  }
  store.closeProject()
  logoutDemo()
  ElMessage({ type: 'success', message: '已退出演示登录', duration: 2000 })
  router.replace('/login')
}

function handleUserCommand(command) {
  if (command === 'reset') handleResetData()
  else if (command === 'logout') handleLogout()
}
</script>

<template>
  <div class="app-shell" :class="{ 'is-collapsed': collapsed }">
    <!-- 侧边栏 -->
    <aside class="sidebar" :class="{ 'is-collapsed': collapsed }">
      <router-link to="/" class="brand-link" aria-label="ProjectFlow AI 项目总览">
        <BrandMark :size="36" />
        <div v-if="!collapsed" class="brand-text">
          <div class="brand-name">ProjectFlow <span>AI</span></div>
          <p class="brand-sub">智能项目管理与协同平台</p>
        </div>
      </router-link>

      <div class="workspace-card" :class="{ 'is-mini': collapsed }" :title="`${user.workspace} · 演示空间`">
        <span class="workspace-card__logo">星</span>
        <div v-if="!collapsed" class="workspace-card__text">
          <strong>{{ user.workspace }}</strong>
          <span><i></i>演示空间 · 模拟数据</span>
        </div>
      </div>

      <nav class="sidebar-nav" aria-label="主导航">
        <div v-for="section in NAV_SECTIONS" :key="section.label" class="nav-section">
          <p v-if="!collapsed" class="nav-section__label">{{ section.label }}</p>
          <span v-else class="nav-section__divider" aria-hidden="true"></span>

          <router-link
            v-for="item in section.items"
            :key="item.path"
            :to="item.path"
            class="nav-item"
            :class="{ 'is-active': route.path === item.path }"
            :title="collapsed ? item.label : undefined"
          >
            <el-icon class="nav-item__icon"><component :is="item.icon" /></el-icon>
            <span v-if="!collapsed" class="nav-item__label">{{ item.label }}</span>
            <span v-if="!collapsed && item.badge" class="nav-item__badge">{{ item.badge }}</span>
          </router-link>
        </div>
      </nav>

      <div class="sidebar-bottom">
        <div v-if="!collapsed" class="demo-card">
          <div class="demo-card__title">
            <SparkleIcon />
            作品集演示项目
          </div>
          <p>页面数据均为虚构，仅用于展示产品设计与交互。</p>
          <button type="button" class="demo-card__reset" @click="handleResetData">
            <el-icon><RefreshLeft /></el-icon>
            恢复初始演示数据
          </button>
        </div>

        <div class="sidebar-user" :class="{ 'is-mini': collapsed }" :title="collapsed ? `${user.name} · ${user.role}` : undefined">
          <span class="sidebar-user__avatar">{{ user.initials }}</span>
          <div v-if="!collapsed" class="sidebar-user__text">
            <strong>{{ user.name }}</strong>
            <span>{{ user.role }} · {{ user.department }}</span>
          </div>
          <span v-if="!collapsed" class="sidebar-user__online" title="在线（模拟）"></span>
        </div>
      </div>
    </aside>

    <!-- 右侧主区域 -->
    <div class="app-main">
      <header class="topbar">
        <div class="topbar__left">
          <button
            type="button"
            class="icon-btn"
            :aria-label="collapsed ? '展开侧边栏' : '收起侧边栏'"
            :title="collapsed ? '展开侧边栏' : '收起侧边栏'"
            @click="toggleSidebar"
          >
            <el-icon><Expand v-if="collapsed" /><Fold v-else /></el-icon>
          </button>
          <nav class="breadcrumb" aria-label="面包屑导航">
            <span>{{ currentSection }}</span>
            <i>/</i>
            <strong>{{ currentTitle }}</strong>
          </nav>
        </div>

        <div class="topbar__right">
          <el-autocomplete
            v-model="searchText"
            class="global-search"
            :fetch-suggestions="querySearch"
            :trigger-on-focus="true"
            :debounce="120"
            placeholder="搜索项目、产品线或负责人"
            clearable
            popper-class="pf-search-popper"
            @select="handleSearchSelect"
          >
            <template #prefix>
              <el-icon><Search /></el-icon>
            </template>
            <template #default="{ item }">
              <div class="search-result">
                <span
                  class="search-result__icon"
                  :style="{
                    background: healthOf(item.project).soft,
                    color: healthOf(item.project).color,
                  }"
                >
                  {{ item.project.name.slice(0, 1) }}
                </span>
                <span class="search-result__body">
                  <span class="search-result__title">
                    <strong>{{ item.project.name }}</strong>
                    <em>{{ item.project.id }}</em>
                  </span>
                  <span class="search-result__meta">
                    {{ item.project.category }} · {{ item.project.department }} · {{ item.project.owner }}
                  </span>
                </span>
                <span
                  class="search-result__tag"
                  :style="{
                    color: healthOf(item.project).color,
                    background: healthOf(item.project).soft,
                  }"
                >
                  {{ healthOf(item.project).label }}
                </span>
              </div>
            </template>
          </el-autocomplete>

          <span class="demo-pill" title="本网站为求职作品集模拟演示项目">
            <i></i>
            模拟演示
          </span>

          <el-popover
            v-model:visible="notifOpen"
            placement="bottom-end"
            :width="368"
            trigger="click"
            :show-arrow="false"
            :offset="10"
            popper-class="notif-popper"
          >
            <template #reference>
              <button
                type="button"
                class="icon-btn notif-trigger"
                :class="{ 'has-unread': unreadCount > 0 }"
                aria-label="消息通知"
              >
                <el-badge :value="unreadCount" :hidden="unreadCount === 0" :max="9">
                  <el-icon><Bell /></el-icon>
                </el-badge>
              </button>
            </template>

            <div class="notif-panel">
              <div class="notif-head">
                <div>
                  <h4>消息通知</h4>
                  <p>{{ unreadCount > 0 ? `${unreadCount} 条未读提醒` : '所有提醒均已读' }}</p>
                </div>
                <span class="notif-head__badge">模拟数据</span>
              </div>

              <div class="notif-list">
                <button
                  v-for="notification in store.notifications"
                  :key="notification.id"
                  type="button"
                  class="notif-item"
                  :class="{ 'is-unread': notification.unread }"
                  @click="handleNotificationClick(notification)"
                >
                  <span
                    class="notif-item__icon"
                    :style="{
                      background: NOTIFICATION_META[notification.type].bg,
                      color: NOTIFICATION_META[notification.type].color,
                    }"
                  >
                    <el-icon><component :is="NOTIFICATION_META[notification.type].icon" /></el-icon>
                  </span>
                  <span class="notif-item__body">
                    <span class="notif-item__title">
                      <strong>{{ notification.title }}</strong>
                      <i v-if="notification.unread" aria-label="未读"></i>
                    </span>
                    <span class="notif-item__desc">{{ notification.desc }}</span>
                    <span class="notif-item__time">{{ notification.time }}</span>
                  </span>
                </button>
              </div>

              <div class="notif-foot">
                <button
                  type="button"
                  class="notif-mark"
                  :disabled="unreadCount === 0"
                  @click="handleMarkAllRead"
                >
                  {{ unreadCount === 0 ? '已全部标为已读' : '全部标为已读' }}
                </button>
              </div>
            </div>
          </el-popover>

          <span class="topbar__divider" aria-hidden="true"></span>

          <el-dropdown trigger="click" placement="bottom-end" popper-class="pf-user-popper" @command="handleUserCommand">
            <button
              type="button"
              class="topbar-user topbar-user--btn"
              :title="`${user.name} · ${user.role}（模拟账号）`"
              aria-label="账号与演示数据菜单"
            >
              <span class="topbar-user__avatar">{{ user.initials }}</span>
              <span class="topbar-user__text">
                <strong>{{ user.name }}</strong>
                <span>{{ user.role }}</span>
              </span>
              <el-icon class="topbar-user__caret"><ArrowDown /></el-icon>
            </button>
            <template #dropdown>
              <el-dropdown-menu>
                <li class="pf-user-menu__head" role="presentation">
                  <strong>{{ user.name }} · {{ user.role }}</strong>
                  <span>{{ user.workspace }} · 演示账号</span>
                </li>
                <el-dropdown-item command="reset">
                  <el-icon><RefreshLeft /></el-icon>
                  恢复初始演示数据
                </el-dropdown-item>
                <el-dropdown-item command="logout" divided>
                  <el-icon><SwitchButton /></el-icon>
                  退出演示登录
                </el-dropdown-item>
              </el-dropdown-menu>
            </template>
          </el-dropdown>
        </div>
      </header>

      <div class="app-content">
        <router-view v-slot="{ Component }">
          <transition name="page" mode="out-in">
            <component :is="Component" />
          </transition>
        </router-view>
      </div>

      <footer class="app-disclaimer">
        <span class="app-disclaimer__badge">演示声明</span>
        <p>
          ProjectFlow AI 是求职作品集模拟项目，页面中的公司、项目、人员、进度与风险数据均为虚构，仅用于展示产品设计与交互，不代表任何真实企业、产品或项目经历。
        </p>
      </footer>
    </div>

    <ProjectDrawer />
  </div>
</template>

<style scoped>
.app-shell {
  --pf-sidebar-current: var(--pf-sidebar-width);
  display: flex;
  min-height: 100vh;
  /* 侧边栏使用 sticky，此背景保证超长页面截图或回弹时左侧深色列保持连续 */
  background: linear-gradient(
    90deg,
    #0d182b 0,
    #0d182b var(--pf-sidebar-current),
    var(--pf-bg) var(--pf-sidebar-current)
  );
}

.app-shell.is-collapsed {
  --pf-sidebar-current: var(--pf-sidebar-collapsed);
}

/* ============ 侧边栏 ============ */
.sidebar {
  position: sticky;
  top: 0;
  z-index: 40;
  display: flex;
  flex-direction: column;
  width: var(--pf-sidebar-width);
  height: 100vh;
  flex: none;
  overflow: hidden;
  background:
    radial-gradient(360px 240px at 8% 0%, rgba(66, 120, 255, 0.24), transparent 64%),
    radial-gradient(280px 240px at 100% 92%, rgba(34, 165, 198, 0.11), transparent 68%),
    linear-gradient(180deg, #0e192d 0%, #0f1d35 56%, #0d182b 100%);
  border-right: 1px solid rgba(255, 255, 255, 0.04);
  transition: width 0.24s cubic-bezier(0.4, 0, 0.2, 1);
}

.sidebar::after {
  content: '';
  position: absolute;
  inset: 0;
  pointer-events: none;
  background-image:
    linear-gradient(rgba(255, 255, 255, 0.022) 1px, transparent 1px),
    linear-gradient(90deg, rgba(255, 255, 255, 0.022) 1px, transparent 1px);
  background-size: 34px 34px;
  mask-image: linear-gradient(to bottom, rgba(0, 0, 0, 0.8), transparent 46%);
}

.sidebar > * {
  position: relative;
  z-index: 1;
}

.sidebar.is-collapsed {
  width: var(--pf-sidebar-collapsed);
}

.brand-link {
  display: flex;
  align-items: center;
  gap: 10px;
  height: var(--pf-topbar-height);
  padding: 0 16px;
  flex: none;
  overflow: hidden;
}

.sidebar.is-collapsed .brand-link {
  justify-content: center;
  padding: 0;
}

.brand-text {
  min-width: 0;
  white-space: nowrap;
}

.brand-name {
  display: flex;
  align-items: center;
  gap: 5px;
  font-family: 'Inter', var(--pf-font);
  font-size: 17.5px;
  font-weight: 700;
  line-height: 1;
  letter-spacing: -0.02em;
  color: #ffffff;
}

.brand-name span {
  display: inline-flex;
  align-items: center;
  height: 18px;
  padding: 0 5px;
  border-radius: 5px;
  background: rgba(92, 148, 255, 0.2);
  border: 1px solid rgba(130, 176, 255, 0.3);
  color: #a9cdff;
  font-size: 10px;
  font-weight: 800;
  letter-spacing: 0.05em;
}

.brand-sub {
  margin-top: 6px;
  font-size: 10.5px;
  letter-spacing: 0.06em;
  color: #7f90ab;
  white-space: nowrap;
}

.workspace-card {
  display: flex;
  align-items: center;
  gap: 9px;
  margin: 4px 13px 8px;
  padding: 9px 10px;
  border-radius: 13px;
  background: rgba(255, 255, 255, 0.055);
  border: 1px solid rgba(255, 255, 255, 0.075);
  flex: none;
  overflow: hidden;
}

.workspace-card.is-mini {
  justify-content: center;
  margin: 4px auto 8px;
  padding: 8px;
  width: 44px;
}

.workspace-card__logo {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 32px;
  height: 32px;
  border-radius: 9px;
  background: linear-gradient(145deg, #3f7cff, #6846d8);
  color: #ffffff;
  font-size: 14px;
  font-weight: 700;
  flex: none;
  box-shadow: 0 4px 10px rgba(35, 74, 189, 0.34);
}

.workspace-card__text {
  display: flex;
  flex-direction: column;
  min-width: 0;
  line-height: 1.3;
  white-space: nowrap;
}

.workspace-card__text strong {
  font-size: 13px;
  font-weight: 600;
  color: #eef3fb;
  overflow: hidden;
  text-overflow: ellipsis;
}

.workspace-card__text span {
  display: flex;
  align-items: center;
  gap: 5px;
  margin-top: 3px;
  font-size: 10.5px;
  color: #8e9db7;
}

.workspace-card__text i {
  width: 5px;
  height: 5px;
  border-radius: 50%;
  background: #f5b74a;
}

.sidebar-nav {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  padding: 6px 11px 8px;
  scrollbar-width: none;
}

.sidebar-nav::-webkit-scrollbar {
  display: none;
}

.nav-section + .nav-section {
  margin-top: 11px;
}

.nav-section__label {
  padding: 0 11px 6px;
  font-size: 10.5px;
  font-weight: 600;
  letter-spacing: 0.12em;
  color: #64748f;
  white-space: nowrap;
}

.nav-section__divider {
  display: block;
  width: 24px;
  height: 1px;
  margin: 8px auto 10px;
  background: rgba(255, 255, 255, 0.1);
}

.nav-item {
  position: relative;
  display: flex;
  align-items: center;
  gap: 10px;
  height: 41px;
  padding: 0 11px;
  border-radius: 11px;
  color: var(--pf-sidebar-text);
  font-size: 13.5px;
  font-weight: 500;
  white-space: nowrap;
  transition:
    background-color 0.18s ease,
    color 0.18s ease;
}

.nav-item + .nav-item {
  margin-top: 2px;
}

.sidebar.is-collapsed .nav-item {
  justify-content: center;
  padding: 0;
}

.nav-item:hover {
  background: rgba(255, 255, 255, 0.055);
  color: #e2eaf8;
}

.nav-item.is-active {
  background: linear-gradient(90deg, rgba(66, 121, 255, 0.28) 0%, rgba(66, 121, 255, 0.1) 100%);
  color: #ffffff;
  font-weight: 600;
  box-shadow: inset 0 0 0 1px rgba(120, 164, 255, 0.16);
}

.nav-item.is-active::before {
  content: '';
  position: absolute;
  left: 0;
  top: 11px;
  bottom: 11px;
  width: 3px;
  border-radius: 0 4px 4px 0;
  background: #74a7ff;
  box-shadow: 0 0 10px rgba(116, 167, 255, 0.8);
}

.sidebar.is-collapsed .nav-item.is-active::before {
  left: -11px;
}

.nav-item__icon {
  font-size: 17px;
  flex: none;
}

.nav-item.is-active .nav-item__icon {
  color: #93bbff;
}

.nav-item__label {
  flex: 1;
  min-width: 0;
}

.nav-item__badge {
  display: inline-flex;
  align-items: center;
  height: 18px;
  padding: 0 6px;
  border-radius: 6px;
  background: linear-gradient(135deg, #4f8bff, #7a5af8);
  color: #ffffff;
  font-family: 'Inter', var(--pf-font);
  font-size: 9.5px;
  font-weight: 800;
  letter-spacing: 0.04em;
  box-shadow: 0 3px 8px rgba(65, 98, 230, 0.35);
}

.sidebar-bottom {
  flex: none;
  padding: 8px 12px 12px;
}

.demo-card {
  margin-bottom: 9px;
  padding: 11px 12px;
  border-radius: 13px;
  background: linear-gradient(145deg, rgba(70, 120, 255, 0.15), rgba(122, 90, 248, 0.08));
  border: 1px solid rgba(125, 164, 255, 0.16);
}

.demo-card__title {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 12px;
  font-weight: 600;
  color: #dfe9ff;
}

.demo-card__title :deep(.sparkle-icon) {
  font-size: 14px;
  color: #a4c3ff;
}

.demo-card p {
  margin-top: 5px;
  font-size: 11px;
  line-height: 1.6;
  color: #8d9db8;
}

.demo-card__reset {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 5px;
  width: 100%;
  height: 28px;
  margin-top: 9px;
  padding: 0 8px;
  border: 1px solid rgba(160, 190, 255, 0.24);
  border-radius: 8px;
  background: rgba(255, 255, 255, 0.06);
  color: #c4d6f7;
  font-size: 11.5px;
  font-weight: 600;
  transition:
    background-color 0.18s ease,
    color 0.18s ease;
}

.demo-card__reset:hover {
  background: rgba(255, 255, 255, 0.13);
  color: #ffffff;
}

.demo-card__reset .el-icon {
  font-size: 12px;
}

.sidebar-user {
  display: flex;
  align-items: center;
  gap: 9px;
  padding: 8px 8px;
  border-radius: 12px;
  background: rgba(255, 255, 255, 0.04);
  overflow: hidden;
}

.sidebar-user.is-mini {
  justify-content: center;
  padding: 8px 0;
  background: transparent;
}

.sidebar-user__avatar {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 32px;
  height: 32px;
  border-radius: 50%;
  background: linear-gradient(145deg, #f2c48d, #d8925a);
  color: #4a2a12;
  font-size: 13px;
  font-weight: 700;
  flex: none;
}

.sidebar-user__text {
  display: flex;
  flex: 1;
  flex-direction: column;
  min-width: 0;
  line-height: 1.3;
  white-space: nowrap;
}

.sidebar-user__text strong {
  font-size: 12.5px;
  font-weight: 600;
  color: #f0f4fb;
}

.sidebar-user__text span {
  margin-top: 2px;
  font-size: 10.5px;
  color: #8695ae;
  overflow: hidden;
  text-overflow: ellipsis;
}

.sidebar-user__online {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: #3ed598;
  box-shadow: 0 0 0 3px rgba(62, 213, 152, 0.14);
  flex: none;
}

/* ============ 主区域 ============ */
.app-main {
  display: flex;
  flex: 1;
  flex-direction: column;
  min-width: 0;
  min-height: 100vh;
  background:
    radial-gradient(980px 420px at 88% -8%, rgba(47, 107, 255, 0.085), transparent 62%),
    radial-gradient(680px 360px at 12% 2%, rgba(14, 165, 198, 0.045), transparent 62%),
    var(--pf-bg);
}

.topbar {
  position: sticky;
  top: 0;
  z-index: 30;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  height: var(--pf-topbar-height);
  padding: 0 28px;
  flex: none;
  background: rgba(255, 255, 255, 0.86);
  border-bottom: 1px solid rgba(224, 230, 240, 0.86);
  backdrop-filter: blur(16px) saturate(1.4);
}

.topbar__left {
  display: flex;
  align-items: center;
  gap: 12px;
  min-width: 0;
}

.icon-btn {
  position: relative;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 36px;
  height: 36px;
  padding: 0;
  border: 1px solid transparent;
  border-radius: 10px;
  background: transparent;
  color: var(--pf-ink-2);
  font-size: 18px;
  flex: none;
  transition:
    background-color 0.18s ease,
    color 0.18s ease,
    border-color 0.18s ease;
}

.icon-btn:hover {
  background: #f1f4f9;
  color: var(--pf-ink);
}

.breadcrumb {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 13px;
  color: var(--pf-muted);
  white-space: nowrap;
}

.breadcrumb i {
  font-style: normal;
  color: #c1cad8;
}

.breadcrumb strong {
  font-weight: 600;
  color: var(--pf-ink);
}

.topbar__right {
  display: flex;
  flex: 0 0 auto;
  align-items: center;
  gap: 10px;
  width: max-content;
}

.global-search {
  flex: 0 0 auto;
  width: 252px;
}

.global-search :deep(.el-input__wrapper) {
  height: 36px;
  padding: 0 11px;
  border-radius: 10px;
  background: #f3f5f9;
  box-shadow: 0 0 0 1px transparent inset;
}

.global-search :deep(.el-input__wrapper:hover) {
  background: #eef2f8;
  box-shadow: 0 0 0 1px transparent inset;
}

.global-search :deep(.el-input__wrapper.is-focus) {
  background: #ffffff;
  box-shadow:
    0 0 0 1px var(--pf-primary) inset,
    0 0 0 3px rgba(47, 107, 255, 0.1) !important;
}

.global-search :deep(.el-input__prefix) {
  color: var(--pf-muted);
  font-size: 15px;
}

.global-search :deep(.el-input__inner) {
  font-size: 13px;
  color: var(--pf-ink);
}

.global-search :deep(.el-input__inner::placeholder) {
  color: #8a95a9;
}

.demo-pill {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 28px;
  padding: 0 9px;
  border-radius: 999px;
  background: #fff6e8;
  border: 1px solid #f8e3c2;
  color: #9a5c05;
  font-size: 11.5px;
  font-weight: 600;
  white-space: nowrap;
  flex: none;
}

.demo-pill i {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: #e58a00;
}

.notif-trigger {
  font-size: 18px;
}

.notif-trigger.has-unread {
  background: #f5f7fb;
}

.notif-trigger :deep(.el-badge__content) {
  top: 1px;
  right: 4px;
  height: 16px;
  min-width: 16px;
  padding: 0 4px;
  border: 2px solid #ffffff;
  background: #e5484d;
  font-size: 9.5px;
  font-weight: 700;
  line-height: 12px;
}

.topbar__divider {
  width: 1px;
  height: 24px;
  margin: 0 2px;
  background: var(--pf-line);
  flex: none;
}

.topbar-user {
  display: flex;
  flex: 0 0 auto;
  align-items: center;
  gap: 8px;
}

.topbar-user--btn {
  height: 44px;
  padding: 0 6px 0 4px;
  border: 0;
  border-radius: 11px;
  background: transparent;
  font-family: inherit;
  text-align: left;
  cursor: pointer;
  transition: background-color 0.18s ease;
}

.topbar-user--btn:hover {
  background: #f4f6fb;
}

.topbar-user__caret {
  font-size: 12px;
  color: var(--pf-faint);
  flex: none;
}

.topbar-user__avatar {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 34px;
  height: 34px;
  border-radius: 50%;
  background: linear-gradient(145deg, #e9f0ff, #cfdcff);
  border: 1px solid #c7d7ff;
  color: #2250b8;
  font-size: 13px;
  font-weight: 700;
  flex: none;
}

.topbar-user__text {
  display: flex;
  flex-direction: column;
  line-height: 1.3;
  white-space: nowrap;
}

.topbar-user__text strong {
  font-size: 12.5px;
  font-weight: 600;
  color: var(--pf-ink);
}

.topbar-user__text span {
  margin-top: 1px;
  font-size: 10.5px;
  color: var(--pf-muted);
}

.app-content {
  display: flex;
  flex: 1;
  flex-direction: column;
  min-width: 0;
}

.app-disclaimer {
  display: flex;
  align-items: flex-start;
  gap: 9px;
  max-width: 1560px;
  width: calc(100% - 56px);
  margin: 8px auto 0;
  padding: 13px 0 22px;
  border-top: 1px solid rgba(221, 228, 239, 0.8);
  color: var(--pf-faint);
}

.app-disclaimer__badge {
  display: inline-flex;
  align-items: center;
  height: 21px;
  padding: 0 7px;
  border-radius: 6px;
  background: #e9edf5;
  color: #5f6c82;
  font-size: 10.5px;
  font-weight: 700;
  letter-spacing: 0.02em;
  white-space: nowrap;
  flex: none;
}

.app-disclaimer p {
  font-size: 12px;
  line-height: 1.7;
}

/* 顶部搜索下拉项 */
.search-result {
  display: flex;
  align-items: center;
  gap: 9px;
  min-width: 0;
}

.search-result__icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 32px;
  height: 32px;
  border-radius: 9px;
  font-size: 13px;
  font-weight: 700;
  flex: none;
}

.search-result__body {
  display: flex;
  flex: 1;
  flex-direction: column;
  min-width: 0;
  line-height: 1.35;
}

.search-result__title {
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
}

.search-result__title strong {
  font-size: 13px;
  font-weight: 600;
  color: var(--pf-ink);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.search-result__title em {
  font-style: normal;
  font-size: 10.5px;
  color: var(--pf-faint);
  white-space: nowrap;
}

.search-result__meta {
  margin-top: 2px;
  font-size: 11.5px;
  color: var(--pf-muted);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.search-result__tag {
  display: inline-flex;
  align-items: center;
  height: 21px;
  padding: 0 7px;
  border-radius: 6px;
  font-size: 11px;
  font-weight: 600;
  white-space: nowrap;
  flex: none;
}

/* 通知面板 */
.notif-panel {
  display: flex;
  flex-direction: column;
  max-height: 520px;
}

.notif-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
  padding: 17px 18px 13px;
  border-bottom: 1px solid var(--pf-line-soft);
}

.notif-head h4 {
  font-size: 15px;
  font-weight: 700;
  line-height: 1.4;
  color: var(--pf-ink);
}

.notif-head p {
  margin-top: 3px;
  font-size: 12px;
  color: var(--pf-muted);
}

.notif-head__badge {
  display: inline-flex;
  align-items: center;
  height: 22px;
  padding: 0 7px;
  border-radius: 6px;
  background: #f1f4f9;
  color: #64718a;
  font-size: 10.5px;
  font-weight: 600;
  white-space: nowrap;
}

.notif-list {
  max-height: 356px;
  overflow-y: auto;
  padding: 6px;
}

.notif-item {
  display: flex;
  align-items: flex-start;
  gap: 10px;
  width: 100%;
  padding: 10px 10px;
  border: 0;
  border-radius: 11px;
  background: transparent;
  text-align: left;
  transition: background-color 0.16s ease;
}

.notif-item:hover {
  background: #f6f8fc;
}

.notif-item.is-unread {
  background: #f8faff;
}

.notif-item.is-unread:hover {
  background: #f1f5ff;
}

.notif-item__icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 32px;
  height: 32px;
  border-radius: 10px;
  font-size: 15px;
  flex: none;
}

.notif-item__body {
  display: flex;
  flex: 1;
  flex-direction: column;
  min-width: 0;
}

.notif-item__title {
  display: flex;
  align-items: flex-start;
  gap: 6px;
}

.notif-item__title strong {
  flex: 1;
  font-size: 12.8px;
  font-weight: 600;
  line-height: 1.45;
  color: var(--pf-ink);
}

.notif-item.is-unread .notif-item__title strong {
  font-weight: 700;
}

.notif-item__title i {
  width: 6px;
  height: 6px;
  margin-top: 6px;
  border-radius: 50%;
  background: #2f6bff;
  flex: none;
}

.notif-item__desc {
  margin-top: 3px;
  font-size: 11.5px;
  line-height: 1.55;
  color: var(--pf-muted);
}

.notif-item__time {
  margin-top: 4px;
  font-size: 10.5px;
  color: var(--pf-faint);
}

.notif-foot {
  padding: 8px 12px 10px;
  border-top: 1px solid var(--pf-line-soft);
  text-align: center;
}

.notif-mark {
  width: 100%;
  height: 32px;
  border: 0;
  border-radius: 9px;
  background: transparent;
  color: var(--pf-primary);
  font-size: 12.5px;
  font-weight: 600;
  transition:
    background-color 0.18s ease,
    color 0.18s ease;
}

.notif-mark:hover:not(:disabled) {
  background: var(--pf-primary-soft);
}

.notif-mark:disabled {
  color: var(--pf-faint);
  cursor: default;
}

/* 响应式 */
@media (max-width: 1320px) {
  .topbar {
    padding: 0 22px;
  }

  .global-search {
    width: 208px;
  }

  .topbar-user__text {
    display: none;
  }

  .app-disclaimer {
    width: calc(100% - 44px);
  }
}

@media (max-width: 1060px) {
  .demo-pill {
    display: none;
  }

  .global-search {
    width: 178px;
  }
}

@media (max-width: 920px) {
  .topbar {
    padding: 0 16px;
  }

  .global-search {
    width: 150px;
  }

  .breadcrumb span,
  .breadcrumb i {
    display: none;
  }

  .topbar-user {
    display: none;
  }

  .topbar__divider {
    display: none;
  }
}

@media (max-height: 820px) {
  .demo-card {
    display: none;
  }
}
</style>
