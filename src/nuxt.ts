/**
 * This entry file is for Nuxt module.
 *
 * @module
 */

import type { NuxtModule } from '@nuxt/schema'
import { defineNuxtModule, useLogger } from '@nuxt/kit'
import { validateOptions } from 'mtow'
import type { Options } from './core/options'
import { checkBuild } from './core/check-build'

const name = 'unplugin-mtow'
const workerPresets = new Set(['cloudflare-durable', 'cloudflare-module'])

/**
 * Nuxt module
 *
 * @example
 * 	;```ts
 * 	// nuxt.config.ts
 * 	export default defineNuxtConfig({
 * 	  modules: ['unplugin-mtow/nuxt'],
 * 	})
 * 	```
 */
const nuxtModule: NuxtModule<Options> = defineNuxtModule<Options>({
	meta: {
		configKey: 'mtow',
		name,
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
				const { publicDir, serverDir } = output as { publicDir: string; serverDir: string }
				const { provider = 'cloudflare-workers' } = options
				const hasWorker =
					provider === 'cloudflare-workers' &&
					!isStatic &&
					preset !== undefined &&
					workerPresets.has(preset)

				await checkBuild(
					{ ...options, worker: options.worker ?? (hasWorker ? serverDir : undefined) },
					{ folders: [publicDir], logger: useLogger(name), root: nuxt.options.rootDir },
				)
			})
		})
	},
})

export default nuxtModule
