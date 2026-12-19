<script setup>
import { computed, nextTick, reactive, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import {
  Close,
  Delete,
  Document,
  Download,
  EditPen,
  FolderOpened,
  List,
  MagicStick,
  Plus,
  Printer,
  Search,
  TrendCharts,
} from '@element-plus/icons-vue'
import {
  CURRENT_USER,
  DEMO_WEEK_LABEL,
} from '@/data/mock'
import { useProjectStore } from '@/stores/projectStore'
import {
  downloadTextFile,
  formatDateTime,
  getOwnerMeta,
} from '@/utils/format'
import PageHeader from '@/components/PageHeader.vue'
import StatCard from '@/components/StatCard.vue'
import WeeklyReportDialog from '@/components/WeeklyReportDialog.vue'

const store = useProjectStore()
const route = useRoute()
const router = useRouter()

const keyword = ref('')
const projectFilter = ref('all')

const activeReportId = ref(null)
const detailVisible = ref(false)

const dialogVisible = ref(false)
const editingReport = ref(null)
const formRef = ref(null)
const formError = ref('')

const weeklyDialogVisible = ref(false)

const SECTION_FIELDS = [
  { key: 'progress', index: '一', title: '项目进展总结' },
  { key: 'completed', index: '二', title: '本周完成任务' },
  { key: 'nextPlan', index: '三', title: '下周工作计划' },
  { key: 'risks', index: '四', title: '当前风险与问题' },
  { key: 'coordination', index: '五', title: '需要协调的事项' },
]

const projectOptions = computed(() =>
  store.projects.map((project) => ({
    value: project.id,
    label: `${project.name}（${project.id}）`,
  })),
)

function projectOf(projectId) {
  return store.projectMap[projectId] || null
}

const reports = computed(() => store.reports)

const filteredReports = computed(() => {
  const kw = keyword.value.trim().toLowerCase()
  return reports.value.filter((report) => {
    if (projectFilter.value === 'general') {
      if (report.projectId) return false
    } else if (projectFilter.value !== 'all' && report.projectId !== projectFilter.value) {
      return false
    }
    if (!kw) return true
    const project = projectOf(report.projectId)
    return [
      report.title,
      report.id,
      report.weekLabel,
      report.author,
      report.progress,
      report.completed,
      report.nextPlan,
      report.risks,
      report.coordination,
      project?.name || '',
    ].some((field) => String(field || '').toLowerCase().includes(kw))
  })
})

const hasActiveFilter = computed(
  () => Boolean(keyword.value.trim()) || projectFilter.value !== 'all',
)

const stats = computed(() => {
  const list = reports.value
  const general = list.filter((report) => !report.projectId).length
  const byProject = list.length - general
  const coveredProjectIds = new Set(
    list.map((report) => report.projectId).filter((id) => id && store.projectMap[id]),
  )
  const currentWeek = list.filter((report) =>
    String(report.weekLabel || '').includes(DEMO_WEEK_LABEL),
  ).length
  return {
    total: list.length,
    general,
    byProject,
    coveredProjects: coveredProjectIds.size,
    currentWeek,
  }
})

const activeReport = computed(() =>
  activeReportId.value
    ? store.reports.find((report) => report.id === activeReportId.value) || null
    : null,
)

function clearFilters() {
  keyword.value = ''
  projectFilter.value = 'all'
}

function openDetail(report) {
  if (!report) return
  activeReportId.value = report.id
  detailVisible.value = true
}

function handleDrawerClosed() {
  activeReportId.value = null
}

function rowClassName({ row }) {
  return row.id === activeReportId.value ? 'is-highlight' : ''
}

function applyQuery() {
  const q = route.query
  if (q.project === 'general') projectFilter.value = 'general'
  else projectFilter.value =
    typeof q.project === 'string' && store.projectMap[q.project] ? q.project : 'all'
  keyword.value = ''
  if (typeof q.report === 'string') {
    const report = store.reports.find((item) => item.id === q.report)
    if (report) openDetail(report)
  }
}

watch(() => route.query, applyQuery, { immediate: true })

// ---------------- 导出与打印 ----------------
const PRINT_STYLES = `
  * { box-sizing: border-box; }
  body { margin: 0; padding: 32px 40px; color: #1d2939; font-family: "Microsoft YaHei", "PingFang SC", "Noto Sans SC", sans-serif; font-size: 13px; line-height: 1.75; }
  .doc-head { display: flex; justify-content: space-between; align-items: flex-end; gap: 16px; padding-bottom: 14px; border-bottom: 2px solid #2f6bff; }
  .doc-head h1 { margin: 0 0 6px; font-size: 22px; line-height: 1.4; }
  .doc-head .brand { font-size: 11px; letter-spacing: .08em; color: #2f6bff; font-weight: 700; white-space: nowrap; }
  .meta { display: flex; flex-wrap: wrap; gap: 4px 18px; margin: 12px 0 20px; font-size: 12px; color: #667085; }
  section { margin-top: 18px; page-break-inside: avoid; }
  h2 { margin: 0 0 6px; font-size: 14.5px; color: #162033; }
  .content { white-space: pre-wrap; word-break: break-word; }
  footer { margin-top: 26px; padding-top: 10px; border-top: 1px dashed #d0d5dd; font-size: 11px; color: #98a2b3; }
  @media print { body { padding: 12mm 14mm; } }
`

function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, (ch) => {
    const map = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }
    return map[ch]
  })
}

