/**
 * 项目健康度推导规则（数据驱动，与风险、任务、里程碑、问题保持联动）：
 * - 风险：存在未关闭的严重 / 高风险
 * - 关注：存在未关闭的中风险、逾期任务、延期里程碑或未关闭的严重 / 高级别问题
 * - 健康：以上均不满足
 */
export function computeProjectHealth(projectId, data) {
  const risks = (data.risks || []).filter(
    (risk) => risk.projectId === projectId && risk.status !== 'closed',
  )
  if (risks.some((risk) => risk.level === 'critical' || risk.level === 'high')) return 'risk'

  const hasMediumRisk = risks.some((risk) => risk.level === 'medium')
  const hasOverdueTask = (data.tasks || []).some(
    (task) => task.projectId === projectId && task.status === 'overdue',
  )
  const hasDelayedMilestone = (data.milestones || []).some(
    (milestone) => milestone.projectId === projectId && milestone.status === 'delayed',
  )
  const hasSeriousIssue = (data.issues || []).some(
    (issue) =>
      issue.projectId === projectId &&
      issue.status !== 'closed' &&
      (issue.level === 'critical' || issue.level === 'high'),
  )

  if (hasMediumRisk || hasOverdueTask || hasDelayedMilestone || hasSeriousIssue) return 'watch'
  return 'healthy'
}
