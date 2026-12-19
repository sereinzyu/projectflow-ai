<script setup>
import { computed, reactive, ref } from 'vue'
import { useRouter } from 'vue-router'
import {
  ChatLineSquare,
  CircleCheck,
  CopyDocument,
  DataBoard,
  Document,
  List,
  MagicStick,
  Refresh,
  Warning,
} from '@element-plus/icons-vue'
import {
  CURRENT_USER,
  DEMO_TODAY,
  DEMO_WEEK_LABEL,
  OWNER_OPTIONS,
} from '@/data/mock'
import { useProjectStore } from '@/stores/projectStore'
import {
  analyzeRisks,
  extractTodos,
  generateMeetingMinutes,
  parseMinutesDraft,
  summarizeProject,
} from '@/services/aiLocal'
import { generateWithAI, getAIProviderInfo } from '@/services/aiService'
import { copyText, formatDateTime } from '@/utils/format'
import PageHeader from '@/components/PageHeader.vue'

const store = useProjectStore()
const router = useRouter()

const provider = getAIProviderInfo()

const TASK_TABS = [
  {
    key: 'minutes',
    label: '会议纪要草稿',
    desc: '粘贴会议记录，整理摘要、结论与行动项',
    icon: ChatLineSquare,
    tip: '输出可编辑；保存时按编辑后的文本写入会议纪要，并解析带入信息完整的行动项',
  },
  {
    key: 'todos',
    label: '待办提取',
    desc: '识别记录中的负责人、待办事项与截止时间',
    icon: List,
    tip: '支持「负责人 + 动作 + 截止时间」句式，例如：林骁负责在 12 月 24 日前完成复测',
  },
  {
    key: 'report',
    label: '周报草稿',
    desc: '根据项目与任务数据汇总周报初稿',
    icon: Document,
    tip: '输出可编辑；保存后进入周报中心，可继续修改、导出或打印',
  },
  {
    key: 'risks',
    label: '风险分析建议',
    desc: '基于风险登记册与问题清单输出应对建议',
    icon: Warning,
    tip: '分析基于当前风险与问题数据，不会修改任何业务记录',
  },
  {
    key: 'summary',
    label: '项目总结',
    desc: '汇总单个项目的进度、里程碑、风险与评价',
    icon: DataBoard,
    tip: '可点击「查看项目详情」打开项目抽屉，核对原始数据',
  },
]

const activeTask = ref('minutes')
const generating = ref(false)
const generatingTask = ref('')

const projectOptions = computed(() =>
  store.projects.map((project) => ({
    value: project.id,
    label: `${project.name}（${project.id}）`,
  })),
)

const activeTab = computed(
  () => TASK_TABS.find((tab) => tab.key === activeTask.value) || TASK_TABS[0],
)

// ---------------- 输入表单（含可一键体验的模拟示例） ----------------
const minutesForm = reactive({
  title: '智能烹饪设备项目散热整改专题会',
  time: `${DEMO_TODAY} 15:00`,
  projectId: 'PF-2601',
  attendees: ['陈予安', '唐可', '林骁', '顾言'],
  rawText:
    '陈予安同步了工程样机散热整改进展，第二轮热仿真已完成，风道结构仍需优化。唐可反馈备选加热模组供应商已确认首批物料 12 月 22 日到货，需跟进到货检验。林骁负责在 12 月 24 日前完成散热复测并输出温升报告。顾言本周五提交触控面板固件滤波参数优化版本。会议决定优先保障散热结构整改资源，确保样机开发节点不再顺延。',
})

const todosForm = reactive({
  rawText:
    '周屿：请跟进中控屏样机到货情况，并在 12 月 23 日前完成整机联调排期。\n林骁负责本周五前提交语音唤醒复测报告。\n沈拓需在 12 月 26 日前完成多轮对话上下文丢失问题修复。\n贺川下周三前输出场景联动延迟优化方案。\n苏晚反馈产品需求文档已评审通过。',
})

const reportForm = reactive({
  projectId: '',
  weekLabel: DEMO_WEEK_LABEL,
})

const risksForm = reactive({
  projectId: '',
})

const summaryForm = reactive({
  projectId: 'PF-2601',
})

// ---------------- 各工具的输出与结构化元数据 ----------------
const outputs = reactive({
  minutes: { text: '', source: '', reason: '', generatedAt: '', savedId: '' },
  todos: { text: '', source: '', reason: '', generatedAt: '', savedId: '' },
  report: { text: '', source: '', reason: '', generatedAt: '', savedId: '' },
  risks: { text: '', source: '', reason: '', generatedAt: '', savedId: '' },
  summary: { text: '', source: '', reason: '', generatedAt: '', savedId: '' },
})

const meta = reactive({
  minutes: { parsed: null },
  todos: { items: [] },
  report: { draft: null },
})

const currentOutput = computed(() => outputs[activeTask.value])
const charCount = computed(() => currentOutput.value.text.length)
const canSave = computed(() => ['minutes', 'report'].includes(activeTask.value))
const saveLabel = computed(() =>
  activeTask.value === 'minutes' ? '保存为会议纪要' : '保存到周报中心',
)
const isBusyCurrent = computed(
  () => generating.value && generatingTask.value === activeTask.value,
)

