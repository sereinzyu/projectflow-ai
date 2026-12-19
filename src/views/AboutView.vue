<script setup>
import { computed } from 'vue'
import { useRouter } from 'vue-router'
import {
  Aim,
  ArrowRight,
  ChatLineSquare,
  CircleCheck,
  DataBoard,
  Document,
  Flag,
  FolderOpened,
  InfoFilled,
  List,
  MagicStick,
  Warning,
} from '@element-plus/icons-vue'
import {
  DEMO_TODAY,
  ISSUE_FLOW_STEPS,
  MILESTONE_STAGES,
} from '@/data/mock'
import { useProjectStore } from '@/stores/projectStore'
import BrandMark from '@/components/BrandMark.vue'
import PageHeader from '@/components/PageHeader.vue'

const store = useProjectStore()
const router = useRouter()

const live = computed(() => ({
  projects: store.projects.length,
  tasks: store.tasks.length,
  milestones: store.milestones.length,
  risks: store.risks.length,
  issues: store.issues.length,
  meetings: store.meetings.length,
  reports: store.reports.length,
}))

const MODULES = [
  {
    key: 'dashboard',
    name: '项目总览',
    en: 'Dashboard',
    path: '/',
    icon: DataBoard,
    tone: 'blue',
    desc: '汇总项目、任务、风险、问题、里程碑与周报的关键指标，展示项目进度与任务状态图表、风险提醒和待处理事项。',
    tags: ['6 项核心指标', 'ECharts 图表', '动态简报'],
  },
  {
    key: 'projects',
    name: '项目管理',
    en: 'Projects',
    path: '/projects',
    icon: FolderOpened,
    tone: 'blue',
    desc: '维护项目的负责人、部门、计划周期、优先级、进度与状态，支持搜索筛选、详情抽屉与关联数据级联删除。',
    tags: ['完整 CRUD', '多条件筛选', '健康度推导'],
  },
  {
    key: 'tasks',
    name: '任务管理',
    en: 'Tasks',
    path: '/tasks',
    icon: List,
    tone: 'violet',
    desc: '按项目拆解任务并分配负责人，支持优先级、截止日期、进度维护与待开始 / 进行中 / 待验收 / 已完成 / 已逾期状态流转。',
    tags: ['状态流转', '逾期识别', '进度归一'],
  },
  {
    key: 'milestones',
    name: '里程碑管理',
    en: 'Milestones',
    path: '/milestones',
    icon: Flag,
    tone: 'teal',
    desc: '按七个研发阶段规划关键节点，提供时间轴与列表双视图，自动汇总各阶段推进状态与延期提醒。',
    tags: ['七阶段流程', '时间轴视图', '延期识别'],
  },
  {
    key: 'risks',
    name: '风险管理',
    en: 'Risks',
    path: '/risks',
    icon: Warning,
    tone: 'rose',
    desc: '登记风险类型、等级、发生概率、影响程度与应对措施，提供风险矩阵与类型分布分析。',
    tags: ['风险矩阵', '概率 × 影响', '应对措施'],
  },
  {
    key: 'issues',
    name: '问题追踪',
    en: 'Issues',
    path: '/issues',
    icon: Aim,
    tone: 'amber',
    desc: '按发现 → 登记 → 分配 → 整改 → 复测验证 → 关闭的闭环流程跟进问题，记录整改措施与验证结果。',
    tags: ['六步闭环', '复测验证', '退回整改'],
  },
  {
    key: 'meetings',
    name: '会议纪要',
    en: 'Meetings',
    path: '/meetings',
    icon: ChatLineSquare,
    tone: 'teal',
    desc: '记录会议主题、参会人员、内容、结论与行动项，支持将行动项一键转为任务并建立关联。',
    tags: ['动态行动项', '转为任务', '关联追踪'],
  },
  {
    key: 'ai',
    name: 'AI 助理',
    en: 'AI Assistant',
    path: '/ai-assistant',
    icon: MagicStick,
    tone: 'violet',
    desc: '提供会议纪要草稿、待办提取、周报草稿、风险分析建议与项目总结五类生成能力，输出可编辑与复制。',
    tags: ['本地规则', '可接后端代理', '来源明确标注'],
  },
  {
    key: 'reports',
    name: '周报中心',
    en: 'Reports',
    path: '/reports',
    icon: Document,
    tone: 'green',
    desc: '根据项目与任务数据生成周报初稿，支持在线编辑、导出 Markdown 文件与打印。',
    tags: ['初稿生成', 'Markdown 导出', '打印'],
  },
]

const GOALS = [
  {
    index: '01',
    title: '让项目进展看得见',
    desc: '把项目、任务、里程碑与风险数据汇总到同一视图，避免在多个表格和群消息之间反复切换。',
  },
  {
    index: '02',
    title: '让风险与问题可追溯',
    desc: '通过风险登记册与问题闭环，把「发现了什么、谁负责、如何整改、是否验证通过」完整记录下来。',
  },
  {
    index: '03',
    title: '让重复整理更高效',
    desc: '会议纪要、待办提取与周报初稿由规则自动整理，项目成员只需核对与补充，把时间留给判断与协作。',
  },
]

