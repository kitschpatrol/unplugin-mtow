/**
 * This entry file is for Rspack plugin.
 *
 * @module
 */

import { mtow } from './index'

/**
 * Rspack plugin
 *
 * @example
 * 	;```js
 * 	// rspack.config.js
 * 	import mtow from '@kitschpatrol/unplugin-mtow/rspack'
 *
 * 	export default {
 * 	  plugins: [mtow()],
 * 	}
 * 	```
 */
const { rspack } = mtow
export default rspack
export { rspack as 'module.exports' }
