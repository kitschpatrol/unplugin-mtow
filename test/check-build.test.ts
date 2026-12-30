import path from 'node:path'
import { describe, expect, it, onTestFinished, vi } from 'vitest'
import { checkBuild } from '../src/core/check-build'
import { almostOversize, createLogger, createProject, oversize } from './project'

describe('checkBuild', () => {
	it('should log one line if the build is within the limits', async () => {
		const root = await createProject({ 'dist/index.html': 1024 })
		const logger = createLogger()

		await checkBuild({}, { folders: [path.join(root, 'dist')], logger, root })

		expect(logger.messages).toEqual({
			error: [],
			info: [
				`Within all limits for Cloudflare Workers (Free): 1 file, 1 KiB in ${path.join(root, 'dist')}`,
			],
			warn: [],
		})
	})

	it('should name the files that are too large, and fail without a stack', async () => {
		const root = await createProject({ 'dist/a/video.mp4': oversize, 'dist/index.html': 1 })
		const logger = createLogger()

		const result = checkBuild({}, { folders: [path.join(root, 'dist')], logger, root })

		await expect(result).rejects.toThrow('Over 1 limit for Cloudflare Workers (Free)')
		await expect(result).rejects.toSatisfy((error: Error) => error.stack === undefined)
		expect(logger.messages).toMatchObject({ info: [], warn: [] })
		expect(logger.messages.error).toHaveLength(1)
		expect(logger.messages.error[0]).toContain('26 MiB  a/video.mp4')
	})

	it('should fail without a stack if there is nothing to check', async () => {
		const root = await createProject()
		const result = checkBuild({ folder: 'missing' }, { folders: [], root })
		await expect(result).rejects.toThrow('No folder at')
		await expect(result).rejects.toSatisfy((error: Error) => error.stack === undefined)
	})

	it('should keep the stack of unexpected errors', async () => {
		const root = await createProject()
		// Node.js rejects this itself, so the error is the same on every platform
		const result = checkBuild({ folder: 'null\0byte' }, { folders: [], root })
		await expect(result).rejects.toThrow('without null bytes')
		await expect(result).rejects.toSatisfy((error: Error) => error.stack !== undefined)
	})

	it('should warn about files that are close to a limit by default', async () => {
		const root = await createProject({ 'dist/video.mp4': almostOversize })
		const build = { folders: [path.join(root, 'dist')], root }

		const logger = createLogger()
		await checkBuild({}, { ...build, logger })
		expect(logger.messages).toMatchObject({ error: [], info: [] })
		expect(logger.messages.warn).toHaveLength(1)
		expect(logger.messages.warn[0]).toContain('21 MiB  video.mp4')

		const quietLogger = createLogger()
		await checkBuild({ warn: false }, { ...build, logger: quietLogger })
		expect(quietLogger.messages).toMatchObject({ error: [], warn: [] })
		expect(quietLogger.messages.info).toHaveLength(1)
	})

	it('should fail on warnings in strict mode', async () => {
		const root = await createProject({ 'dist/video.mp4': almostOversize })
		const logger = createLogger()

		await expect(
			checkBuild({ strict: true }, { folders: [path.join(root, 'dist')], logger, root }),
		).rejects.toThrow('1 warning for Cloudflare Workers (Free)')
		expect(logger.messages.error[0]).toContain('Strict mode counts them as failures.')
	})

	it('should check every folder, but not count nested ones twice', async () => {
		const root = await createProject({
			'dist-legacy/video.mp4': oversize,
			'dist/index.html': 1,
			'dist/nested/index.html': 1,
		})
		const logger = createLogger()
		const folders = ['dist/nested', 'dist', 'dist-legacy', 'dist'].map((folder) =>
			path.join(root, folder),
		)

		await expect(checkBuild({}, { folders, logger, root })).rejects.toThrow('dist-legacy')
		expect(logger.messages.info).toEqual([expect.stringContaining(': 2 files, ')])
		expect(logger.messages.error).toHaveLength(1)
	})

	it('should prefer the folder option, relative to the root', async () => {
		const root = await createProject({ 'dist/index.html': 1, 'other/video.mp4': oversize })
		await expect(
			checkBuild(
				{ folder: 'other' },
				{ folders: [path.join(root, 'dist')], logger: createLogger(), root },
			),
		).rejects.toThrow(path.join(root, 'other'))
	})

	it('should check a Worker with or without a site', async () => {
		const root = await createProject({
			'dist/index.html': 1024,
			'out/worker.js': 2048,
		})
		const logger = createLogger()

		await checkBuild({ worker: 'out' }, { folders: [path.join(root, 'dist')], logger, root })
		await checkBuild({ worker: 'out' }, { folders: [], logger, root })
		await checkBuild({ folder: false, worker: 'out' }, { folders: ['/ignored'], logger, root })

		const prefix = 'Within all limits for Cloudflare Workers (Free):'
		expect(logger.messages.info).toEqual([
			`${prefix} 1 file, 1 KiB in ${path.join(root, 'dist')}, 2 KiB Worker`,
			`${prefix} 2 KiB Worker in ${path.join(root, 'out')}`,
			`${prefix} 2 KiB Worker in ${path.join(root, 'out')}`,
		])
	})

	it('should keep the result out of standard output by default', async () => {
		const root = await createProject({ 'dist/index.html': 1 })
		const info = vi.spyOn(console, 'info').mockReturnValue()
		const error = vi.spyOn(console, 'error').mockReturnValue()
		onTestFinished(() => {
			vi.restoreAllMocks()
		})

		await checkBuild({}, { folders: [path.join(root, 'dist')] })

		expect(info).not.toHaveBeenCalled()
		expect(error).toHaveBeenCalledExactlyOnceWith(expect.stringContaining('Within all limits'))
	})

	it('should do nothing if the build has no site', async () => {
		const logger = createLogger()
		await checkBuild({}, { folders: [], logger })
		expect(logger.messages).toEqual({ error: [], info: [], warn: [] })
	})
})