const TECH_STACK = [
  {
    name: 'Vue 3.5',
    role: '视图框架',
    desc: '使用单文件组件与 Composition API 构建全部页面与交互逻辑。',
  },
  {
    name: 'Vite 8',
    role: '构建工具',
    desc: '提供开发服务器、热更新与生产构建，产物体积较大的第三方库拆分为独立缓存块。',
  },
  {
    name: 'Element Plus 2',
    role: '组件库',
    desc: '表格、表单、弹窗、抽屉、日期选择与消息提示，按需自动引入并统一覆盖主题样式。',
  },
  {
    name: 'Pinia 4',
    role: '状态管理',
    desc: '统一管理九类业务数据与派生统计指标，保证各模块与总览的统计口径一致。',
  },
  {
    name: 'Vue Router 4',
    role: '路由',
    desc: 'Hash 路由 + 路由懒加载 + 演示登录守卫，构建产物可部署到任意静态托管环境。',
  },
  {
    name: 'ECharts 6',
    role: '数据可视化',
    desc: '按需引入条形图与环形图，渲染项目进度与任务状态分布，支持容器尺寸变化自适应。',
  },
  {
    name: 'Axios',
    role: 'AI 代理请求',
    desc: '仅在配置后端代理地址时使用，把生成任务与输入转发给自有后端，不在前端保存密钥。',
  },
  {
    name: 'localStorage',
    role: '本地持久化',
    desc: '业务数据保存在当前浏览器，刷新页面不丢失，并支持一键恢复初始演示数据。',
  },
  {
    name: '原生 CSS 变量',
    role: '设计系统',
    desc: '统一色彩、圆角、阴影与间距 token，采用深色侧边栏 + 浅色内容区的企业级后台风格。',
  },
]

const IMPLEMENTED = [
  '九大业务模块 + 系统介绍页 + 演示登录页，全部页面可正常访问与切换',
  'Pinia 统一状态管理，localStorage 自动持久化，支持恢复初始演示数据',
  '项目、任务、里程碑、风险、问题、会议纪要、周报的完整新增、编辑、删除与多条件筛选',
  '风险矩阵、六步问题闭环、会议行动项转任务、周报 Markdown 导出与打印',
  'ECharts 项目进度条形图与任务状态环形图，首页指标均由同一份数据实时派生',
  '桌面端响应式布局，已针对 1280、1366、1440、1920 等常见宽度进行适配与验证',
]

const BOUNDARIES = [
  '未包含真实后端与数据库，全部数据仅保存在当前浏览器中，更换浏览器或清除站点数据后不会保留',
  '不提供真实注册登录、短信 / 邮箱验证、多用户协作与角色权限控制，登录页仅为演示入口',
  '默认未接入真实大模型，AI 助理内容由前端本地规则生成并在页面明确标注来源',
  '「星云智能科技」及全部人员、项目、风险、问题与会议数据均为虚构模拟数据，不代表任何真实企业',
]

const LINKAGE_STEPS = [
  { label: '风险 / 问题 / 任务 / 里程碑', hint: '业务数据变化' },
  { label: '项目健康度', hint: '健康 / 关注 / 风险' },
  { label: '总览指标与图表', hint: '统计口径一致' },
  { label: 'AI 周报初稿', hint: '汇总当前数据' },
]

const GUIDE_STEPS = [
  {
    title: '演示登录',
    desc: '在登录页点击「进入演示工作台」，无需账号密码，数据自动载入并保存在当前浏览器。',
  },
  {
    title: '查看项目总览',
    desc: '了解当前项目数、进行中项目、任务完成率与逾期项目，查看项目进度图与任务状态分布。',
  },
  {
    title: '维护项目与执行',
    desc: '在项目管理、任务管理、里程碑管理中新增或调整记录，观察总览统计与健康度随之变化。',
  },
  {
    title: '跟进风险与问题',
    desc: '登记风险并制定应对措施；按闭环流程分配问题、提交复测并填写验证结果后关闭。',
  },
  {
    title: '生成周报并导出',
    desc: '在 AI 助理中生成会议纪要草稿、周报草稿，保存到周报中心后编辑、导出 Markdown 或打印。',
  },
]

function scrollToFeatures() {
  const el = document.getElementById('about-features')
  if (el?.scrollIntoView) el.scrollIntoView({ behavior: 'smooth', block: 'start' })
}
</script>

