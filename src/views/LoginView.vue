<script setup>
import { ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import {
  ArrowRight,
  CircleCheck,
  Connection,
  DataAnalysis,
  MagicStick,
  Monitor,
} from '@element-plus/icons-vue'
import BrandMark from '@/components/BrandMark.vue'
import { CURRENT_USER, DEMO_DATE_TEXT } from '@/data/mock'
import { loginDemo } from '@/utils/auth'

const route = useRoute()
const router = useRouter()
const loading = ref(false)

const HIGHLIGHTS = [
  {
    icon: DataAnalysis,
    title: '项目全生命周期数据联动',
    desc: '项目、任务、里程碑、风险、问题、会议与周报相互关联，首页指标自动汇总。',
  },
  {
    icon: MagicStick,
    title: 'AI 助理辅助日常办公',
    desc: '本地规则生成会议纪要、待办提取、周报初稿、风险建议与项目总结，并明确标注生成方式。',
  },
  {
    icon: Connection,
    title: '可恢复的本地演示数据',
    desc: '所有操作结果保存在浏览器 localStorage 中，刷新后仍保留，也可一键恢复初始演示数据。',
  },
]

function handleLogin() {
  if (loading.value) return
  loading.value = true
  window.setTimeout(() => {
    loginDemo()
    loading.value = false
    const redirect = typeof route.query.redirect === 'string' ? route.query.redirect : ''
    const target = redirect && redirect.startsWith('/') && !redirect.startsWith('/login') ? redirect : '/'
    router.replace(target)
    ElMessage({ type: 'success', message: '已使用演示账号进入工作台', duration: 2200 })
  }, 360)
}
</script>

<template>
  <div class="login-page">
    <section class="login-hero">
      <div class="login-hero__grid" aria-hidden="true"></div>
      <div class="login-hero__glow login-hero__glow--one" aria-hidden="true"></div>
      <div class="login-hero__glow login-hero__glow--two" aria-hidden="true"></div>

      <div class="login-hero__inner">
        <div class="login-brand">
          <BrandMark :size="40" />
          <div class="login-brand__text">
            <strong>ProjectFlow <em>AI</em></strong>
            <span>智能项目管理与 AI 协同平台</span>
          </div>
        </div>

        <div class="login-hero__copy">
          <span class="login-hero__eyebrow">
            <i></i>
            面向智能硬件企业的项目管理演示系统
          </span>
          <h1>让研发项目<br />按节奏推进</h1>
          <p>
            从立项到交付，把项目进度、任务协作、里程碑门禁、风险与问题闭环、
            会议行动项和周报汇总放进同一套工作流。
          </p>
        </div>

        <ul class="login-highlights">
          <li v-for="item in HIGHLIGHTS" :key="item.title">
            <span class="login-highlights__icon">
              <el-icon><component :is="item.icon" /></el-icon>
            </span>
            <div>
              <strong>{{ item.title }}</strong>
              <p>{{ item.desc }}</p>
            </div>
          </li>
        </ul>

        <div class="login-hero__foot">
          <div class="login-chip">
            <span>9</span>
            大业务模块
          </div>
          <div class="login-chip">
            <span>100%</span>
            前端本地演示
          </div>
          <div class="login-chip">
            <span>Vue 3</span>
            + Pinia + Element Plus
          </div>
        </div>
      </div>
    </section>

    <section class="login-panel">
      <div class="login-card">
        <div class="login-card__head">
          <span class="login-card__icon">
            <BrandMark :size="26" />
          </span>
          <div>
            <p class="login-card__eyebrow">DEMO ACCESS</p>
            <h2>演示登录</h2>
            <p class="login-card__desc">无需注册和密码，使用演示账号一键进入工作台。</p>
          </div>
        </div>

        <div class="login-account">
          <span class="login-account__avatar">{{ CURRENT_USER.initials }}</span>
          <div class="login-account__body">
            <div class="login-account__name">
              <strong>{{ CURRENT_USER.name }}</strong>
              <span>{{ CURRENT_USER.role }}</span>
            </div>
            <p>{{ CURRENT_USER.workspace }} · {{ CURRENT_USER.department }}</p>
          </div>
          <span class="login-account__badge">演示账号</span>
        </div>

        <el-button type="primary" class="login-submit" :loading="loading" @click="handleLogin">
          <template v-if="!loading">
            进入演示工作台
            <el-icon class="login-submit__arrow"><ArrowRight /></el-icon>
          </template>
          <template v-else>正在进入演示工作台…</template>
        </el-button>

        <ul class="login-notes">
          <li>
            <el-icon><CircleCheck /></el-icon>
            <span>所有企业、项目、人员与业务数据均为虚构的模拟演示数据。</span>
          </li>
          <li>
            <el-icon><CircleCheck /></el-icon>
            <span>你的操作仅保存在当前浏览器 localStorage，不会上传到任何服务器。</span>
          </li>
          <li>
            <el-icon><CircleCheck /></el-icon>
            <span>不需要真实账号、密码或手机号，也不包含任何付费功能。</span>
          </li>
        </ul>

        <div class="login-stack">
          <span>Vue 3</span>
          <span>Vite</span>
          <span>Pinia</span>
          <span>Vue Router</span>
          <span>Element Plus</span>
          <span>ECharts</span>
        </div>

        <p class="login-card__foot">
          <el-icon><Monitor /></el-icon>
          {{ DEMO_DATE_TEXT }} · 建议使用电脑浏览器访问
        </p>
      </div>

      <p class="login-disclaimer">
        ProjectFlow AI 是个人求职作品集模拟演示项目，不代表任何真实企业、产品或项目经历。
      </p>
    </section>
  </div>
</template>

<style scoped>
.login-page {
  display: grid;
  grid-template-columns: minmax(0, 1.12fr) minmax(460px, 0.88fr);
  min-height: 100vh;
  background: #f4f6fb;
}

/* ============ 左侧品牌区 ============ */
.login-hero {
  position: relative;
  display: flex;
  min-height: 100vh;
  padding: 46px 56px 42px;
  overflow: hidden;
  color: #ffffff;
  background:
    radial-gradient(560px 420px at 12% 4%, rgba(70, 132, 255, 0.3), transparent 64%),
    radial-gradient(520px 400px at 96% 92%, rgba(38, 175, 196, 0.16), transparent 68%),
    linear-gradient(155deg, #0c1830 0%, #10244a 52%, #143372 100%);
}

.login-hero__grid {
  position: absolute;
  inset: 0;
  background-image:
    linear-gradient(rgba(255, 255, 255, 0.04) 1px, transparent 1px),
    linear-gradient(90deg, rgba(255, 255, 255, 0.04) 1px, transparent 1px);
  background-size: 42px 42px;
  mask-image: linear-gradient(180deg, rgba(0, 0, 0, 0.9), transparent 78%);
  pointer-events: none;
}

.login-hero__glow {
  position: absolute;
  border-radius: 50%;
  pointer-events: none;
}

.login-hero__glow--one {
  top: -160px;
  right: -80px;
  width: 460px;
  height: 460px;
  background: radial-gradient(circle, rgba(100, 156, 255, 0.26) 0%, transparent 66%);
}

.login-hero__glow--two {
  bottom: -160px;
  left: 18%;
  width: 380px;
  height: 380px;
  border: 1px dashed rgba(150, 186, 255, 0.16);
}

.login-hero__inner {
  position: relative;
  z-index: 1;
  display: flex;
  flex: 1;
  flex-direction: column;
  width: 100%;
  max-width: 640px;
  margin: 0 auto;
}

.login-brand {
  display: flex;
  align-items: center;
  gap: 11px;
}

.login-brand__text {
  display: flex;
  flex-direction: column;
  line-height: 1.3;
}

.login-brand__text strong {
  font-family: 'Inter', var(--pf-font);
  font-size: 19px;
  font-weight: 700;
  letter-spacing: -0.02em;
  color: #ffffff;
}

.login-brand__text em {
  margin-left: 3px;
  padding: 1px 5px;
  border-radius: 5px;
  background: rgba(92, 148, 255, 0.22);
  border: 1px solid rgba(130, 176, 255, 0.3);
  color: #a9cdff;
  font-size: 10px;
  font-style: normal;
  font-weight: 800;
  vertical-align: 2px;
}

.login-brand__text span {
  margin-top: 2px;
  font-size: 11px;
  letter-spacing: 0.05em;
  color: #8fa5c8;
}

.login-hero__copy {
  margin-top: clamp(48px, 9vh, 96px);
}

.login-hero__eyebrow {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  height: 30px;
  padding: 0 12px;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.07);
  border: 1px solid rgba(160, 192, 255, 0.22);
  color: #c8dcff;
  font-size: 12px;
  font-weight: 600;
  letter-spacing: 0.02em;
}

.login-hero__eyebrow i {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: #6ea8ff;
  box-shadow: 0 0 0 4px rgba(110, 168, 255, 0.18);
}

.login-hero__copy h1 {
  margin-top: 20px;
  font-size: clamp(38px, 4.2vw, 56px);
  font-weight: 800;
  line-height: 1.18;
  letter-spacing: -0.035em;
  color: #ffffff;
}

.login-hero__copy p {
  max-width: 520px;
  margin-top: 18px;
  font-size: 15px;
  line-height: 1.85;
  color: #b9cbe6;
}

.login-highlights {
  display: flex;
  flex-direction: column;
  gap: 14px;
  margin-top: clamp(30px, 5vh, 48px);
}

.login-highlights li {
  display: flex;
  align-items: flex-start;
  gap: 12px;
  padding: 13px 15px;
  border-radius: 14px;
  background: rgba(255, 255, 255, 0.055);
  border: 1px solid rgba(255, 255, 255, 0.085);
  backdrop-filter: blur(4px);
}

.login-highlights__icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 34px;
  height: 34px;
  border-radius: 10px;
  background: rgba(100, 150, 255, 0.2);
  color: #a8c8ff;
  font-size: 17px;
  flex: none;
}

