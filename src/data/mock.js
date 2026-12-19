/**
 * ProjectFlow AI —— 模拟业务基础字典与元数据
 *
 * 说明：以下企业、人员、角色、项目与指标均为求职作品集演示用虚构数据，
 * 不代表任何真实企业、产品研发进度或经营情况。
 */

export const DEMO_TODAY = '2026-12-18'
export const DEMO_DATE_TEXT = '2026 年 12 月 18 日 · 周五'
export const DEMO_WEEK_LABEL = '2026年第51周'
export const DEMO_WEEK_RANGE = '2026.12.14 - 2026.12.20'

/** 模拟人员：姓名、岗位、部门、头像配色 */
export const OWNER_OPTIONS = [
  { name: '陈予安', role: '项目经理', department: '项目管理部', color: '#2458e6', bg: '#eaf0ff' },
  { name: '周屿', role: '项目经理', department: '项目管理部', color: '#6d4de0', bg: '#f0ecff' },
  { name: '苏晚', role: '产品经理', department: '产品部', color: '#c2417f', bg: '#fdeef6' },
  { name: '顾言', role: '产品经理', department: '产品部', color: '#b86a00', bg: '#fff2df' },
  { name: '许澄', role: '前端开发工程师', department: '研发部', color: '#3b6fb5', bg: '#eaf3ff' },
  { name: '沈拓', role: 'Java 开发工程师', department: '研发部', color: '#b5473c', bg: '#fdecea' },
  { name: '贺川', role: 'Java 开发工程师', department: '研发部', color: '#2f7a9e', bg: '#e8f5fb' },
  { name: '林骁', role: '测试工程师', department: '测试部', color: '#0b8a83', bg: '#e6f7f5' },
  { name: '唐可', role: '供应链专员', department: '供应链部', color: '#497a3b', bg: '#edf7e8' },
  { name: '阮宁', role: '供应链专员', department: '供应链部', color: '#8a5a2b', bg: '#f8efe6' },
]

export const DEPARTMENTS = ['产品部', '研发部', '测试部', '供应链部', '项目管理部']

export const ROLES = [
  '项目经理',
  '产品经理',
  'Java 开发工程师',
  '前端开发工程师',
  '测试工程师',
  '供应链专员',
]

export const CURRENT_USER = {
  name: '林知远',
  role: '项目总监',
  initials: '林',
  workspace: '星云智能科技',
  department: '项目管理部',
  email: 'demo@nebula-projectflow.local',
}

/** 项目健康度（按风险、逾期任务、延期里程碑与严重问题自动推导） */
export const HEALTH_META = {
  healthy: { label: '健康', color: '#12a56b', soft: '#e8f8f1', chartColor: '#22b07d' },
  watch: { label: '关注', color: '#d97a00', soft: '#fff4e3', chartColor: '#f4a12e' },
  risk: { label: '风险', color: '#dc3f45', soft: '#fef0ef', chartColor: '#ef5a60' },
}
export const HEALTH_ORDER = ['healthy', 'watch', 'risk']

export const PROJECT_STATUS_META = {
  planning: { label: '规划中', color: '#5b667c', bg: '#f0f3f8', chartColor: '#98a2b3' },
  active: { label: '进行中', color: '#1d5bd6', bg: '#edf3ff', chartColor: '#2f6bff' },
  paused: { label: '已暂停', color: '#b86a00', bg: '#fff4e3', chartColor: '#e58a00' },
  completed: { label: '已完成', color: '#0b8a5a', bg: '#e8f8f1', chartColor: '#12a56b' },
}
export const PROJECT_STATUS_ORDER = ['planning', 'active', 'paused', 'completed']

export const PRIORITY_META = {
  P0: { label: 'P0 · 紧急', short: 'P0', color: '#c8323a', bg: '#feefef' },
  P1: { label: 'P1 · 高', short: 'P1', color: '#b86a00', bg: '#fff4e3' },
  P2: { label: 'P2 · 常规', short: 'P2', color: '#5b667c', bg: '#f0f3f8' },
}
export const PRIORITY_ORDER = ['P0', 'P1', 'P2']

export const TASK_STATUS_META = {
  todo: { label: '待开始', color: '#5b667c', bg: '#f0f3f8', chartColor: '#98a2b3' },
  in_progress: { label: '进行中', color: '#1d5bd6', bg: '#edf3ff', chartColor: '#2f6bff' },
  review: { label: '待验收', color: '#6d4de0', bg: '#f0ecff', chartColor: '#7a5af8' },
  done: { label: '已完成', color: '#0b8a5a', bg: '#e8f8f1', chartColor: '#12a56b' },
  overdue: { label: '已逾期', color: '#c8323a', bg: '#feefef', chartColor: '#e5484d' },
}
export const TASK_STATUS_ORDER = ['todo', 'in_progress', 'review', 'done', 'overdue']

/** 真实研发流程：需求评审 → 方案设计 → 样机开发 → 整机测试 → 问题整改 → 试产验证 → 项目交付 */
export const MILESTONE_STAGES = [
  '需求评审',
  '方案设计',
  '样机开发',
  '整机测试',
  '问题整改',
  '试产验证',
  '项目交付',
]

