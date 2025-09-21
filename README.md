## Market Snapshot Page

- Route: `#/market`
- Button entry on Home page: "市场快照"
- Calls backend `GET /api/utils/market-report`
- Features: manual Refresh, Auto-Refresh (15s), Last Updated time
- Filtering: supports `ex` and `symbol`; values persist to `localStorage` and URL Query is synchronized
- Reset: clicking "重置筛选" clears both URL Query (`ex`,`symbol`) and `localStorage` items (`market.ex`,`market.symbol`), then reloads
- Persist Auto-Refresh: `autoRefresh` and `intervalSec` persist to `localStorage` (`market.autoRefresh`, `market.intervalSec`)

Build pointing to local API:
```bash
VITE_API_BASE=http://127.0.0.1:8080/api pnpm build
```

Env variables:
- `VITE_MARKET_INTERVAL`: default refresh interval (seconds) for Market page (default 15)
- `VITE_MARKET_HOME_INTERVAL`: default refresh interval (seconds) for Home brief (default 20)

URL Query:
- Market page supports `ex` and `symbol` query params, e.g. `/#/market?ex=binance,okx&symbol=BTC-USDT`
- Home brief also reads/writes `ex` and `symbol` to URL for shareable links
## 远程控制 H5（Vue 3 + Vite）

### 本地开发

1) 安装依赖
```bash
npm i
```

2) 启动（可选代理后端）
```bash
API_PROXY_TARGET=http://127.0.0.1:8000 npm run dev
```
访问：`http://localhost:5173`

> 代理说明：`vite.config.ts` 中将 `/api` 代理到 `API_PROXY_TARGET`，并去掉前缀 `/api`，例如 `/api/illya/bot/` → `http://127.0.0.1:8000/illya/bot/`

### 构建
```bash
npm run build
npm run preview
```

### 环境变量
- `API_PROXY_TARGET`：开发环境代理后端地址（默认 `http://127.0.0.1:8000`）
- `VITE_SENTRY_DSN`：可选，配置后启用 Sentry 监控

### 技术栈
- Vue 3 + Vite
- Pinia（带 TTL 缓存）
- Axios（统一实例、错误规范化与重试）
- vue-router@4（路由懒加载）
- vue-i18n@9（多语言文案，默认中文）
- Sentry + web-vitals（可选）

### 目录结构要点
- `src/api`：HTTP 模块分层（bots/orders/configs/symbols）
- `src/store`：Pinia stores（bots/orders/symbols）
- `src/components`：可复用组件（`PairSelector`/`JsonView`/`UiState`）
- `src/pages`：页面组件（`Home`/`Detail`）

### 安全与可维护性
- API Key/Secret 使用 `<input type="password">` 输入；请勿在前端保存敏感信息
- 对外部交易所接口（Binance/OKX/Bybit）做了本地缓存（TTL），并发请求去重
- Axios 错误消息统一规范化：`{ code, status, message, raw }`
- 组件与 API/状态解耦，页面仅消费 store 暴露的数据/动作

### 测试
- 单元测试建议使用 Vitest；后续可补充 JsonView/PairSelector/表单校验等用例

### Home Page Market Overview Card
- **Auto-Refresh**: Configurable auto-refresh (default 20s) with toggle.
- **Filtering**: Supports filtering by `ex` and `symbol`, with local storage and URL sync.
- **Error Handling**: Displays an error banner if API calls fail.

### Bot Detail Page
- Start/Pause/Stop/Delete, Refresh, Cancel All, Close Position
- Set Leverage: input field with persisted value per-bot; on submit it calls `POST /api/illya/actions/` with `set_leverage`.
  - Backend fallback: if exchange SDK is unavailable or bot is not running, server invokes `/usr/local/bin/set_leverage.py` inside the container and returns `{ ok: true, payload }` on success.
  - UI shows success/failure toast and refreshes orders on success.