.login-highlights strong {
  display: block;
  font-size: 13.5px;
  font-weight: 600;
  color: #f0f5ff;
  line-height: 1.5;
}

.login-highlights p {
  margin-top: 3px;
  font-size: 12.5px;
  line-height: 1.65;
  color: #9fb4d2;
}

.login-hero__foot {
  display: flex;
  flex-wrap: wrap;
  gap: 9px;
  margin-top: auto;
  padding-top: 28px;
}

.login-chip {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 30px;
  padding: 0 11px;
  border-radius: 9px;
  background: rgba(7, 17, 38, 0.36);
  border: 1px solid rgba(255, 255, 255, 0.09);
  color: #9fb4d2;
  font-size: 11.5px;
  white-space: nowrap;
}

.login-chip span {
  font-family: 'Inter', var(--pf-font);
  font-size: 12px;
  font-weight: 700;
  color: #dbe8ff;
}

/* ============ 右侧登录区 ============ */
.login-panel {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  min-height: 100vh;
  padding: 40px 44px;
  background:
    radial-gradient(520px 300px at 100% 0%, rgba(47, 107, 255, 0.07), transparent 70%),
    #f4f6fb;
}

.login-card {
  width: 100%;
  max-width: 420px;
  padding: 30px 28px 24px;
  border-radius: 22px;
  background: #ffffff;
  border: 1px solid rgba(226, 232, 241, 0.9);
  box-shadow:
    0 1px 2px rgba(16, 24, 40, 0.03),
    0 22px 54px rgba(23, 43, 88, 0.1);
}

