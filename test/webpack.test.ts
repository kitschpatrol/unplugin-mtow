import path from 'node:path'
import { describe, expect, it } from 'vitest'
import webpack from 'webpack'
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

		const errors = await new Promise<string[]>((resolve, reject) => {
			webpack([
				getConfig('large', './main.js'),
				getConfig('broken', './missing.js'),
				getConfig('small', './main.js'),
			]).run((error, stats) => {
				if (error) {
					reject(error)
				} else {
					resolve(stats?.toJson().errors?.map(({ message }) => message) ?? [])
				}
			})
		})

		expect(errors).toHaveLength(2)
		expect(errors.join('\n')).toContain('Over 1 limit')
		expect(errors.join('\n')).toContain("Can't resolve './missing.js'")
		expect(messages.error).toHaveLength(1)
		expect(messages.info).toEqual([expect.stringContaining(path.join(directory, 'dist/small'))])
	})
})
