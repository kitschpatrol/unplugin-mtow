import { createRsbuild } from '@rsbuild/core'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import mtow from '../src/rsbuild'
import { createProject, oversize, spyOnConsole } from './project'

describe('rsbuild', () => {
	it('should only check environments for browsers', async () => {
		// The folders of both environments have the project directory in common
		const directory = await createProject({ 'node_modules/large.bin': oversize })
		const messages = spyOnConsole()

		const rsbuild = await createRsbuild({
			config: {
				environments: {
					node: { output: { distPath: { root: 'server' }, target: 'node' } },
					web: { output: { distPath: { root: 'client' } } },
				},
				logLevel: 'silent',
				plugins: [mtow()],
				source: { entry: { index: './main.js' } },
			},
			cwd: directory,
		})
		const { close } = await rsbuild.build()
		await close()

		expect(messages.error).toEqual([])
		expect(messages.info).toEqual([expect.stringContaining(path.join(directory, 'client'))])
	})
})
