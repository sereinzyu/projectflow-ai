<script setup>
import { computed, nextTick, reactive, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import {
  Check,
  CircleCheckFilled,
  Flag,
  Plus,
  Search,
  VideoPlay,
  WarningFilled,
} from '@element-plus/icons-vue'
import {
  DEMO_TODAY,
  MILESTONE_STAGES,
  MILESTONE_STATUS_META,
  MILESTONE_STATUS_ORDER,
  OWNER_OPTIONS,
} from '@/data/mock'
import { useProjectStore } from '@/stores/projectStore'
import {
  formatDotDate,
  formatMonthDay,
  getDueInfo,
  getOwnerMeta,
} from '@/utils/format'
import PageHeader from '@/components/PageHeader.vue'
import StatCard from '@/components/StatCard.vue'
import MetaTag from '@/components/MetaTag.vue'

const store = useProjectStore()
const route = useRoute()

const keyword = ref('')
const projectFilter = ref('all')
const stageFilter = ref('all')
const statusFilter = ref('all')
const viewMode = ref('timeline')

const dialogVisible = ref(false)
const editingMilestone = ref(null)
const formRef = ref(null)
const formError = ref('')

const stats = computed(() => store.milestoneStats)
const milestones = computed(() => store.milestones)

const projectOptions = computed(() =>
  store.projects.map((project) => ({
    value: project.id,
    label: `${project.name}（${project.id}）`,
  })),
)

function statusOf(milestone) {
  return MILESTONE_STATUS_META[milestone.status] || MILESTONE_STATUS_META.pending
}

function projectOf(projectId) {
  return store.projectMap[projectId] || null
}

function stageIndex(stage) {
  const index = MILESTONE_STAGES.indexOf(stage)
  return index === -1 ? MILESTONE_STAGES.length : index
}

function planParts(milestone) {
  const raw = String(milestone.planDate || '')
  return {
    month: raw ? `${Number(raw.slice(5, 7))}月` : '待定',
    day: raw ? raw.slice(8, 10) : '--',
  }
}

function dueText(milestone) {
  if (milestone.status === 'completed') return '已完成'
  const info = getDueInfo(milestone.planDate, DEMO_TODAY)
  if (info.tone === 'overdue') return info.text
  return `计划 ${formatMonthDay(milestone.planDate)} · ${info.text}`
}

function dueTone(milestone) {
  if (milestone.status === 'completed') return 'done'
  if (milestone.status === 'delayed') return 'overdue'
  return getDueInfo(milestone.planDate, DEMO_TODAY).tone
}

const filteredMilestones = computed(() => {
  const kw = keyword.value.trim().toLowerCase()
  return milestones.value.filter((item) => {
    if (projectFilter.value !== 'all' && item.projectId !== projectFilter.value) return false
    if (stageFilter.value !== 'all' && item.stage !== stageFilter.value) return false
    if (statusFilter.value !== 'all' && item.status !== statusFilter.value) return false
    if (!kw) return true
    const project = projectOf(item.projectId)
    return [item.name, item.id, item.owner, item.stage, item.description, project?.name || ''].some(
      (field) => String(field || '').toLowerCase().includes(kw),
    )
  })
})

const pendingCount = computed(
  () => filteredMilestones.value.filter((item) => item.status === 'pending').length,
)

/** 时间轴分组：按项目聚合，并汇总 7 个研发阶段的推进状态 */
const timelineGroups = computed(() => {
  const bucket = new Map()
  for (const item of filteredMilestones.value) {
    const key = item.projectId || '__none__'
    if (!bucket.has(key)) bucket.set(key, [])
    bucket.get(key).push(item)
  }

  const buildGroup = (project, items) => {
    const sorted = [...items].sort(
      (a, b) =>
        String(a.planDate).localeCompare(String(b.planDate)) ||
        stageIndex(a.stage) - stageIndex(b.stage),
    )
    const stageStates = MILESTONE_STAGES.map((stage, index) => {
      const stageItems = items.filter((item) => item.stage === stage)
      let state = 'pending'
      if (stageItems.some((item) => item.status === 'delayed')) state = 'delayed'
      else if (stageItems.length && stageItems.every((item) => item.status === 'completed')) {
        state = 'completed'
      } else if (stageItems.some((item) => item.status === 'in_progress')) state = 'in_progress'
      else if (stageItems.some((item) => item.status === 'completed')) state = 'partial'
      return { stage, state, count: stageItems.length, index: index + 1 }
    }).filter((node) => node.count > 0)

    return {
      key: project?.id || '__none__',
      project,
      name: project?.name || '未关联项目的里程碑',
      items: sorted,
      stageStates,
      total: items.length,
      done: items.filter((item) => item.status === 'completed').length,
      delayed: items.filter((item) => item.status === 'delayed').length,
      inProgress: items.filter((item) => item.status === 'in_progress').length,
    }
  }

  const groups = []
  for (const project of store.projects) {
    const items = bucket.get(project.id)
    if (items?.length) groups.push(buildGroup(project, items))
  }
  if (bucket.get('__none__')?.length) groups.push(buildGroup(null, bucket.get('__none__')))
  return groups
})

const hasActiveFilter = computed(
  () =>
    Boolean(keyword.value.trim()) ||
    projectFilter.value !== 'all' ||
    stageFilter.value !== 'all' ||
    statusFilter.value !== 'all',
)

function clearFilters() {
  keyword.value = ''
  projectFilter.value = 'all'
  stageFilter.value = 'all'
  statusFilter.value = 'all'
}

function applyQuery() {
  const q = route.query
  projectFilter.value =
    typeof q.project === 'string' && store.projectMap[q.project] ? q.project : 'all'
  stageFilter.value =
    typeof q.stage === 'string' && MILESTONE_STAGES.includes(q.stage) ? q.stage : 'all'
  statusFilter.value =
    typeof q.status === 'string' && MILESTONE_STATUS_ORDER.includes(q.status) ? q.status : 'all'
  keyword.value = ''
  if (q.view === 'list' || q.view === 'timeline') viewMode.value = q.view
}

watch(() => route.query, applyQuery, { immediate: true })

function markDone(milestone) {
  const updated = store.updateMilestone(milestone.id, { status: 'completed', progress: 100 })
  if (updated) {
    ElMessage({
      type: 'success',
      message: `里程碑「${updated.name}」已标记为完成，项目进度统计已同步`,
      duration: 2400,
    })
  }
}

// ---------------- 表单 ----------------
const createInitialForm = () => ({
  name: '',
  projectId: '',
  stage: MILESTONE_STAGES[0],
  planDate: '',
  owner: '',
  status: 'pending',
  progress: 0,
  description: '',
})

const form = reactive(createInitialForm())

function validatePlanDate(_rule, value, callback) {
  if (!value) {
    callback(new Error('请选择计划日期'))
    return
  }
  callback()
}

const rules = {
  name: [
    { required: true, message: '请输入里程碑名称', trigger: 'blur' },
    { min: 2, max: 40, message: '里程碑名称长度需在 2 到 40 个字符之间', trigger: 'blur' },
  ],
  projectId: [{ required: true, message: '请选择所属项目', trigger: 'change' }],
  stage: [{ required: true, message: '请选择研发阶段', trigger: 'change' }],
  planDate: [{ validator: validatePlanDate, trigger: 'change' }],
  owner: [{ required: true, message: '请选择负责人', trigger: 'change' }],
  status: [{ required: true, message: '请选择状态', trigger: 'change' }],
  description: [
    { required: true, message: '请填写里程碑说明', trigger: 'blur' },
    { min: 5, max: 200, message: '里程碑说明长度需在 5 到 200 个字符之间', trigger: 'blur' },
  ],
}

function openCreate() {
  editingMilestone.value = null
  Object.assign(form, createInitialForm())
  if (projectFilter.value !== 'all' && store.projectMap[projectFilter.value]) {
    form.projectId = projectFilter.value
  }
  formError.value = ''
  dialogVisible.value = true
  nextTick(() => formRef.value?.clearValidate())
}

function openEdit(milestone) {
  if (!milestone) return
  editingMilestone.value = milestone
  Object.assign(form, {
    name: milestone.name || '',
    projectId: milestone.projectId || '',
    stage: MILESTONE_STAGES.includes(milestone.stage) ? milestone.stage : MILESTONE_STAGES[0],
    planDate: milestone.planDate || '',
    owner: milestone.owner || '',
    status: milestone.status || 'pending',
    progress: Number(milestone.progress) || 0,
    description: milestone.description || '',
  })
  formError.value = ''
  dialogVisible.value = true
  nextTick(() => formRef.value?.clearValidate())
}

function handleStatusChange(status) {
  if (status === 'completed') form.progress = 100
  else if (status === 'pending') form.progress = 0
  else if (form.progress >= 100) form.progress = status === 'in_progress' ? 90 : 80
}

function handleSubmit() {
  if (!formRef.value) return
  formError.value = ''
  formRef.value.validate((valid) => {
    if (!valid) return
    const payload = { ...form }
    if (editingMilestone.value) {
      const updated = store.updateMilestone(editingMilestone.value.id, payload)
      if (!updated) {
        formError.value = '未找到要更新的里程碑，可能已被删除'
        return
      }
      dialogVisible.value = false
      ElMessage({ type: 'success', message: `里程碑「${updated.name}」已更新`, duration: 2400 })
    } else {
      const created = store.addMilestone(payload)
      dialogVisible.value = false
      ElMessage({
        type: 'success',
        message: `里程碑「${created.name}」已创建，编号 ${created.id}`,
        duration: 2400,
      })
    }
  })
}

async function handleDelete(milestone) {
  if (!milestone) return
  try {
    await ElMessageBox.confirm(
      `确定删除里程碑「${milestone.name}」吗？删除后项目的阶段推进状态与首页统计会同步更新。`,
      '删除里程碑',
      { type: 'warning', confirmButtonText: '确认删除', cancelButtonText: '取消' },
    )
  } catch {
    return
  }
  const deleted = store.deleteMilestone(milestone.id)
  if (deleted) {
    ElMessage({ type: 'success', message: `已删除里程碑「${deleted.name}」`, duration: 2400 })
  }
}
</script>

<template>
  <div class="pf-page milestones-view">
    <PageHeader
      eyebrow="项目协同 · MILESTONES"
      title="里程碑管理"
      description="围绕「需求评审 → 方案设计 → 样机开发 → 整机测试 → 问题整改 → 试产验证 → 项目交付」七个阶段，跟踪各模拟项目的关键节点与延期风险。"
    >
      <template #actions>
        <el-button @click="clearFilters">重置筛选</el-button>
        <el-button type="primary" @click="openCreate">
          <el-icon><Plus /></el-icon>
          新建里程碑
        </el-button>
      </template>
    </PageHeader>

    <section class="stat-grid" aria-label="里程碑统计">
      <StatCard
        label="里程碑总数"
        :value="stats.total"
        suffix="个"
        :icon="Flag"
        tone="blue"
        :note="`覆盖 ${timelineGroups.length} 个有节点记录的项目`"
      />
      <StatCard
        label="已完成里程碑"
        :value="stats.completed"
        suffix="个"
        :icon="CircleCheckFilled"
        tone="green"
        :note="`整体完成率 ${stats.completionRate}%`"
      />
      <StatCard
        label="进行中里程碑"
        :value="stats.inProgress"
        suffix="个"
        :icon="VideoPlay"
        tone="violet"
        :note="`另有 ${stats.pending} 个里程碑尚未开始`"
      />
      <StatCard
        label="已延期里程碑"
        :value="stats.delayed"
        suffix="个"
        :icon="WarningFilled"
        tone="rose"
        :note="stats.delayed ? '延期节点会触发所属项目进入「关注」健康度' : '当前没有延期里程碑，节点推进正常'"
      />
    </section>

    <section class="pf-card toolbar-card">
      <div class="toolbar">
        <el-input
          v-model="keyword"
          class="toolbar__search"
          placeholder="搜索里程碑名称、编号、负责人"
          clearable
          :prefix-icon="Search"
        />
        <el-select v-model="projectFilter" class="toolbar__select is-wide" placeholder="所属项目">
          <el-option label="全部项目" value="all" />
          <el-option
            v-for="item in projectOptions"
            :key="item.value"
            :label="item.label"
            :value="item.value"
          />
        </el-select>
        <el-select v-model="stageFilter" class="toolbar__select" placeholder="研发阶段">
          <el-option label="全部阶段" value="all" />
          <el-option v-for="stage in MILESTONE_STAGES" :key="stage" :label="stage" :value="stage" />
        </el-select>
        <el-select v-model="statusFilter" class="toolbar__select" placeholder="状态">
          <el-option label="全部状态" value="all" />
          <el-option
            v-for="key in MILESTONE_STATUS_ORDER"
            :key="key"
            :label="MILESTONE_STATUS_META[key].label"
            :value="key"
          />
        </el-select>
        <el-button v-if="hasActiveFilter" text type="primary" @click="clearFilters">清空筛选</el-button>
        <span class="toolbar__spacer"></span>

        <div class="seg" role="group" aria-label="切换里程碑视图">
          <button
            type="button"
            class="seg__btn"
            :class="{ 'is-active': viewMode === 'timeline' }"
            :aria-pressed="viewMode === 'timeline'"
            @click="viewMode = 'timeline'"
          >
            时间轴视图
          </button>
          <button
            type="button"
            class="seg__btn"
            :class="{ 'is-active': viewMode === 'list' }"
            :aria-pressed="viewMode === 'list'"
            @click="viewMode = 'list'"
          >
            列表视图
          </button>
        </div>
        <span class="toolbar__count">共 <strong>{{ filteredMilestones.length }}</strong> 个里程碑</span>
      </div>
    </section>

    <!-- 时间轴视图 -->
    <template v-if="viewMode === 'timeline'">
      <div v-if="timelineGroups.length" class="timeline-groups">
        <article v-for="group in timelineGroups" :key="group.key" class="tl-board pf-card">
          <header class="tl-board__head">
            <div class="tl-board__heading">
              <div class="tl-board__title-row">
                <h3 class="tl-board__title">{{ group.name }}</h3>
                <span v-if="group.project" class="pf-priority tl-board__code">{{ group.project.id }}</span>
              </div>
              <p class="tl-board__meta">
                <template v-if="group.project">
                  {{ group.project.owner }} · {{ group.project.department }} ·
                </template>
                共 {{ group.total }} 个里程碑，已完成 {{ group.done }} 个，进行中 {{ group.inProgress }} 个
                <template v-if="group.delayed">，已延期 {{ group.delayed }} 个</template>
              </p>
            </div>
            <div class="tl-board__side">
              <div v-if="group.project" class="tl-board__progress">
                <span>项目进度</span>
                <div class="progress-inline">
                  <el-progress
                    :percentage="group.project.progress"
                    :stroke-width="6"
                    :show-text="false"
                    color="#2f6bff"
                  />
                  <span class="progress-inline__num">{{ group.project.progress }}%</span>
                </div>
              </div>
              <el-button
                v-if="group.project"
                text
                type="primary"
                @click="store.openProject(group.project.id)"
              >
                查看项目
              </el-button>
            </div>
          </header>

          <ol v-if="group.stageStates.length" class="stage-track" aria-label="研发阶段推进">
            <li
              v-for="node in group.stageStates"
              :key="node.stage"
              class="stage-node"
              :class="`is-${node.state}`"
            >
              <span class="stage-node__dot">
                <el-icon v-if="node.state === 'completed'"><Check /></el-icon>
                <span v-else>{{ node.index }}</span>
              </span>
              <span class="stage-node__label">{{ node.stage }}</span>
              <span class="stage-node__count">{{ node.count }} 项</span>
            </li>
          </ol>

          <ol class="timeline">
            <li
              v-for="item in group.items"
              :key="item.id"
              class="timeline__item"
              :class="`is-${item.status}`"
            >
              <div class="timeline__date" :class="`is-${item.status}`">
                <strong>{{ planParts(item).month }}</strong>
                <span>{{ planParts(item).day }}</span>
              </div>
              <div class="timeline__rail"><i></i></div>
              <div class="timeline__card">
                <div class="timeline__top">
                  <div class="timeline__title-wrap">
                    <span class="cell-code">{{ item.id }} · {{ item.stage }}</span>
                    <h4>{{ item.name }}</h4>
                  </div>
                  <MetaTag :meta="statusOf(item)" />
                </div>
                <p class="timeline__desc">{{ item.description }}</p>
                <div class="timeline__foot">
                  <span class="timeline__owner">
                    <span
                      class="owner-inline__avatar"
                      :style="{
                        background: getOwnerMeta(item.owner).bg,
                        color: getOwnerMeta(item.owner).color,
                      }"
                    >
                      {{ item.owner.slice(-1) || '?' }}
                    </span>
                    {{ item.owner }}
                  </span>
                  <div class="progress-inline timeline__progress">
                    <el-progress
                      :percentage="item.progress"
                      :stroke-width="6"
                      :show-text="false"
                      :color="statusOf(item).chartColor"
                    />
                    <span class="progress-inline__num">{{ item.progress }}%</span>
                  </div>
                  <span class="timeline__due" :class="`is-${dueTone(item)}`">
                    {{ dueText(item) }}
                  </span>
                  <div class="row-actions timeline__actions">
                    <button
                      v-if="item.status !== 'completed'"
                      type="button"
                      class="row-action"
                      @click="markDone(item)"
                    >
                      标记完成
                    </button>
                    <button type="button" class="row-action" @click="openEdit(item)">编辑</button>
                    <button type="button" class="row-action is-danger" @click="handleDelete(item)">
                      删除
                    </button>
                  </div>
                </div>
              </div>
            </li>
          </ol>
        </article>
      </div>

      <section v-else class="pf-card">
        <div class="empty-state">
          <span class="empty-state__icon">—</span>
          <p class="empty-state__title">{{ hasActiveFilter ? '没有符合条件的里程碑' : '还没有里程碑' }}</p>
          <p class="empty-state__desc">
            {{
              hasActiveFilter
                ? '建议清空或调整筛选条件，查看其他项目与阶段的关键节点。'
                : '点击「新建里程碑」，为项目规划研发阶段的关键节点。'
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
            新建里程碑
          </el-button>
        </div>
      </section>
    </template>

    <!-- 列表视图 -->
    <section v-else class="pf-card pf-table-card">
      <div class="pf-table-card__head">
        <div>
          <h3 class="pf-table-card__title">里程碑列表</h3>
          <p class="pf-table-card__sub">
            共 {{ filteredMilestones.length }} 个里程碑，其中待开始 {{ pendingCount }} 个；支持标记完成、编辑与删除
          </p>
        </div>
      </div>

      <el-table :data="filteredMilestones" row-key="id" class="pf-table">
        <el-table-column label="里程碑" min-width="210">
          <template #default="{ row }">
            <div class="cell-main">
              <span class="cell-title cell-title--clamp">{{ row.name }}</span>
              <span class="cell-meta">
                <span class="cell-code">{{ row.id }}</span>
                <em>·</em>
                <span>{{ row.stage }}</span>
              </span>
            </div>
          </template>
        </el-table-column>

        <el-table-column label="所属项目" min-width="140">
          <template #default="{ row }">
            <button
              type="button"
              class="project-link"
              :disabled="!row.projectId"
              :title="projectOf(row.projectId)?.name || '未关联项目'"
              @click="row.projectId && store.openProject(row.projectId)"
            >
              {{ projectOf(row.projectId)?.name || '未关联项目' }}
            </button>
          </template>
        </el-table-column>

        <el-table-column label="阶段" width="86">
          <template #default="{ row }">
            <span class="stage-chip">{{ row.stage }}</span>
          </template>
        </el-table-column>

        <el-table-column label="计划日期" width="112">
          <template #default="{ row }">
            <div class="cell-main">
              <span class="due-text" :class="`is-${dueTone(row)}`">{{ formatDotDate(row.planDate) }}</span>
              <span class="cell-meta">{{ dueText(row) }}</span>
            </div>
          </template>
        </el-table-column>

        <el-table-column label="负责人" width="96">
          <template #default="{ row }">
            <div class="owner-inline">
              <span
                class="owner-inline__avatar"
                :style="{
                  background: getOwnerMeta(row.owner).bg,
                  color: getOwnerMeta(row.owner).color,
                }"
              >
                {{ row.owner.slice(-1) || '?' }}
              </span>
              <span class="owner-inline__name">{{ row.owner || '待分配' }}</span>
            </div>
          </template>
        </el-table-column>

        <el-table-column label="进度" width="116">
          <template #default="{ row }">
            <div class="progress-inline">
              <el-progress
                :percentage="row.progress"
                :stroke-width="6"
                :show-text="false"
                :color="statusOf(row).chartColor"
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

        <el-table-column label="操作" width="160" align="right">
          <template #default="{ row }">
            <div class="row-actions">
              <button
                v-if="row.status !== 'completed'"
                type="button"
                class="row-action"
                @click="markDone(row)"
              >
                完成
              </button>
              <button type="button" class="row-action" @click="openEdit(row)">编辑</button>
              <button type="button" class="row-action is-danger" @click="handleDelete(row)">
                删除
              </button>
            </div>
          </template>
        </el-table-column>

        <template #empty>
          <div class="empty-state">
            <span class="empty-state__icon">—</span>
            <p class="empty-state__title">没有符合条件的里程碑</p>
            <p class="empty-state__desc">调整筛选条件，或新建一个里程碑节点。</p>
          </div>
        </template>
      </el-table>
    </section>

    <!-- 新建 / 编辑里程碑 -->
    <el-dialog
      v-model="dialogVisible"
      width="680px"
      top="6vh"
      :close-on-click-modal="false"
      append-to-body
    >
      <template #header>
        <div class="pf-dlg-head">
          <span class="pf-dlg-head__icon">
            <el-icon><Flag /></el-icon>
          </span>
          <div>
            <h3 class="pf-dlg-head__title">{{ editingMilestone ? '编辑里程碑' : '新建里程碑' }}</h3>
            <p class="pf-dlg-head__desc">
              {{
                editingMilestone
                  ? `里程碑编号 ${editingMilestone.id} · 修改后同步到阶段推进与首页统计`
                  : '选择研发阶段并设置计划日期，保存后进入对应项目的时间轴'
              }}
            </p>
          </div>
        </div>
      </template>

      <el-form
        ref="formRef"
        :model="form"
        :rules="rules"
        label-position="top"
        class="pf-form"
        @submit.prevent="handleSubmit"
      >
        <div class="form-grid">
          <el-form-item label="里程碑名称" prop="name" class="span-2">
            <el-input
              v-model="form.name"
              maxlength="40"
              show-word-limit
              clearable
              placeholder="例如：工程样机散热整改复测通过"
              autocomplete="off"
            />
          </el-form-item>

          <el-form-item label="所属项目" prop="projectId">
            <el-select v-model="form.projectId" placeholder="请选择所属项目" filterable>
              <el-option
                v-for="item in projectOptions"
                :key="item.value"
                :label="item.label"
                :value="item.value"
              />
            </el-select>
          </el-form-item>

          <el-form-item label="研发阶段" prop="stage">
            <el-select v-model="form.stage" placeholder="请选择研发阶段">
              <el-option v-for="stage in MILESTONE_STAGES" :key="stage" :label="stage" :value="stage" />
            </el-select>
          </el-form-item>

          <el-form-item label="计划日期" prop="planDate">
            <el-date-picker
              v-model="form.planDate"
              type="date"
              value-format="YYYY-MM-DD"
              format="YYYY年MM月DD日"
              placeholder="请选择计划完成日期"
            />
          </el-form-item>

          <el-form-item label="负责人" prop="owner">
            <el-select v-model="form.owner" placeholder="请选择负责人" clearable>
              <el-option
                v-for="person in OWNER_OPTIONS"
                :key="person.name"
                :label="`${person.name} · ${person.role}`"
                :value="person.name"
              />
            </el-select>
          </el-form-item>

          <el-form-item label="完成状态" prop="status">
            <el-select v-model="form.status" placeholder="请选择状态" @change="handleStatusChange">
              <el-option
                v-for="key in MILESTONE_STATUS_ORDER"
                :key="key"
                :label="MILESTONE_STATUS_META[key].label"
                :value="key"
              />
            </el-select>
          </el-form-item>

          <el-form-item label="完成进度（%）" prop="progress">
            <el-input-number
              v-model="form.progress"
              :min="0"
              :max="100"
              :step="5"
              controls-position="right"
              :disabled="form.status === 'completed' || form.status === 'pending'"
            />
          </el-form-item>

          <p class="form-hint span-2">
            阶段推进规则：同一项目某个阶段下的里程碑全部完成后，该阶段在时间轴中显示为已完成；存在延期里程碑时，阶段与项目健康度都会标记为需关注。
          </p>

          <el-form-item label="里程碑说明" prop="description" class="span-2">
            <el-input
              v-model="form.description"
              type="textarea"
              :rows="3"
              maxlength="200"
              show-word-limit
              resize="none"
              placeholder="说明该节点的评审内容、交付物或通过标准"
            />
          </el-form-item>
        </div>
        <p v-if="formError" class="form-error-text">{{ formError }}</p>
      </el-form>

      <template #footer>
        <div class="pf-dlg-footer">
          <span class="pf-dlg-footer__tip">
            {{ form.status === 'delayed' ? '延期里程碑会使所属项目健康度变为「关注」' : '数据保存在当前浏览器本地' }}
          </span>
          <div class="pf-dlg-footer__actions">
            <el-button @click="dialogVisible = false">取消</el-button>
            <el-button type="primary" @click="handleSubmit">
              {{ editingMilestone ? '保存修改' : '创建里程碑' }}
            </el-button>
          </div>
        </div>
      </template>
    </el-dialog>
  </div>
</template>

<style scoped>
.timeline-groups {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.tl-board {
  padding: 18px 20px 16px;
}

.tl-board__head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 10px 18px;
}

.tl-board__title-row {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
}

.tl-board__title {
  font-size: 16px;
  font-weight: 700;
  letter-spacing: -0.01em;
  color: var(--pf-ink);
}

.tl-board__code {
  color: var(--pf-primary);
  background: var(--pf-primary-soft);
  font-weight: 600;
}

.tl-board__meta {
  margin-top: 4px;
  font-size: 12px;
  line-height: 1.6;
  color: var(--pf-muted);
}

.tl-board__side {
  display: flex;
  align-items: center;
  gap: 14px;
  flex: none;
}

.tl-board__progress {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 12px;
  color: var(--pf-muted);
  white-space: nowrap;
}

.tl-board__progress .progress-inline {
  width: 116px;
  min-width: 0;
}

/* 七阶段推进条 */
.stage-track {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  margin: 16px 0 4px;
  padding: 12px 10px 10px;
  border-radius: 14px;
  background: #f8f9fc;
  border: 1px solid var(--pf-line-soft);
  list-style: none;
}

.stage-node {
  position: relative;
  display: flex;
  flex: 1;
  flex-direction: column;
  align-items: center;
  gap: 5px;
  min-width: 0;
  text-align: center;
  color: var(--pf-muted);
}

.stage-node::before {
  content: '';
  position: absolute;
  top: 12px;
  left: calc(-50% + 15px);
  right: calc(50% + 15px);
  height: 2px;
  border-radius: 2px;
  background: #e3e8f1;
}

.stage-node:first-child::before {
  display: none;
}

.stage-node.is-completed::before,
.stage-node.is-partial::before {
  background: #b5e2cf;
}

.stage-node.is-delayed::before {
  background: #f3c1c4;
}

.stage-node__dot {
  position: relative;
  z-index: 1;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 26px;
  height: 26px;
  border-radius: 50%;
  background: #ffffff;
  border: 2px solid #d8dfeb;
  color: var(--pf-faint);
  font-family: 'Inter', var(--pf-font);
  font-size: 11px;
  font-weight: 700;
}

.stage-node.is-completed .stage-node__dot {
  border-color: #12a56b;
  background: #12a56b;
  color: #ffffff;
}

.stage-node.is-partial .stage-node__dot {
  border-color: #12a56b;
  color: #0b8a5a;
  background: #e8f8f1;
}

.stage-node.is-in_progress .stage-node__dot {
  border-color: #2f6bff;
  color: #2458e6;
  background: #eef3ff;
  box-shadow: 0 0 0 3px rgba(47, 107, 255, 0.12);
}

.stage-node.is-delayed .stage-node__dot {
  border-color: #e5484d;
  color: #c8323a;
  background: #fef0ef;
  box-shadow: 0 0 0 3px rgba(229, 72, 77, 0.12);
}

.stage-node__label {
  font-size: 11.5px;
  font-weight: 600;
  line-height: 1.3;
  color: var(--pf-ink-2);
  white-space: nowrap;
}

.stage-node.is-pending .stage-node__label {
  color: var(--pf-faint);
}

.stage-node.is-delayed .stage-node__label {
  color: #c8323a;
}

.stage-node__count {
  font-size: 10.5px;
  color: var(--pf-faint);
  white-space: nowrap;
}

/* 纵向时间轴 */
.timeline {
  margin-top: 12px;
  list-style: none;
}

.timeline__item {
  display: grid;
  grid-template-columns: 50px 22px minmax(0, 1fr);
  gap: 0 6px;
}

.timeline__date {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  padding-top: 13px;
  line-height: 1.25;
}

.timeline__date strong {
  font-family: 'Inter', var(--pf-font);
  font-size: 13px;
  font-weight: 700;
  color: var(--pf-ink);
}

.timeline__date span {
  font-family: 'Inter', var(--pf-font);
  font-size: 19px;
  font-weight: 700;
  letter-spacing: -0.02em;
  color: var(--pf-ink-2);
}

.timeline__date.is-delayed strong,
.timeline__date.is-delayed span {
  color: #c8323a;
}

.timeline__date.is-completed span {
  color: #0b8a5a;
}

.timeline__rail {
  position: relative;
  display: flex;
  justify-content: center;
}

.timeline__rail::before {
  content: '';
  position: absolute;
  top: 0;
  bottom: 0;
  width: 2px;
  background: #edf0f6;
}

.timeline__item:first-child .timeline__rail::before {
  top: 18px;
}

.timeline__item:last-child .timeline__rail::before {
  bottom: calc(100% - 18px);
}

.timeline__rail i {
  position: relative;
  z-index: 1;
  width: 10px;
  height: 10px;
  margin-top: 18px;
  border-radius: 50%;
  background: #b7c1d1;
  box-shadow: 0 0 0 3px #f4f6fb;
}

.timeline__item.is-completed .timeline__rail i {
  background: #12a56b;
}

.timeline__item.is-in_progress .timeline__rail i {
  background: #2f6bff;
  box-shadow: 0 0 0 3px #e3ecff;
}

.timeline__item.is-delayed .timeline__rail i {
  background: #e5484d;
  box-shadow: 0 0 0 3px #fde8e8;
}

.timeline__card {
  min-width: 0;
  margin: 8px 0 4px 4px;
  padding: 12px 14px;
  border: 1px solid var(--pf-line);
  border-radius: 14px;
  background: #ffffff;
  transition:
    border-color 0.18s ease,
    box-shadow 0.18s ease;
}

.timeline__card:hover {
  border-color: #cfdcf3;
  box-shadow: 0 6px 18px rgba(31, 61, 130, 0.06);
}

.timeline__item.is-delayed .timeline__card {
  border-color: #f6d3d5;
  background: #fffbfb;
}

.timeline__top {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 10px;
}

.timeline__title-wrap {
  min-width: 0;
}

.timeline__title-wrap h4 {
  margin-top: 2px;
  font-size: 14px;
  font-weight: 700;
  line-height: 1.45;
  color: var(--pf-ink);
}

.timeline__desc {
  margin-top: 6px;
  font-size: 12.5px;
  line-height: 1.7;
  color: var(--pf-muted);
}

.timeline__foot {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px 14px;
  margin-top: 10px;
  padding-top: 10px;
  border-top: 1px dashed #e9edf4;
}

.timeline__owner {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 12.5px;
  color: var(--pf-ink-2);
  white-space: nowrap;
}

.timeline__owner .owner-inline__avatar {
  width: 22px;
  height: 22px;
  font-size: 10px;
}

.timeline__progress {
  width: 112px;
  min-width: 0;
}

.timeline__due {
  font-size: 12px;
  color: var(--pf-muted);
  white-space: nowrap;
}

.timeline__due.is-overdue {
  color: #c8323a;
  font-weight: 600;
}

.timeline__due.is-soon {
  color: #b86a00;
  font-weight: 600;
}

.timeline__due.is-done {
  color: #0b8a5a;
}

.timeline__actions {
  margin-left: auto;
}

.stage-chip {
  display: inline-flex;
  align-items: center;
  height: 22px;
  padding: 0 8px;
  border-radius: 6px;
  background: #f2f4f9;
  color: var(--pf-ink-2);
  font-size: 11.5px;
  font-weight: 600;
  white-space: nowrap;
}

.due-text.is-done {
  color: var(--pf-ink-2);
}

.empty-state__action {
  margin-top: 14px;
}

@media (max-width: 1180px) {
  .stage-node__count {
    display: none;
  }
}

@media (max-width: 760px) {
  .timeline__item {
    grid-template-columns: 42px 18px minmax(0, 1fr);
  }

  .stage-track {
    overflow-x: auto;
  }

  .stage-node {
    min-width: 66px;
  }
}
</style>
