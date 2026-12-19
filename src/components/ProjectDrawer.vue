<script setup>
import { computed } from 'vue'
import { useRouter } from 'vue-router'
import {
  Aim,
  ArrowRight,
  Calendar,
  Close,
  Flag,
  List,
  Management,
  Timer,
  User,
  WarningFilled,
} from '@element-plus/icons-vue'
import {
  HEALTH_META,
  PRIORITY_META,
  PROJECT_STATUS_META,
  RISK_LEVEL_META,
  RISK_STATUS_META,
} from '@/data/mock'
import { useProjectStore } from '@/stores/projectStore'
import MetaTag from '@/components/MetaTag.vue'
import {
  daysFromDemo,
  formatFullDate,
  formatMonthDay,
  getOwnerMeta,
} from '@/utils/format'

const store = useProjectStore()
const router = useRouter()

const visible = computed({
  get: () => store.drawerVisible,
  set: (value) => {
    if (!value) store.closeProject()
    else store.drawerVisible = true
  },
})

const project = computed(() => store.selectedProject)

const healthKey = computed(
  () => (project.value && store.healthMap[project.value.id]) || 'healthy',
)
const healthMeta = computed(() => HEALTH_META[healthKey.value] || HEALTH_META.healthy)
const statusMeta = computed(
  () => PROJECT_STATUS_META[project.value?.status] || PROJECT_STATUS_META.active,
)
const priorityMeta = computed(() => PRIORITY_META[project.value?.priority] || PRIORITY_META.P2)
const ownerMeta = computed(() => getOwnerMeta(project.value?.owner))

const tasks = computed(() =>
  project.value ? store.tasks.filter((task) => task.projectId === project.value.id) : [],
)
const doneTasks = computed(() => tasks.value.filter((task) => task.status === 'done'))
const overdueTasks = computed(() => tasks.value.filter((task) => task.status === 'overdue'))

const milestones = computed(() =>
  project.value
    ? store.milestones
        .filter((item) => item.projectId === project.value.id)
        .sort((a, b) => String(a.planDate).localeCompare(String(b.planDate)))
    : [],
)
const completedMilestones = computed(() =>
  milestones.value.filter((item) => item.status === 'completed'),
)
const nextMilestone = computed(
  () => milestones.value.find((item) => item.status !== 'completed') || null,
)
const delayedMilestones = computed(() =>
  milestones.value.filter((item) => item.status === 'delayed'),
)

const risks = computed(() =>
  project.value ? store.risks.filter((risk) => risk.projectId === project.value.id) : [],
)
const openRisks = computed(() => risks.value.filter((risk) => risk.status !== 'closed'))
const topRisk = computed(() => {
  const sorted = [...openRisks.value].sort(
    (a, b) => (RISK_LEVEL_META[b.level]?.weight || 0) - (RISK_LEVEL_META[a.level]?.weight || 0),
  )
  return sorted[0] || null
})

const issues = computed(() =>
  project.value ? store.issues.filter((issue) => issue.projectId === project.value.id) : [],
)
const openIssues = computed(() => issues.value.filter((issue) => issue.status !== 'closed'))
const seriousIssues = computed(() =>
  openIssues.value.filter((issue) => ['critical', 'high'].includes(issue.level)),
)

const watchReasons = computed(() => {
  const reasons = []
  if (openRisks.value.some((risk) => risk.level === 'medium')) reasons.push('存在未关闭的中风险')
  if (overdueTasks.value.length) reasons.push(`${overdueTasks.value.length} 项逾期任务`)
  if (delayedMilestones.value.length) reasons.push(`${delayedMilestones.value.length} 个延期里程碑`)
  if (seriousIssues.value.length) reasons.push(`${seriousIssues.value.length} 条高等级未关闭问题`)
  return reasons
})

const taskRate = computed(() =>
  tasks.value.length ? Math.round((doneTasks.value.length / tasks.value.length) * 100) : 0,
)

const durationText = computed(() => {
  if (!project.value) return ''
  return `${formatFullDate(project.value.startDate)} 至 ${formatFullDate(project.value.endDate)}`
})

const endCountdown = computed(() => {
  if (!project.value) return null
  if (project.value.status === 'completed') return { text: '已完成交付', tone: 'done' }
  const days = daysFromDemo(project.value.endDate)
  if (days === null) return null
  if (days < 0) return { text: `已超出计划结束日 ${Math.abs(days)} 天`, tone: 'overdue' }
  if (days === 0) return { text: '今天到达计划结束日', tone: 'soon' }
  if (days <= 30) return { text: `距计划结束 ${days} 天`, tone: 'soon' }
  return { text: `距计划结束 ${days} 天`, tone: 'normal' }
})

