<script setup>
import { computed, onBeforeUnmount, ref } from 'vue'
import { useRouter } from 'vue-router'
import {
  ArrowRight,
  CircleCheck,
  CircleCheckFilled,
  Flag,
  FolderOpened,
  List,
  MagicStick,
  Plus,
  Timer,
  TrendCharts,
  VideoPlay,
  WarningFilled,
} from '@element-plus/icons-vue'
import {
  ACTIVITY_META,
  DEMO_DATE_TEXT,
  HEALTH_META,
  PRIORITY_META,
  PROJECT_STATUS_META,
  RISK_LEVEL_META,
  RISK_STATUS_META,
} from '@/data/mock'
import { useProjectStore } from '@/stores/projectStore'
import {
  daysFromDemo,
  formatMonthDay,
  getOwnerMeta,
} from '@/utils/format'
import SparkleIcon from '@/components/SparkleIcon.vue'
import StatCard from '@/components/StatCard.vue'
import MetaTag from '@/components/MetaTag.vue'
import ProjectProgressChart from '@/components/ProjectProgressChart.vue'
import TaskStatusChart from '@/components/TaskStatusChart.vue'
import NewProjectDialog from '@/components/NewProjectDialog.vue'
import WeeklyReportDialog from '@/components/WeeklyReportDialog.vue'

const FILTERS = [
  { key: 'all', label: '全部' },
  { key: 'active', label: '进行中' },
  { key: 'attention', label: '风险关注' },
  { key: 'completed', label: '已完成' },
]

const store = useProjectStore()
const router = useRouter()

const activeFilter = ref('all')
const newProjectVisible = ref(false)
const reportVisible = ref(false)
const reportGenerating = ref(false)
let reportTimer = null

const o = computed(() => store.overview)

function shortName(name = '') {
  return String(name).split(' ')[0]
}

function healthOf(project) {
  return HEALTH_META[store.healthMap[project.id] || 'healthy'] || HEALTH_META.healthy
}

function priorityOf(project) {
  return PRIORITY_META[project.priority] || PRIORITY_META.P2
}

function statusOf(project) {
  return PROJECT_STATUS_META[project.status] || PROJECT_STATUS_META.active
}

const totalProjects = computed(() => o.value.totalProjects)
const overallTotal = computed(() => o.value.totalProjects)
const activeProjects = computed(() => o.value.activeProjects)
const completedProjects = computed(() => o.value.completedProjects)
const completedPercent = computed(() =>
  totalProjects.value ? Math.round((completedProjects.value / totalProjects.value) * 100) : 0,
)

const signalCount = computed(() => {
  const highRisk = o.value.riskStats.activeHigh
  const overdueTasks = o.value.overdueTasks
  const delayedMilestones = o.value.milestoneStats.delayed
  return highRisk + overdueTasks + delayedMilestones
})

const briefDescription = computed(() => {
  const riskyProjects = store.projects.filter((project) => store.healthMap[project.id] === 'risk')
  const highRisks = store.risks
    .filter((risk) => risk.status !== 'closed' && ['critical', 'high'].includes(risk.level))
    .sort(
      (a, b) => (RISK_LEVEL_META[b.level]?.weight || 0) - (RISK_LEVEL_META[a.level]?.weight || 0),
    )
  const delayed = store.milestones.filter((item) => item.status === 'delayed')
  const overdueTasks = store.tasks.filter((task) => task.status === 'overdue')
  const parts = []

  if (riskyProjects.length) {
    parts.push(`健康度为「风险」的项目：${riskyProjects.map((p) => shortName(p.name)).join('、')}`)
  }
  if (highRisks.length) {
    parts.push(`未关闭高风险 ${highRisks.length} 条，其中「${highRisks[0].title}」建议优先跟进`)
  }
  if (delayed.length) {
    parts.push(`延期里程碑 ${delayed.length} 个（${delayed[0].name}）`)
  }
  if (overdueTasks.length) {
    parts.push(`逾期任务 ${overdueTasks.length} 项（${overdueTasks[0].name}）`)
  }
  if (!parts.length) {
    return '当前未识别到高风险、延期里程碑或逾期任务，建议按计划推进里程碑评审与交付准备。'
  }
  return `${parts.join('；')}。`
})

const filterCounts = computed(() => {
  const projects = store.projects
  return {
    all: projects.length,
    active: projects.filter((project) => project.status === 'active').length,
    attention: projects.filter((project) => store.healthMap[project.id] !== 'healthy').length,
    completed: projects.filter((project) => project.status === 'completed').length,
  }
})

const filteredProjects = computed(() => {
  const projects = store.projects
  switch (activeFilter.value) {
    case 'active':
      return projects.filter((project) => project.status === 'active')
    case 'attention':
      return projects.filter((project) => store.healthMap[project.id] !== 'healthy')
    case 'completed':
      return projects.filter((project) => project.status === 'completed')
    default:
      return projects
  }
})

const activeFilterLabel = computed(
  () => FILTERS.find((filter) => filter.key === activeFilter.value)?.label || '全部',
)

/** 高风险项目提醒：按风险等级排序的未关闭严重 / 高风险 */
const highRiskItems = computed(() =>
  store.risks
    .filter((risk) => risk.status !== 'closed' && ['critical', 'high'].includes(risk.level))
    .sort(
      (a, b) => (RISK_LEVEL_META[b.level]?.weight || 0) - (RISK_LEVEL_META[a.level]?.weight || 0),
    )
    .map((risk) => ({
      ...risk,
      project: store.projectMap[risk.projectId],
      levelMeta: RISK_LEVEL_META[risk.level],
      statusMeta: RISK_STATUS_META[risk.status],
      dueDays: daysFromDemo(risk.dueDate),
    })),
)