const SOURCE_LABELS = {
  local: '本地规则生成 · 未调用大模型',
  proxy: '远程模型生成 · 经后端代理',
  'local-fallback': '本地规则回退 · 未调用大模型',
}

function sourceLabel(source) {
  return SOURCE_LABELS[source] || '待生成'
}

function resetMeta(task) {
  if (task === 'minutes') meta.minutes.parsed = null
  if (task === 'todos') meta.todos.items = []
  if (task === 'report') meta.report.draft = null
}

function validateInput(task) {
  if (task === 'minutes') {
    if (!String(minutesForm.title || '').trim()) {
      ElMessage({ type: 'warning', message: '请先填写会议主题', duration: 2400 })
      return false
    }
    if (String(minutesForm.rawText || '').trim().length < 5) {
      ElMessage({ type: 'warning', message: '请填写不少于 5 个字符的会议记录', duration: 2400 })
      return false
    }
    if (!minutesForm.attendees?.length) {
      ElMessage({ type: 'warning', message: '请至少选择一位参会人员', duration: 2400 })
      return false
    }
  }
  if (task === 'todos' && String(todosForm.rawText || '').trim().length < 4) {
    ElMessage({ type: 'warning', message: '请填写不少于 4 个字符的记录文本', duration: 2400 })
    return false
  }
  if (task === 'summary' && !summaryForm.projectId) {
    ElMessage({ type: 'warning', message: '请先选择需要总结的项目', duration: 2400 })
    return false
  }
  return true
}

/** 生成本地规则文本（也是未配置大模型时的真实输出） */
function buildLocalResult(task) {
  if (task === 'minutes') {
    const result = generateMeetingMinutes({
      title: minutesForm.title,
      time: minutesForm.time,
      attendees: minutesForm.attendees,
      rawText: minutesForm.rawText,
    })
    meta.minutes.parsed = result.parsed
    return {
      localText: result.text,
      payload: {
        input: {
          title: minutesForm.title,
          time: minutesForm.time,
          attendees: minutesForm.attendees,
          rawText: minutesForm.rawText,
        },
      },
    }
  }
  if (task === 'todos') {
    const result = extractTodos({ rawText: todosForm.rawText })
    meta.todos.items = result.items
    return {
      localText: result.text,
      payload: { input: { rawText: todosForm.rawText } },
    }
  }
  if (task === 'report') {
    const draft = store.buildReportDraft({
      projectId: reportForm.projectId || null,
      weekLabel: String(reportForm.weekLabel || '').trim() || DEMO_WEEK_LABEL,
    })
    meta.report.draft = draft
    return {
      localText: draft.text,
      payload: {
        input: {
          projectId: reportForm.projectId || null,
          weekLabel: draft.weekLabel,
        },
      },
    }
  }
  if (task === 'risks') {
    const result = analyzeRisks({
      data: store.dataSnapshot,
      projectId: risksForm.projectId || null,
    })
    return {
      localText: result.text,
      payload: { input: { projectId: risksForm.projectId || null } },
    }
  }
  const result = summarizeProject({
    data: store.dataSnapshot,
    projectId: summaryForm.projectId,
  })
  return {
    localText: result.text,
    payload: { input: { projectId: summaryForm.projectId } },
  }
}

async function handleGenerate() {
  if (generating.value) return
  const task = activeTask.value
  if (!validateInput(task)) return

  const out = outputs[task]
  const { localText, payload } = buildLocalResult(task)

  generating.value = true
  generatingTask.value = task
  try {
    const result = await generateWithAI({ task, localText, payload })
    out.text = result.text
    out.source = result.source
    out.reason = result.reason || ''
    out.generatedAt = formatDateTime()
    out.savedId = ''
    if (result.source === 'local-fallback') {
      ElMessage({
        type: 'warning',
        message: `远程代理调用失败（${result.reason || '网络异常'}），已回退为本地规则生成`,
        duration: 3200,
      })
    }
  } catch (error) {
    out.text = localText
    out.source = 'local-fallback'
    out.reason = error?.message || '未知异常'
    out.generatedAt = formatDateTime()
    out.savedId = ''
  } finally {
    generating.value = false
    generatingTask.value = ''
  }
}

async function handleCopy() {
  const text = currentOutput.value.text
  if (!text) return
  const ok = await copyText(text)
  if (ok) {
    ElMessage({ type: 'success', message: '已复制到剪贴板，可粘贴到文档中继续编辑', duration: 2200 })
  } else {
    ElMessage({
      type: 'warning',
      message: '当前浏览器不支持自动复制，请手动选中文本后复制',
      duration: 2800,
    })
  }
}

function handleClearOutput() {
  const task = activeTask.value
  const out = outputs[task]
  out.text = ''
  out.source = ''
  out.reason = ''
  out.generatedAt = ''
  out.savedId = ''
  resetMeta(task)
}

// ---------------- 保存到业务模块 ----------------
function handleSave() {
  if (activeTask.value === 'minutes') handleSaveMeeting()
  else if (activeTask.value === 'report') handleSaveReport()
  else ElMessage({ type: 'info', message: '当前类型仅支持复制与编辑，不直接写入业务数据', duration: 2400 })
}

