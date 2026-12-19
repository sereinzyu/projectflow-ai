<script setup>
import { computed, useId } from 'vue'

const props = defineProps({
  points: { type: Array, required: true },
  color: { type: String, default: '#2f6bff' },
  width: { type: Number, default: 96 },
  height: { type: Number, default: 36 },
})

const gradientId = `spark-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`

const coords = computed(() => {
  const values = props.points
  const min = Math.min(...values)
  const max = Math.max(...values)
  const span = max - min || 1
  const padX = 3
  const padY = 5
  const innerW = props.width - padX * 2
  const innerH = props.height - padY * 2

  return values.map((value, index) => ({
    x: padX + (innerW * index) / Math.max(values.length - 1, 1),
    y: padY + innerH - ((value - min) / span) * innerH,
  }))
})

const linePath = computed(() =>
  coords.value
    .map((point, index) => `${index === 0 ? 'M' : 'L'}${point.x.toFixed(2)},${point.y.toFixed(2)}`)
    .join(' '),
)

const areaPath = computed(() => {
  const list = coords.value
  if (!list.length) return ''
  const first = list[0]
  const last = list[list.length - 1]
  const baseline = props.height - 2
  return `${linePath.value} L${last.x.toFixed(2)},${baseline} L${first.x.toFixed(2)},${baseline} Z`
})
</script>

<template>
  <svg
    class="sparkline"
    :width="width"
    :height="height"
    :viewBox="`0 0 ${width} ${height}`"
    fill="none"
    aria-hidden="true"
  >
    <defs>
      <linearGradient :id="gradientId" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" :stop-color="color" stop-opacity="0.24" />
        <stop offset="1" :stop-color="color" stop-opacity="0" />
      </linearGradient>
    </defs>
    <path :d="areaPath" :fill="`url(#${gradientId})`" />
    <path
      :d="linePath"
      :stroke="color"
      stroke-width="2.2"
      stroke-linecap="round"
      stroke-linejoin="round"
    />
    <circle
      v-if="coords.length"
      :cx="coords[coords.length - 1].x"
      :cy="coords[coords.length - 1].y"
      r="2.7"
      :fill="color"
      stroke="#ffffff"
      stroke-width="1.4"
    />
  </svg>
</template>

<style scoped>
.sparkline {
  display: block;
  overflow: visible;
  flex: none;
}
</style>
