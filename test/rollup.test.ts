import type { InputPluginOption } from 'rollup4'
import path from 'node:path'
import { setTimeout } from 'node:timers/promises'
import { rolldown } from 'rolldown'
import { rollup, watch } from 'rollup'
import { rollup as rollup4 } from 'rollup4'
import { describe, expect, it } from 'vitest'
import rolldownPlugin from '../src/rolldown'
import rollupPlugin from '../src/rollup'
import { createProject, oversize, spyOnConsole, writeFiles } from './project'

describe('rollup and rolldown', () => {
	it('should check the folder of every output', async () => {
		const directory = await createProject({ 'dist/first/video.mp4': oversize })
		const messages = spyOnConsole()

		const bundle = await rollup({
			input: path.join(directory, 'main.js'),
			plugins: [rollupPlugin()],
		})
		await bundle.write({ file: path.join(directory, 'dist/first/main.js') })
		await bundle.write({ dir: path.join(directory, 'dist/second') })

		await expect(bundle.close()).rejects.toThrow(path.join(directory, 'dist/first'))
		expect(messages.info).toEqual([expect.stringContaining(path.join(directory, 'dist/second'))])
	})

	it('should count files that other plugins add after the build', async () => {
		const directory = await createProject()
		const messages = spyOnConsole()

		const bundle = await rollup({
			input: path.join(directory, 'main.js'),
			plugins: [
				rollupPlugin(),
				{
					async closeBundle() {
						await writeFiles(directory, { 'dist/video.mp4': oversize })
					},
					name: 'late',
				},
			],
		})
		await bundle.write({ dir: path.join(directory, 'dist') })

		await expect(bundle.close()).rejects.toThrow('Over 1 limit')
		expect(messages.error[0]).toContain('video.mp4')
	})

	it('should not check a build that failed halfway', async () => {
		const directory = await createProject({ 'dist/video.mp4': oversize })
		const messages = spyOnConsole()

		const bundle = await rolldown({
			cwd: directory,
			input: 'main.js',
			plugins: [
				rolldownPlugin(),
				{
					generateBundle({ format }) {
						if (format === 'cjs') {
							throw new Error('Original problem')
						}
					},
					name: 'broken',
				},
			],
		})
		await bundle.write({ dir: 'dist' })
		await expect(bundle.write({ dir: 'dist', format: 'cjs' })).rejects.toThrow('Original problem')
		await bundle.close()

		expect(messages).toEqual({ error: [], info: [], warn: [] })
	})

	it('should not check a build if a later plugin fails after the files are saved', async () => {
		const directory = await createProject({ 'dist/video.mp4': oversize })
		const messages = spyOnConsole()

		const bundle = await rollup({
			input: path.join(directory, 'main.js'),
			plugins: [
				rollupPlugin(),
				{
					name: 'broken',
					writeBundle: {
						handler() {
							throw new Error('Original problem')
						},
						order: 'post',
						sequential: true,
					},
				},
			],
		})
		const result = bundle.write({ dir: path.join(directory, 'dist') })
		await expect(result).rejects.toThrow('Original problem')
		await bundle.close()

		expect(messages).toEqual({ error: [], info: [], warn: [] })
	})

	it('should not hide an error from the start of a later output', async () => {
		const directory = await createProject({ 'dist/video.mp4': oversize })
		const messages = spyOnConsole()

		const bundle = await rolldown({
			cwd: directory,
			input: 'main.js',
			plugins: [
				{
					name: 'broken',
					renderStart({ format }) {
						if (format === 'cjs') {
							throw new Error('Original problem')
						}
					},
				},
				rolldownPlugin(),
			],
		})
		await bundle.write({ dir: 'dist' })
		await expect(bundle.write({ dir: 'dist', format: 'cjs' })).rejects.toThrow('Original problem')
		await bundle.close()

		expect(messages).toEqual({ error: [], info: [], warn: [] })
	})

	it('should not check a build if one of several outputs fails later than the others', async () => {
		const directory = await createProject({ 'dist/video.mp4': oversize })
		const messages = spyOnConsole()

		// Rollup 5 passes the error to the plugin, and earlier versions don't
		const bundle = await rollup4({
			input: path.join(directory, 'main.js'),
			plugins: [
				{
					name: 'broken',
					async renderChunk(_code, _chunk, { format }) {
						if (format !== 'cjs') {
							return
						}

						await setTimeout(50)
						throw new Error('Original problem')
					},
				},
				rollupPlugin() as InputPluginOption,
			],
		})
		const output = { dir: path.join(directory, 'dist') }
		const results = await Promise.allSettled([
			bundle.write(output),
			bundle.write({ ...output, format: 'cjs' }),
		])
		await bundle.close()

		expect(results.map(({ status }) => status)).toEqual(['fulfilled', 'rejected'])
		expect(messages).toEqual({ error: [], info: [], warn: [] })
	})

	describe('after another build with the same plugin fails', () => {
		const broken = {
			name: 'broken',
			renderChunk() {
				throw new Error('Original problem')
			},
		}

		it('should check a build that starts later, even if the failed one is never closed', async () => {
			const directory = await createProject({ 'dist/video.mp4': oversize })
			spyOnConsole()

			const input = path.join(directory, 'main.js')
			const output = { dir: path.join(directory, 'dist') }
			const plugin = rollupPlugin() as InputPluginOption

			const brokenBundle = await rollup4({ input, plugins: [broken, plugin] })
			await expect(brokenBundle.write(output)).rejects.toThrow('Original problem')

			const bundle = await rollup4({ input, plugins: [plugin] })
			await bundle.write(output)
			await expect(bundle.close()).rejects.toThrow('Over 1 limit')
		})

		it('should check a build that has already started', async () => {
			const directory = await createProject({ 'dist/video.mp4': oversize })
			spyOnConsole()

			const input = path.join(directory, 'main.js')
			const output = { dir: path.join(directory, 'dist') }
			const plugin = rollupPlugin() as InputPluginOption

			const brokenBundle = await rollup4({ input, plugins: [broken, plugin] })
			const bundle = await rollup4({ input, plugins: [plugin] })
			await expect(brokenBundle.write(output)).rejects.toThrow('Original problem')
			await brokenBundle.close()

			await bundle.write(output)
			await expect(bundle.close()).rejects.toThrow('Over 1 limit')
		})
	})

	it.for(['rolldown', 'rollup'] as const)(
		'should check the build if more output stays in memory with %s',
		async (name) => {
			const directory = await createProject({ 'dist/video.mp4': oversize })
			spyOnConsole()

			const input = path.join(directory, 'main.js')
			const bundle =
				name === 'rollup'
					? await rollup({ input, plugins: [rollupPlugin()] })
					: await rolldown({ input, plugins: [rolldownPlugin()] })
			await bundle.write({ dir: path.join(directory, 'dist') })
			await bundle.generate({ format: 'cjs' })

			await expect(bundle.close()).rejects.toThrow('Over 1 limit')
		},
	)

	it('should not check watch builds', async () => {
		const directory = await createProject({ 'dist/video.mp4': oversize })
		const messages = spyOnConsole()

		const watcher = watch({
			input: path.join(directory, 'main.js'),
			output: { dir: path.join(directory, 'dist') },
			plugins: [rollupPlugin()],
			watch: { chokidar: { backend: 'polling' } },
		})
		const codes: string[] = []
		await new Promise<void>((resolve) => {
			watcher.on('event', async (event) => {
				codes.push(event.code)
				if (event.code === 'BUNDLE_END') {
					await event.result.close()
				} else if (event.code === 'END' || event.code === 'ERROR') {
					resolve()
				}
			})
		})
		await watcher.close()

		expect(codes).toContain('BUNDLE_END')
		expect(messages).toEqual({ error: [], info: [], warn: [] })
	})
})