/** 待处理事项：聚合逾期任务、延期里程碑、待处理风险与待复测问题 */
const pendingItems = computed(() => {
  const items = []
  for (const task of store.tasks.filter((item) => item.status === 'overdue')) {
    const project = store.projectMap[task.projectId]
    items.push({
      key: `task-${task.id}`,
      tone: 'rose',
      tag: '逾期任务',
      title: task.name,
      meta: `${task.owner} · ${shortName(project?.name || '未关联项目')}`,
      time: `原定 ${formatMonthDay(task.dueDate)}`,
      to: { path: '/tasks', query: { task: task.id } },
    })
  }
  for (const milestone of store.milestones.filter((item) => item.status === 'delayed')) {
    const project = store.projectMap[milestone.projectId]
    items.push({
      key: `milestone-${milestone.id}`,
      tone: 'amber',
      tag: '延期里程碑',
      title: milestone.name,
      meta: `${milestone.owner} · ${shortName(project?.name || '未关联项目')}`,
      time: `计划 ${formatMonthDay(milestone.planDate)}`,
      to: { path: '/milestones', query: { project: milestone.projectId } },
    })
  }
  for (const risk of store.risks.filter((item) => item.status === 'open')) {
    const project = store.projectMap[risk.projectId]
    items.push({
      key: `risk-${risk.id}`,
      tone: 'amber',
      tag: '待处理风险',
      title: risk.title,
      meta: `${risk.owner} · ${shortName(project?.name || '未关联项目')}`,
      time: `计划 ${formatMonthDay(risk.dueDate)} 前`,
      to: { path: '/risks' },
    })
  }
  for (const issue of store.issues.filter((item) => item.status === 'verifying')) {
    const project = store.projectMap[issue.projectId]
    items.push({
      key: `issue-${issue.id}`,
      tone: 'violet',
      tag: '待复测问题',
      title: issue.title,
      meta: `${issue.owner} · ${shortName(project?.name || '未关联项目')}`,
      time: `计划 ${formatMonthDay(issue.planDate)} 前`,
      to: { path: '/issues', query: { issue: issue.id } },
    })
  }
  for (const issue of store.issues.filter((item) => ['registered', 'assigned'].includes(item.status))) {
    const project = store.projectMap[issue.projectId]
    items.push({
      key: `issue-${issue.id}`,
      tone: 'blue',
      tag: issue.status === 'registered' ? '待分配问题' : '待整改问题',
      title: issue.title,
      meta: `${issue.owner} · ${shortName(project?.name || '未关联项目')}`,
      time: `计划 ${formatMonthDay(issue.planDate)} 前`,
      to: { path: '/issues', query: { issue: issue.id } },
    })
  }
  return items
})

const visiblePending = computed(() => pendingItems.value.slice(0, 5))

/** 近期里程碑：未完成里程碑按计划日期排序 */
const upcomingMilestones = computed(() =>
  store.milestones
    .filter((item) => item.status !== 'completed')
    .sort((a, b) => String(a.planDate).localeCompare(String(b.planDate)))
    .slice(0, 5)
    .map((item) => {
      const project = store.projectMap[item.projectId]
      const days = daysFromDemo(item.planDate)
      let countdown = '待定'
      if (days !== null) {
        if (days < 0) countdown = `已延期 ${Math.abs(days)} 天`
        else if (days === 0) countdown = '今天到期'
        else countdown = `${days} 天后`
      }
      return {
        ...item,
        projectName: project?.name || '未关联项目',
        month: Number(String(item.planDate).slice(5, 7)) || '--',
        day: String(item.planDate).slice(8, 10) || '--',
        countdown,
        tone: item.status === 'delayed' || (days !== null && days < 0)
          ? 'red'
          : item.status === 'in_progress'
            ? 'primary'
            : 'slate',
      }
    }),
)

const activities = computed(() => store.activities.slice(0, 7))

function activityMeta(type) {
  return ACTIVITY_META[type] || ACTIVITY_META.project
}

function activityProject(projectId) {
  if (!projectId) return ''
  const project = store.projectMap[projectId]
  return project ? shortName(project.name) : ''
}

function handleProjectCreated() {
  activeFilter.value = 'all'
}

function handleGenerateReport() {
  if (reportGenerating.value) return
  reportGenerating.value = true
  window.clearTimeout(reportTimer)
  // 模拟周报汇总耗时，实际内容由本地规则根据当前数据即时生成
  reportTimer = window.setTimeout(() => {
    reportGenerating.value = false
    reportVisible.value = true
  }, 760)
}

onBeforeUnmount(() => {
  window.clearTimeout(reportTimer)
})
</script>

