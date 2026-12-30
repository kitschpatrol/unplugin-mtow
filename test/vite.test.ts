import type { InlineConfig, Logger, Plugin, ViteBuilder } from 'vite'
import type { PluginOption } from 'vite5'
import fs from 'node:fs/promises'
import path from 'node:path'
import { setTimeout } from 'node:timers/promises'
import { build, createBuilder } from 'vite'
import { build as buildVite5 } from 'vite5'
import { describe, expect, it, vi } from 'vitest'
import mtow from '../src/vite'
import { createLogger, createProject, oversize, writeFiles } from './project'

const workerFolder = '.cloudflare/output/v1/workers/default'
const workerConfig = JSON.stringify({
	manifest: { mainModule: 'index.js', modules: {}, type: 'partial' },
})

const siteAndWorkerPattern = / 2 files, .*assets, \d+ B Worker$/v
const clientAndWorkerPattern = / 2 files, .*client, .+ B Worker$/v
const failurePattern = /^Over 1 limit for .* in .*dist$/v
const workerPattern = / B Worker in .*dist$/v

/** Collect what the plugin logs, without Vite's own messages. */
function createViteLogger() {
	const { messages, ...logger } = createLogger()
	const customLogger: Logger = {
		...logger,
		clearScreen: vi.fn<() => void>(),
		hasErrorLogged: () => false,
		hasWarned: false,
		warnOnce: vi.fn<() => void>(),
	}

	return {
		customLogger,
		getMessages: () => ({
			...messages,
			info: messages.info.filter((message) => message.startsWith('Within all limits')),
		}),
	}
}

/** Build the client and then the server, like many frameworks do. */
const environmentConfig: InlineConfig = {
	builder: {
		async buildApp(builder: ViteBuilder) {
			await builder.build(builder.environments.client!)
			await builder.build(builder.environments.ssr!)
		},
	},
	environments: {
		client: { build: { outDir: 'dist/client' } },
		ssr: { build: { outDir: 'dist/server', rolldownOptions: { input: './main.js' } } },
	},
}

