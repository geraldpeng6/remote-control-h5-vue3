import http from './http'

// 传 active=1&history=1 默认拉全量；如需跳过服务端实盘查询，可传 0
export const getOrders = (id: number, opts?: { active?: number; history?: number; fills?: number; owned?: number; limit?: number }) => {
  const params: any = { id }
  if (opts && typeof opts.active !== 'undefined') params.active = opts.active
  if (opts && typeof opts.history !== 'undefined') params.history = opts.history
  if (opts && typeof opts.fills !== 'undefined') params.fills = opts.fills
  if (opts && typeof opts.owned !== 'undefined') params.owned = opts.owned
  if (opts && typeof opts.limit !== 'undefined') params.limit = opts.limit
  return http.get('/illya/orders/', { params })
}
