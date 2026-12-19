import { createApp } from 'vue'
import { createPinia } from 'pinia'
import './styles/tokens.css'
import './styles/base.css'
import App from './App.vue'
import router from './router'
// 放在应用与路由之后引入，确保 Element Plus 按需样式后再应用覆盖样式
import './styles/element.css'
import './styles/pages.css'
import { useProjectStore } from './stores/projectStore'
import { loadPersistedState, savePersistedState } from './stores/persist'

const app = createApp(App)
const pinia = createPinia()

app.use(pinia)
app.use(router)

// 业务数据统一持久化到 localStorage：刷新页面后新增、修改、删除结果仍然保留
const store = useProjectStore(pinia)
// 首次进入（或本地快照无效）时立即写入一份初始演示数据，保证 localStorage 始终有可恢复的快照
if (!loadPersistedState()) {
  savePersistedState(store.$state)
}
store.$subscribe(
  (_mutation, state) => {
    savePersistedState(state)
  },
  { detached: true, deep: true },
)

router.isReady().then(() => {
  app.mount('#app')
})
