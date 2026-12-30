/**
 * This entry file is for Rsbuild plugin.
 *
 * @module
 */

import { mtow } from './index'

/**
 * Rsbuild plugin
 *
 * @example
 * 	;```ts
 * 	// rsbuild.config.ts
 * 	import { defineConfig } from '@rsbuild/core'
 * 	import mtow from '@kitschpatrol/unplugin-mtow/rsbuild'
 *
 * 	export default defineConfig({
 * 	  plugins: [mtow()],
 * 	})
 * 	```
 */
const { rsbuild } = mtow
export default rsbuild
export { rsbuild as 'module.exports' }
