import path from 'node:path'
import { rolldown } from 'rolldown'
import { rollup } from 'rollup'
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
})
