<script setup>
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import { init } from '@/utils/echarts'
import { HEALTH_META, PROJECT_STATUS_META } from '@/data/mock'
import { useProjectStore } from '@/stores/projectStore'

const store = useProjectStore()
const router = useRouter()
const chartRef = ref(null)
let chart = null
let resizeObserver = null

const FONT_FAMILY = 'Inter, HarmonyOS Sans SC, PingFang SC, Microsoft YaHei, sans-serif'

function shortName(name = '') {
  return String(name).split(' ')[0]
}

const rows = computed(() =>
  [...store.projects]
    .sort((a, b) => Number(b.progress) - Number(a.progress))
    .map((project) => {
      const healthKey = store.healthMap[project.id] || 'healthy'
      return {
        ...project,
        healthKey,
        color: (HEALTH_META[healthKey] || HEALTH_META.healthy).chartColor,
      }
    }),
)

const signature = computed(() =>
  rows.value.map((row) => `${row.id}:${row.progress}:${row.status}:${row.healthKey}:${row.name}`).join('|'),
)

function buildOption() {
  const list = [...rows.value].reverse()
  return {
    grid: { left: 132, right: 46, top: 8, bottom: 4, containLabel: false },
    tooltip: {
      trigger: 'axis',
      axisPointer: { type: 'shadow', shadowStyle: { color: 'rgba(47, 107, 255, 0.06)' } },
      confine: true,
      backgroundColor: '#101828',
      borderWidth: 0,
      padding: [9, 12],
      extraCssText: 'border-radius:10px;box-shadow:0 12px 28px rgba(16,24,40,.18);',
      textStyle: { color: '#ffffff', fontSize: 12, fontFamily: FONT_FAMILY },
      formatter(params) {
        const item = params?.[0]
        if (!item) return ''
        const project = store.projectMap[item.data?.projectId]
        if (!project) return ''
        const health = HEALTH_META[store.healthMap[project.id] || 'healthy']
        const status = PROJECT_STATUS_META[project.status]
        return `
          <div style="min-width:180px;line-height:1.6;">
            <div style="font-weight:700;margin-bottom:4px;">${project.name}</div>
            <div style="color:#cbd5e1;">整体进度：<strong style="color:#fff;">${project.progress}%</strong></div>
            <div style="color:#cbd5e1;">项目状态：<span style="color:#fff;">${status?.label || project.status}</span></div>
            <div style="color:#cbd5e1;">健康度：<span style="color:${health?.chartColor || '#fff'};">${health?.label || '—'}</span></div>
            <div style="color:#cbd5e1;">负责人：<span style="color:#fff;">${project.owner}</span></div>
          </div>`
      },
    },
    xAxis: {
      type: 'value',
      max: 100,
      min: 0,
      interval: 25,
      axisLine: { show: false },
      axisTick: { show: false },
      axisLabel: {
        color: '#98a2b3',
        fontSize: 11,
        fontFamily: FONT_FAMILY,
        formatter: '{value}%',
      },
      splitLine: { lineStyle: { color: '#eef1f6', type: 'dashed' } },
    },
    yAxis: {
      type: 'category',
      data: list.map((row) => shortName(row.name)),
      axisLine: { show: false },
      axisTick: { show: false },
      axisLabel: {
        color: '#475467',
        fontSize: 11.5,
        fontWeight: 500,
        margin: 12,
        width: 112,
        overflow: 'truncate',
        fontFamily: FONT_FAMILY,
      },
    },
    series: [
      {
        type: 'bar',
        barWidth: 11,
        showBackground: true,
        backgroundStyle: { color: '#f1f4f9', borderRadius: 8 },
        itemStyle: { borderRadius: 8 },
        label: {
          show: true,
          position: 'right',
          distance: 7,
          formatter: '{c}%',
          color: '#475467',
          fontSize: 11,
          fontWeight: 700,
          fontFamily: FONT_FAMILY,
        },
        emphasis: { itemStyle: { shadowBlur: 10, shadowColor: 'rgba(31, 61, 130, 0.18)' } },
        data: list.map((row) => ({
          value: row.progress,
          projectId: row.id,
          itemStyle: { color: row.color },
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
    const projectId = params?.data?.projectId
    if (projectId) router.push({ path: '/tasks', query: { project: projectId } })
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
  <section class="progress-card pf-card" aria-labelledby="progress-chart-title">
    <div class="pf-card__head">
      <div>
        <h3 id="progress-chart-title" class="pf-card__title">项目进度统计</h3>
        <p class="pf-card__subtitle">各项目整体进度与健康度 · 点击柱条查看关联任务</p>
      </div>
      <div class="progress-summary">
        <span class="progress-summary__item">
          平均进度 <strong>{{ store.overview.avgProgress }}%</strong>
        </span>
        <span class="progress-summary__divider" aria-hidden="true"></span>
        <span class="progress-summary__item">
          已完成 <strong>{{ store.overview.completedProjects }}</strong> / {{ store.overview.totalProjects }}
        </span>
      </div>
    </div>

    <div v-if="rows.length" class="progress-chart-wrap">
      <div
        ref="chartRef"
        class="progress-chart"
        :style="{ height: `${Math.max(230, rows.length * 34 + 22)}px` }"
        role="img"
        aria-label="各项目整体进度柱状图"
      ></div>
    </div>
    <div v-else class="progress-empty">
      <p>暂无项目数据</p>
      <span>在「项目管理」中新建项目后，这里会展示各项目进度。</span>
    </div>

    <div class="progress-legend">
      <span v-for="(meta, key) in HEALTH_META" :key="key" class="progress-legend__item">
        <i :style="{ background: meta.chartColor }"></i>
        {{ meta.label }}
      </span>
      <span class="progress-legend__hint">柱条颜色对应项目健康度</span>
    </div>
  </section>
</template>

<style scoped>
.progress-card {
  display: flex;
  flex-direction: column;
  min-width: 0;
  padding: 20px 22px 15px;
}

.progress-summary {
  display: inline-flex;
  align-items: center;
  gap: 9px;
  padding: 5px 10px;
  border-radius: 9px;
  background: #f7f9fc;
  border: 1px solid #eef1f6;
  flex: none;
}

.progress-summary__item {
  font-size: 11.5px;
  color: var(--pf-muted);
  white-space: nowrap;
}

.progress-summary__item strong {
  margin: 0 1px;
  font-family: 'Inter', var(--pf-font);
  font-size: 12.5px;
  font-weight: 700;
  color: var(--pf-ink);
}

.progress-summary__divider {
  width: 1px;
  height: 12px;
  background: #e3e8f0;
}

.progress-chart-wrap {
  flex: 1;
  margin-top: 8px;
  min-height: 0;
}

.progress-chart {
  width: 100%;
}

.progress-empty {
  display: flex;
  flex: 1;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  min-height: 220px;
  text-align: center;
}

.progress-empty p {
  font-size: 13.5px;
  font-weight: 600;
  color: var(--pf-ink-2);
}

.progress-empty span {
  margin-top: 4px;
  font-size: 12px;
  color: var(--pf-muted);
}

.progress-legend {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px 14px;
  margin-top: auto;
  padding-top: 11px;
  border-top: 1px solid var(--pf-line-soft);
}

.progress-legend__item {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  font-size: 11.5px;
  color: var(--pf-muted);
  white-space: nowrap;
}

.progress-legend__item i {
  width: 7px;
  height: 7px;
  border-radius: 50%;
}

.progress-legend__hint {
  margin-left: auto;
  font-size: 11.5px;
  color: var(--pf-faint);
  white-space: nowrap;
}

@media (max-width: 1320px) {
  .progress-card {
    padding: 18px 18px 14px;
  }
}

@media (max-width: 640px) {
  .progress-summary {
    display: none;
  }
}
</style>
