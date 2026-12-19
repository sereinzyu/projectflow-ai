import { defineStore } from 'pinia'
import {
  DEMO_TODAY,
  DEMO_WEEK_LABEL,
  ISSUE_STATUS_ORDER,
  MILESTONE_STATUS_ORDER,
  PROJECT_STATUS_ORDER,
  RISK_LEVEL_META,
  RISK_LEVEL_ORDER,
  TASK_STATUS_META,
  TASK_STATUS_ORDER,
} from '@/data/mock'
import { computeProjectHealth } from '@/utils/health'
import {
  clampNumber,
  formatDateTime,
  getDepartmentByOwner,
} from '@/utils/format'
import { buildWeeklyReport } from '@/services/aiLocal'
import {
  createSeedState,
  deepClone,
  loadPersistedState,
  savePersistedState,
} from './persist'

function round1(value) {
  return Math.round(value * 10) / 10
}

/** 生成下一个业务编号，例如 T-1021 / R-009 */
function nextId(prefix, items, pad = 3) {
  let max = 0
  for (const item of items || []) {
    if (typeof item?.id === 'string' && item.id.startsWith(prefix)) {
      const num = parseInt(item.id.slice(prefix.length), 10)
      if (!Number.isNaN(num) && num > max) max = num
    }
  }
  return `${prefix}${String(max + 1).padStart(pad, '0')}`
}

function countBy(items, keys, field) {
  const counts = Object.fromEntries(keys.map((key) => [key, 0]))
  for (const item of items) {
    if (counts[item[field]] !== undefined) counts[item[field]] += 1
  }
  return counts
}

/** 统一归档任务状态与完成进度的对应关系 */
function normalizeTaskFields(payload) {
  let status = TASK_STATUS_ORDER.includes(payload.status) ? payload.status : 'todo'
  let progress = clampNumber(payload.progress, 0, 100)
  if (status === 'done') progress = 100
  if (status === 'todo') progress = 0
  if (progress >= 100 && status !== 'done' && status !== 'overdue') {
    status = 'done'
    progress = 100
  }
  return { status, progress }
}

function normalizeMilestoneFields(payload) {
  let status = MILESTONE_STATUS_ORDER.includes(payload.status) ? payload.status : 'pending'
  let progress = clampNumber(payload.progress, 0, 100)
  if (status === 'completed') progress = 100
  if (status === 'pending') progress = 0
  if (progress >= 100) {
    status = 'completed'
    progress = 100
  }
  return { status, progress }
}

/** 归一化会议行动项；保留已有行动项的 ID 与任务关联，新行动项分配全局唯一 ID */
function normalizeActions(existingMeetings, incomingActions, tasks) {
  const existingIds = new Set()
  let maxNum = 0
  for (const meeting of existingMeetings || []) {
    for (const action of meeting.actions || []) {
      existingIds.add(action.id)
      const num = parseInt(String(action.id).replace(/^A-/, ''), 10)
      if (!Number.isNaN(num) && num > maxNum) maxNum = num
    }
  }
  let counter = maxNum
  return (incomingActions || []).map((action) => {
    let id = action.id && existingIds.has(action.id) ? action.id : ''
    if (!id) {
      counter += 1
      id = `A-${String(counter).padStart(3, '0')}`
    }
    const linkedTask = action.taskId ? (tasks || []).find((task) => task.id === action.taskId) : null
    return {
      id,
      title: String(action.title || '').trim(),
      owner: action.owner || '',
      dueDate: action.dueDate || '',
      taskId: linkedTask ? linkedTask.id : null,
    }
  })
}

function buildInitialState() {
  const saved = loadPersistedState()
  const data = saved || createSeedState()
  return {
    projects: deepClone(data.projects),
    tasks: deepClone(data.tasks),
    milestones: deepClone(data.milestones),
    risks: deepClone(data.risks),
    issues: deepClone(data.issues),
    meetings: deepClone(data.meetings),
    reports: deepClone(data.reports),
    notifications: deepClone(data.notifications),
    activities: deepClone(data.activities),
    // 临时 UI 状态（不持久化）
    drawerProjectId: null,
    drawerVisible: false,
  }
}

