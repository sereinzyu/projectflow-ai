<script setup>
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { init } from '@/utils/echarts'
import { HEALTH_META } from '@/data/mock'
import { useProjectStore } from '@/stores/projectStore'
import SparkleIcon from './SparkleIcon.vue'

const { stats, state } = useProjectStore()
const chartRef = ref(null)
let chart = null
let resizeObserver = null

const FONT_FAMILY = 'Inter, HarmonyOS Sans SC, PingFang SC, Microsoft YaHei, sans-serif'

const items = computed(() => {
  const counts = stats.value.healthCounts
  const total = stats.value.totalProjects || 1
  const definitions = [
    { key: 'healthy', desc: '按计划推进' },
    { key: 'watch', desc: '需持续留意' },
    { key: 'risk', desc: '需重点干预' },
  ]

  return definitions.map(({ key, desc }) => {
    const count = counts[key] || 0
    return {
      key,
      desc,
      count,
      percent: Math.round((count / total) * 100),
      label: HEALTH_META[key].label,
      color: HEALTH_META[key].chartColor,
      soft: HEALTH_META[key].soft,
    }
  })
})

const riskProjectNames = computed(() => {
  const names = state.projects
    .filter((project) => project.health === 'risk')
    .map((project) => project.name.split(' ')[0])
  return names.length ? names.join('、') : '暂无'
})

function buildOption() {
  return {
    tooltip: {
      trigger: 'item',
      confine: true,
      backgroundColor: '#101828',
      borderWidth: 0,
      padding: [8, 11],
      extraCssText: 'border-radius:9px;box-shadow:0 12px 28px rgba(16,24,40,.18);',
      textStyle: { color: '#ffffff', fontSize: 12, fontFamily: FONT_FAMILY },
      formatter(params) {
        return `<span style="display:inline-flex;align-items:center;gap:6px;">
          <i style="width:7px;height:7px;border-radius:50%;background:${params.color};display:inline-block;"></i>
          ${params.name}<strong style="margin-left:4px;">${params.value} 个</strong>
          <span style="color:#cbd5e1;">（${params.percent}%）</span>
        </span>`
      },
    },
    series: [
      {
        name: '项目健康度',
        type: 'pie',
        radius: ['71%', '91%'],
        center: ['50%', '50%'],
        startAngle: 90,
        minAngle: 6,
        padAngle: 2.4,
        avoidLabelOverlap: false,
        label: { show: false },
        labelLine: { show: false },
        itemStyle: {
          borderRadius: 6,
          borderColor: '#ffffff',
          borderWidth: 3,
        },
        emphasis: {
          scale: true,
          scaleSize: 4,
          itemStyle: { shadowBlur: 16, shadowColor: 'rgba(15, 26, 46, 0.16)' },
        },
        data: items.value.map((item) => ({
          name: item.label,
          value: item.count,
          itemStyle: { color: item.color },
        })),
      },
    ],
  }
}

function updateChart() {
  chart?.setOption(buildOption(), true)
}

onMounted(() => {
  if (!chartRef.value) return
  chart = init(chartRef.value)
  updateChart()

  resizeObserver = new ResizeObserver(() => chart?.resize())
  resizeObserver.observe(chartRef.value)
})

watch(
  () => [stats.value.healthCounts.healthy, stats.value.healthCounts.watch, stats.value.healthCounts.risk],
  updateChart,
)

onBeforeUnmount(() => {
  resizeObserver?.disconnect()
  resizeObserver = null
  chart?.dispose()
  chart = null
})
</script>

<template>
  <section class="health-card pf-card" aria-labelledby="health-title">
    <div class="pf-card__head">
      <div>
        <h3 id="health-title" class="pf-card__title">项目健康度</h3>
        <p class="pf-card__subtitle">按进度、风险与里程碑综合评估</p>
      </div>
      <span
        class="health-ai-pill"
        title="AI 健康度基于项目进度、风险与里程碑偏差综合评估（模拟数据）"
      >
        <SparkleIcon />
        AI 评估
      </span>
    </div>

    <div class="health-body">
      <div class="health-donut">
        <div ref="chartRef" class="health-chart" role="img" aria-label="项目健康度环形图"></div>
        <div class="health-center">
          <strong>{{ stats.totalProjects }}</strong>
          <span>项目总数</span>
        </div>
      </div>

      <ul class="health-legend">
        <li v-for="item in items" :key="item.key" class="health-legend__item">
          <span class="health-legend__dot" :style="{ background: item.color }"></span>
          <div class="health-legend__text">
            <span class="health-legend__label">{{ item.label }}</span>
            <span class="health-legend__desc">{{ item.desc }}</span>
          </div>
          <div class="health-legend__value">
            <strong>{{ item.count }}</strong>
            <span>{{ item.percent }}%</span>
          </div>
        </li>
      </ul>
    </div>

    <div class="health-footer">
      <div class="health-note" :title="`风险项目：${riskProjectNames}`">
        <span class="health-note__icon">
          <svg viewBox="0 0 16 16" fill="none" aria-hidden="true">
            <path
              d="M8 1.8 14.2 13H1.8L8 1.8Z"
              stroke="currentColor"
              stroke-width="1.4"
              stroke-linejoin="round"
            />
            <path d="M8 5.9v3.3" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" />
            <circle cx="8" cy="11.1" r="0.8" fill="currentColor" />
          </svg>
        </span>
        <span class="health-note__text">
          <strong>风险项目</strong>
          {{ riskProjectNames }} 需优先跟进
        </span>
      </div>

      <div class="health-advice">
        <div class="health-advice__head">
          <SparkleIcon />
          AI 建议
        </div>
        <p>优先跟进 HomeHub 中控屏 2.0 的结构开模评审，本周内完成公差复核并锁定供应商排期。</p>
      </div>
    </div>
  </section>