<template>
  <div class="pf-page dashboard">
    <!-- 问候与页面操作 -->
    <section class="welcome">
      <div class="welcome__text">
        <p class="welcome__date">
          <span class="welcome__pulse"></span>
          {{ DEMO_DATE_TEXT }} · 第 51 周 · 数据更新于当前浏览器
        </p>
        <h1>你好，林知远</h1>
        <p class="welcome__desc">
          星云智能科技有 <strong>{{ activeProjects }}</strong> 个项目正在推进，当前有
          <strong :class="{ 'is-warn': signalCount > 0 }">{{ signalCount }} 项风险信号</strong>需要关注。
        </p>
      </div>

      <div class="welcome__actions">
        <el-button @click="router.push('/ai-assistant')">
          <el-icon><MagicStick /></el-icon>
          AI 助理
        </el-button>
        <el-button type="primary" @click="newProjectVisible = true">
          <el-icon><Plus /></el-icon>
          新建项目
        </el-button>
      </div>
    </section>

    <!-- 动态项目简报 -->
    <section class="ai-brief" aria-labelledby="ai-brief-title">
      <span class="ai-brief__orb" aria-hidden="true"></span>
      <span class="ai-brief__ring" aria-hidden="true"></span>

      <div class="ai-brief__main">
        <span class="ai-brief__mark" aria-hidden="true">
          <SparkleIcon />
        </span>
        <div class="ai-brief__content">
          <div class="ai-brief__eyebrow">
            <span class="ai-brief__tag">项目简报 · 本地规则汇总</span>
            <span class="ai-brief__time">未调用大模型 · 根据实时数据生成</span>
          </div>
          <h2 id="ai-brief-title">
            {{ signalCount > 0 ? `今日有 ${signalCount} 项风险信号值得关注` : '当前项目整体运行平稳' }}
          </h2>
          <p>{{ briefDescription }}</p>
          <p class="ai-brief__meta">
            基于 {{ o.totalProjects }} 个模拟项目 · {{ o.totalTasks }} 项任务 ·
            {{ o.totalRisks }} 条风险 · {{ o.totalIssues }} 条问题汇总
          </p>
        </div>
      </div>

      <div class="ai-brief__actions">
        <button
          type="button"
          class="ai-btn ai-btn--light"
          :disabled="reportGenerating"
          @click="handleGenerateReport"
        >
          <span v-if="reportGenerating" class="ai-btn__spinner" aria-hidden="true"></span>
          <SparkleIcon v-else />
          {{ reportGenerating ? '正在汇总数据…' : '生成项目周报' }}
        </button>
        <button type="button" class="ai-btn ai-btn--ghost" @click="router.push('/ai-assistant')">
          打开 AI 助理
          <ArrowRight />
        </button>
      </div>
    </section>

    <!-- 核心指标 -->
    <section class="kpi-grid" aria-label="核心指标">
      <StatCard
        label="项目总数"
        :value="o.totalProjects"
        suffix="个"
        :icon="FolderOpened"
        tone="blue"
        :note="`进行中 ${o.activeProjects} · 规划中 ${o.planningProjects} · 已完成 ${o.completedProjects}`"
      />
      <StatCard
        label="正在进行的项目"
        :value="o.activeProjects"
        suffix="个"
        :icon="VideoPlay"
        tone="violet"
        :note="`平均进度 ${o.avgProgress}% · 已完成 ${o.completedProjects} 个`"
      />
      <StatCard
        label="已完成项目"
        :value="o.completedProjects"
        suffix="个"
        :icon="CircleCheckFilled"
        tone="green"
        :note="`占全部项目 ${completedPercent}%`"
      />
      <StatCard
        label="逾期项目"
        :value="o.overdueProjects"
        suffix="个"
        :icon="Timer"
        tone="rose"
        :note="`涉及逾期任务 ${o.overdueTasks} 项，需尽快跟进`"
      />
      <StatCard
        label="总任务数"
        :value="o.totalTasks"
        suffix="项"
        :icon="List"
        tone="teal"
        :note="`已完成 ${o.completedTasks} 项 · 待处理 ${o.taskStats.open} 项`"
      />
      <StatCard
        label="任务完成率"
        :value="o.completionRate"
        suffix="%"
        :icon="TrendCharts"
        tone="amber"
        :note="`已完成 ${o.completedTasks} / ${o.totalTasks} 项任务`"
      />
    </section>

    <!-- 统计图表 -->
    <section class="charts-grid" aria-label="项目数据图表">
      <ProjectProgressChart />
      <TaskStatusChart />
    </section>

    <!-- 项目列表 + 风险提醒 + 待处理事项 -->
    <section class="lower-grid">
      <div class="project-card pf-card">
        <div class="project-card__head">
          <div class="project-card__title">
            <h3 class="pf-card__title">项目列表</h3>
            <p class="pf-card__subtitle">
              共 {{ overallTotal }} 个模拟项目 · 健康度由风险、逾期任务、延期里程碑与高等级问题自动推导
            </p>
          </div>

          <div class="filter-tabs" role="group" aria-label="按项目状态筛选">
            <button
              v-for="filter in FILTERS"
              :key="filter.key"
              type="button"
              class="filter-tab"
              :class="{ 'is-active': activeFilter === filter.key }"
              :aria-pressed="activeFilter === filter.key"
              @click="activeFilter = filter.key"
            >
              {{ filter.label }}
              <span>{{ filterCounts[filter.key] }}</span>
            </button>
          </div>
        </div>

        <div class="table-wrap">
          <el-table
            :data="filteredProjects"
            row-key="id"
            class="project-table"
            @row-click="store.openProject"
          >
            <el-table-column label="项目" min-width="200">
              <template #default="{ row }">
                <div class="project-cell">
                  <span
                    class="project-cell__logo"
                    :style="{
                      background: getOwnerMeta(row.owner).bg,
                      color: getOwnerMeta(row.owner).color,
                    }"
                  >
                    {{ row.name.slice(0, 1) }}
                  </span>
                  <div class="project-cell__text">
                    <div class="project-cell__name">
                      <span>{{ row.name }}</span>
                    </div>
                    <div class="project-cell__meta">
                      {{ row.id }} · {{ row.category }} · {{ priorityOf(row).label }}
                    </div>
                  </div>
                </div>
              </template>
            </el-table-column>

            <el-table-column label="负责人" width="92">
              <template #default="{ row }">
                <div class="owner-cell">
                  <span
                    class="owner-cell__avatar"
                    :style="{
                      background: getOwnerMeta(row.owner).bg,
                      color: getOwnerMeta(row.owner).color,
                    }"
                  >
                    {{ row.owner.slice(-1) }}
                  </span>
                  <span>{{ row.owner }}</span>
                </div>
              </template>
            </el-table-column>

            <el-table-column label="健康度" width="74">
              <template #default="{ row }">
                <MetaTag :meta="healthOf(row)" />
              </template>
            </el-table-column>

            <el-table-column label="进度" width="128">
              <template #default="{ row }">
                <div class="progress-cell">
                  <el-progress
                    :percentage="row.progress"
                    :stroke-width="6"
                    :show-text="false"
                    :color="healthOf(row).chartColor"
                  />
                  <strong>{{ row.progress }}%</strong>
                </div>
              </template>
            </el-table-column>

            <el-table-column label="状态" width="84">
              <template #default="{ row }">
                <MetaTag :meta="statusOf(row)" />
              </template>
            </el-table-column>

            <el-table-column label="操作" width="52" align="right">
              <template #default="{ row }">
                <button type="button" class="view-btn" @click.stop="store.openProject(row)">查看</button>
              </template>
            </el-table-column>

            <template #empty>
              <div class="table-empty">
                <span class="table-empty__icon">
                  <el-icon><FolderOpened /></el-icon>
                </span>
                <p class="table-empty__title">暂无「{{ activeFilterLabel }}」状态的项目</p>
                <p class="table-empty__desc">点击右上角「新建项目」，创建一个模拟项目。</p>
              </div>
            </template>
          </el-table>
        </div>

        <div class="project-card__foot">
          <span>{{ activeFilterLabel }} · 当前展示 {{ filteredProjects.length }} 个项目</span>
          <button type="button" class="link-btn" @click="router.push('/projects')">
            查看全部项目
            <el-icon><ArrowRight /></el-icon>
          </button>
        </div>
      </div>

      <div class="side-stack">
        <!-- 高风险项目提醒 -->
        <section class="side-card alerts-card pf-card" aria-labelledby="alerts-title">
          <div class="side-card__head">
            <div>
              <h3 id="alerts-title" class="pf-card__title">高风险项目提醒</h3>
              <p class="pf-card__subtitle">未关闭的严重 / 高风险事项</p>
            </div>
            <span class="side-card__badge is-rose">{{ highRiskItems.length }} 条</span>
          </div>

          <div v-if="highRiskItems.length" class="alert-list">
            <button
              v-for="item in highRiskItems.slice(0, 4)"
              :key="item.id"
              type="button"
              class="alert-item"
              :title="`查看项目：${item.project?.name || ''}`"
              @click="item.project && store.openProject(item.projectId)"
            >
              <span class="alert-item__top">
                <MetaTag :meta="item.levelMeta" />
                <span class="alert-item__project">{{ shortName(item.project?.name || '未关联项目') }}</span>
                <em>{{ item.statusMeta.label }}</em>
              </span>
              <strong class="alert-item__title">{{ item.title }}</strong>
              <span class="alert-item__meta">
                负责人 {{ item.owner }}
                <template v-if="item.dueDays !== null">
                  · {{ item.dueDays < 0 ? `已超出计划 ${Math.abs(item.dueDays)} 天` : `${item.dueDays} 天后到期` }}
                </template>
              </span>
            </button>
          </div>
          <div v-else class="side-empty">
            <el-icon><CircleCheck /></el-icon>
            <p>当前没有未关闭的严重或高风险事项。</p>
          </div>

          <div class="side-card__foot">
            <button type="button" class="link-btn" @click="router.push('/risks')">
              进入风险管理
              <el-icon><ArrowRight /></el-icon>
            </button>
          </div>
        </section>

        <!-- 待处理事项 -->
        <section class="side-card pending-card pf-card" aria-labelledby="pending-title">
          <div class="side-card__head">
            <div>
              <h3 id="pending-title" class="pf-card__title">待处理事项</h3>
              <p class="pf-card__subtitle">逾期任务、延期里程碑与待推进问题</p>
            </div>
            <span class="side-card__badge is-blue">{{ pendingItems.length }} 项</span>
          </div>

          <div v-if="visiblePending.length" class="pending-list">
            <button
              v-for="item in visiblePending"
              :key="item.key"
              type="button"
              class="pending-item"
              @click="router.push(item.to)"
            >
              <span class="pending-item__dot" :class="`tone-${item.tone}`"></span>
              <span class="pending-item__body">
                <span class="pending-item__top">
                  <em :class="`tone-${item.tone}`">{{ item.tag }}</em>
                  <span class="pending-item__time">{{ item.time }}</span>
                </span>
                <strong>{{ item.title }}</strong>
                <span class="pending-item__meta">{{ item.meta }}</span>
              </span>
              <el-icon class="pending-item__arrow"><ArrowRight /></el-icon>
            </button>
          </div>
          <div v-else class="side-empty">
            <el-icon><CircleCheck /></el-icon>
            <p>当前没有逾期任务、延期里程碑或待验证问题。</p>
          </div>

          <div v-if="pendingItems.length > visiblePending.length" class="side-card__foot">
            <span class="pending-more">另有 {{ pendingItems.length - visiblePending.length }} 项待处理事项，请前往对应模块查看</span>
          </div>
        </section>
      </div>
    </section>

    <!-- 最近动态 + 近期里程碑 -->
    <section class="bottom-grid">
      <div class="activity-card pf-card">
        <div class="pf-card__head">
          <div>
            <h3 class="pf-card__title">最近项目动态</h3>
            <p class="pf-card__subtitle">记录项目、任务、里程碑、风险、问题与周报的最近操作</p>
          </div>
          <span class="side-card__badge is-slate">最近 {{ activities.length }} 条</span>
        </div>

        <div v-if="activities.length" class="activity-list">
          <button
            v-for="item in activities"
            :key="item.id"
            type="button"
            class="activity-item"
            :class="{ 'is-clickable': Boolean(item.projectId) }"
            :title="item.projectId ? '查看关联项目' : undefined"
            @click="item.projectId && store.openProject(item.projectId)"
          >
            <span
              class="activity-item__type"
              :style="{
                color: activityMeta(item.type).color,
                background: activityMeta(item.type).bg,
              }"
            >
              {{ activityMeta(item.type).label }}
            </span>
            <span class="activity-item__text">{{ item.text }}</span>
            <span v-if="activityProject(item.projectId)" class="activity-item__project">
              {{ activityProject(item.projectId) }}
            </span>
            <span class="activity-item__time">{{ item.time }}</span>
          </button>
        </div>
        <div v-else class="side-empty">
          <el-icon><CircleCheck /></el-icon>
          <p>暂无项目动态。</p>
        </div>
      </div>

      <div class="milestone-card pf-card">
        <div class="pf-card__head">
          <div>
            <h3 class="pf-card__title">近期里程碑</h3>
            <p class="pf-card__subtitle">未完成的研发关键节点 · 按计划日期排序</p>
          </div>
          <button type="button" class="link-btn" @click="router.push('/milestones')">
            全部里程碑
            <el-icon><ArrowRight /></el-icon>
          </button>
        </div>

        <ul v-if="upcomingMilestones.length" class="milestone-list">
          <li v-for="item in upcomingMilestones" :key="item.id">
            <button
              type="button"
              class="milestone-item"
              :title="`查看项目：${item.projectName}`"
              @click="store.openProject(item.projectId)"
            >
              <span class="milestone-date" :class="`tone-${item.tone}`">
                <strong>{{ item.day }}</strong>
                <em>{{ item.month }}月</em>
              </span>
              <span class="milestone-main">
                <span class="milestone-main__top">
                  <strong>{{ item.name }}</strong>
                  <em :class="`tone-${item.tone}`">{{ item.countdown }}</em>
                </span>
                <span class="milestone-main__project">{{ item.stage }} · {{ item.projectName }}</span>
              </span>
            </button>
          </li>
        </ul>
        <div v-else class="side-empty">
          <el-icon><CircleCheck /></el-icon>
          <p>当前所有里程碑均已完成。</p>
        </div>
      </div>
    </section>

    <NewProjectDialog v-model="newProjectVisible" @created="handleProjectCreated" />
    <WeeklyReportDialog v-model="reportVisible" />
  </div>