<template>
  <div class="pf-page about-view">
    <PageHeader
      eyebrow="关于项目 · ABOUT"
      title="系统介绍"
      description="ProjectFlow AI 是一套面向研发项目管理的智能协同平台前端作品集：以项目为主线，把任务、里程碑、风险、问题、会议纪要与周报串联起来，并用 AI 助理辅助整理重复性文档工作。"
    >
      <template #actions>
        <el-button @click="router.push('/ai-assistant')">
          <el-icon><MagicStick /></el-icon>
          体验 AI 助理
        </el-button>
        <el-button type="primary" @click="router.push('/')">
          进入项目总览
          <el-icon class="el-icon-right"><ArrowRight /></el-icon>
        </el-button>
      </template>
    </PageHeader>

    <!-- 品牌与实时数据 -->
    <section class="pf-card about-hero">
      <div class="about-hero__main">
        <div class="about-hero__brand">
          <BrandMark :size="46" />
          <div>
            <h2>ProjectFlow AI</h2>
            <p>智能项目管理与 AI 协同平台</p>
          </div>
        </div>

        <div class="about-hero__badges">
          <span class="about-badge is-primary">个人作品集项目</span>
          <span class="about-badge">模拟演示</span>
          <span class="about-badge">数据均为虚构</span>
          <span class="about-badge">前端独立实现</span>
        </div>

        <p class="about-hero__desc">
          本项目以虚构企业「星云智能科技」的智能硬件与软件研发场景为背景，模拟从需求评审、方案设计、样机开发到项目交付的完整过程。所有页面、图表与统计数据都基于同一份可编辑的模拟数据实时计算，用于展示前端工程能力、业务抽象能力与 AI 辅助文档整理的思考。
        </p>

        <div class="about-hero__actions">
          <el-button type="primary" @click="router.push('/')">
            <el-icon><DataBoard /></el-icon>
            进入工作台
          </el-button>
          <el-button @click="scrollToFeatures">查看功能架构</el-button>
          <span class="about-link-btn">演示基准日期：{{ DEMO_TODAY }}（周五）</span>
        </div>
      </div>

      <div class="about-hero__side">
        <div class="hero-live">
          <p class="hero-live__label">当前浏览器内的实时数据</p>
          <div class="hero-live__grid">
            <div>
              <strong>{{ live.projects }}</strong>
              <span>模拟项目</span>
            </div>
            <div>
              <strong>{{ live.tasks }}</strong>
              <span>任务</span>
            </div>
            <div>
              <strong>{{ live.milestones }}</strong>
              <span>里程碑</span>
            </div>
            <div>
              <strong>{{ live.risks }}</strong>
              <span>风险</span>
            </div>
            <div>
              <strong>{{ live.issues }}</strong>
              <span>问题</span>
            </div>
            <div>
              <strong>{{ live.meetings }}</strong>
              <span>会议纪要</span>
            </div>
            <div>
              <strong>{{ live.reports }}</strong>
              <span>周报</span>
            </div>
            <div>
              <strong>9</strong>
              <span>功能模块</span>
            </div>
          </div>
          <p class="hero-live__hint">
            数据保存在当前浏览器 localStorage，可在侧边栏底部或右上角账号菜单恢复初始演示数据。
          </p>
        </div>
        <div class="hero-stack">
          <span>Vue 3</span>
          <span>Vite</span>
          <span>Element Plus</span>
          <span>Pinia</span>
          <span>Vue Router</span>
          <span>ECharts</span>
          <span>localStorage</span>
        </div>
      </div>
    </section>

    <!-- 项目背景与目标 -->
    <section class="pf-card section-card about-block">
      <div class="section-head">
        <div>
          <h3 class="section-head__title">项目背景与目标</h3>
          <p class="section-head__sub">
            从真实项目管理中的常见痛点出发，用前端作品集的方式完整呈现一套可交互的解决方案
          </p>
        </div>
      </div>

      <div class="about-two-col">
        <div class="about-prose">
          <h4>为什么做这个项目</h4>
          <p>
            在硬件与软件结合的研发项目中，进度、任务、风险、问题与会议结论往往分散在不同的表格和聊天记录里：项目经理需要反复汇总周报，测试发现的问题缺少闭环跟踪，风险登记后也难以及时反映到项目健康度上。
          </p>
          <p>
            ProjectFlow AI 尝试把「项目 — 任务 — 里程碑 — 风险 — 问题 — 会议 — 周报」放在一条数据链路上：任何一条任务逾期、里程碑延期、高风险或严重问题，都会自动影响所属项目的健康度，并实时反映到项目总览的指标与图表中。
          </p>
          <p>
            同时，项目预留了 AI 助理与后端代理接入位，用于探索如何在保证数据安全与来源透明的前提下，借助大模型减少会议纪要整理、待办提取与周报撰写等重复劳动。
          </p>
        </div>

        <div class="goal-list">
          <article v-for="goal in GOALS" :key="goal.index" class="goal-item">
            <span class="goal-item__index">{{ goal.index }}</span>
            <div>
              <h4>{{ goal.title }}</h4>
              <p>{{ goal.desc }}</p>
            </div>
          </article>
        </div>
      </div>
    </section>

    <!-- 功能架构 -->
    <section id="about-features" class="pf-card section-card about-block">
      <div class="section-head">
        <div>
          <h3 class="section-head__title">功能架构</h3>
          <p class="section-head__sub">
            围绕项目全生命周期划分为九个功能模块，点击任意卡片可直接进入对应页面体验
          </p>
        </div>
        <span class="section-head__badge">9 个业务模块</span>
      </div>

      <div class="module-grid">
        <article
          v-for="module in MODULES"
          :key="module.key"
          class="module-card"
          :class="`tone-${module.tone}`"
          role="button"
          tabindex="0"
          @click="router.push(module.path)"
          @keydown.enter="router.push(module.path)"
        >
          <div class="module-card__top">
            <span class="module-card__icon">
              <component :is="module.icon" />
            </span>
            <span class="module-card__en">{{ module.en }}</span>
          </div>
          <h4>{{ module.name }}</h4>
          <p>{{ module.desc }}</p>
          <div class="module-card__tags">
            <span v-for="tag in module.tags" :key="tag">{{ tag }}</span>
          </div>
          <span class="module-card__link">
            打开模块
            <el-icon><ArrowRight /></el-icon>
          </span>
        </article>
      </div>
    </section>

    <!-- 核心业务流程 -->
    <section class="pf-card section-card about-block">
      <div class="section-head">
        <div>
          <h3 class="section-head__title">核心业务流程</h3>
          <p class="section-head__sub">
            研发交付主流程、问题闭环流程与数据联动规则共同构成平台的业务骨架
          </p>
        </div>
      </div>

      <div class="flow-block">
        <div class="flow-block__label">
          <span>研发交付主流程</span>
          <small>里程碑管理按以下七个阶段组织项目关键节点</small>
        </div>
        <ol class="flow-line">
          <li v-for="(stage, index) in MILESTONE_STAGES" :key="stage">
            <span class="flow-line__num">{{ index + 1 }}</span>
            <strong>{{ stage }}</strong>
          </li>
        </ol>
      </div>

      <div class="flow-block">
        <div class="flow-block__label">
          <span>问题闭环流程</span>
          <small>问题追踪按以下六个环节推进，复测不通过会退回整改中</small>
        </div>
        <ol class="flow-line flow-line--teal">
          <li v-for="(step, index) in ISSUE_FLOW_STEPS" :key="step.key">
            <span class="flow-line__num">{{ index + 1 }}</span>
            <strong>{{ step.label }}</strong>
          </li>
        </ol>
      </div>

      <div class="flow-block flow-block--last">
        <div class="flow-block__label">
          <span>数据联动规则</span>
          <small>同一份数据驱动健康度、总览统计、图表与 AI 周报，避免口径不一致</small>
        </div>
        <div class="linkage">
          <template v-for="(item, index) in LINKAGE_STEPS" :key="item.label">
            <div class="linkage__node">
              <strong>{{ item.label }}</strong>
              <span>{{ item.hint }}</span>
            </div>
            <el-icon v-if="index < LINKAGE_STEPS.length - 1" class="linkage__arrow"><ArrowRight /></el-icon>
          </template>
        </div>
        <div class="rule-grid">
          <div class="rule-item is-risk">
            <strong>风险</strong>
            <p>存在未关闭的严重 / 高风险（严重风险或高风险）→ 项目健康度变为「风险」。</p>
          </div>
          <div class="rule-item is-watch">
            <strong>关注</strong>
            <p>存在未关闭的中风险、逾期任务、延期里程碑或未关闭的严重 / 高级别问题 → 项目进入「关注」。</p>
          </div>
          <div class="rule-item is-healthy">
            <strong>健康</strong>
            <p>以上情况均不满足 → 项目健康度为「健康」，仍建议按周复盘风险与里程碑偏差。</p>
          </div>
        </div>
      </div>
    </section>

    <!-- 技术栈 -->
    <section class="pf-card section-card about-block">
      <div class="section-head">
        <div>
          <h3 class="section-head__title">技术栈</h3>
          <p class="section-head__sub">
            全部为免费开源技术与浏览器原生能力，无付费服务、无第三方云依赖即可本地运行
          </p>
        </div>
      </div>

      <div class="tech-grid">
        <article v-for="tech in TECH_STACK" :key="tech.name" class="tech-card">
          <div class="tech-card__top">
            <strong>{{ tech.name }}</strong>
            <span>{{ tech.role }}</span>
          </div>
          <p>{{ tech.desc }}</p>
        </article>
      </div>
    </section>

    <!-- 实现范围与边界 -->
    <section class="pf-card section-card about-block">
      <div class="section-head">
        <div>
          <h3 class="section-head__title">当前实现范围与边界</h3>
          <p class="section-head__sub">
            如实说明已经完成的能力与作品集的边界，便于面试与评审时快速了解项目深度
          </p>
        </div>
      </div>

      <div class="scope-grid">
        <div class="scope-card is-done">
          <h4>
            <el-icon><CircleCheck /></el-icon>
            已实现能力
          </h4>
          <ul>
            <li v-for="item in IMPLEMENTED" :key="item">{{ item }}</li>
          </ul>
        </div>
        <div class="scope-card is-boundary">
          <h4>
            <el-icon><InfoFilled /></el-icon>
            边界与未包含内容
          </h4>
          <ul>
            <li v-for="item in BOUNDARIES" :key="item">{{ item }}</li>
          </ul>
        </div>
      </div>

      <div class="scope-notes">
        <div class="scope-note">
          <strong>关于 AI 能力</strong>
          <p>
            当前为本地演示模式，AI 助理的五类输出均由前端规则与模板生成，并在结果中标注「本地规则生成 · 未调用大模型」。项目在服务层预留了 <code>VITE_AI_PROXY_URL</code> 与 <code>VITE_AI_MODEL</code> 环境变量：配置后请求会转发至自有后端代理（可由后端调用 DeepSeek 等模型），代理不可用时自动回退到本地规则并标注原因。API Key 只应保存在后端，绝不能写入前端代码。
          </p>
        </div>
        <div class="scope-note">
          <strong>关于模拟数据</strong>
          <p>
            初始内置 7 个模拟项目、20 项任务、20 个里程碑、8 条风险、10 条问题、5 份会议纪要与 3 份周报，涵盖智能烹饪设备、智能家居控制、AI 智能客服与智能硬件测试等项目，演示基准日期为 2026-12-18（周五）。所有数据仅用于功能演示，保存在当前浏览器，可随时在侧边栏底部或账号菜单中恢复初始演示数据。
          </p>
        </div>
      </div>
    </section>

    <!-- 体验指引 -->
    <section class="pf-card section-card about-block">
      <div class="section-head">
        <div>
          <h3 class="section-head__title">推荐体验路径</h3>
          <p class="section-head__sub">约 5 分钟即可完整体验从项目维护、风险闭环到 AI 生成周报的全流程</p>
        </div>
      </div>

      <ol class="guide-list">
        <li v-for="(step, index) in GUIDE_STEPS" :key="step.title">
          <span class="guide-list__num">{{ index + 1 }}</span>
          <div>
            <h4>{{ step.title }}</h4>
            <p>{{ step.desc }}</p>
          </div>
        </li>
      </ol>

      <div class="about-cta">
        <div>
          <strong>准备好体验了吗？</strong>
          <p>所有修改实时保存在当前浏览器，可放心操作，并随时一键恢复初始演示数据。</p>
        </div>
        <div class="about-cta__actions">
          <el-button @click="router.push('/ai-assistant')">
            <el-icon><MagicStick /></el-icon>
            AI 助理
          </el-button>
          <el-button type="primary" @click="router.push('/')">
            进入项目总览
            <el-icon class="el-icon-right"><ArrowRight /></el-icon>
          </el-button>
        </div>
      </div>
    </section>

    <footer class="about-footer">
      <p>
        <strong>声明：</strong>ProjectFlow AI 为个人独立开发的求职作品集演示项目，与任何真实企业、产品、客户或业务数据无关。页面中的「星云智能科技」及全部人员、项目、风险、问题、会议与周报内容均为虚构模拟数据，不代表真实研发进度或经营情况。
      </p>
      <p class="about-footer__meta">
        ProjectFlow AI · 智能项目管理与 AI 协同平台 · 前端作品集 · 版本 0.1.0 · 数据仅保存在当前浏览器
      </p>
    </footer>
  </div>
