import { render, screen } from '@testing-library/vue'
import { it, expect } from 'vitest'
import Home from '@/pages/Home.vue'
import Detail from '@/pages/Detail.vue'

it('renders Home', () => {
  render(Home)
  expect(screen.getByText('Home')).toBeTruthy()
})

it('renders Detail', () => {
  render(Detail)
  expect(screen.getByText('Detail')).toBeTruthy()
})
