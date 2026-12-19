# ProjectFlow AI 部署说明

> 适用版本：`0.1.0` · 定位：个人求职作品集（纯前端模拟演示项目）  
> 本文档只涉及**免费静态托管**方案，不需要购买服务器、域名或任何付费服务；所有需要账号授权的步骤都已标明「需要你完成」。

---

## 一、结论速览

| 问题 | 结论 |
| --- | --- |
| 能否直接部署？ | **可以**。项目是纯前端单页应用，无后端、无数据库、无密钥，`npm run build` 产出的 `dist/` 为完整静态站点。 |
| 刷新会不会 404？ | **不会**。路由使用 **hash 模式**（`/#/projects`），所有“页面路径”都在 `#` 之后，服务器只需要返回 `index.html` 和静态资源，无需任何重写规则。 |
| 子路径（如 GitHub Pages 的 `/仓库名/`）能否访问？ | **可以**。`vite.config.js` 使用 `base: './'`，产物中所有资源均为相对路径引用。 |
| 有没有写死 `127.0.0.1` / `localhost` 的接口？ | **没有**。唯一出现 `127.0.0.1` 的地方是 `vite.config.js` 的 `server.host`，仅影响本地开发服务器，不会进入构建产物。 |
| 有没有 API Key、密码、隐私信息？ | **没有**。源码、`index.html`、`package.json`、`public/` 中均无密钥、口令或真实个人信息；演示登录不校验密码，AI 默认走本地规则。 |
| 部署后 AI 功能还能用吗？ | **能**。默认使用 `src/services/aiLocal.js` 的本地规则生成，页面已明确标注「本地规则生成 · 未调用大模型」；**不需要**任何 API Key。 |
| 我还需要做什么？ | 把代码推送到你的 GitHub 仓库（保持私有），然后在 Cloudflare Pages / Netlify / Vercel / GitHub Pages 中选一个平台完成账号授权与导入即可，约 5–10 分钟。 |

**推荐路径（免费且仓库可保持私有）：**

1. 本地已初始化 Git 并提交（见本文「三、把代码推到 GitHub 私有仓库」），推送时仓库保持 **Private**；
2. 首选 **Cloudflare Pages**（免费套餐支持连接私有仓库，国内访问通常比 GitHub Pages 更稳），步骤见「五、平台 B」；
3. 备选 **GitHub Pages**（步骤最省事，但免费账号的私有仓库可能无法开启 Pages，见「四、平台 A」的说明）；
4. 拿到形如 `https://projectflow-ai.pages.dev/` 或 `https://<用户名>.github.io/<仓库名>/` 的 HTTPS 链接，直接放进简历 / 作品集即可给 HR 访问。

---

## 二、部署前检查结果（已在本机实际执行）

| 检查项 | 检查方式 | 结果 |
| --- | --- | --- |
| 目录与源码完整 | 核对项目根目录与 `src/` 下全部源码、视图、组件、store、服务、样式、数据文件 | 通过：`src/` 共 44 个文件（含阶段一保留的 5 个未引用历史文件），九大模块 + 登录页 + 关于页齐全 |
| 依赖配置完整 | `npm ls --depth=0`、检查 `package.json` 与 `package-lock.json` | 通过：11 个直接依赖全部正确解析，lockfileVersion 3，可用 `npm ci` 复现安装 |
| 生产构建命令 | `package.json` → `scripts.build` | `"build": "vite build"`，输出目录默认 `dist/`（无需改动） |
| 本地预览命令 | `package.json` → `scripts.preview` | `"preview": "vite preview"`，用于本地验证构建产物 |
| Vite 部署配置 | 检查 `vite.config.js` | `base: './'` 相对路径，适合根路径或任意子路径；`cacheDir` 指向系统临时目录，不影响产物；`src/` 通过 `@` 别名引用，已进入打包结果，与部署无关 |
| 路由模式 | 检查 `src/router/index.js` | `createWebHashHistory()` hash 路由；通配 `/:pathMatch(.*)*` 重定向到 `/`；登录守卫仅读写 `localStorage` |
| 写死的本地地址 | 全量搜索 `127.0.0.1`、`localhost`、`0.0.0.0`、`:5173`、`:4173` | 源码 / `index.html` / `public/` **0 处**；仅 `vite.config.js` 的开发服务器 `server.host: '127.0.0.1'` 一处，属正常开发配置，不进产物 |
| 密钥与隐私扫描 | 搜索 `api_key`、`secret`、`token`、`password`、`sk-*`、`Bearer` 等 | 无任何密钥、Token 或真实账号密码；命中项仅为 CSS 设计变量 `tokens.css`；`src/services/aiService.js` 只读环境变量 `VITE_AI_PROXY_URL` / `VITE_AI_MODEL`，默认为空，且仅支持“后端代理”模式，不含任何 Key |
| 构建产物内容 | 检查 `dist/index.html` 与 `dist/assets/` | 资源引用全部为 `./assets/...` 相对路径；已生成 `dist/`，并内置 `public/.nojekyll`（GitHub Pages 用）与 `.github/workflows/deploy.yml`（GitHub Pages 自动发布工作流） |