export const useProjectStore = defineStore('projectflow', {
  state: buildInitialState,

  getters: {
    projectMap(state) {
      const map = {}
      for (const project of state.projects) map[project.id] = project
      return map
    },

    taskMap(state) {
      const map = {}
      for (const task of state.tasks) map[task.id] = task
      return map
    },

    /** 每个项目的健康度（由风险 / 逾期任务 / 延期里程碑 / 严重问题推导） */
    healthMap(state) {
      const map = {}
      for (const project of state.projects) {
        map[project.id] = computeProjectHealth(project.id, state)
      }
      return map
    },

    taskStatusCounts(state) {
      return countBy(state.tasks, TASK_STATUS_ORDER, 'status')
    },

    issueStatusCounts(state) {
      return countBy(state.issues, ISSUE_STATUS_ORDER, 'status')
    },

    milestoneStatusCounts(state) {
      return countBy(state.milestones, MILESTONE_STATUS_ORDER, 'status')
    },

    riskLevelCounts(state) {
      return countBy(state.risks, RISK_LEVEL_ORDER, 'level')
    },

    taskStats(state) {
      const counts = state.taskStatusCounts
      const total = state.tasks.length
      const done = counts.done
      return {
        total,
        counts,
        done,
        open: total - done,
        inProgress: counts.in_progress,
        review: counts.review,
        todo: counts.todo,
        overdue: counts.overdue,
        completionRate: total ? round1((done / total) * 100) : 0,
      }
    },

    riskStats(state) {
      const counts = state.riskLevelCounts
      const openRisks = state.risks.filter((risk) => risk.status !== 'closed')
      return {
        total: state.risks.length,
        counts,
        open: openRisks.length,
        closed: state.risks.length - openRisks.length,
        activeHigh: openRisks.filter((risk) => ['critical', 'high'].includes(risk.level)).length,
        openCritical: openRisks.filter((risk) => risk.level === 'critical').length,
        openHigh: openRisks.filter((risk) => risk.level === 'high').length,
        mitigating: state.risks.filter((risk) => risk.status === 'mitigating').length,
        tracking: state.risks.filter((risk) => risk.status === 'tracking').length,
        highLevelTotal: counts.critical + counts.high,
        mediumLevelTotal: counts.medium,
        lowLevelTotal: counts.low,
      }
    },

    issueStats(state) {
      const counts = state.issueStatusCounts
      const total = state.issues.length
      const closed = counts.closed
      return {
        total,
        counts,
        open: total - closed,
        closed,
        registered: counts.registered,
        assigned: counts.assigned,
        fixing: counts.fixing,
        verifying: counts.verifying,
        highOpen: state.issues.filter(
          (issue) => issue.status !== 'closed' && ['critical', 'high'].includes(issue.level),
        ).length,
        closureRate: total ? round1((closed / total) * 100) : 0,
      }
    },

    milestoneStats(state) {
      const counts = state.milestoneStatusCounts
      const total = state.milestones.length
      const completed = counts.completed
      return {
        total,
        counts,
        completed,
        inProgress: counts.in_progress,
        pending: counts.pending,
        delayed: counts.delayed,
        completionRate: total ? round1((completed / total) * 100) : 0,
      }
    },

    projectStats(state) {
      const overdueTaskProjectIds = new Set(
        state.tasks.filter((task) => task.status === 'overdue').map((task) => task.projectId),
      )
      const healthCounts = { healthy: 0, watch: 0, risk: 0 }
      let progressSum = 0
      for (const project of state.projects) {
        const health = state.healthMap[project.id] || 'healthy'
        if (healthCounts[health] !== undefined) healthCounts[health] += 1
        progressSum += Number(project.progress) || 0
      }
      const statusCounts = countBy(state.projects, PROJECT_STATUS_ORDER, 'status')
      return {
        totalProjects: state.projects.length,
        activeProjects: statusCounts.active,
        planningProjects: statusCounts.planning,
        pausedProjects: statusCounts.paused,
        completedProjects: statusCounts.completed,
        avgProgress: state.projects.length ? round1(progressSum / state.projects.length) : 0,
        overdueProjects: state.projects.filter(
          (project) => project.status !== 'completed' && overdueTaskProjectIds.has(project.id),
        ).length,
        overdueTaskProjectIds: [...overdueTaskProjectIds],
        healthCounts,
      }
    },

    /** 首页与各模块共用的汇总指标，确保统计口径一致 */
    overview(state) {
      const p = state.projectStats
      const t = state.taskStats
      const r = state.riskStats
      const i = state.issueStats
      const m = state.milestoneStats
      return {
        ...p,
        totalTasks: t.total,
        completedTasks: t.done,
        completionRate: t.completionRate,
        overdueTasks: t.overdue,
        taskStats: t,
        riskStats: r,
        issueStats: i,
        milestoneStats: m,
        totalRisks: r.total,
        openRisks: r.open,
        highRisks: r.activeHigh,
        totalIssues: i.total,
        openIssues: i.open,
        totalMilestones: m.total,
        completedMilestones: m.completed,
      }
    },

    unreadCount(state) {
      return state.notifications.filter((item) => item.unread).length
    },

    selectedProject(state) {
      return state.projects.find((project) => project.id === state.drawerProjectId) || null
    },

    /** 供 AI 助理等只读服务使用的数据快照 */
    dataSnapshot(state) {
      return {
        projects: state.projects,
        tasks: state.tasks,
        milestones: state.milestones,
        risks: state.risks,
        issues: state.issues,
        meetings: state.meetings,
        reports: state.reports,
      }
    },
  },

  actions: {
    // ============ 通用 ============
    logActivity(type, text, projectId = null) {
      this.activities.unshift({
        id: nextId('ACT-', this.activities, 3),
        type,
        text,
        projectId,
        time: formatDateTime(),
      })
      if (this.activities.length > 60) this.activities.length = 60
    },

    openProject(projectOrId) {
      const id = typeof projectOrId === 'string' ? projectOrId : projectOrId?.id
      if (!id || !this.projects.some((project) => project.id === id)) return
      this.drawerProjectId = id
      this.drawerVisible = true
    },

    closeProject() {
      this.drawerVisible = false
    },

    markNotificationRead(id) {
      const target = this.notifications.find((item) => item.id === id)
      if (target) target.unread = false
    },

    markAllNotificationsRead() {
      this.notifications.forEach((item) => {
        item.unread = false
      })
    },

    /** 恢复初始演示数据（清除本地保存的全部修改） */
    resetAllData() {
      const seed = createSeedState()
      this.projects = seed.projects
      this.tasks = seed.tasks
      this.milestones = seed.milestones
      this.risks = seed.risks
      this.issues = seed.issues
      this.meetings = seed.meetings
      this.reports = seed.reports
      this.notifications = seed.notifications
      this.activities = seed.activities
      this.drawerProjectId = null
      this.drawerVisible = false
      savePersistedState(this.$state)
    },

    // ============ 项目管理 ============
    addProject(payload) {
      const name = String(payload.name || '').trim()
      const project = {
        id: nextId('PF-', this.projects, 4),
        name,
        category: String(payload.category || '').trim() || '其他',
        owner: payload.owner || '',
        department: payload.department || getDepartmentByOwner(payload.owner),
        description: String(payload.description || '').trim(),
        startDate: payload.startDate || DEMO_TODAY,
        endDate: payload.endDate || '',
        progress: clampNumber(payload.progress, 0, 100),
        status: PROJECT_STATUS_ORDER.includes(payload.status) ? payload.status : 'planning',
        priority: payload.priority || 'P2',
      }
      if (project.status === 'completed') project.progress = 100
      this.projects.unshift(project)
      this.logActivity('project', `创建了项目「${name}」`, project.id)
      return project
    },

    updateProject(id, payload) {
      const project = this.projects.find((item) => item.id === id)
      if (!project) return null
      project.name = String(payload.name ?? project.name).trim()
      project.category = String(payload.category ?? project.category).trim() || '其他'
      project.owner = payload.owner ?? project.owner
      project.department = payload.department ?? project.department
      project.description = String(payload.description ?? project.description).trim()
      project.startDate = payload.startDate ?? project.startDate
      project.endDate = payload.endDate ?? project.endDate
      project.progress = clampNumber(payload.progress ?? project.progress, 0, 100)
      project.status = PROJECT_STATUS_ORDER.includes(payload.status)
        ? payload.status
        : project.status
      project.priority = payload.priority ?? project.priority
      if (project.status === 'completed') project.progress = 100
      this.logActivity('project', `更新了项目「${project.name}」`, project.id)
      return project
    },

    deleteProject(id) {
      const project = this.projects.find((item) => item.id === id)
      if (!project) return null
      const counts = {
        tasks: this.tasks.filter((item) => item.projectId === id).length,
        milestones: this.milestones.filter((item) => item.projectId === id).length,
        risks: this.risks.filter((item) => item.projectId === id).length,
        issues: this.issues.filter((item) => item.projectId === id).length,
        meetings: this.meetings.filter((item) => item.projectId === id).length,
        reports: this.reports.filter((item) => item.projectId === id).length,
      }
      this.projects = this.projects.filter((item) => item.id !== id)
      this.tasks = this.tasks.filter((item) => item.projectId !== id)
      this.milestones = this.milestones.filter((item) => item.projectId !== id)
      this.risks = this.risks.filter((item) => item.projectId !== id)
      this.issues = this.issues.filter((item) => item.projectId !== id)
      // 会议纪要与周报保留，项目关联置空（转为综合记录）
      this.meetings.forEach((meeting) => {
        if (meeting.projectId === id) meeting.projectId = null
      })
      this.reports.forEach((report) => {
        if (report.projectId === id) report.projectId = null
      })
      if (this.drawerProjectId === id) {
        this.drawerProjectId = null
        this.drawerVisible = false
      }
      this.logActivity(
        'project',
        `删除了项目「${project.name}」，同时清理 ${counts.tasks} 项任务、${counts.milestones} 个里程碑、${counts.risks} 条风险、${counts.issues} 条问题`,
        null,
      )
      return { project, counts }
    },

    // ============ 任务管理 ============
    addTask(payload) {
      const { status, progress } = normalizeTaskFields(payload)
      const task = {
        id: nextId('T-', this.tasks, 4),
        name: String(payload.name || '').trim(),
        projectId: payload.projectId || '',
        owner: payload.owner || '',
        department: payload.department || getDepartmentByOwner(payload.owner),
        priority: payload.priority || 'P2',
        startDate: payload.startDate || DEMO_TODAY,
        dueDate: payload.dueDate || '',
        progress,
        status,
        description: String(payload.description || '').trim(),
      }
      this.tasks.unshift(task)
      this.logActivity('task', `创建了任务「${task.name}」`, task.projectId)
      return task
    },

    updateTask(id, payload) {
      const task = this.tasks.find((item) => item.id === id)
      if (!task) return null
      const merged = { ...task, ...payload }
      const { status, progress } = normalizeTaskFields(merged)
      task.name = String(payload.name ?? task.name).trim()
      task.projectId = payload.projectId ?? task.projectId
      task.owner = payload.owner ?? task.owner
      task.department = payload.department ?? task.department
      task.priority = payload.priority ?? task.priority
      task.startDate = payload.startDate ?? task.startDate
      task.dueDate = payload.dueDate ?? task.dueDate
      task.description = String(payload.description ?? task.description).trim()
      task.status = status
      task.progress = progress
      this.logActivity('task', `更新了任务「${task.name}」`, task.projectId)
      return task
    },

    deleteTask(id) {
      const task = this.tasks.find((item) => item.id === id)
      if (!task) return null
      this.tasks = this.tasks.filter((item) => item.id !== id)
      for (const meeting of this.meetings) {
        for (const action of meeting.actions || []) {
          if (action.taskId === id) action.taskId = null
        }
      }
      this.logActivity('task', `删除了任务「${task.name}」`, task.projectId)
      return task
    },

    /** 快捷修改任务状态（列表下拉、详情抽屉） */
    setTaskStatus(id, status) {
      const task = this.tasks.find((item) => item.id === id)
      if (!task || !TASK_STATUS_ORDER.includes(status)) return null
      if (task.status === status) return task
      const previous = task.status
      task.status = status
      if (status === 'done') task.progress = 100
      else if (status === 'todo') task.progress = 0
      else if (task.progress >= 100) task.progress = status === 'review' ? 95 : 90
      this.logActivity(
        'task',
        `将任务「${task.name}」状态由「${TASK_STATUS_META[previous]?.label || previous}」更新为「${
          TASK_STATUS_META[status].label
        }」`,
        task.projectId,
      )
      return task
    },

    /** 将会议行动项转为任务并建立关联 */
    createTaskFromAction(meetingId, actionId) {
      const meeting = this.meetings.find((item) => item.id === meetingId)
      const action = meeting?.actions?.find((item) => item.id === actionId)
      if (!meeting || !action) return null
      if (!meeting.projectId) return { error: 'NO_PROJECT' }
      const project = this.projects.find((item) => item.id === meeting.projectId)
      if (!project) return { error: 'NO_PROJECT' }
      if (action.taskId) {
        const existing = this.tasks.find((task) => task.id === action.taskId)
        if (existing) return existing
      }
      const task = this.addTask({
        name: action.title,
        projectId: meeting.projectId,
        owner: action.owner,
        department: getDepartmentByOwner(action.owner),
        priority: 'P1',
        startDate: DEMO_TODAY,
        dueDate: action.dueDate || DEMO_TODAY,
        progress: 0,
        status: 'todo',
        description: `来源于会议「${meeting.title}」的行动项，请按截止日期跟进并反馈结果。`,
      })
      action.taskId = task.id
      this.logActivity(
        'meeting',
        `会议「${meeting.title}」行动项「${action.title}」已关联任务 ${task.id}`,
        meeting.projectId,
      )
      return task
    },

    // ============ 里程碑管理 ============
    addMilestone(payload) {
      const { status, progress } = normalizeMilestoneFields(payload)
      const milestone = {
        id: nextId('MS-', this.milestones, 3),
        name: String(payload.name || '').trim(),
        projectId: payload.projectId || '',
        stage: payload.stage || '需求评审',
        planDate: payload.planDate || '',
        owner: payload.owner || '',
        status,
        progress,
        description: String(payload.description || '').trim(),
      }
      this.milestones.unshift(milestone)
      this.logActivity('milestone', `创建了里程碑「${milestone.name}」`, milestone.projectId)
      return milestone
    },

    updateMilestone(id, payload) {
      const milestone = this.milestones.find((item) => item.id === id)
      if (!milestone) return null
      const { status, progress } = normalizeMilestoneFields({ ...milestone, ...payload })
      milestone.name = String(payload.name ?? milestone.name).trim()
      milestone.projectId = payload.projectId ?? milestone.projectId
      milestone.stage = payload.stage ?? milestone.stage
      milestone.planDate = payload.planDate ?? milestone.planDate
      milestone.owner = payload.owner ?? milestone.owner
      milestone.description = String(payload.description ?? milestone.description).trim()
      milestone.status = status
      milestone.progress = progress
      this.logActivity('milestone', `更新了里程碑「${milestone.name}」`, milestone.projectId)
      return milestone
    },

    deleteMilestone(id) {
      const milestone = this.milestones.find((item) => item.id === id)
      if (!milestone) return null
      this.milestones = this.milestones.filter((item) => item.id !== id)
      this.logActivity('milestone', `删除了里程碑「${milestone.name}」`, milestone.projectId)
      return milestone
    },

    // ============ 风险管理 ============
    addRisk(payload) {
      const risk = {
        id: nextId('R-', this.risks, 3),
        title: String(payload.title || '').trim(),
        projectId: payload.projectId || '',
        category: payload.category || '其他',
        level: RISK_LEVEL_META[payload.level] ? payload.level : 'medium',
        probability: payload.probability || 'medium',
        impact: payload.impact || 'medium',
        owner: payload.owner || '',
        status: payload.status || 'open',
        measure: String(payload.measure || '').trim(),
        description: String(payload.description || '').trim(),
        createdDate: payload.createdDate || DEMO_TODAY,
        dueDate: payload.dueDate || '',
      }
      this.risks.unshift(risk)
      this.logActivity(
        'risk',
        `登记了${RISK_LEVEL_META[risk.level]?.label || '风险'}「${risk.title}」`,
        risk.projectId,
      )
      return risk
    },

    updateRisk(id, payload) {
      const risk = this.risks.find((item) => item.id === id)
      if (!risk) return null
      risk.title = String(payload.title ?? risk.title).trim()
      risk.projectId = payload.projectId ?? risk.projectId
      risk.category = payload.category ?? risk.category
      risk.level = RISK_LEVEL_META[payload.level] ? payload.level : risk.level
      risk.probability = payload.probability ?? risk.probability
      risk.impact = payload.impact ?? risk.impact
      risk.owner = payload.owner ?? risk.owner
      risk.status = payload.status ?? risk.status
      risk.measure = String(payload.measure ?? risk.measure).trim()
      risk.description = String(payload.description ?? risk.description).trim()
      risk.createdDate = payload.createdDate ?? risk.createdDate
      risk.dueDate = payload.dueDate ?? risk.dueDate
      this.logActivity('risk', `更新了风险「${risk.title}」`, risk.projectId)
      return risk
    },

    deleteRisk(id) {
      const risk = this.risks.find((item) => item.id === id)
      if (!risk) return null
      this.risks = this.risks.filter((item) => item.id !== id)
      this.logActivity('risk', `删除了风险「${risk.title}」`, risk.projectId)
      return risk
    },

    // ============ 问题追踪 ============
    addIssue(payload) {
      const issue = {
        id: nextId('I-', this.issues, 3),
        title: String(payload.title || '').trim(),
        projectId: payload.projectId || '',
        department: payload.department || getDepartmentByOwner(payload.owner),
        owner: payload.owner || '',
        level: payload.level || 'medium',
        foundDate: payload.foundDate || DEMO_TODAY,
        planDate: payload.planDate || '',
        status: ISSUE_STATUS_ORDER.includes(payload.status) ? payload.status : 'registered',
        measure: String(payload.measure || '').trim(),
        verifyResult: String(payload.verifyResult || '').trim(),
        description: String(payload.description || '').trim(),
      }
      if (issue.status === 'fixing' && !issue.measure) {
        // 允许先登记，后续在流程中补充整改措施
      }
      this.issues.unshift(issue)
      this.logActivity('issue', `登记了问题「${issue.title}」`, issue.projectId)
      return issue
    },

    updateIssue(id, payload) {
      const issue = this.issues.find((item) => item.id === id)
      if (!issue) return null
      issue.title = String(payload.title ?? issue.title).trim()
      issue.projectId = payload.projectId ?? issue.projectId
      issue.department = payload.department ?? issue.department
      issue.owner = payload.owner ?? issue.owner
      issue.level = payload.level ?? issue.level
      issue.foundDate = payload.foundDate ?? issue.foundDate
      issue.planDate = payload.planDate ?? issue.planDate
      issue.status = ISSUE_STATUS_ORDER.includes(payload.status) ? payload.status : issue.status
      issue.measure = String(payload.measure ?? issue.measure).trim()
      issue.verifyResult = String(payload.verifyResult ?? issue.verifyResult).trim()
      issue.description = String(payload.description ?? issue.description).trim()
      this.logActivity('issue', `更新了问题「${issue.title}」`, issue.projectId)
      return issue
    },

    deleteIssue(id) {
      const issue = this.issues.find((item) => item.id === id)
      if (!issue) return null
      this.issues = this.issues.filter((item) => item.id !== id)
      this.logActivity('issue', `删除了问题「${issue.title}」`, issue.projectId)
      return issue
    },

    assignIssue(id) {
      const issue = this.issues.find((item) => item.id === id)
      if (!issue || issue.status !== 'registered') return null
      issue.status = 'assigned'
      this.logActivity('issue', `为问题「${issue.title}」分配责任人 ${issue.owner}`, issue.projectId)
      return issue
    },

    startIssueFix(id) {
      const issue = this.issues.find((item) => item.id === id)
      if (!issue || !['assigned', 'registered'].includes(issue.status)) return null
      issue.status = 'fixing'
      this.logActivity('issue', `开始整改问题「${issue.title}」`, issue.projectId)
      return issue
    },

    submitIssueVerify(id) {
      const issue = this.issues.find((item) => item.id === id)
      if (!issue || issue.status !== 'fixing') return null
      if (!issue.measure) return { error: 'NO_MEASURE' }
      issue.status = 'verifying'
      this.logActivity('issue', `问题「${issue.title}」已提交复测验证`, issue.projectId)
      return issue
    },

    closeIssue(id, verifyResult) {
      const issue = this.issues.find((item) => item.id === id)
      if (!issue || issue.status !== 'verifying') return null
      const result = String(verifyResult || '').trim()
      if (!result) return { error: 'NO_RESULT' }
      issue.verifyResult = result
      issue.status = 'closed'
      this.logActivity('issue', `问题「${issue.title}」复测通过并关闭`, issue.projectId)
      return issue
    },

    rejectIssue(id, reason) {
      const issue = this.issues.find((item) => item.id === id)
      if (!issue || issue.status !== 'verifying') return null
      const text = String(reason || '').trim()
      issue.verifyResult = `复测不通过：${text || '未填写具体原因'}`
      issue.status = 'fixing'
      this.logActivity('issue', `问题「${issue.title}」复测未通过，退回整改`, issue.projectId)
      return issue
    },

    reopenIssue(id) {
      const issue = this.issues.find((item) => item.id === id)
      if (!issue || issue.status !== 'closed') return null
      issue.status = 'fixing'
      this.logActivity('issue', `重新打开问题「${issue.title}」`, issue.projectId)
      return issue
    },

    // ============ 会议纪要 ============
    addMeeting(payload) {
      const meeting = {
        id: nextId('M-', this.meetings, 3),
        title: String(payload.title || '').trim(),
        projectId: payload.projectId || null,
        time: payload.time || formatDateTime(),
        attendees: Array.isArray(payload.attendees) ? [...payload.attendees] : [],
        content: String(payload.content || '').trim(),
        conclusion: String(payload.conclusion || '').trim(),
        actions: normalizeActions(this.meetings, payload.actions, this.tasks),
      }
      this.meetings.unshift(meeting)
      this.logActivity('meeting', `整理了会议「${meeting.title}」纪要`, meeting.projectId)
      return meeting
    },

    updateMeeting(id, payload) {
      const meeting = this.meetings.find((item) => item.id === id)
      if (!meeting) return null
      meeting.title = String(payload.title ?? meeting.title).trim()
      meeting.projectId = payload.projectId ?? meeting.projectId
      meeting.time = payload.time ?? meeting.time
      meeting.attendees = Array.isArray(payload.attendees)
        ? [...payload.attendees]
        : meeting.attendees
      meeting.content = String(payload.content ?? meeting.content).trim()
      meeting.conclusion = String(payload.conclusion ?? meeting.conclusion).trim()
      if (Array.isArray(payload.actions)) {
        meeting.actions = normalizeActions(this.meetings, payload.actions, this.tasks)
      }
      this.logActivity('meeting', `更新了会议「${meeting.title}」纪要`, meeting.projectId)
      return meeting
    },

    deleteMeeting(id) {
      const meeting = this.meetings.find((item) => item.id === id)
      if (!meeting) return null
      this.meetings = this.meetings.filter((item) => item.id !== id)
      this.logActivity('meeting', `删除了会议「${meeting.title}」纪要`, meeting.projectId)
      return meeting
    },

    // ============ 周报中心 ============
    buildReportDraft({ projectId = null, weekLabel = DEMO_WEEK_LABEL } = {}) {
      return buildWeeklyReport(this.dataSnapshot, { projectId, weekLabel })
    },

    addReport(payload) {
      const report = {
        id: nextId('RPT-', this.reports, 3),
        title: String(payload.title || '').trim(),
        projectId: payload.projectId || null,
        weekLabel: String(payload.weekLabel || '').trim() || DEMO_WEEK_LABEL,
        author: String(payload.author || '').trim(),
        generatedAt: payload.generatedAt || formatDateTime(),
        progress: String(payload.progress || '').trim(),
        completed: String(payload.completed || '').trim(),
        nextPlan: String(payload.nextPlan || '').trim(),
        risks: String(payload.risks || '').trim(),
        coordination: String(payload.coordination || '').trim(),
      }
      this.reports.unshift(report)
      this.logActivity('report', `生成了周报「${report.title}」`, report.projectId)
      return report
    },

    updateReport(id, payload) {
      const report = this.reports.find((item) => item.id === id)
      if (!report) return null
      report.title = String(payload.title ?? report.title).trim()
      report.projectId = payload.projectId === undefined ? report.projectId : payload.projectId || null
      report.weekLabel = String(payload.weekLabel ?? report.weekLabel).trim()
      report.author = String(payload.author ?? report.author).trim()
      report.progress = String(payload.progress ?? report.progress).trim()
      report.completed = String(payload.completed ?? report.completed).trim()
      report.nextPlan = String(payload.nextPlan ?? report.nextPlan).trim()
      report.risks = String(payload.risks ?? report.risks).trim()
      report.coordination = String(payload.coordination ?? report.coordination).trim()
      this.logActivity('report', `更新了周报「${report.title}」`, report.projectId)
      return report
    },

    deleteReport(id) {
      const report = this.reports.find((item) => item.id === id)
      if (!report) return null
      this.reports = this.reports.filter((item) => item.id !== id)
      this.logActivity('report', `删除了周报「${report.title}」`, report.projectId)
      return report
    },
  },
})
