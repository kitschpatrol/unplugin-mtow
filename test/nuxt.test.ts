import type { Nuxt } from '@nuxt/schema'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import type { Options } from '../src/index'
import mtow from '../src/nuxt'
import { createProject, oversize, spyOnOutput } from './project'

/**
 * Run the module's hooks in the order that Nuxt and Nitro do. Nuxt is too large
 * to install just for this test.
 */
async function buildNuxt(
	directory: string,
	{
		dev = false,
		preset = 'cloudflare-module',
		static: isStatic = false,
		...options
	}: Options & { dev?: boolean; preset?: string; static?: boolean } = {},
): Promise<boolean> {
	type Hook = (context: unknown) => Promise<void> | void

	const nuxtHooks = new Map<string, Hook>()
	const nitroHooks = new Map<string, Hook>()
	const nuxt = {
		hook(name: string, hook: Hook) {
			nuxtHooks.set(name, hook)
		},
		options: { dev, rootDir: directory },
	}
	const nitro = {
		hooks: {
			hook(name: string, hook: Hook) {
				nitroHooks.set(name, hook)
			},
		},
		options: {
			output: {
				dir: path.join(directory, '.output'),
				publicDir: path.join(directory, '.output/public'),
				serverDir: path.join(directory, '.output/server'),
			},
			preset,
			static: isStatic,
		},
	}

	await mtow(options, nuxt as unknown as Nuxt)
	await nuxtHooks.get('nitro:init')?.(nitro)
	const compiled = nitroHooks.get('compiled')
	await compiled?.(nitro)
	return compiled !== undefined
}

const output = { '.output/public/index.html': 1, '.output/server/index.mjs': 65 * 1024 ** 2 }

describe('nuxt', () => {
	it('should check the public folder', async () => {
		const directory = await createProject({ '.output/public/video.mp4': oversize })
		spyOnOutput()
		await expect(buildNuxt(directory, { preset: 'static', static: true })).rejects.toThrow(
			path.join(directory, '.output/public'),
		)
	})

	it('should check the server if it becomes a Cloudflare Worker', async () => {
		const directory = await createProject(output)
		spyOnOutput()
		await expect(buildNuxt(directory)).rejects.toThrow('65 MiB Worker')
		for (const preset of ['cloudflare-module-legacy', 'cloudflare-worker']) {
			await expect(buildNuxt(directory, { preset })).rejects.toThrow('65 MiB Worker')
		}

		await expect(buildNuxt(directory, { preset: 'node-server' })).resolves.toBe(true)
		await expect(buildNuxt(directory, { provider: 'netlify' })).resolves.toBe(true)
	})

	it('should check rules outside of the public folder on Cloudflare Pages', async () => {
		const rules = Array.from({ length: 101 }, (_, i) => `/${i}\n  X-Test: 1\n`).join('')
		const directory = await createProject({ '.output/_headers': rules, '.output/public/a.txt': 1 })
		spyOnOutput()
		await expect(
			buildNuxt(directory, { preset: 'cloudflare-pages', provider: 'cloudflare-pages' }),
		).rejects.toThrow('Over 1 limit for Cloudflare Pages')
	})

	it('should resolve options from the root of the project', async () => {
		const directory = await createProject({ ...output, 'other/worker.js': 1 })
		spyOnOutput()
		await expect(buildNuxt(directory, { worker: 'other' })).resolves.toBe(true)
	})

	it('should reject a misspelled tier before the build', async () => {
		const directory = await createProject()
		// @ts-expect-error - Plugins are often configured in JavaScript
		await expect(buildNuxt(directory, { dev: true, tier: 'payed' })).rejects.toThrow(
			'Cloudflare Workers has no "payed" tier',
		)
	})

	it('should not run in development', async () => {
		const directory = await createProject()
		await expect(buildNuxt(directory, { dev: true })).resolves.toBe(false)
	})
})
