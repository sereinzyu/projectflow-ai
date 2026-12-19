<script setup>
import { computed, nextTick, reactive, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import {
  Aim,
  CircleCheckFilled,
  Close,
  Delete,
  EditPen,
  Plus,
  Refresh,
  Search,
  WarningFilled,
} from '@element-plus/icons-vue'
import {
  DEMO_TODAY,
  DEPARTMENTS,
  ISSUE_FLOW_STEPS,
  ISSUE_LEVEL_META,
  ISSUE_LEVEL_ORDER,
  ISSUE_STATUS_META,
  ISSUE_STATUS_ORDER,
  OWNER_OPTIONS,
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
const levelFilter = ref('all')

const activeIssueId = ref(null)
const detailVisible = ref(false)

const dialogVisible = ref(false)
const editingIssue = ref(null)
const formRef = ref(null)
const formError = ref('')

/** 步骤索引：与 ISSUE_FLOW_STEPS 对应，用于展示当前闭环位置 */
const FLOW_STEP_INDEX = {
  registered: 1,
  assigned: 2,
  fixing: 3,
  verifying: 4,
  closed: 5,
}

const FLOW_SHORT_LABELS = ['发现', '登记', '分配', '整改', '复测', '关闭']

const stats = computed(() => store.issueStats)
const issues = computed(() => store.issues)

const projectOptions = computed(() =>
  store.projects.map((project) => ({
    value: project.id,
    label: `${project.name}（${project.id}）`,
  })),
)

const openCriticalCount = computed(
  () => issues.value.filter((item) => item.status !== 'closed' && item.level === 'critical').length,
)
const openHighCount = computed(
  () => issues.value.filter((item) => item.status !== 'closed' && item.level === 'high').length,
)

function levelOf(issue) {
  return ISSUE_LEVEL_META[issue.level] || ISSUE_LEVEL_META.medium
}

function statusOf(issue) {
  return ISSUE_STATUS_META[issue.status] || ISSUE_STATUS_META.registered
}

function projectOf(projectId) {
  return store.projectMap[projectId] || null
}

function dueText(issue) {
  if (issue.status === 'closed') return '已关闭'
  if (!issue.planDate) return '未设置计划日期'
  if (issue.status === 'verifying') return `待复测 · 计划 ${formatMonthDay(issue.planDate)}`
  const info = getDueInfo(issue.planDate, DEMO_TODAY)
  return info.tone === 'overdue' ? `${info.text}` : `${formatMonthDay(issue.planDate)} 前`
}

function dueTone(issue) {
  if (issue.status === 'closed') return 'done'
  if (!issue.planDate) return 'normal'
  return getDueInfo(issue.planDate, DEMO_TODAY).tone
}

function verifyTone(issue) {
  if (!issue.verifyResult) return 'none'
  if (issue.verifyResult.startsWith('复测不通过')) return 'reject'
  return 'pass'
}

const filteredIssues = computed(() => {
  const kw = keyword.value.trim().toLowerCase()
  return issues.value.filter((issue) => {
    if (projectFilter.value !== 'all' && issue.projectId !== projectFilter.value) return false
    if (statusFilter.value !== 'all' && issue.status !== statusFilter.value) return false
    if (levelFilter.value !== 'all' && issue.level !== levelFilter.value) return false
    if (!kw) return true
    const project = projectOf(issue.projectId)
    return [
      issue.title,
      issue.id,
      issue.owner,
      issue.department,
      issue.measure,
      issue.verifyResult,
      issue.description,
      project?.name || '',
    ].some((field) => String(field || '').toLowerCase().includes(kw))
  })
})

const hasActiveFilter = computed(
  () =>
    Boolean(keyword.value.trim()) ||
    projectFilter.value !== 'all' ||
    statusFilter.value !== 'all' ||
    levelFilter.value !== 'all',
)

/** 六步闭环各阶段的当前问题数量 */
const flowSteps = computed(() => {
  const counts = stats.value.counts
  const map = {
    found: stats.value.total,
    registered: counts.registered,
    assigned: counts.assigned,
    fixing: counts.fixing,
    verifying: counts.verifying,
    closed: counts.closed,
  }
  return ISSUE_FLOW_STEPS.map((step, index) => ({
    ...step,
    index: index + 1,
    count: map[step.key] ?? 0,
  }))
})

const activeIssue = computed(() =>
  activeIssueId.value ? store.issues.find((item) => item.id === activeIssueId.value) || null : null,
)

const activeStepIndex = computed(() =>
  activeIssue.value ? FLOW_STEP_INDEX[activeIssue.value.status] ?? 0 : 0,
)

function clearFilters() {
  keyword.value = ''
  projectFilter.value = 'all'
  statusFilter.value = 'all'
  levelFilter.value = 'all'
}

function openDetail(issue) {
  if (!issue) return
  activeIssueId.value = issue.id
  detailVisible.value = true
}

function handleDrawerClosed() {
  activeIssueId.value = null
}

function rowClassName({ row }) {
  return row.id === activeIssueId.value ? 'is-highlight' : ''
}

function applyQuery() {
  const q = route.query
  projectFilter.value =
    typeof q.project === 'string' && store.projectMap[q.project] ? q.project : 'all'
  statusFilter.value =
    typeof q.status === 'string' && ISSUE_STATUS_ORDER.includes(q.status) ? q.status : 'all'
  levelFilter.value =
    typeof q.level === 'string' && ISSUE_LEVEL_ORDER.includes(q.level) ? q.level : 'all'
  keyword.value = ''
  if (typeof q.issue === 'string') {
    const issue = store.issues.find((item) => item.id === q.issue)
    if (issue) openDetail(issue)
  }
}

watch(() => route.query, applyQuery, { immediate: true })

// ---------------- 闭环流转 ----------------
function handleAssign() {
  const issue = activeIssue.value
  if (!issue) return
  const updated = store.assignIssue(issue.id)
  if (updated) {
    ElMessage({
      type: 'success',
      message: `问题「${updated.title}」已分配给 ${updated.owner || updated.department} 负责整改`,
      duration: 2400,
    })
  }
}

function handleStartFix() {
  const issue = activeIssue.value
  if (!issue) return
  const updated = store.startIssueFix(issue.id)
  if (updated) {
    ElMessage({
      type: 'info',
      message: `问题「${updated.title}」进入整改中，请及时补充整改措施`,
      duration: 2400,
    })
  }
}

function handleSubmitVerify() {
  const issue = activeIssue.value
  if (!issue) return
  const result = store.submitIssueVerify(issue.id)
  if (result?.error === 'NO_MEASURE') {
    ElMessage({
      type: 'warning',
      message: '提交复测前请先编辑问题，补充不少于 5 个字符的整改措施',
      duration: 3000,
    })
    return
  }
  if (result) {
    ElMessage({
      type: 'success',
      message: `问题「${result.title}」已提交复测验证，请等待验证结果`,
      duration: 2600,
    })
  }
}

async function handleCloseIssue() {
  const issue = activeIssue.value
  if (!issue) return
  try {
    const { value } = await ElMessageBox.prompt(
      '请填写复测验证结果，例如：连续 3 轮复测均满足指标要求，问题关闭。',
      '复测通过并关闭问题',
      {
        confirmButtonText: '确认关闭',
        cancelButtonText: '取消',
        inputType: 'textarea',
        inputPlaceholder: '填写验证方式、复测数据与最终结论（不少于 4 个字符）',
        inputValidator: (val) => {
          const text = String(val || '').trim()
          if (text.length < 4) return '请填写不少于 4 个字符的验证结果'
          if (text.length > 200) return '验证结果不能超过 200 个字符'
          return true
        },
      },
    )
    const result = store.closeIssue(issue.id, value)
    if (result?.error === 'NO_RESULT') {
      ElMessage({ type: 'error', message: '验证结果不能为空，问题未关闭', duration: 2400 })
      return
    }
    if (result) {
      ElMessage({
        type: 'success',
        message: `问题「${result.title}」复测通过并已关闭`,
        duration: 2600,
      })
    }
  } catch {
    // 用户取消输入
  }
}

async function handleRejectIssue() {
  const issue = activeIssue.value
  if (!issue) return
  try {
    const { value } = await ElMessageBox.prompt(
      '请填写复测不通过的原因，问题将退回「整改中」继续处理。',
      '复测不通过，退回整改',
      {
        confirmButtonText: '退回整改',
        cancelButtonText: '取消',
        inputType: 'textarea',
        inputPlaceholder: '例如：高负载场景下仍出现 2 次无响应，需继续优化固件',
        inputValidator: (val) => {
          const text = String(val || '').trim()
          if (text.length < 2) return '请填写不少于 2 个字符的不通过原因'
          if (text.length > 160) return '原因不能超过 160 个字符'
          return true
        },
      },
    )
    const result = store.rejectIssue(issue.id, value)
    if (result) {
      ElMessage({
        type: 'warning',
        message: `问题「${result.title}」复测未通过，已退回整改`,
        duration: 2600,
      })
    }
  } catch {
    // 用户取消输入
  }
}

function handleReopen() {
  const issue = activeIssue.value
  if (!issue) return
  const result = store.reopenIssue(issue.id)
  if (result) {
    ElMessage({ type: 'info', message: `问题「${result.title}」已重新打开，进入整改中`, duration: 2400 })
  }
}

// ---------------- 表单 ----------------
const createInitialForm = () => ({
  title: '',
  projectId: '',
  department: '',
  owner: '',
  level: 'medium',
  foundDate: DEMO_TODAY,
  planDate: '',
  status: 'registered',
  measure: '',
  verifyResult: '',
  description: '',
})

const form = reactive(createInitialForm())

function validatePlanDate(_rule, value, callback) {
  if (!value) {
    callback(new Error('请选择计划解决日期'))
    return
  }
  if (form.foundDate && value < form.foundDate) {
    callback(new Error('计划解决日期不能早于发现日期'))
    return
  }
  callback()
}

function validateMeasure(_rule, value, callback) {
  const text = String(value || '').trim()
  const need = ['fixing', 'verifying', 'closed'].includes(form.status)
  if (need && text.length < 5) {
    callback(new Error('状态为整改中 / 待验证 / 已关闭时，请填写不少于 5 个字符的整改措施'))
    return
  }
  if (text && text.length > 200) {
    callback(new Error('整改措施不能超过 200 个字符'))
    return
  }
  callback()
}

const rules = {
  title: [
    { required: true, message: '请输入问题标题', trigger: 'blur' },
    { min: 2, max: 40, message: '问题标题长度需在 2 到 40 个字符之间', trigger: 'blur' },
  ],
  projectId: [{ required: true, message: '请选择所属项目', trigger: 'change' }],
  department: [{ required: true, message: '请选择责任部门', trigger: 'change' }],
  owner: [{ required: true, message: '请选择整改负责人', trigger: 'change' }],
  level: [{ required: true, message: '请选择问题等级', trigger: 'change' }],
  foundDate: [{ required: true, message: '请选择发现日期', trigger: 'change' }],
  planDate: [{ validator: validatePlanDate, trigger: 'change' }],
  status: [{ required: true, message: '请选择处理状态', trigger: 'change' }],
  measure: [{ validator: validateMeasure, trigger: 'blur' }],
  description: [
    { required: true, message: '请填写问题描述', trigger: 'blur' },
    { min: 5, max: 200, message: '问题描述长度需在 5 到 200 个字符之间', trigger: 'blur' },
  ],
}

function openCreate() {
  editingIssue.value = null
  Object.assign(form, createInitialForm())
  if (projectFilter.value !== 'all' && store.projectMap[projectFilter.value]) {
    form.projectId = projectFilter.value
  }
  formError.value = ''
  dialogVisible.value = true
  nextTick(() => formRef.value?.clearValidate())
}

function openEdit(issue) {
  if (!issue) return
  editingIssue.value = issue
  Object.assign(form, {
    title: issue.title || '',
    projectId: issue.projectId || '',
    department: issue.department || '',
    owner: issue.owner || '',
    level: issue.level || 'medium',
    foundDate: issue.foundDate || DEMO_TODAY,
    planDate: issue.planDate || '',
    status: issue.status || 'registered',
    measure: issue.measure || '',
    verifyResult: issue.verifyResult || '',
    description: issue.description || '',
  })
  formError.value = ''
  dialogVisible.value = true
  nextTick(() => formRef.value?.clearValidate())
}

function handleOwnerChange(name) {
  const meta = getOwnerMeta(name)
  if (meta.department) form.department = meta.department
}

function handleStatusChange() {
  formRef.value?.validateField('measure', () => {})
}

function handleSubmit() {
  if (!formRef.value) return
  formError.value = ''
  formRef.value.validate((valid) => {
    if (!valid) return
    const payload = { ...form }
    if (editingIssue.value) {
      const updated = store.updateIssue(editingIssue.value.id, payload)
      if (!updated) {
        formError.value = '未找到要更新的问题，可能已被删除'
        return
      }
      dialogVisible.value = false
      ElMessage({ type: 'success', message: `问题「${updated.title}」已更新`, duration: 2400 })
    } else {
      const created = store.addIssue(payload)
      dialogVisible.value = false
      ElMessage({
        type: 'success',
        message: `已登记问题「${created.title}」，编号 ${created.id}`,
        duration: 2600,
      })
    }
  })
}

async function handleDelete(issue) {
  if (!issue) return
  try {
    await ElMessageBox.confirm(
      `确定删除问题「${issue.title}」吗？删除后闭环记录与验证结果将一并移除，不可恢复。`,
      '删除问题',
      { type: 'warning', confirmButtonText: '确认删除', cancelButtonText: '取消' },
    )
  } catch {
    return
  }
  const deleted = store.deleteIssue(issue.id)
  if (deleted) {
    if (activeIssueId.value === issue.id) detailVisible.value = false
    ElMessage({ type: 'success', message: `已删除问题「${deleted.title}」`, duration: 2400 })
  }
}
</script>

<template>
  <div class="pf-page issues-view">
    <PageHeader
      eyebrow="风险与智能 · ISSUE TRACKING"
      title="问题追踪"
      description="按「发现 → 登记 → 分配责任人 → 整改 → 复测验证 → 关闭」的闭环流程管理研发问题，记录整改措施与验证结果，未关闭的严重 / 高级问题会触发项目健康度预警。"
    >
      <template #actions>
        <el-button @click="clearFilters">重置筛选</el-button>
        <el-button type="primary" @click="openCreate">
          <el-icon><Plus /></el-icon>
          登记问题
        </el-button>
      </template>
    </PageHeader>

    <section class="stat-grid" aria-label="问题统计">
      <StatCard
        label="问题总数"
        :value="stats.total"
        suffix="条"
        :icon="Aim"
        tone="blue"
        :note="`已关闭 ${stats.closed} 条 · 问题关闭率 ${stats.closureRate}%`"
      />
      <StatCard
        label="未关闭问题"
        :value="stats.open"
        suffix="条"
        :icon="Refresh"
        tone="amber"
        :note="`已登记 ${stats.registered} · 已分配 ${stats.assigned} · 整改中 ${stats.fixing} · 待复测 ${stats.verifying}`"
      />
      <StatCard
        label="高等级未关闭"
        :value="stats.highOpen"
        suffix="条"
        :icon="WarningFilled"
        tone="rose"
        :note="`严重 ${openCriticalCount} 条 · 高 ${openHighCount} 条，会触发项目关注`"
      />
      <StatCard
        label="待复测验证"
        :value="stats.verifying"
        suffix="条"
        :icon="CircleCheckFilled"
        tone="violet"
        :note="stats.verifying ? '复测通过并填写验证结果后即可关闭' : '当前没有待复测问题'"
      />
    </section>

    <!-- 闭环流程 -->
    <section class="pf-card flow-card" aria-label="问题闭环流程">
      <div class="flow-card__head">
        <div>
          <h3 class="section-head__title">问题闭环流程</h3>
          <p class="section-head__sub">每个问题都沿以下六个环节流转，下方数字为当前停留在该环节的问题数量</p>
        </div>
        <el-button text type="primary" @click="statusFilter = 'verifying'">查看待复测问题</el-button>
      </div>
      <ol class="flow-strip">
        <li v-for="step in flowSteps" :key="step.key" class="flow-step">
          <span class="flow-step__index">{{ step.index }}</span>
          <div class="flow-step__text">
            <strong>{{ step.label }}</strong>
            <span>{{ step.desc }}</span>
          </div>
          <em class="flow-step__count" :class="{ 'is-zero': !step.count }">{{ step.count }}</em>
        </li>
      </ol>
    </section>

    <section class="pf-card toolbar-card">
      <div class="toolbar">
        <el-input
          v-model="keyword"
          class="toolbar__search"
          placeholder="搜索问题标题、编号、负责人或措施"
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
        <el-select v-model="statusFilter" class="toolbar__select" placeholder="处理状态">
          <el-option label="全部状态" value="all" />
          <el-option
            v-for="key in ISSUE_STATUS_ORDER"
            :key="key"
            :label="ISSUE_STATUS_META[key].label"
            :value="key"
          />
        </el-select>
        <el-select v-model="levelFilter" class="toolbar__select" placeholder="问题等级">
          <el-option label="全部等级" value="all" />
          <el-option
            v-for="key in ISSUE_LEVEL_ORDER"
            :key="key"
            :label="`${ISSUE_LEVEL_META[key].label}级问题`"
            :value="key"
          />
        </el-select>
        <el-button v-if="hasActiveFilter" text type="primary" @click="clearFilters">清空筛选</el-button>
        <span class="toolbar__spacer"></span>
        <span class="toolbar__count">
          共 <strong>{{ filteredIssues.length }}</strong> 条问题
          <template v-if="hasActiveFilter">（全部 {{ stats.total }} 条）</template>
        </span>
      </div>
    </section>

    <section class="pf-card pf-table-card">
      <div class="pf-table-card__head">
        <div>
          <h3 class="pf-table-card__title">问题清单</h3>
          <p class="pf-table-card__sub">点击任意行进入问题详情，按闭环流程分配责任人、开始整改、提交复测并关闭问题</p>
        </div>
      </div>

      <el-table
        :data="filteredIssues"
        row-key="id"
        class="pf-table is-clickable"
        :row-class-name="rowClassName"
        @row-click="openDetail"
      >
        <el-table-column label="问题" min-width="210">
          <template #default="{ row }">
            <div class="cell-main">
              <span class="cell-title cell-title--clamp">{{ row.title }}</span>
              <span class="cell-meta">
                <span class="cell-code">{{ row.id }}</span>
                <em>·</em>
                <span>{{ row.department }}</span>
              </span>
            </div>
          </template>
        </el-table-column>

        <el-table-column label="所属项目" min-width="130">
          <template #default="{ row }">
            <button
              type="button"
              class="project-link"
              :disabled="!row.projectId"
              :title="projectOf(row.projectId)?.name || '未关联项目'"
              @click.stop="row.projectId && store.openProject(row.projectId)"
            >
              {{ projectOf(row.projectId)?.name || '未关联项目' }}
            </button>
          </template>
        </el-table-column>

        <el-table-column label="负责人" width="108">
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
              <div class="owner-inline__text">
                <span class="owner-inline__name">{{ row.owner || '待分配' }}</span>
                <small>{{ row.department }}</small>
              </div>
            </div>
          </template>
        </el-table-column>

        <el-table-column label="等级" width="80">
          <template #default="{ row }">
            <MetaTag :meta="levelOf(row)" />
          </template>
        </el-table-column>

        <el-table-column label="计划解决" width="112">
          <template #default="{ row }">
            <div class="cell-main">
              <span class="due-text" :class="`is-${dueTone(row)}`">
                {{ formatDotDate(row.planDate) }}
              </span>
              <span class="cell-meta" :class="`is-${dueTone(row)}`">{{ dueText(row) }}</span>
            </div>
          </template>
        </el-table-column>

        <el-table-column label="状态" width="86">
          <template #default="{ row }">
            <MetaTag :meta="statusOf(row)" />
          </template>
        </el-table-column>

        <el-table-column label="验证结果" min-width="140">
          <template #default="{ row }">
            <span v-if="row.verifyResult" class="verify-preview" :class="`is-${verifyTone(row)}`">
              {{ row.verifyResult }}
            </span>
            <span v-else class="verify-empty">尚未填写</span>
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
            <p class="empty-state__title">{{ hasActiveFilter ? '没有符合条件的问题' : '还没有问题记录' }}</p>
            <p class="empty-state__desc">
              {{
                hasActiveFilter
                  ? '可尝试清空筛选条件，或切换项目、状态与等级查看其他问题。'
                  : '点击「登记问题」记录研发过程中发现的问题，并按闭环流程跟进。'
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
              登记问题
            </el-button>
          </div>
        </template>
      </el-table>
    </section>

    <!-- 问题详情抽屉 -->
    <el-drawer
      v-model="detailVisible"
      size="490px"
      :with-header="false"
      class="pf-detail-drawer pf-task-drawer"
      append-to-body
      @closed="handleDrawerClosed"
    >
      <template v-if="activeIssue">
        <div class="tdrawer">
          <header class="tdrawer__head">
            <div class="tdrawer__tags">
              <MetaTag :meta="statusOf(activeIssue)" />
              <MetaTag :meta="levelOf(activeIssue)" />
              <span class="cell-code">{{ activeIssue.id }}</span>
            </div>
            <button type="button" class="tdrawer__close" aria-label="关闭" @click="detailVisible = false">
              <el-icon><Close /></el-icon>
            </button>
          </header>

          <div class="tdrawer__body">
            <h2 class="tdrawer__title">{{ activeIssue.title }}</h2>
            <p class="tdrawer__project">
              所属项目：
              <button
                v-if="activeIssue.projectId"
                type="button"
                class="project-link"
                @click="activeIssue.projectId && store.openProject(activeIssue.projectId)"
              >
                {{ projectOf(activeIssue.projectId)?.name || '未找到项目' }}
              </button>
              <span v-else class="is-muted">未关联项目</span>
            </p>

            <!-- 闭环进度 -->
            <ol class="mini-flow" aria-label="问题闭环进度">
              <li
                v-for="(step, index) in ISSUE_FLOW_STEPS"
                :key="step.key"
                class="mini-flow__step"
                :class="{
                  'is-done': index < activeStepIndex,
                  'is-current': index === activeStepIndex,
                }"
                :title="step.label"
              >
                <span class="mini-flow__dot">
                  <el-icon v-if="index < activeStepIndex"><CircleCheckFilled /></el-icon>
                  <span v-else>{{ index + 1 }}</span>
                </span>
                <span class="mini-flow__label">{{ FLOW_SHORT_LABELS[index] }}</span>
              </li>
            </ol>

            <dl class="tdrawer__meta">
              <div>
                <dt>整改负责人</dt>
                <dd>
                  <span class="owner-inline">
                    <span
                      class="owner-inline__avatar"
                      :style="{
                        background: getOwnerMeta(activeIssue.owner).bg,
                        color: getOwnerMeta(activeIssue.owner).color,
                      }"
                    >
                      {{ activeIssue.owner.slice(-1) || '?' }}
                    </span>
                    <span class="owner-inline__name">
                      {{ activeIssue.owner || '待分配' }}
                      <small>{{ getOwnerMeta(activeIssue.owner).role }}</small>
                    </span>
                  </span>
                </dd>
              </div>
              <div>
                <dt>责任部门</dt>
                <dd>{{ activeIssue.department || '—' }}</dd>
              </div>
              <div>
                <dt>发现日期</dt>
                <dd>{{ formatDotDate(activeIssue.foundDate) }}</dd>
              </div>
              <div>
                <dt>计划解决日期</dt>
                <dd :class="dueTone(activeIssue) === 'overdue' ? 'is-overdue' : ''">
                  {{ formatDotDate(activeIssue.planDate) }}
                  <small>（{{ dueText(activeIssue) }}）</small>
                </dd>
              </div>
            </dl>

            <section class="tdrawer__block">
              <h3>问题描述</h3>
              <p>{{ activeIssue.description || '暂无问题描述。' }}</p>
            </section>

            <section class="tdrawer__block">
              <h3>整改措施</h3>
              <div v-if="activeIssue.measure" class="measure-box">{{ activeIssue.measure }}</div>
              <div v-else class="measure-box is-warn">
                尚未填写整改措施。进入「整改中」或提交复测验证前，请先点击「编辑问题」补充具体措施。
              </div>
            </section>

            <section class="tdrawer__block">
              <h3>验证结果</h3>
              <div
                v-if="activeIssue.verifyResult"
                class="measure-box"
                :class="verifyTone(activeIssue) === 'reject' ? 'is-reject' : 'is-pass'"
              >
                {{ activeIssue.verifyResult }}
              </div>
              <div v-else class="measure-box is-muted">
                {{
                  activeIssue.status === 'verifying'
                    ? '问题已提交复测，请完成复测后填写验证结果并关闭问题。'
                    : '尚未填写验证结果；问题复测通过关闭时会自动记录验证结果。'
                }}
              </div>
            </section>

            <section class="tdrawer__block">
              <h3>闭环操作</h3>
              <div class="tdrawer__flow">
                <template v-if="activeIssue.status === 'registered'">
                  <el-button type="primary" @click="handleAssign">分配责任人</el-button>
                  <el-button @click="openEdit(activeIssue)">指定负责人</el-button>
                </template>
                <template v-else-if="activeIssue.status === 'assigned'">
                  <el-button type="primary" @click="handleStartFix">开始整改</el-button>
                </template>
                <template v-else-if="activeIssue.status === 'fixing'">
                  <el-button type="primary" @click="handleSubmitVerify">提交复测验证</el-button>
                  <el-button @click="openEdit(activeIssue)">补充整改措施</el-button>
                </template>
                <template v-else-if="activeIssue.status === 'verifying'">
                  <el-button type="success" @click="handleCloseIssue">复测通过并关闭</el-button>
                  <el-button @click="handleRejectIssue">复测不通过，退回整改</el-button>
                </template>
                <template v-else-if="activeIssue.status === 'closed'">
                  <el-button @click="handleReopen">重新打开问题</el-button>
                </template>
              </div>
              <p class="tdrawer__hint">
                {{
                  activeIssue.status === 'registered'
                    ? '下一步：确认责任部门与整改负责人后，执行「分配责任人」。'
                    : activeIssue.status === 'assigned'
                      ? '下一步：责任人分析根因并开始整改，记录整改措施。'
                      : activeIssue.status === 'fixing'
                        ? '下一步：完成整改并补充整改措施后，提交复测验证。'
                        : activeIssue.status === 'verifying'
                          ? '下一步：完成复测并填写验证结果；通过则关闭，不通过则退回整改并记录原因。'
                          : '问题已关闭并记录验证结果，如需继续跟进可重新打开。'
                }}
              </p>
            </section>
          </div>

          <footer class="tdrawer__foot">
            <el-button type="danger" plain @click="handleDelete(activeIssue)">
              <el-icon><Delete /></el-icon>
              删除问题
            </el-button>
            <el-button type="primary" @click="openEdit(activeIssue)">
              <el-icon><EditPen /></el-icon>
              编辑问题
            </el-button>
          </footer>
        </div>
      </template>
    </el-drawer>

    <!-- 登记 / 编辑问题 -->
    <el-dialog
      v-model="dialogVisible"
      width="720px"
      top="5vh"
      :close-on-click-modal="false"
      append-to-body
    >
      <template #header>
        <div class="pf-dlg-head">
          <span class="pf-dlg-head__icon tone-amber">
            <el-icon><Aim /></el-icon>
          </span>
          <div>
            <h3 class="pf-dlg-head__title">{{ editingIssue ? '编辑问题' : '登记问题' }}</h3>
            <p class="pf-dlg-head__desc">
              {{
                editingIssue
                  ? `问题编号 ${editingIssue.id} · 更新状态、措施或验证结果后会同步到闭环统计`
                  : '问题编号自动生成，登记后进入「已登记」状态，等待分配责任人'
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
          <el-form-item label="问题标题" prop="title" class="span-2">
            <el-input
              v-model="form.title"
              maxlength="40"
              show-word-limit
              clearable
              placeholder="例如：整机满载运行时风扇噪声超出限值"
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

          <el-form-item label="问题等级" prop="level">
            <el-select v-model="form.level" placeholder="请选择问题等级">
              <el-option
                v-for="key in ISSUE_LEVEL_ORDER"
                :key="key"
                :label="`${ISSUE_LEVEL_META[key].label}级问题`"
                :value="key"
              />
            </el-select>
          </el-form-item>

          <el-form-item label="整改负责人" prop="owner">
            <el-select v-model="form.owner" placeholder="请选择负责人" clearable @change="handleOwnerChange">
              <el-option
                v-for="person in OWNER_OPTIONS"
                :key="person.name"
                :label="`${person.name} · ${person.role}`"
                :value="person.name"
              />
            </el-select>
          </el-form-item>

          <el-form-item label="责任部门" prop="department">
            <el-select v-model="form.department" placeholder="选择负责人后自动带出">
              <el-option v-for="dept in DEPARTMENTS" :key="dept" :label="dept" :value="dept" />
            </el-select>
          </el-form-item>

          <el-form-item label="发现日期" prop="foundDate">
            <el-date-picker
              v-model="form.foundDate"
              type="date"
              value-format="YYYY-MM-DD"
              format="YYYY年MM月DD日"
              placeholder="请选择发现日期"
            />
          </el-form-item>

          <el-form-item label="计划解决日期" prop="planDate">
            <el-date-picker
              v-model="form.planDate"
              type="date"
              value-format="YYYY-MM-DD"
              format="YYYY年MM月DD日"
              placeholder="请选择计划解决日期"
              :disabled-date="
                (date) => {
                  const start = form.foundDate ? new Date(form.foundDate) : null
                  return start ? date.getTime() < start.getTime() : false
                }
              "
            />
          </el-form-item>

          <el-form-item label="处理状态" prop="status" class="span-2">
            <div class="status-picker" role="radiogroup" aria-label="处理状态">
              <button
                v-for="key in ISSUE_STATUS_ORDER"
                :key="key"
                type="button"
                role="radio"
                class="status-option"
                :class="{ 'is-active': form.status === key }"
                :aria-checked="form.status === key"
                @click="form.status = key; handleStatusChange()"
              >
                <i :style="{ background: ISSUE_STATUS_META[key].color }"></i>
                {{ ISSUE_STATUS_META[key].label }}
              </button>
            </div>
          </el-form-item>

          <p class="form-hint span-2">
            闭环规则：状态为「整改中 / 待验证 / 已关闭」时必须填写整改措施；问题至少进入「待验证」后才能填写验证结果并关闭。重置为「已登记」或「已分配」会重新开始闭环流程。
          </p>

          <el-form-item label="整改措施" prop="measure" class="span-2">
            <el-input
              v-model="form.measure"
              type="textarea"
              :rows="2"
              maxlength="200"
              show-word-limit
              resize="none"
              placeholder="说明根因分析、具体整改动作与责任人"
            />
          </el-form-item>

          <el-form-item label="验证结果（选填）" prop="verifyResult" class="span-2">
            <el-input
              v-model="form.verifyResult"
              type="textarea"
              :rows="2"
              maxlength="200"
              show-word-limit
              resize="none"
              placeholder="记录复测方式、数据与结论；也可在详情中通过「复测通过并关闭」自动写入"
            />
          </el-form-item>

          <el-form-item label="问题描述" prop="description" class="span-2">
            <el-input
              v-model="form.description"
              type="textarea"
              :rows="2"
              maxlength="200"
              show-word-limit
              resize="none"
              placeholder="描述问题现象、复现条件、影响范围与发现阶段"
            />
          </el-form-item>
        </div>
        <p v-if="formError" class="form-error-text">{{ formError }}</p>
      </el-form>

      <template #footer>
        <div class="pf-dlg-footer">
          <span class="pf-dlg-footer__tip">
            {{
              ['critical', 'high'].includes(form.level)
                ? '未关闭的严重 / 高级别问题会使所属项目进入「关注」健康度'
                : '数据保存在当前浏览器本地，刷新页面不会丢失'
            }}
          </span>
          <div class="pf-dlg-footer__actions">
            <el-button @click="dialogVisible = false">取消</el-button>
            <el-button type="primary" @click="handleSubmit">
              {{ editingIssue ? '保存修改' : '登记问题' }}
            </el-button>
          </div>
        </div>
      </template>
    </el-dialog>
  </div>
</template>

<style scoped>
.flow-card {
  padding: 16px 20px 18px;
  margin-bottom: 14px;
}

.flow-card__head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 6px 14px;
  margin-bottom: 12px;
}

.flow-strip {
  display: grid;
  grid-template-columns: repeat(6, minmax(0, 1fr));
  gap: 8px;
  list-style: none;
}

.flow-step {
  position: relative;
  display: flex;
  align-items: flex-start;
  gap: 8px;
  min-width: 0;
  padding: 10px 10px 10px 9px;
  border-radius: 12px;
  border: 1px solid var(--pf-line-soft);
  background: #fafbfd;
}

.flow-step__index {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 22px;
  height: 22px;
  border-radius: 7px;
  background: var(--pf-primary-soft);
  color: var(--pf-primary);
  font-family: 'Inter', var(--pf-font);
  font-size: 11px;
  font-weight: 700;
  flex: none;
}

.flow-step__text {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
  line-height: 1.35;
}

.flow-step__text strong {
  font-size: 12.5px;
  font-weight: 700;
  color: var(--pf-ink);
  white-space: nowrap;
}

.flow-step__text span {
  font-size: 10.8px;
  line-height: 1.5;
  color: var(--pf-muted);
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

.flow-step__count {
  position: absolute;
  top: 8px;
  right: 8px;
  min-width: 21px;
  height: 20px;
  padding: 0 5px;
  border-radius: 6px;
  background: #eef3ff;
  color: var(--pf-primary-700);
  font-family: 'Inter', var(--pf-font);
  font-size: 11px;
  font-style: normal;
  font-weight: 700;
  line-height: 20px;
  text-align: center;
}

.flow-step__count.is-zero {
  background: #f1f3f8;
  color: var(--pf-faint);
}

.flow-step:nth-child(1) .flow-step__text,
.flow-step:nth-child(2) .flow-step__text {
  padding-right: 0;
}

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

.verify-preview {
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
  font-size: 12px;
  line-height: 1.55;
  color: var(--pf-ink-2);
}

.verify-preview.is-pass {
  color: #0b7a53;
}

.verify-preview.is-reject {
  color: #c8323a;
}

.verify-empty {
  font-size: 12px;
  color: var(--pf-faint);
}

.empty-state__action {
  margin-top: 14px;
}

.status-picker {
  display: flex;
  flex-wrap: wrap;
  gap: 7px;
  width: 100%;
}

.status-option {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 32px;
  padding: 0 11px;
  border: 1px solid #dfe5ef;
  border-radius: 10px;
  background: #ffffff;
  color: var(--pf-ink-2);
  font-size: 12px;
  font-weight: 600;
  white-space: nowrap;
  transition:
    border-color 0.18s ease,
    background-color 0.18s ease,
    color 0.18s ease;
}

.status-option i {
  width: 6px;
  height: 6px;
  border-radius: 50%;
}

.status-option:hover {
  border-color: #c4d1e8;
  background: #f9fbff;
}

.status-option.is-active {
  border-color: var(--pf-primary);
  background: var(--pf-primary-soft);
  color: var(--pf-primary-700);
  box-shadow: 0 0 0 2px rgba(47, 107, 255, 0.1);
}

/* 抽屉（与其他详情抽屉共享结构类名，样式独立定义） */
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

.mini-flow {
  display: grid;
  grid-template-columns: repeat(6, minmax(0, 1fr));
  margin-top: 16px;
  padding: 12px 8px 10px;
  border-radius: 14px;
  border: 1px solid var(--pf-line-soft);
  background: #f9fafc;
  list-style: none;
}

.mini-flow__step {
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 5px;
  min-width: 0;
}

.mini-flow__step::before {
  content: '';
  position: absolute;
  top: 10px;
  left: calc(-50% + 12px);
  right: calc(50% + 12px);
  height: 2px;
  background: #e3e8f1;
}

.mini-flow__step:first-child::before {
  display: none;
}

.mini-flow__step.is-done::before,
.mini-flow__step.is-current::before {
  background: #b5e2cf;
}

.mini-flow__dot {
  position: relative;
  z-index: 1;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 22px;
  height: 22px;
  border-radius: 50%;
  background: #ffffff;
  border: 2px solid #d8dfeb;
  color: var(--pf-faint);
  font-family: 'Inter', var(--pf-font);
  font-size: 10px;
  font-weight: 700;
}

.mini-flow__step.is-done .mini-flow__dot {
  border-color: #12a56b;
  color: #12a56b;
  background: #e8f8f1;
  font-size: 14px;
}

.mini-flow__step.is-current .mini-flow__dot {
  border-color: #2f6bff;
  background: #2f6bff;
  color: #ffffff;
  box-shadow: 0 0 0 3px rgba(47, 107, 255, 0.14);
}

.mini-flow__label {
  font-size: 11px;
  font-weight: 600;
  color: var(--pf-faint);
  white-space: nowrap;
}

.mini-flow__step.is-done .mini-flow__label {
  color: var(--pf-ink-2);
}

.mini-flow__step.is-current .mini-flow__label {
  color: var(--pf-primary-700);
}

.tdrawer__meta {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 14px 16px;
  margin: 16px 0 0;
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

.owner-inline__name small {
  margin-left: 4px;
  font-size: 11px;
  font-weight: 400;
  color: var(--pf-faint);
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

.measure-box {
  padding: 12px 14px;
  border-radius: 12px;
  background: #f3f7ff;
  border: 1px solid #e2ebfb;
  font-size: 12.8px;
  line-height: 1.75;
  color: #33486e;
}

.measure-box.is-warn {
  background: #fff8f1;
  border-color: #f6e3c8;
  color: #8a5a1a;
}

.measure-box.is-pass {
  background: #f0faf5;
  border-color: #cfeadd;
  color: #0b6b4b;
}

.measure-box.is-reject {
  background: #fff5f5;
  border-color: #f6d3d5;
  color: #a8262d;
}

.measure-box.is-muted {
  background: #f8f9fc;
  border-color: var(--pf-line-soft);
  color: var(--pf-muted);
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

@media (max-width: 1280px) {
  .flow-step__text span {
    display: none;
  }
}

@media (max-width: 1080px) {
  .flow-strip {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }
}

@media (max-width: 620px) {
  .flow-strip {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}
</style>
