/**
 * This entry file is for webpack plugin.
 *
 * @module
 */

import { mtow } from './index'

// @case-police-ignore webpack

/**
 * Webpack plugin
 *
 * @example
 * 	;```js
 * 	// webpack.config.js
 * 	import mtow from '@kitschpatrol/unplugin-mtow/webpack'
 *
 * 	export default {
 * 	  plugins: [mtow()],
 * 	}
 * 	```
 */
const { webpack } = mtow
export default webpack
export { webpack as 'module.exports' }
