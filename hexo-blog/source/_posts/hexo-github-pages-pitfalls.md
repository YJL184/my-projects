---
title: 从零搭建个人博客：Hexo + GitHub Pages 踩坑实录
date: 2026-11-30 20:00:00
tags: [Hexo, GitHub Pages, 建站, 大学生]
categories: 技术笔记
description: 从零搭建 Hexo + Butterfly + GitHub Pages 的完整过程：权限、YAML、网络、依赖解析、.nojekyll 与部署密钥等踩坑记录，附可直接对照的排查表和发布前检查清单。
---

最近终于把个人博客搭起来了，地址是 [yjl184.github.io](https://yjl184.github.io)。整个过程说长不长，但坑一个接一个——从权限报错、YAML 格式、网络连不上 GitHub，到最后发现是自己把用户名看错了一个字母。

这篇文章把完整过程和踩过的坑记录下来，希望能帮到同样想建博客的同学。全程免费、不需要服务器，预计 30–60 分钟能搞定。

<!-- more -->

## 这套方案到底划不划算

先把账算清楚，省得你搭到一半才发现不合适。

**你得到的：**

- 一个自己的域名（`用户名.github.io`），GitHub 免费托管，无限流量
- 文章用 Markdown 写，文件都在本地，随时能迁走
- 顺带把 Git、命令行、YAML 这些绕不开的基础练了一遍
- 没有服务器要维护，没有数据库要备份，也不会半夜被"服务挂了"叫醒

**你要接受的代价：**

| 限制 | 现实影响 | 变通做法 |
| --- | --- | --- |
| 没有后端 | 评论、搜索、访问统计都得外挂第三方 | 评论用 utterances（存 GitHub Issues）、搜索用 `hexo-generator-searchdb`、统计用不蒜子 |
| 构建在本机 | 换台电脑就没法发文章 | 把源码推到私有仓库，或干脆接受"一台机器写" |
| 每次改动都要重新生成 | 忘了 `hexo g -d` 就等于没改 | 见文末「日常发布流程」 |
| 静态站不跑逻辑 | 做不到登录、投稿这类功能 | 这种需求本来就不该用静态博客 |

对大学生写技术笔记来说，这些代价都不痛。**真正的风险不是选错工具，是搭完了不写。**

## 准备环境

先把几样工具装好：

- 注册 [GitHub](https://github.com) 账号（有的跳过）
- 安装 [Node.js](https://nodejs.org) LTS 版本（18 或 20 都行）
- 安装 [Git](https://git-scm.com/downloads)
- 安装编辑器 [VS Code](https://code.visualstudio.com/)（可选但推荐）

装完在终端验证一下：

```bash
node -v        # 显示 v18.x / v20.x 即可
npm -v
git --version
```

> 关于 Node 版本：Hexo 7.x 官方要求 Node ≥ 14，并不是"只能 18/20"。我在 Node 22/24 上也跑通了整站。**但如果你遇到莫名其妙的报错，第一件事确实是换回 LTS 再试**——这个排查顺序是对的，能省掉大量时间。

## 本地初始化

**第一步千万注意：不要在 `C:\Windows\System32` 下建项目！** 那是 Windows 系统保护目录，没有写权限，会报 `EPERM: operation not permitted` 或 `Permission denied`。我一开始就栽在这里，还以为是 Hexo 装错了。每次新开 PowerShell，先执行：

```powershell
cd ~
pwd
```

看到路径变成 `C:\Users\你的用户名` 再往下走。然后依次：

```bash
npm install -g hexo-cli        # 全局安装 Hexo
hexo init my-blog              # 创建项目
cd my-blog
npm install                    # 安装依赖
hexo s                         # 本地启动
```

浏览器打开 `http://localhost:4000`，看到默认博客页面就成功了。按 `Ctrl+C` 停掉服务器继续下一步。

> **`hexo s` 默认会把站点暴露到局域网。** Hexo 的 `--ip` 参数默认是 `0.0.0.0`，意思是同一 Wi-Fi 下任何设备都能访问你的 `http://你的内网IP:4000`。自己家无所谓，在图书馆、宿舍、咖啡厅就有点尴尬了。加上 `-i 127.0.0.1` 只监听本机：
>
> ```bash
> hexo s -i 127.0.0.1
> ```
>
> 我把 `package.json` 里的脚本改成了 `"server": "hexo server -i 127.0.0.1"`，以后 `npm run server` 就不会再外泄。

> 如果 `hexo init` 卡在 `Cloning hexo-starter...` 或报 `Connection was reset`，不用慌——国内连 GitHub 常见问题，Hexo 会自动用内置模板继续（`Copying data instead`），最后出现 `Good luck!` 就是成功。

## 换个主题（Butterfly）

默认主题比较简陋，推荐换成 Butterfly，功能全、美观、对中文友好。

```bash
npm install hexo-theme-butterfly --save
npm install hexo-renderer-pug hexo-renderer-stylus --save
```

打开项目根目录的 `_config.yml`，把 `theme:` 那行改成：

```yaml
theme: butterfly
```

### 这里有个我卡了很久的认知坑：主题配置到底放哪

网上一半的教程会让你把配置复制到 `source/_data/butterfly.yml`——**这是 NexT 主题的老习惯，对 Butterfly 不生效**。`source/_data/` 是给自定义数据用的（`site.data.xxx`），主题根本不读它。

Butterfly 是 npm 包安装的，**没有 `themes/butterfly/` 目录**，它的配置按 Hexo 约定读项目根目录的 `_config.butterfly.yml`。所以正确做法是：

```bash
# 把主题自带的默认配置复制到项目根目录
cp node_modules/hexo-theme-butterfly/_config.yml _config.butterfly.yml
```

改完之后你手上会有三份配置，优先级从低到高：

| 文件 | 作用 | 要不要改 |
| --- | --- | --- |
| `node_modules/hexo-theme-butterfly/_config.yml` | 主题默认值，升级主题时会被覆盖 | ❌ 别碰 |
| `_config.butterfly.yml`（根目录） | 站点级主题配置，覆盖上面的默认值 | ✅ 主要改这个 |
| `_config.yml`（根目录） | Hexo 主配置：标题、URL、permalink、部署 | ✅ 改站点信息用这个 |

> 也就是说：**改头像、导航、侧栏、配色，改 `_config.butterfly.yml`；改站点标题、作者、部署地址，改 `_config.yml`。** 改主题目录里的原文件不生效（下次 `npm install` 还会被覆盖）。

> 另一个高频坑是 YAML 语法：冒号后**必须有一个空格**（`title: 我的博客` ✅ / `title:我的博客` ❌），层次缩进统一用空格不能用 Tab，冒号后面要写中文就加引号。写错会报 `FATAL: can not read a block mapping entry`。

改完再 `hexo s`，确认主题生效。

## 写第一篇文章

```bash
hexo new "我的第一篇文章"
```

编辑 `source/_posts/我的第一篇文章.md`，用 Markdown 写作。开头有 front-matter：

```markdown
---
title: 我的第一篇文章
date: 2026-11-16 20:00:00
tags: [记录]
categories: 随笔
---

正文从这里开始，支持 **粗体**、列表、代码块、图片等 Markdown 语法。
```

> **图片技巧**：在 `_config.yml` 设置 `post_asset_folder: true`，之后 `hexo new` 会同时建一个同名文件夹，把图片放进去，用 Hexo 内置的 `asset_img` 标签引用（标签里写"文件名 + 说明"，用花括号百分号包起来），能避免路径错乱。也可以直接用相对路径 `![](图片名.png)`。
>
> 顺带一提：这类花括号标签**写在代码块里也照样会被解析执行**，所以想展示标签本身长什么样，得用 `raw` 标签转义，否则构建会直接报错。

> **文件名会变成 URL。** 默认 `permalink: :year/:month/:day/:title/` 里的 `:title` 取的是文件名。用中文文件名，URL 就会变成一长串 `%E4%BB%8E%E9%9B%B6...`。想分享时好看，就用英文文件名 + 中文标题：
>
> ```bash
> hexo new hexo-github-pages-pitfalls
> # 然后把 front-matter 里的 title 写成中文
> ```

## 部署到 GitHub Pages

### 建仓库

在 GitHub 新建**公开**仓库，名称必须是 `你的用户名.github.io`——比如用户名是 `zhangsan`，仓库就叫 `zhangsan.github.io`。这是硬性规定，名字不对就一定 404。留空即可，什么都别加。

### 配置部署

安装部署插件：

```bash
npm install hexo-deployer-git --save
```

编辑 `_config.yml` 底部：

```yaml
url: https://你的用户名.github.io
deploy:
  type: git
  repo: https://github.com/你的用户名/你的用户名.github.io.git
  branch: main
```

> 这里我踩了整个过程中最隐蔽的一个坑：我把用户名 `YJL184` 看成了 `YIL184`（I 和 J 在截图里太像了），照着抄进配置，结果 GitHub 一直报 `Repository not found`。**配置前一定要去 GitHub 地址栏或头像菜单核对清楚真实用户名**，改的时候用编辑器的 `Ctrl+H` 全部替换，避免改漏。

### 用部署密钥，别用账号密钥（重要）

如果你走 SSH 路线（下面会讲为什么国内经常必须走），一个很容易被忽略的问题是：**默认用的 `~/.ssh/id_ed25519` 是账号级密钥，能推你名下所有仓库。** 万一它泄露，影响面是整个账号。

正确做法是给这一个仓库单独配一把 deploy key：

```bash
# 1. 生成专用密钥（文件名按用途起，示例用占位）
ssh-keygen -t ed25519 -f ~/.ssh/id_ed25519_deploy -N ""

# 2. 复制公钥内容
cat ~/.ssh/id_ed25519_deploy.pub
```

> 这里的 `-N ""` 表示不设口令——因为要供自动部署使用，每次输口令不现实。**但正因为没有口令，才更要把它的作用域限制到一个仓库**：这就是上面那段"别用账号级密钥"的理由。口令保护的是"文件被拷走"，作用域保护的是"拷走之后能干什么"，后者对自动化的部署密钥更关键。

然后去仓库 **Settings → Deploy keys → Add deploy key**，粘贴公钥，**务必勾选 `Allow write access`**（不勾只能读，部署会失败）。

接着在 `~/.ssh/config` 里加一个别名，让部署固定用这把钥匙：

```text
Host github-blog
  HostName ssh.github.com
  Port 443
  User git
  IdentityFile ~/.ssh/id_ed25519_deploy
  IdentitiesOnly yes
```

最后把部署地址换成这个别名：

```yaml
deploy:
  repo: git@github-blog:你的用户名/你的用户名.github.io.git
```

这样即使这把钥匙被拷走，攻击者也只能动这一个仓库（而且里面只是构建出来的 HTML）。

### 一键部署

```bash
hexo g -d
```

看到 `Deploy done: git` 就成功了。浏览器访问 `https://你的用户名.github.io`，首次部署可能要等 1–2 分钟。如果 404，去仓库 **Settings → Pages → Build and deployment → Source** 确认选的是 `main` 分支 / `/(root)`。

> 部署这一步我卡了最久：git 命令行连不上 GitHub（`Failed to connect to github.com port 443`），但网页能打开。这是因为浏览器和命令行走的是两套网络。国内的解法有三个，按省事程度排：
>
> 1. **Watt Toolkit 加速**：开「网络加速」勾选 GitHub → 一键加速，它改 hosts，git 也读 hosts，`hexo g -d` 就能通
> 2. **配置 git 代理**：`git config --global http.proxy http://127.0.0.1:7890`（有 Clash 等代理软件时）
> 3. **SSH over 443**：生成密钥加到 GitHub，再建 `.ssh/config` 指定走 443 端口（22 端口国内常被封），最后把 repo 改成 SSH 地址

## 上线后才发现的三个坑（进阶）

前四个坑是建站时踩的，下面这三个是"网站已经能访问了"之后才暴露的。共同特点是：**构建不报错，但结果是错的**——比报错难查得多。

### 坑五：依赖装好了，主题功能却在静默失效

如果你用 pnpm 装依赖，构建日志里会混进这么一行：

```text
ERROR Script load failed: node_modules/hexo-theme-butterfly/scripts/common/postDesc.js
Error: Cannot find module 'hexo-util'
```

然后 `hexo g` 依然"成功"，页面也出得来——**但文章摘要、相关推荐这类主题功能是坏的**。原因：pnpm 默认用隔离布局，配合 Windows 的目录联接，主题脚本用裸模块名 `require('hexo-util')` 解析不到。

解法是让 pnpm 用平坦布局。**这里有个容易踩空的点**：网上教程普遍让你在 `.npmrc` 里写 `node-linker=hoisted`，但 pnpm 10.15 起这类设置迁移到了 `pnpm-workspace.yaml`，我在 pnpm 11 上实测 `.npmrc` 的写法**完全不生效**（装完 `hexo-util` 依然不在顶层）。正确写法是在项目根目录建 `pnpm-workspace.yaml`：

```yaml
nodeLinker: hoisted
```

重装依赖后依赖被提升到 `node_modules` 顶层，和 npm 安装效果一致。另外 `scripts/` 里自己的插件如果也 `require('hexo-util')`，建议顺手加个 try/catch 退化实现——否则这个依赖一挂，构建会报 `unknown block tag`，错误信息完全指不到根因。

**教训**：构建成功 ≠ 构建正确。日志里的 `ERROR` 行哪怕后面是 `Generated: xx files`，也要回去看。

### 坑六：`.nojekyll` 加了却没生效

GitHub Pages 默认会对部署分支跑一遍 Jekyll。Jekyll 会跳过 `_` 开头的目录、忽略点文件，可能把你的产物改得面目全非。标准解法是放一个空的 `.nojekyll` 到站点根目录。

但我放了两次都没用：

1. **第一次**：放在 `source/.nojekyll` —— Hexo 会忽略点开头的源文件，构建出来根本没有这个文件。改成用 generator 直接产出路由。
2. **第二次**：文件生成了，但部署分支里还是没有 —— `hexo-deployer-git` 默认 `ignore_hidden: true`，把 public 里的点文件全跳过了。要在 `_config.yml` 里加：

```yaml
deploy:
  ignore_hidden: false
```

**教训**：部署链路上有两道"隐藏文件过滤"（Hexo 源文件、deployer 拷贝），任何一环都会让你以为加了其实没加。验证方法是直接看部署分支：`git -C .deploy_git ls-tree -r --name-only HEAD`。

### 坑七：改首页之后，sitemap 少了页面

我把首页从"文章列表"改成自定义门面（`index_generator.path: 'posts'`，文章列表挪到 `/posts/`），结果 `sitemap.xml` 同时出现两个问题：站点根路径**重复两次**，而 `/posts/` **完全缺失**。

原因是 `hexo-generator-sitemap` 从 `locals.posts + locals.pages` 收集 URL，而它的内置模板里还**硬编码**了一条站点根条目；`/posts/` 是 generator 产出的，不属于 posts 也不属于 pages，所以收不到。

解法是用插件支持的模板扩展点，自己写一份模板：

```yaml
sitemap:
  path: sitemap.xml
  template: ./sitemap-template.xml   # 去掉硬编码的根条目，补上 /posts/
```

**教训**：改了路由结构，一定要顺手检查 `sitemap.xml`、`robots.txt` 和导航链接。搜索引擎不会告诉你"少了一页"，它只是不收录。

## 常见问题排查

按出问题的阶段分组，遇到时对照着查。

### 环境与命令

| 现象 | 原因 | 解决 |
| --- | --- | --- |
| `EPERM: operation not permitted` | 项目建在了受保护目录（如 `System32`） | **换到用户目录**（`C:\Users\你的用户名\`）重建，别用管理员权限硬扛 |
| `hexo s` 报 Node 版本错误 | Node 版本不兼容 | 换 Node 18/20 LTS（Hexo 7 要求 ≥ 14） |
| 终端能上网，git 却连不上 | 浏览器和命令行走不同网络 | 见「一键部署」里的三个解法 |
| `Failed to connect to github.com port 443` | 国内网络连不上 GitHub | Watt Toolkit / git 代理 / SSH over 443 |
| `Repository not found` | 用户名拼错，或 git 无登录凭证 | 核对用户名；改用 SSH 密钥 |
| SSH 报 `port 22: Connection refused` | 22 端口被封，config 未生效 | `.ssh/config` 里走 443 端口 |

### 构建与主题

| 现象 | 原因 | 解决 |
| --- | --- | --- |
| `FATAL: can not read a block mapping entry` | 冒号后缺空格 / 用了中文标点 / Tab 缩进 | 写成 `key: value`，冒号后有空格，缩进用空格 |
| 主题样式全丢 | 缺渲染器 | 装 `hexo-renderer-pug` 和 `hexo-renderer-stylus` |
| 改了主题配置没反应 | 改的是 `node_modules` 里的默认配置 | 改根目录 `_config.butterfly.yml` |
| `Script load failed ... Cannot find module` | pnpm 隔离布局导致依赖解析失败 | `.npmrc` 加 `node-linker=hoisted` 后重装 |
| 构建成功但功能不对 | 没看日志里的 ERROR | 全文搜 `ERROR` / `FATAL`，别只看最后一行 |

### 部署与显示

| 现象 | 原因 | 解决 |
| --- | --- | --- |
| 部署后 404 | 仓库名不对 / Pages 分支没选对 | 仓库名必须 `用户名.github.io`，Source 选 `main` / `(root)` |
| 图片本地能看、线上挂 | 路径问题 | 开 `post_asset_folder`，用 `asset_img` 标签 |
| `hexo d` 报权限错误 | Git 凭证问题 | 装 Git Credential Manager，或改用 SSH + deploy key |
| `.nojekyll` 没进部署分支 | deployer 跳过隐藏文件 | `deploy.ignore_hidden: false` |
| 部署"成功"但页面没变 | CDN 缓存还没过期 | 等 2–3 分钟再刷；改首页时尤其明显 |
| **改了信息、网站没变化** | **最常见**：只保存没重新部署 | 改完必须 `hexo g -d`；本地 `hexo s` 的变化不算数；浏览器用无痕窗口排除缓存；还不行 `hexo clean && hexo g -d` |

## 发布前花 30 秒确认这几件事

比出事后再查便宜得多：

1. `hexo g` 的日志里没有 `ERROR` / `FATAL`
2. 浏览器无痕窗口打开线上地址，不是 `localhost:4000`
3. 手机上也打开看一眼——侧栏、代码块横向滚动经常只在窄屏出问题
4. 唯一改动是文章时，确认文章链接没变（`permalink` 别乱动，旧链接一改，外部分享全断）
5. 改了路由结构时，顺手访问 `/sitemap.xml`，确认页面数对得上

## 日常发布流程

博客建好之后，日常就三条命令：

```bash
hexo new "文章标题"     # 新建文章
hexo s                  # 本地预览
hexo g -d               # 生成并部署（写完后常用这条）
```

记住一条核心原则：**Hexo 是静态博客，网站显示的是生成后的静态文件，不是你编辑的源文件。** 所以无论改名字、头像还是文章内容，改完都必须重新 `hexo g -d` 才会同步到线上，只保存不部署网站永远不会变——这是新手最容易踩的坑。

## 写在最后

回头看，从权限报错到成功上线，一共解决了十几个问题：System32 权限、YAML 格式、Git 身份、网络连不上、22 端口被封、缓存不生效、用户名看错、依赖静默失效、`.nojekyll` 不生效、sitemap 缺页……

这些坑每一个都是真实开发者会遇到的。趟过来的过程虽然折腾，但也确实学到了东西：**报错信息是最诚实的老师，而"构建成功"从来不代表"结果正确"**。

如果你也想建个人博客，我的建议是：**别在工具选择上纠结太久，先用 Hexo + GitHub Pages 上线，然后一篇一篇写下去。** 重要的是开始写并坚持下去，而不是把博客搭得多炫酷。
