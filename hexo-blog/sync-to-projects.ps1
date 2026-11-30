<#
.SYNOPSIS
    把当前博客源码同步到 my-projects 仓库的 hexo-blog/ 目录。

.DESCRIPTION
    每次发布文章后，用它把博客源码镜像一份到 GitHub 的 my-projects 仓库，
    保持两边一致。流程：

        临时克隆 my-projects
          → 清空受管文件（配置 / scripts / source / scaffolds）
          → 从博客仓库复制最新源码
          → 校验 hexo-blog/README.md 仍符合模板要求
          → 有变更就提交并推送
          → 删除临时克隆

    README.md、LICENSE、docs/ 不由本脚本管理：它们是文档资产，
    只保存在 my-projects 仓库里，同步时原样保留、不会被覆盖。

.PARAMETER Message
    自定义提交信息。默认 "Sync blog source: yyyy-MM-dd HH:mm"。

.PARAMETER DryRun
    只克隆并对比，不提交、不推送，结束后删除临时目录。

.PARAMETER KeepWorkDir
    保留临时克隆目录，便于排查失败原因。

.PARAMETER Force
    跳过"镜像副本自检"。脚本会被同步进 my-projects 作为镜像，
    在镜像里误跑会把镜像当源反向同步，所以默认禁止，除非明确知道在做什么。

.EXAMPLE
    pwsh -File .\sync-to-projects.ps1 -DryRun

.EXAMPLE
    pwsh -File .\sync-to-projects.ps1 -Message "Update blog: 新增文章《xxx》"
#>
[CmdletBinding()]
param(
    [string]$Message,
    [switch]$DryRun,
    [switch]$KeepWorkDir,
    [switch]$Force
)

$ErrorActionPreference = 'Stop'
Set-StrictMode -Version Latest

# ---------- 配置 ----------
$BlogDir    = $PSScriptRoot
$RepoUrl    = 'git@github.com:YJL184/my-projects.git'
$RepoName   = 'my-projects'
$ProjectDir = 'hexo-blog'          # 仓库里的项目子目录
$WorkRoot   = Join-Path $env:TEMP 'blog-sync-work'

# 受管：每次同步整体替换（相对博客仓库根目录）
$ManagedFiles = @(
    '_config.yml',
    '_config.butterfly.yml',
    'package.json',
    'pnpm-lock.yaml',
    'pnpm-workspace.yaml',
    '.gitignore',
    'sitemap-template.xml',
    'sync-to-projects.ps1'   # 脚本自身也纳入同步，避免只在本地硬盘存一份
)
$ManagedDirs = @('scripts', 'source', 'scaffolds')

# README 模板要求的必备小节（用于校验，不修改内容）
$RequiredReadmeParts = @(
    @{ Name = '一句话简介'; Pattern = '(?m)^>\s' },
    @{ Name = '特性';       Pattern = '(?m)^##\s*.*特性' },
    @{ Name = '技术栈';     Pattern = '(?m)^##\s*.*技术栈' },
    @{ Name = '快速开始';   Pattern = '(?m)^##\s*.*快速开始' },
    @{ Name = '目录结构';   Pattern = '(?m)^##\s*.*目录结构' },
    @{ Name = '设计思路';   Pattern = '(?m)^##\s*.*设计思路' },
    @{ Name = '常见问题';   Pattern = '(?m)^##\s*.*常见问题' },
    @{ Name = 'License';    Pattern = '(?m)^##\s*.*License' }
)

function Write-Step($text) { Write-Host "`n==> $text" -ForegroundColor Cyan }
function Write-Ok($text)   { Write-Host "    ✓ $text" -ForegroundColor Green }
function Write-Warn2($text){ Write-Host "    ! $text" -ForegroundColor Yellow }
function Fail($text)       { Write-Host "`n✗ $text" -ForegroundColor Red; exit 1 }

# ---------- 0. 前置检查 ----------
Write-Step "检查本地博客仓库"
if (-not (Test-Path (Join-Path $BlogDir '_config.yml'))) {
    Fail "没找到 _config.yml，请在博客仓库根目录运行本脚本（当前：$BlogDir）"
}
if (-not (Test-Path (Join-Path $BlogDir 'source\_posts'))) {
    Fail "没找到 source\_posts，路径不像博客仓库根目录（当前：$BlogDir）"
}
Write-Ok "博客仓库：$BlogDir"

# 本脚本会被同步进 my-projects 作为镜像；若在镜像里运行，会把镜像当源反向同步
if (-not $Force) {
    $parentGit = Join-Path (Split-Path $BlogDir -Parent) '.git'
    if (Test-Path $parentGit) {
        Fail @"
当前脚本位于一个 git 仓库内（$parentGit），这是 my-projects 里的镜像副本。
同步请在博客仓库根目录运行原件；确实要强行运行请加 -Force。
"@
    }
}

if (Test-Path $WorkRoot) { Remove-Item $WorkRoot -Recurse -Force }