function milestoneCountdown(milestone) {
  if (!milestone) return ''
  const days = daysFromDemo(milestone.planDate)
  if (days === null) return '待定'
  if (milestone.status === 'delayed' || days < 0) return `已延期 ${Math.abs(days)} 天`
  if (days === 0) return '今天到期'
  return days <= 7 ? `${days} 天后到期` : `${days} 天后`
}

function goToTasks() {
  if (!project.value) return
  const projectId = project.value.id
  store.closeProject()
  router.push({ path: '/tasks', query: { project: projectId } })
}

function goToProjects() {
  store.closeProject()
  router.push('/projects')
}

function goToMilestones() {
  if (!project.value) return
  const projectId = project.value.id
  store.closeProject()
  router.push({ path: '/milestones', query: { project: projectId } })
}
</script>

<template>
  <el-drawer
    v-model="visible"
    size="500px"
    :with-header="false"
    class="pf-project-drawer"
    append-to-body
    destroy-on-close
  >
    <div v-if="project" class="project-detail">
      <header class="detail-head">
        <div class="detail-head__bar">
          <span class="detail-code">{{ project.id }} · {{ project.category }}</span>
          <button type="button" class="detail-close" aria-label="关闭项目详情" @click="store.closeProject">
            <el-icon><Close /></el-icon>
          </button>
        </div>

        <div class="detail-title-row">
          <span
            class="detail-logo"
            :style="{ background: ownerMeta.bg, color: ownerMeta.color }"
            aria-hidden="true"
          >
            {{ project.name.slice(0, 1) }}
          </span>
          <div class="detail-title-text">
            <h2>{{ project.name }}</h2>
            <div class="detail-tags">
              <MetaTag :meta="{ label: healthMeta.label, color: healthMeta.color, bg: healthMeta.soft }" />
              <MetaTag :meta="statusMeta" />
              <span
                class="detail-priority"
                :style="{ color: priorityMeta.color, background: priorityMeta.bg }"
              >
                {{ priorityMeta.label }}
              </span>
            </div>
          </div>
        </div>
      </header>

      <div class="detail-body">
        <p class="detail-summary">{{ project.description || '暂无项目描述。' }}</p>

        <section class="detail-progress">
          <div class="detail-section-head">
            <span class="detail-section-label">整体进度</span>
            <span v-if="endCountdown" class="detail-countdown" :class="`is-${endCountdown.tone}`">
              {{ endCountdown.text }}
            </span>
          </div>
          <div class="detail-progress__nums">
            <strong>{{ project.progress }}<small>%</small></strong>
            <span>计划周期 {{ project.startDate }} ~ {{ project.endDate }}</span>
          </div>
          <el-progress
            :percentage="project.progress"
            :stroke-width="9"
            :show-text="false"
            :color="healthMeta.chartColor"
          />
        </section>

        <section class="detail-info-grid">
          <div class="detail-info-item">
            <span class="detail-info-label">
              <el-icon><User /></el-icon>
              项目负责人
            </span>
            <div class="detail-owner">
              <span
                class="detail-avatar"
                :style="{ background: ownerMeta.bg, color: ownerMeta.color }"
              >
                {{ project.owner.slice(-1) }}
              </span>
              <div class="detail-owner__text">
                <strong>{{ project.owner }}</strong>
                <span>{{ ownerMeta.role || '项目成员' }}</span>
              </div>
            </div>
          </div>

          <div class="detail-info-item">
            <span class="detail-info-label">
              <el-icon><Management /></el-icon>
              所属部门
            </span>
            <strong class="detail-info-value">{{ project.department }}</strong>
          </div>

          <div class="detail-info-item">
            <span class="detail-info-label">
              <el-icon><Calendar /></el-icon>
              计划周期
            </span>
            <strong class="detail-info-value detail-info-value--sm">{{ durationText }}</strong>
          </div>

          <div class="detail-info-item">
            <span class="detail-info-label">
              <el-icon><Timer /></el-icon>
              任务完成情况
            </span>
            <strong class="detail-info-value">
              {{ doneTasks.length }} / {{ tasks.length }} 项
              <em v-if="tasks.length">（{{ taskRate }}%）</em>
            </strong>
          </div>
        </section>

        <section class="detail-counts" aria-label="关联数据概览">
          <button type="button" class="detail-count" @click="goToTasks">
            <strong>{{ tasks.length }}</strong>
            <span>任务</span>
            <em v-if="overdueTasks.length" class="is-danger">逾期 {{ overdueTasks.length }}</em>
          </button>
          <button type="button" class="detail-count" @click="goToMilestones">
            <strong>{{ milestones.length }}</strong>
            <span>里程碑</span>
            <em>已完成 {{ completedMilestones.length }}</em>
          </button>
          <div class="detail-count">
            <strong>{{ openRisks.length }}</strong>
            <span>未关闭风险</span>
            <em :class="{ 'is-danger': openRisks.some((risk) => ['critical', 'high'].includes(risk.level)) }">
              共 {{ risks.length }} 条
            </em>
          </div>
          <div class="detail-count">
            <strong>{{ openIssues.length }}</strong>
            <span>未关闭问题</span>
            <em>共 {{ issues.length }} 条</em>
          </div>
        </section>

        <section class="detail-milestone">
          <div class="detail-section-head">
            <span class="detail-section-label">下一里程碑</span>
            <span v-if="nextMilestone" class="detail-section-note">
              {{ nextMilestone.owner }} 负责
            </span>
          </div>
          <div v-if="nextMilestone" class="milestone-box">
            <div class="milestone-date" :class="{ 'is-delayed': nextMilestone.status === 'delayed' }">
              <strong>{{ formatMonthDay(nextMilestone.planDate).replace(/月.*/, '') }}</strong>
              <span>{{ Number(nextMilestone.planDate.slice(5, 7)) }}月</span>
            </div>
            <div class="milestone-text">
              <div class="milestone-text__top">
                <h4>{{ nextMilestone.name }}</h4>
                <span class="milestone-stage">{{ nextMilestone.stage }}</span>
              </div>
              <p>
                计划完成：{{ formatFullDate(nextMilestone.planDate) }} ·
                <span :class="{ 'is-danger-text': nextMilestone.status === 'delayed' }">
                  {{ milestoneCountdown(nextMilestone) }}
                </span>
              </p>
            </div>
          </div>
          <div v-else class="detail-empty-line">当前项目暂无待完成的里程碑。</div>
        </section>

        <section v-if="healthKey === 'risk' && topRisk" class="detail-risk">
          <span class="detail-risk__icon">
            <el-icon><WarningFilled /></el-icon>
          </span>
          <div>
            <h4>
              重点风险
              <em>{{ RISK_LEVEL_META[topRisk.level].label }} · {{ RISK_STATUS_META[topRisk.status].label }}</em>
            </h4>
            <p class="detail-risk__title">{{ topRisk.title }}</p>
            <p class="detail-risk__measure">
              {{ topRisk.measure || '尚未登记应对措施，请尽快补充。' }}
              <span v-if="topRisk.owner">（负责人：{{ topRisk.owner }}）</span>
            </p>
          </div>
        </section>

        <section v-else-if="healthKey === 'watch' && watchReasons.length" class="detail-risk is-watch">
          <span class="detail-risk__icon">
            <el-icon><WarningFilled /></el-icon>
          </span>
          <div>
            <h4>健康度关注提示</h4>
            <p>{{ watchReasons.join('、') }}，建议及时跟进并在对应模块更新处理进展。</p>
          </div>
        </section>

        <section v-else class="detail-safe">
          <span class="detail-safe__dot"></span>
          当前未识别到需要特别说明的高风险事项，项目按计划推进中。
        </section>
      </div>

      <footer class="detail-footer">
        <span class="detail-footer__note">模拟演示数据</span>
        <div class="detail-footer__actions">
          <el-button @click="goToProjects">项目管理</el-button>
          <el-button type="primary" @click="goToTasks">
            查看项目任务
            <el-icon class="el-icon--right"><ArrowRight /></el-icon>
          </el-button>
        </div>
      </footer>
    </div>
  </el-drawer>
