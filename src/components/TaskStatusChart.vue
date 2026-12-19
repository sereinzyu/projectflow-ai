<script setup>
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import { init } from '@/utils/echarts'
import { TASK_STATUS_META, TASK_STATUS_ORDER } from '@/data/mock'
import { useProjectStore } from '@/stores/projectStore'

const store = useProjectStore()
const router = useRouter()
const chartRef = ref(null)
let chart = null
let resizeObserver = null

const FONT_FAMILY = 'Inter, HarmonyOS Sans SC, PingFang SC, Microsoft YaHei, sans-serif'

const items = computed(() => {
  const counts = store.taskStatusCounts
  const total = store.taskStats.total || 1
  return TASK_STATUS_ORDER.map((key) => {
    const meta = TASK_STATUS_META[key]
    const count = counts[key] || 0
    return {
      key,
      label: meta.label,
      color: meta.chartColor,
      count,
      percent: Math.round((count / total) * 100),
    }
  })
})

const signature = computed(() => items.value.map((item) => `${item.key}:${item.count}`).join('|'))

function goTaskList(key) {
  router.push({ path: '/tasks', query: { status: key } })
}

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
          ${params.name}<strong style="margin-left:4px;">${params.value} 项</strong>
          <span style="color:#cbd5e1;">（${params.percent}%）</span>
        </span>`
      },
    },
    series: [
      {
        name: '任务状态',
        type: 'pie',
        radius: ['68%', '90%'],
        center: ['50%', '50%'],
        startAngle: 90,
        minAngle: 5,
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
          key: item.key,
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
  chart.on('click', (params) => {
    if (params?.data?.key) goTaskList(params.data.key)
  })
  resizeObserver = new ResizeObserver(() => chart?.resize())
  resizeObserver.observe(chartRef.value)
})

watch(signature, updateChart)

onBeforeUnmount(() => {
  resizeObserver?.disconnect()
  resizeObserver = null
  chart?.dispose()
  chart = null
})
</script>

<template>
  <section class="task-chart-card pf-card" aria-labelledby="task-chart-title">
    <div class="pf-card__head">
      <div>
        <h3 id="task-chart-title" class="pf-card__title">任务状态分布</h3>
        <p class="pf-card__subtitle">全部任务按当前状态实时汇总 · 点击查看对应任务</p>
      </div>
      <span class="task-chart-card__rate">完成率 {{ store.taskStats.completionRate }}%</span>
    </div>

    <div class="task-chart-body">
      <div class="task-chart-donut">
        <div ref="chartRef" class="task-chart-canvas" role="img" aria-label="任务状态分布环形图"></div>
        <div class="task-chart-center">
          <strong>{{ store.taskStats.total }}</strong>
          <span>任务总数</span>
        </div>
      </div>

      <ul class="task-legend">
        <li v-for="item in items" :key="item.key">
          <button type="button" class="task-legend__item" @click="goTaskList(item.key)">
            <span class="task-legend__dot" :style="{ background: item.color }"></span>
            <span class="task-legend__label">{{ item.label }}</span>
            <strong class="task-legend__count">{{ item.count }}</strong>
            <span class="task-legend__percent">{{ item.percent }}%</span>
          </button>
        </li>
      </ul>
    </div>

    <div class="task-chart-foot">
      <span>待处理任务 <strong>{{ store.taskStats.open }}</strong> 项</span>
      <span class="task-chart-foot__split" aria-hidden="true"></span>
      <span>已逾期 <strong class="is-danger">{{ store.taskStats.overdue }}</strong> 项</span>
      <button type="button" class="task-chart-foot__link" @click="router.push('/tasks')">
        查看全部任务
      </button>
    </div>
  </section>
</template>

<style scoped>
.task-chart-card {
  display: flex;
  flex-direction: column;
  min-width: 0;
  padding: 20px 22px 15px;
}

.task-chart-card__rate {
  display: inline-flex;
  align-items: center;
  height: 25px;
  padding: 0 9px;
  border-radius: 999px;
  background: #e8f8f1;
  color: #0b8a5a;
  font-family: 'Inter', var(--pf-font);
  font-size: 11.5px;
  font-weight: 700;
  white-space: nowrap;
  flex: none;
}

.task-chart-body {
  display: flex;
  flex: 1;
  align-items: center;
  gap: 12px;
  margin-top: 12px;
}

.task-chart-donut {
  position: relative;
  width: 162px;
  height: 162px;
  flex: none;
}

.task-chart-canvas {
  width: 100%;
  height: 100%;
}

.task-chart-center {
  position: absolute;
  inset: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 1px;
  pointer-events: none;
}

.task-chart-center strong {
  font-family: 'Inter', 'DIN Alternate', var(--pf-font);
  font-size: 30px;
  font-weight: 700;
  line-height: 1.1;
  letter-spacing: -0.03em;
  color: var(--pf-ink);
}

.task-chart-center span {
  font-size: 11.5px;
  color: var(--pf-muted);
}

.task-legend {
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.task-legend__item {
  display: flex;
  align-items: center;
  gap: 7px;
  width: 100%;
  height: 30px;
  padding: 0 6px;
  border: 0;
  border-radius: 9px;
  background: transparent;
  text-align: left;
  transition: background-color 0.16s ease;
}

.task-legend__item:hover {
  background: #f5f8fc;
}

.task-legend__dot {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  flex: none;
}

.task-legend__label {
  flex: 1;
  font-size: 12.5px;
  color: var(--pf-ink-2);
  white-space: nowrap;
}

.task-legend__count {
  font-family: 'Inter', var(--pf-font);
  font-size: 13.5px;
  font-weight: 700;
  color: var(--pf-ink);
  white-space: nowrap;
}

.task-legend__percent {
  width: 34px;
  flex: none;
  font-family: 'Inter', var(--pf-font);
  font-size: 11px;
  color: var(--pf-muted);
  text-align: right;
}

.task-chart-foot {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px 10px;
  margin-top: auto;
  padding-top: 11px;
  border-top: 1px solid var(--pf-line-soft);
  font-size: 11.5px;
  color: var(--pf-muted);
}

.task-chart-foot strong {
  margin: 0 1px;
  font-family: 'Inter', var(--pf-font);
  font-size: 12px;
  font-weight: 700;
  color: var(--pf-ink);
}

.task-chart-foot strong.is-danger {
  color: #c8323a;
}

.task-chart-foot__split {
  width: 1px;
  height: 11px;
  background: #e3e8f0;
}

.task-chart-foot__link {
  margin-left: auto;
  padding: 0;
  border: 0;
  background: transparent;
  color: var(--pf-primary);
  font-size: 11.5px;
  font-weight: 600;
  white-space: nowrap;
}

.task-chart-foot__link:hover {
  color: var(--pf-primary-700);
  text-decoration: underline;
  text-underline-offset: 3px;
}

@media (max-width: 1320px) {
  .task-chart-card {
    padding: 18px 18px 14px;
  }
}

@media (max-width: 360px) {
  .task-chart-body {
    flex-direction: column;
  }
}
</style>