# ---------- 1. 克隆 ----------
Write-Step "克隆 $RepoName（浅克隆）"
New-Item -ItemType Directory -Force -Path $WorkRoot | Out-Null
$clone = Join-Path $WorkRoot $RepoName
& git clone --depth 1 --quiet $RepoUrl $clone 2>&1 | ForEach-Object { Write-Host "    $_" }
if ($LASTEXITCODE -ne 0) { Fail "克隆失败。检查网络/SSH 是否可用（git@github.com 是否已配置密钥）" }
Write-Ok "已克隆到 $clone"

$proj = Join-Path $clone $ProjectDir
if (-not (Test-Path $proj)) {
    New-Item -ItemType Directory -Force -Path $proj | Out-Null
    Write-Warn2 "仓库里没有 $ProjectDir/，已新建"
}

# ---------- 2. 清空受管内容（保留 README / LICENSE / docs）----------
Write-Step "清理上一次同步的受管文件"
foreach ($f in $ManagedFiles) {
    $target = Join-Path $proj $f
    if (Test-Path $target) { Remove-Item $target -Force }
}
foreach ($d in $ManagedDirs) {
    $target = Join-Path $proj $d
    if (Test-Path $target) { Remove-Item $target -Recurse -Force }
}
Write-Ok "已清空 $($ManagedFiles.Count) 个文件和 $($ManagedDirs.Count) 个目录"

# ---------- 3. 复制源码 ----------
Write-Step "复制博客源码"
$copied = 0
foreach ($f in $ManagedFiles) {
    $src = Join-Path $BlogDir $f
    if (Test-Path $src) {
        Copy-Item -LiteralPath $src -Destination (Join-Path $proj $f) -Force
        $copied++
    } else {
        Write-Warn2 "源文件不存在，跳过：$f"
    }
}
foreach ($d in $ManagedDirs) {
    $src = Join-Path $BlogDir $d
    if (Test-Path $src) {
        Copy-Item -LiteralPath $src -Destination (Join-Path $proj $d) -Recurse -Force
        $copied++
    } else {
        Write-Warn2 "源目录不存在，跳过：$d"
    }
}
Write-Ok "复制完成：$copied 项"

# ---------- 4. 校验 README 仍符合模板 ----------
Write-Step "校验 $ProjectDir/README.md"
$readme = Join-Path $proj 'README.md'
if (-not (Test-Path $readme)) {
    Write-Warn2 "README.md 不存在！请在仓库里补一份（模板要求：是什么 / 怎么用 / 效果如何）"
} else {
    $content = Get-Content $readme -Raw
    $missing = @()
    foreach ($part in $RequiredReadmeParts) {
        if ($content -notmatch $part.Pattern) { $missing += $part.Name }
    }
    if ($missing.Count -eq 0) {
        Write-Ok "模板要求的 8 个板块齐全"
    } else {
        Write-Warn2 ("缺少板块：" + ($missing -join '、') + " —— 建议补齐后再发布")
    }
    if (-not (Test-Path (Join-Path $proj 'docs'))) {
        Write-Warn2 "没有 docs/ 目录，README 里的截图会 404"
    } else {
        $shots = Get-ChildItem (Join-Path $proj 'docs') -File -ErrorAction SilentlyContinue
        Write-Ok "docs/ 里有 $($shots.Count) 个文件"
    }
}

# ---------- 5. 提交 + 推送 ----------
Write-Step "检查变更"
& git -C $clone add -A
$changes = & git -C $clone status --porcelain
if (-not $changes) {
    Write-Ok "两边已一致，没有需要提交的变更"
} else {
    $files = ($changes | Measure-Object).Count
    Write-Host "    变更文件数：$files"
    $changes | Select-Object -First 8 | ForEach-Object { Write-Host "      $_" }
    if ($files -gt 8) { Write-Host "      …（其余 $($files - 8) 个省略）" }

    if ($DryRun) {
        Write-Warn2 "DryRun 模式：不提交、不推送"
    } else {
        $msg = if ($Message) { $Message } else { "Sync blog source: $(Get-Date -Format 'yyyy-MM-dd HH:mm')" }
        Write-Step "提交并推送"
        & git -C $clone commit --quiet -m $msg
        if ($LASTEXITCODE -ne 0) { Fail "git commit 失败" }
        & git -C $clone push --quiet origin HEAD:main 2>&1 | ForEach-Object { Write-Host "    $_" }
        if ($LASTEXITCODE -ne 0) { Fail "git push 失败（临时目录已保留：$clone）" }
        Write-Ok "已推送到 $RepoUrl（$msg）"
    }
}

# ---------- 6. 收尾 ----------
if ($KeepWorkDir) {
    Write-Warn2 "保留临时目录：$clone"
} else {
    Remove-Item $WorkRoot -Recurse -Force -ErrorAction SilentlyContinue
}
Write-Host "`n完成。" -ForegroundColor Green