</template>

<style scoped>
.about-block {
  margin-bottom: 14px;
}

.section-head__badge {
  display: inline-flex;
  align-items: center;
  height: 24px;
  padding: 0 9px;
  border-radius: 999px;
  background: var(--pf-primary-soft);
  color: var(--pf-primary-700);
  font-size: 11.5px;
  font-weight: 700;
  white-space: nowrap;
  flex: none;
}

/* Hero */
.about-hero {
  display: grid;
  grid-template-columns: minmax(0, 1.25fr) minmax(0, 0.75fr);
  gap: 22px;
  padding: 24px 24px 22px;
  margin-bottom: 14px;
  background:
    radial-gradient(520px 220px at 0% 0%, rgba(47, 107, 255, 0.09), transparent 70%),
    radial-gradient(420px 200px at 100% 100%, rgba(122, 90, 248, 0.08), transparent 70%),
    #ffffff;
}

.about-hero__brand {
  display: flex;
  align-items: center;
  gap: 12px;
}

.about-hero__brand h2 {
  font-size: 26px;
  font-weight: 700;
  line-height: 1.2;
  letter-spacing: -0.025em;
  color: var(--pf-ink);
}

.about-hero__brand p {
  margin-top: 3px;
  font-size: 13px;
  font-weight: 500;
  color: var(--pf-muted);
}

