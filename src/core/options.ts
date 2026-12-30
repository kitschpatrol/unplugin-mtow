import type { CheckOptions } from '@kitschpatrol/mtow'

/** `Omit` for each part of a union, to keep tiers tied to their provider. */
type OmitFromEach<Union, Key extends PropertyKey> = Union extends unknown ? Omit<Union, Key> : never

/** Accepts every option of mtow's `checkLimits`. */
export type Options = OmitFromEach<CheckOptions, 'folder' | 'worker'> & {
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
