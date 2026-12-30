/**
 * This entry file is for Nuxt module.
 *
 * @module
 */

import type { NuxtModule } from '@nuxt/schema'
import { validateOptions } from '@kitschpatrol/mtow'
import { defineNuxtModule, useLogger } from '@nuxt/kit'
import type { Options } from './core/options'
import { checkBuild } from './core/check-build'

const workerPresets = new Set([
	'cloudflare-durable',
	'cloudflare-module',
	// Nitro uses this instead if the compatibility date is before 2024-09-19
	'cloudflare-module-legacy',
	'cloudflare-worker',
])

/**
 * Nuxt module
 *
 * @example
 * 	;```ts
 * 	// nuxt.config.ts
 * 	export default defineNuxtConfig({
 * 	  modules: ['@kitschpatrol/unplugin-mtow/nuxt'],
 * 	})
 * 	```
 */
const nuxtModule: NuxtModule<Options> = defineNuxtModule<Options>({
	meta: {
		configKey: 'mtow',
		name: '@kitschpatrol/unplugin-mtow',
	},
	setup(options, nuxt) {
		// Find mistakes now instead of at the end of the build
		validateOptions(options)

		if (nuxt.options.dev) {
			return
		}

		// Nitro puts the site together after Vite or webpack is done
		nuxt.hook('nitro:init', (nitro) => {
			nitro.hooks.hook('compiled', async () => {
				const { output, preset, static: isStatic } = nitro.options
				// Nuxt's own types for these are loose unless Nitro is installed too
				const { dir, publicDir, serverDir } = output as Record<
					'dir' | 'publicDir' | 'serverDir',
					string
				>
				const { provider = 'cloudflare-workers' } = options
				const hasWorker =
					provider === 'cloudflare-workers' &&
					!isStatic &&
					preset !== undefined &&
					workerPresets.has(preset)

				// If there's a base URL, `_headers` and `_redirects` are outside of the public folder
				const isPages = preset?.startsWith('cloudflare-pages') ?? false

				await checkBuild(
					{ ...options, worker: options.worker ?? (hasWorker ? serverDir : undefined) },
					{
						folders: [isPages ? dir : publicDir],
						logger: useLogger('unplugin-mtow'),
						root: nuxt.options.rootDir,
					},
				)
			})
		})
	},
})

export default nuxtModule