> 说明：`.gitignore` 已忽略 `node_modules/` 与 `dist/`，推送时不会把约 208 MB 的依赖目录或构建产物提交到仓库；各静态托管平台会在云端重新执行 `npm ci && npm run build`。如果某平台只支持手动上传，请上传本地的 `dist/` 目录内容。

---

## 三、把代码推到 GitHub 私有仓库（需要你完成，约 2 分钟）

本机 `projectflow-ai/` 已在本地初始化为 Git 仓库并完成一次初始提交（分支 `main`），**尚未添加任何远程仓库，也没有推送**，仓库保持私有由你在 GitHub 上决定。

### 3.1 如果是全新空仓库

1. 登录 GitHub → 右上角 `+` → **New repository**；
2. Repository name 建议 `projectflow-ai`；
3. 可见性选择 **Private**（重要：不要选 Public，不要勾选「Add a README」「Add .gitignore」「Choose a license」，本地已有这些文件）；
4. 点击 **Create repository**；
5. 在项目目录执行：

```bash
cd projectflow-ai
# 把 <你的GitHub用户名> 替换成实际用户名
git remote add origin https://github.com/<你的GitHub用户名>/projectflow-ai.git
git push -u origin main
```

推送时 GitHub 不再接受账号密码，需要在浏览器弹出窗口登录，或使用 Personal Access Token / GitHub CLI（`gh auth login`）完成授权。

> 如需修改提交作者（可选）：本机没有全局 Git 身份，初始提交使用了占位作者 `ProjectFlow AI <projectflow-ai@users.noreply.github.com>`。想改成你自己的名字，可执行：
>
> ```bash
> git config user.name "你的名字"
> git config user.email "你的GitHub noreply邮箱"
> git commit --amend --reset-author --no-edit
> ```

### 3.2 如果已有一个空/半空仓库

```bash
cd projectflow-ai
git remote add origin https://github.com/<你的GitHub用户名>/<仓库名>.git
git push -u origin main
```

如果远端已有提交，先执行 `git pull --rebase origin main` 再推送。

---

## 四、平台 A：GitHub Pages

**适合度：适合，但有一个套餐限制需要你注意。**

- 优点：不需要额外注册平台，代码在哪里就从哪里发布，HTTPS 与域名自动提供。
- **限制（重要）**：GitHub Pages 对 **Private 仓库**的可用性取决于账号套餐——免费个人账号通常只能对 **Public 仓库**发布 Pages；GitHub Pro / Team / Enterprise 才能对私有仓库发布 Pages。若你的账号是免费版且希望仓库保持私有，请直接用「五、平台 B（Cloudflare Pages）」或其他平台；是否把仓库改为公开，需要你**自行决定并手动操作**，本项目不会替你公开仓库。
- 项目已内置工作流 `.github/workflows/deploy.yml`，推送到 `main` 后会自动构建并发布，无需本地 `gh-pages` 分支操作。

**需要你完成的步骤：**

1. 把代码推送到 GitHub（见第三节）。
2. 打开仓库页面 → **Settings** → 左侧 **Pages**；
3. **Build and deployment → Source** 选择 **GitHub Actions**（如果看不到该选项或提示需要升级套餐，说明当前账号/仓库不符合私有仓库 Pages 条件，请改用平台 B）；
4. 打开仓库 **Actions** 标签页，确认 `Deploy to GitHub Pages` 工作流运行成功（约 1–2 分钟）；
5. 回到 **Settings → Pages**，页面顶部会显示访问地址，形如：

```text
https://<你的GitHub用户名>.github.io/projectflow-ai/
```

6. 首次打开会跳到 `#/login` 演示登录页，点击「进入演示工作台」即可。给 HR 的链接直接使用上面的根地址即可（可写成 `https://<用户名>.github.io/projectflow-ai/#/`，两者等价）。

