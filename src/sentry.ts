import * as Sentry from '@sentry/vue'
import type { App } from 'vue'
import type { Router } from 'vue-router'

// 集成 Sentry：仅在配置 VITE_SENTRY_DSN 时启用；包含浏览器链路追踪
export function setupSentry(app: App, router: Router) {
  const dsn = import.meta.env.VITE_SENTRY_DSN
  if (!dsn) return
  Sentry.init({
    app,
    dsn,
    integrations: [
      Sentry.browserTracingIntegration({ router })
    ],
    tracesSampleRate: 0.1
  })
}


