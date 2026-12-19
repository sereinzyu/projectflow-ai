/**
 * 本地规则生成器（AI 助理 · 本地演示逻辑）
 *
 * 重要说明：
 * - 以下函数全部基于前端规则、关键词与模板生成内容，未调用任何真实大模型。
 * - 页面会明确标注“本地演示逻辑生成”，不会伪装为远程模型输出。
 * - 后续如需接入 DeepSeek 等模型，请通过 aiService.js 中的后端代理接口，
 *   切勿把 API Key 写入前端代码。
 */
import {
  DEMO_TODAY,
  DEMO_WEEK_LABEL,
  ISSUE_STATUS_META,
  OWNER_OPTIONS,
  PRIORITY_META,
  PROJECT_STATUS_META,
  RISK_IMPACT_META,
  RISK_LEVEL_META,
  RISK_LEVEL_ORDER,
  RISK_PROBABILITY_META,
  RISK_STATUS_META,
  TASK_STATUS_META,
  TASK_STATUS_ORDER,
} from '@/data/mock'
import {
  formatMonthDay,
  getDepartmentByOwner,
  parseDate,
  formatDateISO,
} from '@/utils/format'
import { computeProjectHealth } from '@/utils/health'

const PEOPLE_NAMES = OWNER_OPTIONS.map((person) => person.name)

const RISK_ADVICE = {
  需求变更:
    '建立正式变更评审与范围冻结机制，评估变更对进度、成本与验证范围的影响，避免口头需求直接进入开发。',
  供应链延迟:
    '启动备选供应商与分批交付方案，按周核对关键物料交期，并为长周期物料设置安全库存与预警线。',
  技术方案不成熟:
    '设置技术验证专项与决策评审点，尽快完成小范围验证（PoC），并提前准备降级或替代方案。',
  测试未通过:
    '明确整改责任人与复测计划，完成根因分析并同步更新测试用例，复测通过前不得进入下一阶段。',
  交付时间延期:
    '重新评估关键路径与资源缺口，收敛非核心范围并制定里程碑追赶计划，必要时升级至项目决策层。',
  其他: '明确风险责任人、触发条件与应对预案，按周复盘风险状态变化，确保应对措施可验证、可关闭。',
}

function addDaysISO(dateStr, days) {
  const date = parseDate(dateStr)
  if (!date) return dateStr
  date.setDate(date.getDate() + days)
  return formatDateISO(date)
}

function pad2(value) {
  return String(value).padStart(2, '0')
}

function shortName(name = '') {
  return String(name).split(' ')[0]
}

function splitSentences(text = '') {
  return String(text)
    .replace(/\r/g, '')
    .split(/[。；;\n]+|[!?！？]+/)
    .map((item) => item.replace(/\s+/g, ' ').trim())
    .filter((item) => item.length >= 4)
}

function findOwner(sentence) {
  return PEOPLE_NAMES.find((name) => sentence.includes(name)) || ''
}

const WEEKDAY_OFFSET = { 一: 0, 二: 1, 三: 2, 四: 3, 五: 4, 六: 5, 日: 6, 天: 6 }

/** 从句子中提取截止日期，支持 YYYY-MM-DD、M月D日、M/D、本周/下周表达；返回 YYYY-MM-DD 或空字符串 */
export function extractDeadline(sentence) {
  const ymd = sentence.match(/(20\d{2})\s*[-/.年]\s*(\d{1,2})\s*[-/.月]\s*(\d{1,2})\s*[日号]?/)
  if (ymd) return `${ymd[1]}-${pad2(ymd[2])}-${pad2(ymd[3])}`

  const md = sentence.match(/(\d{1,2})\s*月\s*(\d{1,2})\s*[日号]?/)
  if (md) {
    const month = Number(md[1])
    const day = Number(md[2])
    if (month >= 1 && month <= 12 && day >= 1 && day <= 31) {
      const demo = parseDate(DEMO_TODAY)
      const year = month < demo.getMonth() + 1 ? demo.getFullYear() + 1 : demo.getFullYear()
      return `${year}-${pad2(month)}-${pad2(day)}`
    }
  }

  const slash = sentence.match(/(?<!\d)(\d{1,2})\s*\/\s*(\d{1,2})(?!\d)/)
  if (slash) {
    const month = Number(slash[1])
    const day = Number(slash[2])
    if (month >= 1 && month <= 12 && day >= 1 && day <= 31) {
      return `2026-${pad2(month)}-${pad2(day)}`
    }
  }

  const week = sentence.match(/(本周|这周|下周)\s*([一二三四五六日天])?/)
  if (week) {
    const monday = addDaysISO(DEMO_TODAY, -4) // 演示基准日 2026-12-18 为周五，周一为 12-14
    const baseOffset = week[1] === '下周' ? 7 : 0
    const dayChar = week[2]
    if (dayChar && WEEKDAY_OFFSET[dayChar] !== undefined) {
      return addDaysISO(monday, baseOffset + WEEKDAY_OFFSET[dayChar])
    }
    return addDaysISO(monday, baseOffset + 6)
  }

  return ''
}

