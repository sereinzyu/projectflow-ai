<script setup>
import { computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import {
  Aim,
  ArrowLeft,
  ChatLineSquare,
  Check,
  Document,
  Flag,
  FolderOpened,
  InfoFilled,
  List,
  MagicStick,
  Warning,
} from '@element-plus/icons-vue'
import { HEALTH_META } from '@/data/mock'
import { useProjectStore } from '@/stores/projectStore'

const MODULES = {
  projects: {
    icon: FolderOpened,
    title: '项目管理',
    intro: '统一管理智能硬件项目从立项、研发验证到量产交付的全生命周期。',
    features: [
      '项目列表、多维度筛选与排序',
      '立项申请与阶段门禁审批',
      '项目详情、团队成员与交付物',
      '项目归档与复盘沉淀',
    ],
  },
  tasks: {
    icon: List,
    title: '任务管理',
    intro: '以看板、列表与甘特视图拆解研发任务，让责任人和截止日期清晰可见。',
    features: [
      '任务看板与列表视图切换',
      '任务指派、优先级与截止日期',
      '子任务、依赖关系与工时记录',
      '逾期提醒与阻塞任务升级',
    ],
  },
  milestones: {
    icon: Flag,
    title: '里程碑',
    intro: '围绕样机验证、试产评审与量产交付等关键节点，持续跟踪交付偏差。',
    features: [
      '里程碑计划与日历视图',
      '交付物检查清单与评审结论',
      '延期预警与基线对比',
      '里程碑完成情况统计',
    ],
  },
  risks: {
    icon: Warning,
    title: '风险管理',
    intro: '建立项目风险登记册，通过风险矩阵识别、评估并跟踪应对措施。',
    features: [
      '风险登记册与分类分级',
      '风险矩阵与影响程度评估',
      '应对措施、责任人与截止日期',
      '高风险预警与趋势分析',
    ],
  },
  issues: {
    icon: Aim,
    title: '问题追踪',
    intro: '记录研发与试产过程中的问题工单，推动问题从发现到关闭的闭环处理。',
    features: [
      '问题工单登记与严重等级',
      '责任人与处理时限（SLA）',
      '问题根因与解决方案记录',
      '问题关闭与复盘关联',
    ],
  },
  meetings: {
    icon: ChatLineSquare,
    title: '会议纪要',
    intro: '结构化沉淀项目例会、评审会纪要，并自动提取待办事项与责任人。',
    features: [
      '会议纪要与决议记录',
      '待办事项提取与指派',
      '会议关联项目与里程碑',
      '纪要归档与全文检索',
    ],
  },
  ai: {
    icon: MagicStick,
    title: 'AI 助理',
    intro: '面向项目管理场景的智能助手，帮助团队快速获取项目状态与风险摘要。',
    features: [
      '项目数据自然语言问答',
      '周报与汇报材料草稿生成',
      '风险信号识别与跟进建议',
      '会议纪要摘要与待办提取',
    ],
  },
  reports: {
    icon: Document,
    title: '周报中心',
    intro: '汇总各项目进展、风险与下周计划，一键生成团队周报并沉淀归档。',
    features: [
      '周报模板与章节配置',
      '项目进展自动汇总',
      '历史周报归档与对比',
      '导出文档与分享链接',
    ],
  },
}

const route = useRoute()
const router = useRouter()
const { state, openProject } = useProjectStore()

const moduleInfo = computed(() => MODULES[route.meta.moduleKey] || MODULES.projects)

const linkedProject = computed(() => {
  const projectId = route.query.project
  if (!projectId || typeof projectId !== 'string') return null
  return state.projects.find((project) => project.id === projectId) || null
})
</script>

<template>
  <div class="pf-page placeholder">
    <section class="ph-hero pf-card">
      <div class="ph-hero__main">
        <span class="ph-hero__icon">
          <el-icon><component :is="moduleInfo.icon" /></el-icon>
        </span>
        <div class="ph-hero__text">
          <p class="ph-hero__eyebrow">
            <span>模块预览</span>
            <i></i>
            <span>下一阶段开发</span>
          </p>
          <h1>{{ moduleInfo.title }}</h1>
          <p class="ph-hero__intro">{{ moduleInfo.intro }}</p>
          <div class="ph-hero__tags">
            <span class="is-primary">阶段二规划</span>
            <span>前端交互模块</span>
            <span>模拟数据驱动</span>
          </div>
        </div>
      </div>

      <el-button class="ph-hero__back" @click="router.push('/')">
        <el-icon><ArrowLeft /></el-icon>
        返回项目总览
      </el-button>
    </section>

    <div v-if="linkedProject" class="ph-context pf-card">
      <span class="ph-context__label">已带入项目上下文</span>
      <span
        class="ph-context__dot"
        :style="{ background: HEALTH_META[linkedProject.health].color }"
      ></span>
      <strong>{{ linkedProject.name }}</strong>
      <span class="ph-context__meta">
        {{ linkedProject.id }} · {{ linkedProject.stage }} · 负责人 {{ linkedProject.owner }}
      </span>
      <button type="button" class="ph-context__btn" @click="openProject(linkedProject.id)">
        查看项目详情
      </button>
    </div>

    <div class="ph-grid">
      <section class="ph-features-card pf-card">
        <div class="ph-card-head">
          <div>
            <h3>{{ moduleInfo.title }} · 规划能力</h3>
            <p>以下能力将在首页之后分阶段实现，当前仅作模块规划说明。</p>
          </div>
          <span class="ph-status">规划中</span>
        </div>

        <ul class="ph-features">
          <li v-for="(feature, index) in moduleInfo.features" :key="feature">
            <span class="ph-features__num">{{ String(index + 1).padStart(2, '0') }}</span>
            <p>{{ feature }}</p>
          </li>
        </ul>

        <div class="ph-tip">
          <el-icon><InfoFilled /></el-icon>
          <p>
            本轮迭代聚焦「项目初始化与首页」，已完成工程搭建、整体布局、首页看板与基础交互；本模块暂未接入业务数据。
          </p>
        </div>
      </section>

      <aside class="ph-plan-card pf-card">
        <div class="ph-card-head">
          <div>
            <h3>作品集迭代规划</h3>
            <p>按阶段逐步完善，避免一次性堆叠未经验证的功能。</p>
          </div>
        </div>

        <ol class="ph-steps">
          <li class="is-done">
            <span class="ph-steps__dot">
              <el-icon><Check /></el-icon>
            </span>
            <div class="ph-steps__body">
              <div class="ph-steps__title">
                <strong>阶段一 · 项目初始化与首页</strong>
                <em class="is-done">已完成</em>
              </div>
              <p>Vue 3 + Element Plus 工程搭建、整体布局、首页数据看板与基础交互。</p>
            </div>
          </li>
          <li class="is-current">
            <span class="ph-steps__dot">2</span>
            <div class="ph-steps__body">
              <div class="ph-steps__title">
                <strong>阶段二 · 核心业务模块</strong>
                <em class="is-current">下一阶段</em>
              </div>
              <p>项目、任务、里程碑、风险、问题、会议、AI 助理与周报中心的页面与交互。</p>
            </div>
          </li>
          <li>
            <span class="ph-steps__dot">3</span>
            <div class="ph-steps__body">
              <div class="ph-steps__title">
                <strong>阶段三 · 联调与体验优化</strong>
                <em>后续</em>
              </div>
              <p>完善数据联动、响应式细节、构建部署与作品集展示材料。</p>
            </div>
          </li>
        </ol>
      </aside>
    </div>
  </div>
</template>

<style scoped>
.placeholder {
  max-width: 1320px;
}

.ph-hero {
  position: relative;
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 24px;
  padding: 28px 28px 26px;
  overflow: hidden;
  background:
    radial-gradient(560px 220px at 92% 0%, rgba(47, 107, 255, 0.11), transparent 68%),
    radial-gradient(380px 200px at 4% 100%, rgba(122, 90, 248, 0.07), transparent 70%),
    #ffffff;
}

.ph-hero::after {
  content: '';
  position: absolute;
  top: -80px;
  right: 80px;
  width: 220px;
  height: 220px;
  border: 1px dashed rgba(47, 107, 255, 0.14);
  border-radius: 50%;
  pointer-events: none;
}

.ph-hero__main {
  position: relative;
  z-index: 1;
  display: flex;
  align-items: flex-start;
  gap: 18px;
  min-width: 0;
}

.ph-hero__icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 58px;
  height: 58px;
  border-radius: 17px;
  background: linear-gradient(145deg, #edf3ff, #e2ebff);
  border: 1px solid #d5e2ff;
  color: #2458e6;
  font-size: 27px;
  flex: none;
  box-shadow: 0 8px 18px rgba(47, 107, 255, 0.12);
}

.ph-hero__text {
  min-width: 0;
}

.ph-hero__eyebrow {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 12px;
  font-weight: 600;
  letter-spacing: 0.02em;
  color: var(--pf-muted);
}

.ph-hero__eyebrow i {
  width: 4px;
  height: 4px;
  border-radius: 50%;
  background: #c0c9d8;
}

.ph-hero__text h1 {
  margin-top: 6px;
  font-size: 27px;
  font-weight: 700;
  line-height: 1.3;
  letter-spacing: -0.025em;
  color: var(--pf-ink);
}

.ph-hero__intro {
  max-width: 640px;
  margin-top: 7px;
  font-size: 14px;
  line-height: 1.7;
  color: var(--pf-ink-2);
}

.ph-hero__tags {
  display: flex;
  flex-wrap: wrap;
  gap: 7px;
  margin-top: 14px;
}

.ph-hero__tags span {
  display: inline-flex;
  align-items: center;
  height: 25px;
  padding: 0 9px;
  border-radius: 7px;
  background: #f1f4f9;
  color: #5f6c82;
  font-size: 11.5px;
  font-weight: 600;
  white-space: nowrap;
}

.ph-hero__tags span.is-primary {
  background: #edf3ff;
  color: #2259e6;
}

.ph-hero__back {
  position: relative;
  z-index: 1;
  flex: none;
}

.ph-hero__back .el-icon {
  margin-right: 5px;
}

.ph-context {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 7px 10px;
  margin-top: 16px;
  padding: 12px 16px;
  border-radius: 14px;
  background: #f8faff;
  border-color: #dfe8fb;
}

.ph-context__label {
  display: inline-flex;
  align-items: center;
  height: 22px;
  padding: 0 7px;
  border-radius: 6px;
  background: #e7efff;
  color: #2259e6;
  font-size: 11px;
  font-weight: 700;
  white-space: nowrap;
}

.ph-context__dot {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  flex: none;
}

.ph-context strong {
  font-size: 13px;
  font-weight: 600;
  color: var(--pf-ink);
}

.ph-context__meta {
  font-size: 12px;
  color: var(--pf-muted);
}

.ph-context__btn {
  margin-left: auto;
  padding: 4px 2px;
  border: 0;
  background: transparent;
  color: var(--pf-primary);
  font-size: 12.5px;
  font-weight: 600;
  white-space: nowrap;
}

.ph-context__btn:hover {
  color: var(--pf-primary-700);
  text-decoration: underline;
  text-underline-offset: 3px;
}

.ph-grid {
  display: grid;
  grid-template-columns: minmax(0, 1.45fr) minmax(340px, 1fr);
  gap: 18px;
  margin-top: 18px;
}

.ph-features-card,
.ph-plan-card {
  padding: 22px 24px;
}

.ph-card-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 14px;
}

