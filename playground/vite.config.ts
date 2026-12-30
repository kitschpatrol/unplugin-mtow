import { defineConfig } from 'vite'
import mtow from '../src/vite'

export default defineConfig({
	plugins: [
		// Low enough for a tiny page to set off warnings
		mtow({ warn: 0.001 }),
	],
})
