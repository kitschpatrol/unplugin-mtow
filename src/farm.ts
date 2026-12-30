/**
 * This entry file is for Farm plugin.
 *
 * @module
 */

import { mtow } from './index'

/**
 * Farm plugin
 *
 * @example
 * 	;```ts
 * 	// farm.config.js
 * 	import mtow from '@kitschpatrol/unplugin-mtow/farm'
 *
 * 	export default {
 * 	  plugins: [mtow()],
 * 	}
 * 	```
 */
const { farm } = mtow
export default farm
export { farm as 'module.exports' }