function handleSaveMeeting() {
  const out = outputs.minutes
  if (!out.text.trim()) return
  if (out.savedId) {
    ElMessage({ type: 'info', message: `该草稿已保存为会议纪要 ${out.savedId}`, duration: 2400 })
    return
  }
  // 以用户在右侧编辑后的文本为准：结论与行动项从草稿结构中解析，正文保存完整草稿
  const editedText = out.text.trim()
  const parsed = parseMinutesDraft(editedText)
  const rawActions = parsed.actionItems || []
  const completeActions = rawActions
    .filter((item) => item.title && item.owner && item.deadline)
    .map((item) => ({
      title: item.title,
      owner: item.owner,
      dueDate: item.deadline,
      taskId: null,
    }))
  const dropped = rawActions.length - completeActions.length
  const conclusions = (parsed.conclusions || []).filter(Boolean)
  const fallbackConclusion = editedText
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line && !line.startsWith('【') && !line.startsWith('会议') && !line.startsWith('生成方式') && !line.startsWith('说明'))
    .slice(0, 2)
    .join(' ')

  const created = store.addMeeting({
    title: String(minutesForm.title || '').trim() || 'AI 助理会议纪要草稿',
    projectId: minutesForm.projectId || null,
    time: minutesForm.time || formatDateTime(),
    attendees: [...(minutesForm.attendees || [])],
    content: editedText,
    conclusion: conclusions.length
      ? conclusions.join('；')
      : fallbackConclusion.slice(0, 160) || '会议结论待补充',
    actions: completeActions,
  })
  out.savedId = created.id
  ElMessage({
    type: 'success',
    message: `已保存为会议纪要 ${created.id}${
      completeActions.length ? `，带入 ${completeActions.length} 项行动项` : ''
    }${dropped ? `；${dropped} 项行动项缺少负责人或截止时间，未自动带入` : ''}`,
    duration: 3600,
    showClose: true,
  })
}

/** 将可编辑后的周报全文按小标题拆回五个字段，保证保存的是用户修改后的内容 */
function parseReportText(text) {
  const headingMap = {
    '一、项目进展总结': 'progress',
    '二、本周完成任务': 'completed',
    '三、下周工作计划': 'nextPlan',
    '四、当前风险与问题': 'risks',
    '五、需要协调的事项': 'coordination',
  }
  const buffers = { progress: [], completed: [], nextPlan: [], risks: [], coordination: [] }
  let current = null
  let title = ''
  for (const line of String(text || '').replace(/\r/g, '').split('\n')) {
    const trimmed = line.trim()
    if (!title && trimmed.startsWith('【') && trimmed.endsWith('】')) {
      title = trimmed.slice(1, -1).trim()
      continue
    }
    if (/^周期：/.test(trimmed)) continue
    if (headingMap[trimmed]) {
      current = headingMap[trimmed]
      continue
    }
    if (/^说明：/.test(trimmed)) {
      current = null
      continue
    }
    if (current) buffers[current].push(line)
  }
  const sections = {}
  for (const key of Object.keys(buffers)) sections[key] = buffers[key].join('\n').trim()
  return { title, sections }
}

function handleSaveReport() {
  const out = outputs.report
  if (!out.text.trim()) return
  if (out.savedId) {
    ElMessage({ type: 'info', message: `该草稿已保存到周报中心（${out.savedId}）`, duration: 2400 })
    return
  }
  const parsed = parseReportText(out.text)
  const draft = meta.report.draft
  const fallback = draft?.sections || {}
  const sections = {
    progress: parsed.sections.progress || fallback.progress || '',
    completed: parsed.sections.completed || fallback.completed || '',
    nextPlan: parsed.sections.nextPlan || fallback.nextPlan || '',
    risks: parsed.sections.risks || fallback.risks || '',
    coordination: parsed.sections.coordination || fallback.coordination || '',
  }
  if (!sections.progress && !sections.completed && !sections.nextPlan) {
    ElMessage({
      type: 'warning',
      message: '无法从当前文本识别周报结构，请重新生成或恢复小标题后再保存',
      duration: 3200,
    })
    return
  }
  const weekLabel = String(reportForm.weekLabel || '').trim() || DEMO_WEEK_LABEL
  const created = store.addReport({
    title: parsed.title || draft?.title || `星云智能科技 · ${weekLabel}项目周报`,
    projectId: reportForm.projectId || null,
    weekLabel,
    author: CURRENT_USER.name,
    generatedAt: formatDateTime(),
    ...sections,
  })
  out.savedId = created.id
  ElMessage({
    type: 'success',
    message: `周报已保存到周报中心（${created.id}），可继续编辑、导出或打印`,
    duration: 3200,
  })
}

function goSaved() {
  if (activeTask.value === 'minutes') router.push('/meetings')
  else router.push('/reports')
}
</script>