export const MILESTONE_STATUS_META = {
  pending: { label: '未开始', color: '#5b667c', bg: '#f0f3f8', chartColor: '#98a2b3' },
  in_progress: { label: '进行中', color: '#1d5bd6', bg: '#edf3ff', chartColor: '#2f6bff' },
  completed: { label: '已完成', color: '#0b8a5a', bg: '#e8f8f1', chartColor: '#12a56b' },
  delayed: { label: '已延期', color: '#c8323a', bg: '#feefef', chartColor: '#e5484d' },
}
export const MILESTONE_STATUS_ORDER = ['pending', 'in_progress', 'delayed', 'completed']

export const RISK_LEVEL_META = {
  critical: { label: '严重风险', short: '严重', color: '#a61d24', bg: '#fde8e8', chartColor: '#c8323a', weight: 4 },
  high: { label: '高风险', short: '高', color: '#d6383e', bg: '#feefef', chartColor: '#e5484d', weight: 3 },
  medium: { label: '中风险', short: '中', color: '#b86a00', bg: '#fff4e3', chartColor: '#e58a00', weight: 2 },
  low: { label: '低风险', short: '低', color: '#0b8a5a', bg: '#e8f8f1', chartColor: '#12a56b', weight: 1 },
}
export const RISK_LEVEL_ORDER = ['critical', 'high', 'medium', 'low']

export const RISK_PROBABILITY_META = {
  high: { label: '高', color: '#c8323a', bg: '#feefef' },
  medium: { label: '中', color: '#b86a00', bg: '#fff4e3' },
  low: { label: '低', color: '#0b8a5a', bg: '#e8f8f1' },
}
export const RISK_PROBABILITY_ORDER = ['high', 'medium', 'low']

export const RISK_IMPACT_META = {
  high: { label: '高', color: '#c8323a', bg: '#feefef' },
  medium: { label: '中', color: '#b86a00', bg: '#fff4e3' },
  low: { label: '低', color: '#0b8a5a', bg: '#e8f8f1' },
}
export const RISK_IMPACT_ORDER = ['high', 'medium', 'low']

export const RISK_STATUS_META = {
  open: { label: '待处理', color: '#c8323a', bg: '#feefef' },
  tracking: { label: '跟踪中', color: '#1d5bd6', bg: '#edf3ff' },
  mitigating: { label: '应对中', color: '#b86a00', bg: '#fff4e3' },
  closed: { label: '已关闭', color: '#5b667c', bg: '#f0f3f8' },
}
export const RISK_STATUS_ORDER = ['open', 'tracking', 'mitigating', 'closed']

export const RISK_CATEGORIES = [
  '需求变更',
  '供应链延迟',
  '技术方案不成熟',
  '测试未通过',
  '交付时间延期',
  '其他',
]

export const ISSUE_LEVEL_META = {
  critical: { label: '严重', color: '#a61d24', bg: '#fde8e8' },
  high: { label: '高', color: '#d6383e', bg: '#feefef' },
  medium: { label: '中', color: '#b86a00', bg: '#fff4e3' },
  low: { label: '低', color: '#0b8a5a', bg: '#e8f8f1' },
}
export const ISSUE_LEVEL_ORDER = ['critical', 'high', 'medium', 'low']

export const ISSUE_STATUS_META = {
  registered: { label: '已登记', color: '#5b667c', bg: '#f0f3f8' },
  assigned: { label: '已分配', color: '#1d5bd6', bg: '#edf3ff' },
  fixing: { label: '整改中', color: '#b86a00', bg: '#fff4e3' },
  verifying: { label: '待验证', color: '#6d4de0', bg: '#f0ecff' },
  closed: { label: '已关闭', color: '#0b8a5a', bg: '#e8f8f1' },
}
export const ISSUE_STATUS_ORDER = ['registered', 'assigned', 'fixing', 'verifying', 'closed']

/** 问题闭环流程（发现 → 登记 → 分配 → 整改 → 复测 → 关闭） */
export const ISSUE_FLOW_STEPS = [
  { key: 'found', label: '问题发现', desc: '测试或使用中发现异常并记录线索' },
  { key: 'registered', label: '问题登记', desc: '登记问题编号、等级与计划解决日期' },
  { key: 'assigned', label: '分配责任人', desc: '明确责任部门与整改负责人' },
  { key: 'fixing', label: '制定整改措施', desc: '分析根因，制定并执行整改措施' },
  { key: 'verifying', label: '复测验证', desc: '提交复测样机或验证结果' },
  { key: 'closed', label: '关闭问题', desc: '验证通过，记录结论并关闭问题' },
]

/** 活动/动态类型 */
export const ACTIVITY_META = {
  risk: { label: '风险', color: '#d6383e', bg: '#feefef' },
  task: { label: '任务', color: '#1d5bd6', bg: '#edf3ff' },
  milestone: { label: '里程碑', color: '#6d4de0', bg: '#f0ecff' },
  issue: { label: '问题', color: '#b86a00', bg: '#fff4e3' },
  meeting: { label: '会议', color: '#0b8a83', bg: '#e6f7f5' },
  report: { label: '周报', color: '#0b8a5a', bg: '#e8f8f1' },
  project: { label: '项目', color: '#2458e6', bg: '#eaf0ff' },
}