.about-hero__badges {
  display: flex;
  flex-wrap: wrap;
  gap: 7px;
  margin-top: 15px;
}

.about-badge {
  display: inline-flex;
  align-items: center;
  height: 24px;
  padding: 0 9px;
  border-radius: 999px;
  background: #f2f4f9;
  color: var(--pf-ink-2);
  font-size: 11.5px;
  font-weight: 600;
  white-space: nowrap;
}

.about-badge.is-primary {
  background: var(--pf-primary-soft);
  color: var(--pf-primary-700);
}

.about-hero__desc {
  margin-top: 14px;
  font-size: 13.5px;
  line-height: 1.85;
  color: var(--pf-ink-2);
}

.about-hero__actions {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
  margin-top: 17px;
}

.about-hero__actions .el-button + .el-button {
  margin-left: 0;
}

.about-hero__actions .el-icon {
  margin-right: 4px;
}

.about-link-btn {
  padding: 0;
  border: 0;
  background: transparent;
  color: var(--pf-faint);
  font-size: 12px;
  cursor: default;
}

.hero-live {
  padding: 15px 16px 14px;
  border-radius: 16px;
  border: 1px solid #e6edfb;
  background: rgba(255, 255, 255, 0.82);
  backdrop-filter: blur(4px);
}

.hero-live__label {
  font-size: 11.5px;
  font-weight: 700;
  letter-spacing: 0.02em;
  color: var(--pf-primary-700);
}