.login-card__head {
  display: flex;
  align-items: flex-start;
  gap: 12px;
}

.login-card__icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 42px;
  height: 42px;
  border-radius: 12px;
  background: #f2f6ff;
  border: 1px solid #e0e9ff;
  flex: none;
}

.login-card__eyebrow {
  font-family: 'Inter', var(--pf-font);
  font-size: 10px;
  font-weight: 700;
  letter-spacing: 0.14em;
  color: var(--pf-primary);
}

.login-card h2 {
  margin-top: 3px;
  font-size: 23px;
  font-weight: 700;
  line-height: 1.3;
  letter-spacing: -0.02em;
  color: var(--pf-ink);
}

.login-card__desc {
  margin-top: 5px;
  font-size: 13px;
  line-height: 1.6;
  color: var(--pf-muted);
}

.login-account {
  display: flex;
  align-items: center;
  gap: 11px;
  margin-top: 22px;
  padding: 13px 14px;
  border-radius: 14px;
  background: #f8faff;
  border: 1px solid #e5ecfa;
}

.login-account__avatar {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 40px;
  height: 40px;
  border-radius: 50%;
  background: linear-gradient(145deg, #e9f0ff, #cfdcff);
  border: 1px solid #c7d7ff;
  color: #2250b8;
  font-size: 14px;
  font-weight: 700;
  flex: none;
}

.login-account__body {
  flex: 1;
  min-width: 0;
}

.login-account__name {
  display: flex;
  align-items: center;
  gap: 7px;
}

.login-account__name strong {
  font-size: 14px;
  font-weight: 700;
  color: var(--pf-ink);
}

.login-account__name span {
  display: inline-flex;
  align-items: center;
  height: 20px;
  padding: 0 6px;
  border-radius: 6px;
  background: #e8efff;
  color: #2259e6;
  font-size: 10.5px;
  font-weight: 600;
  white-space: nowrap;
}

.login-account__body p {
  margin-top: 3px;
  font-size: 11.5px;
  color: var(--pf-muted);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.login-account__badge {
  display: inline-flex;
  align-items: center;
  height: 22px;
  padding: 0 7px;
  border-radius: 6px;
  background: #fff4e3;
  color: #b86a00;
  font-size: 10.5px;
  font-weight: 700;
  white-space: nowrap;
  flex: none;
}

.login-submit {
  display: flex;
  width: 100%;
  height: 44px !important;
  margin-top: 18px;
  border-radius: 12px;
  font-size: 14px;
  font-weight: 600;
}

.login-submit__arrow {
  margin-left: 6px;
  font-size: 13px;
}

.login-notes {
  display: flex;
  flex-direction: column;
  gap: 9px;
  margin-top: 20px;
  padding-top: 18px;
  border-top: 1px solid var(--pf-line-soft);
}

.login-notes li {
  display: flex;
  align-items: flex-start;
  gap: 7px;
  font-size: 12px;
  line-height: 1.6;
  color: var(--pf-muted);
}

.login-notes .el-icon {
  margin-top: 3px;
  font-size: 13px;
  color: #12a56b;
  flex: none;
}

.login-stack {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-top: 16px;
}

.login-stack span {
  display: inline-flex;
  align-items: center;
  height: 23px;
  padding: 0 8px;
  border-radius: 7px;
  background: #f2f4f8;
  color: #5f6c82;
  font-family: 'Inter', var(--pf-font);
  font-size: 11px;
  font-weight: 600;
  white-space: nowrap;
}

.login-card__foot {
  display: flex;
  align-items: center;
  gap: 5px;
  margin-top: 16px;
  font-size: 11.5px;
  color: var(--pf-faint);
}

.login-disclaimer {
  max-width: 420px;
  margin-top: 18px;
  font-size: 11.5px;
  line-height: 1.65;
  text-align: center;
  color: var(--pf-faint);
}

@media (max-width: 1100px) {
  .login-hero {
    padding: 36px 36px 32px;
  }

  .login-panel {
    padding: 32px 28px;
  }
}

@media (max-height: 780px) {
  .login-highlights li:nth-child(3) {
    display: none;
  }

  .login-hero__copy {
    margin-top: 40px;
  }
}

@media (max-width: 900px) {
  .login-page {
    grid-template-columns: minmax(0, 1fr);
  }

  .login-hero {
    min-height: auto;
    padding: 28px 24px;
  }

  .login-hero__copy {
    margin-top: 28px;
  }

  .login-hero__copy h1 {
    font-size: 34px;
  }

  .login-highlights,
  .login-hero__foot {
    display: none;
  }

  .login-panel {
    min-height: auto;
    padding: 28px 20px 36px;
  }
}
</style>
