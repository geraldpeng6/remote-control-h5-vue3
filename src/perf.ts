import { onCLS, onINP, onLCP } from 'web-vitals'

export function setupPerf() {
  const report = (metric: any) => {
    // 这里可上报到 Sentry 或后端
    if (import.meta.env.DEV) console.log('[web-vitals]', metric)
  }
  onCLS(report)
  onINP(report)
  onLCP(report)
}