function isActionSentence(sentence) {
  if (/(同步了|介绍了|演示了|展示了|分享了)/.test(sentence)) return false
  if (
    /(已完成|完成了|已通过|已关闭|已交付|已上线|已解决|已评审通过)/.test(sentence) &&
    !/(需|待|计划|下一步|后续|负责|跟进|推进)/.test(sentence)
  ) {
    return false
  }
  return /(负责|跟进|推进|协调|输出|提交|整改|落实|编写|补充|启动|安排|处理|修复|对接|复测|重新测试|定稿|准备|需(要)?|尽快|待[^。]*(完成|处理|确认|提交)|计划在|预计.*提交)/.test(
    sentence,
  )
}

function toActionTitle(sentence, owner) {
  let title = sentence
  if (owner) title = title.replace(owner, '')
  title = title
    .replace(/^(提出|反馈|汇报|表示|说明|强调|要求|负责)[：:，,\s]*/, '')
    .replace(/^[，,、\s]+/, '')
    .replace(/[，,。；;\s]+$/, '')
  return title.length > 48 ? `${title.slice(0, 46)}…` : title
}

/** 从自然语言记录中解析待办行动项（本地规则） */
function parseActionItems(rawText) {
  const sentences = splitSentences(rawText)
  const items = []
  for (const sentence of sentences) {
    if (!isActionSentence(sentence)) continue
    const owner = findOwner(sentence)
    const deadline = extractDeadline(sentence)
    const title = toActionTitle(sentence, owner)
    if (!title || items.some((item) => item.title === title)) continue
    const urgent = /(尽快|立即|阻塞|严重|延期|优先)/.test(sentence)
    items.push({
      title,
      owner,
      deadline,
      priority: urgent ? 'P0' : 'P1',
      raw: sentence,
    })
  }
  return items
}

/** 会议纪要草稿（本地规则） */
export function generateMeetingMinutes(input = {}) {
  const rawText = String(input.rawText || '').trim()
  const title = String(input.title || '').trim() || '未命名会议'
  const time = String(input.time || '').trim() || '待补充'
  const attendees = Array.isArray(input.attendees) ? input.attendees : []
  const sentences = splitSentences(rawText)
  const actionItems = parseActionItems(rawText)
  const actionRaws = new Set(actionItems.map((item) => item.raw))

  const conclusionSentences = sentences.filter(
    (sentence) =>
      !actionRaws.has(sentence) &&
      /(决定|确定|确认|通过|同意|结论|敲定|达成一致|明确要求|会议要求)/.test(sentence),
  )
  const conclusions = conclusionSentences.length
    ? conclusionSentences
    : sentences.filter((sentence) => !actionRaws.has(sentence)).slice(-1)

  const discussion = sentences.filter(
    (sentence) => !actionRaws.has(sentence) && !conclusionSentences.includes(sentence),
  )
  const summarySource = discussion.length ? discussion : sentences.slice(0, 2)

  const lines = [
    '【会议纪要草稿】',
    `会议主题：${title}`,
    `会议时间：${time}`,
    `参会人员：${attendees.length ? attendees.join('、') : '待补充'}`,
    '生成方式：本地规则整理（未调用大模型）',
    '',
    '一、会议内容摘要',
    ...(summarySource.length
      ? summarySource.slice(0, 4).map((sentence) => `- ${sentence}。`)
      : ['- 暂无可摘要的会议记录，请补充会议原始内容。']),
    '',
    '二、会议结论',
    ...(conclusions.length
      ? conclusions.map((sentence, index) => `${index + 1}. ${sentence}。`)
      : ['1. 暂未识别到明确结论，建议会后补充确认。']),
    '',
    '三、待办行动项',
    ...(actionItems.length
      ? actionItems.map(
          (item) =>
            `- [ ] ${item.title}｜负责人：${item.owner || '待指派'}｜截止：${item.deadline || '待确认'}｜建议优先级：${item.priority}`,
        )
      : ['- 暂未识别到明确待办，建议按「事项 + 负责人 + 截止时间」补充记录。']),
    '',
    '说明：以上内容由前端规则自动整理，仅作为草稿，请人工核对后再使用。',
  ]

  return {
    text: lines.join('\n'),
    /** 结构化解析结果：供 AI 助理「保存为会议纪要」写入结论与行动项 */
    parsed: {
      conclusions,
      actionItems,
    },
  }
}

