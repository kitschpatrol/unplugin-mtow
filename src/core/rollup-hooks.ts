/* eslint-disable unicorn/no-this-outside-of-class -- Bundlers provide the plugin context as `this` */

import type { NormalizedInputOptions as RolldownInputOptions } from 'rolldown'
import type { NormalizedInputOptions as RollupInputOptions } from 'rollup'
import path from 'node:path'
import type { Options } from './options'
import { checkBuild } from './check-build'

type RollupHooks = {
	closeBundle: {
		handler: (this: { meta: { watchMode: boolean } }, error?: Error) => Promise<void>
		order: 'post'
		sequential: true
	}
	generateBundle: {
		handler: (outputOptions: unknown, bundle: unknown, isWrite: boolean) => void
		order: 'post'
	}
	options: () => void
	renderStart: {
		handler: (
			outputOptions: unknown,
			inputOptions: RolldownInputOptions | RollupInputOptions,
		) => void
		order: 'pre'
	}
	writeBundle: {
		handler: (outputOptions: { dir?: string | undefined; file?: string | undefined }) => void
		order: 'post'
		sequential: true
	}
}

/**
 * Create hooks for Rollup and Rolldown that check every output folder once the
 * bundle closes.
 */
export function createRollupHooks(options: Options): RollupHooks {
	const folders = new Set<string>()
	let root = process.cwd()
	let unfinishedCount = 0

	return {
		closeBundle: {
			async handler(error) {
				// Rolldown and Rollup 4 don't pass errors from output, so look for output that didn't finish
				const hasFailed = error !== undefined || unfinishedCount > 0
				const writtenFolders = [...folders]
				folders.clear()
				unfinishedCount = 0

				if (!hasFailed && !this.meta.watchMode && writtenFolders.length > 0) {
					await checkBuild(options, { folders: writtenFolders, root })
				}
			},
			order: 'post',
			sequential: true,
		},
		generateBundle: {
			handler(_outputOptions, _bundle, isWrite) {
				// Output that stays in memory is finished here
				if (!isWrite) {
					unfinishedCount--
				}
			},
			order: 'post',
		},
		options() {
			// An earlier build with the same plugin can fail without closing its bundle
			unfinishedCount = 0
		},
		renderStart: {
			handler(_outputOptions, inputOptions) {
				// Only Rolldown has this option
				root = 'cwd' in inputOptions ? path.resolve(inputOptions.cwd) : process.cwd()
				unfinishedCount++
			},
			order: 'pre',
		},
		writeBundle: {
			handler({ dir, file }) {
				unfinishedCount--
				// Rolldown writes to `dist` by default, without filling in the option
				folders.add(path.resolve(root, dir ?? (file === undefined ? 'dist' : path.dirname(file))))
			},
			order: 'post',
			sequential: true,
		},
	}
}
