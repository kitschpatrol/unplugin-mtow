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

	it('should only accept tiers of the provider', () => {
		expect(() => vite({ provider: 'netlify', tier: 'pro' })).not.toThrow()
		// @ts-expect-error - Netlify doesn't have this tier
		expect(() => vite({ provider: 'netlify', tier: 'paid' })).toThrow('Netlify has no "paid" tier')
	})

	it('should reject empty paths instead of checking the root', () => {
		expect(() => vite({ folder: '' })).toThrow('The path of the build folder is empty')
		expect(() => vite({ worker: '' })).toThrow('The path of the Worker is empty')
	})
})
