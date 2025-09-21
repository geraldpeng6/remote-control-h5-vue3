import { createRouter, createWebHistory } from 'vue-router'

// 路由懒加载，优化首屏体积
const Home = () => import('@/pages/Home.vue')
const Detail = () => import('@/pages/Detail.vue')
const Create = () => import('@/pages/Create.vue')
const MarketReport = () => import('@/pages/MarketReport.vue')

const routes = [
  { path: '/', name: 'home', component: Home },
  { path: '/create', name: 'create', component: Create },
  { path: '/detail/:id', name: 'detail', component: Detail, props: true },
  { path: '/market', name: 'market', component: MarketReport }
]

const router = createRouter({
  history: createWebHistory(),
  routes
})

export default router