function reportToMarkdown(report) {
  const project = projectOf(report.projectId)
  const lines = [
    `# ${report.title}`,
    '',
    `- 周报编号：${report.id}`,
    `- 统计范围：${project ? `${project.name}（${project.id}）` : '综合周报（全部项目）'}`,
    `- 周期：${report.weekLabel}`,
    `- 作者：${report.author}`,
    `- 生成时间：${report.generatedAt}`,
    '',
  ]
  for (const section of SECTION_FIELDS) {
    lines.push(`## ${section.index}、${section.title}`, '', report[section.key] || '—', '')
  }
  lines.push(
    '---',
    '',
    '> 说明：本内容来自 ProjectFlow AI 个人作品集模拟演示项目，企业、项目与人员均为虚构，仅用于展示周报生成与导出能力。',
    '',
  )
  return lines.join('\n')
}

function handleExport(report) {
  if (!report) return
  const safeTitle = `${report.id}-${String(report.title)
    .replace(/[\\/:*?"<>|\s]+/g, '_')
    .slice(0, 32)}`
  const ok = downloadTextFile(
    `${safeTitle}.md`,
    reportToMarkdown(report),
    'text/markdown;charset=utf-8',
  )
  if (ok) {
    ElMessage({
      type: 'success',
      message: `已导出 ${safeTitle}.md（Markdown 文本），可在浏览器下载目录中查看`,
      duration: 3000,
    })
  } else {
    ElMessage({ type: 'warning', message: '导出失败，当前浏览器可能不支持文件下载', duration: 2600 })
  }
}

