/**
 * This entry file is for esbuild plugin.
 *
 * @module
 */

import { mtow } from './index'

// @case-police-ignore esbuild

/**
 * Esbuild plugin
 *
 * @example
 * 	;```ts
 * 	import { build } from 'esbuild'
 * 	import mtow from '@kitschpatrol/unplugin-mtow/esbuild'
 *
 * 	build({ plugins: [mtow()] })
 * 	```
 */
const { esbuild } = mtow
export default esbuild
export { esbuild as 'module.exports' }