> 手工部署备选：不使用 Actions 时，也可以在本地 `npm run build` 后，用 `npx gh-pages -d dist` 发布到 `gh-pages` 分支，再在 Pages 中把 Source 设为 `Deploy from a branch → gh-pages / (root)`。需要本机安装并登录 `gh` 或配置 Token。

---

## 五、平台 B：Cloudflare Pages（推荐，免费且可连私有仓库）

**适合度：最适合本项目的免费方案。** 支持私有 GitHub 仓库、自动 HTTPS、全球 CDN、每次推送自动部署、可回滚、默认 `*.pages.dev` 域名长期有效；免费套餐无需绑定支付方式。

**需要你完成的步骤：**

1. 注册 / 登录 [Cloudflare](https://dash.cloudflare.com/)；
2. 左侧菜单 **Workers & Pages** → **Create**（或「创建应用程序」）→ 切换到 **Pages** 标签 → **Connect to Git**；
3. 点击 **Connect GitHub**，在 GitHub 弹出的授权页中登录并授权 Cloudflare Pages。建议选择 **Only select repositories** 并只勾选 `projectflow-ai`，授权后返回 Cloudflare；
4. 选择仓库 `projectflow-ai` → **Begin setup**；
5. 填写构建设置（其他保持默认）：
   - Project name：`projectflow-ai`（决定默认域名，若被占用会要求换名，例如 `projectflow-ai-demo`）
   - Production branch：`main`
   - Framework preset：`Vite`
   - Build command：`npm run build`
   - Build output directory：`dist`
   - 环境变量（可选，建议添加）：`NODE_VERSION` = `22`
6. 点击 **Save and Deploy**，等待 1–3 分钟构建完成；
7. 页面显示 **Success** 后，获得访问地址：

```text
https://<project-name>.pages.dev/
```

8. 用浏览器打开该地址自测（见第九节自检清单），即可作为 HR 访问链接。

> 说明：本项目使用 hash 路由，**不需要**配置 SPA 重定向（如 `_redirects`），默认静态托管即可；后续每次 `git push` 到 `main` 都会自动重新部署。

---

## 六、平台 C：Netlify（备选，免费且可连私有仓库）

**适合度：适合。** 免费套餐支持私有 GitHub 仓库、自动 HTTPS、`*.netlify.app` 默认域名。

**需要你完成的步骤：**

1. 注册 / 登录 [Netlify](https://app.netlify.com/)（可直接用 GitHub 账号登录）；
2. **Add new site** → **Import an existing project** → **Deploy with GitHub**；
3. 在 GitHub 授权页授权 Netlify（同样建议只授权 `projectflow-ai` 这一个仓库）；
4. 选择仓库后填写：
   - Branch to deploy：`main`
   - Build command：`npm run build`
   - Publish directory：`dist`
   - 环境变量（可选）：`NODE_VERSION` = `22`（Site configuration → Environment variables）
5. 点击 **Deploy site**，等待构建完成后得到：

```text
https://<site-name>.netlify.app/
```

6. 可在 **Site configuration → Domain management** 中修改默认二级域名（免费）。

---

## 七、平台 D：Vercel（备选）

**适合度：适合。** Hobby（免费个人）套餐支持私有仓库、自动 HTTPS、`*.vercel.app` 默认域名；Vercel 属于商业平台，需注意其 Hobby 套餐条款（仅限个人非商业用途，本项目为个人求职作品集，符合定位）。不要求绑定支付方式，若页面强制要求绑卡请直接改用平台 B / C。

**需要你完成的步骤：**

1. 用 GitHub 账号登录 [Vercel](https://vercel.com/)；
2. **Add New… → Project** → **Import Git Repository**，按提示授权 GitHub（可选择仅授权 `projectflow-ai`）；
3. 导入后确认配置：
   - Framework Preset：`Vite`（通常自动识别）
   - Build Command：`npm run build`
   - Output Directory：`dist`
   - Install Command：`npm ci`
   - Node.js Version：22.x（Settings → General 中可调整）
4. 点击 **Deploy**，完成后得到：

```text
https://<project-name>.vercel.app/
```

---

## 八、其他静态托管平台

由于产物是纯静态文件 + hash 路由 + 相对路径，**任何支持静态托管的平台都可以直接使用**，例如：

- **EdgeOne Pages（腾讯云，国内访问较友好）**：注册登录控制台 → Pages → 从 Git 仓库导入（授权 GitHub）→ 构建命令 `npm run build`、输出目录 `dist`、Node 22 → 部署后获得 `*.edgeone.app` 等默认域名。具体菜单名称以控制台当前版本为准。
- **对象存储静态网站（腾讯云 COS / 阿里云 OSS 等）**：本地 `npm run build` 后将 `dist/` 内全部文件上传到存储桶，开启静态网站托管即可（可能涉及实名认证与少量费用，本项目不推荐为了作品集产生费用）。
- **自有 Nginx / 虚拟主机**：把 `dist/` 内容放到站点根目录或任意子目录；无需 `try_files` 重写（hash 路由），示例：

```nginx
server {
  listen 80;
  server_name your-domain.example.com;
  root /var/www/projectflow-ai;   # 指向 dist 目录内容
  index index.html;
  location / {
    try_files $uri $uri/ /index.html;
  }
}
```

> 注意：不要用 `file://` 直接双击打开 `dist/index.html`，浏览器会因 CORS 拦截 ES Module；请务必通过 HTTP(S) 访问（上述任一免费平台都会提供 HTTPS 地址）。

---

## 九、部署后如何拿到 HR 可访问的网址 & 上线自检

### 9.1 网址形式

| 平台 | HR 可访问的网址 | 示例 |
| --- | --- | --- |
| Cloudflare Pages | `https://<project-name>.pages.dev/` | `https://projectflow-ai.pages.dev/` |
| GitHub Pages | `https://<用户名>.github.io/<仓库名>/` | `https://zhangsan.github.io/projectflow-ai/` |
| Netlify | `https://<site-name>.netlify.app/` | `https://projectflow-ai.netlify.app/` |
| Vercel | `https://<project-name>.vercel.app/` | `https://projectflow-ai.vercel.app/` |

- 建议在简历 / 作品集中写**根地址**（可带 `/#/` 后缀，如 `https://projectflow-ai.pages.dev/#/`），打开后会自动进入演示登录页，HR 点击「进入演示工作台」即可，**无需提供任何账号密码**。
- 建议用 **无痕窗口 / 手机浏览器** 各打开一次确认可访问（能验证没有依赖本机登录态或缓存）。
- 若面向中国大陆的 HR，GitHub Pages / Vercel 的默认域名在部分网络下可能较慢或不稳定：建议至少在一个上述平台部署，并**实际用手机流量测试**；必要时同时部署 Cloudflare Pages 与 EdgeOne Pages，提供两条链接互为备用。
- 本项目**未购买域名**，各平台默认 HTTPS 域名完全够用；如你已有自己的域名，可在各平台控制台的「Custom domain / 自定义域」中添加（需要你在域名服务商处按平台提示配置 CNAME 记录，属于你的账号操作，本项目不代为执行）。

### 9.2 上线自检清单（部署后逐项确认）

- [ ] 打开根地址自动跳到 `#/login`，页面显示「演示登录」与「进入演示工作台」；
- [ ] 点击按钮进入首页，看到 6 个 KPI 卡片、两张图表（项目进度、任务状态）、项目动态与待办；
- [ ] 左侧导航 10 个模块（项目总览、项目管理、任务管理、里程碑、风险管理、问题追踪、会议纪要、AI 助理、周报中心、关于项目）均可打开，右上角 / 每页页头可见「模拟演示」说明；
- [ ] 在浏览器地址栏直接改 hash（如 `#/risks`）后按 F5 刷新，页面正常显示而不是 404；
- [ ] 新建一条项目 / 任务，刷新页面后数据仍在（localStorage 持久化）；
- [ ] 在侧边栏底部或账号菜单点击「恢复初始演示数据」，数据回到初始状态；
- [ ] 周报中心可「导出 Markdown」，AI 助理可生成并复制/保存；
- [ ] 浏览器控制台（F12）无红色报错，Network 中无 404 资源；
- [ ] 手机或窄屏打开页面基本可用、无横向滚动条错位。

### 9.3 可选：接入真实大模型（不配置完全不影响部署）

默认部署即可使用全部演示功能（AI 走本地规则并在界面明确标注）。如后续想接入 DeepSeek 等模型，需另行部署一个**后端代理服务**（自有服务器 / 云函数，持有 API Key），再在静态托管平台的环境变量中添加 `VITE_AI_PROXY_URL` 与 `VITE_AI_MODEL` 后重新构建：

```bash
VITE_AI_PROXY_URL=https://<你的代理域名>/api/ai/proxy
VITE_AI_MODEL=deepseek-chat
```

- 这些 `VITE_*` 变量会在构建时内联到前端，**只能放代理地址和模型名，绝不能放 API Key**；
- 代理请求 / 响应的数据格式见 `README.md`「五、AI 接入说明（可选）」；
- 未配置或代理调用失败时，前端会自动回退本地规则并标注来源。

---

## 十、常见问题排查

| 现象 | 可能原因与处理 |
| --- | --- |
| 部署后页面空白、控制台报 `Failed to fetch dynamically imported module` 或资源 404 | 资源路径与部署路径不匹配。本项目 `base` 已是 `'./'`，请确认上传的是 `dist/` 内**全部内容**（含 `assets/` 目录）而不是只传了 `index.html`，并确认访问的是站点根地址或与仓库名一致的子路径。 |
| GitHub Pages 打开 404 | 检查 Settings → Pages 的 Source 是否为 **GitHub Actions**，以及 Actions 里 `Deploy to GitHub Pages` 是否成功；仓库为私有且账号免费时可能没有 Pages 选项，请改用 Cloudflare Pages。 |
| GitHub Actions 构建失败 | 检查构建日志：`npm ci` 是否因 `package-lock.json` 与 `package.json` 不一致失败（本地执行 `npm install` 后提交最新 lock 文件）；Node 版本是否低于 22（工作流已固定 22，只需确认未改动）。 |
| Cloudflare / Netlify 构建失败 | 确认 Build command 为 `npm run build`、Output directory 为 `dist`，并添加环境变量 `NODE_VERSION=22`；查看构建日志定位是依赖安装还是打包阶段出错。 |
| 刷新 404 | 本项目使用 hash 路由，正常不会出现。若你把路由改成了 history 模式才会出现，需要平台配置回退（Cloudflare Pages 可用 `_redirects`：`/* /index.html 200`，Netlify 可用 `_redirects` 或 `netlify.toml`，Vercel 用 `vercel.json` rewrites）。 |
| 页面打开后数据是旧的 / 想还原成初始演示数据 | 清理方式：点击页面内「恢复初始演示数据」；或清除该站点的浏览器 localStorage。数据保存在访问者本地浏览器，不会上传到任何服务器。 |
| 手机打不开或很慢 | 换一个平台（如 Cloudflare Pages / EdgeOne Pages）部署同一份代码；本项目部署不绑定任何单一平台。 |
| 国内访问 GitHub Pages 慢 | 属网络可达性问题，建议使用其他平台的默认域名作为主链接，并实测后选择最稳的给 HR。 |

---

## 十一、本次已为你完成的部署准备工作

- [x] 检查项目目录、源码、依赖与 `README.md`；
- [x] 校验 `package.json` 构建脚本与 `npm run build` 可执行性；
- [x] 校验 `vite.config.js` 的 `base: './'` 与子路径部署兼容性；
- [x] 校验路由模式为 hash，无刷新 404 风险；
- [x] 确认无写死的 `127.0.0.1` / `localhost` 接口地址、无密钥与隐私信息；
- [x] 重新生成 `dist/` 生产构建产物，并以「模拟子路径（`/projectflow-ai/`）」的方式对生产构建产物执行了冒烟测试；
- [x] 新增 `public/.nojekyll`（GitHub Pages 静态文件发布用）与 `.github/workflows/deploy.yml`（GitHub Pages 自动构建发布工作流）；
- [x] 本地初始化 Git 仓库（分支 `main`）并完成初始提交，**未添加远程、未推送、未公开**；
- [x] 本文档 `DEPLOY.md` 与 `README.md` 部署说明章节。

**以下操作必须由你在自己的账号下完成（本项目无权也不应代为操作）：**

- [ ] 在 GitHub 创建私有仓库并推送（第三节）；
- [ ] 选一个静态托管平台注册/登录并完成 GitHub 授权、导入仓库、填写构建参数（第四~七节任一）；
- [ ] 部署完成后用浏览器与手机自测，把平台给你的 HTTPS 地址放进简历。

> 声明：ProjectFlow AI 为个人作品集模拟演示项目，「星云智能科技」、人员及所有项目数据均为虚构，不代表任何真实企业或真实项目经历；AI 输出默认由前端本地规则生成并明确标注，不构成真实大模型能力。