function handlePrint(report) {
  if (!report) return
  const win = window.open('', '_blank', 'width=920,height=760')
  if (!win) {
    ElMessage({
      type: 'warning',
      message: '浏览器拦截了打印窗口，请允许本站打开新窗口后重试',
      duration: 3000,
    })
    return
  }
  const project = projectOf(report.projectId)
  const sectionsHtml = SECTION_FIELDS.map(
    (section) => `
      <section>
        <h2>${section.index}、${escapeHtml(section.title)}</h2>
        <div class="content">${escapeHtml(report[section.key] || '—')}</div>
      </section>`,
  ).join('')
  const html = `<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8" />
  <title>${escapeHtml(report.title)}</title>
  <style>${PRINT_STYLES}</style>
</head>
<body>
  <header class="doc-head">
    <div>
      <h1>${escapeHtml(report.title)}</h1>
      <div class="meta" style="margin: 0; font-size: 12px;">
        <span>编号 ${escapeHtml(report.id)}</span>
        <span>范围 ${escapeHtml(project ? project.name : '综合周报（全部项目）')}</span>
      </div>
    </div>
    <div class="brand">PROJECTFLOW AI · 项目周报</div>
  </header>
  <div class="meta">
    <span>周期：${escapeHtml(report.weekLabel)}</span>
    <span>作者：${escapeHtml(report.author)}</span>
    <span>生成时间：${escapeHtml(report.generatedAt)}</span>
  </div>
  ${sectionsHtml}
  <footer>说明：本内容来自 ProjectFlow AI 个人作品集模拟演示项目，企业与项目数据均为虚构，仅用于展示周报生成、导出与打印能力。</footer>
</body>
</html>`
  win.document.open()
  win.document.write(html)
  win.document.close()
  win.focus()
  win.setTimeout(() => {
    try {
      win.print()
    } catch {
      // 忽略部分浏览器在关闭预览后触发的打印异常
    }
  }, 320)
}

// ---------------- 新建 / 编辑周报 ----------------
const createInitialForm = () => ({
  title: '',
  projectId: '',
  weekLabel: DEMO_WEEK_LABEL,
  author: CURRENT_USER.name,
  progress: '',
  completed: '',
  nextPlan: '',
  risks: '',
  coordination: '',
})

const form = reactive(createInitialForm())

const rules = {
  title: [
    { required: true, message: '请输入周报标题', trigger: 'blur' },
    { min: 2, max: 60, message: '周报标题长度需在 2 到 60 个字符之间', trigger: 'blur' },
  ],
  weekLabel: [{ required: true, message: '请填写周次', trigger: 'blur' }],
  author: [{ required: true, message: '请填写作者', trigger: 'blur' }],
  progress: [
    { required: true, message: '请填写项目进展总结', trigger: 'blur' },
    { min: 5, max: 1200, message: '项目进展总结长度需在 5 到 1200 个字符之间', trigger: 'blur' },
  ],
  completed: [
    { required: true, message: '请填写本周完成任务', trigger: 'blur' },
    { min: 5, max: 1200, message: '本周完成任务长度需在 5 到 1200 个字符之间', trigger: 'blur' },
  ],
  nextPlan: [
    { required: true, message: '请填写下周工作计划', trigger: 'blur' },
    { min: 5, max: 1200, message: '下周工作计划长度需在 5 到 1200 个字符之间', trigger: 'blur' },
  ],
  risks: [
    { required: true, message: '请填写当前风险与问题', trigger: 'blur' },
    { min: 5, max: 1200, message: '当前风险与问题长度需在 5 到 1200 个字符之间', trigger: 'blur' },
  ],
  coordination: [
    { required: true, message: '请填写需要协调的事项', trigger: 'blur' },
    { min: 5, max: 1200, message: '需要协调的事项长度需在 5 到 1200 个字符之间', trigger: 'blur' },
  ],
}

function openCreate() {
  editingReport.value = null
  Object.assign(form, createInitialForm())
  if (
    projectFilter.value !== 'all' &&
    projectFilter.value !== 'general' &&
    store.projectMap[projectFilter.value]
  ) {
    form.projectId = projectFilter.value
  }
  formError.value = ''
  dialogVisible.value = true
  nextTick(() => formRef.value?.clearValidate())
}

function openEdit(report) {
  if (!report) return
  editingReport.value = report
  Object.assign(form, {
    title: report.title || '',
    projectId: report.projectId || '',
    weekLabel: report.weekLabel || DEMO_WEEK_LABEL,
    author: report.author || CURRENT_USER.name,
    progress: report.progress || '',
    completed: report.completed || '',
    nextPlan: report.nextPlan || '',
    risks: report.risks || '',
    coordination: report.coordination || '',
  })
  formError.value = ''
  dialogVisible.value = true
  nextTick(() => formRef.value?.clearValidate())
}