.ph-card-head h3 {
  font-size: 16px;
  font-weight: 700;
  letter-spacing: -0.01em;
  color: var(--pf-ink);
}

.ph-card-head p {
  margin-top: 4px;
  font-size: 12.5px;
  line-height: 1.6;
  color: var(--pf-muted);
}

.ph-status {
  display: inline-flex;
  align-items: center;
  height: 24px;
  padding: 0 9px;
  border-radius: 999px;
  background: #fff4e3;
  color: #b86a00;
  font-size: 11.5px;
  font-weight: 700;
  white-space: nowrap;
  flex: none;
}

.ph-features {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 10px;
  margin-top: 18px;
}

.ph-features li {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 12px 13px;
  border: 1px solid var(--pf-line-soft);
  border-radius: 12px;
  background: #fbfcfe;
}

.ph-features__num {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 29px;
  height: 29px;
  border-radius: 9px;
  background: #edf3ff;
  color: #2458e6;
  font-family: 'Inter', var(--pf-font);
  font-size: 11px;
  font-weight: 700;
  flex: none;
}

.ph-features p {
  font-size: 13px;
  font-weight: 500;
  line-height: 1.5;
  color: var(--pf-ink-2);
}

.ph-tip {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  margin-top: 18px;
  padding: 11px 13px;
  border-radius: 12px;
  background: #f3f7ff;
  border: 1px solid #e2ebfb;
  color: #4a5f8a;
}