/**
 * 从（可能已被用户编辑过的）会议纪要草稿文本中解析结论与行动项。
 * 优先识别草稿的固定小标题结构；若用户改写为自由文本，则退回按句规则解析。
 */
export function parseMinutesDraft(text = '') {
  const lines = String(text || '').replace(/\r/g, '').split('\n')
  let section = ''
  const conclusions = []
  const actionItems = []
  const actionRe = /^-\s*\[[ xX]\]\s*(.+?)\s*[｜|]\s*负责人[:：]\s*(.*?)\s*[｜|]\s*截止[:：]\s*(.*?)(?:\s*[｜|]\s*建议优先级[:：]\s*(P[0-2]))?\s*$/
  for (const rawLine of lines) {
    const line = rawLine.trim()
    if (/^一、\s*会议内容摘要/.test(line)) { section = 'summary'; continue }
    if (/^二、\s*会议结论/.test(line)) { section = 'conclusion'; continue }
    if (/^三、\s*待办行动项/.test(line)) { section = 'actions'; continue }
    if (/^(说明|生成方式)[:：]/.test(line)) { section = ''; continue }
    if (!line || section === 'summary') continue
    if (section === 'conclusion') {
      if (/暂未识别到明确结论/.test(line)) continue
      const item = line.replace(/^\d+[.、]\s*/, '').trim()
      if (item) conclusions.push(item.replace(/[。；;]$/, ''))
    } else if (section === 'actions') {
      const match = line.match(actionRe)
      if (!match) continue
      const owner = match[2].trim() === '待指派' ? '' : match[2].trim()
      const deadline = match[3].trim() === '待确认' ? '' : match[3].trim()
      actionItems.push({ title: match[1].trim(), owner, deadline, priority: match[4] || 'P1' })
    }
  }
  if (!conclusions.length && !actionItems.length) {
    const body = lines
      .map((line) => line.trim())
      .filter((line) => line && !/^(【|会议主题[:：]|会议时间[:：]|参会人员[:：]|生成方式[:：]|说明[:：]|一、|二、|三、)/.test(line))
      .join('。')
    const items = parseActionItems(body)
    const raws = new Set(items.map((item) => item.raw))
    items.forEach((item) => actionItems.push(item))
    splitSentences(body)
      .filter((sentence) => !raws.has(sentence) && /(决定|确定|确认|通过|同意|结论|敲定|达成一致|明确要求|会议要求)/.test(sentence))
      .slice(0, 4)
      .forEach((sentence) => conclusions.push(sentence))
  }
  return { conclusions, actionItems }
}

