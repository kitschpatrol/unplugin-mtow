<!-- title -->

# unplugin-mtow

<!-- /title -->

<!-- badges -->

[![NPM Package unplugin-mtow](https://img.shields.io/npm/v/unplugin-mtow.svg)](https://www.npmjs.com/package/unplugin-mtow)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/license/mit)
[![CI](https://github.com/kitschpatrol/unplugin-mtow/actions/workflows/ci.yml/badge.svg)](https://github.com/kitschpatrol/unplugin-mtow/actions/workflows/ci.yml)

<!-- /badges -->

<!-- short-description -->

**An unplugin project.**

<!-- /short-description -->

## Overview

## Getting started

<!-- dependencies -->

### Dependencies

- [Node.js](https://nodejs.org/) 24.16.0 or newer (specifically `^24.16.0 || >=26.3.0`)

<!-- /dependencies -->

<!-- development-dependencies -->

### Development dependencies

- [pnpm](https://pnpm.io/) 12.31.0

<!-- /development-dependencies -->

<!-- install -->

### Installation

Add it to your project:

```sh
npm install unplugin-mtow
```

<!-- /install -->

## Usage

Import the entry point for your bundler and add it to the plugin list.

<details>
<summary>Vite</summary>

In `vite.config.ts`:

```ts
import starter from 'unplugin-mtow/vite'
import { defineConfig } from 'vite'

export default defineConfig({
  plugins: [starter()],
})
```

</details>

<details>
<summary>Rollup</summary>

In `rollup.config.js`:

```js
import starter from 'unplugin-mtow/rollup'

export default {
  plugins: [starter()],
}
```

</details>

<details>
<summary>Rolldown</summary>

In `rolldown.config.ts`:

```ts
import { defineConfig } from 'rolldown'
import starter from 'unplugin-mtow/rolldown'

export default defineConfig({
  plugins: [starter()],
})
```

</details>

<details>
<summary>webpack</summary>

In `webpack.config.js`:

```js
import starter from 'unplugin-mtow/webpack'

export default {
  plugins: [starter()],
}
```

</details>

<details>
<summary>Rspack</summary>

In `rspack.config.js`:

```js
import starter from 'unplugin-mtow/rspack'

export default {
  plugins: [starter()],
}
```

</details>

<details>
<summary>Rsbuild</summary>

In `rsbuild.config.ts`:

```ts
import { defineConfig } from '@rsbuild/core'
import starter from 'unplugin-mtow/rsbuild'

export default defineConfig({
  plugins: [starter()],
})
```

</details>

<details>
<summary>esbuild</summary>

```js
import { build } from 'esbuild'
import starter from 'unplugin-mtow/esbuild'

await build({
  plugins: [starter()],
})
```

</details>

<details>
<summary>Farm</summary>

In `farm.config.ts`:

```ts
import { defineConfig } from '@farmfe/core'
import starter from 'unplugin-mtow/farm'

export default defineConfig({
  plugins: [starter()],
})
```

</details>

<details>
<summary>Bun</summary>

```ts
import starter from 'unplugin-mtow/bun'

await Bun.build({
  entrypoints: ['./src/index.ts'],
  outdir: './dist',
  plugins: [starter()],
})
```

</details>

<details>
<summary>Astro</summary>

Astro is not an [official unplugin target](https://unplugin.unjs.io/guide/), but it builds with Vite. The `/astro` entry point is an Astro integration that registers the Vite plugin. It supports Astro 4 through 7.

In `astro.config.ts`:

```ts
import { defineConfig } from 'astro/config'
import starter from 'unplugin-mtow/astro'

export default defineConfig({
  integrations: [starter()],
})
```

The plugin skips `.astro` files by default. To transform them as well, set `include`:

```ts
starter({ include: [/\.astro$/v, /\.[cm]?[jt]sx?$/v] })
```

`astro add` does not support entry points below the package root, so add the integration to the config by hand.

</details>

## Development notes

### Agent skills

`pnpm install` links agent skills from `@kitschpatrol/shared-config` into
`.agents/skills` and `.claude/skills`, as configured by the `permissions` and
`skills` settings in `pnpm-workspace.yaml`. Both directories are ignored by Git.

### Benchmarks

Run `pnpm bench` to measure the example in `test/index.bench.ts`. Run
`pnpm bench:baseline` to save or replace `test/benchmarks/baseline.json`;
subsequent `pnpm bench` runs compare against it without overwriting it.
Use a separate result file for each benchmark you add, and generate baselines
in a consistent environment. Vitest 4 benchmark JSON files must be regenerated
with Vitest 5.

## Maintainers

_List maintainer(s) for a repository, along with one way of contacting them (e.g. GitHub link or email)._

## Acknowledgments

_State anyone or anything that significantly helped with the development of your project. State public contact hyper-links if applicable._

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