.hero-live__grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 10px 8px;
  margin-top: 11px;
}

.hero-live__grid div {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.hero-live__grid strong {
  font-family: 'Inter', var(--pf-font);
  font-size: 23px;
  font-weight: 700;
  line-height: 1.1;
  letter-spacing: -0.02em;
  color: var(--pf-ink);
}

.hero-live__grid span {
  font-size: 11px;
  color: var(--pf-muted);
  white-space: nowrap;
}

.hero-live__hint {
  margin-top: 12px;
  padding-top: 10px;
  border-top: 1px dashed #dfe7f5;
  font-size: 11.5px;
  line-height: 1.65;
  color: var(--pf-muted);
}

.hero-stack {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-top: 12px;
}

.hero-stack span {
  display: inline-flex;
  align-items: center;
  height: 24px;
  padding: 0 9px;
  border-radius: 8px;
  background: #ffffff;
  border: 1px solid var(--pf-line);
  color: var(--pf-ink-2);
  font-family: 'Inter', var(--pf-font);
  font-size: 11px;
  font-weight: 600;
  white-space: nowrap;
}

/* 背景与目标 */
.about-two-col {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1.05fr);
  gap: 22px;
}

.about-prose h4 {
  margin-bottom: 8px;
  font-size: 14px;
  font-weight: 700;
  color: var(--pf-ink);
}

.about-prose p {
  margin-top: 8px;
  font-size: 13px;
  line-height: 1.85;
  color: var(--pf-ink-2);
}

.goal-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.goal-item {
  display: flex;
  align-items: flex-start;
  gap: 12px;
  padding: 13px 14px;
  border-radius: 14px;
  border: 1px solid var(--pf-line-soft);
  background: #fafbfd;
}

.goal-item__index {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 32px;
  height: 32px;
  border-radius: 10px;
  background: var(--pf-primary-soft);
  color: var(--pf-primary-700);
  font-family: 'Inter', var(--pf-font);
  font-size: 12px;
  font-weight: 700;
  flex: none;
}

.goal-item h4 {
  font-size: 13.5px;
  font-weight: 700;
  color: var(--pf-ink);
}

.goal-item p {
  margin-top: 3px;
  font-size: 12.5px;
  line-height: 1.7;
  color: var(--pf-muted);
}

/* 功能架构 */
.module-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 12px;
}

.module-card {
  position: relative;
  display: flex;
  flex-direction: column;
  min-width: 0;
  padding: 15px 15px 13px;
  border: 1px solid var(--pf-line);
  border-radius: 15px;
  background: #ffffff;
  cursor: pointer;
  transition:
    border-color 0.18s ease,
    box-shadow 0.18s ease,
    transform 0.18s ease;
}

.module-card:hover {
  border-color: #c9d8f5;
  box-shadow: 0 10px 24px rgba(31, 61, 130, 0.08);
  transform: translateY(-2px);
}

.module-card:focus-visible {
  outline: 2px solid var(--pf-primary);
  outline-offset: 2px;
}

.module-card__top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.module-card__icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 34px;
  height: 34px;
  border-radius: 11px;
  background: #eef3ff;
  color: #2458e6;
  font-size: 17px;
  flex: none;
}

.module-card__icon svg {
  width: 18px;
  height: 18px;
}

.module-card.tone-violet .module-card__icon {
  background: #f0ecff;
  color: #6d4de0;
}

.module-card.tone-teal .module-card__icon {
  background: #e6f7f5;
  color: #0b8a83;
}

.module-card.tone-rose .module-card__icon {
  background: #feefef;
  color: #d6383e;
}

.module-card.tone-amber .module-card__icon {
  background: #fff4e3;
  color: #b86a00;
}

.module-card.tone-green .module-card__icon {
  background: #e8f8f1;
  color: #0b8a5a;
}

.module-card__en {
  font-family: 'Inter', var(--pf-font);
  font-size: 10.5px;
  font-weight: 700;
  letter-spacing: 0.05em;
  text-transform: uppercase;
  color: var(--pf-faint);
  white-space: nowrap;
}

.module-card h4 {
  margin-top: 10px;
  font-size: 14.5px;
  font-weight: 700;
  color: var(--pf-ink);
}

