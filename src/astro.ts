/**
 * This entry file is for Astro integration.
 *
 * Astro is not an official unplugin target, so there is no `mtow.astro`.
 *
 * The package omits the `astro-integration` keyword because `astro add` imports
 * integrations from the package root, not from `/astro`.
 *
 * @module
 */

import type { AstroIntegration } from 'astro'
import { validateOptions } from '@kitschpatrol/mtow'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import type { Options } from './core/options'
import { checkBuild } from './core/check-build'

const name = 'unplugin-mtow'
const cloudflareOutput = path.join(path.sep, '.cloudflare', 'output')

/**
 * Get the folder to check from the one Astro passes to `astro:build:done`.
 *
 * In Cloudflare's build output, Astro's folder leaves out the Worker. If the
 * site has a base path, it leaves out `_headers` and `_redirects` too.
 */
function getSiteFolder(directory: URL): string {
	const folder = path.resolve(fileURLToPath(directory))
	const index = folder.lastIndexOf(cloudflareOutput + path.sep)
	return index === -1 ? folder : folder.slice(0, index + cloudflareOutput.length)
}

function createCheckIntegration(options: Options): AstroIntegration {
	let root: string | undefined

	return {
		hooks: {
			async 'astro:build:done'({ dir, logger }) {
				await checkBuild(options, { folders: [getSiteFolder(dir)], logger, root })
			},
			'astro:config:done'({ config }) {
				root = fileURLToPath(config.root)
			},
		},
		name,
	}
}

/**
 * Astro integration
 *
 * @example
 * 	;```ts
 * 	// astro.config.ts
 * 	import { defineConfig } from 'astro/config'
 * 	import mtow from '@kitschpatrol/unplugin-mtow/astro'
 *
 * 	export default defineConfig({
 * 	  integrations: [mtow()],
 * 	})
 * 	```
 */
export default function astro(options: Options = {}): AstroIntegration {
	// Find mistakes now instead of at the end of the build
	validateOptions(options)

	return {
		hooks: {
			'astro:config:setup'({ command, updateConfig }) {
				if (command === 'build') {
					// Astro adds this to the end of the list, so other integrations finish their files first
					updateConfig({ integrations: [createCheckIntegration(options)] })
				}
			},
		},
		name,
	}
}

export { astro as 'module.exports' }
