<script setup>
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { graphic, init } from '@/utils/echarts'
import { TREND_DATA } from '@/data/mock'

const RANGE_OPTIONS = [
  { key: 'week', label: '近 8 周' },
  { key: 'month', label: '近 6 个月' },
]

const FONT_FAMILY = 'Inter, HarmonyOS Sans SC, PingFang SC, Microsoft YaHei, sans-serif'

const range = ref('week')
const chartRef = ref(null)
let chart = null
let resizeObserver = null

const dataset = computed(() => TREND_DATA[range.value])

const summary = computed(() => {
  const data = dataset.value
  const actualTotal = data.actual.reduce((sum, value) => sum + value, 0)
  const planTotal = data.plan.reduce((sum, value) => sum + value, 0)
  const rate = ((actualTotal / planTotal) * 100).toFixed(1)
  const lastActual = data.actual[data.actual.length - 1]
  const lastPlan = data.plan[data.plan.length - 1]
  const diff = lastActual - lastPlan

  return {
    rangeLabel: data.rangeLabel,
    actualTotal,
    planTotal,
    rate,
    badgeTone: diff >= 0 ? 'good' : 'watch',
    badgeText:
      diff >= 0
        ? `${data.currentLabel}超计划 ${diff} 项`
        : `${data.currentLabel}距计划 ${Math.abs(diff)} 项`,
  }
})

function buildOption(mode) {
  const data = TREND_DATA[mode]

  return {
    animationDuration: 600,
    animationEasing: 'cubicOut',
    legend: {
      top: 0,
      left: 0,
      icon: 'roundRect',
      itemWidth: 10,
      itemHeight: 10,
      itemGap: 22,
      data: ['实际完成', '计划完成'],
      textStyle: { color: '#667085', fontSize: 12, fontFamily: FONT_FAMILY },
    },
    tooltip: {
      trigger: 'axis',
      confine: true,
      backgroundColor: '#101828',
      borderWidth: 0,
      padding: [10, 13],
      extraCssText: 'border-radius:10px;box-shadow:0 12px 28px rgba(16,24,40,.18);',
      textStyle: { color: '#ffffff', fontSize: 12, fontFamily: FONT_FAMILY },
      axisPointer: {
        type: 'line',
        lineStyle: { color: '#b9c5d8', type: 'dashed', width: 1 },
      },
      formatter(params) {
        const list = Array.isArray(params) ? params : [params]
        const actual = list.find((item) => item.seriesName === '实际完成')
        const plan = list.find((item) => item.seriesName === '计划完成')
        if (!actual || !plan) return ''
        const diff = actual.value - plan.value
        const diffText = diff >= 0 ? `+${diff}` : `${diff}`
        const row = (color, label, value) =>
          `<div style="display:flex;align-items:center;justify-content:space-between;gap:24px;margin-top:5px;">
            <span style="display:inline-flex;align-items:center;gap:6px;color:#d0d5dd;">
              <i style="width:7px;height:7px;border-radius:50%;background:${color};display:inline-block;"></i>${label}
            </span>
            <strong style="font-weight:600;">${value} 项</strong>
          </div>`

        return `<div style="font-weight:600;font-size:12.5px;">${actual.axisValue}</div>
          ${row('#4d86ff', '实际完成', actual.value)}
          ${row('#98a2b3', '计划完成', plan.value)}
          <div style="margin-top:7px;padding-top:7px;border-top:1px solid rgba(255,255,255,.14);color:#cbd5e1;">
            较计划 <strong style="color:${diff >= 0 ? '#6ee7b7' : '#fcd34d'};">${diffText} 项</strong>
          </div>`
      },
    },
    grid: { left: 2, right: 14, top: 40, bottom: 2, containLabel: true },
    xAxis: {
      type: 'category',
      boundaryGap: false,
      data: data.labels,
      axisLine: { lineStyle: { color: '#e5e9f2' } },
      axisTick: { show: false },
      axisLabel: { color: '#7b869c', fontSize: 12, margin: 14, fontFamily: FONT_FAMILY },
    },
    yAxis: {
      type: 'value',
      min: 0,
      splitNumber: 4,
      axisLine: { show: false },
      axisTick: { show: false },
      axisLabel: { color: '#98a2b3', fontSize: 12, margin: 12, fontFamily: FONT_FAMILY },
      splitLine: { lineStyle: { color: '#edf0f6', type: 'dashed' } },
    },
    series: [
      {
        name: '计划完成',
        type: 'line',
        smooth: 0.38,
        symbol: 'circle',
        symbolSize: 7,
        showSymbol: false,
        data: data.plan,
        lineStyle: { width: 2, color: '#a6b1c2', type: 'dashed' },
        itemStyle: { color: '#a6b1c2', borderColor: '#ffffff', borderWidth: 2 },
        emphasis: { focus: 'series' },
      },
      {
        name: '实际完成',
        type: 'line',
        smooth: 0.38,
        symbol: 'circle',
        symbolSize: 8,
        showSymbol: false,
        z: 3,
        data: data.actual,
        lineStyle: {
          width: 3,
          color: '#2f6bff',
          shadowColor: 'rgba(47, 107, 255, 0.24)',
          shadowBlur: 12,
          shadowOffsetY: 6,
        },
        itemStyle: { color: '#2f6bff', borderColor: '#ffffff', borderWidth: 2.5 },
        areaStyle: {
          color: new graphic.LinearGradient(0, 0, 0, 1, [
            { offset: 0, color: 'rgba(47, 107, 255, 0.22)' },
            { offset: 1, color: 'rgba(47, 107, 255, 0)' },
          ]),
        },
        emphasis: { focus: 'series', scale: 1.15 },
      },
    ],
  }
}

