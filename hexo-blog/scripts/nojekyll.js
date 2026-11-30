'use strict'

/**
 * 生成 .nojekyll 到站点根目录。
 *
 * 为什么要它：部署分支由 GitHub Pages 提供，默认会跑一遍 Jekyll。
 * Jekyll 会跳过 `_` 开头的目录、带 front matter 的文件，并可能改写内容，
 * 对 Hexo 的构建产物来说是不必要的风险面。放一个空的 .nojekyll 即声明"按原样发布"。
 *
 * 不能放 source/.nojekyll —— Hexo 会忽略点开头的文件，所以用 generator 直接产出一个路由。
 */

hexo.extend.generator.register('nojekyll', function () {
  return {
    path: '.nojekyll',
    data: ''
  }
})