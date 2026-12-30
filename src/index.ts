import type { Compiler as RspackCompiler, Stats as RspackStats } from '@rspack/core'
import type { UnpluginInstance } from 'unplugin'
import type { Stats, Compiler as WebpackCompiler } from 'webpack'
import { validateOptions } from '@kitschpatrol/mtow'
import path from 'node:path'
import { createUnplugin } from 'unplugin'
import type { Options } from './core/options'
import { checkBuild } from './core/check-build'
import { createRollupHooks } from './core/rollup-hooks'
import { createViteHooks } from './core/vite-hooks'

export type { Options } from './core/options'

const name = 'unplugin-mtow'

const getMessage = (error: unknown): string =>
	error instanceof Error ? error.message : String(error)

/**
 * Checks that a finished build is within the limits of your hosting provider.
 */
export const mtow: UnpluginInstance<Options | undefined, true> = createUnplugin((options = {}) => {
	// Bun's own types aren't installed
	type BunBuild = {
		config: { outdir?: string }
		onEnd: (callback: (result: { success: boolean }) => Promise<void>) => void
	}

	// Find mistakes now instead of at the end of the build
	validateOptions(options)

	const rollupHooks = createRollupHooks(options)
	const viteHooks = createViteHooks(options)
	let farmRoot: string | undefined

	/** Works for webpack and Rspack. Development servers are in watch mode too. */
	function checkCompiler(compiler: RspackCompiler | WebpackCompiler): void {
		compiler.hooks.done.tapPromise(
			{ name, stage: Infinity },
			async (stats: RspackStats | Stats) => {
				if (compiler.watchMode || stats.hasErrors()) {
					return
				}

				const { compilation } = stats
				try {
					await checkBuild(options, {
						// The path always has a default, and can have placeholders, like `[fullhash]`
						folders: [compilation.getPath(compilation.options.output.path!, {})],
						root: compiler.context,
					})
				} catch (error) {
					// Throwing would hide the results of other configurations in the same build
					const compilerError = new compiler.webpack.WebpackError(getMessage(error))
					compilerError.name = name
					// Early versions of Rspack 1 print it
					delete compilerError.stack
					compilation.errors.push(compilerError)
				}
			},
		)
	}

	return [
		{
			name: `${name}:start`,
			vite: viteHooks.start,
		},
		{
			bun: {
				setup(build: BunBuild) {
					build.onEnd(async ({ success }) => {
						if (success && build.config.outdir !== undefined) {
							await checkBuild(options, { folders: [path.resolve(build.config.outdir)] })
						}
					})
				},
			},
			enforce: 'post',
			esbuild: {
				setup(build) {
					build.onEnd(async ({ errors }) => {
						const {
							absWorkingDir: root = process.cwd(),
							outdir,
							outfile,
							write,
						} = build.initialOptions
						const folder = outdir ?? (outfile === undefined ? undefined : path.dirname(outfile))
						if (folder === undefined || write === false || errors.length > 0) {
							return undefined
						}

						try {
							await checkBuild(options, { folders: [path.resolve(root, folder)], root })
							return undefined
						} catch (error) {
							// Throwing would also print where the callback was registered
							return { errors: [{ text: getMessage(error) }] }
						}
					})
				},
			},
			farm: {
				configResolved({ command, root }) {
					farmRoot = command === 'build' ? root : undefined
				},
				// Farm has no hook that runs after it saves the files
				configureCompiler(compiler) {
					if (farmRoot === undefined) {
						return
					}

					const root = farmRoot
					const compile = compiler.compile.bind(compiler)
					compiler.compile = async () => {
						await compile()
						compiler.writeResourcesToDisk()
						compiler.writeResourcesToDisk = () => {
							// Farm calls this next, and would save the same files again
						}

						await checkBuild(options, { folders: [compiler.outputPath()], root })
					}
				},
			},
			name,
			rolldown: rollupHooks,
			rollup: rollupHooks,
			rsbuild: {
				setup(api) {
					api.onAfterBuild({
						async handler({ environments, isWatch, stats }) {
							if (isWatch || stats?.hasErrors()) {
								return
							}

							const sites = Object.values(environments).filter(
								({ config }) => config.output.target === 'web',
							)
							await checkBuild(options, {
								folders: sites.map(({ distPath }) => distPath),
								root: api.context.rootPath,
							})
						},
						order: 'post',
					})
				},
			},
			rspack: checkCompiler,
			vite: viteHooks.check,
			webpack: checkCompiler,
		},
	]
})