</template>

<style scoped>
.project-detail {
  display: flex;
  flex-direction: column;
  height: 100%;
  min-height: 0;
  background: #ffffff;
}

.detail-head {
  flex: none;
  padding: 22px 24px 18px;
  background:
    radial-gradient(520px 180px at 100% 0%, rgba(47, 107, 255, 0.09), transparent 68%),
    #ffffff;
  border-bottom: 1px solid var(--pf-line-soft);
}

.detail-head__bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}

.detail-code {
  font-size: 12px;
  font-weight: 600;
  letter-spacing: 0.02em;
  color: var(--pf-muted);
}

.detail-close {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 32px;
  height: 32px;
  border: 0;
  border-radius: 9px;
  background: #f2f4f8;
  color: var(--pf-ink-2);
  transition:
    background-color 0.18s ease,
    color 0.18s ease;
}

.detail-close:hover {
  background: #e8ecf5;
  color: var(--pf-ink);
}

.detail-title-row {
  display: flex;
  align-items: flex-start;
  gap: 13px;
  margin-top: 14px;
}

.detail-logo {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 46px;
  height: 46px;
  border-radius: 13px;
  font-size: 19px;
  font-weight: 700;
  flex: none;
}

.detail-title-text {
  min-width: 0;
}

.detail-title-text h2 {
  font-size: 20px;
  font-weight: 700;
  line-height: 1.35;
  letter-spacing: -0.015em;
  color: var(--pf-ink);
}