describe('vite', () => {
	it('should only check client output', async () => {
		const directory = await createProject({ 'public/robots.txt': 'Hello' })
		const { customLogger, getMessages } = createViteLogger()

		const builder = await createBuilder({
			...environmentConfig,
			configFile: false,
			customLogger,
			plugins: [mtow()],
			root: directory,
		})
		await builder.buildApp()

		expect(await fs.readdir(path.join(directory, 'dist'))).toEqual(['client', 'server'])
		expect(getMessages()).toEqual({
			error: [],
			info: [expect.stringContaining(`3 files, `)],
			warn: [],
		})
		expect(getMessages().info[0]).toContain(path.join(directory, 'dist/client'))
	})

	it.for(['buildApp', 'closeBundle'] as const)(
		'should count files that other plugins add in %s',
		async (hook) => {
			const directory = await createProject()
			const { customLogger, getMessages } = createViteLogger()
			const handler = async () => {
				await writeFiles(directory, { 'dist/client/video.mp4': oversize })
			}

			const latePlugin: Plugin = {
				[hook]: hook === 'buildApp' ? { handler, order: 'post' } : handler,
				name: 'late',
			}
			const builder = await createBuilder({
				...environmentConfig,
				configFile: false,
				customLogger,
				// Runs after plugins without `enforce`, even if it's first
				plugins: [mtow(), latePlugin],
				root: directory,
			})

			await expect(builder.buildApp()).rejects.toThrow('Over 1 limit')
			expect(getMessages().error).toHaveLength(1)
			expect(getMessages().error[0]).toContain('26 MiB  video.mp4')
		},
	)

	it.for<[string, InlineConfig]>([
		['no environments', {}],
		['a default builder', { builder: {} }],
	])('should check once if Vite decides what to build, with %s', async ([, config]) => {
		const directory = await createProject()
		const { customLogger, getMessages } = createViteLogger()
		const sharedConfig = {
			...config,
			configFile: false,
			customLogger,
			plugins: [mtow()],
			root: directory,
		} satisfies InlineConfig

		// This is what the CLI does
		const builder = await createBuilder(sharedConfig, null) // eslint-disable-line unicorn/no-null -- Vite's own value for legacy builds
		await builder.buildApp()
		expect(getMessages().info).toHaveLength(1)

		await build(sharedConfig)
		expect(getMessages().info).toHaveLength(2)
	})

	it('should check the site if the last environment stays in memory', async () => {
		const directory = await createProject({ 'public/video.mp4': oversize })
		const { ssr, ...environments } = environmentConfig.environments!

		const builder = await createBuilder({
			builder: {},
			configFile: false,
			customLogger: createViteLogger().customLogger,
			environments: { ...environments, ssr: { build: { ...ssr!.build, write: false } } },
			plugins: [mtow()],
			root: directory,
		})
		await expect(builder.buildApp()).rejects.toThrow(path.join(directory, 'dist/client'))
	})

	it('should not check old output after a failed build with the same plugin', async () => {
		const directory = await createProject({ 'public/video.mp4': oversize })
		const { customLogger, getMessages } = createViteLogger()
		const config = {
			builder: {},
			configFile: false,
			customLogger,
			environments: environmentConfig.environments!,
			plugins: [mtow()],
			root: directory,
		} satisfies InlineConfig

		await writeFiles(directory, { 'main.js': "import './missing.js'" })
		const { client, ssr } = config.environments
		const brokenBuilder = await createBuilder({
			...config,
			environments: {
				client: { build: { ...client!.build, rolldownOptions: { input: './package.json' } } },
				ssr: ssr!,
			},
		})
		await expect(brokenBuilder.buildApp()).rejects.toThrow('missing.js')
		expect(getMessages().error.join('\n')).not.toContain('limit')

		await writeFiles(directory, { 'main.js': '', 'public/video.mp4': 1 })
		const builder = await createBuilder(config)
		await builder.buildApp()
		expect(getMessages().info).toHaveLength(1)
	})

	it("should check Cloudflare's build output, including the Worker", async () => {
		const directory = await createProject()
		const { customLogger, getMessages } = createViteLogger()

		// Stands in for `@cloudflare/vite-plugin`, which saves the configuration last
		const cloudflarePlugin: Plugin = {
			buildApp: {
				async handler(builder) {
					await builder.build(builder.environments.client!)
					await builder.build(builder.environments.ssr!)
					await writeFiles(directory, { [`${workerFolder}/worker.config.json`]: workerConfig })
				},
				order: 'post',
			},
			name: 'cloudflare',
		}
		const builder = await createBuilder({
			configFile: false,
			customLogger,
			environments: {
				client: { build: { outDir: `${workerFolder}/assets` } },
				ssr: {
					build: {
						outDir: `${workerFolder}/bundle`,
						rolldownOptions: { input: './main.js' },
					},
				},
			},
			plugins: [mtow(), cloudflarePlugin],
			root: directory,
		})
		await builder.buildApp()

		expect(getMessages()).toEqual({
			error: [],
			info: [expect.stringMatching(siteAndWorkerPattern)],
			warn: [],
		})
	})

	it('should wait for every environment before it checks a Worker', async () => {
		const directory = await createProject()
		const { customLogger, getMessages } = createViteLogger()

		// This is what `vite build --app` does
		const builder = await createBuilder({
			builder: {},
			configFile: false,
			customLogger,
			environments: environmentConfig.environments!,
			plugins: [mtow({ folder: 'dist/client', worker: 'dist/server' })],
			root: directory,
		})
		await builder.buildApp()

		expect(getMessages()).toEqual({
			error: [],
			info: [expect.stringMatching(clientAndWorkerPattern)],
			warn: [],
		})
	})

	it("should ignore Cloudflare's build output from an earlier build", async () => {
		const directory = await createProject({
			[`${workerFolder}/assets/index.html`]: 1,
			[`${workerFolder}/worker.config.json`]: workerConfig,
			'public/video.mp4': oversize,
		})
		const yesterday = new Date('2026-01-01')
		await fs.utimes(path.join(directory, workerFolder, 'worker.config.json'), yesterday, yesterday)

		await expect(
			build({
				configFile: false,
				customLogger: createViteLogger().customLogger,
				plugins: [mtow()],
				root: directory,
			}),
		).rejects.toThrow(path.join(directory, 'dist'))
	})

	it("should ignore Cloudflare's build output from an earlier build with the same plugin", async () => {
		const directory = await createProject()
		const config = {
			configFile: false,
			customLogger: createViteLogger().customLogger,
			plugins: [mtow()],
			root: directory,
		} satisfies InlineConfig

		await writeFiles(directory, { [`${workerFolder}/assets/index.html`]: 1 })
		const cloudflarePlugin: Plugin = {
			name: 'cloudflare',
			async writeBundle() {
				await writeFiles(directory, { [`${workerFolder}/worker.config.json`]: workerConfig })
			},
		}
		await build({ ...config, plugins: [...config.plugins, cloudflarePlugin] })
		// File systems can round the time
		await setTimeout(10)

		await writeFiles(directory, { 'public/video.mp4': oversize })
		await expect(build(config)).rejects.toThrow(path.join(directory, 'dist'))
	})

	it('should show the problem in Vite 7 and earlier, which only print the stack', async () => {
		const directory = await createProject({ 'public/video.mp4': oversize })
		await expect(
			build({
				configFile: false,
				customLogger: createViteLogger().customLogger,
				plugins: [mtow()],
				root: directory,
			}),
		).rejects.toMatchObject({ stack: expect.stringMatching(failurePattern) as string })
	})

	it('should check a Worker without a site', async () => {
		const directory = await createProject()
		const { customLogger, getMessages } = createViteLogger()
		const config = {
			build: { ssr: './main.js' },
			configFile: false,
			customLogger,
			root: directory,
		} satisfies InlineConfig

		await build({ ...config, plugins: [mtow()] })
		expect(getMessages()).toEqual({ error: [], info: [], warn: [] })

		await build({ ...config, plugins: [mtow({ worker: 'dist' })] })
		expect(getMessages().info).toEqual([expect.stringMatching(workerPattern)])
	})

	it('should only report the original error if a later output fails', async () => {
		const directory = await createProject({ 'public/video.mp4': oversize })
		const { customLogger, getMessages } = createViteLogger()

		await expect(
			build({
				build: {
					rolldownOptions: {
						output: [{ dir: path.join(directory, 'dist') }, { dir: 'other', format: 'cjs' }],
					},
				},
				configFile: false,
				customLogger,
				plugins: [
					{
						name: 'broken',
						renderChunk(_code, _chunk, { format }) {
							if (format === 'cjs') {
								throw new Error('Original problem')
							}
						},
					},
					mtow(),
				],
				root: directory,
			}),
		).rejects.toThrow('Original problem')
		expect(getMessages().info).toEqual([])
		expect(getMessages().error.join('\n')).not.toContain('limit')
	})

	it('should only report the original error if the last environment fails', async () => {
		const directory = await createProject({ 'public/video.mp4': oversize })
		const { customLogger, getMessages } = createViteLogger()

		const builder = await createBuilder({
			builder: {},
			configFile: false,
			customLogger,
			environments: environmentConfig.environments!,
			plugins: [
				mtow(),
				{
					applyToEnvironment: ({ name }) => name === 'ssr',
					buildEnd() {
						throw new Error('Original problem')
					},
					name: 'broken',
				},
			],
			root: directory,
		})
		await expect(builder.buildApp()).rejects.toThrow('Original problem')
		expect(getMessages().error.join('\n')).not.toContain('limit')
	})

	it('should only report the original error if the build fails', async () => {
		const directory = await createProject({ 'dist/video.mp4': oversize })
		const { customLogger, getMessages } = createViteLogger()

		await expect(
			build({
				build: { emptyOutDir: false },
				configFile: false,
				customLogger,
				plugins: [
					mtow(),
					{
						generateBundle() {
							throw new Error('Original problem')
						},
						name: 'broken',
					},
				],
				root: directory,
			}),
		).rejects.toThrow('Original problem')
		expect(getMessages().error.join('\n')).not.toContain('limit')
	})

	it('should not check watch builds', async () => {
		const directory = await createProject({ 'public/video.mp4': oversize })
		const { customLogger, getMessages } = createViteLogger()

		const watcher = await build({
			// @ts-expect-error - Vite only turns on polling with this, but its types leave it out
			build: { watch: { chokidar: { usePolling: true } } },
			configFile: false,
			customLogger,
			plugins: [mtow()],
			root: directory,
		})
		if (!('on' in watcher)) {
			throw new Error('Expected a watcher')
		}

		const codes: string[] = []
		await new Promise<void>((resolve) => {
			watcher.on('event', (event) => {
				codes.push(event.code)
				if (event.code === 'END' || event.code === 'ERROR') {
					resolve()
				}
			})
		})
		await watcher.close()

		expect(codes).toContain('BUNDLE_END')
		expect(getMessages()).toEqual({ error: [], info: [], warn: [] })
	})

	it('should only check client output in Vite 5', async () => {
		const directory = await createProject()
		const { customLogger, getMessages } = createViteLogger()

		for (const ssr of [false, './main.js']) {
			await buildVite5({
				build: { outDir: ssr === false ? 'dist/client' : 'dist/server', ssr },
				configFile: false,
				customLogger,
				plugins: [mtow() as PluginOption],
				root: directory,
			})
		}

		expect(getMessages().info).toEqual([
			expect.stringContaining(path.join(directory, 'dist/client')),
		])
	})
})
