import type { CheckOptions, Report } from '@kitschpatrol/mtow'
import { checkLimits, formatReport, formatSummary } from '@kitschpatrol/mtow'
import path from 'node:path'
import type { Options } from './options'

type Logger = Record<'error' | 'info' | 'warn', (message: string) => void>

type Build = {
	/** Absolute paths of the folders that the build tool wrote the site to. */
	folders: Iterable<string>
	logger?: Logger
	/** Absolute path that relative options start from. */
	root?: string
}

/** Leave out folders inside of other folders, since their files count there. */
function getOuterFolders(folders: Iterable<string>): string[] {
	const uniqueFolders = [...new Set(folders)]
	return uniqueFolders.filter((folder) =>
		uniqueFolders.every((other) => other === folder || !folder.startsWith(other + path.sep)),
	)
}

function getTargets(
	{ folder, worker }: Options,
	folders: Iterable<string>,
): Array<CheckOptions['folder']> {
	if (folder !== undefined) {
		return [folder]
	}

	const outerFolders = getOuterFolders(folders)
	return worker !== undefined && outerFolders.length === 0 ? [false] : outerFolders
}

function logReport(report: Report, logger: Logger): void {
	if (!report.ok) {
		logger.error(formatReport(report))
	} else if (report.checks.some(({ status }) => status === 'warn')) {
		logger.warn(formatReport(report))
	} else {
		logger.info(formatSummary(report))
	}
}

/** Build tools print the stack, but it only leads to the plugin's own code. */
function hideStack(error: Error): void {
	delete error.stack
	// Bun prints the source code at this location instead
	Reflect.deleteProperty(error, 'sourceURL')
}

async function checkTarget(options: CheckOptions): Promise<Report> {
	try {
		return await checkLimits(options)
	} catch (error) {
		// Keep the stack of bugs, like a `TypeError`, and of errors from the file system, which have a code
		if (error instanceof Error && error.name === 'Error' && !('code' in error)) {
			hideStack(error)
		}

		throw error
	}
}

/**
 * Compare a finished build to the limits, and log the result. Does nothing if
 * the build has no site, unless the options say what to check.
 *
 * @throws {Error} If the build isn't ready to deploy, or if there's nothing in
 *   the folder
 */
export async function checkBuild(
	options: Options,
	{
		folders,
		// Bundlers can print their own result to standard output, like `webpack --json`
		logger = { ...console, info: console.error },
		root = process.cwd(),
	}: Build,
): Promise<void> {
	const reports = await Promise.all(
		getTargets(options, folders).map(async (folder) =>
			checkTarget({
				...options,
				folder: typeof folder === 'string' ? path.resolve(root, folder) : folder,
				worker: options.worker === undefined ? undefined : path.resolve(root, options.worker),
			}),
		),
	)

	for (const report of reports) {
		logReport(report, logger)
	}

	const failures = reports.filter(({ ok }) => !ok)
	if (failures.length === 0) {
		return
	}

	const error = new Error(failures.map((report) => formatSummary(report)).join('\n'))
	hideStack(error)
	throw error
}
