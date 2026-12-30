/**
 * This entry file is for Rollup plugin.
 *
 * @module
 */

import { mtow } from './index'

/**
 * Rollup plugin
 *
 * @example
 * 	;```ts
 * 	// rollup.config.js
 * 	import mtow from '@kitschpatrol/unplugin-mtow/rollup'
 *
 * 	export default {
 * 	  plugins: [mtow()],
 * 	}
 * 	```
 */
const { rollup } = mtow
export default rollup
export { rollup as 'module.exports' }