onMounted(() => {
  if (!chartRef.value) return
  chart = init(chartRef.value)
  chart.setOption(buildOption(range.value))

  resizeObserver = new ResizeObserver(() => {
    chart?.resize()
  })
  resizeObserver.observe(chartRef.value)
})

watch(range, (mode) => {
  chart?.setOption(buildOption(mode), true)
})

onBeforeUnmount(() => {
  resizeObserver?.disconnect()
  resizeObserver = null
  chart?.dispose()
  chart = null
})
</script>

<template>
  <section class="trend-card pf-card" aria-labelledby="trend-title">
    <div class="pf-card__head">
      <div>
        <h3 id="trend-title" class="pf-card__title">任务交付趋势</h3>
        <p class="pf-card__subtitle">计划完成与实际完成任务数对比 · 模拟数据</p>
      </div>
      <div class="range-switch" role="tablist" aria-label="趋势时间范围">
        <button
          v-for="option in RANGE_OPTIONS"
          :key="option.key"
          type="button"
          role="tab"
          class="range-switch__item"
          :class="{ 'is-active': range === option.key }"
          :aria-selected="range === option.key"
          @click="range = option.key"
        >
          {{ option.label }}
        </button>
      </div>
    </div>

    <div ref="chartRef" class="trend-chart" role="img" aria-label="任务交付趋势折线图"></div>

    <div class="trend-foot">
      <p class="trend-foot__summary">
        {{ summary.rangeLabel }}累计完成
        <strong>{{ summary.actualTotal }}</strong>
        项，计划达成率
        <strong>{{ summary.rate }}%</strong>
      </p>
      <span class="trend-foot__badge" :class="`is-${summary.badgeTone}`">
        {{ summary.badgeText }}
      </span>
    </div>
  </section>
</template>

<style scoped>
.trend-card {
  display: flex;
  flex-direction: column;
  min-width: 0;
  padding: 21px 22px 17px;
}

.range-switch {
  display: inline-flex;
  align-items: center;
  gap: 2px;
  padding: 3px;
  border-radius: 10px;
  background: #f2f4f9;
  flex: none;
}

.range-switch__item {
  height: 28px;
  padding: 0 11px;
  border: 0;
  border-radius: 8px;
  background: transparent;
  color: var(--pf-muted);
  font-size: 12px;
  font-weight: 600;
  line-height: 28px;
  white-space: nowrap;
  transition:
    background-color 0.18s ease,
    color 0.18s ease,
    box-shadow 0.18s ease;
}

.range-switch__item:hover {
  color: var(--pf-ink-2);
}

.range-switch__item.is-active {
  background: #ffffff;
  color: var(--pf-primary);
  box-shadow: 0 1px 3px rgba(16, 24, 40, 0.1);
}

.trend-chart {
  width: 100%;
  height: 232px;
  margin-top: 8px;
}

.trend-foot {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 8px 12px;
  margin-top: 10px;
  padding-top: 13px;
  border-top: 1px solid var(--pf-line-soft);
}

.trend-foot__summary {
  font-size: 12.5px;
  color: var(--pf-muted);
  line-height: 1.5;
}

.trend-foot__summary strong {
  color: var(--pf-ink);
  font-weight: 700;
}

.trend-foot__badge {
  display: inline-flex;
  align-items: center;
  height: 24px;
  padding: 0 10px;
  border-radius: 999px;
  font-size: 12px;
  font-weight: 600;
  white-space: nowrap;
}

.trend-foot__badge.is-good {
  color: #0b8a5a;
  background: #e7f8f0;
}

.trend-foot__badge.is-watch {
  color: #b86a00;
  background: #fff4e3;
}

@media (max-width: 1380px) {
  .trend-card {
    padding: 19px 18px 15px;
  }

  .trend-chart {
    height: 224px;
  }
}
</style>