<template>
  <div class="pf-page ai-view">
    <PageHeader
      eyebrow="风险与智能 · AI ASSISTANT"
      title="AI 助理"
      description="面向项目管理场景的五类内容生成：会议纪要草稿、待办提取、周报草稿、风险分析建议与项目总结。输出可编辑、复制，部分类型可直接保存到会议纪要或周报中心。"
    >
      <template #actions>
        <span class="provider-pill" :class="provider.mode === 'proxy' ? 'is-proxy' : 'is-local'">
          <i></i>
          {{ provider.mode === 'proxy' ? '已配置后端代理' : '本地演示模式' }}
        </span>
        <el-button @click="router.push('/about')">了解实现方式</el-button>
      </template>
    </PageHeader>

    <section class="ai-notice pf-card" aria-label="生成方式说明">
      <span class="ai-notice__icon"><el-icon><MagicStick /></el-icon></span>
      <div class="ai-notice__text">
        <strong v-if="provider.mode === 'local'">当前为本地演示模式 · 未配置大模型接口</strong>
        <strong v-else>已配置后端 AI 代理 · 模型：{{ provider.model }}</strong>
        <p v-if="provider.mode === 'local'">
          以下五类内容均由前端<strong>本地规则与模板</strong>生成，<strong>未调用任何真实大模型</strong>，仅作为草稿供人工核对后使用。项目已预留 AI 代理接入位（<code>VITE_AI_PROXY_URL</code>），后续可通过自有后端转发至 DeepSeek 等模型，API Key 不会写入前端。
        </p>
        <p v-else>
          请求会携带任务类型与输入通过后端代理转发（代理地址：{{ provider.proxyUrl }}）；如代理不可用，将自动回退到本地规则并在结果中标注来源，密钥仅保存在后端。
        </p>
      </div>
      <div class="ai-notice__tags" aria-hidden="true">
        <span>本地规则</span>
        <span>可编辑</span>
        <span>可复制</span>
      </div>
    </section>

    <section class="ai-tools" role="tablist" aria-label="AI 助理工具">
      <button
        v-for="tab in TASK_TABS"
        :key="tab.key"
        type="button"
        role="tab"
        class="ai-tool"
        :class="{ 'is-active': activeTask === tab.key }"
        :aria-selected="activeTask === tab.key"
        @click="activeTask = tab.key"
      >
        <span class="ai-tool__icon">
          <component :is="tab.icon" />
        </span>
        <span class="ai-tool__text">
          <strong>{{ tab.label }}</strong>
          <small>{{ tab.desc }}</small>
        </span>
      </button>
    </section>

    <section class="ai-workspace">
      <!-- 输入区 -->
      <article class="pf-card ai-panel">
        <header class="ai-panel__head">
          <div>
            <h3>{{ activeTab.label }}</h3>
            <p>{{ activeTab.desc }}</p>
          </div>
          <span class="ai-panel__step">1 · 填写输入</span>
        </header>

        <div class="ai-form">
          <!-- 会议纪要草稿 -->
          <template v-if="activeTask === 'minutes'">
            <div class="form-grid">
              <el-form-item label="会议主题" class="span-2">
                <el-input
                  v-model="minutesForm.title"
                  maxlength="40"
                  show-word-limit
                  placeholder="例如：智能烹饪设备项目第 13 周研发例会"
                />
              </el-form-item>
              <el-form-item label="会议时间">
                <el-date-picker
                  v-model="minutesForm.time"
                  type="datetime"
                  value-format="YYYY-MM-DD HH:mm"
                  format="YYYY-MM-DD HH:mm"
                  placeholder="选择会议时间"
                />
              </el-form-item>
              <el-form-item label="关联项目（保存时使用）">
                <el-select v-model="minutesForm.projectId" placeholder="不关联项目" clearable filterable>
                  <el-option
                    v-for="item in projectOptions"
                    :key="item.value"
                    :label="item.label"
                    :value="item.value"
                  />
                </el-select>
              </el-form-item>
              <el-form-item label="参会人员" class="span-2">
                <el-select
                  v-model="minutesForm.attendees"
                  multiple
                  filterable
                  allow-create
                  placeholder="选择或输入参会人员"
                  class="ai-field-full"
                >
                  <el-option
                    v-for="person in OWNER_OPTIONS"
                    :key="person.name"
                    :label="`${person.name} · ${person.role}`"
                    :value="person.name"
                  />
                </el-select>
              </el-form-item>
              <el-form-item label="会议原始记录" class="span-2">
                <el-input
                  v-model="minutesForm.rawText"
                  type="textarea"
                  :rows="7"
                  maxlength="1200"
                  show-word-limit
                  resize="none"
                  placeholder="粘贴会议记录，例如：陈予安同步了项目进展，林骁负责在 12 月 24 日前完成复测……"
                />
              </el-form-item>
            </div>
            <p class="form-hint">
              本地规则会按句拆分记录，识别「决定 / 确认 / 通过」等结论句，以及「负责 / 跟进 / 需在……前」等待办句，并尝试识别负责人与截止日期（支持 12 月 24 日、本周五、下周三等表达，演示基准日为 {{ DEMO_TODAY }}）。
            </p>
          </template>

          <!-- 待办提取 -->
          <template v-else-if="activeTask === 'todos'">
            <el-form-item label="会议记录 / 沟通记录 / 群消息整理">
              <el-input
                v-model="todosForm.rawText"
                type="textarea"
                :rows="12"
                maxlength="1200"
                show-word-limit
                resize="none"
                placeholder="每行一句效果更好，例如：林骁负责在 12 月 24 日前完成散热复测并输出报告"
              />
            </el-form-item>
            <p class="form-hint">
              待办提取会忽略「已完成 / 已通过」等描述，只保留包含负责人、动作与截止时间的可跟进事项；未识别到负责人或日期的句子仍会列出并标注「待指派 / 待确认」。
            </p>
          </template>

          <!-- 周报草稿 -->
          <template v-else-if="activeTask === 'report'">
            <div class="form-grid">
              <el-form-item label="统计范围">
                <el-select v-model="reportForm.projectId" placeholder="全部项目（综合周报）" clearable filterable>
                  <el-option label="全部项目（综合周报）" value="" />
                  <el-option
                    v-for="item in projectOptions"
                    :key="item.value"
                    :label="item.label"
                    :value="item.value"
                  />
                </el-select>
              </el-form-item>
              <el-form-item label="周次">
                <el-input v-model="reportForm.weekLabel" maxlength="30" placeholder="例如：2026年第51周" />
              </el-form-item>
            </div>
            <div class="ai-data-preview">
              <div class="ai-data-preview__title">将汇总以下当前数据</div>
              <ul>
                <li>
                  <strong>{{ store.overview.totalProjects }}</strong>
                  <span>个项目</span>
                </li>
                <li>
                  <strong>{{ store.overview.totalTasks }}</strong>
                  <span>项任务（已完成 {{ store.overview.completedTasks }} 项）</span>
                </li>
                <li>
                  <strong>{{ store.overview.openRisks }}</strong>
                  <span>条未关闭风险</span>
                </li>
                <li>
                  <strong>{{ store.overview.openIssues }}</strong>
                  <span>条未关闭问题</span>
                </li>
                <li>
                  <strong>{{ store.overview.totalMilestones }}</strong>
                  <span>个里程碑（已完成 {{ store.overview.completedMilestones }} 个）</span>
                </li>
              </ul>
            </div>
            <p class="form-hint">
              周报初稿包含「项目进展总结 / 本周完成任务 / 下周工作计划 / 当前风险与问题 / 需要协调的事项」五个部分；生成后可继续编辑全文，保存时按小标题拆回对应字段。
            </p>
          </template>

          <!-- 风险分析建议 -->
          <template v-else-if="activeTask === 'risks'">
            <el-form-item label="分析范围">
              <el-select v-model="risksForm.projectId" placeholder="全部项目" clearable filterable>
                <el-option label="全部项目" value="" />
                <el-option
                  v-for="item in projectOptions"
                  :key="item.value"
                  :label="item.label"
                  :value="item.value"
                />
              </el-select>
            </el-form-item>
            <div class="ai-data-preview">
              <div class="ai-data-preview__title">当前风险登记册概况</div>
              <ul>
                <li>
                  <strong>{{ store.riskStats.open }}</strong>
                  <span>条未关闭风险</span>
                </li>
                <li>
                  <strong>{{ store.riskStats.activeHigh }}</strong>
                  <span>条严重 / 高风险</span>
                </li>
                <li>
                  <strong>{{ store.riskStats.mitigating }}</strong>
                  <span>条应对中</span>
                </li>
                <li>
                  <strong>{{ store.issueStats.open }}</strong>
                  <span>条未关闭问题</span>
                </li>
              </ul>
            </div>
            <p class="form-hint">
              分析建议将按风险等级与发生概率排序重点风险，结合风险类型给出应对参考（如供应链延迟 → 备选供应商与分批交付），并关联未关闭问题给出整改建议。
            </p>
          </template>

          <!-- 项目总结 -->
          <template v-else>
            <el-form-item label="选择需要总结的项目">
              <el-select v-model="summaryForm.projectId" placeholder="请选择项目" filterable>
                <el-option
                  v-for="item in projectOptions"
                  :key="item.value"
                  :label="item.label"
                  :value="item.value"
                />
              </el-select>
            </el-form-item>
            <div v-if="summaryForm.projectId && store.projectMap[summaryForm.projectId]" class="ai-project-preview">
              <div class="ai-project-preview__top">
                <h4>{{ store.projectMap[summaryForm.projectId].name }}</h4>
                <span class="cell-code">{{ store.projectMap[summaryForm.projectId].id }}</span>
              </div>
              <p>{{ store.projectMap[summaryForm.projectId].description }}</p>
              <div class="ai-project-preview__meta">
                <span>负责人 {{ store.projectMap[summaryForm.projectId].owner }}</span>
                <span>整体进度 {{ store.projectMap[summaryForm.projectId].progress }}%</span>
                <span>计划 {{ store.projectMap[summaryForm.projectId].startDate }} 至 {{ store.projectMap[summaryForm.projectId].endDate }}</span>
              </div>
            </div>
            <p class="form-hint">
              项目总结会汇总项目概况、里程碑完成情况、任务执行情况、风险与问题，并根据当前健康度（健康 / 关注 / 风险）给出总体评价与建议。
            </p>
          </template>
        </div>

        <footer class="ai-panel__foot">
          <span class="ai-panel__hint">
            {{ provider.mode === 'local' ? '输入仅在本机浏览器内处理，不会上传服务器' : '输入将通过后端代理发送给模型服务' }}
          </span>
          <el-button
            type="primary"
            :loading="isBusyCurrent"
            :disabled="generating && !isBusyCurrent"
            @click="handleGenerate"
          >
            <el-icon v-if="!isBusyCurrent"><MagicStick /></el-icon>
            {{ isBusyCurrent ? '正在生成…' : '生成草稿' }}
          </el-button>
        </footer>
      </article>

      <!-- 输出区 -->
      <article class="pf-card ai-panel ai-panel--output">
        <header class="ai-panel__head">
          <div>
            <h3>生成结果</h3>
            <p>{{ activeTab.tip }}</p>
          </div>
          <span class="ai-panel__step">2 · 编辑与使用</span>
        </header>

        <div v-if="currentOutput.text" class="ai-output__meta">
          <span class="source-badge" :class="`is-${currentOutput.source}`">
            <i></i>
            {{ sourceLabel(currentOutput.source) }}
          </span>
          <span class="ai-output__time">{{ currentOutput.generatedAt }} 生成 · {{ charCount }} 字</span>
          <span v-if="currentOutput.reason" class="ai-output__reason">
            回退原因：{{ currentOutput.reason }}
          </span>
        </div>

        <div v-if="!currentOutput.text" class="ai-placeholder">
          <span class="ai-placeholder__icon"><el-icon><MagicStick /></el-icon></span>
          <p class="ai-placeholder__title">还没有生成内容</p>
          <p class="ai-placeholder__desc">
            {{
              activeTask === 'report' || activeTask === 'risks' || activeTask === 'summary'
                ? '左侧已准备好示例范围，点击「生成草稿」即可根据当前模拟数据汇总结果。'
                : '左侧已填入示例记录，可直接点击「生成草稿」体验本地规则整理效果。'
            }}
          </p>
          <div class="ai-placeholder__tags">
            <span>未调用大模型</span>
            <span>输出可继续编辑</span>
            <span>支持复制</span>
          </div>
        </div>

        <el-input
          v-else
          v-model="currentOutput.text"
          type="textarea"
          :rows="20"
          resize="none"
          class="ai-editor"
          placeholder="生成结果可在此继续编辑"
        />

        <p v-if="currentOutput.savedId" class="ai-saved">
          <el-icon><CircleCheck /></el-icon>
          <span>
            已保存为 {{ currentOutput.savedId }} ·
            <button type="button" @click="goSaved">
              前往{{ activeTask === 'minutes' ? '会议纪要' : '周报中心' }}查看
            </button>
          </span>
        </p>

        <footer class="ai-output__foot">
          <span class="ai-output__hint">
            {{
              !currentOutput.text
                ? '生成后可复制、重新生成或清空'
                : activeTask === 'todos'
                  ? `已识别 ${meta.todos.items.length} 项待办 · 可复制到任务管理或会议纪要`
                  : activeTask === 'risks'
                    ? '建议仅作参考，可复制到周报的风险章节'
                    : activeTask === 'summary'
                      ? '可复制到汇报材料，或打开项目详情核对数据'
                      : '修改文本后保存，将按修改后的内容写入业务数据'
            }}
          </span>
          <div class="ai-output__actions">
            <el-button
              v-if="activeTask === 'summary' && currentOutput.text && summaryForm.projectId"
              @click="store.openProject(summaryForm.projectId)"
            >
              查看项目详情
            </el-button>
            <el-button v-if="activeTask === 'risks' && currentOutput.text" @click="router.push('/risks')">
              前往风险管理
            </el-button>
            <el-button
              v-if="canSave"
              type="success"
              plain
              :disabled="!currentOutput.text || Boolean(currentOutput.savedId)"
              @click="handleSave"
            >
              {{ currentOutput.savedId ? '已保存' : saveLabel }}
            </el-button>
            <el-button :disabled="!currentOutput.text" @click="handleCopy">
              <el-icon><CopyDocument /></el-icon>
              复制
            </el-button>
            <el-button :disabled="!currentOutput.text || generating" @click="handleGenerate">
              <el-icon><Refresh /></el-icon>
              重新生成
            </el-button>
            <el-button text :disabled="!currentOutput.text" @click="handleClearOutput">清空</el-button>
          </div>
        </footer>
      </article>
    </section>

    <p class="ai-disclaimer">
      提示：本页面为个人作品集中的模拟演示功能，企业与项目数据均为虚构；未配置代理时全部内容由本地规则生成，不代表真实大模型输出。
    </p>
  </div>