/** 待办事项提取（本地规则） */
export function extractTodos(input = {}) {
  const rawText = String(input.rawText || '').trim()
  const items = parseActionItems(rawText)
  const lines = ['【待办事项提取】']
  if (!items.length) {
    lines.push(
      '未从输入文本中识别到明确的待办事项。',
      '',
      '建议：使用「负责人 + 具体动作 + 截止时间」的描述方式，例如：',
      '- 林骁负责在 12 月 24 日前完成语音唤醒复测。',
      '- 顾言本周五提交包装说明书定稿。',
      '',
      '说明：本次提取由本地规则完成，未调用大模型。',
    )
    return { text: lines.join('\n'), items: [] }
  }

  lines.push(`共识别到 ${items.length} 项待办事项：`, '')
  items.forEach((item, index) => {
    lines.push(
      `${index + 1}. ${item.title}`,
      `   - 负责人：${item.owner || '待指派'}`,
      `   - 截止时间：${item.deadline || '待确认'}`,
      `   - 建议优先级：${item.priority}（${PRIORITY_META[item.priority].label}）`,
    )
  })
  lines.push(
    '',
    '说明：待办事项由本地规则根据关键词、人员姓名与日期表达提取，可能存在遗漏，请人工核对；未调用大模型。',
  )
  return { text: lines.join('\n'), items }
}

function unique(values) {
  return [...new Set(values.filter(Boolean))]
}

