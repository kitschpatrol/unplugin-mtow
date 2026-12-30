# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

Entries are drafted with LLM assistance via [Chagent](https://github.com/kitschpatrol/chagent).

## [1.0.0] - 2026-12-30

### Added

- Initialize `unplugin-mtow` from the `unplugin` template of [@kitschpatrol/create-project](https://github.com/kitschpatrol/create-project).
- Check finished builds against the hosting provider's file count and size limits, and fail the build before deployment if it exceeds a hard limit. Default to Cloudflare Workers' free plan.
- Provide dedicated plugins for Vite, webpack, Rspack, Rsbuild, Rollup, Rolldown, esbuild 0.17 or newer, Farm 2 or newer, and Bun.
- Add an Astro integration and a Nuxt module that check the finished site after Astro saves its pages or Nitro compiles the application.
- Export `mtow` and the `Options` type from `@kitschpatrol/unplugin-mtow`. Accept all of mtow's `checkLimits` options, validate them before the build, and restrict `tier` to the selected `provider` in TypeScript.
- Warn at 80% of a limit by default and treat advisory limits as warnings. Set `warn` to adjust the threshold or disable warnings, and `strict` to fail the build on warnings.
- Find the site's output folders automatically, count nested folders only once, and leave out separate server builds in Vite, Astro, Nuxt, and Rsbuild.
- Check Cloudflare's `_headers` and `_redirects` rules and the size of bundled Worker code. Find the default Worker in newly generated `.cloudflare/output` from Vite or Astro and in Nuxt's Nitro output.
- Override the site folder or Worker path with `folder` and `worker`, relative to the project root. Set `folder: false` to check only the Worker.
- Wait for all outputs in Vite, Rollup, and Rolldown, including builds that keep some output in memory. Skip checks on failed builds so the original error stays visible.
- Skip development servers and watch builds except in esbuild, which also checks these builds when they write files to disk.
- Print a one-line summary for builds within all limits and a full report for warnings and failures, highlighting the largest files or the folders with the most files.
- Use the build tool's logger or fall back to standard error to preserve output from commands like `webpack --json`. Report limit violations and missing folders or Workers without plugin stack traces.

### Documentation

- Document installation as a development dependency and configuration for each supported build tool, with sample reports and examples of choosing a hosting plan, adjusting warnings, and enabling strict mode in CI.
- Explain which output folders to check for SvelteKit, React Router, and VitePress, and when to run the separate `@kitschpatrol/mtow` CLI after the build.
- Show how to locate Worker code with different Cloudflare adapters, check additional Workers, and use the plugin alongside Cloudflare deployment dry runs.

### Maintenance

- Configure `@kitschpatrol/unplugin-mtow` for public npm distribution as an ES module with TypeScript declarations, optional build tool peers, and Node.js support for `^24.16.0 || >=26.3.0`.
- Use `@kitschpatrol/mtow` `^1.0.0` and `unplugin` `^3.8.0` from npm as runtime dependencies and keep `@types/node` in development dependencies.
- Add Vitest coverage for bundler and framework integrations, option validation, reports, watch mode, and builds with multiple outputs, including compatibility tests for Vite 5, Rollup 4, and Windows path errors.
- Set up tsdown builds, linting, and CI on Linux, macOS, and Windows, along with automated link checks, dependency updates, and release tooling.

[1.0.0]: https://github.com/kitschpatrol/unplugin-mtow/releases/tag/v1.0.0
