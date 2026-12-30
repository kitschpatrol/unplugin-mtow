/**
 * This entry file is for Bun plugin.
 *
 * @module
 */

import type { UnpluginInstance } from 'unplugin'
import type { Options } from './core/options'
import { mtow } from './index'

/**
 * Bun plugin
 *
 * @example
 * 	;```ts
 * 	// Build with Bun
 * 	import mtow from '@kitschpatrol/unplugin-mtow/bun'
 *
 * 	Bun.build({ plugins: [mtow()] })
 * 	```
 */
// eslint-disable-next-line prefer-destructuring -- The inferred type isn't importable from the declaration file
const bun: UnpluginInstance<Options | undefined, true>['bun'] = mtow.bun
export default bun
export { bun as 'module.exports' }