</template>

<style scoped>
.provider-pill {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 30px;
  padding: 0 11px;
  border-radius: 999px;
  font-size: 12px;
  font-weight: 600;
  white-space: nowrap;
}

.provider-pill i {
  width: 7px;
  height: 7px;
  border-radius: 50%;
}

.provider-pill.is-local {
  background: #fff4e3;
  color: #9a5900;
}

.provider-pill.is-local i {
  background: #e58a00;
}

.provider-pill.is-proxy {
  background: #e8f8f1;
  color: #0b6b4b;
}

.provider-pill.is-proxy i {
  background: #12a56b;
}

.ai-notice {
  display: flex;
  align-items: flex-start;
  gap: 12px;
  padding: 15px 18px;
  margin-bottom: 14px;
  background:
    radial-gradient(420px 140px at 100% 0%, rgba(122, 90, 248, 0.08), transparent 70%),
    #ffffff;
}

.ai-notice__icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 34px;
  height: 34px;
  border-radius: 11px;
  background: linear-gradient(135deg, #eef3ff, #f1ecff);
  color: #5b5bd6;
  font-size: 17px;
  flex: none;
}

.ai-notice__text {
  min-width: 0;
  flex: 1;
}

.ai-notice__text strong {
  display: block;
  font-size: 13.5px;
  font-weight: 700;
  color: var(--pf-ink);
}

