/**
 * ECharts 按需引入：仅注册首页与图表卡片使用的柱状图、环形图及必要组件，
 * 避免把完整图表库打入首屏产物。
 */
import { graphic, init, use } from 'echarts/core'
import { BarChart, PieChart } from 'echarts/charts'
import { GridComponent, TooltipComponent } from 'echarts/components'
import { CanvasRenderer } from 'echarts/renderers'

use([BarChart, PieChart, GridComponent, TooltipComponent, CanvasRenderer])

export { graphic, init }
