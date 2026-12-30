import fs from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { stripVTControlCharacters } from 'node:util'
import { onTestFinished, vi } from 'vitest'

const fixtureDirectory = path.resolve(import.meta.dirname, 'fixtures/site')

/** Larger than Cloudflare's limit of 25 MiB for each file. */
export const oversize = 26 * 1024 ** 2

/** More than 80% of Cloudflare's limit of 25 MiB for each file. */
export const almostOversize = 21 * 1024 ** 2

/**
 * Copy the fixture site to a temporary directory, which is deleted when the
 * test finishes.
 *
 * @param files - More files to add, by relative path. A number creates a file
 *   of that many bytes.
 */
export async function createProject(files: Record<string, number | string> = {}): Promise<string> {
	// Vite needs the real path, and the macOS temp directory is a symlink
	const temporaryDirectory = await fs.realpath(os.tmpdir())
	const directory = await fs.mkdtemp(path.join(temporaryDirectory, 'unplugin-mtow-'))
	onTestFinished(async () => fs.rm(directory, { force: true, maxRetries: 3, recursive: true }))
	await fs.cp(fixtureDirectory, directory, { recursive: true })
	await writeFiles(directory, files)
	return directory
}

/** Save files to a directory. A number creates a file of that many bytes. */
export async function writeFiles(
	directory: string,
	files: Record<string, number | string>,
): Promise<void> {
	for (const [name, content] of Object.entries(files)) {
		const file = path.join(directory, name)
		await fs.mkdir(path.dirname(file), { recursive: true })
		await fs.writeFile(file, typeof content === 'number' ? '' : content)
		if (typeof content === 'number') {
			// Doesn't take up any space on most file systems
			await fs.truncate(file, content)
		}
	}
}

/** Create a logger that remembers messages, without their colors. */
export function createLogger() {
	const messages: Record<'error' | 'info' | 'warn', string[]> = { error: [], info: [], warn: [] }
	const log = (level: keyof typeof messages) => (message: string) => {
		messages[level].push(stripVTControlCharacters(message))
	}

	return { error: log('error'), info: log('info'), messages, warn: log('warn') }
}

/** Collect what the plugin logs in bundlers where it uses the console. */
export function spyOnConsole() {
	const logger = createLogger()
	for (const level of ['error', 'info', 'warn'] as const) {
		vi.spyOn(console, level).mockImplementation((message: unknown) => {
			// Without a logger, passing results go to standard error too
			const isPassing = String(message).startsWith('Within all limits')
			logger[isPassing ? 'info' : level](String(message))
		})
	}

	onTestFinished(() => {
		vi.restoreAllMocks()
	})
	return logger.messages
}

/** Collect the text that frameworks with their own logger print. */
export function spyOnOutput(): () => string {
	const chunks: string[] = []
	for (const stream of [process.stdout, process.stderr]) {
		vi.spyOn(stream, 'write').mockImplementation((chunk) => {
			chunks.push(String(chunk))
			return true
		})
	}

	onTestFinished(() => {
		vi.restoreAllMocks()
	})
	return () => stripVTControlCharacters(chunks.join(''))
}