.ai-notice__text p {
  margin-top: 4px;
  font-size: 12.5px;
  line-height: 1.7;
  color: var(--pf-muted);
}

.ai-notice__text p strong {
  display: inline;
  font-weight: 600;
  color: var(--pf-ink-2);
}

.ai-notice__text code {
  padding: 1px 5px;
  border-radius: 5px;
  background: #f2f4f9;
  color: #3f4f6e;
  font-family: 'Inter', Consolas, monospace;
  font-size: 11.5px;
}

.ai-notice__tags {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  flex: none;
}

.ai-notice__tags span {
  display: inline-flex;
  align-items: center;
  height: 22px;
  padding: 0 8px;
  border-radius: 999px;
  background: #f3f5fb;
  color: var(--pf-muted);
  font-size: 11px;
  font-weight: 600;
  white-space: nowrap;
}

/* 工具切换 */
.ai-tools {
  display: grid;
  grid-template-columns: repeat(5, minmax(0, 1fr));
  gap: 10px;
  margin-bottom: 14px;
}

.ai-tool {
  display: flex;
  align-items: flex-start;
  gap: 9px;
  min-width: 0;
  padding: 12px 12px 11px;
  border: 1px solid var(--pf-line);
  border-radius: 15px;
  background: #ffffff;
  text-align: left;
  transition:
    border-color 0.18s ease,
    box-shadow 0.18s ease,
    background-color 0.18s ease,
    transform 0.18s ease;
}

