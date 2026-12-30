# unplugin-mtow

<!-- badges -->

[![NPM Package @kitschpatrol/unplugin-mtow](https://img.shields.io/npm/v/@kitschpatrol/unplugin-mtow.svg)](https://www.npmjs.com/package/@kitschpatrol/unplugin-mtow)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/license/mit)
[![CI](https://github.com/kitschpatrol/unplugin-mtow/actions/workflows/ci.yml/badge.svg)](https://github.com/kitschpatrol/unplugin-mtow/actions/workflows/ci.yml)

<!-- /badges -->

<!-- short-description -->

**Unplugin to make sure your build is within platform limits before deployment.**

<!-- /short-description -->

## Overview

Bundler plugin for [mtow](https://github.com/kitschpatrol/mtow), a tool for checking a site's build against the limits of the platform that hosts it.

By default, this plugin checks your site's build output against the limits of Cloudflare Workers' free plan as soon as it's finished. If the build has too many files, or a file that's too large, it fails and tells you why:

```txt
Cloudflare Workers (Free)
1,204 files, 119.4 MiB in dist

✓ Files         1,204 of 20,000 (6%)
✗ Largest file  31.2 MiB of 25 MiB (124%)
    31.2 MiB  videos/intro.mp4
    22.8 MiB  models/plane.glb

Over 1 limit.
See https://developers.cloudflare.com/workers/platform/limits/#static-assets
```

It also warns you when a build gets close to a limit, so you can do something about it before a deployment fails.

It knows the limits of Cloudflare Workers, Cloudflare Pages, Netlify, Vercel, GitHub Pages, and [several other platforms](https://github.com/kitschpatrol/mtow#limits). On Cloudflare, it also checks your `_headers` and `_redirects` files, and the size of your Worker's code.

It's built on [unplugin](https://unplugin.unjs.io), so it works with Vite, webpack, Rspack, Rsbuild, Rollup, Rolldown, esbuild, Farm, and Bun. An Astro integration and a Nuxt module are also included.

The name is borrowed from aviation's [maximum takeoff weight](https://en.wikipedia.org/wiki/Maximum_takeoff_weight) (MTOW).

## Getting started

<!-- dependencies -->

### Dependencies

- [Node.js](https://nodejs.org/) 24.16.0 or newer (specifically `^24.16.0 || >=26.3.0`)

<!-- /dependencies -->

### Installation

#### 1. Install the plugin package

```sh
npm install --save-dev @kitschpatrol/unplugin-mtow
```

#### 2. Add the plugin to your bundler's configuration file

Put it last in the list of plugins, so the others are done adding files when it runs.

<details open>
<summary>Vite</summary>

```ts
// Your vite.config.ts
import mtow from '@kitschpatrol/unplugin-mtow/vite'
import { defineConfig } from 'vite'

export default defineConfig({
  plugins: [mtow()],
})
```

This also covers frameworks configured through `vite.config.ts`, but [some of them](#frameworks) need an option.

</details>

<details>
<summary>Astro</summary>

```ts
// Your astro.config.ts
import mtow from '@kitschpatrol/unplugin-mtow/astro'
import { defineConfig } from 'astro/config'

export default defineConfig({
  integrations: [mtow()],
})
```

</details>

<details>
<summary>Nuxt</summary>

```ts
// Your nuxt.config.ts
export default defineNuxtConfig({
  modules: ['@kitschpatrol/unplugin-mtow/nuxt'],
  mtow: {
    // Plugin options here
  },
})
```

</details>

<details>
<summary>Rollup</summary>

```js
// Your rollup.config.js
import mtow from '@kitschpatrol/unplugin-mtow/rollup'

export default {
  plugins: [mtow()],
}
```

</details>

<details>
<summary>Rolldown</summary>

```ts
// Your rolldown.config.ts
import mtow from '@kitschpatrol/unplugin-mtow/rolldown'
import { defineConfig } from 'rolldown'

export default defineConfig({
  plugins: [mtow()],
})
```

</details>

<details>
<summary>webpack</summary>

```js
// Your webpack.config.js
import mtow from '@kitschpatrol/unplugin-mtow/webpack'

export default {
  plugins: [mtow()],
}
```

</details>

<details>
<summary>Rspack</summary>

```js
// Your rspack.config.js
import mtow from '@kitschpatrol/unplugin-mtow/rspack'

export default {
  plugins: [mtow()],
}
```

</details>

<details>
<summary>Rsbuild</summary>

```ts
// Your rsbuild.config.ts
import mtow from '@kitschpatrol/unplugin-mtow/rsbuild'
import { defineConfig } from '@rsbuild/core'

export default defineConfig({
  plugins: [mtow()],
})
```

</details>

<details>
<summary>esbuild</summary>

```ts
import mtow from '@kitschpatrol/unplugin-mtow/esbuild'
import { build } from 'esbuild'

await build({
  bundle: true,
  entryPoints: ['./src/index.ts'],
  outdir: './dist',
  plugins: [mtow()],
})
```

</details>

<details>
<summary>Farm</summary>

```ts
// Your farm.config.ts
import { defineConfig } from '@farmfe/core'
import mtow from '@kitschpatrol/unplugin-mtow/farm'

export default defineConfig({
  plugins: [mtow()],
})
```

</details>

<details>
<summary>Bun</summary>

```ts
import mtow from '@kitschpatrol/unplugin-mtow/bun'

await Bun.build({
  entrypoints: ['./src/index.ts'],
  outdir: './dist',
  plugins: [mtow()],
})
```

</details>

## Usage

Build your site. If it's within every limit, the plugin prints one line:

```txt
Within all limits for Cloudflare Workers (Free): 1,202 files, 65.4 MiB in dist
```

If it's close to a limit, the plugin prints the full report as a warning. If it's over one, the plugin prints the report and fails the build, so a script like `vite build && wrangler deploy` stops before it uploads anything.

Some limits are only recommendations, or don't apply to every way of deploying, like all of Vercel's. Going over one of those is a warning too. They're marked with \* in mtow's [list of limits](https://github.com/kitschpatrol/mtow#limits).

The plugin doesn't check development servers or watch mode, except in esbuild, which doesn't tell plugins the difference.

### Options

| Option     | Type              | Default                | Description                                                                                                                              |
| ---------- | ----------------- | ---------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| `provider` | `string`          | `'cloudflare-workers'` | Where you host the site. See mtow's [list of providers](https://github.com/kitschpatrol/mtow#limits).                                    |
| `tier`     | `string`          | `'free'`               | Your plan with the provider. Every provider has a `free` one.                                                                            |
| `warn`     | `number \| false` | `80`                   | Percentage of a limit to start warning at, or `false` for no warnings, which also skips limits that are only recommendations.            |
| `strict`   | `boolean`         | `false`                | Fail the build on warnings too.                                                                                                          |
| `folder`   | `string \| false` | Your build's output    | Folder to check, relative to your project's root, or `false` to only check `worker`. [Some frameworks](#frameworks) need this.           |
| `worker`   | `string`          |                        | File or folder with bundled Cloudflare Worker code, relative to your project's root. [Usually found automatically](#cloudflare-workers). |

These are the same options as mtow's [`checkLimits`](https://github.com/kitschpatrol/mtow#library-1) function. The plugin checks them when your build starts, so you don't have to wait for it to finish to find a mistake.

### Examples

Use the limits of a different provider and plan:

```ts
mtow({ provider: 'netlify', tier: 'pro' })
```

Start warning at half of each limit:

```ts
mtow({ warn: 50 })
```

Fail on warnings in CI, but not on your own computer:

```ts
mtow({ strict: process.env.CI !== undefined })
```

## Background

### Implementation notes

#### Which folder it checks

The plugin checks the folder that your build tool writes the site to, whatever it's called. If there's a new `.cloudflare/output` folder, it checks that instead, since it's what Cloudflare deploys.

In Vite, Astro, Nuxt, and Rsbuild, it leaves out server builds, since browsers don't load their output. In other tools, only add the plugin to the build for browsers. Server files inside of the site's folder always count, because they're uploaded with it.

If a script runs several builds at the same time, call `mtow()` for each one.

The plugin runs at the last point your build tool offers, but sometimes that's too early. Run the [mtow CLI](https://github.com/kitschpatrol/mtow#cli) after the build instead if:

- A script adds more files after the build.
- Separate commands build the client and the server, and you need the `folder` or `worker` option.
- You need the `worker` option in Vite 6 or older.
- Several builds run at the same time, and one writes to a folder inside of another one's. This can also happen in a list of webpack or Rspack configurations.

#### Frameworks

SvelteKit 3 with Cloudflare's adapter, React Router 8, and TanStack Start work without any options. Others save the finished site to a folder that Vite doesn't know about, or after Vite is done:

| Framework                             | What to do                                                            |
| ------------------------------------- | --------------------------------------------------------------------- |
| SvelteKit 3 with the static adapter   | Set `folder: 'build'`                                                 |
| SvelteKit 2 with the static adapter   | Run the mtow CLI instead: `vite build && mtow build`                  |
| SvelteKit 2 with Cloudflare's adapter | Run the mtow CLI instead: `vite build && mtow .svelte-kit/cloudflare` |
| React Router 7 with prerendering      | Set `folder: 'build/client'`                                          |
| VitePress                             | Run the mtow CLI instead: `mtow docs/.vitepress/dist`                 |

The CLI is in a separate package, so install `@kitschpatrol/mtow` too if you need it.

With `folder` set, React Router 7 prints two results, and only the second one counts the prerendered pages.

Use the Astro integration instead of adding the Vite plugin to your Astro configuration, because Vite is done before Astro saves any pages. If all of your pages are rendered on demand and you don't have any static files, the build fails because there's no site to check. In that case, leave out the integration, or set `worker` if you deploy to Cloudflare.

#### Cloudflare Workers

The plugin finds your Worker's code if the build creates a `.cloudflare/output` folder. Version 2 of [Cloudflare's Vite plugin](https://developers.cloudflare.com/workers/vite-plugin/) and version 15 of Astro's Cloudflare adapter both do. The Nuxt module finds it in Nitro's output.

With other tools, tell it where to look:

| Tool                                  | What to do                                                                                                                             |
| ------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| Version 1 of Cloudflare's Vite plugin | Set `worker: 'dist/my_worker'`, with the name of your Worker.                                                                          |
| Versions 13 and 14 of Astro's adapter | Set `worker: 'dist/server'`. If your site has a base path, also set `folder: 'dist/client'`, or it misses `_headers` and `_redirects`. |
| Nitro without Nuxt                    | Set `worker: '.output/server'`                                                                                                         |

If there are several Workers in `.cloudflare/output`, the plugin only checks the default one. To check another one, add the plugin again with its folder:

```ts
mtow({ folder: '.cloudflare/output/v1/workers/api' })
```

#### Dry runs

`cf deploy --dry-run` and `wrangler deploy --dry-run` fail if a file is too large, but not if there are too many files, too many rules in `_headers` or `_redirects`, or too much code in the Worker. This plugin catches all of those. A dry run also validates your Worker's configuration, which this plugin doesn't look at, so there's a reason to use both.

## Maintainers

[kitschpatrol](https://github.com/kitschpatrol)

<!-- contributing -->

## Contributing

[Issues](https://github.com/kitschpatrol/unplugin-mtow/issues) are welcome and appreciated.

Please open an issue to discuss changes before submitting a pull request. Unsolicited PRs are unlikely to be merged.

This repository uses [ksc](https://github.com/kitschpatrol/shared-config) to handle linting and formatting with the usual tools, plus [mdat](https://github.com/kitschpatrol/mdat) for readme placeholder expansion, and [chagent](https://github.com/kitschpatrol/chagent) to maintain the [changelog](changelog.md).

<!-- /contributing -->

<!-- license -->

## License

[MIT](license.txt) © [Eric Mika](https://ericmika.com)

<!-- /license -->