/** 根据项目与任务数据生成周报初稿（供周报中心与 AI 助理共同使用） */
export function buildWeeklyReport(data, options = {}) {
  const projectId = options.projectId || null
  const weekLabel = String(options.weekLabel || '').trim() || DEMO_WEEK_LABEL
  const projects = data.projects || []
  const scopeProjects = projectId ? projects.filter((project) => project.id === projectId) : projects

  if (!scopeProjects.length) {
    return {
      title: '项目周报',
      projectId,
      weekLabel,
      sections: {
        progress: '暂无项目数据，请先在项目管理中创建项目。',
        completed: '暂无已完成任务。',
        nextPlan: '暂无待推进任务。',
        risks: '暂无风险与问题记录。',
        coordination: '暂无需要协调的事项。',
      },
      text: '暂无项目数据。',
    }
  }

  const scopeIds = new Set(scopeProjects.map((project) => project.id))
  const scopeName = projectId ? scopeProjects[0].name : '星云智能科技'
  const tasks = (data.tasks || []).filter((task) => scopeIds.has(task.projectId))
  const milestones = (data.milestones || []).filter((item) => scopeIds.has(item.projectId))
  const risks = (data.risks || []).filter((risk) => scopeIds.has(risk.projectId))
  const issues = (data.issues || []).filter((issue) => scopeIds.has(issue.projectId))

  const statusCounts = Object.fromEntries(TASK_STATUS_ORDER.map((status) => [status, 0]))
  tasks.forEach((task) => {
    if (statusCounts[task.status] !== undefined) statusCounts[task.status] += 1
  })
  const doneCount = statusCounts.done
  const taskRate = tasks.length ? Math.round((doneCount / tasks.length) * 1000) / 10 : 0

  // 1. 项目进展总结
  const activeCount = scopeProjects.filter((project) => project.status === 'active').length
  const planningCount = scopeProjects.filter((project) => project.status === 'planning').length
  const completedCount = scopeProjects.filter((project) => project.status === 'completed').length
  const progressLines = scopeProjects.map((project) => {
    const next = milestones
      .filter((item) => item.projectId === project.id && item.status !== 'completed')
      .sort((a, b) => String(a.planDate).localeCompare(String(b.planDate)))[0]
    const nextText = next
      ? `下一里程碑为「${next.name}」（计划 ${formatMonthDay(next.planDate)}${
          next.status === 'delayed' ? '，当前已延期' : ''
        }）`
      : '暂无待完成里程碑'
    return `- ${shortName(project.name)}：整体进度 ${project.progress}%，状态「${
      PROJECT_STATUS_META[project.status]?.label || project.status
    }」，负责人 ${project.owner}；${nextText}。`
  })
  const taskLine = tasks.length
    ? `任务整体完成率 ${taskRate}%（已完成 ${doneCount} / 共 ${tasks.length} 项），其中进行中 ${statusCounts.in_progress} 项、待验收 ${statusCounts.review} 项、待开始 ${statusCounts.todo} 项、已逾期 ${statusCounts.overdue} 项。`
    : '当前暂无关联任务记录。'
  const progress = [
    `${scopeName}本周期共跟踪 ${scopeProjects.length} 个项目：进行中 ${activeCount} 个、规划中 ${planningCount} 个、已完成 ${completedCount} 个。`,
    taskLine,
    ...progressLines,
  ].join('\n')

  // 2. 本周完成任务
  const doneTasks = tasks.filter((task) => task.status === 'done')
  const completed = doneTasks.length
    ? doneTasks
        .map((task, index) => {
          const project = scopeProjects.find((item) => item.id === task.projectId)
          const deptText = task.department ? `，${task.department}` : ''
          return `${index + 1}. ${task.name} —— ${task.owner}${deptText}（${shortName(project?.name || '')}）`
        })
        .join('\n')
    : '本周期暂无已完成任务，建议关注进行中任务的交付节奏。'

  // 3. 下周工作计划
  const statusWeight = { overdue: 0, review: 1, in_progress: 2, todo: 3, done: 9 }
  const priorityWeight = { P0: 0, P1: 1, P2: 2 }
  const pendingTasks = tasks
    .filter((task) => task.status !== 'done')
    .sort(
      (a, b) =>
        (statusWeight[a.status] ?? 5) - (statusWeight[b.status] ?? 5) ||
        (priorityWeight[a.priority] ?? 3) - (priorityWeight[b.priority] ?? 3) ||
        String(a.dueDate).localeCompare(String(b.dueDate)),
    )
    .slice(0, 8)
  const nextPlan = pendingTasks.length
    ? pendingTasks
        .map((task, index) => {
          const project = scopeProjects.find((item) => item.id === task.projectId)
          const dueText =
            task.status === 'overdue'
              ? `原计划 ${formatMonthDay(task.dueDate)} 完成，当前已逾期`
              : `计划 ${formatMonthDay(task.dueDate)} 前完成，当前进度 ${task.progress}%`
          return `${index + 1}. ${task.name}（${shortName(project?.name || '')}，负责人 ${task.owner}，${dueText}）`
        })
        .join('\n')
    : '全部任务已完成，可安排复盘与经验沉淀。'

  // 4. 当前风险与问题
  const openRisks = risks
    .filter((risk) => risk.status !== 'closed')
    .sort(
      (a, b) =>
        (RISK_LEVEL_META[b.level]?.weight || 0) - (RISK_LEVEL_META[a.level]?.weight || 0) ||
        String(a.dueDate).localeCompare(String(b.dueDate)),
    )
  const openIssues = issues.filter((issue) => issue.status !== 'closed')
  const levelCounts = Object.fromEntries(RISK_LEVEL_ORDER.map((level) => [level, 0]))
  openRisks.forEach((risk) => {
    if (levelCounts[risk.level] !== undefined) levelCounts[risk.level] += 1
  })
  const riskLines = []
  if (openRisks.length || openIssues.length) {
    riskLines.push(
      `当前未关闭风险 ${openRisks.length} 条（严重 ${levelCounts.critical}、高 ${levelCounts.high}、中 ${levelCounts.medium}、低 ${levelCounts.low}），未关闭问题 ${openIssues.length} 条。`,
    )
    openRisks.slice(0, 5).forEach((risk) => {
      const project = scopeProjects.find((item) => item.id === risk.projectId)
      riskLines.push(
        `- 【${RISK_LEVEL_META[risk.level]?.label || risk.level}】${risk.title}（${shortName(
          project?.name || '',
        )}，负责人 ${risk.owner}，${RISK_STATUS_META[risk.status]?.label || risk.status}）：${
          risk.measure || '尚未制定应对措施，请尽快补充。'
        }`,
      )
    })
    openIssues.slice(0, 4).forEach((issue) => {
      const project = scopeProjects.find((item) => item.id === issue.projectId)
      riskLines.push(
        `- 【问题 · ${ISSUE_STATUS_META[issue.status]?.label || issue.status}】${issue.title}（${shortName(
          project?.name || '',
        )}，负责人 ${issue.owner}，计划 ${formatMonthDay(issue.planDate)} 前解决）`,
      )
    })
  } else {
    riskLines.push('当前无未关闭的风险与问题，整体风险可控。')
  }
  const riskText = riskLines.join('\n')

  // 5. 需要协调的事项
  const coordinationItems = []
  openRisks
    .filter((risk) => ['critical', 'high'].includes(risk.level))
    .forEach((risk) => {
      coordinationItems.push(
        `请 ${risk.owner} 牵头跟进${RISK_LEVEL_META[risk.level]?.label || ''}「${risk.title}」：${
          risk.measure || '尽快制定应对措施并明确完成时间。'
        }`,
      )
    })
  tasks
    .filter((task) => task.status === 'overdue')
    .forEach((task) => {
      coordinationItems.push(
        `请 ${task.owner} 优先处理逾期任务「${task.name}」（原计划 ${formatMonthDay(task.dueDate)} 完成），并同步新的交付时间。`,
      )
    })
  openIssues
    .filter((issue) => ['critical', 'high'].includes(issue.level))
    .forEach((issue) => {
      coordinationItems.push(
        `请 ${issue.owner} 推进问题「${issue.title}」的整改与复测（计划 ${formatMonthDay(issue.planDate)} 前解决）。`,
      )
    })
  const coordination = coordinationItems.length
    ? coordinationItems.slice(0, 6).map((item, index) => `${index + 1}. ${item}`).join('\n')
    : '当前暂无需要跨部门协调的紧急事项，请各项目按计划推进。'

  const title = projectId
    ? `${scopeProjects[0].name}周报 · ${weekLabel}`
    : `星云智能科技 · ${weekLabel}项目周报`

  const sections = { progress, completed, nextPlan, risks: riskText, coordination }
  const text = [
    `【${title}】`,
    `周期：${weekLabel}`,
    '',
    '一、项目进展总结',
    sections.progress,
    '',
    '二、本周完成任务',
    sections.completed,
    '',
    '三、下周工作计划',
    sections.nextPlan,
    '',
    '四、当前风险与问题',
    sections.risks,
    '',
    '五、需要协调的事项',
    sections.coordination,
    '',
    '说明：本初稿由前端本地规则根据项目与任务数据生成，未调用大模型，请人工核对后使用。',
  ].join('\n')

  return { title, projectId, weekLabel, sections, text }
}

