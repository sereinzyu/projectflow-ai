<script setup>
import { computed, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import {
  CircleCheckFilled,
  FolderOpened,
  Plus,
  Search,
  VideoPlay,
  WarningFilled,
} from '@element-plus/icons-vue'
import {
  DEMO_TODAY,
  HEALTH_META,
  OWNER_OPTIONS,
  PRIORITY_META,
  PRIORITY_ORDER,
  PROJECT_STATUS_META,
  PROJECT_STATUS_ORDER,
} from '@/data/mock'
import { useProjectStore } from '@/stores/projectStore'
import { formatDotDate, getOwnerMeta } from '@/utils/format'
import PageHeader from '@/components/PageHeader.vue'
import StatCard from '@/components/StatCard.vue'
import MetaTag from '@/components/MetaTag.vue'
import NewProjectDialog from '@/components/NewProjectDialog.vue'

const store = useProjectStore()
const route = useRoute()
const router = useRouter()

const keyword = ref('')
const ownerFilter = ref('all')
const statusFilter = ref('all')
const priorityFilter = ref('all')

const dialogVisible = ref(false)
const editingProject = ref(null)

const stats = computed(() => store.projectStats)
const healthCounts = computed(() => stats.value.healthCounts)
const attentionCount = computed(() => healthCounts.value.watch + healthCounts.value.risk)
const completedPercent = computed(() =>
  stats.value.totalProjects
    ? Math.round((stats.value.completedProjects / stats.value.totalProjects) * 100)
    : 0,
)

function statusOf(project) {
  return PROJECT_STATUS_META[project.status] || PROJECT_STATUS_META.planning
}

function priorityOf(project) {
  return PRIORITY_META[project.priority] || PRIORITY_META.P2
}

function healthOf(projectId) {
  return HEALTH_META[store.healthMap[projectId] || 'healthy'] || HEALTH_META.healthy
}

function endText(project) {
  if (!project.endDate) return '未设置'
  if (project.status !== 'completed' && project.endDate < DEMO_TODAY) {
    return `${formatDotDate(project.endDate)}（已超期）`
  }
  return formatDotDate(project.endDate)
}

const filteredProjects = computed(() => {
  const kw = keyword.value.trim().toLowerCase()
  return store.projects.filter((project) => {
    if (ownerFilter.value !== 'all' && project.owner !== ownerFilter.value) return false
    if (statusFilter.value !== 'all' && project.status !== statusFilter.value) return false
    if (priorityFilter.value !== 'all' && project.priority !== priorityFilter.value) return false
    if (!kw) return true
    return [
      project.name,
      project.id,
      project.category,
      project.owner,
      project.department,
      project.description,
    ].some((field) => String(field || '').toLowerCase().includes(kw))
  })
})

const hasActiveFilter = computed(
  () =>
    Boolean(keyword.value.trim()) ||
    ownerFilter.value !== 'all' ||
    statusFilter.value !== 'all' ||
    priorityFilter.value !== 'all',
)

function clearFilters() {
  keyword.value = ''
  ownerFilter.value = 'all'
  statusFilter.value = 'all'
  priorityFilter.value = 'all'
}

function applyQuery() {
  const q = route.query
  if (typeof q.status === 'string' && PROJECT_STATUS_ORDER.includes(q.status)) {
    statusFilter.value = q.status
  }
  if (typeof q.keyword === 'string') keyword.value = q.keyword
}

watch(() => route.query, applyQuery, { immediate: true })

function openCreate() {
  editingProject.value = null
  dialogVisible.value = true
}

function openEdit(row) {
  editingProject.value = row
  dialogVisible.value = true
}

function handleDialogClosed() {
  editingProject.value = null
}

async function handleDelete(row) {
  const counts = {
    tasks: store.tasks.filter((item) => item.projectId === row.id).length,
    milestones: store.milestones.filter((item) => item.projectId === row.id).length,
    risks: store.risks.filter((item) => item.projectId === row.id).length,
    issues: store.issues.filter((item) => item.projectId === row.id).length,
    meetings: store.meetings.filter((item) => item.projectId === row.id).length,
    reports: store.reports.filter((item) => item.projectId === row.id).length,
  }
  const linkedTotal = counts.tasks + counts.milestones + counts.risks + counts.issues
  const detail = linkedTotal
    ? `将同时清理关联的 ${counts.tasks} 项任务、${counts.milestones} 个里程碑、${counts.risks} 条风险、${counts.issues} 条问题`
    : '当前没有关联的任务、里程碑、风险或问题'
  const keepText =
    counts.meetings || counts.reports
      ? `；${counts.meetings} 份会议纪要与 ${counts.reports} 份周报会保留并解除项目关联`
      : ''
  try {
    await ElMessageBox.confirm(
      `确定删除项目「${row.name}」吗？${detail}${keepText}。此操作不可撤销。`,
      '删除项目',
      {
        type: 'warning',
        confirmButtonText: '确认删除',
        cancelButtonText: '取消',
        distinguishCancelAndClose: true,
      },
    )
  } catch {
    return
  }
  const result = store.deleteProject(row.id)
  if (result) {
    ElMessage({
      type: 'success',
      message: `已删除项目「${result.project.name}」及其关联数据`,
      duration: 2600,
      showClose: true,
    })
  } else {
    ElMessage({ type: 'warning', message: '该项目已不存在，可能已被删除', duration: 2400 })
  }
}
</script>

<template>
  <div class="pf-page projects-view">
    <PageHeader
      eyebrow="项目协同 · PORTFOLIO"
      title="项目管理"
      description="集中管理星云智能科技的模拟研发项目：查看负责人、进度、优先级与健康度，支持新建、编辑、删除与关联数据清理。"
    >
      <template #actions>
        <el-button @click="router.push('/')">返回总览</el-button>
        <el-button type="primary" @click="openCreate">
          <el-icon><Plus /></el-icon>
          新建项目
        </el-button>
      </template>
    </PageHeader>

    <section class="stat-grid" aria-label="项目统计">
      <StatCard
        label="项目总数"
        :value="stats.totalProjects"
        suffix="个"
        :icon="FolderOpened"
        tone="blue"
        :note="`进行中 ${stats.activeProjects} · 规划中 ${stats.planningProjects} · 已完成 ${stats.completedProjects}`"
      />
      <StatCard
        label="进行中项目"
        :value="stats.activeProjects"
        suffix="个"
        :icon="VideoPlay"
        tone="violet"
        :note="`全部项目平均进度 ${stats.avgProgress}%`"
      />
      <StatCard
        label="需关注项目"
        :value="attentionCount"
        suffix="个"
        :icon="WarningFilled"
        tone="rose"
        :note="`风险 ${healthCounts.risk} 个 · 关注 ${healthCounts.watch} 个 · 健康 ${healthCounts.healthy} 个`"
      />
      <StatCard
        label="已完成项目"
        :value="stats.completedProjects"
        suffix="个"
        :icon="CircleCheckFilled"
        tone="green"
        :note="`占全部项目 ${completedPercent}%`"
      />
    </section>

    <section class="pf-card toolbar-card">
      <div class="toolbar">
        <el-input
          v-model="keyword"
          class="toolbar__search"
          placeholder="搜索项目名称、编号、负责人或描述"
          clearable
          :prefix-icon="Search"
        />
        <el-select v-model="ownerFilter" class="toolbar__select" placeholder="负责人">
          <el-option label="全部负责人" value="all" />
          <el-option
            v-for="person in OWNER_OPTIONS"
            :key="person.name"
            :label="`${person.name} · ${person.role}`"
            :value="person.name"
          />
        </el-select>
        <el-select v-model="statusFilter" class="toolbar__select" placeholder="项目状态">
          <el-option label="全部状态" value="all" />
          <el-option
            v-for="key in PROJECT_STATUS_ORDER"
            :key="key"
            :label="PROJECT_STATUS_META[key].label"
            :value="key"
          />
        </el-select>
        <el-select v-model="priorityFilter" class="toolbar__select" placeholder="优先级">
          <el-option label="全部优先级" value="all" />
          <el-option
            v-for="key in PRIORITY_ORDER"
            :key="key"
            :label="PRIORITY_META[key].label"
            :value="key"
          />
        </el-select>
        <el-button v-if="hasActiveFilter" text type="primary" @click="clearFilters">清空筛选</el-button>
        <span class="toolbar__spacer"></span>
        <span class="toolbar__count">
          共 <strong>{{ filteredProjects.length }}</strong> 个项目
          <template v-if="hasActiveFilter">（全部 {{ stats.totalProjects }} 个）</template>
        </span>
      </div>
    </section>

    <section class="pf-card pf-table-card">
      <div class="pf-table-card__head">
        <div>
          <h3 class="pf-table-card__title">项目列表</h3>
          <p class="pf-table-card__sub">
            点击任意行可打开项目详情抽屉；健康度由未关闭风险、逾期任务、延期里程碑与高等级问题自动推导
          </p>
        </div>
      </div>

      <el-table
        :data="filteredProjects"
        row-key="id"
        class="pf-table is-clickable"
        @row-click="(row) => store.openProject(row.id)"
      >
        <el-table-column label="项目" min-width="220">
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
                <span class="cell-title cell-title--clamp">{{ row.name }}</span>
                <span class="cell-meta">
                  <span class="cell-code">{{ row.id }}</span>
                  <em>·</em>
                  <span>{{ row.category }}</span>
                </span>
              </div>
            </div>
          </template>
        </el-table-column>

        <el-table-column label="负责人" width="122">
          <template #default="{ row }">
            <div class="owner-inline">
              <span
                class="owner-inline__avatar"
                :style="{
                  background: getOwnerMeta(row.owner).bg,
                  color: getOwnerMeta(row.owner).color,
                }"
              >
                {{ getOwnerMeta(row.owner).name.slice(-1) }}
              </span>
              <div class="owner-inline__text">
                <span class="owner-inline__name">{{ row.owner }}</span>
                <small>{{ row.department }}</small>
              </div>
            </div>
          </template>
        </el-table-column>

        <el-table-column label="优先级" width="74">
          <template #default="{ row }">
            <span
              class="pf-priority"
              :style="{
                color: priorityOf(row).color,
                background: priorityOf(row).bg,
              }"
            >
              {{ priorityOf(row).short }}
            </span>
          </template>
        </el-table-column>

        <el-table-column label="进度" width="128">
          <template #default="{ row }">
            <div class="progress-inline">
              <el-progress
                :percentage="row.progress"
                :stroke-width="6"
                :show-text="false"
                :color="healthOf(row.id).chartColor"
              />
              <span class="progress-inline__num">{{ row.progress }}%</span>
            </div>
          </template>
        </el-table-column>

        <el-table-column label="状态" width="88">
          <template #default="{ row }">
            <MetaTag :meta="statusOf(row)" />
          </template>
        </el-table-column>

        <el-table-column label="健康度" width="84">
          <template #default="{ row }">
            <MetaTag :meta="healthOf(row.id)" />
          </template>
        </el-table-column>

        <el-table-column label="计划周期" width="140">
          <template #default="{ row }">
            <div class="cell-main">
              <span class="due-text">{{ formatDotDate(row.startDate) }}</span>
              <span class="cell-meta">至 {{ endText(row) }}</span>
            </div>
          </template>
        </el-table-column>

        <el-table-column label="操作" width="136" align="right">
          <template #default="{ row }">
            <div class="row-actions">
              <button type="button" class="row-action" @click.stop="store.openProject(row.id)">查看</button>
              <button type="button" class="row-action" @click.stop="openEdit(row)">编辑</button>
              <button type="button" class="row-action is-danger" @click.stop="handleDelete(row)">
                删除
              </button>
            </div>
          </template>
        </el-table-column>

        <template #empty>
          <div class="empty-state">
            <span class="empty-state__icon">—</span>
            <p class="empty-state__title">{{ hasActiveFilter ? '没有符合条件的项目' : '还没有项目' }}</p>
            <p class="empty-state__desc">
              {{
                hasActiveFilter
                  ? '尝试调整关键词或清空筛选条件，查看全部模拟项目。'
                  : '点击右上角「新建项目」创建第一个模拟项目，或恢复初始演示数据。'
              }}
            </p>
            <el-button
              v-if="hasActiveFilter"
              class="empty-state__action"
              type="primary"
              plain
              @click="clearFilters"
            >
              清空筛选
            </el-button>
            <el-button v-else class="empty-state__action" type="primary" plain @click="openCreate">
              新建项目
            </el-button>
          </div>
        </template>
      </el-table>
    </section>

    <NewProjectDialog
      v-model="dialogVisible"
      :project="editingProject"
      @saved="handleDialogClosed"
    />
  </div>
</template>

<style scoped>
.owner-inline__text {
  display: flex;
  flex-direction: column;
  gap: 1px;
  min-width: 0;
  line-height: 1.35;
}

.owner-inline__text small {
  font-size: 11px;
  color: var(--pf-faint);
  white-space: nowrap;
}

.empty-state__action {
  margin-top: 14px;
}
</style>
