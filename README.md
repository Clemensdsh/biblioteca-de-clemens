# create-valaxy

Example: [valaxy.site](https://valaxy.site)

## Usage

```bash
# install
npm i
# or pnpm i

# start
npm run dev
# or pnpm dev
```

See `http://localhost:4859/`, have fun!

### Config

Modify `valaxy.config.ts` to custom your blog.

English & Chinese Docs is coming!

> Wait a minute.

### Docker

```bash
docker build . -t your-valaxy-blog-name:latest
```

## Structure

In most cases, you only need to work in the `pages` folder.

### Main folders

- `pages`: your all pages
  - `posts`: write your posts here, will be counted as posts
- `styles`: override theme styles, `index.scss`/`vars.csss`/`index.css` will be loaded automatically
- `components`: custom your vue components (will be loaded automatically)
- `layouts`: custom layouts (use it by `layout: xxx` in md)
- `locales`: custom i18n

### Other

- `.vscode`: recommend some useful plugins & settings, you can preview icon/i18n/class...
- `.github`: GitHub Actions to auto build & deploy to GitHub Pages
- `netlify.toml`: for [netlify](https://www.netlify.com/)
- `vercel.json`: for [vercel](https://vercel.com/)

## 每日读经数据（siddur）

`public/data/siddur/` 是构建前生成、提交进仓库的数据，网站构建时不会重新生成。数据目前到 `public/data/siddur/manifest.json` 的 `to` 为止，过期前重跑：

```bash
pnpm install
pnpm siddur:build-data -- --from=YYYY-MM-DD --days=400
```

从 `--from` 所在月的 1 日起，生成到 from+400 天所在月的月末。脚本会向 Sefaria 请求缓存里没有的文本（串行，间隔 1.5 秒）；加 `--offline` 则只用 `scripts/siddur/.cache/` 里已有的结果，缺了就报错，不发请求。生成后检查打包产物里没有 hebcal：

```bash
pnpm run build
pnpm siddur:check-bundle
pnpm siddur:check-contrast
```

最后一条从构建产物的 CSS 读出主题色，计算页面文字在卡片底上的对比度（只是计算）。

说明见 `docs/siddur-reading-card.md`，暂不做的事项见 `docs/siddur-todo.md`。
