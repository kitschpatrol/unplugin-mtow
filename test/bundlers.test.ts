import { build as buildFarm } from '@farmfe/core'
import { createRsbuild } from '@rsbuild/core'
import { rspack } from '@rspack/core'
import { build as buildEsbuild } from 'esbuild'
import path from 'node:path'
import { rolldown } from 'rolldown'
import { rollup } from 'rollup'
import { build as buildVite } from 'vite'
import { describe, expect, it, vi } from 'vitest'
import webpack from 'webpack'
import type { Options } from '../src/index'
import esbuildPlugin from '../src/esbuild'
import farmPlugin from '../src/farm'
import rolldownPlugin from '../src/rolldown'
import rollupPlugin from '../src/rollup'
import rsbuildPlugin from '../src/rsbuild'
import rspackPlugin from '../src/rspack'
import vitePlugin from '../src/vite'
import webpackPlugin from '../src/webpack'
import { createProject, oversize, spyOnConsole } from './project'

type Compiler = {
	close: (callback: () => void) => void
	run: (
		callback: (
			error: unknown,
			stats: undefined | { toJson: () => { errors?: Array<{ message: string }> | undefined } },
		) => void,
	) => void
}

/** Run webpack or Rspack, and reject with the errors that their CLIs print. */
async function runCompiler(compiler: Compiler): Promise<void> {
	const errors = await new Promise<string[]>((resolve, reject) => {
		compiler.run((error, stats) => {
			compiler.close(() => {
				if (error instanceof Error) {
					reject(error)
				} else {
					resolve(stats?.toJson().errors?.map(({ message }) => message) ?? [])
				}
			})
		})
	})

	if (errors.length > 0) {
		throw new Error(errors.join('\n'))
	}
}

/** Builds `main.js` in the project directory to `dist`. */
const builders: Record<string, (directory: string, options?: Options) => Promise<unknown>> = {
	async esbuild(directory, options) {
		await buildEsbuild({
			absWorkingDir: directory,
			bundle: true,
			entryPoints: ['main.js'],
			logLevel: 'silent',
			outdir: 'dist',
			plugins: [esbuildPlugin(options)],
		})
	},
	async farm(directory, options) {
		// Farm prints errors and exits instead of rejecting
		const log = vi.spyOn(console, 'log').mockImplementation(vi.fn<() => void>())
		vi.spyOn(process, 'exit').mockImplementation(() => {
			throw new Error(log.mock.calls.flat().join('\n'))
		})

		await buildFarm({
			compilation: { output: { showFileSize: false }, progress: false },
			configFile: false,
			plugins: [farmPlugin(options)],
			root: directory,
		})
	},
	async rolldown(directory, options) {
		await using bundle = await rolldown({
			cwd: directory,
			input: 'main.js',
			plugins: [rolldownPlugin(options)],
		})
		// Writes to `dist` by default
		await bundle.write()
		await bundle.close()
	},
	async rollup(directory, options) {
		const bundle = await rollup({
			input: path.join(directory, 'main.js'),
			plugins: [rollupPlugin(options)],
		})
		await bundle.write({ dir: path.join(directory, 'dist') })
		await bundle.close()
	},
	async rsbuild(directory, options) {
		const rsbuild = await createRsbuild({
			config: {
				logLevel: 'silent',
				plugins: [rsbuildPlugin(options)],
				source: { entry: { index: './main.js' } },
			},
			cwd: directory,
		})
		const { close } = await rsbuild.build()
		await close()
	},
	async rspack(directory, options) {
		await runCompiler(
			rspack({
				context: directory,
				entry: './main.js',
				mode: 'production',
				output: { path: path.join(directory, 'dist') },
				plugins: [rspackPlugin(options)],
			}),
		)
	},
	async vite(directory, options) {
		await buildVite({
			configFile: false,
			customLogger: {
				...console,
				clearScreen: vi.fn<() => void>(),
				hasErrorLogged: () => false,
				hasWarned: false,
				warnOnce: vi.fn<() => void>(),
			},
			plugins: [vitePlugin(options)],
			root: directory,
		})
	},
	async webpack(directory, options) {
		await runCompiler(
			webpack({
				context: directory,
				entry: './main.js',
				mode: 'production',
				output: { path: path.join(directory, 'dist') },
				plugins: [webpackPlugin(options)],
			}),
		)
	},
}

describe('bundlers', () => {
	it.for(Object.entries(builders))('should pass a small build with %s', async ([, build]) => {
		const directory = await createProject()
		const messages = spyOnConsole()

		await build(directory)

		expect(messages.info.filter((message) => message.startsWith('Within all limits'))).toEqual([
			expect.stringContaining(path.join(directory, 'dist')),
		])
	})

	it.for(Object.entries(builders))('should fail an oversize build with %s', async ([, build]) => {
		// Some bundlers copy the public folder, and the others don't clear the output folder
		const directory = await createProject({
			'dist/video.mp4': oversize,
			'public/video.mp4': oversize,
		})
		const messages = spyOnConsole()

		await expect(build(directory)).rejects.toThrow('Over 1 limit for Cloudflare Workers (Free)')
		expect(messages.error.join('\n')).toContain('26 MiB  video.mp4')
	})

	it.for(Object.entries(builders))(
		'should resolve the folder option from the project with %s',
		async ([name, build]) => {
			const directory = await createProject({ 'other/video.mp4': oversize })
			const messages = spyOnConsole()

			// Rollup doesn't have a project directory
			const folder = name === 'rollup' ? path.join(directory, 'other') : 'other'
			await expect(build(directory, { folder })).rejects.toThrow(path.join(directory, 'other'))
			expect(messages.error.join('\n')).toContain('26 MiB  video.mp4')
		},
	)
})