/** 风险分析建议（本地规则） */
export function analyzeRisks(input = {}) {
  const data = input.data || {}
  const projectId = input.projectId || null
  const scopeProjects = projectId
    ? (data.projects || []).filter((project) => project.id === projectId)
    : data.projects || []
  const scopeIds = new Set(scopeProjects.map((project) => project.id))
  const risks = (data.risks || []).filter((risk) => scopeIds.has(risk.projectId))
  const issues = (data.issues || []).filter((issue) => scopeIds.has(issue.projectId))
  const openRisks = risks
    .filter((risk) => risk.status !== 'closed')
    .sort(
      (a, b) =>
        (RISK_LEVEL_META[b.level]?.weight || 0) - (RISK_LEVEL_META[a.level]?.weight || 0) ||
        String(a.dueDate).localeCompare(String(b.dueDate)),
    )
  const openIssues = issues.filter((issue) => issue.status !== 'closed')
  const scopeLabel = projectId ? scopeProjects[0]?.name || '指定项目' : '全部项目'
  const levelCounts = Object.fromEntries(RISK_LEVEL_ORDER.map((level) => [level, 0]))
  openRisks.forEach((risk) => {
    if (levelCounts[risk.level] !== undefined) levelCounts[risk.level] += 1
  })
  const probabilityHigh = openRisks.filter((risk) => risk.probability === 'high').length
  const highProjects = unique(
    openRisks
      .filter((risk) => ['critical', 'high'].includes(risk.level))
      .map((risk) => scopeProjects.find((project) => project.id === risk.projectId)?.name),
  )

  const lines = [
    '【风险分析建议】',
    `分析范围：${scopeLabel} ｜ 分析依据：风险登记册（${risks.length} 条）与问题清单（${issues.length} 条）`,
    '生成方式：本地规则分析（未调用大模型）',
    '',
    '一、风险概览',
    `- 未关闭风险 ${openRisks.length} 条：严重 ${levelCounts.critical} 条、高 ${levelCounts.high} 条、中 ${levelCounts.medium} 条、低 ${levelCounts.low} 条。`,
    `- 发生概率为「高」的风险 ${probabilityHigh} 条；未关闭问题 ${openIssues.length} 条。`,
    `- 高风险涉及项目：${highProjects.length ? highProjects.join('、') : '暂无'}。`,
    '',
    '二、重点风险与应对建议',
  ]

  const focusRisks = openRisks.filter(
    (risk, index) => ['critical', 'high'].includes(risk.level) || index < 4,
  )
  if (!focusRisks.length) {
    lines.push('当前没有未关闭的风险记录，建议保持每周风险复盘，并关注新出现的需求变更与供应波动。')
  } else {
    focusRisks.slice(0, 6).forEach((risk, index) => {
      const project = scopeProjects.find((item) => item.id === risk.projectId)
      lines.push(
        `${index + 1}. 【${RISK_LEVEL_META[risk.level]?.label || risk.level}】${risk.title}（${
          project?.name || '未知项目'
        }）`,
        `   现状：发生概率 ${RISK_PROBABILITY_META[risk.probability]?.label || risk.probability}，影响程度 ${
          RISK_IMPACT_META[risk.impact]?.label || risk.impact
        }，负责人 ${risk.owner}，状态 ${RISK_STATUS_META[risk.status]?.label || risk.status}。`,
        `   现有措施：${risk.measure || '尚未制定应对措施，建议 24 小时内补充。'}`,
        `   补充建议：${RISK_ADVICE[risk.category] || RISK_ADVICE['其他']}`,
      )
    })
  }

  lines.push('', '三、整体建议')
  const suggestions = []
  if (levelCounts.critical > 0) {
    suggestions.push(
      '对严重风险建立每日跟踪机制，明确负责人、完成时间与验证标准，必要时升级至项目决策层协调资源。',
    )
  }
  if (probabilityHigh > 0) {
    suggestions.push(
      '对发生概率为「高」的风险提前准备备选方案（备选供应商、降级方案或范围收敛），避免风险发生时被动延期。',
    )
  }
  if (openIssues.length > 0) {
    suggestions.push(
      '将未关闭问题与风险联动管理：高风险往往由未闭环的问题演化而来，请优先推进整改中与待验证问题的复测关闭。',
    )
  }
  if (openRisks.length === 0) {
    suggestions.push('当前风险水平较低，建议保持每周风险识别与登记，重点观察供应链与需求变更信号。')
  }
  if (!suggestions.length) {
    suggestions.push('保持每周风险复盘，关注试验验证结果与关键物料交期变化。')
  }
  suggestions.forEach((text, index) => lines.push(`${index + 1}. ${text}`))
  lines.push('', '说明：以上分析由前端规则根据当前风险数据生成，仅作为项目管理辅助参考。')

  return { text: lines.join('\n') }
}

