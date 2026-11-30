'use strict'

/**
 * 发文前敏感信息检查（preflight）
 *
 * 挂载点：hexo 的 before_generate 过滤器 —— 也就是每次 `hexo g` / `hexo d`
 *        都会先把 source/_posts 下的文章扫一遍再构建，不依赖人记命令。
 *
 * 检查范围：文章正文 + front-matter（只扫 md 源文件，构建产物的内容来自这里）
 *
 * 三级严重度：
 *   高 —— 凭据类，一旦公开基本等于泄露：私钥块、GitHub token、AWS key、Bearer、真实邮箱、手机号
 *   中 —— 可能暴露身份或环境：真实用户名路径、公网 IP、内网 IP、带账号的仓库地址
 *   低 —— 仅提示，通常是教程里正常的写法：~/.ssh 路径、代理端口、占位符残留
 *
 * 想要某一行跳过检查：在该行后面加 `<!-- preflight-ignore -->`
 *
 * 说明：只报告、不中断构建。个人博客不该因为一个误判就被锁死发布流程，
 *      但高危项会用醒目横幅提示，避免被 `Generated: xx files` 刷过去。
 */

const fs = require('fs')
const path = require('path')

// 视为安全的占位/示例，不报
const SAFE_PATTERNS = [
  /你的用户名/,
  /<username>/i,
  /your-?name/i,
  /example\.com/i,
  /xxx+/i,
  /\.\.\./,
  /placeholder/i,
  /preflight-ignore/
]

const RULES = [
  // ---------- 高 ----------
  {
    level: 'high',
    name: '私钥块',
    re: /-----BEGIN [A-Z ]*PRIVATE KEY-----/g
  },
  {
    level: 'high',
    name: 'GitHub Token',
    re: /\bgh[pousr]_[A-Za-z0-9]{20,}\b/g
  },
  {
    level: 'high',
    name: 'AWS Access Key',
    re: /\bAKIA[0-9A-Z]{16}\b/g
  },
  {
    level: 'high',
    name: 'Bearer / 长 token',
    re: /\bBearer\s+[A-Za-z0-9\-._~+/]{20,}/g
  },
  {
    level: 'high',
    name: '邮箱地址',
    re: /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g,
    // git 的 SSH 地址形如 git@github.com:user/repo.git，不是邮箱
    allow: [/^git@github\.com$/i, /^git@ssh\.github\.com$/i, /^git@[a-z-]+$/i]
  },
  {
    level: 'high',
    name: '手机号',
    re: /(?<!\d)1[3-9]\d{9}(?!\d)/g
  },

  // ---------- 中 ----------
  {
    level: 'mid',
    name: '本机绝对路径',
    re: /(?:[A-Za-z]:\\\\[^\s"'`)]+|\/(?:home|Users)\/[^\s"'`)]+)/g
  },
  {
    level: 'mid',
    name: '公网 IP',
    re: /(?<!\d)(?!127\.|0\.|255\.|192\.168\.|10\.|172\.(?:1[6-9]|2\d|3[01])\.)(?:25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)(?:\.(?:25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)){3}(?!\d)/g,
    allow: [/^1\.1\.1\.1$/, /^8\.8\.8\.8$/]
  },
  {
    level: 'mid',
    name: '内网 IP',
    re: /(?<!\d)(?:192\.168|10\.\d{1,3}|172\.(?:1[6-9]|2\d|3[01]))(?:\.\d{1,3}){1,3}(?!\d)/g
  },
  {
    level: 'mid',
    name: '带账号的仓库地址',
    re: /git@[a-z-]+:[A-Za-z0-9_.-]+\//g
  },

  // ---------- 低 ----------
  {
    level: 'low',
    name: 'SSH 密钥/配置路径',
    re: /~?\/?\.ssh\/[A-Za-z0-9_.\-/*]+/g
  },
  {
    level: 'low',
    name: '常见代理端口',
    re: /\b(?:7890|7897|1080|10809|10808)\b/g
  }
]

const LEVEL_LABEL = { high: '高危', mid: '中危', low: '提示' }
const LEVEL_ICON = { high: '🔴', mid: '🟠', low: '⚪' }

function isSafe (line, hit, rule) {
  if (SAFE_PATTERNS.some(re => re.test(line))) return true
  if (rule.allow && rule.allow.some(re => re.test(hit))) return true
  return false
}

/** 命中片段脱敏后再展示：只留首尾，中间打码，避免报告本身又泄露一次 */
function mask (text) {
  if (text.length <= 8) return text
  return text.slice(0, 4) + '***' + text.slice(-3)
}

function scanFile (filePath, relPath) {
  const content = fs.readFileSync(filePath, 'utf8')
  const lines = content.split(/\r?\n/)
  const findings = []

  lines.forEach((line, idx) => {
    if (!line.trim()) return
    for (const rule of RULES) {
      rule.re.lastIndex = 0
      let m
      while ((m = rule.re.exec(line)) !== null) {
        const hit = m[0]
        if (isSafe(line, hit, rule)) continue
        findings.push({
          level: rule.level,
          rule: rule.name,
          file: relPath,
          line: idx + 1,
          hit: mask(hit),
          excerpt: line.trim().slice(0, 90)
        })
      }
    }
  })
  return findings
}

function walk (dir, base, out = []) {
  if (!fs.existsSync(dir)) return out
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) walk(full, base, out)
    else if (/\.md$/i.test(entry.name)) out.push({ full, rel: path.relative(base, full) })
  }
  return out
}

function run () {
  const baseDir = hexo.base_dir
  const postsDir = path.join(baseDir, 'source', '_posts')
  const files = walk(postsDir, baseDir)
  if (!files.length) return

  const all = []
  for (const f of files) all.push(...scanFile(f.full, f.rel))

  const high = all.filter(f => f.level === 'high')
  const mid = all.filter(f => f.level === 'mid')
  const low = all.filter(f => f.level === 'low')

  const log = hexo.log
  const title = `发文前敏感信息检查：${files.length} 篇文章`

  if (!all.length) {
    log.info(`${title} → 通过，未发现敏感信息`)
    return
  }

  log.info(`${title} → 高危 ${high.length} / 中危 ${mid.length} / 提示 ${low.length}`)

  for (const level of ['high', 'mid', 'low']) {
    const group = all.filter(f => f.level === level)
    if (!group.length) continue
    for (const f of group) {
      log.warn(`${LEVEL_ICON[level]} [${LEVEL_LABEL[level]}] ${f.rule} · ${f.file}:${f.line} · ${f.hit}  ← ${f.excerpt}`)
    }
  }

  if (high.length) {
    log.warn('────────────────────────────────────────────')
    log.warn(`⚠️  发现 ${high.length} 处高危信息，发布后无法撤回，请先处理再部署`)
    log.warn('   误判可在该行行尾加 <!-- preflight-ignore --> 跳过')
    log.warn('────────────────────────────────────────────')
  }
}

hexo.extend.filter.register('before_generate', run, 1)

module.exports = { run }