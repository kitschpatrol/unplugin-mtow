import type { AstroUserConfig } from 'astro'
import { build } from 'astro'
import path from 'node:path'
import { describe, expect, it, vi } from 'vitest'
import type { Options } from '../src/index'
import mtow from '../src/astro'
import { createProject, oversize, spyOnOutput, writeFiles } from './project'

const workerFolder = '.cloudflare/output/v1/workers/default'

/** Build the site with the integration first in the list. */
async function buildSite(
	directory: string,
	{ integrations = [], options, ...config }: AstroUserConfig & { options?: Options } = {},
): Promise<void> {
	await build({
		configFile: false,
		integrations: [mtow(options), ...integrations],
		root: directory,
		...config,
	})
}

describe('astro', () => {
	it('should check a site without client JavaScript', async () => {
		const directory = await createProject()
		const getOutput = spyOnOutput()

		await buildSite(directory)

		expect(getOutput()).toContain(
			`[unplugin-mtow] Within all limits for Cloudflare Workers (Free): 1 file, 5 B in ${path.join(directory, 'dist')}\n`,
		)
	})

	it('should count files that other integrations add, even if they are listed later', async () => {
		const directory = await createProject()
		const getOutput = spyOnOutput()

		await expect(
			buildSite(directory, {
				integrations: [
					{
						hooks: {
							async 'astro:build:done'() {
								await writeFiles(directory, { 'dist/video.mp4': oversize })
							},
						},
						name: 'late',
					},
				],
			}),
		).rejects.toThrow('Over 1 limit for Cloudflare Workers (Free)')
		expect(getOutput()).toContain('26 MiB  video.mp4')
	})

	it("should check all of Cloudflare's build output if the site has a base path", async () => {
		const directory = await createProject()
		const getOutput = spyOnOutput()

		await expect(
			buildSite(directory, {
				base: '/docs',
				integrations: [
					{
						hooks: {
							// Astro's Cloudflare adapter saves these outside of the base path
							async 'astro:build:done'() {
								await writeFiles(directory, {
									[`${workerFolder}/assets/_redirects`]: '/a /b\n'.repeat(2001),
									[`${workerFolder}/bundle/index.js`]: 1024,
									[`${workerFolder}/worker.config.json`]: JSON.stringify({
										manifest: { mainModule: 'index.js', modules: {}, type: 'partial' },
									}),
								})
							},
						},
						name: 'cloudflare',
					},
				],
				outDir: `./${workerFolder}/assets/docs`,
			}),
		).rejects.toThrow('1 KiB Worker')
		expect(getOutput()).toContain('First rule over the limit: _redirects:2001')
	})

	it('should resolve options from the root of the project', async () => {
		const directory = await createProject({ 'other/video.mp4': oversize })
		spyOnOutput()
		await expect(buildSite(directory, { options: { folder: 'other' } })).rejects.toThrow(
			path.join(directory, 'other'),
		)
	})

	it('should not add the check to development servers', () => {
		const updateConfig = vi.fn<(config: unknown) => never>()
		const setup = mtow().hooks['astro:config:setup'] as (context: unknown) => void
		setup({ command: 'dev', updateConfig })
		expect(updateConfig).not.toHaveBeenCalled()
		setup({ command: 'build', updateConfig })
		expect(updateConfig).toHaveBeenCalledTimes(1)
	})
})
