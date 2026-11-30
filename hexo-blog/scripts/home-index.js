'use strict'

/**
 * 首页「作品索引页」生成器（站点级脚本，不改主题源码）
 *
 * 数据来源：
 *   source/_data/profile.yml   关于我 / 定位 / 社交链接
 *   source/_data/projects.yml  作品集（名称、简介、技术栈、代码/在线/复盘链接）
 *   文章、分类                   取自 Hexo 本地数据，构建时静态渲染（SEO 友好）
 *
 * 用法：在任意 md 页面里写 {% home_index %} 即可渲染整页。
 */

// hexo-util 正常由 Hexo 提供；但依赖布局异常时（pnpm 隔离布局 + Windows 目录联接）
// 这个 require 会失败，导致 tag 没注册，构建直接报 "unknown block tag: home_index"，
// 错误信息完全指不到根因。这里退化为内置实现，保证站点仍能构建。
let escapeHTML
try {
  ({ escapeHTML } = require('hexo-util'))
} catch (e) {
  const MAP = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }
  escapeHTML = str => String(str == null ? '' : str).replace(/[&<>"']/g, c => MAP[c])
}

/** 清理 Markdown/HTML 标记，压缩空白，并按字数截断 */
function plain (str, max) {
  const text = String(str || '')
    .replace(/```[\s\S]*?```/g, ' ')            // 代码块
    .replace(/!\[[^\]]*\]\([^)]*\)/g, ' ')      // 图片
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')    // 链接只留文字
    .replace(/<[^>]*>/g, ' ')                   // HTML 标签
    .replace(/&[a-z#0-9]+;/gi, ' ')             // HTML 实体
    .replace(/^#{1,6}\s+/gm, ' ')               // 标题井号
    .replace(/^\s*[-*+]\s+/gm, ' ')             // 列表符号
    .replace(/[*_`~>|]/g, ' ')                  // 强调/表格符号
    .replace(/\s+/g, ' ')
    .trim()
  if (!max || text.length <= max) return text
  return text.slice(0, max).replace(/[，。、；,\s]+$/, '') + '…'
}

/** 中文按字符、英文按词粗略计字数 */
function countWords (str) {
  const text = plain(str)
  const cjk = (text.match(/[\u4e00-\u9fa5]/g) || []).length
  const latin = (text.replace(/[\u4e00-\u9fa5]/g, ' ').match(/[A-Za-z0-9_'-]+/g) || []).length
  return cjk + latin
}

function daysSince (date) {
  const d = new Date(date)
  if (isNaN(d.getTime())) return 0
  return Math.max(1, Math.ceil((Date.now() - d.getTime()) / 86400000))
}

hexo.extend.tag.register('home_index', function () {
  const urlFor = hexo.extend.helper.get('url_for').bind(hexo)
  const data = hexo.locals.get('data') || {}
  const profile = data.profile || {}
  const projects = Array.isArray(data.projects) ? data.projects : []

  const postQuery = hexo.locals.get('posts')
  const posts = postQuery.sort('-date').limit(8).toArray()
  const totalPosts = postQuery.count ? postQuery.count() : posts.length
  const categories = hexo.locals.get('categories').sort('-length').toArray()

  const firstDate = postQuery.sort('date').limit(1).toArray()[0]
  const runningDays = firstDate ? daysSince(firstDate.date) : 0
  const totalWords = postQuery.toArray().reduce((sum, p) => sum + countWords(p._content || p.content), 0)

  const name = escapeHTML(profile.name || hexo.config.author || '')
  const kicker = escapeHTML(profile.kicker || '')
  const tagline = escapeHTML(profile.tagline || hexo.config.description || '')
  const bio = escapeHTML(plain(profile.bio, 220))

  /* ---------- 首屏 ---------- */
  const stats = [
    { n: totalPosts, label: '篇文章' },
    { n: totalWords, label: '字积累' },
    { n: categories.length, label: '个分类' },
    { n: runningDays, label: '天更新' }
  ].map(s => `<li><b>${s.n}</b><span>${s.label}</span></li>`).join('')

  const hero = `<section class="hi-hero">
  <p class="hi-kicker">${kicker}</p>
  <h1 class="hi-title">${name}</h1>
  <p class="hi-lead">${tagline}</p>
  <div class="hi-cta">
    <a class="hi-btn hi-btn-primary" href="#hi-projects">看作品</a>
    <a class="hi-btn" href="${urlFor('posts/')}">读文章</a>
  </div>
  <ul class="hi-stats">${stats}</ul>
</section>`

  /* ---------- 关于我 ---------- */
  const links = (Array.isArray(profile.links) ? profile.links : [])
    .map(l => `<a class="hi-link" href="${escapeHTML(l.url || '#')}">${l.icon ? `<i class="${escapeHTML(l.icon)}"></i>` : ''}<span>${escapeHTML(l.label || '')}</span></a>`)
    .join('')

  const about = `<section class="hi-section" id="hi-about">
  <h2 class="hi-h2"><i class="fas fa-user-astronaut"></i>关于我</h2>
  <p class="hi-p">${bio}</p>
  ${links ? `<div class="hi-links">${links}</div>` : ''}
</section>`

  /* ---------- 技术栈 / 正在学 ---------- */
  const stack = (Array.isArray(profile.stack) ? profile.stack : [])
    .filter(s => s && s.name)
    .map(s => `<li class="hi-skill"><b>${escapeHTML(s.name)}</b>${s.note ? `<span>${escapeHTML(s.note)}</span>` : ''}</li>`)
    .join('')

  const learning = (Array.isArray(profile.learning) ? profile.learning : [])
    .filter(Boolean)
    .map(s => `<li>${escapeHTML(typeof s === 'string' ? s : s.name || '')}</li>`)
    .join('')

  const skills = (stack || learning)
    ? `<section class="hi-section" id="hi-skills">
  <h2 class="hi-h2"><i class="fas fa-code"></i>技术栈与在学</h2>
  ${stack ? `<ul class="hi-skills">${stack}</ul>` : ''}
  ${learning ? `<div class="hi-learning"><span class="hi-learning-label"><i class="fas fa-seedling"></i>正在学</span><ul>${learning}</ul></div>` : ''}
</section>`
    : ''

  /* ---------- 作品集 ---------- */
  const projectCards = projects.map(p => {
    const stack = (Array.isArray(p.stack) ? p.stack : [])
      .map(s => `<li>${escapeHTML(s)}</li>`).join('')
    const postLinks = (Array.isArray(p.posts) ? p.posts : [])
      .map(x => `<a href="${escapeHTML(urlFor(x.url || '/'))}">${escapeHTML(x.title || '解读')}</a>`)
      .join('')
    const actions = [
      p.repo ? `<a class="hi-btn hi-btn-sm" href="${escapeHTML(p.repo)}"><i class="fab fa-github"></i>代码</a>` : '',
      p.demo ? `<a class="hi-btn hi-btn-sm" href="${escapeHTML(p.demo)}"><i class="fas fa-arrow-up-right-from-square"></i>在线</a>` : ''
    ].join('')

    return `<article class="hi-project">
    <h3 class="hi-project-title">${escapeHTML(p.name || '未命名项目')}</h3>
    <p class="hi-project-desc">${escapeHTML(plain(p.desc, 90))}</p>
    ${stack ? `<ul class="hi-stack">${stack}</ul>` : ''}
    <div class="hi-project-actions">${actions}</div>
    ${postLinks ? `<p class="hi-project-posts"><i class="fas fa-book-open"></i>${postLinks}</p>` : ''}
  </article>`
  }).join('')

  const projectSection = projects.length
    ? `<section class="hi-section" id="hi-projects">
  <h2 class="hi-h2"><i class="fas fa-rocket"></i>精选作品</h2>
  <div class="hi-projects">${projectCards}</div>
</section>`
    : ''

  /* ---------- 最新文章 ---------- */
  const postItems = posts.map(p => {
    const tags = (p.tags && p.tags.length)
      ? p.tags.map(t => `<a class="hi-tag" href="${urlFor(t.path)}">#${escapeHTML(t.name)}</a>`).join('')
      : ''
    const desc = plain(p.excerpt || p.description || p._content || p.content, 110)
    return `<li class="hi-post">
    <a class="hi-post-title" href="${urlFor(p.path)}">${escapeHTML(p.title || '无标题')}</a>
    <div class="hi-post-meta"><time datetime="${p.date.toISOString()}">${p.date.format('YYYY-MM-DD')}</time>${tags}</div>
    ${desc ? `<p class="hi-post-desc">${escapeHTML(desc)}</p>` : ''}
  </li>`
  }).join('')

  const postSection = `<section class="hi-section" id="hi-posts">
  <h2 class="hi-h2"><i class="fas fa-feather-alt"></i>最新文章</h2>
  <ul class="hi-posts">${postItems || '<li class="hi-empty">还没有文章，去写第一篇吧。</li>'}</ul>
  <a class="hi-more" href="${urlFor('posts/')}">查看全部文章<i class="fas fa-arrow-right"></i></a>
</section>`

  /* ---------- 文章分类 ---------- */
  const catItems = categories.map(c => `<li>
    <a class="hi-cat" href="${urlFor(c.path)}">${escapeHTML(c.name)}</a>
    <span class="hi-cat-count">${c.length}</span>
  </li>`).join('')

  const catSection = categories.length
    ? `<section class="hi-section" id="hi-categories">
  <h2 class="hi-h2"><i class="fas fa-layer-group"></i>文章分类</h2>
  <ul class="hi-cats">${catItems}</ul>
</section>`
    : ''

  /* ---------- 联系我 ---------- */
  const contact = `<section class="hi-section hi-contact" id="hi-contact">
  <h2 class="hi-h2"><i class="fas fa-paper-plane"></i>联系我</h2>
  <p class="hi-p">欢迎交流、指正，或者聊聊你正在做的东西。</p>
  ${links ? `<div class="hi-links">${links}</div>` : ''}
</section>`

  return `<div class="hi-index">
${hero}
${about}
${skills}
${projectSection}
${postSection}
${catSection}
${contact}
</div>`
}, { async: false })