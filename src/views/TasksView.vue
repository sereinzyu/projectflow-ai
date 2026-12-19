<script setup>
import { computed, nextTick, reactive, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import {
  ArrowDown,
  Close,
  Delete,
  EditPen,
  List,
  Plus,
  Search,
  Timer,
  TrendCharts,
  VideoPlay,
} from '@element-plus/icons-vue'
import {
  DEMO_TODAY,
  DEPARTMENTS,
  OWNER_OPTIONS,
  PRIORITY_META,
  PRIORITY_ORDER,
  TASK_STATUS_META,
  TASK_STATUS_ORDER,
} from '@/data/mock'
import { useProjectStore } from '@/stores/projectStore'
import {
  formatDotDate,
  formatMonthDay,
  getDepartmentByOwner,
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
const statusFilter = ref('all')
const ownerFilter = ref('all')
const priorityFilter = ref('all')

const activeTaskId = ref(null)
const detailVisible = ref(false)

const dialogVisible = ref(false)
const editingTask = ref(null)
const formRef = ref(null)
const formError = ref('')

const STATUS_FLOW = {
  todo: [{ label: '开始任务', status: 'in_progress', type: 'primary' }],
  in_progress: [{ label: '提交验收', status: 'review', type: 'primary' }],
  review: [
    { label: '验收通过', status: 'done', type: 'success' },
    { label: '退回整改', status: 'in_progress', type: 'default' },
  ],
  overdue: [
    { label: '重新开始', status: 'in_progress', type: 'primary' },
    { label: '标记完成', status: 'done', type: 'success' },
  ],
  done: [{ label: '重新打开', status: 'in_progress', type: 'default' }],
}

const stats = computed(() => store.taskStats)
const tasks = computed(() => store.tasks)
const overview = computed(() => store.overview)

const projectOptions = computed(() =>
  store.projects.map((project) => ({
    value: project.id,
    label: `${project.name}（${project.id}）`,
  })),
)

function statusOf(task) {
  return TASK_STATUS_META[task.status] || TASK_STATUS_META.todo
}

function priorityOf(task) {
  return PRIORITY_META[task.priority] || PRIORITY_META.P2
}

function projectOf(taskId) {
  return store.projectMap[taskId] || null
}

function dueMeta(task) {
  if (!task.dueDate) return { text: '未设置', tone: 'normal' }
  if (task.status === 'done') return { text: '已完成', tone: 'normal' }
  return getDueInfo(task.dueDate)
}

function dueClass(task) {
  const { tone } = dueMeta(task)
  if (tone === 'overdue') return 'is-overdue'
  if (tone === 'soon') return 'is-soon'
  return ''
}

const filteredTasks = computed(() => {
  const kw = keyword.value.trim().toLowerCase()
  return tasks.value.filter((task) => {
    if (projectFilter.value !== 'all' && task.projectId !== projectFilter.value) return false
    if (statusFilter.value !== 'all' && task.status !== statusFilter.value) return false
    if (ownerFilter.value !== 'all' && task.owner !== ownerFilter.value) return false
    if (priorityFilter.value !== 'all' && task.priority !== priorityFilter.value) return false
    if (!kw) return true
    const project = projectOf(task.projectId)
    return [
      task.name,
      task.id,
      task.owner,
      task.department,
      task.description,
      project?.name || '',
    ].some((field) => String(field || '').toLowerCase().includes(kw))
  })
})

const hasActiveFilter = computed(
  () =>
    Boolean(keyword.value.trim()) ||
    projectFilter.value !== 'all' ||
    statusFilter.value !== 'all' ||
    ownerFilter.value !== 'all' ||
    priorityFilter.value !== 'all',
)

const activeTask = computed(() =>
  activeTaskId.value ? store.taskMap[activeTaskId.value] || null : null,
)

function clearFilters() {
  keyword.value = ''
  projectFilter.value = 'all'
  statusFilter.value = 'all'
  ownerFilter.value = 'all'
  priorityFilter.value = 'all'
}

function openDetail(task) {
  if (!task) return
  activeTaskId.value = task.id
  detailVisible.value = true
}

function handleDrawerClosed() {
  activeTaskId.value = null
}

function applyQuery() {
  const q = route.query
  projectFilter.value =
    typeof q.project === 'string' && store.projectMap[q.project] ? q.project : 'all'
  statusFilter.value =
    typeof q.status === 'string' && TASK_STATUS_ORDER.includes(q.status) ? q.status : 'all'
  priorityFilter.value = 'all'
  ownerFilter.value =
    typeof q.owner === 'string' && OWNER_OPTIONS.some((item) => item.name === q.owner)
      ? q.owner
      : 'all'
  keyword.value = ''
  if (typeof q.task === 'string' && store.taskMap[q.task]) {
    openDetail(store.taskMap[q.task])
  }
}

watch(() => route.query, applyQuery, { immediate: true })

function rowClassName({ row }) {
  return row.id === activeTaskId.value ? 'is-highlight' : ''
}

function handleQuickStatus(task, status) {
  if (!task || task.status === status) return
  const updated = store.setTaskStatus(task.id, status)
  if (updated) {
    ElMessage({
      type: 'success',
      message: `任务「${updated.name}」状态已更新为「${TASK_STATUS_META[status].label}」`,
      duration: 2400,
    })
  }
}

function handleFlowAction(action) {
  if (!activeTask.value) return
  handleQuickStatus(activeTask.value, action.status)
}

// ---------------- 表单 ----------------
const createInitialForm = () => ({
  name: '',
  projectId: '',
  owner: '',
  department: '',
  priority: 'P1',
  startDate: DEMO_TODAY,
  dueDate: '',
  progress: 0,
  status: 'todo',
  description: '',
})

const form = reactive(createInitialForm())

function validateDueDate(_rule, value, callback) {
  if (!value) {
    callback(new Error('请选择截止日期'))
    return
  }
  if (form.startDate && value < form.startDate) {
    callback(new Error('截止日期不能早于开始时间'))
    return
  }
  callback()
}

const rules = {
  name: [
    { required: true, message: '请输入任务名称', trigger: 'blur' },
    { min: 2, max: 40, message: '任务名称长度需在 2 到 40 个字符之间', trigger: 'blur' },
  ],
  projectId: [{ required: true, message: '请选择所属项目', trigger: 'change' }],
  owner: [{ required: true, message: '请选择任务负责人', trigger: 'change' }],
  department: [{ required: true, message: '请选择所属部门', trigger: 'change' }],
  priority: [{ required: true, message: '请选择优先级', trigger: 'change' }],
  startDate: [{ required: true, message: '请选择开始时间', trigger: 'change' }],
  dueDate: [{ validator: validateDueDate, trigger: 'change' }],
  status: [{ required: true, message: '请选择任务状态', trigger: 'change' }],
  description: [
    { required: true, message: '请填写任务描述', trigger: 'blur' },
    { min: 5, max: 200, message: '任务描述长度需在 5 到 200 个字符之间', trigger: 'blur' },
  ],
}

function fillForm(task) {
  Object.assign(form, {
    name: task.name || '',
    projectId: task.projectId || '',
    owner: task.owner || '',
    department: task.department || '',
    priority: task.priority || 'P1',
    startDate: task.startDate || DEMO_TODAY,
    dueDate: task.dueDate || '',
    progress: Number(task.progress) || 0,
    status: task.status || 'todo',
    description: task.description || '',
  })
  formError.value = ''
  nextTick(() => formRef.value?.clearValidate())
}

function openCreate() {
  editingTask.value = null
  Object.assign(form, createInitialForm())
  if (projectFilter.value !== 'all' && store.projectMap[projectFilter.value]) {
    form.projectId = projectFilter.value
  }
  formError.value = ''
  dialogVisible.value = true
  nextTick(() => formRef.value?.clearValidate())
}

function openEdit(task) {
  if (!task) return
  editingTask.value = task
  fillForm(task)
  dialogVisible.value = true
}

function handleOwnerChange(name) {
  const meta = getOwnerMeta(name)
  if (meta.department) form.department = meta.department
}

function handleStatusChange(status) {
  if (status === 'done') form.progress = 100
  else if (status === 'todo') form.progress = 0
  else if (form.progress >= 100) form.progress = status === 'review' ? 95 : 90
}

function handleSubmit() {
  if (!formRef.value) return
  formError.value = ''
  formRef.value.validate((valid) => {
    if (!valid) return
    const payload = { ...form }
    if (editingTask.value) {
      const updated = store.updateTask(editingTask.value.id, payload)
      if (!updated) {
        formError.value = '未找到要更新的任务，可能已被删除'
        return
      }
      dialogVisible.value = false
      ElMessage({ type: 'success', message: `任务「${updated.name}」已更新`, duration: 2400 })
    } else {
      const created = store.addTask(payload)
      dialogVisible.value = false
      ElMessage({
        type: 'success',
        message: `任务「${created.name}」已创建，编号 ${created.id}`,
        duration: 2400,
      })
    }
  })
}

async function handleDelete(task) {
  if (!task) return
  try {
    await ElMessageBox.confirm(`确定删除任务「${task.name}」吗？删除后会议行动项的关联也会自动解除。`, '删除任务', {
      type: 'warning',
      confirmButtonText: '确认删除',
      cancelButtonText: '取消',
    })
  } catch {
    return
  }
  const deleted = store.deleteTask(task.id)
  if (deleted) {
    if (activeTaskId.value === task.id) detailVisible.value = false
    ElMessage({ type: 'success', message: `已删除任务「${deleted.name}」`, duration: 2400 })
  }
}

function handleProjectClick(projectId) {
  if (projectId) store.openProject(projectId)
}
</script>

<template>
  <div class="pf-page tasks-view">
    <PageHeader
      eyebrow="项目协同 · TASKS"
      title="任务管理"
      description="按项目拆解并跟进研发任务：支持任务分配、状态流转、进度与截止日期维护，逾期任务将自动影响所属项目的健康度。"
    >
      <template #actions>
        <el-button @click="clearFilters">重置筛选</el-button>
        <el-button type="primary" @click="openCreate">
          <el-icon><Plus /></el-icon>
          新建任务
        </el-button>
      </template>
    </PageHeader>

    <section class="stat-grid" aria-label="任务统计">
      <StatCard
        label="任务总数"
        :value="stats.total"
        suffix="项"
        :icon="List"
        tone="blue"
        :note="`待开始 ${stats.todo} · 进行中 ${stats.inProgress} · 待验收 ${stats.review}`"
      />
      <StatCard
        label="进行中任务"
        :value="stats.inProgress"
        suffix="项"
        :icon="VideoPlay"
        tone="violet"
        :note="`另有 ${stats.review} 项待验收、${stats.todo} 项待开始`"
      />
      <StatCard
        label="已逾期任务"
        :value="stats.overdue"
        suffix="项"
        :icon="Timer"
        tone="rose"
        :note="stats.overdue ? `涉及 ${overview.overdueProjects} 个项目，建议尽快更新处理计划` : '当前没有逾期任务'"
      />
      <StatCard
        label="任务完成率"
        :value="stats.completionRate"
        suffix="%"
        :icon="TrendCharts"
        tone="green"
        :note="`已完成 ${stats.done} / 共 ${stats.total} 项任务`"
      />
    </section>

    <section class="pf-card toolbar-card">
      <div class="toolbar">
        <el-input
          v-model="keyword"
          class="toolbar__search"
          placeholder="搜索任务名称、编号、负责人或项目"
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
        <el-select v-model="statusFilter" class="toolbar__select" placeholder="任务状态">
          <el-option label="全部状态" value="all" />
          <el-option
            v-for="key in TASK_STATUS_ORDER"
            :key="key"
            :label="TASK_STATUS_META[key].label"
            :value="key"
          />
        </el-select>
        <el-select v-model="ownerFilter" class="toolbar__select" placeholder="负责人">
          <el-option label="全部负责人" value="all" />
          <el-option
            v-for="person in OWNER_OPTIONS"
            :key="person.name"
            :label="`${person.name} · ${person.role}`"
            :value="person.name"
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
          共 <strong>{{ filteredTasks.length }}</strong> 项任务
          <template v-if="hasActiveFilter">（全部 {{ stats.total }} 项）</template>
        </span>
      </div>
    </section>

    <section class="pf-card pf-table-card">
      <div class="pf-table-card__head">
        <div>
          <h3 class="pf-table-card__title">任务列表</h3>
          <p class="pf-table-card__sub">
            点击任务行查看详情与流转状态；状态标签也可直接下拉修改，修改后自动保存到当前浏览器
          </p>
        </div>
      </div>

      <el-table
        :data="filteredTasks"
        row-key="id"
        class="pf-table is-clickable"
        :row-class-name="rowClassName"
        @row-click="openDetail"
      >
        <el-table-column label="任务" min-width="220">
          <template #default="{ row }">
            <div class="cell-main">
              <span class="cell-title cell-title--clamp">{{ row.name }}</span>
              <span class="cell-meta">
                <span class="cell-code">{{ row.id }}</span>
                <em>·</em>
                <span>{{ row.department }}</span>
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
              @click.stop="handleProjectClick(row.projectId)"
            >
              {{ projectOf(row.projectId)?.name || '未关联项目' }}
            </button>
          </template>
        </el-table-column>

        <el-table-column label="负责人" width="100">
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

        <el-table-column label="优先级" width="70">
          <template #default="{ row }">
            <span
              class="pf-priority"
              :style="{ color: priorityOf(row).color, background: priorityOf(row).bg }"
            >
              {{ priorityOf(row).short }}
            </span>
          </template>
        </el-table-column>

        <el-table-column label="截止日期" width="118">
          <template #default="{ row }">
            <div class="cell-main">
              <span class="due-text" :class="dueClass(row)">{{ formatMonthDay(row.dueDate) }}</span>
              <span class="cell-meta" :class="dueClass(row)">{{ dueMeta(row).text }}</span>
            </div>
          </template>
        </el-table-column>

        <el-table-column label="完成进度" width="128">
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

        <el-table-column label="状态" width="106">
          <template #default="{ row }">
            <el-dropdown
              trigger="click"
              @command="(status) => handleQuickStatus(row, status)"
            >
              <button type="button" class="status-trigger" title="点击修改任务状态" @click.stop>
                <MetaTag :meta="statusOf(row)" />
                <el-icon class="status-trigger__caret"><ArrowDown /></el-icon>
              </button>
              <template #dropdown>
                <el-dropdown-menu>
                  <el-dropdown-item
                    v-for="key in TASK_STATUS_ORDER"
                    :key="key"
                    :command="key"
                    :disabled="key === row.status"
                  >
                    {{ TASK_STATUS_META[key].label }}
                  </el-dropdown-item>
                </el-dropdown-menu>
              </template>
            </el-dropdown>
          </template>
        </el-table-column>

        <el-table-column label="操作" width="132" align="right">
          <template #default="{ row }">
            <div class="row-actions">
              <button type="button" class="row-action" @click.stop="openDetail(row)">详情</button>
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
            <p class="empty-state__title">{{ hasActiveFilter ? '没有符合条件的任务' : '还没有任务' }}</p>
            <p class="empty-state__desc">
              {{
                hasActiveFilter
                  ? '当前筛选条件下没有任务，可尝试清空筛选或切换项目、状态查看。'
                  : '点击「新建任务」为项目拆解第一项工作，任务会同步计入总览统计。'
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
              新建任务
            </el-button>
          </div>
        </template>
      </el-table>
    </section>

    <!-- 任务详情抽屉 -->
    <el-drawer
      v-model="detailVisible"
      size="480px"
      :with-header="false"
      class="pf-task-drawer"
      append-to-body
      @closed="handleDrawerClosed"
    >
      <template v-if="activeTask">
        <div class="tdrawer">
          <header class="tdrawer__head">
            <div class="tdrawer__tags">
              <MetaTag :meta="statusOf(activeTask)" />
              <MetaTag :meta="priorityOf(activeTask)" :dot="false" />
              <span class="cell-code">{{ activeTask.id }}</span>
            </div>
            <button type="button" class="tdrawer__close" aria-label="关闭" @click="detailVisible = false">
              <el-icon><Close /></el-icon>
            </button>
          </header>

          <div class="tdrawer__body">
            <h2 class="tdrawer__title">{{ activeTask.name }}</h2>
            <p class="tdrawer__project">
              所属项目：
              <button
                v-if="activeTask.projectId"
                type="button"
                class="project-link"
                @click="handleProjectClick(activeTask.projectId)"
              >
                {{ projectOf(activeTask.projectId)?.name || '未找到项目' }}
              </button>
              <span v-else class="is-muted">未关联项目</span>
            </p>

            <section class="tdrawer__progress">
              <div class="tdrawer__progress-top">
                <span>完成进度</span>
                <strong>{{ activeTask.progress }}%</strong>
              </div>
              <el-progress
                :percentage="activeTask.progress"
                :stroke-width="8"
                :show-text="false"
                :color="statusOf(activeTask).chartColor"
              />
              <p class="tdrawer__progress-tip">
                {{
                  activeTask.status === 'done'
                    ? '任务已完成，进度固定为 100%。'
                    : activeTask.status === 'review'
                      ? '任务已提交验收，验收通过后将自动变为「已完成」。'
                      : activeTask.status === 'overdue'
                        ? '任务已逾期，请尽快跟进或通过编辑调整截止日期。'
                        : '进度与状态会自动归一化：标记完成时进度为 100%，重新打开时保留当前进度。'
                }}
              </p>
            </section>

            <dl class="tdrawer__meta">
              <div>
                <dt>负责人</dt>
                <dd>
                  <span class="owner-inline">
                    <span
                      class="owner-inline__avatar"
                      :style="{
                        background: getOwnerMeta(activeTask.owner).bg,
                        color: getOwnerMeta(activeTask.owner).color,
                      }"
                    >
                      {{ activeTask.owner.slice(-1) || '?' }}
                    </span>
                    <span class="owner-inline__name">
                      {{ activeTask.owner || '待分配' }}
                      <small>{{ getOwnerMeta(activeTask.owner).role }}</small>
                    </span>
                  </span>
                </dd>
              </div>
              <div>
                <dt>所属部门</dt>
                <dd>{{ activeTask.department || '—' }}</dd>
              </div>
              <div>
                <dt>开始时间</dt>
                <dd>{{ formatDotDate(activeTask.startDate) }}</dd>
              </div>
              <div>
                <dt>截止时间</dt>
                <dd :class="dueClass(activeTask)">
                  {{ formatDotDate(activeTask.dueDate) }}
                  <small v-if="activeTask.status !== 'done'">（{{ dueMeta(activeTask).text }}）</small>
                </dd>
              </div>
              <div>
                <dt>优先级</dt>
                <dd>{{ priorityOf(activeTask).label }}</dd>
              </div>
              <div>
                <dt>所属项目状态</dt>
                <dd>{{ projectOf(activeTask.projectId) ? '已关联项目' : '未关联' }}</dd>
              </div>
            </dl>

            <section class="tdrawer__block">
              <h3>任务描述</h3>
              <p>{{ activeTask.description || '暂无任务描述。' }}</p>
            </section>

            <section class="tdrawer__block">
              <h3>状态流转</h3>
              <div class="tdrawer__flow">
                <el-button
                  v-for="action in STATUS_FLOW[activeTask.status] || []"
                  :key="action.status + action.label"
                  :type="action.type"
                  @click="handleFlowAction(action)"
                >
                  {{ action.label }}
                </el-button>
              </div>
              <p class="tdrawer__hint">
                当前状态为「{{ statusOf(activeTask).label }}」。状态变化会写入最近动态，并实时影响项目健康度与首页统计。
              </p>
            </section>
          </div>

          <footer class="tdrawer__foot">
            <el-button type="danger" plain @click="handleDelete(activeTask)">
              <el-icon><Delete /></el-icon>
              删除任务
            </el-button>
            <el-button type="primary" @click="openEdit(activeTask)">
              <el-icon><EditPen /></el-icon>
              编辑任务
            </el-button>
          </footer>
        </div>
      </template>
    </el-drawer>

    <!-- 新建 / 编辑任务 -->
    <el-dialog
      v-model="dialogVisible"
      width="700px"
      top="5vh"
      :close-on-click-modal="false"
      append-to-body
      @closed="formError = ''"
    >
      <template #header>
        <div class="pf-dlg-head">
          <span class="pf-dlg-head__icon">
            <el-icon><List /></el-icon>
          </span>
          <div>
            <h3 class="pf-dlg-head__title">{{ editingTask ? '编辑任务' : '新建任务' }}</h3>
            <p class="pf-dlg-head__desc">
              {{
                editingTask
                  ? `任务编号 ${editingTask.id} · 修改后同步影响所属项目健康度与统计`
                  : '任务编号自动生成，保存后立即同步到任务列表与首页统计'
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
          <el-form-item label="任务名称" prop="name" class="span-2">
            <el-input
              v-model="form.name"
              maxlength="40"
              show-word-limit
              clearable
              placeholder="例如：完成加热模组备选供应商交底"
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

          <el-form-item label="任务负责人" prop="owner">
            <el-select v-model="form.owner" placeholder="请选择负责人" clearable @change="handleOwnerChange">
              <el-option
                v-for="person in OWNER_OPTIONS"
                :key="person.name"
                :label="`${person.name} · ${person.role}`"
                :value="person.name"
              />
            </el-select>
          </el-form-item>

          <el-form-item label="所属部门" prop="department">
            <el-select v-model="form.department" placeholder="选择负责人后自动带出">
              <el-option v-for="dept in DEPARTMENTS" :key="dept" :label="dept" :value="dept" />
            </el-select>
          </el-form-item>

          <el-form-item label="优先级" prop="priority">
            <el-select v-model="form.priority" placeholder="请选择优先级">
              <el-option
                v-for="key in PRIORITY_ORDER"
                :key="key"
                :label="PRIORITY_META[key].label"
                :value="key"
              />
            </el-select>
          </el-form-item>

          <el-form-item label="开始时间" prop="startDate">
            <el-date-picker
              v-model="form.startDate"
              type="date"
              value-format="YYYY-MM-DD"
              format="YYYY年MM月DD日"
              placeholder="请选择开始时间"
              :disabled-date="(date) => date.getTime() > new Date(form.dueDate || '2999-12-31').getTime()"
            />
          </el-form-item>

          <el-form-item label="截止时间" prop="dueDate">
            <el-date-picker
              v-model="form.dueDate"
              type="date"
              value-format="YYYY-MM-DD"
              format="YYYY年MM月DD日"
              placeholder="请选择截止时间"
              :disabled-date="
                (date) => {
                  const start = form.startDate ? new Date(form.startDate) : null
                  return start ? date.getTime() < start.getTime() : false
                }
              "
            />
          </el-form-item>

          <el-form-item label="任务状态" prop="status">
            <el-select v-model="form.status" placeholder="请选择任务状态" @change="handleStatusChange">
              <el-option
                v-for="key in TASK_STATUS_ORDER"
                :key="key"
                :label="TASK_STATUS_META[key].label"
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
              :disabled="form.status === 'done' || form.status === 'todo'"
            />
          </el-form-item>

          <p class="form-hint span-2">
            状态与进度的保存规则：状态为「已完成」时进度自动记为 100%；状态为「待开始」时进度为 0%；进度填至 100% 会自动归为「已完成」。
          </p>

          <el-form-item label="任务描述" prop="description" class="span-2">
            <el-input
              v-model="form.description"
              type="textarea"
              :rows="3"
              maxlength="200"
              show-word-limit
              resize="none"
              placeholder="说明任务目标、交付物与验收标准，便于负责人执行"
            />
          </el-form-item>
        </div>

        <p v-if="formError" class="form-error-text">{{ formError }}</p>
      </el-form>

      <template #footer>
        <div class="pf-dlg-footer">
          <span class="pf-dlg-footer__tip">
            {{ form.status === 'overdue' ? '逾期任务会触发所属项目进入「关注」健康度' : '数据保存在当前浏览器本地，刷新页面不会丢失' }}
          </span>
          <div class="pf-dlg-footer__actions">
            <el-button @click="dialogVisible = false">取消</el-button>
            <el-button type="primary" @click="handleSubmit">
              {{ editingTask ? '保存修改' : '创建任务' }}
            </el-button>
          </div>
        </div>
      </template>
    </el-dialog>
  </div>
</template>

<style scoped>
.status-trigger {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 0;
  border: 0;
  background: transparent;
  cursor: pointer;
}

.status-trigger__caret {
  font-size: 11px;
  color: var(--pf-faint);
}

.empty-state__action {
  margin-top: 14px;
}

.owner-inline__name small {
  margin-left: 4px;
  font-size: 11px;
  font-weight: 400;
  color: var(--pf-faint);
}

/* 抽屉 */
.tdrawer {
  display: flex;
  flex-direction: column;
  height: 100%;
  min-height: 0;
}

.tdrawer__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 20px 22px 14px;
  border-bottom: 1px solid var(--pf-line-soft);
  flex: none;
}

.tdrawer__tags {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 7px;
}

.tdrawer__close {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 30px;
  height: 30px;
  border: 0;
  border-radius: 9px;
  background: #f2f4f9;
  color: var(--pf-muted);
  font-size: 15px;
  flex: none;
}

.tdrawer__close:hover {
  background: #e8ecf5;
  color: var(--pf-ink);
}

.tdrawer__body {
  flex: 1;
  min-height: 0;
  padding: 18px 22px 22px;
  overflow-y: auto;
}

.tdrawer__title {
  font-size: 20px;
  font-weight: 700;
  line-height: 1.4;
  letter-spacing: -0.015em;
  color: var(--pf-ink);
}

.tdrawer__project {
  margin-top: 6px;
  font-size: 12.5px;
  color: var(--pf-muted);
}

.tdrawer__project .project-link {
  display: inline;
  max-width: calc(100% - 70px);
  vertical-align: bottom;
}

.tdrawer__project .is-muted {
  color: var(--pf-faint);
}

.tdrawer__progress {
  margin-top: 18px;
  padding: 14px 15px;
  border-radius: 14px;
  background: #f8faff;
  border: 1px solid #e8eefb;
}

.tdrawer__progress-top {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  margin-bottom: 9px;
  font-size: 12.5px;
  color: var(--pf-ink-2);
}

.tdrawer__progress-top strong {
  font-family: 'Inter', var(--pf-font);
  font-size: 17px;
  color: var(--pf-primary);
}

.tdrawer__progress-tip {
  margin-top: 9px;
  font-size: 11.5px;
  line-height: 1.6;
  color: var(--pf-muted);
}

.tdrawer__meta {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 14px 16px;
  margin: 18px 0 0;
  padding: 15px 16px;
  border-radius: 14px;
  border: 1px solid var(--pf-line-soft);
}

.tdrawer__meta dt {
  margin-bottom: 4px;
  font-size: 11.5px;
  color: var(--pf-muted);
}

.tdrawer__meta dd {
  margin: 0;
  font-size: 13px;
  font-weight: 500;
  line-height: 1.6;
  color: var(--pf-ink);
}

.tdrawer__meta dd small {
  font-size: 11.5px;
  font-weight: 400;
  color: var(--pf-muted);
}

.tdrawer__meta dd.is-overdue {
  color: #c8323a;
}

.tdrawer__meta dd.is-soon {
  color: #b86a00;
}

.tdrawer__block {
  margin-top: 20px;
}

.tdrawer__block h3 {
  margin-bottom: 8px;
  font-size: 13.5px;
  font-weight: 700;
  color: var(--pf-ink);
}

.tdrawer__block > p {
  font-size: 13px;
  line-height: 1.8;
  color: var(--pf-ink-2);
}

.tdrawer__flow {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.tdrawer__flow .el-button + .el-button {
  margin-left: 0;
}

.tdrawer__hint {
  margin-top: 10px;
  font-size: 11.5px;
  line-height: 1.65;
  color: var(--pf-muted);
}

.tdrawer__foot {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 14px 22px 18px;
  border-top: 1px solid var(--pf-line-soft);
  background: #ffffff;
  flex: none;
}

.tdrawer__foot .el-button {
  margin-left: 0;
}

.tdrawer__foot .el-icon {
  margin-right: 4px;
}
</style>