.ai-tool:hover {
  border-color: #c9d8f5;
  box-shadow: 0 8px 20px rgba(31, 61, 130, 0.07);
  transform: translateY(-1px);
}

.ai-tool.is-active {
  border-color: var(--pf-primary);
  background: linear-gradient(180deg, #f5f8ff, #ffffff);
  box-shadow: 0 0 0 3px rgba(47, 107, 255, 0.1);
}

.ai-tool__icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 32px;
  height: 32px;
  border-radius: 10px;
  background: #f1f4fa;
  color: var(--pf-muted);
  font-size: 16px;
  flex: none;
}

.ai-tool__icon svg {
  width: 17px;
  height: 17px;
}

.ai-tool.is-active .ai-tool__icon {
  background: var(--pf-primary);
  color: #ffffff;
}

.ai-tool__text {
  display: flex;
  flex-direction: column;
  gap: 3px;
  min-width: 0;
}

.ai-tool__text strong {
  font-size: 12.8px;
  font-weight: 700;
  line-height: 1.35;
  color: var(--pf-ink);
  white-space: nowrap;
}

.ai-tool__text small {
  font-size: 11px;
  line-height: 1.5;
  color: var(--pf-muted);
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

/* 工作区 */
.ai-workspace {
  display: grid;
  grid-template-columns: minmax(0, 0.92fr) minmax(0, 1.08fr);
  gap: 14px;
  align-items: stretch;
}

.ai-panel {
  display: flex;
  flex-direction: column;
  min-width: 0;
  padding: 18px 20px 16px;
}

.ai-panel__head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 14px;
}

.ai-panel__head h3 {
  font-size: 15.5px;
  font-weight: 700;
  letter-spacing: -0.01em;
  color: var(--pf-ink);
}

.ai-panel__head p {
  margin-top: 3px;
  font-size: 12px;
  line-height: 1.55;
  color: var(--pf-muted);
}

.ai-panel__step {
  display: inline-flex;
  align-items: center;
  height: 23px;
  padding: 0 8px;
  border-radius: 7px;
  background: #f2f4f9;
  color: var(--pf-muted);
  font-size: 11px;
  font-weight: 600;
  white-space: nowrap;
  flex: none;
}

.ai-form {
  flex: 1;
  min-height: 0;
}

.ai-form :deep(.el-form-item) {
  display: block;
  margin-bottom: 14px;
}

.ai-form :deep(.el-form-item__label) {
  display: block;
  width: auto !important;
  height: auto;
  padding: 0;
  margin-bottom: 5px;
  font-size: 12px;
  line-height: 1.4;
  text-align: left;
  justify-content: flex-start;
}

.ai-form :deep(.el-form-item__content) {
  margin-left: 0 !important;
  line-height: normal;
}

.ai-form .form-grid {
  gap: 0 12px;
}

.ai-field-full {
  width: 100%;
}

.ai-form :deep(.el-select),
.ai-form :deep(.el-date-editor.el-input) {
  width: 100%;
}

.ai-data-preview {
  padding: 12px 13px;
  margin-bottom: 12px;
  border-radius: 13px;
  border: 1px solid var(--pf-line-soft);
  background: #fafbfd;
}

.ai-data-preview__title {
  margin-bottom: 8px;
  font-size: 11.5px;
  font-weight: 600;
  color: var(--pf-muted);
}

.ai-data-preview ul {
  display: flex;
  flex-wrap: wrap;
  gap: 8px 16px;
  list-style: none;
}

.ai-data-preview li {
  display: flex;
  align-items: baseline;
  gap: 5px;
  font-size: 12px;
  color: var(--pf-ink-2);
  white-space: nowrap;
}

