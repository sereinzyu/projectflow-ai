<script setup>
import { computed, ref, watch } from 'vue'
import { Close, CopyDocument, DocumentAdd } from '@element-plus/icons-vue'
import { CURRENT_USER, DEMO_WEEK_LABEL } from '@/data/mock'
import { useProjectStore } from '@/stores/projectStore'
import { copyText, formatDateTime } from '@/utils/format'
import SparkleIcon from './SparkleIcon.vue'

const props = defineProps({
  modelValue: { type: Boolean, default: false },
})
const emit = defineEmits(['update:modelValue', 'saved'])

const store = useProjectStore()
const saved = ref(false)

const visible = computed({
  get: () => props.modelValue,
  set: (value) => emit('update:modelValue', value),
})

const draft = computed(() => store.buildReportDraft({ weekLabel: DEMO_WEEK_LABEL }))

const overview = computed(() => {
  const o = store.overview
  return `本周期共跟踪 ${o.totalProjects} 个项目（进行中 ${o.activeProjects}、规划中 ${o.planningProjects}、已完成 ${o.completedProjects}），任务完成率 ${o.completionRate}%（已完成 ${o.completedTasks} / ${o.totalTasks} 项），逾期任务 ${o.overdueTasks} 项；未关闭风险 ${o.openRisks} 条，其中高风险 ${o.highRisks} 条，未关闭问题 ${o.openIssues} 条。`
})

const sections = computed(() => [
  { key: 'progress', title: '项目进展总结', tone: 'blue', content: draft.value.sections.progress },
  { key: 'completed', title: '本周完成任务', tone: 'green', content: draft.value.sections.completed },
  { key: 'nextPlan', title: '下周工作计划', tone: 'blue', content: draft.value.sections.nextPlan },
  { key: 'risks', title: '当前风险与问题', tone: 'red', content: draft.value.sections.risks },
  { key: 'coordination', title: '需要协调的事项', tone: 'amber', content: draft.value.sections.coordination },
])

watch(
  () => props.modelValue,
  (open) => {
    if (open) saved.value = false
  },
)

async function handleCopy() {
  const success = await copyText(draft.value.text)
  if (success) {
    ElMessage({ type: 'success', message: '周报初稿已复制到剪贴板', duration: 2000 })
  } else {
    ElMessage({ type: 'warning', message: '当前浏览器不支持自动复制，请手动选择文本复制', duration: 2600 })
  }
}

function handleSave() {
  if (saved.value) return
  const report = store.addReport({
    title: draft.value.title,
    projectId: null,
    weekLabel: draft.value.weekLabel,
    author: CURRENT_USER.name,
    generatedAt: formatDateTime(),
    ...draft.value.sections,
  })
  saved.value = true
  emit('saved', report)
  ElMessage({ type: 'success', message: '周报初稿已保存到周报中心，可继续编辑', duration: 2600 })
}
</script>

<template>
  <el-dialog v-model="visible" width="700px" top="5vh" append-to-body>
    <template #header>
      <div class="report-head">
        <span class="report-head__icon">
          <SparkleIcon />
        </span>
        <div>
          <h3 class="report-head__title">周报初稿预览</h3>
          <p class="report-head__desc">根据当前项目、任务、风险与问题数据由本地规则自动汇总</p>
        </div>
        <span class="report-head__badge">本地规则生成</span>
      </div>
    </template>

    <article class="report-paper">
      <div class="report-paper__top">
        <div>
          <p class="report-paper__eyebrow">WEEKLY PROJECT REPORT</p>
          <h4>{{ draft.title }}</h4>
        </div>
        <span class="report-paper__stamp">DRAFT</span>
      </div>
      <div class="report-paper__meta">
        <span>周期：{{ draft.weekLabel }}</span>
        <span>范围：星云智能科技 · 全部项目</span>
        <span>生成方式：本地规则 · 未调用大模型</span>
      </div>

      <section class="report-overview">
        <span class="report-overview__label">整体概览</span>
        <p>{{ overview }}</p>
      </section>

      <section v-for="section in sections" :key="section.key" class="report-section">
        <h5>
          <i :class="`tone-${section.tone}`"></i>
          {{ section.title }}
        </h5>
        <div class="report-section__content">{{ section.content }}</div>
      </section>

      <p class="report-paper__foot">
        注：本内容由前端规则模板根据当前演示数据生成，未调用真实大模型服务；保存后可在「周报中心」继续编辑、导出或打印。
      </p>
    </article>

    <template #footer>
      <div class="report-footer">
        <span class="report-footer__tip">保存后会新增一条周报记录，可继续编辑或删除</span>
        <div class="report-footer__actions">
          <el-button @click="visible = false">
            <el-icon><Close /></el-icon>
            关闭
          </el-button>
          <el-button @click="handleCopy">
            <el-icon><CopyDocument /></el-icon>
            复制初稿
          </el-button>
          <el-button type="primary" :disabled="saved" @click="handleSave">
            <el-icon><DocumentAdd /></el-icon>
            {{ saved ? '已保存到周报中心' : '保存到周报中心' }}
          </el-button>
        </div>
      </div>
    </template>
  </el-dialog>
