import http from './http'

export async function fetchSymbols(exchange: string) {
  if (exchange === 'binance') {
    const res = await http.get('https://api.binance.com/api/v3/exchangeInfo', { baseURL: '' })
    const list = (res?.data?.symbols) || []
    return list.filter((s: any) => s.status === 'TRADING').map((s: any) => ({ symbol: s.symbol, base: s.baseAsset, quote: s.quoteAsset }))
  }
  if (exchange === 'okx') {
    const res = await http.get('https://www.okx.com/api/v5/public/instruments', { baseURL: '', params: { instType: 'SPOT' } })
    const rows = (res?.data?.data) || []
    return rows.map((r: any) => ({ symbol: r.instId, base: r.baseCcy, quote: r.quoteCcy }))
  }
  if (exchange === 'bybit') {
    const res = await http.get('https://api.bybit.com/v5/market/instruments-info', { baseURL: '', params: { category: 'spot' } })
    const rows = (res?.data?.result?.list) || []
    return rows.map((r: any) => ({ symbol: r.symbol, base: r.baseCoin, quote: r.quoteCoin }))
  }
  return []
}
