# 个人技术博客 · Hexo + Butterfly + GitHub Pages

> 一个零成本、零后端的个人技术博客：用 Markdown 写文章，一条命令发布到 GitHub Pages，含自定义首页作品索引、深浅色主题与发文前敏感信息自检。

[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)
[![在线站点](https://img.shields.io/badge/%E5%9C%A8%E7%BA%BF-yjl184.github.io-4a6cf7?style=flat-square)](https://yjl184.github.io/)

**[👉 在线访问 yjl184.github.io](https://yjl184.github.io/)**

![首页 · 浅色模式](./docs/home-desktop.png)

![首页 · 深色模式](./docs/home-dark.png)

## ✨ 特性

- **攒出一个作品索引首页**：把项目、最新文章、技术栈、在学清单聚合成一个门面页，数据写在 YAML 里，改文案不用动模板
- **一条命令发布**：`hexo g -d` 生成静态文件并推送到 GitHub Pages，无需服务器、无需数据库
- **明暗双主题跟随系统**：一套 CSS 令牌同时管浅色和深色，切换时无闪白
- **移动端适配到 390px**：窄屏下侧栏收敛、代码块横向滚动、卡片单列
- **站内搜索与代码复制**：搜索索引由 `hexo-generator-searchdb` 自己生成，代码块一键复制，两者都不依赖第三方服务
- **友链页开箱可用**：`type: link` 页面 + `source/_data/link.yml` 分组管理，加一条友链只需在 YAML 里补一行
- **发文前自动查泄露**：`before_generate` 钩子扫描文章里的密钥、邮箱、手机号、本机路径，命中高危会醒目告警
- **SEO 基础齐备**：自定义 sitemap、Atom 订阅、robots.txt、Open Graph、结构化数据
- **无第三方框架**：全站没有一个前端 JS 框架，首屏只有主题自带的少量脚本

## 🛠 技术栈

| 层次 | 技术 |
| --- | --- |
| 静态生成 | Hexo 7.3.0 |
| 主题 | Butterfly 5.7.2（npm 包安装，无 `themes/` 目录） |
| 模板 / 样式 | Pug + Stylus + EJS + Marked |
| 部署 | hexo-deployer-git → GitHub Pages（SSH deploy key） |
| 辅助插件 | hexo-generator-sitemap、hexo-generator-feed、hexo-wordcount、hexo-generator-searchdb |
| 访问统计 | 不蒜子（第三方，带"取不到就隐藏"兜底） |

## 🚀 快速开始

```bash
# 1. 克隆（本仓库包含多个项目，博客在 hexo-blog/ 目录）
git clone https://github.com/YJL184/my-projects.git
cd my-projects/hexo-blog

# 2. 安装依赖
pnpm install          # 或 npm install（npm 天然是平坦布局，无需额外配置）

# 3. 本地预览
npx hexo server -i 127.0.0.1
```

浏览器打开 `http://localhost:4000` 即可。

生成静态文件：

```bash
npx hexo clean && npx hexo generate    # 产物在 public/
```

> **想复刻成自己的站？** 改这三处：
> 1. `_config.yml` 的 `url` 和 `deploy.repo`（仓库里写的是作者专用的 SSH 别名 `github-blog`，要换成自己的）
> 2. `_config.butterfly.yml` 的 `social`、`avatar.img`
> 3. `source/_data/profile.yml` 与 `projects.yml`（首页展示的内容）

## 📁 目录结构

```
hexo-blog/
├── _config.yml              # Hexo 主配置（站点信息、permalink、部署）
├── _config.butterfly.yml    # 主题配置，覆盖主题默认值（不碰 node_modules）
├── sitemap-template.xml     # 自定义 sitemap 模板
├── pnpm-workspace.yaml      # 固定 nodeLinker: hoisted（解决依赖解析问题）
├── source/
│   ├── _posts/              # 文章（Markdown）
│   ├── _data/               # 首页数据：profile.yml / projects.yml
│   ├── css/                 # custom.css（全站细节）、home-index.css（门面页）
│   └── img/                 # 头像、图标
├── scripts/                 # 构建期钩子
│   ├── home-index.js        #   首页区块生成（tag 插件）
│   ├── nojekyll.js          #   产出 .nojekyll
│   ├── email-obfuscate.js   #   邮箱实体化
│   └── preflight.js         #   发文前敏感信息检查
├── scaffolds/               # 新文章骨架
└── docs/                    # README 截图
```

## 💡 设计思路

三个关键决策，详细权衡写在博客复盘里：

- **首页聚合用「构建期 tag 插件」，不用前端拉数据**：`{% home_index %}` 在 `hexo generate` 时就把文章、分类、项目渲染成静态 HTML。结果是首屏零请求、对搜索引擎友好，代价是改首页结构要重新构建——对一个静态博客，这个交换很划算。
- **不建 `themes/` 目录**：主题走 npm 包，所有定制收敛到根目录 `_config.butterfly.yml` + `source/css/*.css`。这样 `pnpm update` 升级主题时，自己的改动一行都不会被覆盖。
- **把"发文前检查"做成构建钩子**：泄露检查靠自觉一定会漏，挂到 `before_generate` 上就是每次发布必跑；报告对命中片段打码，避免检查日志本身变成新的泄露源。

📖 **完整复盘**：[《从零搭建个人博客：Hexo + GitHub Pages 踩坑实录》](https://yjl184.github.io/2026/11/30/hexo-github-pages-pitfalls/) —— 包含权限、YAML、依赖解析、`.nojekyll`、部署密钥等十几个坑的排查记录。

## ❓ 常见问题

**Q: 首页只有文章列表，没有门面页？**
A: 检查 `_config.yml` 里 `index_generator.path` 是否为 `posts`，以及 `source/index.md` 是否存在。两者都在，门面才占 `/`，文章列表才在 `/posts/`。

**Q: `pnpm install` 之后构建报 `Cannot find module 'hexo-util'`？**
A: 本仓库已带 `pnpm-workspace.yaml`（`nodeLinker: hoisted`），正常不会有这个问题。如果被删掉，pnpm 的隔离布局会让主题脚本解析不到依赖，表现为构建"成功"但摘要等功能静默失效。

> 注意：这项配置必须写在 `pnpm-workspace.yaml` 里。旧教程普遍教的 `.npmrc` 里写 `node-linker=hoisted`，在 pnpm 11 上实测**不生效**。

**Q: 主题样式全丢？**
A: 缺渲染器，`pnpm add hexo-renderer-pug hexo-renderer-stylus`。

**Q: `hexo deploy` 报 `Permission denied (publickey)`？**
A: `deploy.repo` 用的是作者本机的 SSH 别名，且对应一把仓库级 deploy key。复刻时改成 `git@github.com:你的用户名/你的用户名.github.io.git`，或在仓库 Settings → Deploy keys 里配自己的公钥并勾选 **Allow write access**。

## 🔧 维护说明

本目录是从本地博客仓库同步来的镜像，由博客仓库根目录的 `sync-to-projects.ps1` 生成：

- **受管文件**（配置文件、`scripts/`、`source/`、`scaffolds/`）每次同步整体覆盖，不要直接改这里
- **非受管资产**（`README.md`、`LICENSE`、`docs/`）只存在于本仓库，同步时原样保留

改内容 → 改博客仓库再同步；改文档 → 直接改这里。
## 📄 License

[MIT](LICENSE) © 2026 YJL184

---

👋 我是 Mr杨，计算机学院学生，最近在补 C 语言、Linux 与计算机网络的基础。
更多项目复盘与技术笔记见 [我的博客](https://yjl184.github.io/)。
