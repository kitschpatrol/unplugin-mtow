import { describe, expect, it } from 'vitest'
import type { Options } from '../src/index'
import astro from '../src/astro'
import esbuild from '../src/esbuild'
import vite from '../src/vite'

const entries: Record<string, (options: Options) => unknown> = { astro, esbuild, vite }

describe('options', () => {
	it.for(Object.entries(entries))(
		'should reject a misspelled tier before the build with %s',
		([, createPlugin]) => {
			expect(() => {
				// @ts-expect-error - Plugins are often configured in JavaScript
				createPlugin({ tier: 'payed' })
			}).toThrow('Cloudflare Workers has no "payed" tier. Use one of: free, paid.')
		},
	)
})