.detail-tags {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-top: 9px;
}

.detail-priority {
  display: inline-flex;
  align-items: center;
  height: 23px;
  padding: 0 8px;
  border-radius: 7px;
  font-size: 11.5px;
  font-weight: 600;
  white-space: nowrap;
}

.detail-body {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  padding: 20px 24px 22px;
}

.detail-summary {
  font-size: 13.5px;
  line-height: 1.8;
  color: var(--pf-ink-2);
}

.detail-progress {
  margin-top: 17px;
  padding: 15px 16px 17px;
  border: 1px solid var(--pf-line);
  border-radius: 14px;
  background: var(--pf-surface-muted);
}

.detail-section-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
}

.detail-section-label {
  font-size: 12px;
  font-weight: 700;
  letter-spacing: 0.02em;
  color: var(--pf-muted);
}

.detail-section-note {
  font-size: 11.5px;
  color: var(--pf-faint);
}

.detail-countdown {
  display: inline-flex;
  align-items: center;
  height: 23px;
  padding: 0 8px;
  border-radius: 999px;
  background: #edf3ff;
  color: #2259e6;
  font-size: 11.5px;
  font-weight: 600;
  white-space: nowrap;
}

.detail-countdown.is-overdue {
  background: #feefef;
  color: #d6383e;
}

.detail-countdown.is-soon {
  background: #fff4e3;
  color: #b86a00;
}

.detail-countdown.is-done {
  background: #e8f8f1;
  color: #0b8a5a;
}

.detail-progress__nums {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 12px;
  margin: 10px 0 11px;
}

.detail-progress__nums strong {
  font-family: 'Inter', 'DIN Alternate', var(--pf-font);
  font-size: 29px;
  font-weight: 700;
  line-height: 1;
  letter-spacing: -0.03em;
  color: var(--pf-ink);
}

.detail-progress__nums small {
  margin-left: 2px;
  font-size: 14px;
  font-weight: 600;
  color: var(--pf-muted);
}

.detail-progress__nums span {
  font-size: 11.5px;
  color: var(--pf-muted);
  white-space: nowrap;
}

.detail-progress :deep(.el-progress-bar__outer) {
  background-color: #e6ebf4;
}

.detail-info-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 12px;
  margin-top: 14px;
}

.detail-info-item {
  display: flex;
  flex-direction: column;
  gap: 7px;
  min-width: 0;
  padding: 13px 14px;
  border: 1px solid var(--pf-line-soft);
  border-radius: 13px;
  background: #ffffff;
}

.detail-info-label {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  font-size: 12px;
  color: var(--pf-muted);
}

.detail-info-label .el-icon {
  font-size: 13px;
}

.detail-owner {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
}

.detail-avatar {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 29px;
  height: 29px;
  border-radius: 50%;
  font-size: 11px;
  font-weight: 700;
  flex: none;
}

.detail-owner__text {
  display: flex;
  flex-direction: column;
  min-width: 0;
  line-height: 1.35;
}

