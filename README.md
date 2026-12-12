# ProofMesh Web

ProofMesh 的浏览器前端：极简首页（项目说明、一键接入、登录、社群、在线人数）与简约的集群监控页。
React 19 + TypeScript + Vite，纯静态产物；所有数据来自 ProofMesh Host 的 REST 接口（契约见 [`REPORT.md`](REPORT.md) §5）。

## 页面

| 路径 | 内容 |
| --- | --- |
| `/` | 项目说明、按系统切换的一键安装命令、QQ 社群、在线参与人数 |
| `/monitor` | 集群监控：在线、任务、成果、验证集群、运行与提醒（只展示聚合数字） |
| `/auth/github/account`、`/account` | GitHub 登录落地页（OAuth 回跳 `#welcome`）与账号摘要 |

旧控制台链接 `/live`、`/status`、`/#live…` 会跳到 `/monitor`；其余旧路径回到首页。

## 快速开始

```bash
npm install

# 终端 1：独立 mock 后端（http://127.0.0.1:8799）
npm run dev:mock            # MOCK_GITHUB_MODE=enabled 可模拟 GitHub 登录

# 终端 2：前端开发服务器（http://localhost:4173，/api、/auth 等已代理到 mock）
npm run dev
```

连接真实 Host：`VITE_API_TARGET=http://127.0.0.1:8765 npm run dev`。

### Mock Host

`mock/server.mjs` 是有状态的内存实现，覆盖 `src/api/endpoints.ts` 的全部端点（文件头注释列出全部环境开关）。

| 凭据 | 身份 |
| --- | --- |
| `dev-admin` | ada（admin + planner） |
| `dev-planner` | lin（planner） |
| `dev-prover` | bob（prover） |
| `dev-verifier` | vera（verifier） |
| Cookie `pm_github_mock=1`（`MOCK_GITHUB_MODE=enabled`） | GitHub 账号 proofsmith，绑定 bob |

开发模式下可用 `?token=dev-admin` 直接注入令牌。示例邀请码 `pmi_mockalpha01`；任务 `L-deep-tree-069` 是深度 ≥ 8 的证明树，用于验证 #69 的缩进处理。

## 脚本

```bash
npm run build       # tsc -b + vite build → dist/
npm test            # vitest：页面、会话、格式化、API 客户端、部署契约
npm run test:api    # node --test：mock 后端契约测试
npm run typecheck
```

## 目录

```text
index.html               入口（主题在 public/bootstrap.js 中于首帧前恢复）
src/
  App.tsx                路由与页面外壳
  config/site.ts         站点文案、社群 QQ 群号与二维码路径、安装器兜底地址
  api/                   数据层：ApiClient（Bearer、ETag、超时）、端点（唯一知道 URL 的地方，覆盖 Host 全部前端接口）、类型
  core/                  会话与角色、bootstrap 解析、useQuery 轮询、集群快照、站点公告、Lean 词法、主题、格式化
  components/            页头、复制按钮、在线人数徽章、图标
  components/ui/         共享组件：Badge、SubTabs、DataTable/Pager、Modal/useConfirm、Toast、LeanCode、SiteNoticeBar
  pages/                 HomePage、MonitorPage、AccountPage
  styles/global.css      牛油果配色（暗色默认，暖米白亮色可切换）
  assets/                官方标志、QQ 群二维码
mock/server.mjs          独立 Mock Host API
tests/                   单元与页面测试 + mock 契约测试
```

## 配置

- **社群**：`src/config/site.ts` 的 `community`。QQ 群号取自 ProofMesh 主仓 README「联系我们与支持」；二维码 `src/assets/qq-group-qr.png` 裁自官方群名片（已校验可解码为 `qqJoinUrl`），随构建同源发布（部署 CSP 只允许 `img-src 'self' data:`）。
- **品牌**：`src/assets/proofmesh-logo.png` 与 `public/favicon.png` 取自 ProofMesh-org 的 GitHub 官方头像。
- **安装命令**：优先使用 Host 公布的安装器地址（bootstrap `installer_origin`，或 `/api/runtime.client_artifacts_hosted` 时的同源地址），否则使用 `fallbackInstallerOrigin`。
- **运行时注入**：反向代理可覆盖 `/bootstrap.js`，注入 `window.__PROOFMESH_CONFIG__ = { api_base, bootstrap }`。

## 隐私

公开集群快照里含成员名与验证节点 ID；页面只读取聚合计数，提醒按代码显示固定文案，不渲染原始消息。`tests/monitor.test.tsx` 对此有回归测试。

## 许可

MIT（见 `LICENSE`）。GitHub 图标来自 GitHub Octicons（MIT）。