.ph-tip .el-icon {
  margin-top: 2px;
  font-size: 15px;
  color: #4772d8;
  flex: none;
}

.ph-tip p {
  font-size: 12.5px;
  line-height: 1.7;
}

.ph-steps {
  display: flex;
  flex-direction: column;
  gap: 17px;
  margin-top: 20px;
}

.ph-steps li {
  position: relative;
  display: flex;
  align-items: flex-start;
  gap: 11px;
}

.ph-steps li:not(:last-child)::before {
  content: '';
  position: absolute;
  left: 13px;
  top: 30px;
  bottom: -15px;
  width: 1px;
  background: #e6eaf2;
}

.ph-steps li.is-done:not(:last-child)::before {
  background: #bfe6d2;
}

.ph-steps__dot {
  position: relative;
  z-index: 1;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 27px;
  height: 27px;
  border-radius: 50%;
  background: #f0f3f8;
  color: #7b869c;
  font-family: 'Inter', var(--pf-font);
  font-size: 11.5px;
  font-weight: 700;
  flex: none;
}

.ph-steps li.is-done .ph-steps__dot {
  background: #e4f7ee;
  color: #0b8a5a;
}

.ph-steps li.is-current .ph-steps__dot {
  background: #2f6bff;
  color: #ffffff;
  box-shadow: 0 0 0 4px rgba(47, 107, 255, 0.13);
}

