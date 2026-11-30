'use strict'

/**
 * 邮箱脱敏。
 *
 * 目的：页面里原本是明文的 mailto 链接，任何爬虫一行正则就能批量抓走
 *      （本站同一邮箱在多个页面重复出现，属于典型的垃圾邮件来源）。
 *
 * 做法：把邮箱里的 `@` 换成 HTML 字符引用 `&#64;`。
 *   - 浏览器会把属性值和文本节点里的字符引用还原，所以访客看到的、点开的行为完全不变
 *   - 但原始 HTML 里不再出现完整的邮箱字面量，直接扫源码的爬虫拿不到
 *
 * 注意：只在 HTML 上做，且只替换完整的邮箱串；
 *      JSON-LD（<script type="application/ld+json">）里不做替换 ——
 *      script 内部不解码字符引用，替换会把 JSON 值改坏。
 */

// 需要脱敏的邮箱，按需增删
const EMAILS = ['2094229680@qq.com']

hexo.extend.filter.register('after_render:html', function (str) {
  let out = str
  for (const email of EMAILS) {
    if (!out.includes(email)) continue
    const encoded = email.replace('@', '&#64;')
    // 跳过 JSON-LD 块：先保护起来，替换完再放回
    const blocks = []
    out = out.replace(/<script[^>]+application\/ld\+json[^>]*>[\s\S]*?<\/script>/gi, m => {
      blocks.push(m)
      return `\u0000LD${blocks.length - 1}\u0000`
    })
    out = out.split(email).join(encoded)
    out = out.replace(/\u0000LD(\d+)\u0000/g, (_, i) => blocks[Number(i)])
  }
  return out
})