</template>

<style scoped>
.dashboard {
  padding-bottom: 6px;
}

/* ============ 问候区 ============ */
.welcome {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 20px;
  margin-bottom: 18px;
}

.welcome__text {
  min-width: 0;
}

.welcome__date {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  font-size: 12.5px;
  font-weight: 600;
  letter-spacing: 0.01em;
  color: var(--pf-muted);
}

.welcome__pulse {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: var(--pf-primary);
  box-shadow: 0 0 0 4px rgba(47, 107, 255, 0.14);
}

.welcome h1 {
  margin-top: 8px;
  font-size: 27px;
  font-weight: 700;
  line-height: 1.25;
  letter-spacing: -0.025em;
  color: var(--pf-ink);
}

.welcome__desc {
  margin-top: 6px;
  font-size: 13.5px;
  line-height: 1.6;
  color: var(--pf-ink-2);
}

.welcome__desc strong {
  font-weight: 700;
  color: var(--pf-ink);
}

.welcome__desc strong.is-warn {
  color: #b86a00;
}

.welcome__actions {
  display: flex;
  align-items: center;
  gap: 8px;
  flex: none;
  padding-bottom: 2px;
}

.welcome__actions .el-button + .el-button {
  margin-left: 0;
}

.welcome__actions .el-icon {
  margin-right: 5px;
}

