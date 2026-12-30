/* eslint-disable unicorn/no-this-outside-of-class -- Vite provides the plugin context as `this` */

import type { Environment, Plugin, ResolvedConfig } from 'vite'
import { stat } from 'node:fs/promises'
import path from 'node:path'
import type { Options } from './options'
import { checkBuild } from './check-build'

const cloudflareFolder = path.join('.cloudflare', 'output')
const workerConfigFile = path.join('v1', 'workers', 'default', 'worker.config.json')

/** Get the environment, which Vite 5 and earlier don't have. */
function getEnvironment(context: { environment?: Environment }): Environment | undefined {
	return context.environment
}

/** Check if a file was saved since a point in time. */
async function isNewerThan(file: string, time: number): Promise<boolean> {
	try {
		const { mtimeMs } = await stat(file)
		return mtimeMs >= time
	} catch (error) {
		if (error instanceof Error && 'code' in error && error.code === 'ENOENT') {
			return false
		}

		throw error
	}
}

/**
 * Create the hooks of two Vite plugins that check the build once it's finished.
 *
 * There's no single hook for that. Cloudflare's plugin and several frameworks
 * still move files in their `buildApp` hooks, after the last `closeBundle`. But
 * `buildApp` hooks don't run in every kind of build, and in a plain `vite
 * build` they all run before there's any output. A plugin only gets one
 * `buildApp` hook, so finding out if they run takes a plugin of its own.
 */
export function createViteHooks(options: Options): Record<'check' | 'start', Partial<Plugin>> {
	type Output = {
		/** Undefined in Vite 5 and earlier. */
		environment: string | undefined
		folder: string
		/** Whether browsers load the files. */
		isSite: boolean
	}

	let config: ResolvedConfig
	let startTime = 0
	let isBuildingApp = false
	let lastEnvironment: string | undefined
	let outputs: Output[] = []
	const finishedEnvironments = new Set<string | undefined>()

	async function check(): Promise<void> {
		// Frameworks can copy files here without Vite. Older output is from another build.
		const cloudflareOutput = path.join(config.root, cloudflareFolder)
		const hasCloudflareOutput = await isNewerThan(
			path.join(cloudflareOutput, workerConfigFile),
			startTime,
		)
		const siteFolders = outputs.filter(({ isSite }) => isSite).map(({ folder }) => folder)

		outputs = []
		try {
			await checkBuild(options, {
				folders: hasCloudflareOutput ? [cloudflareOutput] : siteFolders,
				logger: config.logger,
				root: config.root,
			})
		} catch (error) {
			if (error instanceof Error) {
				// Vite 7 and earlier only print the stack
				error.stack = error.message
			}

			throw error
		}
	}

	return {
		check: {
			apply: 'build',
			buildApp: {
				async handler({ environments }) {
					isBuildingApp = false
					if (outputs.length > 0) {
						await check()
					} else {
						// Vite builds all of them in this order after the hooks
						lastEnvironment = Object.keys(environments).at(-1)
					}
				},
				order: 'post',
			},
			closeBundle: {
				async handler() {
					const environment = getEnvironment(this)?.name
					const isFinished = finishedEnvironments.delete(environment)
					if (!isFinished) {
						// The build failed, and checking an earlier output would hide the error
						outputs = outputs.filter((output) => output.environment !== environment)
						return
					}

					// The last environment might not have any output itself
					const isLast = environment === lastEnvironment
					const hasOutput = outputs.some((output) => isLast || output.environment === environment)
					if (hasOutput && !isBuildingApp && (isLast || lastEnvironment === undefined)) {
						await check()
					}
				},
				order: 'post',
				// eslint-disable-next-line ts/no-deprecated -- Only Vite 8 and later always do this
				sequential: true,
			},
			configResolved(resolvedConfig) {
				config = resolvedConfig
				startTime = Date.now()
				lastEnvironment = undefined
			},
			generateBundle: {
				handler(_outputOptions, _bundle, isWrite) {
					if (!isWrite) {
						finishedEnvironments.add(getEnvironment(this)?.name)
					}
				},
				order: 'post',
			},
			renderStart: {
				handler() {
					finishedEnvironments.delete(getEnvironment(this)?.name)
				},
				order: 'pre',
			},
			sharedDuringBuild: true,
			writeBundle: {
				handler({ dir, file }) {
					const environment = getEnvironment(this)
					finishedEnvironments.add(environment?.name)
					if (this.meta.watchMode) {
						return
					}

					const folder = dir ?? (file === undefined ? config.build.outDir : path.dirname(file))
					outputs.push({
						environment: environment?.name,
						folder: path.resolve(config.root, folder),
						isSite:
							environment === undefined
								? config.build.ssr === false
								: environment.config.consumer === 'client',
					})
				},
				order: 'post',
				// eslint-disable-next-line ts/no-deprecated -- Only Vite 8 and later always do this
				sequential: true,
			},
		},
		start: {
			apply: 'build',
			buildApp: {
				// eslint-disable-next-line ts/require-await -- Vite's type is a promise
				async handler() {
					isBuildingApp = true
					// A failed build can leave some behind
					outputs = []
				},
				order: 'pre',
			},
			sharedDuringBuild: true,
		},
	}
}
