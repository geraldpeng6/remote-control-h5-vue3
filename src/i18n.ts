import { createI18n } from 'vue-i18n'

// 简单示例：后续可拆分为多模块文案
const messages = {
  zh: {
    common: {
      loading: '加载中…',
      empty: '暂无数据',
      createSuccess: '创建成功'
    },
    home: { list: '机器人列表', create: '创建机器人' },
    form: {
      market: '市场', exchange: '交易所', pair: '交易对', base: 'base', quote: 'quote',
      apiKey: 'API Key', apiSecret: 'API Secret', submit: '确认创建'
    },
    detail: { conf: '机器人配置（完整 JSON）', orders: '订单' }
  }
}

const i18n = createI18n({ legacy: false, locale: 'zh', messages })
export default i18n


