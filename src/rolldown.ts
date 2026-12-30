/**
 * This entry file is for Rolldown plugin.
 *
 * @module
 */

import { mtow } from './index'

/**
 * Rolldown plugin
 *
 * @example
 * 	;```ts
 * 	// rolldown.config.js
 * 	import mtow from '@kitschpatrol/unplugin-mtow/rolldown'
 *
 * 	export default {
 * 	  plugins: [mtow()],
 * 	}
 * 	```
 */
const { rolldown } = mtow
export default rolldown
export { rolldown as 'module.exports' }