/* ============ AI 简报 ============ */
.ai-brief {
  position: relative;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 16px 24px;
  padding: 20px 24px;
  overflow: hidden;
  border-radius: 20px;
  color: #ffffff;
  background:
    radial-gradient(460px 220px at 82% 120%, rgba(68, 129, 255, 0.42), transparent 68%),
    linear-gradient(112deg, #0f1c39 0%, #142b5c 46%, #1a3d95 100%);
  box-shadow: 0 16px 38px rgba(17, 38, 96, 0.22);
}

.ai-brief::before {
  content: '';
  position: absolute;
  inset: 0;
  background-image:
    linear-gradient(rgba(255, 255, 255, 0.04) 1px, transparent 1px),
    linear-gradient(90deg, rgba(255, 255, 255, 0.04) 1px, transparent 1px);
  background-size: 30px 30px;
  mask-image: linear-gradient(90deg, transparent 8%, rgba(0, 0, 0, 0.8) 58%, rgba(0, 0, 0, 0.3) 100%);
  pointer-events: none;
}

.ai-brief__orb {
  position: absolute;
  top: -130px;
  right: 170px;
  width: 300px;
  height: 300px;
  border-radius: 50%;
  background: radial-gradient(circle, rgba(112, 166, 255, 0.34) 0%, rgba(112, 166, 255, 0) 68%);
  pointer-events: none;
}

.ai-brief__ring {
  position: absolute;
  top: 50%;
  right: 96px;
  width: 206px;
  height: 206px;
  margin-top: -103px;
  border: 1px solid rgba(160, 195, 255, 0.14);
  border-radius: 50%;
  pointer-events: none;
}

.ai-brief__ring::after {
  content: '';
  position: absolute;
  inset: 26px;
  border: 1px dashed rgba(160, 195, 255, 0.12);
  border-radius: 50%;
}

.ai-brief__main {
  position: relative;
  z-index: 1;
  display: flex;
  flex: 1 1 480px;
  align-items: flex-start;
  gap: 14px;
  min-width: 0;
}

.ai-brief__mark {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 44px;
  height: 44px;
  border-radius: 13px;
  background: linear-gradient(145deg, rgba(135, 181, 255, 0.3), rgba(120, 103, 255, 0.22));
  border: 1px solid rgba(163, 197, 255, 0.28);
  color: #c6dcff;
  font-size: 24px;
  flex: none;
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.16);
}

.ai-brief__content {
  min-width: 0;
}

.ai-brief__eyebrow {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
}

.ai-brief__tag {
  display: inline-flex;
  align-items: center;
  height: 22px;
  padding: 0 8px;
  border-radius: 999px;
  background: rgba(119, 167, 255, 0.2);
  border: 1px solid rgba(148, 188, 255, 0.24);
  color: #d5e5ff;
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.03em;
}

.ai-brief__time {
  font-size: 11.5px;
  color: #91a8d2;
}

.ai-brief__content h2 {
  margin-top: 8px;
  font-size: 19px;
  font-weight: 700;
  line-height: 1.4;
  letter-spacing: -0.01em;
  color: #ffffff;
}

.ai-brief__content > p {
  max-width: 760px;
  margin-top: 4px;
  font-size: 13px;
  line-height: 1.7;
  color: #c3d2ec;
}

.ai-brief__content > p.ai-brief__meta {
  margin-top: 7px;
  font-size: 11.5px;
  color: #8fa5cd;
}

.ai-brief__actions {
  position: relative;
  z-index: 1;
  display: flex;
  align-items: center;
  gap: 8px;
  flex: none;
  margin-left: auto;
}

.ai-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  height: 38px;
  padding: 0 14px;
  border: 1px solid transparent;
  border-radius: 10px;
  font-size: 13px;
  font-weight: 600;
  white-space: nowrap;
  cursor: pointer;
  transition:
    transform 0.18s ease,
    background-color 0.18s ease,
    border-color 0.18s ease,
    box-shadow 0.18s ease;
}

