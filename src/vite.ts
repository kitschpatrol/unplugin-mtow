/**
 * This entry file is for Vite plugin.
 *
 * @module
 */

import { mtow } from './index'

/**
 * Vite plugin
 *
 * @example
 * 	;```ts
 * 	// vite.config.ts
 * 	import mtow from '@kitschpatrol/unplugin-mtow/vite'
 *
 * 	export default defineConfig({
 * 	  plugins: [mtow()],
 * 	})
 * 	```
 */
const { vite } = mtow
export default vite
export { vite as 'module.exports' }