.ph-steps__body {
  min-width: 0;
}

.ph-steps__title {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px 8px;
}

.ph-steps__title strong {
  font-size: 13px;
  font-weight: 600;
  color: var(--pf-ink-2);
}

.ph-steps li.is-current .ph-steps__title strong,
.ph-steps li.is-done .ph-steps__title strong {
  color: var(--pf-ink);
}

.ph-steps__title em {
  display: inline-flex;
  align-items: center;
  height: 20px;
  padding: 0 6px;
  border-radius: 6px;
  background: #f1f4f9;
  color: #6b778d;
  font-size: 10.5px;
  font-style: normal;
  font-weight: 600;
  white-space: nowrap;
}

.ph-steps__title em.is-done {
  background: #e8f8f1;
  color: #0b8a5a;
}

.ph-steps__title em.is-current {
  background: #edf3ff;
  color: #2259e6;
}

.ph-steps__body p {
  margin-top: 4px;
  font-size: 12px;
  line-height: 1.65;
  color: var(--pf-muted);
}

@media (max-width: 1180px) {
  .ph-grid {
    grid-template-columns: minmax(0, 1fr);
  }
}

@media (max-width: 760px) {
  .ph-hero {
    flex-direction: column;
    padding: 22px;
  }

  .ph-features {
    grid-template-columns: 1fr;
  }

  .ph-context__btn {
    margin-left: 0;
  }
}
</style>