.module-card > p {
  flex: 1;
  margin-top: 5px;
  font-size: 12.3px;
  line-height: 1.7;
  color: var(--pf-muted);
}

.module-card__tags {
  display: flex;
  flex-wrap: wrap;
  gap: 5px;
  margin-top: 10px;
}

.module-card__tags span {
  display: inline-flex;
  align-items: center;
  height: 21px;
  padding: 0 7px;
  border-radius: 6px;
  background: #f3f5fa;
  color: var(--pf-muted);
  font-size: 10.8px;
  font-weight: 600;
  white-space: nowrap;
}

.module-card__link {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  margin-top: 12px;
  padding-top: 10px;
  border-top: 1px solid var(--pf-line-soft);
  color: var(--pf-primary);
  font-size: 12px;
  font-weight: 600;
}

.module-card__link .el-icon {
  font-size: 12px;
  transition: transform 0.18s ease;
}

.module-card:hover .module-card__link .el-icon {
  transform: translateX(2px);
}

/* 核心流程 */
.flow-block {
  padding: 14px 15px;
  margin-top: 10px;
  border-radius: 15px;
  border: 1px solid var(--pf-line-soft);
  background: #fafbfd;
}

.flow-block:first-of-type {
  margin-top: 0;
}

.flow-block__label {
  display: flex;
  align-items: baseline;
  flex-wrap: wrap;
  gap: 4px 10px;
  margin-bottom: 11px;
}

.flow-block__label span {
  font-size: 13.5px;
  font-weight: 700;
  color: var(--pf-ink);
}

.flow-block__label small {
  font-size: 11.5px;
  color: var(--pf-muted);
}

.flow-line {
  display: flex;
  align-items: stretch;
  flex-wrap: wrap;
  gap: 8px;
  list-style: none;
}

.flow-line li {
  position: relative;
  display: flex;
  flex: 1 1 110px;
  align-items: center;
  gap: 7px;
  min-width: 0;
  padding: 9px 11px;
  border-radius: 11px;
  border: 1px solid #e3eaf9;
  background: #ffffff;
}

.flow-line li:not(:last-child)::after {
  content: '';
  position: absolute;
  top: 50%;
  right: -8px;
  width: 8px;
  height: 2px;
  background: #c9d8f5;
  transform: translateY(-50%);
}

.flow-line--teal li {
  border-color: #d5ece8;
}

.flow-line--teal li:not(:last-child)::after {
  background: #a7dcd6;
}

.flow-line__num {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 21px;
  height: 21px;
  border-radius: 7px;
  background: var(--pf-primary-soft);
  color: var(--pf-primary-700);
  font-family: 'Inter', var(--pf-font);
  font-size: 10.5px;
  font-weight: 700;
  flex: none;
}

.flow-line--teal .flow-line__num {
  background: #e6f7f5;
  color: #0b7a75;
}

.flow-line strong {
  font-size: 12.5px;
  font-weight: 600;
  color: var(--pf-ink-2);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.linkage {
  display: flex;
  align-items: stretch;
  flex-wrap: wrap;
  gap: 8px;
}

.linkage__node {
  display: flex;
  flex: 1 1 150px;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
  padding: 10px 12px;
  border-radius: 12px;
  border: 1px solid #e3eaf9;
  background: #ffffff;
}

.linkage__node strong {
  font-size: 12.5px;
  font-weight: 700;
  line-height: 1.45;
  color: var(--pf-ink);
}

.linkage__node span {
  font-size: 11px;
  color: var(--pf-muted);
}

.linkage__arrow {
  align-self: center;
  font-size: 14px;
  color: #a7b6cf;
  flex: none;
}

.rule-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 9px;
  margin-top: 11px;
}

.rule-item {
  padding: 10px 12px;
  border-radius: 12px;
  border: 1px solid var(--pf-line-soft);
  background: #ffffff;
}

.rule-item strong {
  display: inline-flex;
  align-items: center;
  height: 22px;
  padding: 0 8px;
  border-radius: 6px;
  font-size: 11.5px;
  font-weight: 700;
}

.rule-item.is-risk strong {
  background: #feefef;
  color: #c8323a;
}

.rule-item.is-watch strong {
  background: #fff4e3;
  color: #b86a00;
}

.rule-item.is-healthy strong {
  background: #e8f8f1;
  color: #0b8a5a;
}

.rule-item p {
  margin-top: 7px;
  font-size: 12px;
  line-height: 1.7;
  color: var(--pf-muted);
}

/* 技术栈 */
.tech-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 11px;
}

.tech-card {
  padding: 13px 14px;
  border-radius: 13px;
  border: 1px solid var(--pf-line-soft);
  background: #fafbfd;
}

.tech-card__top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.tech-card__top strong {
  font-family: 'Inter', var(--pf-font);
  font-size: 13.5px;
  font-weight: 700;
  color: var(--pf-ink);
}

.tech-card__top span {
  display: inline-flex;
  align-items: center;
  height: 21px;
  padding: 0 7px;
  border-radius: 6px;
  background: #eef3ff;
  color: var(--pf-primary-700);
  font-size: 10.8px;
  font-weight: 600;
  white-space: nowrap;
  flex: none;
}