/** 项目总结（本地规则） */
export function summarizeProject(input = {}) {
  const data = input.data || {}
  const project = (data.projects || []).find((item) => item.id === input.projectId)
  if (!project) {
    return { text: '未找到指定项目，请先选择有效的关联项目。' }
  }
  const tasks = (data.tasks || []).filter((task) => task.projectId === project.id)
  const milestones = (data.milestones || [])
    .filter((item) => item.projectId === project.id)
    .sort((a, b) => String(a.planDate).localeCompare(String(b.planDate)))
  const risks = (data.risks || []).filter((risk) => risk.projectId === project.id)
  const issues = (data.issues || []).filter((issue) => issue.projectId === project.id)
  const openRisks = risks
    .filter((risk) => risk.status !== 'closed')
    .sort(
      (a, b) => (RISK_LEVEL_META[b.level]?.weight || 0) - (RISK_LEVEL_META[a.level]?.weight || 0),
    )
  const openIssues = issues.filter((issue) => issue.status !== 'closed')
  const statusCounts = Object.fromEntries(TASK_STATUS_ORDER.map((status) => [status, 0]))
  tasks.forEach((task) => {
    if (statusCounts[task.status] !== undefined) statusCounts[task.status] += 1
  })
  const doneRate = tasks.length ? Math.round((statusCounts.done / tasks.length) * 1000) / 10 : 0
  const health = computeProjectHealth(project.id, data)
  const completedMilestones = milestones.filter((item) => item.status === 'completed')
  const pendingMilestones = milestones.filter((item) => item.status !== 'completed')

  const lines = [
    '【项目总结】',
    `项目名称：${project.name}（${project.id}）`,
    '生成方式：本地规则汇总（未调用大模型）',
    '',
    '一、项目概况',
    `- 项目负责人：${project.owner}；所属部门：${project.department}；当前状态：${
      PROJECT_STATUS_META[project.status]?.label || project.status
    }；优先级：${PRIORITY_META[project.priority]?.label || project.priority}。`,
    `- 计划周期：${project.startDate} 至 ${project.endDate}；整体进度：${project.progress}%；当前健康度：${
      { healthy: '健康', watch: '关注', risk: '风险' }[health]
    }。`,
    `- 项目描述：${project.description}`,
    '',
    '二、里程碑完成情况',
    milestones.length
      ? `共 ${milestones.length} 个里程碑，已完成 ${completedMilestones.length} 个：`
      : '当前尚未设置里程碑。',
    ...completedMilestones.map(
      (item) => `- [已完成] ${item.name}（${item.stage}，计划 ${formatMonthDay(item.planDate)}）`,
    ),
    ...pendingMilestones.map(
      (item) =>
        `- [${item.status === 'delayed' ? '已延期' : item.status === 'in_progress' ? '进行中' : '未开始'}] ${
          item.name
        }（${item.stage}，计划 ${formatMonthDay(item.planDate)}，完成度 ${item.progress}%）`,
    ),
    '',
    '三、任务执行情况',
    tasks.length
      ? `共 ${tasks.length} 项任务，完成率 ${doneRate}%：已完成 ${statusCounts.done} 项、进行中 ${
          statusCounts.in_progress
        } 项、待验收 ${statusCounts.review} 项、待开始 ${statusCounts.todo} 项、已逾期 ${statusCounts.overdue} 项。`
      : '当前暂无关联任务。',
  ]
  const focusTasks = tasks.filter((task) => task.status !== 'done').slice(0, 4)
  focusTasks.forEach((task) => {
    lines.push(
      `- ${task.name}（${task.owner}，${TASK_STATUS_META[task.status]?.label || task.status}，进度 ${
        task.progress
      }%，截止 ${formatMonthDay(task.dueDate)}）`,
    )
  })

  lines.push('', '四、风险与问题')
  if (!openRisks.length && !openIssues.length) {
    lines.push('- 当前无未关闭的风险与问题。')
  } else {
    lines.push(`- 未关闭风险 ${openRisks.length} 条，未关闭问题 ${openIssues.length} 条。`)
    openRisks.forEach((risk) => {
      lines.push(
        `- 风险【${RISK_LEVEL_META[risk.level]?.label || risk.level}】${risk.title}（负责人 ${
          risk.owner
        }，${RISK_STATUS_META[risk.status]?.label || risk.status}）：${risk.measure || '待制定应对措施。'}`,
      )
    })
    openIssues.slice(0, 4).forEach((issue) => {
      lines.push(
        `- 问题【${ISSUE_STATUS_META[issue.status]?.label || issue.status}】${issue.title}（负责人 ${
          issue.owner
        }，计划 ${formatMonthDay(issue.planDate)} 前解决）`,
      )
    })
  }

  lines.push('', '五、总体评价与建议')
  if (health === 'risk') {
    lines.push(
      `项目当前存在${openRisks
        .filter((risk) => ['critical', 'high'].includes(risk.level))
        .map((risk) => `「${risk.title}」`)
        .join('、')}等高风险事项，健康度评估为「风险」。建议项目负责人${project.owner}牵头制定专项追赶计划，明确每日跟踪机制，优先保障关键里程碑资源，必要时收敛非核心范围。`,
    )
  } else if (health === 'watch') {
    lines.push(
      `项目健康度评估为「关注」，整体进度 ${project.progress}%，${statusCounts.overdue ? `存在 ${statusCounts.overdue} 项逾期任务` : '部分事项需持续跟进'}。建议按周复核里程碑偏差与风险状态，提前协调资源，避免关注事项升级为高风险。`,
    )
  } else {
    lines.push(
      `项目健康度评估为「健康」，整体进度 ${project.progress}%，未发现高风险事项。建议保持当前节奏，做好阶段评审、测试验证与经验沉淀，确保交付质量。`,
    )
  }
  lines.push('', '说明：以上总结由前端规则根据当前项目数据生成，仅作为项目汇报草稿，请人工核对后使用。')

  return { text: lines.join('\n') }
}