.ai-btn svg {
  width: 15px;
  height: 15px;
  flex: none;
}

.ai-btn--light {
  background: #ffffff;
  color: #16295c;
  box-shadow: 0 8px 20px rgba(4, 12, 32, 0.26);
}

.ai-btn--light:hover:not(:disabled) {
  transform: translateY(-1px);
  background: #f2f6ff;
  box-shadow: 0 10px 24px rgba(4, 12, 32, 0.3);
}

.ai-btn--light:disabled {
  opacity: 0.82;
  cursor: wait;
}

.ai-btn--ghost {
  background: rgba(255, 255, 255, 0.07);
  border-color: rgba(255, 255, 255, 0.2);
  color: #e7efff;
}

.ai-btn--ghost:hover {
  background: rgba(255, 255, 255, 0.13);
  border-color: rgba(255, 255, 255, 0.32);
}

.ai-btn--ghost svg {
  width: 13px;
  height: 13px;
}

.ai-btn__spinner {
  width: 14px;
  height: 14px;
  border: 2px solid rgba(22, 41, 92, 0.18);
  border-top-color: #16295c;
  border-radius: 50%;
  animation: pf-spin 0.7s linear infinite;
}

@keyframes pf-spin {
  to {
    transform: rotate(360deg);
  }
}

/* ============ KPI 网格 ============ */
.kpi-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 14px;
  margin-top: 16px;
}

/* ============ 图表网格 ============ */
.charts-grid {
  display: grid;
  grid-template-columns: minmax(0, 1.45fr) minmax(320px, 1fr);
  gap: 16px;
  margin-top: 16px;
  align-items: stretch;
}

/* ============ 下方网格 ============ */
.lower-grid {
  display: grid;
  grid-template-columns: minmax(0, 1.55fr) minmax(310px, 1fr);
  gap: 16px;
  margin-top: 16px;
  align-items: start;
}

.project-card {
  display: flex;
  flex-direction: column;
  min-width: 0;
  padding: 19px 20px 14px;
}

.project-card__head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 10px 14px;
}

.project-card__title {
  min-width: 0;
  flex: 1 1 260px;
}

.filter-tabs {
  display: inline-flex;
  align-items: center;
  gap: 2px;
  padding: 3px;
  border-radius: 10px;
  background: #f2f4f9;
  flex: none;
}

.filter-tab {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  height: 28px;
  padding: 0 8px;
  border: 0;
  border-radius: 8px;
  background: transparent;
  color: var(--pf-muted);
  font-size: 12px;
  font-weight: 600;
  white-space: nowrap;
  transition:
    background-color 0.18s ease,
    color 0.18s ease,
    box-shadow 0.18s ease;
}

.filter-tab span {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 17px;
  height: 17px;
  padding: 0 4px;
  border-radius: 999px;
  background: rgba(123, 134, 156, 0.13);
  color: inherit;
  font-family: 'Inter', var(--pf-font);
  font-size: 10.5px;
  font-weight: 700;
  line-height: 1;
}

.filter-tab:hover {
  color: var(--pf-ink-2);
}

.filter-tab.is-active {
  background: #ffffff;
  color: var(--pf-primary);
  box-shadow: 0 1px 3px rgba(16, 24, 40, 0.1);
}

.filter-tab.is-active span {
  background: var(--pf-primary-soft-2);
  color: var(--pf-primary-700);
}

.table-wrap {
  margin-top: 13px;
  border: 1px solid #edf0f6;
  border-radius: 13px;
  overflow: hidden;
  background: #ffffff;
}

.project-table {
  width: 100%;
  --el-table-border-color: transparent;
  --el-table-row-hover-bg-color: #f7f9fd;
  --el-table-header-bg-color: #f8f9fc;
  --el-table-bg-color: transparent;
  --el-table-tr-bg-color: transparent;
  background: transparent;
  font-size: 13px;
}

.project-table::before,
.project-table :deep(.el-table__inner-wrapper::before) {
  display: none;
}

.project-table :deep(.el-table__header-wrapper) {
  background: #f8f9fc;
}

.project-table :deep(th.el-table__cell) {
  height: 38px;
  padding: 0;
  background: #f8f9fc;
  border-bottom: 1px solid #edf0f6;
  color: #7b869c;
  font-size: 11.5px;
  font-weight: 600;
  letter-spacing: 0.02em;
}

.project-table :deep(.cell) {
  padding: 0 7px;
  line-height: 1.4;
}

.project-table :deep(.el-table__body td.el-table__cell) {
  padding: 8px 0;
  border-bottom: 1px solid #f1f3f8;
  background: transparent;
}

.project-table :deep(.el-table__body tr:last-child td.el-table__cell) {
  border-bottom: none;
}

.project-table :deep(.el-table__row) {
  cursor: pointer;
  transition: background-color 0.16s ease;
}

.project-table :deep(.el-table__empty-block) {
  min-height: 250px;
}

.project-cell {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
}

.project-cell__logo {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 30px;
  height: 30px;
  border-radius: 10px;
  font-size: 13px;
  font-weight: 700;
  flex: none;
}

.project-cell__text {
  display: flex;
  flex-direction: column;
  min-width: 0;
  line-height: 1.3;
}

.project-cell__name {
  display: flex;
  align-items: center;
  gap: 5px;
  min-width: 0;
}

