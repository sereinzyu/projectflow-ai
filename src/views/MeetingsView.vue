<script setup>
import { computed, nextTick, reactive, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import {
  ChatLineSquare,
  CircleCheckFilled,
  Close,
  Delete,
  EditPen,
  List,
  Plus,
  Search,
  Timer,
} from '@element-plus/icons-vue'
import {
  DEMO_TODAY,
  OWNER_OPTIONS,
  TASK_STATUS_META,
} from '@/data/mock'
import { useProjectStore } from '@/stores/projectStore'
import {
  formatDateTime,
  formatDotDate,
  formatFullDate,
  getDueInfo,
  getOwnerMeta,
} from '@/utils/format'
import PageHeader from '@/components/PageHeader.vue'
import StatCard from '@/components/StatCard.vue'
import MetaTag from '@/components/MetaTag.vue'

const store = useProjectStore()
const route = useRoute()
const router = useRouter()

const keyword = ref('')
const projectFilter = ref('all')

const activeMeetingId = ref(null)
const detailVisible = ref(false)

const dialogVisible = ref(false)
const editingMeeting = ref(null)
const formRef = ref(null)
const formError = ref('')

let actionSeq = 0
function nextActionKey() {
  actionSeq += 1
  return `action-row-${actionSeq}`
}

const projectOptions = computed(() =>
  store.projects.map((project) => ({
    value: project.id,
    label: `${project.name}（${project.id}）`,
  })),
)

function projectOf(projectId) {
  return store.projectMap[projectId] || null
}

function formatMeetingTime(value) {
  const [date, clock] = String(value || '').trim().split(/\s+/)
  if (!date) return '时间待定'
  const full = date.includes('-') && date.length === 10 ? formatFullDate(date) : date
  return clock ? `${full} ${clock}` : full
}

function shortMeetingTime(value) {
  return String(value || '').replace(/-/g, '.')
}

function taskOf(action) {
  return action?.taskId ? store.taskMap[action.taskId] || null : null
}

const meetings = computed(() => store.meetings)

const filteredMeetings = computed(() => {
  const kw = keyword.value.trim().toLowerCase()
  return meetings.value.filter((meeting) => {
    if (projectFilter.value === 'none') {
      if (meeting.projectId) return false
    } else if (projectFilter.value !== 'all' && meeting.projectId !== projectFilter.value) {
      return false
    }
    if (!kw) return true
    const project = projectOf(meeting.projectId)
    return [
      meeting.title,
      meeting.id,
      meeting.content,
      meeting.conclusion,
      ...(meeting.attendees || []),
      ...(meeting.actions || []).map((action) => `${action.title} ${action.owner}`),
      project?.name || '',
    ].some((field) => String(field || '').toLowerCase().includes(kw))
  })
})

const hasActiveFilter = computed(
  () => Boolean(keyword.value.trim()) || projectFilter.value !== 'all',
)

const stats = computed(() => {
  const list = meetings.value
  const actions = list.flatMap((meeting) =>
    (meeting.actions || []).map((action) => ({ ...action, meetingId: meeting.id, meetingTitle: meeting.title })),
  )
  const linked = actions.filter((action) => taskOf(action))
  const unlinked = actions.filter((action) => !taskOf(action))
  const doneLinked = linked.filter((action) => taskOf(action).status === 'done')
  const openActions = actions.filter((action) => {
    const task = taskOf(action)
    return !task || task.status !== 'done'
  })
  const linkedProjectIds = new Set(list.map((meeting) => meeting.projectId).filter(Boolean))
  return {
    total: list.length,
    projectMeetings: list.filter((meeting) => meeting.projectId).length,
    generalMeetings: list.filter((meeting) => !meeting.projectId).length,
    linkedProjectCount: linkedProjectIds.size,
    actionsTotal: actions.length,
    linked: linked.length,
    unlinked: unlinked.length,
    doneLinked: doneLinked.length,
    openActions: openActions.length,
    actionCompletionRate: actions.length
      ? Math.round((doneLinked.length / actions.length) * 1000) / 10
      : 0,
  }
})

const activeMeeting = computed(() =>
  activeMeetingId.value
    ? store.meetings.find((meeting) => meeting.id === activeMeetingId.value) || null
    : null,
)

function clearFilters() {
  keyword.value = ''
  projectFilter.value = 'all'
}

function openDetail(meeting) {
  if (!meeting) return
  activeMeetingId.value = meeting.id
  detailVisible.value = true
}

function handleDrawerClosed() {
  activeMeetingId.value = null
}

function rowClassName({ row }) {
  return row.id === activeMeetingId.value ? 'is-highlight' : ''
}

function applyQuery() {
  const q = route.query
  if (q.project === 'none') projectFilter.value = 'none'
  else projectFilter.value =
    typeof q.project === 'string' && store.projectMap[q.project] ? q.project : 'all'
  keyword.value = ''
  if (typeof q.meeting === 'string') {
    const meeting = store.meetings.find((item) => item.id === q.meeting)
    if (meeting) openDetail(meeting)
  }
}

watch(() => route.query, applyQuery, { immediate: true })

function actionDueMeta(action) {
  const task = taskOf(action)
  if (task?.status === 'done') return { text: '关联任务已完成', tone: 'done' }
  if (!action.dueDate) return { text: '未设置截止日期', tone: 'normal' }
  return getDueInfo(action.dueDate, DEMO_TODAY)
}

/** 将会议行动项转为任务管理中的任务（需会议已关联项目） */
function handleConvertAction(meeting, action) {
  if (!meeting || !action) return
  if (!meeting.projectId) {
    ElMessage({
      type: 'warning',
      message: '该会议尚未关联项目，请先点击「编辑会议」选择关联项目后再转为任务',
      duration: 3000,
    })
    return
  }
  const result = store.createTaskFromAction(meeting.id, action.id)
  if (!result) {
    ElMessage({ type: 'error', message: '转换失败：未找到对应的会议或行动项', duration: 2600 })
    return
  }
  if (result.error === 'NO_PROJECT') {
    ElMessage({
      type: 'warning',
      message: '会议关联的项目不存在，请重新编辑会议选择有效的关联项目',
      duration: 3000,
    })
    return
  }
  ElMessage({
    type: 'success',
    message: `已创建任务「${result.name}」（${result.id}）并关联到该行动项`,
    duration: 3000,
    showClose: true,
  })
}

function goToTask(taskId) {
  if (!taskId) return
  detailVisible.value = false
  router.push({ path: '/tasks', query: { task: taskId } })
}

// ---------------- 表单 ----------------
const createInitialForm = () => ({
  title: '',
  projectId: '',
  time: formatDateTime(),
  attendees: [],
  content: '',
  conclusion: '',
  actions: [],
})

const form = reactive(createInitialForm())

const rules = {
  title: [
    { required: true, message: '请输入会议主题', trigger: 'blur' },
    { min: 2, max: 40, message: '会议主题长度需在 2 到 40 个字符之间', trigger: 'blur' },
  ],
  time: [{ required: true, message: '请选择会议时间', trigger: 'change' }],
  attendees: [
    {
      type: 'array',
      required: true,
      min: 1,
      message: '请至少选择一位参会人员',
      trigger: 'change',
    },
  ],
  content: [
    { required: true, message: '请填写会议内容记录', trigger: 'blur' },
    { min: 5, max: 800, message: '会议内容长度需在 5 到 800 个字符之间', trigger: 'blur' },
  ],
  conclusion: [
    { required: true, message: '请填写会议结论', trigger: 'blur' },
    { min: 5, max: 300, message: '会议结论长度需在 5 到 300 个字符之间', trigger: 'blur' },
  ],
}

function openCreate() {
  editingMeeting.value = null
  Object.assign(form, createInitialForm())
  if (
    projectFilter.value !== 'all' &&
    projectFilter.value !== 'none' &&
    store.projectMap[projectFilter.value]
  ) {
    form.projectId = projectFilter.value
  }
  formError.value = ''
  dialogVisible.value = true
  nextTick(() => formRef.value?.clearValidate())
}

function openEdit(meeting) {
  if (!meeting) return
  editingMeeting.value = meeting
  Object.assign(form, {
    title: meeting.title || '',
    projectId: meeting.projectId || '',
    time: meeting.time || formatDateTime(),
    attendees: Array.isArray(meeting.attendees) ? [...meeting.attendees] : [],
    content: meeting.content || '',
    conclusion: meeting.conclusion || '',
    actions: (meeting.actions || []).map((action) => ({
      key: nextActionKey(),
      id: action.id,
      title: action.title || '',
      owner: action.owner || '',
      dueDate: action.dueDate || '',
      taskId: action.taskId || null,
    })),
  })
  formError.value = ''
  dialogVisible.value = true
  nextTick(() => formRef.value?.clearValidate())
}

function addActionRow() {
  form.actions.push({
    key: nextActionKey(),
    id: undefined,
    title: '',
    owner: '',
    dueDate: '',
    taskId: null,
  })
}

function removeActionRow(index) {
  form.actions.splice(index, 1)
}

function buildCleanActions() {
  const cleaned = []
  for (let index = 0; index < form.actions.length; index += 1) {
    const row = form.actions[index]
    const title = String(row.title || '').trim()
    const owner = row.owner || ''
    const dueDate = row.dueDate || ''
    if (!title && !owner && !dueDate) continue
    if (!title) return { error: `第 ${index + 1} 项行动项缺少行动内容` }
    if (!owner) return { error: `第 ${index + 1} 项行动项「${title}」未选择负责人` }
    if (!dueDate) return { error: `第 ${index + 1} 项行动项「${title}」未选择截止日期` }
    cleaned.push({
      id: row.id,
      title,
      owner,
      dueDate,
      taskId: row.taskId || null,
    })
  }
  return { actions: cleaned }
}

function handleSubmit() {
  if (!formRef.value) return
  formError.value = ''
  formRef.value.validate((valid) => {
    if (!valid) return
    const actionResult = buildCleanActions()
    if (actionResult.error) {
      formError.value = actionResult.error
      return
    }
    const payload = {
      title: form.title,
      projectId: form.projectId || null,
      time: form.time,
      attendees: [...form.attendees],
      content: form.content,
      conclusion: form.conclusion,
      actions: actionResult.actions,
    }
    if (editingMeeting.value) {
      const updated = store.updateMeeting(editingMeeting.value.id, payload)
      if (!updated) {
        formError.value = '未找到要更新的会议纪要，可能已被删除'
        return
      }
      dialogVisible.value = false
      ElMessage({
        type: 'success',
        message: `会议「${updated.title}」纪要已更新，共 ${updated.actions.length} 项行动项`,
        duration: 2400,
      })
    } else {
      const created = store.addMeeting(payload)
      dialogVisible.value = false
      ElMessage({
        type: 'success',
        message: `会议「${created.title}」纪要已保存，编号 ${created.id}`,
        duration: 2600,
      })
    }
  })
}

async function handleDelete(meeting) {
  if (!meeting) return
  const actionCount = (meeting.actions || []).length
  const linkedCount = (meeting.actions || []).filter((action) => taskOf(action)).length
  try {
    await ElMessageBox.confirm(
      `确定删除会议纪要「${meeting.title}」吗？其中 ${actionCount} 项行动项将一并删除${
        linkedCount ? `（已关联的 ${linkedCount} 项任务会保留，但解除行动项关联）` : ''
      }。`,
      '删除会议纪要',
      { type: 'warning', confirmButtonText: '确认删除', cancelButtonText: '取消' },
    )
  } catch {
    return
  }
  const deleted = store.deleteMeeting(meeting.id)
  if (deleted) {
    if (activeMeetingId.value === meeting.id) detailVisible.value = false
    ElMessage({ type: 'success', message: `已删除会议纪要「${deleted.title}」`, duration: 2400 })
  }
}
</script>

<template>
  <div class="pf-page meetings-view">
    <PageHeader
      eyebrow="项目协同 · MEETING MINUTES"
      title="会议纪要"
      description="整理项目例会、评审会与专题会的讨论内容、结论与行动项；可将行动项一键转为任务管理中的任务并建立双向关联。"
    >
      <template #actions>
        <el-button @click="clearFilters">重置筛选</el-button>
        <el-button type="primary" @click="openCreate">
          <el-icon><Plus /></el-icon>
          新建会议纪要
        </el-button>
      </template>
    </PageHeader>

    <section class="stat-grid" aria-label="会议与行动项统计">
      <StatCard
        label="会议纪要总数"
        :value="stats.total"
        suffix="份"
        :icon="ChatLineSquare"
        tone="blue"
        :note="`关联项目 ${stats.projectMeetings} 份 · 综合会议 ${stats.generalMeetings} 份`"
      />
      <StatCard
        label="行动项总数"
        :value="stats.actionsTotal"
        suffix="项"
        :icon="List"
        tone="violet"
        :note="`已关联任务 ${stats.linked} 项 · 其中已完成 ${stats.doneLinked} 项`"
      />
      <StatCard
        label="待跟进行动项"
        :value="stats.openActions"
        suffix="项"
        :icon="Timer"
        tone="amber"
        :note="`其中 ${stats.unlinked} 项尚未转为任务，建议尽快指派`"
      />
      <StatCard
        label="已完成行动项"
        :value="stats.doneLinked"
        suffix="项"
        :icon="CircleCheckFilled"
        tone="green"
        :note="`按全部行动项计算完成率 ${stats.actionCompletionRate}%`"
      />
    </section>

    <section class="pf-card toolbar-card">
      <div class="toolbar">
        <el-input
          v-model="keyword"
          class="toolbar__search"
          placeholder="搜索会议主题、参会人、结论或行动项"
          clearable
          :prefix-icon="Search"
        />
        <el-select v-model="projectFilter" class="toolbar__select is-wide" placeholder="关联项目">
          <el-option label="全部会议" value="all" />
          <el-option label="综合会议（未关联项目）" value="none" />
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
          共 <strong>{{ filteredMeetings.length }}</strong> 份会议纪要
          <template v-if="hasActiveFilter">（全部 {{ stats.total }} 份）</template>
        </span>
      </div>
    </section>

    <section class="pf-card pf-table-card">
      <div class="pf-table-card__head">
        <div>
          <h3 class="pf-table-card__title">会议纪要列表</h3>
          <p class="pf-table-card__sub">
            点击任意行查看会议详情与行动项；行动项可转化为任务并自动带入所属项目、负责人与截止日期
          </p>
        </div>
      </div>

      <el-table
        :data="filteredMeetings"
        row-key="id"
        class="pf-table is-clickable"
        :row-class-name="rowClassName"
        @row-click="openDetail"
      >
        <el-table-column label="会议主题" min-width="230">
          <template #default="{ row }">
            <div class="cell-main">
              <span class="cell-title cell-title--clamp">{{ row.title }}</span>
              <span class="cell-meta">
                <span class="cell-code">{{ row.id }}</span>
                <em>·</em>
                <span>{{ shortMeetingTime(row.time) }}</span>
              </span>
            </div>
          </template>
        </el-table-column>

        <el-table-column label="关联项目" min-width="140">
          <template #default="{ row }">
            <button
              v-if="row.projectId"
              type="button"
              class="project-link"
              :title="projectOf(row.projectId)?.name || '未关联项目'"
              @click.stop="store.openProject(row.projectId)"
            >
              {{ projectOf(row.projectId)?.name || '未找到项目' }}
            </button>
            <span v-else class="general-tag">综合会议</span>
          </template>
        </el-table-column>

        <el-table-column label="参会人员" min-width="150">
          <template #default="{ row }">
            <div v-if="row.attendees?.length" class="avatar-stack" :title="row.attendees.join('、')">
              <span
                v-for="name in row.attendees.slice(0, 4)"
                :key="name"
                class="avatar-stack__item"
                :style="{
                  background: getOwnerMeta(name).bg,
                  color: getOwnerMeta(name).color,
                }"
              >
                {{ name.slice(-1) }}
              </span>
              <span v-if="row.attendees.length > 4" class="avatar-stack__more">
                +{{ row.attendees.length - 4 }}
              </span>
              <span class="avatar-stack__count">{{ row.attendees.length }} 人</span>
            </div>
            <span v-else class="verify-empty">未记录</span>
          </template>
        </el-table-column>

        <el-table-column label="会议结论" min-width="200">
          <template #default="{ row }">
            <span class="cell-desc">{{ row.conclusion }}</span>
          </template>
        </el-table-column>

        <el-table-column label="行动项" width="118">
          <template #default="{ row }">
            <div class="cell-main">
              <span class="action-count">
                共 {{ row.actions?.length || 0 }} 项
              </span>
              <span class="cell-meta">
                已关联 {{ (row.actions || []).filter((action) => taskOf(action)).length }} 项
              </span>
            </div>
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
            <p class="empty-state__title">{{ hasActiveFilter ? '没有符合条件的会议纪要' : '还没有会议纪要' }}</p>
            <p class="empty-state__desc">
              {{
                hasActiveFilter
                  ? '可尝试清空筛选条件，或切换关联项目查看其他会议记录。'
                  : '点击「新建会议纪要」整理第一场会议，或先在 AI 助理中生成会议纪要草稿。'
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
              新建会议纪要
            </el-button>
          </div>
        </template>
      </el-table>
    </section>

    <!-- 会议详情抽屉 -->
    <el-drawer
      v-model="detailVisible"
      size="520px"
      :with-header="false"
      class="pf-detail-drawer pf-task-drawer"
      append-to-body
      @closed="handleDrawerClosed"
    >
      <template v-if="activeMeeting">
        <div class="tdrawer">
          <header class="tdrawer__head">
            <div class="tdrawer__tags">
              <span class="pf-tag meeting-tag"><i></i>会议纪要</span>
              <span class="cell-code">{{ activeMeeting.id }}</span>
              <span class="head-time">{{ formatDotDate(String(activeMeeting.time).slice(0, 10)) }}</span>
            </div>
            <button type="button" class="tdrawer__close" aria-label="关闭" @click="detailVisible = false">
              <el-icon><Close /></el-icon>
            </button>
          </header>

          <div class="tdrawer__body">
            <h2 class="tdrawer__title">{{ activeMeeting.title }}</h2>
            <p class="tdrawer__project">
              关联项目：
              <button
                v-if="activeMeeting.projectId"
                type="button"
                class="project-link"
                @click="store.openProject(activeMeeting.projectId)"
              >
                {{ projectOf(activeMeeting.projectId)?.name || '未找到项目' }}
              </button>
              <span v-else class="is-muted">综合会议（未关联项目，行动项暂不能转为任务）</span>
            </p>

            <dl class="tdrawer__meta">
              <div class="span-2">
                <dt>会议时间</dt>
                <dd>{{ formatMeetingTime(activeMeeting.time) }}</dd>
              </div>
              <div class="span-2">
                <dt>参会人员（{{ activeMeeting.attendees?.length || 0 }} 人）</dt>
                <dd>
                  <div v-if="activeMeeting.attendees?.length" class="attendee-list">
                    <span
                      v-for="name in activeMeeting.attendees"
                      :key="name"
                      class="attendee-chip"
                    >
                      <i
                        :style="{
                          background: getOwnerMeta(name).bg,
                          color: getOwnerMeta(name).color,
                        }"
                      >
                        {{ name.slice(-1) }}
                      </i>
                      {{ name }}
                    </span>
                  </div>
                  <span v-else class="is-muted">未记录参会人员</span>
                </dd>
              </div>
            </dl>

            <section class="tdrawer__block">
              <h3>会议内容</h3>
              <p class="pre-wrap">{{ activeMeeting.content || '暂无会议内容记录。' }}</p>
            </section>

            <section class="tdrawer__block">
              <h3>会议结论</h3>
              <div class="conclusion-box">{{ activeMeeting.conclusion || '暂无会议结论。' }}</div>
            </section>

            <section class="tdrawer__block">
              <div class="actions-head">
                <h3>行动项（{{ activeMeeting.actions?.length || 0 }}）</h3>
                <span class="actions-head__tip">未关联任务的行动项可点击「转为任务」</span>
              </div>

              <div v-if="activeMeeting.actions?.length" class="action-list">
                <article
                  v-for="(action, index) in activeMeeting.actions"
                  :key="action.id"
                  class="action-card"
                  :class="{ 'is-linked': taskOf(action) }"
                >
                  <div class="action-card__top">
                    <span class="action-card__index">{{ index + 1 }}</span>
                    <h4>{{ action.title }}</h4>
                    <span class="cell-code">{{ action.id }}</span>
                  </div>

                  <div class="action-card__meta">
                    <span class="owner-inline">
                      <span
                        class="owner-inline__avatar"
                        :style="{
                          background: getOwnerMeta(action.owner).bg,
                          color: getOwnerMeta(action.owner).color,
                        }"
                      >
                        {{ action.owner.slice(-1) || '?' }}
                      </span>
                      <span class="owner-inline__name">{{ action.owner || '待指派' }}</span>
                    </span>
                    <span
                      class="action-card__due"
                      :class="`is-${actionDueMeta(action).tone}`"
                    >
                      {{ action.dueDate ? `截止 ${formatDotDate(action.dueDate)}` : '截止 待定' }}
                      <template v-if="taskOf(action)?.status !== 'done'">
                        · {{ actionDueMeta(action).text }}
                      </template>
                    </span>
                  </div>

                  <div v-if="taskOf(action)" class="action-card__task">
                    <div class="action-card__task-main">
                      <span class="task-label">关联任务</span>
                      <button type="button" class="project-link" @click="goToTask(taskOf(action).id)">
                        {{ taskOf(action).name }}
                      </button>
                      <MetaTag
                        :meta="TASK_STATUS_META[taskOf(action).status] || TASK_STATUS_META.todo"
                      />
                    </div>
                    <div class="action-card__task-foot">
                      <span class="cell-code">{{ taskOf(action).id }}</span>
                      <span class="cell-meta">负责人 {{ taskOf(action).owner }}</span>
                      <button type="button" class="row-action" @click="goToTask(taskOf(action).id)">
                        查看任务
                      </button>
                    </div>
                  </div>
                  <div v-else class="action-card__foot">
                    <span class="unlinked-tip">尚未关联任务</span>
                    <el-button type="primary" size="small" plain @click="handleConvertAction(activeMeeting, action)">
                      转为任务
                    </el-button>
                  </div>
                </article>
              </div>
              <div v-else class="measure-box is-muted">
                本次会议暂无行动项，可在编辑会议时添加负责人与截止日期。
              </div>
            </section>
          </div>

          <footer class="tdrawer__foot">
            <el-button type="danger" plain @click="handleDelete(activeMeeting)">
              <el-icon><Delete /></el-icon>
              删除纪要
            </el-button>
            <el-button type="primary" @click="openEdit(activeMeeting)">
              <el-icon><EditPen /></el-icon>
              编辑会议
            </el-button>
          </footer>
        </div>
      </template>
    </el-drawer>

    <!-- 新建 / 编辑会议纪要 -->
    <el-dialog
      v-model="dialogVisible"
      width="760px"
      top="4vh"
      :close-on-click-modal="false"
      append-to-body
    >
      <template #header>
        <div class="pf-dlg-head">
          <span class="pf-dlg-head__icon tone-teal">
            <el-icon><ChatLineSquare /></el-icon>
          </span>
          <div>
            <h3 class="pf-dlg-head__title">{{ editingMeeting ? '编辑会议纪要' : '新建会议纪要' }}</h3>
            <p class="pf-dlg-head__desc">
              {{
                editingMeeting
                  ? `会议编号 ${editingMeeting.id} · 修改内容或行动项后，关联任务与行动项 ID 保持兼容`
                  : '记录会议主题、参会人员、内容与结论，并可同时添加多项行动项'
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
        class="pf-form meeting-form"
        @submit.prevent="handleSubmit"
      >
        <div class="form-grid">
          <el-form-item label="会议主题" prop="title" class="span-2">
            <el-input
              v-model="form.title"
              maxlength="40"
              show-word-limit
              clearable
              placeholder="例如：智能烹饪设备项目第 13 周研发例会"
              autocomplete="off"
            />
          </el-form-item>

          <el-form-item label="关联项目（选填）" prop="projectId">
            <el-select v-model="form.projectId" placeholder="不关联项目（综合会议）" clearable filterable>
              <el-option
                v-for="item in projectOptions"
                :key="item.value"
                :label="item.label"
                :value="item.value"
              />
            </el-select>
          </el-form-item>

          <el-form-item label="会议时间" prop="time">
            <el-date-picker
              v-model="form.time"
              type="datetime"
              value-format="YYYY-MM-DD HH:mm"
              format="YYYY-MM-DD HH:mm"
              placeholder="选择会议日期与时间"
            />
          </el-form-item>

          <el-form-item label="参会人员" prop="attendees" class="span-2">
            <el-select
              v-model="form.attendees"
              multiple
              filterable
              allow-create
              placeholder="选择参会人员（支持输入自定义姓名）"
              class="attendee-select"
            >
              <el-option
                v-for="person in OWNER_OPTIONS"
                :key="person.name"
                :label="`${person.name} · ${person.role}`"
                :value="person.name"
              />
            </el-select>
          </el-form-item>

          <el-form-item label="会议内容" prop="content" class="span-2">
            <el-input
              v-model="form.content"
              type="textarea"
              :rows="3"
              maxlength="800"
              show-word-limit
              resize="none"
              placeholder="记录讨论要点、数据反馈与关键分歧"
            />
          </el-form-item>

          <el-form-item label="会议结论" prop="conclusion" class="span-2">
            <el-input
              v-model="form.conclusion"
              type="textarea"
              :rows="2"
              maxlength="300"
              show-word-limit
              resize="none"
              placeholder="明确会议形成的决定、范围冻结或资源安排"
            />
          </el-form-item>
        </div>

        <div class="action-editor">
          <div class="action-editor__head">
            <div>
              <h4>行动项（{{ form.actions.length }}）</h4>
              <p>填写完整行动内容、负责人与截止日期后，可在会议详情中一键转为任务</p>
            </div>
            <el-button text type="primary" @click="addActionRow">
              <el-icon><Plus /></el-icon>
              添加行动项
            </el-button>
          </div>

          <p v-if="!form.actions.length" class="action-editor__empty">
            暂无行动项。点击「添加行动项」记录需要跟进的事项。
          </p>

          <div v-for="(action, index) in form.actions" :key="action.key" class="action-row">
            <span class="action-row__index">{{ index + 1 }}</span>
            <el-input
              v-model="action.title"
              class="action-row__title"
              maxlength="40"
              placeholder="行动项内容，例如：完成散热结构整改并提交复测样机"
            />
            <el-select
              v-model="action.owner"
              class="action-row__owner"
              placeholder="负责人"
              clearable
              filterable
            >
              <el-option
                v-for="person in OWNER_OPTIONS"
                :key="person.name"
                :label="person.name"
                :value="person.name"
              />
            </el-select>
            <el-date-picker
              v-model="action.dueDate"
              class="action-row__date"
              type="date"
              value-format="YYYY-MM-DD"
              format="MM月DD日"
              placeholder="截止日期"
            />
            <button
              type="button"
              class="action-row__remove"
              title="移除行动项"
              aria-label="移除行动项"
              @click="removeActionRow(index)"
            >
              <el-icon><Delete /></el-icon>
            </button>
            <p v-if="action.taskId" class="action-row__linked">
              已关联任务 {{ action.taskId }}，保存后保留关联关系
            </p>
          </div>
        </div>

        <p v-if="formError" class="form-error-text">{{ formError }}</p>
      </el-form>

      <template #footer>
        <div class="pf-dlg-footer">
          <span class="pf-dlg-footer__tip">
            {{ form.projectId ? '关联项目后，行动项可在详情中一键转为任务' : '未关联项目时行动项无法转为任务，可随时回来补充' }}
          </span>
          <div class="pf-dlg-footer__actions">
            <el-button @click="dialogVisible = false">取消</el-button>
            <el-button type="primary" @click="handleSubmit">
              {{ editingMeeting ? '保存修改' : '保存会议纪要' }}
            </el-button>
          </div>
        </div>
      </template>
    </el-dialog>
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

.avatar-stack {
  display: flex;
  align-items: center;
}

.avatar-stack__item {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 25px;
  height: 25px;
  margin-left: -6px;
  border-radius: 50%;
  border: 2px solid #ffffff;
  font-size: 10px;
  font-weight: 700;
  flex: none;
}

.avatar-stack__item:first-child {
  margin-left: 0;
}

.avatar-stack__more {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  height: 25px;
  min-width: 25px;
  margin-left: -6px;
  padding: 0 5px;
  border-radius: 999px;
  border: 2px solid #ffffff;
  background: #f0f3f8;
  color: var(--pf-muted);
  font-family: 'Inter', var(--pf-font);
  font-size: 10px;
  font-weight: 700;
}

.avatar-stack__count {
  margin-left: 6px;
  font-size: 11.5px;
  color: var(--pf-muted);
  white-space: nowrap;
}

.action-count {
  font-size: 12.5px;
  font-weight: 600;
  color: var(--pf-ink);
  white-space: nowrap;
}

.verify-empty {
  font-size: 12px;
  color: var(--pf-faint);
}

.empty-state__action {
  margin-top: 14px;
}

/* 表单内行动项编辑 */
.action-editor {
  margin-top: 2px;
  padding: 14px 14px 12px;
  border-radius: 14px;
  border: 1px solid var(--pf-line);
  background: #fafbfd;
}

.action-editor__head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 10px;
  margin-bottom: 8px;
}

.action-editor__head h4 {
  font-size: 13.5px;
  font-weight: 700;
  color: var(--pf-ink);
}

.action-editor__head p {
  margin-top: 3px;
  font-size: 11.5px;
  line-height: 1.55;
  color: var(--pf-muted);
}

.action-editor__empty {
  padding: 12px 2px 4px;
  font-size: 12.5px;
  color: var(--pf-muted);
}

.action-row {
  display: grid;
  grid-template-columns: 22px minmax(0, 1fr) 112px 118px 28px;
  align-items: center;
  gap: 8px;
  margin-top: 8px;
}

.action-row__index {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 22px;
  height: 22px;
  border-radius: 7px;
  background: var(--pf-primary-soft);
  color: var(--pf-primary-700);
  font-family: 'Inter', var(--pf-font);
  font-size: 11px;
  font-weight: 700;
}

.action-row__owner,
.action-row__date {
  width: 100% !important;
}

.action-row__remove {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 28px;
  height: 28px;
  border: 0;
  border-radius: 8px;
  background: transparent;
  color: var(--pf-faint);
  font-size: 14px;
}

.action-row__remove:hover {
  background: #feefef;
  color: #d6383e;
}

.action-row__linked {
  grid-column: 2 / -1;
  margin-top: -2px;
  font-size: 11px;
  color: var(--pf-primary-700);
}

.meeting-form :deep(.attendee-select .el-tag) {
  margin-right: 2px;
}

.head-time {
  font-family: 'Inter', var(--pf-font);
  font-size: 12px;
  color: var(--pf-muted);
}

.meeting-tag {
  color: #0b8a83;
  background: #e6f7f5;
}

.meeting-tag i {
  background: #0b8a83 !important;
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
  line-height: 1.6;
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

.tdrawer__meta {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 14px 16px;
  margin: 16px 0 0;
  padding: 15px 16px;
  border-radius: 14px;
  border: 1px solid var(--pf-line-soft);
}

.tdrawer__meta .span-2 {
  grid-column: 1 / -1;
}

.tdrawer__meta dt {
  margin-bottom: 5px;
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

.tdrawer__meta dd .is-muted {
  font-weight: 400;
  color: var(--pf-faint);
}

.attendee-list {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.attendee-chip {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  height: 26px;
  padding: 0 8px 0 4px;
  border-radius: 999px;
  background: #f5f7fb;
  font-size: 12px;
  font-weight: 500;
  color: var(--pf-ink-2);
  white-space: nowrap;
}

.attendee-chip i {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 18px;
  height: 18px;
  border-radius: 50%;
  font-size: 9px;
  font-style: normal;
  font-weight: 700;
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

.pre-wrap {
  white-space: pre-wrap;
  word-break: break-word;
}

.conclusion-box {
  padding: 12px 14px;
  border-radius: 12px;
  border: 1px solid #cfe9e6;
  background: #f2fbfa;
  font-size: 12.8px;
  line-height: 1.75;
  color: #1d5752;
  white-space: pre-wrap;
  word-break: break-word;
}

.measure-box {
  padding: 12px 14px;
  border-radius: 12px;
  font-size: 12.8px;
  line-height: 1.75;
}

.measure-box.is-muted {
  background: #f8f9fc;
  border: 1px solid var(--pf-line-soft);
  color: var(--pf-muted);
}

.actions-head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 10px;
  margin-bottom: 8px;
}

.actions-head h3 {
  margin-bottom: 0;
}

.actions-head__tip {
  font-size: 11.5px;
  color: var(--pf-faint);
}

.action-list {
  display: flex;
  flex-direction: column;
  gap: 9px;
}

.action-card {
  padding: 12px 13px;
  border-radius: 13px;
  border: 1px solid var(--pf-line);
  background: #ffffff;
}

.action-card.is-linked {
  border-color: #dbe6fa;
  background: #fbfcff;
}

.action-card__top {
  display: flex;
  align-items: flex-start;
  gap: 7px;
}

.action-card__index {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 20px;
  height: 20px;
  margin-top: 1px;
  border-radius: 6px;
  background: var(--pf-primary-soft);
  color: var(--pf-primary-700);
  font-family: 'Inter', var(--pf-font);
  font-size: 10.5px;
  font-weight: 700;
  flex: none;
}

.action-card__top h4 {
  flex: 1;
  min-width: 0;
  font-size: 13px;
  font-weight: 600;
  line-height: 1.55;
  color: var(--pf-ink);
  word-break: break-word;
}

.action-card__meta {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px 12px;
  margin-top: 8px;
}

.action-card__due {
  font-size: 11.5px;
  color: var(--pf-muted);
}

.action-card__due.is-overdue {
  color: #c8323a;
  font-weight: 600;
}

.action-card__due.is-soon {
  color: #b86a00;
  font-weight: 600;
}

.action-card__due.is-done {
  color: #0b7a53;
  font-weight: 600;
}

.action-card__task {
  margin-top: 9px;
  padding: 9px 10px;
  border-radius: 10px;
  background: #f3f7ff;
  border: 1px solid #e2ebfb;
}

.action-card__task-main {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px 8px;
}

.task-label {
  font-size: 10.5px;
  font-weight: 700;
  color: var(--pf-primary-700);
  background: #ffffff;
  border-radius: 5px;
  padding: 2px 5px;
  flex: none;
}

.action-card__task-main .project-link {
  flex: 0 1 auto;
  max-width: 240px;
  white-space: normal;
  line-height: 1.45;
}

.action-card__task-foot {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 4px 10px;
  margin-top: 6px;
}

.action-card__task-foot .row-action {
  margin-left: auto;
}

.action-card__foot {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  margin-top: 9px;
  padding-top: 9px;
  border-top: 1px dashed #e9edf4;
}

.unlinked-tip {
  font-size: 11.5px;
  color: #b86a00;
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

@media (max-width: 620px) {
  .action-row {
    grid-template-columns: 22px minmax(0, 1fr) 28px;
  }

  .action-row__owner,
  .action-row__date {
    grid-column: 2 / 3;
  }

  .action-row__linked {
    grid-column: 2 / -1;
  }
}
</style>