function handleProjectChange(projectId) {
  if (!projectId) {
    if (form.title && form.title.includes('周报')) {
      // 保留用户已填标题
    }
    return
  }
  const project = store.projectMap[projectId]
  if (project && !form.title.trim()) {
    form.title = `${project.name}周报 · ${form.weekLabel || DEMO_WEEK_LABEL}`
  }
}

/** 根据所选项目与当前任务/风险数据生成周报初稿并填入表单 */
function handleFormDraft() {
  const draft = store.buildReportDraft({
    projectId: form.projectId || null,
    weekLabel: String(form.weekLabel || '').trim() || DEMO_WEEK_LABEL,
  })
  form.progress = draft.sections.progress
  form.completed = draft.sections.completed
  form.nextPlan = draft.sections.nextPlan
  form.risks = draft.sections.risks
  form.coordination = draft.sections.coordination
  if (!String(form.title || '').trim()) form.title = draft.title
  if (!String(form.weekLabel || '').trim()) form.weekLabel = draft.weekLabel
  formError.value = ''
  nextTick(() => formRef.value?.clearValidate())
  ElMessage({
    type: 'success',
    message: '已根据当前项目、任务、风险与问题数据生成初稿，可继续编辑或替换任意段落',
    duration: 3000,
  })
}

function handleSubmit() {
  if (!formRef.value) return
  formError.value = ''
  formRef.value.validate((valid) => {
    if (!valid) return
    const payload = {
      title: form.title,
      projectId: form.projectId || null,
      weekLabel: form.weekLabel,
      author: form.author,
      progress: form.progress,
      completed: form.completed,
      nextPlan: form.nextPlan,
      risks: form.risks,
      coordination: form.coordination,
    }
    if (editingReport.value) {
      const updated = store.updateReport(editingReport.value.id, payload)
      if (!updated) {
        formError.value = '未找到要更新的周报，可能已被删除'
        return
      }
      dialogVisible.value = false
      ElMessage({ type: 'success', message: `周报「${updated.title}」已更新`, duration: 2400 })
    } else {
      const created = store.addReport({ ...payload, generatedAt: formatDateTime() })
      dialogVisible.value = false
      ElMessage({
        type: 'success',
        message: `周报「${created.title}」已创建，编号 ${created.id}`,
        duration: 2600,
      })
    }
  })
}

async function handleDelete(report) {
  if (!report) return
  try {
    await ElMessageBox.confirm(
      `确定删除周报「${report.title}」吗？删除后不可恢复，已导出的文件不受影响。`,
      '删除周报',
      { type: 'warning', confirmButtonText: '确认删除', cancelButtonText: '取消' },
    )
  } catch {
    return
  }
  const deleted = store.deleteReport(report.id)
  if (deleted) {
    if (activeReportId.value === report.id) detailVisible.value = false
    ElMessage({ type: 'success', message: `已删除周报「${deleted.title}」`, duration: 2400 })
  }
}
</script>

