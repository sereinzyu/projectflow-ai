import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import AutoImport from 'unplugin-auto-import/vite'
import Components from 'unplugin-vue-components/vite'
import { ElementPlusResolver } from 'unplugin-vue-components/resolvers'
import { fileURLToPath, URL } from 'node:url'
import os from 'node:os'
import path from 'node:path'

// 使用相对 base，方便将构建产物部署到任意静态托管子路径或本地预览。
export default defineConfig({
  base: './',
  // 依赖预构建缓存放在系统临时目录，避免与项目目录混在一起，也便于清理
  cacheDir: path.join(os.tmpdir(), 'projectflow-ai-vite-cache'),
  plugins: [
    vue(),
    // Element Plus 组件与 ElMessage 等 API 按需自动引入，样式随组件注入
    AutoImport({
      resolvers: [ElementPlusResolver()],
      dts: false,
    }),
    Components({
      resolvers: [ElementPlusResolver()],
      dts: false,
    }),
  ],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  server: {
    host: '127.0.0.1',
    port: 5173,
  },
  build: {
    // ECharts 与 Element Plus 已拆分为独立缓存 chunk（各约 530 KB / gzip 约 176 KB）
    chunkSizeWarningLimit: 600,
    // 将体积较大的三方库拆分为独立 chunk，便于浏览器长期缓存
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [
            {
              name: 'echarts',
              test: /node_modules[\\/](echarts|zrender)[\\/]/,
              priority: 30,
            },
            {
              name: 'element-plus',
              test: /node_modules[\\/](element-plus|@element-plus)[\\/]/,
              priority: 20,
            },
            {
              name: 'vue-vendor',
              test: /node_modules[\\/](vue|@vue|vue-router)[\\/]/,
              priority: 10,
            },
          ],
        },
      },
    },
  },
})
