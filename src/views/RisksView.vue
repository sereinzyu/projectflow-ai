<script setup>
import { computed, nextTick, reactive, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import {
  CircleCheckFilled,
  Close,
  Delete,
  EditPen,
  Plus,
  Refresh,
  Search,
  Warning,
  WarningFilled,
} from '@element-plus/icons-vue'
import {
  DEMO_TODAY,
  OWNER_OPTIONS,
  RISK_CATEGORIES,
  RISK_IMPACT_META,
  RISK_IMPACT_ORDER,
  RISK_LEVEL_META,
  RISK_LEVEL_ORDER,
  RISK_PROBABILITY_META,
  RISK_PROBABILITY_ORDER,
  RISK_STATUS_META,
  RISK_STATUS_ORDER,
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
const levelFilter = ref('all')
const statusFilter = ref('all')
const categoryFilter = ref('all')

const activeRiskId = ref(null)
const detailVisible = ref(false)

const dialogVisible = ref(false)
const editingRisk = ref(null)
const formRef = ref(null)
const formError = ref('')

const PROB_WEIGHT = { high: 3, medium: 2, low: 1 }
const IMPACT_WEIGHT = { high: 3, medium: 2, low: 1 }

const stats = computed(() => store.riskStats)
const closedPercent = computed(() =>
  stats.value.total ? Math.round((stats.value.closed / stats.value.total) * 100) : 0,
)
const openCriticalHigh = computed(() => stats.value.openCritical + stats.value.openHigh)
const pendingOpenCount = computed(() => store.risks.filter((risk) => risk.status === 'open').length)

const projectOptions = computed(() =>
  store.projects.map((project) => ({
    value: project.id,
    label: `${project.name}（${project.id}）`,
  })),
)

function levelOf(risk) {
  return RISK_LEVEL_META[risk.level] || RISK_LEVEL_META.medium
}

function statusOf(risk) {
  return RISK_STATUS_META[risk.status] || RISK_STATUS_META.open
}

function projectOf(projectId) {
  return store.projectMap[projectId] || null
}

function severityMeta(probability, impact) {
  const score = (PROB_WEIGHT[probability] || 1) * (IMPACT_WEIGHT[impact] || 1)
  if (score >= 6) return { key: 'high', label: '高' }
  if (score >= 3) return { key: 'medium', label: '中' }
  return { key: 'low', label: '低' }
}

function dueText(risk) {
  if (risk.status === 'closed') return '已关闭'
  if (!risk.dueDate) return '未设置计划关闭日期'
  const info = getDueInfo(risk.dueDate, DEMO_TODAY)
  return `${formatMonthDay(risk.dueDate)} 前 · ${info.text}`
}

function dueTone(risk) {
  if (risk.status === 'closed') return 'done'
  if (!risk.dueDate) return 'normal'
  return getDueInfo(risk.dueDate, DEMO_TODAY).tone
}

const filteredRisks = computed(() => {
  const kw = keyword.value.trim().toLowerCase()
  return store.risks.filter((risk) => {
    if (projectFilter.value !== 'all' && risk.projectId !== projectFilter.value) return false
    if (levelFilter.value !== 'all' && risk.level !== levelFilter.value) return false
    if (statusFilter.value !== 'all' && risk.status !== statusFilter.value) return false
    if (categoryFilter.value !== 'all' && risk.category !== categoryFilter.value) return false
    if (!kw) return true
    return [risk.title, risk.id, risk.owner, risk.category, risk.measure, risk.description].some(
      (field) => String(field || '').toLowerCase().includes(kw),
    )
  })
})

const hasActiveFilter = computed(
  () =>
    Boolean(keyword.value.trim()) ||
    projectFilter.value !== 'all' ||
    levelFilter.value !== 'all' ||
    statusFilter.value !== 'all' ||
    categoryFilter.value !== 'all',
)

/** 风险矩阵：未关闭风险按「发生概率 × 影响程度」分布 */
const matrixRows = computed(() => {
  const open = store.risks.filter((risk) => risk.status !== 'closed')
  return RISK_PROBABILITY_ORDER.map((prob) => ({
    prob,
    label: RISK_PROBABILITY_META[prob].label,
    cells: RISK_IMPACT_ORDER.map((impact) => {
      const list = open.filter((risk) => risk.probability === prob && risk.impact === impact)
      return {
        impact,
        count: list.length,
        titles: list.map((risk) => `${risk.id} ${risk.title}`),
        severity: severityMeta(prob, impact),
      }
    }),
  }))
})

const matrixOpenTotal = computed(() =>
  matrixRows.value.reduce(
    (sum, row) => sum + row.cells.reduce((cellSum, cell) => cellSum + cell.count, 0),
    0,
  ),
)

/** 风险类型分布 */
const categoryStats = computed(() => {
  const list = RISK_CATEGORIES.map((category) => {
    const items = store.risks.filter((risk) => risk.category === category)
    return {
      category,
      count: items.length,
      open: items.filter((risk) => risk.status !== 'closed').length,
    }
  }).filter((item) => item.count > 0)
  return list.sort((a, b) => b.count - a.count || b.open - a.open)
})

const maxCategoryCount = computed(() =>
  Math.max(1, ...categoryStats.value.map((item) => item.count)),
)

const activeRisk = computed(() =>
  activeRiskId.value ? store.risks.find((risk) => risk.id === activeRiskId.value) || null : null,
)

const activeRiskSeverity = computed(() =>
  activeRisk.value
    ? severityMeta(activeRisk.value.probability, activeRisk.value.impact)
    : { key: 'low', label: '低' },
)

function clearFilters() {
  keyword.value = ''
  projectFilter.value = 'all'
  levelFilter.value = 'all'
  statusFilter.value = 'all'
  categoryFilter.value = 'all'
}

function openDetail(risk) {
  if (!risk) return
  activeRiskId.value = risk.id
  detailVisible.value = true
}

function handleDrawerClosed() {
  activeRiskId.value = null
}

function rowClassName({ row }) {
  return row.id === activeRiskId.value ? 'is-highlight' : ''
}

function applyQuery() {
  const q = route.query
  projectFilter.value =
    typeof q.project === 'string' && store.projectMap[q.project] ? q.project : 'all'
  levelFilter.value =
    typeof q.level === 'string' && RISK_LEVEL_ORDER.includes(q.level) ? q.level : 'all'
  statusFilter.value =
    typeof q.status === 'string' && RISK_STATUS_ORDER.includes(q.status) ? q.status : 'all'
  categoryFilter.value =
    typeof q.category === 'string' && RISK_CATEGORIES.includes(q.category) ? q.category : 'all'
  keyword.value = ''
  if (typeof q.risk === 'string') {
    const risk = store.risks.find((item) => item.id === q.risk)
    if (risk) openDetail(risk)
  }
}

watch(() => route.query, applyQuery, { immediate: true })

function handleStatus(status) {
  if (!activeRisk.value || activeRisk.value.status === status) return
  const updated = store.updateRisk(activeRisk.value.id, { status })
  if (updated) {
    ElMessage({
      type: 'success',
      message: `风险「${updated.title}」状态已更新为「${RISK_STATUS_META[status].label}」`,
      duration: 2400,
    })
  }
}

// ---------------- 表单 ----------------
const createInitialForm = () => ({
  title: '',
  projectId: '',
  category: '需求变更',
  level: 'medium',
  probability: 'medium',
  impact: 'medium',
  owner: '',
  status: 'open',
  createdDate: DEMO_TODAY,
  dueDate: '',
  measure: '',
  description: '',
})

const form = reactive(createInitialForm())

function validateDueDate(_rule, value, callback) {
  if (!value) {
    callback(new Error('请选择计划关闭日期'))
    return
  }
  if (form.createdDate && value < form.createdDate) {
    callback(new Error('计划关闭日期不能早于登记日期'))
    return
  }
  callback()
}

const rules = {
  title: [
    { required: true, message: '请输入风险标题', trigger: 'blur' },
    { min: 2, max: 40, message: '风险标题长度需在 2 到 40 个字符之间', trigger: 'blur' },
  ],
  projectId: [{ required: true, message: '请选择所属项目', trigger: 'change' }],
  category: [{ required: true, message: '请选择风险类型', trigger: 'change' }],
  level: [{ required: true, message: '请选择风险等级', trigger: 'change' }],
  probability: [{ required: true, message: '请选择发生概率', trigger: 'change' }],
  impact: [{ required: true, message: '请选择影响程度', trigger: 'change' }],
  owner: [{ required: true, message: '请选择风险负责人', trigger: 'change' }],
  status: [{ required: true, message: '请选择处理状态', trigger: 'change' }],
  createdDate: [{ required: true, message: '请选择登记日期', trigger: 'change' }],
  dueDate: [{ validator: validateDueDate, trigger: 'change' }],
  measure: [
    { required: true, message: '请填写应对措施', trigger: 'blur' },
    { min: 5, max: 200, message: '应对措施长度需在 5 到 200 个字符之间', trigger: 'blur' },
  ],
  description: [
    { required: true, message: '请填写风险描述', trigger: 'blur' },
    { min: 5, max: 200, message: '风险描述长度需在 5 到 200 个字符之间', trigger: 'blur' },
  ],
}

const formSeverity = computed(() => severityMeta(form.probability, form.impact))

function openCreate() {
  editingRisk.value = null
  Object.assign(form, createInitialForm())
  if (projectFilter.value !== 'all' && store.projectMap[projectFilter.value]) {
    form.projectId = projectFilter.value
  }
  formError.value = ''
  dialogVisible.value = true
  nextTick(() => formRef.value?.clearValidate())
}

function openEdit(risk) {
  if (!risk) return
  editingRisk.value = risk
  Object.assign(form, {
    title: risk.title || '',
    projectId: risk.projectId || '',
    category: RISK_CATEGORIES.includes(risk.category) ? risk.category : '其他',
    level: risk.level || 'medium',
    probability: risk.probability || 'medium',
    impact: risk.impact || 'medium',
    owner: risk.owner || '',
    status: risk.status || 'open',
    createdDate: risk.createdDate || DEMO_TODAY,
    dueDate: risk.dueDate || '',
    measure: risk.measure || '',
    description: risk.description || '',
  })
  formError.value = ''
  dialogVisible.value = true
  nextTick(() => formRef.value?.clearValidate())
}

function handleSubmit() {
  if (!formRef.value) return
  formError.value = ''
  formRef.value.validate((valid) => {
    if (!valid) return
    const payload = { ...form }
    if (editingRisk.value) {
      const updated = store.updateRisk(editingRisk.value.id, payload)
      if (!updated) {
        formError.value = '未找到要更新的风险，可能已被删除'
        return
      }
      dialogVisible.value = false
      ElMessage({ type: 'success', message: `风险「${updated.title}」已更新`, duration: 2400 })
    } else {
      const created = store.addRisk(payload)
      dialogVisible.value = false
      ElMessage({
        type: 'success',
        message: `已登记${RISK_LEVEL_META[created.level].label}「${created.title}」，编号 ${created.id}`,
        duration: 2600,
      })
    }
  })
}

async function handleDelete(risk) {
  if (!risk) return
  try {
    await ElMessageBox.confirm(
      `确定删除风险「${risk.title}」吗？删除后所属项目的健康度会重新计算。`,
      '删除风险',
      { type: 'warning', confirmButtonText: '确认删除', cancelButtonText: '取消' },
    )
  } catch {
    return
  }
  const deleted = store.deleteRisk(risk.id)
  if (deleted) {
    if (activeRiskId.value === risk.id) detailVisible.value = false
    ElMessage({ type: 'success', message: `已删除风险「${deleted.title}」`, duration: 2400 })
  }
}

const STATUS_FLOW = {
  open: [{ label: '开始跟踪', status: 'tracking', type: 'primary' }],
  tracking: [
    { label: '开始应对', status: 'mitigating', type: 'primary' },
    { label: '关闭风险', status: 'closed', type: 'default' },
  ],
  mitigating: [
    { label: '转为跟踪中', status: 'tracking', type: 'default' },
    { label: '关闭风险', status: 'closed', type: 'default' },
  ],
  closed: [{ label: '重新打开', status: 'tracking', type: 'default' }],
}
</script>

<template>
  <div class="pf-page risks-view">
    <PageHeader
      eyebrow="风险与智能 · RISK REGISTER"
      title="风险管理"
      description="登记并跟踪研发项目中的需求变更、供应链延迟、技术方案不成熟、测试未通过、交付时间延期等风险，未关闭的严重 / 高风险会让项目健康度变为「风险」。"
    >
      <template #actions>
        <el-button @click="clearFilters">重置筛选</el-button>
        <el-button type="primary" @click="openCreate">
          <el-icon><Plus /></el-icon>
          登记风险
        </el-button>
      </template>
    </PageHeader>

    <section class="stat-grid" aria-label="风险统计">
      <StatCard
        label="风险总数"
        :value="stats.total"
        suffix="条"
        :icon="Warning"
        tone="blue"
        :note="`未关闭 ${stats.open} 条 · 已关闭 ${stats.closed} 条`"
      />
      <StatCard
        label="高等级未关闭风险"
        :value="openCriticalHigh"
        suffix="条"
        :icon="WarningFilled"
        tone="rose"
        :note="`严重 ${stats.openCritical} 条 · 高 ${stats.openHigh} 条，将触发项目风险预警`"
      />
      <StatCard
        label="应对中风险"
        :value="stats.mitigating"
        suffix="条"
        :icon="Refresh"
        tone="amber"
        :note="`跟踪中 ${stats.tracking} 条 · 待处理 ${pendingOpenCount} 条`"
      />
      <StatCard
        label="已关闭风险"
        :value="stats.closed"
        suffix="条"
        :icon="CircleCheckFilled"
        tone="green"
        :note="`风险关闭率 ${closedPercent}%`"
      />
    </section>

    <section class="pf-card toolbar-card">
      <div class="toolbar">
        <el-input
          v-model="keyword"
          class="toolbar__search"
          placeholder="搜索风险标题、编号、负责人或措施"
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
        <el-select v-model="levelFilter" class="toolbar__select" placeholder="风险等级">
          <el-option label="全部等级" value="all" />
          <el-option
            v-for="key in RISK_LEVEL_ORDER"
            :key="key"
            :label="RISK_LEVEL_META[key].label"
            :value="key"
          />
        </el-select>
        <el-select v-model="statusFilter" class="toolbar__select" placeholder="处理状态">
          <el-option label="全部状态" value="all" />
          <el-option
            v-for="key in RISK_STATUS_ORDER"
            :key="key"
            :label="RISK_STATUS_META[key].label"
            :value="key"
          />
        </el-select>
        <el-select v-model="categoryFilter" class="toolbar__select" placeholder="风险类型">
          <el-option label="全部类型" value="all" />
          <el-option v-for="cat in RISK_CATEGORIES" :key="cat" :label="cat" :value="cat" />
        </el-select>
        <el-button v-if="hasActiveFilter" text type="primary" @click="clearFilters">清空筛选</el-button>
        <span class="toolbar__spacer"></span>
        <span class="toolbar__count">
          共 <strong>{{ filteredRisks.length }}</strong> 条风险
          <template v-if="hasActiveFilter">（全部 {{ stats.total }} 条）</template>
        </span>
      </div>
    </section>

    <!-- 风险矩阵 + 类型分布 -->
    <section class="risk-insight-grid" aria-label="风险分布分析">
      <article class="pf-card insight-card">
        <div class="section-head">
          <div>
            <h3 class="section-head__title">风险矩阵</h3>
            <p class="section-head__sub">
              按「发生概率 × 影响程度」分布未关闭风险（共 {{ matrixOpenTotal }} 条），单元格颜色表示综合风险高低
            </p>
          </div>
          <div class="matrix-legend" aria-hidden="true">
            <span><i class="is-high"></i>高风险</span>
            <span><i class="is-medium"></i>中风险</span>
            <span><i class="is-low"></i>低风险</span>
          </div>
        </div>

        <div class="matrix">
          <span class="matrix__corner">概率 / 影响</span>
          <span
            v-for="impact in RISK_IMPACT_ORDER"
            :key="`head-${impact}`"
            class="matrix__head"
          >
            {{ RISK_IMPACT_META[impact].label }}影响
          </span>
          <template v-for="row in matrixRows" :key="row.prob">
            <span class="matrix__row-label">{{ row.label }}概率</span>
            <div
              v-for="cell in row.cells"
              :key="`${row.prob}-${cell.impact}`"
              class="matrix__cell"
              :class="[`is-${cell.severity.key}`, { 'is-empty': !cell.count }]"
              :title="cell.titles.length ? cell.titles.join('、') : '暂无未关闭风险'"
            >
              <strong>{{ cell.count }}</strong>
              <span>{{ cell.severity.label }}风险</span>
            </div>
          </template>
        </div>
      </article>

      <article class="pf-card insight-card">
        <div class="section-head">
          <div>
            <h3 class="section-head__title">风险类型分布</h3>
            <p class="section-head__sub">按风险类型统计全部登记记录，括号内为未关闭数量</p>
          </div>
        </div>

        <div v-if="categoryStats.length" class="cat-list">
          <div v-for="item in categoryStats" :key="item.category" class="cat-row">
            <div class="cat-row__top">
              <span class="cat-row__name">{{ item.category }}</span>
              <strong>
                {{ item.count }} 条
                <small v-if="item.open">未关闭 {{ item.open }}</small>
              </strong>
            </div>
            <div class="cat-row__bar">
              <i :style="{ width: `${Math.round((item.count / maxCategoryCount) * 100)}%` }"></i>
            </div>
          </div>
        </div>
        <div v-else class="insight-empty">暂无风险记录，点击「登记风险」新增第一条风险。</div>
      </article>
    </section>

    <section class="pf-card pf-table-card">
      <div class="pf-table-card__head">
        <div>
          <h3 class="pf-table-card__title">风险登记册</h3>
          <p class="pf-table-card__sub">点击任意行查看风险详情、应对措施与状态流转</p>
        </div>
      </div>

      <el-table
        :data="filteredRisks"
        row-key="id"
        class="pf-table is-clickable"
        :row-class-name="rowClassName"
        @row-click="openDetail"
      >
        <el-table-column label="风险" min-width="210">
          <template #default="{ row }">
            <div class="cell-main">
              <span class="cell-title cell-title--clamp">{{ row.title }}</span>
              <span class="cell-meta">
                <span class="cell-code">{{ row.id }}</span>
                <em>·</em>
                <span>{{ row.category }}</span>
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

        <el-table-column label="等级" width="90">
          <template #default="{ row }">
            <MetaTag :meta="levelOf(row)" />
          </template>
        </el-table-column>

        <el-table-column label="概率/影响" width="92">
          <template #default="{ row }">
            <div class="factor-pair">
              <span
                class="factor-pill"
                :style="{
                  color: RISK_PROBABILITY_META[row.probability]?.color,
                  background: RISK_PROBABILITY_META[row.probability]?.bg,
                }"
              >
                {{ RISK_PROBABILITY_META[row.probability]?.label || '—' }}
              </span>
              <em>/</em>
              <span
                class="factor-pill"
                :style="{
                  color: RISK_IMPACT_META[row.impact]?.color,
                  background: RISK_IMPACT_META[row.impact]?.bg,
                }"
              >
                {{ RISK_IMPACT_META[row.impact]?.label || '—' }}
              </span>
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
              <span class="owner-inline__name">{{ row.owner || '待指派' }}</span>
            </div>
          </template>
        </el-table-column>

        <el-table-column label="应对措施" min-width="190">
          <template #default="{ row }">
            <span v-if="row.measure" class="cell-desc">{{ row.measure }}</span>
            <span v-else class="measure-empty">尚未填写应对措施</span>
          </template>
        </el-table-column>

        <el-table-column label="状态" width="86">
          <template #default="{ row }">
            <MetaTag :meta="statusOf(row)" />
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
            <p class="empty-state__title">{{ hasActiveFilter ? '没有符合条件的风险' : '还没有风险记录' }}</p>
            <p class="empty-state__desc">
              {{
                hasActiveFilter
                  ? '可尝试清空筛选条件，或调整风险等级、状态与项目筛选。'
                  : '点击「登记风险」记录项目风险，及时制定应对措施。'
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
              登记风险
            </el-button>
          </div>
        </template>
      </el-table>
    </section>

    <!-- 风险详情抽屉 -->
    <el-drawer
      v-model="detailVisible"
      size="480px"
      :with-header="false"
      class="pf-detail-drawer pf-task-drawer"
      append-to-body
      @closed="handleDrawerClosed"
    >
      <template v-if="activeRisk">
        <div class="tdrawer">
          <header class="tdrawer__head">
            <div class="tdrawer__tags">
              <MetaTag :meta="levelOf(activeRisk)" />
              <MetaTag :meta="statusOf(activeRisk)" />
              <span class="cell-code">{{ activeRisk.id }}</span>
            </div>
            <button type="button" class="tdrawer__close" aria-label="关闭" @click="detailVisible = false">
              <el-icon><Close /></el-icon>
            </button>
          </header>

          <div class="tdrawer__body">
            <h2 class="tdrawer__title">{{ activeRisk.title }}</h2>
            <p class="tdrawer__project">
              所属项目：
              <button
                v-if="activeRisk.projectId"
                type="button"
                class="project-link"
                @click="activeRisk.projectId && store.openProject(activeRisk.projectId)"
              >
                {{ projectOf(activeRisk.projectId)?.name || '未找到项目' }}
              </button>
              <span v-else class="is-muted">未关联项目</span>
            </p>

            <section class="score-card" :class="`is-${activeRiskSeverity.key}`">
              <div class="score-card__item">
                <span>发生概率</span>
                <strong>
                  {{ RISK_PROBABILITY_META[activeRisk.probability]?.label || '—' }}
                </strong>
              </div>
              <span class="score-card__times">×</span>
              <div class="score-card__item">
                <span>影响程度</span>
                <strong>{{ RISK_IMPACT_META[activeRisk.impact]?.label || '—' }}</strong>
              </div>
              <span class="score-card__result">综合 {{ activeRiskSeverity.label }}风险</span>
            </section>

            <dl class="tdrawer__meta">
              <div>
                <dt>风险类型</dt>
                <dd>{{ activeRisk.category }}</dd>
              </div>
              <div>
                <dt>风险负责人</dt>
                <dd>
                  <span class="owner-inline">
                    <span
                      class="owner-inline__avatar"
                      :style="{
                        background: getOwnerMeta(activeRisk.owner).bg,
                        color: getOwnerMeta(activeRisk.owner).color,
                      }"
                    >
                      {{ activeRisk.owner.slice(-1) || '?' }}
                    </span>
                    <span class="owner-inline__name">
                      {{ activeRisk.owner || '待指派' }}
                      <small>{{ getOwnerMeta(activeRisk.owner).role }}</small>
                    </span>
                  </span>
                </dd>
              </div>
              <div>
                <dt>登记日期</dt>
                <dd>{{ formatDotDate(activeRisk.createdDate) }}</dd>
              </div>
              <div>
                <dt>计划关闭日期</dt>
                <dd :class="dueTone(activeRisk) === 'overdue' ? 'is-overdue' : ''">
                  {{ activeRisk.dueDate ? formatDotDate(activeRisk.dueDate) : '未设置' }}
                  <small>（{{ dueText(activeRisk) }}）</small>
                </dd>
              </div>
            </dl>

            <section class="tdrawer__block">
              <h3>风险描述</h3>
              <p>{{ activeRisk.description || '暂无风险描述。' }}</p>
            </section>

            <section class="tdrawer__block">
              <h3>应对措施</h3>
              <div v-if="activeRisk.measure" class="measure-box">{{ activeRisk.measure }}</div>
              <div v-else class="measure-box is-warn">
                尚未制定应对措施，建议尽快补充责任人、完成时间与验证标准。
              </div>
            </section>

            <section class="tdrawer__block">
              <h3>状态流转</h3>
              <div class="tdrawer__flow">
                <el-button
                  v-for="action in STATUS_FLOW[activeRisk.status] || []"
                  :key="action.status + action.label"
                  :type="action.type"
                  @click="handleStatus(action.status)"
                >
                  {{ action.label }}
                </el-button>
              </div>
              <p class="tdrawer__hint">
                未关闭的严重 / 高风险会让所属项目健康度变为「风险」，中风险或严重 / 高级别未关闭问题会让项目进入「关注」。
              </p>
            </section>
          </div>

          <footer class="tdrawer__foot">
            <el-button type="danger" plain @click="handleDelete(activeRisk)">
              <el-icon><Delete /></el-icon>
              删除风险
            </el-button>
            <el-button type="primary" @click="openEdit(activeRisk)">
              <el-icon><EditPen /></el-icon>
              编辑风险
            </el-button>
          </footer>
        </div>
      </template>
    </el-drawer>

    <!-- 登记 / 编辑风险 -->
    <el-dialog
      v-model="dialogVisible"
      width="700px"
      top="5vh"
      :close-on-click-modal="false"
      append-to-body
    >
      <template #header>
        <div class="pf-dlg-head">
          <span class="pf-dlg-head__icon tone-rose">
            <el-icon><Warning /></el-icon>
          </span>
          <div>
            <h3 class="pf-dlg-head__title">{{ editingRisk ? '编辑风险' : '登记风险' }}</h3>
            <p class="pf-dlg-head__desc">
              {{
                editingRisk
                  ? `风险编号 ${editingRisk.id} · 更新等级、状态或措施后，项目健康度会重新计算`
                  : '风险编号自动生成，登记后进入风险登记册并参与项目健康度评估'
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
          <el-form-item label="风险标题" prop="title" class="span-2">
            <el-input
              v-model="form.title"
              maxlength="40"
              show-word-limit
              clearable
              placeholder="例如：备选加热模组供应商产能不足"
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

          <el-form-item label="风险类型" prop="category">
            <el-select v-model="form.category" placeholder="请选择风险类型">
              <el-option v-for="cat in RISK_CATEGORIES" :key="cat" :label="cat" :value="cat" />
            </el-select>
          </el-form-item>

          <el-form-item label="风险等级" prop="level">
            <el-select v-model="form.level" placeholder="请选择风险等级">
              <el-option
                v-for="key in RISK_LEVEL_ORDER"
                :key="key"
                :label="RISK_LEVEL_META[key].label"
                :value="key"
              />
            </el-select>
          </el-form-item>

          <el-form-item label="风险负责人" prop="owner">
            <el-select v-model="form.owner" placeholder="请选择负责人" clearable>
              <el-option
                v-for="person in OWNER_OPTIONS"
                :key="person.name"
                :label="`${person.name} · ${person.role}`"
                :value="person.name"
              />
            </el-select>
          </el-form-item>

          <el-form-item label="发生概率" prop="probability">
            <el-select v-model="form.probability" placeholder="请选择发生概率">
              <el-option
                v-for="key in RISK_PROBABILITY_ORDER"
                :key="key"
                :label="`${RISK_PROBABILITY_META[key].label}概率`"
                :value="key"
              />
            </el-select>
          </el-form-item>

          <el-form-item label="影响程度" prop="impact">
            <el-select v-model="form.impact" placeholder="请选择影响程度">
              <el-option
                v-for="key in RISK_IMPACT_ORDER"
                :key="key"
                :label="`${RISK_IMPACT_META[key].label}影响`"
                :value="key"
              />
            </el-select>
          </el-form-item>

          <el-form-item label="处理状态" prop="status">
            <el-select v-model="form.status" placeholder="请选择处理状态">
              <el-option
                v-for="key in RISK_STATUS_ORDER"
                :key="key"
                :label="RISK_STATUS_META[key].label"
                :value="key"
              />
            </el-select>
          </el-form-item>

          <el-form-item label="登记日期" prop="createdDate">
            <el-date-picker
              v-model="form.createdDate"
              type="date"
              value-format="YYYY-MM-DD"
              format="YYYY年MM月DD日"
              placeholder="请选择登记日期"
            />
          </el-form-item>

          <el-form-item label="计划关闭日期" prop="dueDate">
            <el-date-picker
              v-model="form.dueDate"
              type="date"
              value-format="YYYY-MM-DD"
              format="YYYY年MM月DD日"
              placeholder="请选择计划关闭日期"
              :disabled-date="
                (date) => {
                  const start = form.createdDate ? new Date(form.createdDate) : null
                  return start ? date.getTime() < start.getTime() : false
                }
              "
            />
          </el-form-item>

          <p class="form-hint span-2">
            当前评估：{{ RISK_PROBABILITY_META[form.probability].label }}概率 ×
            {{ RISK_IMPACT_META[form.impact].label }}影响 =
            {{ formSeverity.label }}风险；风险等级由人工判定，两者不一致时会在详情中同时展示原始取值。
          </p>

          <el-form-item label="应对措施" prop="measure" class="span-2">
            <el-input
              v-model="form.measure"
              type="textarea"
              :rows="2"
              maxlength="200"
              show-word-limit
              resize="none"
              placeholder="说明具体的规避、缓解或应急措施，以及责任人与完成时间"
            />
          </el-form-item>

          <el-form-item label="风险描述" prop="description" class="span-2">
            <el-input
              v-model="form.description"
              type="textarea"
              :rows="2"
              maxlength="200"
              show-word-limit
              resize="none"
              placeholder="描述风险发生的背景、触发条件与可能造成的影响"
            />
          </el-form-item>
        </div>
        <p v-if="formError" class="form-error-text">{{ formError }}</p>
      </el-form>

      <template #footer>
        <div class="pf-dlg-footer">
          <span class="pf-dlg-footer__tip">
            {{
              form.level === 'critical' || form.level === 'high'
                ? '未关闭的严重 / 高风险会使项目健康度变为「风险」'
                : '数据保存在当前浏览器本地，刷新页面不会丢失'
            }}
          </span>
          <div class="pf-dlg-footer__actions">
            <el-button @click="dialogVisible = false">取消</el-button>
            <el-button type="primary" @click="handleSubmit">
              {{ editingRisk ? '保存修改' : '登记风险' }}
            </el-button>
          </div>
        </div>
      </template>
    </el-dialog>
  </div>
</template>

<style scoped>
.risk-insight-grid {
  display: grid;
  grid-template-columns: minmax(0, 1.15fr) minmax(0, 0.85fr);
  gap: 14px;
  margin-bottom: 16px;
}

.insight-card {
  padding: 18px 20px;
  min-width: 0;
}

.insight-card .section-head {
  margin-bottom: 12px;
}

.matrix-legend {
  display: flex;
  align-items: center;
  gap: 10px;
  font-size: 11.5px;
  color: var(--pf-muted);
  white-space: nowrap;
}

.matrix-legend span {
  display: inline-flex;
  align-items: center;
  gap: 4px;
}

.matrix-legend i {
  width: 8px;
  height: 8px;
  border-radius: 3px;
}

.matrix-legend i.is-high {
  background: #ef6a6f;
}

.matrix-legend i.is-medium {
  background: #f0b04d;
}

.matrix-legend i.is-low {
  background: #5cc79b;
}

.matrix {
  display: grid;
  grid-template-columns: 74px repeat(3, minmax(0, 1fr));
  gap: 7px;
}

.matrix__corner,
.matrix__head,
.matrix__row-label {
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 11.5px;
  font-weight: 600;
  color: var(--pf-muted);
  white-space: nowrap;
}

.matrix__corner {
  font-size: 11px;
  color: var(--pf-faint);
}

.matrix__row-label {
  justify-content: flex-start;
  padding-left: 4px;
}

.matrix__cell {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 1px;
  min-height: 58px;
  padding: 7px 6px;
  border-radius: 12px;
  border: 1px solid transparent;
  transition:
    transform 0.16s ease,
    box-shadow 0.16s ease;
}

.matrix__cell:hover {
  transform: translateY(-1px);
  box-shadow: 0 6px 14px rgba(16, 24, 40, 0.08);
}

.matrix__cell strong {
  font-family: 'Inter', var(--pf-font);
  font-size: 21px;
  font-weight: 700;
  line-height: 1.1;
}

.matrix__cell span {
  font-size: 10.5px;
  font-weight: 600;
  opacity: 0.85;
}

.matrix__cell.is-high {
  background: #fdecec;
  border-color: #f9d2d4;
  color: #b4232b;
}

.matrix__cell.is-medium {
  background: #fff5e6;
  border-color: #f8e0bf;
  color: #a35c00;
}

.matrix__cell.is-low {
  background: #eaf8f2;
  border-color: #cdecdd;
  color: #0b7a53;
}

.matrix__cell.is-empty {
  background: #f7f9fc;
  border-color: #eef1f6;
  color: #a8b2c2;
}

.matrix__cell.is-empty strong {
  font-weight: 600;
  opacity: 0.7;
}

.cat-list {
  display: flex;
  flex-direction: column;
  gap: 11px;
}

.cat-row__top {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 10px;
  margin-bottom: 5px;
  font-size: 12.5px;
}

.cat-row__name {
  font-weight: 600;
  color: var(--pf-ink-2);
}

.cat-row__top strong {
  font-family: 'Inter', var(--pf-font);
  font-size: 12.5px;
  font-weight: 700;
  color: var(--pf-ink);
  white-space: nowrap;
}

.cat-row__top small {
  margin-left: 4px;
  font-family: var(--pf-font);
  font-size: 11px;
  font-weight: 500;
  color: var(--pf-muted);
}

.cat-row__bar {
  height: 7px;
  border-radius: 999px;
  background: #eef2f8;
  overflow: hidden;
}

.cat-row__bar i {
  display: block;
  height: 100%;
  border-radius: 999px;
  background: linear-gradient(90deg, #ffb45c, #f07a3f);
  transition: width 0.3s ease;
}

.insight-empty {
  padding: 34px 0;
  text-align: center;
  font-size: 12.5px;
  color: var(--pf-muted);
}

.factor-pair {
  display: inline-flex;
  align-items: center;
  gap: 4px;
}

.factor-pair em {
  font-style: normal;
  color: var(--pf-faint);
  font-size: 11px;
}

.factor-pill {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 22px;
  height: 21px;
  padding: 0 5px;
  border-radius: 6px;
  font-size: 11px;
  font-weight: 700;
}

.measure-empty {
  font-size: 12px;
  color: #b86a00;
  background: #fff4e3;
  padding: 3px 7px;
  border-radius: 6px;
  white-space: nowrap;
}

.empty-state__action {
  margin-top: 14px;
}

/* 抽屉（与任务详情抽屉同一套结构） */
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

.score-card {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px 10px;
  margin-top: 16px;
  padding: 13px 14px;
  border-radius: 14px;
  border: 1px solid #e8eefb;
  background: #f8faff;
}

.score-card.is-high {
  background: #fff8f8;
  border-color: #f8dcdd;
}

.score-card.is-medium {
  background: #fffcf5;
  border-color: #f5e4c8;
}

.score-card__item {
  display: flex;
  flex-direction: column;
  gap: 1px;
  line-height: 1.3;
}

.score-card__item span {
  font-size: 11px;
  color: var(--pf-muted);
}

.score-card__item strong {
  font-size: 14px;
  font-weight: 700;
  color: var(--pf-ink);
}

.score-card__times {
  font-family: 'Inter', var(--pf-font);
  font-size: 15px;
  font-weight: 700;
  color: var(--pf-faint);
}

.score-card__result {
  margin-left: auto;
  padding: 4px 9px;
  border-radius: 7px;
  background: #ffffff;
  border: 1px solid #e7ebf3;
  font-size: 11.5px;
  font-weight: 700;
  color: var(--pf-ink-2);
  white-space: nowrap;
}

.score-card.is-high .score-card__result {
  color: #b4232b;
  border-color: #f6c9cb;
}

.score-card.is-medium .score-card__result {
  color: #a35c00;
  border-color: #f2dab4;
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

@media (max-width: 1180px) {
  .risk-insight-grid {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
