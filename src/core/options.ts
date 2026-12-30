import type { CheckOptions } from 'mtow'

/** Accepts every option of mtow's `checkLimits`. */
export type Options = Omit<CheckOptions, 'folder' | 'worker'> & {
	/**
	 * Folder to check, relative to your project's root. False only checks
	 * `worker`.
	 *
	 * Defaults to the folder your build tool wrote the site to.
	 */
	folder?: CheckOptions['folder']
	/**
	 * File or folder with bundled Worker code, relative to your project's root.
	 * Only needed if it isn't in `.cloudflare/output`.
	 */
	worker?: CheckOptions['worker']
}