</template>

<style scoped>
.health-card {
  display: flex;
  flex-direction: column;
  min-width: 0;
  padding: 21px 22px 17px;
}

.health-ai-pill {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  height: 26px;
  padding: 0 9px;
  border-radius: 999px;
  background: linear-gradient(135deg, #eef3ff 0%, #f1ecff 100%);
  color: #4b5fd6;
  font-size: 11.5px;
  font-weight: 700;
  white-space: nowrap;
  flex: none;
  cursor: default;
}

.health-ai-pill :deep(.sparkle-icon) {
  font-size: 13px;
}

.health-body {
  display: flex;
  align-items: center;
  gap: 16px;
  margin-top: 12px;
}

.health-donut {
  position: relative;
  width: 162px;
  height: 162px;
  flex: none;
}

.health-chart {
  width: 100%;
  height: 100%;
}

.health-center {
  position: absolute;
  inset: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 1px;
  pointer-events: none;
}

.health-center strong {
  font-family: 'Inter', 'DIN Alternate', var(--pf-font);
  font-size: 30px;
  font-weight: 700;
  letter-spacing: -0.03em;
  line-height: 1.1;
  color: var(--pf-ink);
}

.health-center span {
  font-size: 11.5px;
  color: var(--pf-muted);
}

.health-legend {
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: 5px;
  min-width: 0;
}

.health-legend__item {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 6px 8px;
  border-radius: 10px;
  transition: background-color 0.18s ease;
}

.health-legend__item:hover {
  background: #f7f9fc;
}

.health-legend__dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  flex: none;
}

.health-legend__text {
  display: flex;
  flex: 1;
  flex-direction: column;
  min-width: 0;
  line-height: 1.3;
}

.health-legend__label {
  font-size: 13px;
  font-weight: 600;
  color: var(--pf-ink);
}

.health-legend__desc {
  margin-top: 2px;
  font-size: 11px;
  color: var(--pf-muted);
  white-space: nowrap;
}

.health-legend__value {
  display: flex;
  align-items: baseline;
  gap: 4px;
  flex: none;
}

.health-legend__value strong {
  font-family: 'Inter', 'DIN Alternate', var(--pf-font);
  font-size: 16px;
  font-weight: 700;
  color: var(--pf-ink);
}

.health-legend__value span {
  width: 32px;
  text-align: right;
  font-size: 11.5px;
  color: var(--pf-muted);
}

.health-footer {
  display: flex;
  flex-direction: column;
  gap: 9px;
  margin-top: auto;
  padding-top: 12px;
}

.health-note {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 9px 11px;
  border-radius: 11px;
  background: #fff8f8;
  border: 1px solid #fde7e6;
  color: #a53b3f;
  min-width: 0;
}

.health-note__icon {
  display: inline-flex;
  flex: none;
  color: #e05257;
}

.health-note__icon svg {
  width: 15px;
  height: 15px;
}

.health-note__text {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 12px;
  line-height: 1.4;
}

.health-note__text strong {
  margin-right: 4px;
  font-weight: 700;
  color: #8f2f33;
}

.health-advice {
  padding: 10px 12px 11px;
  border-radius: 12px;
  background: linear-gradient(135deg, #f4f7ff 0%, #f5f2ff 100%);
  border: 1px solid #e6ebfb;
}

.health-advice__head {
  display: flex;
  align-items: center;
  gap: 5px;
  font-size: 11.5px;
  font-weight: 700;
  color: #4456c9;
}

.health-advice__head :deep(.sparkle-icon) {
  font-size: 13px;
}

.health-advice p {
  margin-top: 3px;
  font-size: 12px;
  line-height: 1.65;
  color: #4a5578;
}

@media (max-width: 1480px) {
  .health-card {
    padding: 19px 18px 15px;
  }

  .health-body {
    gap: 8px;
  }

  .health-donut {
    width: 150px;
    height: 150px;
  }

  .health-legend__item {
    padding: 6px 4px;
  }
}

@media (max-width: 1380px) and (min-width: 1301px) {
  .health-donut {
    width: 138px;
    height: 138px;
  }

  .health-center strong {
    font-size: 26px;
  }

  .health-legend__desc {
    display: none;
  }
}
</style>