.tech-card p {
  margin-top: 6px;
  font-size: 12.2px;
  line-height: 1.7;
  color: var(--pf-muted);
}

/* 实现范围 */
.scope-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;
}

.scope-card {
  padding: 15px 16px;
  border-radius: 15px;
  border: 1px solid var(--pf-line-soft);
  background: #fafbfd;
}

.scope-card h4 {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 13.5px;
  font-weight: 700;
  color: var(--pf-ink);
}

.scope-card.is-done h4 .el-icon {
  color: #0b8a5a;
}

.scope-card.is-boundary h4 .el-icon {
  color: #b86a00;
}

.scope-card ul {
  display: flex;
  flex-direction: column;
  gap: 7px;
  margin-top: 10px;
  list-style: none;
}

.scope-card li {
  position: relative;
  padding-left: 14px;
  font-size: 12.5px;
  line-height: 1.75;
  color: var(--pf-ink-2);
}

.scope-card li::before {
  content: '';
  position: absolute;
  top: 9px;
  left: 2px;
  width: 5px;
  height: 5px;
  border-radius: 50%;
  background: #12a56b;
}

.scope-card.is-boundary li::before {
  background: #e58a00;
}

.scope-notes {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;
  margin-top: 12px;
}

.scope-note {
  padding: 14px 15px;
  border-radius: 14px;
  border: 1px solid #e2ebfb;
  background: #f6f9ff;
}

.scope-note:last-child {
  border-color: #e6ecf5;
  background: #fafbfd;
}

.scope-note strong {
  font-size: 13px;
  font-weight: 700;
  color: var(--pf-ink);
}

.scope-note p {
  margin-top: 6px;
  font-size: 12.3px;
  line-height: 1.8;
  color: var(--pf-ink-2);
}

.scope-note code {
  padding: 1px 5px;
  border-radius: 5px;
  background: #eaf0ff;
  color: #2b4c9a;
  font-family: 'Inter', Consolas, monospace;
  font-size: 11.5px;
}

/* 体验指引 */
.guide-list {
  display: grid;
  grid-template-columns: repeat(5, minmax(0, 1fr));
  gap: 10px;
  list-style: none;
}

.guide-list li {
  display: flex;
  flex-direction: column;
  gap: 9px;
  padding: 13px 13px 12px;
  border-radius: 14px;
  border: 1px solid var(--pf-line-soft);
  background: #fafbfd;
}

.guide-list__num {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 26px;
  height: 26px;
  border-radius: 9px;
  background: var(--pf-primary);
  color: #ffffff;
  font-family: 'Inter', var(--pf-font);
  font-size: 12px;
  font-weight: 700;
}

.guide-list h4 {
  font-size: 13px;
  font-weight: 700;
  line-height: 1.45;
  color: var(--pf-ink);
}

.guide-list p {
  margin-top: 4px;
  font-size: 12px;
  line-height: 1.7;
  color: var(--pf-muted);
}

.about-cta {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 12px 18px;
  margin-top: 16px;
  padding: 16px 18px;
  border-radius: 16px;
  background:
    radial-gradient(360px 140px at 100% 0%, rgba(122, 90, 248, 0.14), transparent 70%),
    linear-gradient(135deg, #f2f6ff, #f7f4ff);
  border: 1px solid #dfe5fb;
}

.about-cta strong {
  font-size: 14.5px;
  font-weight: 700;
  color: var(--pf-ink);
}

.about-cta p {
  margin-top: 3px;
  font-size: 12.5px;
  line-height: 1.65;
  color: var(--pf-muted);
}

.about-cta__actions {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
  flex: none;
}

.about-cta__actions .el-button + .el-button {
  margin-left: 0;
}

.about-cta__actions .el-icon {
  margin-right: 4px;
}

.about-cta__actions .el-icon-right {
  margin-right: 0;
  margin-left: 4px;
}

.about-footer {
  padding: 6px 4px 12px;
  text-align: center;
}

.about-footer p {
  max-width: 920px;
  margin: 0 auto;
  font-size: 12px;
  line-height: 1.8;
  color: var(--pf-muted);
}

.about-footer strong {
  color: var(--pf-ink-2);
}

.about-footer__meta {
  margin-top: 6px !important;
  font-size: 11.5px !important;
  color: var(--pf-faint) !important;
}

@media (max-width: 1320px) {
  .about-hero {
    grid-template-columns: minmax(0, 1fr);
  }

  .guide-list {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }
}

@media (max-width: 1080px) {
  .module-grid,
  .tech-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .about-two-col,
  .scope-grid,
  .scope-notes {
    grid-template-columns: minmax(0, 1fr);
  }

  .rule-grid {
    grid-template-columns: minmax(0, 1fr);
  }
}

@media (max-width: 760px) {
  .module-grid,
  .tech-grid,
  .guide-list {
    grid-template-columns: minmax(0, 1fr);
  }

  .hero-live__grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}
</style>