.detail-owner__text strong {
  font-size: 13px;
  font-weight: 600;
  color: var(--pf-ink);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.detail-owner__text span {
  font-size: 11px;
  color: var(--pf-muted);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.detail-info-value {
  font-size: 13.5px;
  font-weight: 600;
  line-height: 1.5;
  color: var(--pf-ink);
}

.detail-info-value--sm {
  font-size: 12.5px;
  line-height: 1.55;
}

.detail-info-value em {
  font-style: normal;
  font-size: 12px;
  font-weight: 500;
  color: var(--pf-muted);
}

.detail-counts {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 9px;
  margin-top: 12px;
}

.detail-count {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 2px;
  min-width: 0;
  padding: 11px 11px 10px;
  border: 1px solid var(--pf-line-soft);
  border-radius: 12px;
  background: #fbfcfe;
  font-family: inherit;
  text-align: left;
}

button.detail-count {
  cursor: pointer;
  transition:
    border-color 0.16s ease,
    background-color 0.16s ease;
}

button.detail-count:hover {
  background: #f5f9ff;
  border-color: #d8e4fb;
}

.detail-count strong {
  font-family: 'Inter', var(--pf-font);
  font-size: 19px;
  font-weight: 700;
  line-height: 1.2;
  color: var(--pf-ink);
}

.detail-count span {
  font-size: 11.5px;
  color: var(--pf-ink-2);
  white-space: nowrap;
}

.detail-count em {
  font-size: 10.5px;
  font-style: normal;
  color: var(--pf-muted);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  max-width: 100%;
}

.detail-count em.is-danger {
  color: #c8323a;
  font-weight: 600;
}

.detail-milestone {
  margin-top: 17px;
}

.milestone-box {
  display: flex;
  align-items: center;
  gap: 13px;
  margin-top: 10px;
  padding: 13px 14px;
  border: 1px solid var(--pf-line);
  border-radius: 14px;
}

.milestone-date {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  width: 52px;
  height: 52px;
  border-radius: 12px;
  background: linear-gradient(150deg, #eef3ff, #e4edff);
  color: #2259e6;
  flex: none;
  line-height: 1.15;
}

.milestone-date.is-delayed {
  background: #feefef;
  color: #d6383e;
}

.milestone-date strong {
  font-family: 'Inter', 'DIN Alternate', var(--pf-font);
  font-size: 20px;
  font-weight: 700;
}

.milestone-date span {
  font-size: 11px;
  font-weight: 600;
}

.milestone-text {
  flex: 1;
  min-width: 0;
}

.milestone-text__top {
  display: flex;
  align-items: center;
  gap: 7px;
  min-width: 0;
}

.milestone-text h4 {
  font-size: 14px;
  font-weight: 700;
  color: var(--pf-ink);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.milestone-stage {
  display: inline-flex;
  align-items: center;
  height: 20px;
  padding: 0 6px;
  border-radius: 6px;
  background: #f1f4f9;
  color: #5b667c;
  font-size: 10.5px;
  font-weight: 600;
  white-space: nowrap;
  flex: none;
}

.milestone-text p {
  margin-top: 4px;
  font-size: 12px;
  color: var(--pf-muted);
}

.milestone-text p .is-danger-text {
  color: #c8323a;
  font-weight: 600;
}

.detail-empty-line {
  margin-top: 10px;
  padding: 15px 14px;
  border: 1px dashed var(--pf-line);
  border-radius: 13px;
  font-size: 12.5px;
  color: var(--pf-muted);
}

.detail-risk {
  display: flex;
  gap: 11px;
  margin-top: 15px;
  padding: 14px;
  border: 1px solid #fbdcdb;
  border-radius: 14px;
  background: #fff7f7;
}

.detail-risk.is-watch {
  border-color: #f6e3c8;
  background: #fffaf2;
}

.detail-risk__icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 28px;
  height: 28px;
  border-radius: 9px;
  background: #fde8e7;
  color: #e05257;
  flex: none;
}

.detail-risk.is-watch .detail-risk__icon {
  background: #fff0d8;
  color: #c77700;
}

.detail-risk h4 {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px;
  font-size: 13px;
  font-weight: 700;
  color: #8f2f33;
}

.detail-risk.is-watch h4 {
  color: #8a5a1a;
}

.detail-risk h4 em {
  font-size: 10.5px;
  font-style: normal;
  font-weight: 600;
  padding: 2px 6px;
  border-radius: 5px;
  background: rgba(255, 255, 255, 0.72);
  color: inherit;
}

.detail-risk__title {
  margin-top: 5px;
  font-size: 13px;
  font-weight: 600;
  line-height: 1.55;
  color: #6f2a2e;
}

.detail-risk p {
  margin-top: 4px;
  font-size: 12.5px;
  line-height: 1.7;
  color: #8b4a4d;
}

.detail-risk.is-watch p {
  color: #7c5a2b;
}

.detail-risk__measure {
  color: #65505a !important;
}

.detail-safe {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  margin-top: 15px;
  padding: 12px 14px;
  border-radius: 13px;
  background: #f2fbf7;
  border: 1px solid #d9f2e5;
  font-size: 12.5px;
  line-height: 1.7;
  color: #236b4d;
}

.detail-safe__dot {
  width: 7px;
  height: 7px;
  margin-top: 7px;
  border-radius: 50%;
  background: #12a56b;
  flex: none;
}

.detail-footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex: none;
  padding: 14px 24px 16px;
  border-top: 1px solid var(--pf-line-soft);
  background: #ffffff;
}

.detail-footer__note {
  font-size: 12px;
  color: var(--pf-faint);
  white-space: nowrap;
}

.detail-footer__actions {
  display: flex;
  align-items: center;
  gap: 8px;
}

.detail-footer__actions .el-button + .el-button {
  margin-left: 0;
}
</style>
