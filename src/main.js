import { createApp } from 'vue'
import App from './App.vue'
import router from './router'
import pinia from './store'
import i18n from './i18n'
import { setupSentry } from './sentry'
import { setupPerf } from './perf'
import 'vant/lib/index.css'
import {
  Toast,
  Button,
  Tag,
  Cell,
  CellGroup,
  NavBar,
  Tabs,
  Tab,
  Field,
  Form,
  Switch,
  Popup,
  Picker,
  PullRefresh
} from 'vant'

const app = createApp(App)
app.use(router)
app.use(pinia)
app.use(i18n)
app.use(Toast)
app.use(Button)
app.use(Tag)
app.use(Cell)
app.use(CellGroup)
app.use(NavBar)
app.use(Tabs)
app.use(Tab)
app.use(Field)
app.use(Form)
app.use(Switch)
app.use(Popup)
app.use(Picker)
app.use(PullRefresh)
setupSentry(app, router)
setupPerf()
app.mount('#app')