.ai-data-preview li strong {
  font-family: 'Inter', var(--pf-font);
  font-size: 17px;
  font-weight: 700;
  color: var(--pf-primary);
}

.ai-project-preview {
  padding: 12px 13px;
  margin-bottom: 12px;
  border-radius: 13px;
  border: 1px solid var(--pf-line-soft);
  background: #fafbfd;
}

.ai-project-preview__top {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px 8px;
}

.ai-project-preview__top h4 {
  font-size: 13.5px;
  font-weight: 700;
  color: var(--pf-ink);
}

.ai-project-preview p {
  margin-top: 5px;
  font-size: 12px;
  line-height: 1.65;
  color: var(--pf-muted);
}

.ai-project-preview__meta {
  display: flex;
  flex-wrap: wrap;
  gap: 4px 12px;
  margin-top: 7px;
  font-size: 11.5px;
  color: var(--pf-ink-2);
}

.ai-panel__foot {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-top: 14px;
  padding-top: 13px;
  border-top: 1px solid var(--pf-line-soft);
}

.ai-panel__hint {
  font-size: 11.5px;
  line-height: 1.5;
  color: var(--pf-faint);
}

.ai-panel__foot .el-icon {
  margin-right: 4px;
}

/* 输出区 */
.ai-output__meta {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px 10px;
  margin-bottom: 10px;
}

.source-badge {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  height: 23px;
  padding: 0 8px;
  border-radius: 7px;
  background: #fff4e3;
  color: #9a5900;
  font-size: 11.5px;
  font-weight: 600;
  white-space: nowrap;
}

.source-badge i {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: #e58a00;
}

.source-badge.is-proxy {
  background: #e8f8f1;
  color: #0b6b4b;
}

.source-badge.is-proxy i {
  background: #12a56b;
}

.ai-output__time {
  font-size: 11.5px;
  color: var(--pf-muted);
  white-space: nowrap;
}

.ai-output__reason {
  font-size: 11.5px;
  color: #b4232b;
}

.ai-placeholder {
  display: flex;
  flex: 1;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  min-height: 386px;
  padding: 30px 22px;
  border-radius: 14px;
  border: 1px dashed #dbe3f0;
  background: #fbfcfe;
  text-align: center;
}

.ai-placeholder__icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 46px;
  height: 46px;
  border-radius: 14px;
  background: linear-gradient(135deg, #eef3ff, #f1ecff);
  color: #5b5bd6;
  font-size: 21px;
}

.ai-placeholder__title {
  margin-top: 12px;
  font-size: 14px;
  font-weight: 700;
  color: var(--pf-ink-2);
}

.ai-placeholder__desc {
  max-width: 350px;
  margin-top: 5px;
  font-size: 12.5px;
  line-height: 1.7;
  color: var(--pf-muted);
}

.ai-placeholder__tags {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 6px;
  margin-top: 14px;
}

.ai-placeholder__tags span {
  height: 22px;
  padding: 0 8px;
  border-radius: 999px;
  background: #f1f4fa;
  color: var(--pf-muted);
  font-size: 11px;
  font-weight: 600;
  line-height: 22px;
}

.ai-editor {
  flex: 1;
}

.ai-editor :deep(.el-textarea__inner) {
  min-height: 386px !important;
  padding: 13px 14px;
  border-radius: 13px;
  background: #fbfcfe;
  border: 1px solid #e6ebf4;
  color: #2c3a52;
  font-size: 12.8px;
  line-height: 1.85;
}

.ai-editor :deep(.el-textarea__inner:focus) {
  background: #ffffff;
  border-color: #a9c3ff;
  box-shadow: 0 0 0 3px rgba(47, 107, 255, 0.1);
}

.ai-saved {
  display: flex;
  align-items: center;
  gap: 6px;
  margin-top: 10px;
  padding: 9px 11px;
  border-radius: 10px;
  background: #f0faf5;
  border: 1px solid #cfeadd;
  color: #0b6b4b;
  font-size: 12px;
  line-height: 1.5;
}

.ai-saved button {
  padding: 0;
  border: 0;
  background: transparent;
  color: #0a5bd6;
  font-weight: 600;
  text-decoration: underline;
  text-underline-offset: 3px;
}

.ai-output__foot {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 9px 12px;
  margin-top: 13px;
  padding-top: 13px;
  border-top: 1px solid var(--pf-line-soft);
}

.ai-output__hint {
  flex: 1 1 180px;
  font-size: 11.5px;
  line-height: 1.5;
  color: var(--pf-faint);
}

.ai-output__actions {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px;
  flex: none;
}

.ai-output__actions .el-button {
  margin-left: 0;
}

.ai-output__actions .el-button + .el-button {
  margin-left: 0;
}

.ai-output__actions .el-icon {
  margin-right: 4px;
}

.ai-disclaimer {
  margin-top: 14px;
  font-size: 11.5px;
  line-height: 1.6;
  color: var(--pf-faint);
  text-align: center;
}

@media (max-width: 1320px) {
  .ai-tools {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }

  .ai-workspace {
    grid-template-columns: minmax(0, 1fr);
  }
}

@media (max-width: 900px) {
  .ai-tools {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (max-width: 620px) {
  .ai-tools {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