.project-cell__name span {
  font-size: 13px;
  font-weight: 600;
  color: var(--pf-ink);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.project-cell__meta {
  margin-top: 3px;
  font-size: 11px;
  color: var(--pf-faint);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.owner-cell {
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
}

.owner-cell__avatar {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 25px;
  height: 25px;
  border-radius: 50%;
  font-size: 10px;
  font-weight: 700;
  flex: none;
}

.owner-cell > span:last-child {
  font-size: 12.5px;
  color: var(--pf-ink-2);
  white-space: nowrap;
}

.progress-cell {
  display: flex;
  align-items: center;
  gap: 7px;
  min-width: 0;
}

.progress-cell .el-progress {
  flex: 1;
  min-width: 0;
}

.progress-cell strong {
  width: 32px;
  flex: none;
  font-family: 'Inter', var(--pf-font);
  font-size: 11.5px;
  font-weight: 700;
  color: var(--pf-ink);
  text-align: right;
}

.progress-cell :deep(.el-progress-bar__outer) {
  background-color: #eef1f6;
}

.view-btn {
  padding: 4px 2px;
  border: 0;
  border-radius: 6px;
  background: transparent;
  color: var(--pf-primary);
  font-size: 12.5px;
  font-weight: 600;
  white-space: nowrap;
  transition: color 0.16s ease;
}

.view-btn:hover {
  color: var(--pf-primary-700);
  text-decoration: underline;
  text-underline-offset: 3px;
}

.table-empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 34px 16px;
  line-height: 1.5;
}

.table-empty__icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 44px;
  height: 44px;
  border-radius: 13px;
  background: #f1f4f9;
  color: #8b97ab;
  font-size: 21px;
}

.table-empty__title {
  margin-top: 10px;
  font-size: 13.5px;
  font-weight: 600;
  color: var(--pf-ink-2);
}

.table-empty__desc {
  margin-top: 4px;
  font-size: 12px;
  color: var(--pf-muted);
}

.project-card__foot {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 6px 12px;
  margin-top: auto;
  padding-top: 11px;
  font-size: 12px;
  color: var(--pf-muted);
}

.link-btn {
  display: inline-flex;
  align-items: center;
  gap: 3px;
  padding: 2px 0;
  border: 0;
  border-radius: 4px;
  background: transparent;
  color: var(--pf-primary);
  font-size: 12px;
  font-weight: 600;
  white-space: nowrap;
  cursor: pointer;
  transition: color 0.16s ease;
}

.link-btn .el-icon {
  font-size: 12px;
  transition: transform 0.18s ease;
}

.link-btn:hover {
  color: var(--pf-primary-700);
}

.link-btn:hover .el-icon {
  transform: translateX(2px);
}

/* ============ 右侧堆叠卡片 ============ */
.side-stack {
  display: flex;
  flex-direction: column;
  gap: 16px;
  min-width: 0;
}

.side-card {
  display: flex;
  flex-direction: column;
  min-width: 0;
  padding: 17px 18px 12px;
}

.side-card__head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 10px;
}

.side-card__badge {
  display: inline-flex;
  align-items: center;
  height: 23px;
  padding: 0 8px;
  border-radius: 999px;
  font-family: 'Inter', var(--pf-font);
  font-size: 11px;
  font-weight: 700;
  white-space: nowrap;
  flex: none;
}

.side-card__badge.is-rose {
  background: #feefef;
  color: #c8323a;
}

.side-card__badge.is-blue {
  background: #edf3ff;
  color: #1d5bd6;
}

.side-card__badge.is-slate {
  background: #f1f4f9;
  color: #5b667c;
}

.side-card__foot {
  margin-top: 9px;
  padding-top: 9px;
  border-top: 1px solid var(--pf-line-soft);
  text-align: right;
}

.alert-list,
.pending-list {
  display: flex;
  flex-direction: column;
  gap: 7px;
  margin-top: 11px;
}

.alert-item {
  display: flex;
  flex-direction: column;
  gap: 4px;
  width: 100%;
  padding: 10px 11px;
  border: 1px solid #f4e4e4;
  border-radius: 12px;
  background: #fffafa;
  text-align: left;
  transition:
    background-color 0.16s ease,
    border-color 0.16s ease;
}

.alert-item:hover {
  background: #fff4f4;
  border-color: #f0d0d0;
}

.alert-item__top {
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
}