</template>

<style scoped>
.report-head {
  display: flex;
  align-items: flex-start;
  gap: 11px;
  padding-right: 28px;
}

.report-head__icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 38px;
  height: 38px;
  border-radius: 11px;
  background: linear-gradient(135deg, #eef3ff, #eeeaff);
  color: #4b5fd6;
  font-size: 20px;
  flex: none;
}

.report-head__title {
  font-size: 18px;
  font-weight: 700;
  line-height: 1.35;
  color: var(--pf-ink);
}

.report-head__desc {
  margin-top: 3px;
  font-size: 12.5px;
  color: var(--pf-muted);
}

.report-head__badge {
  display: inline-flex;
  align-items: center;
  height: 23px;
  margin-left: 4px;
  padding: 0 8px;
  border-radius: 999px;
  background: #fff4e3;
  color: #b86a00;
  font-size: 11.5px;
  font-weight: 700;
  white-space: nowrap;
}

.report-paper {
  max-height: 60vh;
  overflow-y: auto;
  padding: 22px 24px 20px;
  border: 1px solid var(--pf-line);
  border-radius: 16px;
  background:
    radial-gradient(520px 160px at 100% 0%, rgba(47, 107, 255, 0.06), transparent 70%),
    #fbfcfe;
}

.report-paper__top {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 16px;
}

.report-paper__eyebrow {
  font-family: 'Inter', var(--pf-font);
  font-size: 10px;
  font-weight: 700;
  letter-spacing: 0.13em;
  color: var(--pf-primary);
}

.report-paper__top h4 {
  margin-top: 4px;
  font-size: 19px;
  font-weight: 700;
  line-height: 1.4;
  letter-spacing: -0.015em;
  color: var(--pf-ink);
}

.report-paper__stamp {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  height: 24px;
  padding: 0 8px;
  border: 1px dashed #c3cee0;
  border-radius: 6px;
  font-family: 'Inter', var(--pf-font);
  font-size: 10.5px;
  font-weight: 700;
  letter-spacing: 0.08em;
  color: var(--pf-muted);
  flex: none;
}

.report-paper__meta {
  display: flex;
  flex-wrap: wrap;
  gap: 4px 14px;
  margin-top: 7px;
  font-size: 12px;
  color: var(--pf-muted);
}

.report-overview {
  margin-top: 16px;
  padding: 13px 14px;
  border-radius: 12px;
  background: #ffffff;
  border: 1px solid var(--pf-line-soft);
}

.report-overview__label {
  display: inline-block;
  margin-bottom: 5px;
  font-size: 11.5px;
  font-weight: 700;
  letter-spacing: 0.03em;
  color: var(--pf-primary);
}

.report-overview p {
  font-size: 13px;
  line-height: 1.8;
  color: var(--pf-ink-2);
}

.report-section {
  margin-top: 17px;
}

.report-section h5 {
  display: flex;
  align-items: center;
  gap: 7px;
  font-size: 13.5px;
  font-weight: 700;
  color: var(--pf-ink);
}

.report-section h5 i {
  width: 4px;
  height: 14px;
  border-radius: 999px;
  flex: none;
}

.report-section h5 i.tone-blue {
  background: #2f6bff;
}

.report-section h5 i.tone-red {
  background: #e5484d;
}

.report-section h5 i.tone-green {
  background: #12a56b;
}

.report-section h5 i.tone-amber {
  background: #e58a00;
}

.report-section__content {
  margin-top: 8px;
  font-size: 12.8px;
  line-height: 1.85;
  color: var(--pf-ink-2);
  white-space: pre-wrap;
  word-break: break-word;
}

.report-paper__foot {
  margin-top: 18px;
  padding-top: 12px;
  border-top: 1px dashed #dfe5ef;
  font-size: 11.5px;
  line-height: 1.6;
  color: var(--pf-faint);
}

.report-footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  width: 100%;
}

.report-footer__tip {
  font-size: 12px;
  color: var(--pf-faint);
  text-align: left;
}

.report-footer__actions {
  display: flex;
  align-items: center;
  gap: 8px;
  flex: none;
}

.report-footer__actions .el-button + .el-button {
  margin-left: 0;
}

.report-footer__actions .el-icon {
  margin-right: 4px;
}

@media (max-width: 700px) {
  .report-footer {
    flex-direction: column-reverse;
    align-items: stretch;
  }

  .report-footer__tip {
    text-align: center;
  }

  .report-footer__actions {
    flex-wrap: wrap;
    justify-content: flex-end;
  }
}
</style>
