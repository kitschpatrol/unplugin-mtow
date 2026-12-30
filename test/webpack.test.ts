import { rspack } from '@rspack/core'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import webpack from 'webpack'
import rspackPlugin from '../src/rspack'
import mtow from '../src/webpack'
import { createProject, oversize, spyOnConsole } from './project'

describe('webpack', () => {
	it('should report every configuration, including ones with other errors', async () => {
		const directory = await createProject({
			'dist/broken/video.mp4': oversize,
			'dist/large/video.mp4': oversize,
		})
		const messages = spyOnConsole()
		const getConfig = (name: string, entry: string) => ({
			context: directory,
			entry,
			mode: 'production' as const,
			name,
			output: { path: path.join(directory, 'dist', name) },
			plugins: [mtow()],
		})

		const errors = await new Promise<Error[]>((resolve, reject) => {
			webpack([
				getConfig('large', './main.js'),
				getConfig('broken', './missing.js'),
				getConfig('small', './main.js'),
			]).run((error, stats) => {
				if (error) {
					reject(error)
				} else {
					resolve(stats?.stats.flatMap(({ compilation }) => compilation.errors) ?? [])
				}
			})
		})

		expect(errors.map(({ message }) => message)).toEqual([
			expect.stringContaining('Over 1 limit'),
			expect.stringContaining("Can't resolve './missing.js'"),
		])
		expect(errors[0]?.stack).toBeUndefined()
		expect(messages.error).toHaveLength(1)
		expect(messages.info).toEqual([expect.stringContaining(path.join(directory, 'dist/small'))])
	})

	it.for(['rspack', 'webpack'] as const)('should not check watch builds with %s', async (name) => {
		const directory = await createProject({ 'dist/video.mp4': oversize })
		const messages = spyOnConsole()

		const config = {
			context: directory,
			entry: './main.js',
			mode: 'production' as const,
			output: { path: path.join(directory, 'dist') },
		}
		const compiler =
			name === 'webpack'
				? webpack({ ...config, plugins: [mtow()] })
				: rspack({ ...config, plugins: [rspackPlugin()] })
		const errorCount = await new Promise<number | undefined>((resolve) => {
			compiler.watch(
				{ poll: true },
				(_error: unknown, stats?: { toJson: () => { errors?: unknown[] } }) => {
					resolve(stats?.toJson().errors?.length)
				},
			)
		})
		await new Promise<void>((resolve) => {
			compiler.close(() => {
				resolve()
			})
		})

		expect(errorCount).toBe(0)
		expect(messages).toEqual({ error: [], info: [], warn: [] })
	})
})