.alert-item__project {
  flex: 1;
  min-width: 0;
  font-size: 11.5px;
  color: var(--pf-muted);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.alert-item__top em {
  font-size: 11px;
  font-style: normal;
  font-weight: 600;
  color: #b86a00;
  white-space: nowrap;
  flex: none;
}

.alert-item__title {
  font-size: 12.8px;
  font-weight: 600;
  line-height: 1.5;
  color: var(--pf-ink);
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

.alert-item__meta {
  font-size: 11.5px;
  color: var(--pf-muted);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.pending-item {
  display: flex;
  align-items: flex-start;
  gap: 9px;
  width: 100%;
  padding: 9px 10px;
  border: 1px solid #eef1f6;
  border-radius: 12px;
  background: #fbfcfe;
  text-align: left;
  transition:
    background-color 0.16s ease,
    border-color 0.16s ease;
}

.pending-item:hover {
  background: #f5f9ff;
  border-color: #dbe6fa;
}

.pending-item__dot {
  width: 7px;
  height: 7px;
  margin-top: 7px;
  border-radius: 50%;
  flex: none;
}

.pending-item__dot.tone-rose {
  background: #e5484d;
}

.pending-item__dot.tone-amber {
  background: #e58a00;
}

.pending-item__dot.tone-violet {
  background: #7a5af8;
}

.pending-item__dot.tone-blue {
  background: #2f6bff;
}

.pending-item__body {
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.pending-item__top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.pending-item__top em {
  display: inline-flex;
  align-items: center;
  height: 19px;
  padding: 0 6px;
  border-radius: 5px;
  font-size: 10.5px;
  font-style: normal;
  font-weight: 700;
  white-space: nowrap;
}

.pending-item__top em.tone-rose {
  background: #feefef;
  color: #c8323a;
}

.pending-item__top em.tone-amber {
  background: #fff4e3;
  color: #b86a00;
}

.pending-item__top em.tone-violet {
  background: #f0ecff;
  color: #5b3fd0;
}

.pending-item__top em.tone-blue {
  background: #edf3ff;
  color: #1d5bd6;
}

.pending-item__time {
  font-family: 'Inter', var(--pf-font);
  font-size: 10.5px;
  color: var(--pf-faint);
  white-space: nowrap;
}

.pending-item__body strong {
  font-size: 12.5px;
  font-weight: 600;
  line-height: 1.45;
  color: var(--pf-ink);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.pending-item__meta {
  font-size: 11px;
  color: var(--pf-muted);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.pending-item__arrow {
  margin-top: 14px;
  font-size: 12px;
  color: #b7c0cf;
  flex: none;
  transition:
    color 0.16s ease,
    transform 0.16s ease;
}

.pending-item:hover .pending-item__arrow {
  color: var(--pf-primary);
  transform: translateX(2px);
}

.pending-more {
  font-size: 11.5px;
  color: var(--pf-faint);
}

.side-empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 7px;
  flex: 1;
  padding: 26px 12px;
  text-align: center;
  color: #0f9964;
}

.side-empty .el-icon {
  font-size: 24px;
}

.side-empty p {
  font-size: 12px;
  line-height: 1.6;
  color: var(--pf-muted);
}

/* ============ 最近动态 + 里程碑 ============ */
.bottom-grid {
  display: grid;
  grid-template-columns: minmax(0, 1.55fr) minmax(310px, 1fr);
  gap: 16px;
  margin-top: 16px;
  align-items: stretch;
}

.activity-card,
.milestone-card {
  display: flex;
  flex-direction: column;
  min-width: 0;
  padding: 19px 20px 14px;
}

.activity-list {
  display: flex;
  flex-direction: column;
  gap: 2px;
  margin-top: 10px;
}

.activity-item {
  display: flex;
  align-items: center;
  gap: 9px;
  width: 100%;
  padding: 8px 7px;
  border: 0;
  border-radius: 10px;
  background: transparent;
  text-align: left;
  cursor: default;
  transition: background-color 0.16s ease;
}

.activity-item.is-clickable {
  cursor: pointer;
}

.activity-item.is-clickable:hover {
  background: #f6f8fc;
}

.activity-item__type {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 36px;
  height: 22px;
  border-radius: 6px;
  font-size: 10.5px;
  font-weight: 700;
  flex: none;
}

.activity-item__text {
  flex: 1;
  min-width: 0;
  font-size: 12.5px;
  line-height: 1.5;
  color: var(--pf-ink-2);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.activity-item__project {
  display: inline-flex;
  align-items: center;
  height: 21px;
  max-width: 120px;
  padding: 0 7px;
  border-radius: 6px;
  background: #f4f6fa;
  color: var(--pf-muted);
  font-size: 10.5px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  flex: none;
}

.activity-item__time {
  font-family: 'Inter', var(--pf-font);
  font-size: 11px;
  color: var(--pf-faint);
  white-space: nowrap;
  flex: none;
}

/* 里程碑列表 */
.milestone-list {
  display: flex;
  flex: 1;
  flex-direction: column;
  justify-content: space-between;
  gap: 2px;
  margin-top: 9px;
}

.milestone-list li {
  display: flex;
}

.milestone-item {
  display: flex;
  align-items: center;
  gap: 10px;
  width: 100%;
  padding: 8px 7px;
  border: 0;
  border-radius: 12px;
  background: transparent;
  text-align: left;
  cursor: pointer;
  transition: background-color 0.16s ease;
}

.milestone-item:hover {
  background: #f6f8fc;
}

.milestone-date {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  width: 48px;
  height: 44px;
  border-radius: 11px;
  flex: none;
  line-height: 1.1;
}

.milestone-date strong {
  font-family: 'Inter', 'DIN Alternate', var(--pf-font);
  font-size: 17px;
  font-weight: 700;
  letter-spacing: -0.02em;
}

.milestone-date em {
  margin-top: 3px;
  font-size: 9.5px;
  font-style: normal;
  font-weight: 600;
  white-space: nowrap;
  opacity: 0.86;
}

.milestone-date.tone-primary {
  background: #edf3ff;
  color: #2259e6;
}

.milestone-date.tone-green {
  background: #e8f8f1;
  color: #0b8a5a;
}

.milestone-date.tone-red {
  background: #feefef;
  color: #d6383e;
}

.milestone-date.tone-amber {
  background: #fff4e3;
  color: #b86a00;
}

.milestone-date.tone-slate {
  background: #f1f4f9;
  color: #5b667c;
}

.milestone-main {
  display: flex;
  flex: 1;
  flex-direction: column;
  min-width: 0;
}

.milestone-main__top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.milestone-main__top strong {
  flex: 1;
  min-width: 0;
  font-size: 12.5px;
  font-weight: 600;
  color: var(--pf-ink);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.milestone-main__top em {
  display: inline-flex;
  align-items: center;
  height: 20px;
  padding: 0 6px;
  border-radius: 6px;
  font-size: 10.5px;
  font-style: normal;
  font-weight: 600;
  white-space: nowrap;
  flex: none;
}

.milestone-main__top em.tone-primary {
  background: #edf3ff;
  color: #2259e6;
}

.milestone-main__top em.tone-red {
  background: #feefef;
  color: #d6383e;
}

.milestone-main__top em.tone-slate {
  background: #f1f4f9;
  color: #5b667c;
}

.milestone-main__project {
  margin-top: 4px;
  font-size: 11px;
  color: var(--pf-muted);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

/* ============ 响应式 ============ */
@media (max-width: 1440px) {
  .project-card,
  .activity-card,
  .milestone-card {
    padding: 17px 16px 13px;
  }

  .side-card {
    padding: 16px 15px 11px;
  }
}

@media (max-width: 1320px) {
  .charts-grid,
  .lower-grid,
  .bottom-grid {
    grid-template-columns: minmax(0, 1fr);
  }

  .side-stack {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    align-items: start;
  }
}

@media (max-width: 1120px) {
  .kpi-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .ai-brief__actions {
    margin-left: 58px;
  }
}

@media (max-width: 860px) {
  .side-stack {
    grid-template-columns: minmax(0, 1fr);
  }

  .welcome {
    flex-direction: column;
    align-items: flex-start;
    gap: 12px;
  }

  .welcome h1 {
    font-size: 24px;
  }

  .ai-brief__actions {
    margin-left: 0;
  }
}

@media (max-width: 560px) {
  .kpi-grid {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