<template>
  <div class="pf-page reports-view">
    <PageHeader
      eyebrow="项目协同 · WEEKLY REPORTS"
      title="周报中心"
      description="沉淀项目周报与综合周报：可一键根据项目与任务数据生成初稿，支持在线编辑、保存、导出 Markdown 文件与打印。"
    >
      <template #actions>
        <el-button @click="weeklyDialogVisible = true">
          <el-icon><MagicStick /></el-icon>
          一键生成初稿
        </el-button>
        <el-button type="primary" @click="openCreate">
          <el-icon><Plus /></el-icon>
          新建周报
        </el-button>
      </template>
    </PageHeader>

    <section class="stat-grid" aria-label="周报统计">
      <StatCard
        label="周报总数"
        :value="stats.total"
        suffix="份"
        :icon="Document"
        tone="blue"
        :note="`综合周报 ${stats.general} 份 · 项目周报 ${stats.byProject} 份`"
      />
      <StatCard
        label="本周期周报"
        :value="stats.currentWeek"
        suffix="份"
        :icon="TrendCharts"
        tone="teal"
        :note="`按演示周期 ${DEMO_WEEK_LABEL} 统计`"
      />
      <StatCard
        label="综合周报"
        :value="stats.general"
        suffix="份"
        :icon="List"
        tone="violet"
        :note="`覆盖全部 ${store.overview.totalProjects} 个模拟项目`"
      />
      <StatCard
        label="项目周报"
        :value="stats.byProject"
        suffix="份"
        :icon="FolderOpened"
        tone="green"
        :note="`关联 ${stats.coveredProjects} 个不同项目`"
      />
    </section>

    <section class="pf-card toolbar-card">
      <div class="toolbar">
        <el-input
          v-model="keyword"
          class="toolbar__search"
          placeholder="搜索周报标题、作者、周期或正文内容"
          clearable
          :prefix-icon="Search"
        />
        <el-select v-model="projectFilter" class="toolbar__select is-wide" placeholder="周报范围">
          <el-option label="全部周报" value="all" />
          <el-option label="综合周报（全部项目）" value="general" />
          <el-option
            v-for="item in projectOptions"
            :key="item.value"
            :label="item.label"
            :value="item.value"
          />
        </el-select>
        <el-button v-if="hasActiveFilter" text type="primary" @click="clearFilters">清空筛选</el-button>
        <span class="toolbar__spacer"></span>
        <span class="toolbar__count">
          共 <strong>{{ filteredReports.length }}</strong> 份周报
          <template v-if="hasActiveFilter">（全部 {{ stats.total }} 份）</template>
        </span>
      </div>
    </section>

    <section class="pf-card pf-table-card">
      <div class="pf-table-card__head">
        <div>
          <h3 class="pf-table-card__title">周报列表</h3>
          <p class="pf-table-card__sub">
            点击任意行查看周报详情；支持导出 Markdown 文本、打印，以及按项目与任务数据生成初稿
          </p>
        </div>
      </div>

      <el-table
        :data="filteredReports"
        row-key="id"
        class="pf-table is-clickable"
        :row-class-name="rowClassName"
        @row-click="openDetail"
      >
        <el-table-column label="周报标题" min-width="230">
          <template #default="{ row }">
            <div class="cell-main">
              <span class="cell-title cell-title--clamp">{{ row.title }}</span>
              <span class="cell-meta">
                <span class="cell-code">{{ row.id }}</span>
                <em>·</em>
                <span>{{ row.weekLabel }}</span>
              </span>
            </div>
          </template>
        </el-table-column>

        <el-table-column label="周报范围" min-width="140">
          <template #default="{ row }">
            <button
              v-if="row.projectId"
              type="button"
              class="project-link"
              :title="projectOf(row.projectId)?.name || '未关联项目'"
              @click.stop="row.projectId && store.openProject(row.projectId)"
            >
              {{ projectOf(row.projectId)?.name || '项目已删除' }}
            </button>
            <span v-else class="general-tag">综合周报</span>
          </template>
        </el-table-column>

        <el-table-column label="作者" width="102">
          <template #default="{ row }">
            <div class="owner-inline">
              <span
                class="owner-inline__avatar"
                :style="{
                  background: getOwnerMeta(row.author).bg,
                  color: getOwnerMeta(row.author).color,
                }"
              >
                {{ row.author.slice(-1) || '?' }}
              </span>
              <span class="owner-inline__name">{{ row.author || '未署名' }}</span>
            </div>
          </template>
        </el-table-column>

        <el-table-column label="生成时间" width="136">
          <template #default="{ row }">
            <span class="due-text">{{ row.generatedAt || '—' }}</span>
          </template>
        </el-table-column>

        <el-table-column label="操作" width="186" align="right">
          <template #default="{ row }">
            <div class="row-actions">
              <button type="button" class="row-action" @click.stop="openDetail(row)">查看</button>
              <button type="button" class="row-action" @click.stop="openEdit(row)">编辑</button>
              <button type="button" class="row-action" @click.stop="handleExport(row)">导出</button>
              <button type="button" class="row-action is-danger" @click.stop="handleDelete(row)">
                删除
              </button>
            </div>
          </template>
        </el-table-column>

        <template #empty>
          <div class="empty-state">
            <span class="empty-state__icon">—</span>
            <p class="empty-state__title">{{ hasActiveFilter ? '没有符合条件的周报' : '还没有周报' }}</p>
            <p class="empty-state__desc">
              {{
                hasActiveFilter
                  ? '可尝试清空筛选条件，或切换周报范围查看综合周报与项目周报。'
                  : '点击右上角「一键生成初稿」根据当前项目与任务数据快速生成周报，或手动新建周报。'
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
            <el-button
              v-else
              class="empty-state__action"
              type="primary"
              plain
              @click="weeklyDialogVisible = true"
            >
              一键生成初稿
            </el-button>
          </div>
        </template>
      </el-table>
    </section>

    <!-- 周报详情抽屉 -->
    <el-drawer
      v-model="detailVisible"
      size="540px"
      :with-header="false"
      class="pf-detail-drawer pf-task-drawer"
      append-to-body
      @closed="handleDrawerClosed"
    >
      <template v-if="activeReport">
        <div class="tdrawer">
          <header class="tdrawer__head">
            <div class="tdrawer__tags">
              <span class="pf-tag report-tag"><i></i>项目周报</span>
              <span class="pf-priority report-range-tag">
                {{ activeReport.projectId ? projectOf(activeReport.projectId)?.name || '项目已删除' : '综合周报' }}
              </span>
              <span class="cell-code">{{ activeReport.id }}</span>
            </div>
            <button type="button" class="tdrawer__close" aria-label="关闭" @click="detailVisible = false">
              <el-icon><Close /></el-icon>
            </button>
          </header>

          <div class="tdrawer__body">
            <h2 class="tdrawer__title">{{ activeReport.title }}</h2>

            <dl class="tdrawer__meta">
              <div>
                <dt>统计周期</dt>
                <dd>{{ activeReport.weekLabel }}</dd>
              </div>
              <div>
                <dt>作者</dt>
                <dd>{{ activeReport.author }}</dd>
              </div>
              <div>
                <dt>生成时间</dt>
                <dd>{{ activeReport.generatedAt }}</dd>
              </div>
              <div>
                <dt>统计范围</dt>
                <dd>
                  <button
                    v-if="activeReport.projectId && projectOf(activeReport.projectId)"
                    type="button"
                    class="project-link"
                    @click="store.openProject(activeReport.projectId)"
                  >
                    {{ projectOf(activeReport.projectId).name }}
                  </button>
                  <span v-else>{{ activeReport.projectId ? '原关联项目已删除' : '全部项目（综合周报）' }}</span>
                </dd>
              </div>
            </dl>

            <section
              v-for="section in SECTION_FIELDS"
              :key="section.key"
              class="report-block"
            >
              <h3>
                <span>{{ section.index }}</span>
                {{ section.title }}
              </h3>
              <div class="report-block__content">{{ activeReport[section.key] || '暂无内容。' }}</div>
            </section>

            <p class="report-source-note">
              本内容保存于当前浏览器本地；导出为 Markdown 文本或打印时，将按以上五个章节输出。
            </p>
          </div>

          <footer class="tdrawer__foot tdrawer__foot--wrap">
            <el-button type="danger" plain @click="handleDelete(activeReport)">
              <el-icon><Delete /></el-icon>
              删除
            </el-button>
            <div class="tdrawer__foot-group">
              <el-button @click="handleExport(activeReport)">
                <el-icon><Download /></el-icon>
                导出 Markdown
              </el-button>
              <el-button @click="handlePrint(activeReport)">
                <el-icon><Printer /></el-icon>
                打印
              </el-button>
              <el-button type="primary" @click="openEdit(activeReport)">
                <el-icon><EditPen /></el-icon>
                编辑
              </el-button>
            </div>
          </footer>
        </div>
      </template>
    </el-drawer>

    <!-- 新建 / 编辑周报 -->
    <el-dialog
      v-model="dialogVisible"
      width="820px"
      top="4vh"
      :close-on-click-modal="false"
      append-to-body
    >
      <template #header>
        <div class="pf-dlg-head">
          <span class="pf-dlg-head__icon tone-violet">
            <el-icon><Document /></el-icon>
          </span>
          <div>
            <h3 class="pf-dlg-head__title">{{ editingReport ? '编辑周报' : '新建周报' }}</h3>
            <p class="pf-dlg-head__desc">
              {{
                editingReport
                  ? `周报编号 ${editingReport.id} · 修改后将覆盖保存当前内容，生成时间保持不变`
                  : '可直接填写，也可先点击「根据项目与任务生成初稿」自动汇总五个章节'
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
        class="pf-form report-form"
        @submit.prevent="handleSubmit"
      >
        <div class="form-grid">
          <el-form-item label="周报标题" prop="title" class="span-2">
            <el-input
              v-model="form.title"
              maxlength="60"
              show-word-limit
              clearable
              placeholder="例如：智能烹饪设备研发项目周报 · 2026年第51周"
              autocomplete="off"
            />
          </el-form-item>

          <el-form-item label="统计范围" prop="projectId">
            <el-select
              v-model="form.projectId"
              placeholder="综合周报（全部项目）"
              clearable
              filterable
              @change="handleProjectChange"
            >
              <el-option label="综合周报（全部项目）" value="" />
              <el-option
                v-for="item in projectOptions"
                :key="item.value"
                :label="item.label"
                :value="item.value"
              />
            </el-select>
          </el-form-item>

          <el-form-item label="周次" prop="weekLabel">
            <el-input
              v-model="form.weekLabel"
              maxlength="40"
              placeholder="例如：2026年第51周"
            />
          </el-form-item>

          <el-form-item label="作者" prop="author">
            <el-input v-model="form.author" maxlength="20" placeholder="填写周报作者" />
          </el-form-item>

          <div class="draft-trigger">
            <el-button type="primary" plain @click="handleFormDraft">
              <el-icon><MagicStick /></el-icon>
              根据项目与任务生成初稿
            </el-button>
            <span>按当前所选范围与周次，用本地规则汇总五个章节并填入下方（会覆盖已填内容）</span>
          </div>

          <el-form-item label="一、项目进展总结" prop="progress" class="span-2">
            <el-input
              v-model="form.progress"
              type="textarea"
              :rows="4"
              maxlength="1200"
              show-word-limit
              resize="none"
              placeholder="概述本周期项目整体进展、关键节点与偏差"
            />
          </el-form-item>

          <el-form-item label="二、本周完成任务" prop="completed" class="span-2">
            <el-input
              v-model="form.completed"
              type="textarea"
              :rows="4"
              maxlength="1200"
              show-word-limit
              resize="none"
              placeholder="按条列出本周完成的任务与交付物"
            />
          </el-form-item>

          <el-form-item label="三、下周工作计划" prop="nextPlan" class="span-2">
            <el-input
              v-model="form.nextPlan"
              type="textarea"
              :rows="4"
              maxlength="1200"
              show-word-limit
              resize="none"
              placeholder="按优先级列出下周计划推进的任务与目标"
            />
          </el-form-item>

          <el-form-item label="四、当前风险与问题" prop="risks" class="span-2">
            <el-input
              v-model="form.risks"
              type="textarea"
              :rows="4"
              maxlength="1200"
              show-word-limit
              resize="none"
              placeholder="汇总未关闭风险、逾期任务与待验证问题"
            />
          </el-form-item>

          <el-form-item label="五、需要协调的事项" prop="coordination" class="span-2">
            <el-input
              v-model="form.coordination"
              type="textarea"
              :rows="3"
              maxlength="1200"
              show-word-limit
              resize="none"
              placeholder="列出需要跨部门协调的资源、排期或决策事项"
            />
          </el-form-item>
        </div>
        <p v-if="formError" class="form-error-text">{{ formError }}</p>
      </el-form>

      <template #footer>
        <div class="pf-dlg-footer">
          <span class="pf-dlg-footer__tip">
            初稿由前端本地规则生成（未调用大模型），保存后可在周报中心导出或打印
          </span>
          <div class="pf-dlg-footer__actions">
            <el-button @click="dialogVisible = false">取消</el-button>
            <el-button type="primary" @click="handleSubmit">
              {{ editingReport ? '保存修改' : '保存周报' }}
            </el-button>
          </div>
        </div>
      </template>
    </el-dialog>

    <!-- 一键生成初稿预览 -->
    <WeeklyReportDialog v-model="weeklyDialogVisible" />
  </div>
</template>

<style scoped>
.general-tag {
  display: inline-flex;
  align-items: center;
  height: 23px;
  padding: 0 8px;
  border-radius: 7px;
  background: #f0f3f8;
  color: #5b667c;
  font-size: 11.5px;
  font-weight: 600;
  white-space: nowrap;
}

.empty-state__action {
  margin-top: 14px;
}

.draft-trigger {
  grid-column: 1 / -1;
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px 12px;
  margin: -2px 0 16px;
  padding: 10px 12px;
  border-radius: 12px;
  background: #f6f8ff;
  border: 1px dashed #c9d9fb;
}

.draft-trigger span {
  flex: 1 1 240px;
  font-size: 11.5px;
  line-height: 1.55;
  color: var(--pf-muted);
}

.report-form :deep(.el-textarea__inner) {
  line-height: 1.75;
}

.report-tag {
  color: #6d4de0;
  background: #f0ecff;
}

.report-tag i {
  background: #6d4de0 !important;
}

.report-range-tag {
  color: #475467;
  background: #f2f4f9;
  height: 23px;
  padding: 0 8px;
  font-family: var(--pf-font);
  font-size: 11.5px;
  font-weight: 600;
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

.tdrawer__meta {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 13px 16px;
  margin: 14px 0 0;
  padding: 14px 16px;
  border-radius: 14px;
  border: 1px solid var(--pf-line-soft);
  background: #fafbfd;
}

.tdrawer__meta dt {
  margin-bottom: 4px;
  font-size: 11.5px;
  color: var(--pf-muted);
}

.tdrawer__meta dd {
  margin: 0;
  font-size: 12.8px;
  font-weight: 500;
  line-height: 1.6;
  color: var(--pf-ink);
  word-break: break-word;
}

.report-block {
  margin-top: 18px;
}

.report-block h3 {
  display: flex;
  align-items: center;
  gap: 7px;
  margin-bottom: 7px;
  font-size: 13.5px;
  font-weight: 700;
  color: var(--pf-ink);
}

.report-block h3 span {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 20px;
  height: 20px;
  border-radius: 6px;
  background: var(--pf-primary-soft);
  color: var(--pf-primary-700);
  font-family: 'Inter', var(--pf-font);
  font-size: 11px;
  font-weight: 700;
  flex: none;
}

.report-block__content {
  padding: 11px 13px;
  border-radius: 12px;
  border: 1px solid var(--pf-line-soft);
  background: #fbfcfe;
  font-size: 12.8px;
  line-height: 1.85;
  color: var(--pf-ink-2);
  white-space: pre-wrap;
  word-break: break-word;
}

.report-source-note {
  margin-top: 18px;
  font-size: 11.5px;
  line-height: 1.6;
  color: var(--pf-faint);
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

.tdrawer__foot-group {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  justify-content: flex-end;
  gap: 7px;
}
</style>
