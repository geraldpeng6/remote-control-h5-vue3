import { render, screen } from '@testing-library/vue'
import { describe, it, expect } from 'vitest'
import App from '@/App.vue'
import router from '@/router'

describe('router', () => {
  it('navigates to home by default', async () => {
    render(App, { global: { plugins: [router] } })
    await router.isReady()
    expect(screen.getByText('Home')).toBeTruthy()
  })
})
