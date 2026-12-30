import { build } from 'esbuild'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import mtow from '../src/esbuild'
import { createProject, oversize, spyOnConsole } from './project'

describe('esbuild', () => {
	it('should check the folder of a single output file', async () => {
		const directory = await createProject()
		const messages = spyOnConsole()

		await build({
			absWorkingDir: directory,
			bundle: true,
			entryPoints: ['main.js'],
			outfile: 'public/bundle.js',
			plugins: [mtow()],
		})

		expect(messages.info).toEqual([expect.stringContaining(path.join(directory, 'public'))])
	})

	it('should only report the original error if the build fails', async () => {
		const directory = await createProject({ 'dist/video.mp4': oversize })
		const messages = spyOnConsole()

		await expect(
			build({
				absWorkingDir: directory,
				bundle: true,
				entryPoints: ['missing.js'],
				logLevel: 'silent',
				outdir: 'dist',
				plugins: [mtow()],
			}),
		).rejects.toMatchObject({ errors: [{ text: expect.stringContaining('missing.js') as string }] })

		expect(messages.error).toEqual([])
	})

	it('should not check a build that stays in memory', async () => {
		const directory = await createProject({ 'dist/video.mp4': oversize })
		const messages = spyOnConsole()

		await build({
			absWorkingDir: directory,
			bundle: true,
			entryPoints: ['main.js'],
			outdir: 'dist',
			plugins: [mtow()],
			write: false,
		})

		expect(messages).toEqual({ error: [], info: [], warn: [] })
	})
})
