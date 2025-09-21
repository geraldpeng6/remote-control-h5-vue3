import { render, screen, fireEvent } from '@testing-library/vue'
import { describe, it, expect } from 'vitest'
import Home from '@/pages/Home.vue'

describe('Home', () => {
  it('switches between list and create', async () => {
    render(Home)
    // 默认展示列表组件（包含“暂无数据”占位）
    expect(screen.getByText('暂无数据')).toBeTruthy()
    // 切换到创建
    await fireEvent.click(screen.getByText('创建机器人'))
    expect(screen.getByText('确认创建')).toBeTruthy()
  })
})
