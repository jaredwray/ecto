import nodePath from "node:path";
import {
	defaultOptions,
	type FS,
	Liquid as LiquidEngine,
	type LiquidOptions,
} from "liquidjs";
import { BaseEngine } from "../base-engine.js";
import { readInsideRoot } from "../confined-read.js";
import type { EngineInterface } from "../engine-interface.js";

type LiquidFilter = Parameters<LiquidEngine["registerFilter"]>[1];
type LiquidTag = Parameters<LiquidEngine["registerTag"]>[1];

export class Liquid extends BaseEngine implements EngineInterface {
	private readonly _engines = new Map<string, LiquidEngine>();
	private readonly _filters = new Map<string, LiquidFilter>();
	private readonly _tags = new Map<string, LiquidTag>();

	constructor(options?: Record<string, unknown>) {
		super();

		this.names = ["liquid"];

		if (options) {
			this.opts = options;
		}

		this.setExtensions(["liquid"]);
	}

	async render(
		source: string,
		data?: Record<string, unknown>,
	): Promise<string> {
		return this.engineForRender().parseAndRender(source, data);
	}

	renderSync(source: string, data?: Record<string, unknown>): string {
		return this.engineForRender().parseAndRenderSync(source, data) as string;
	}

	/**
	 * Return the engine for this root. The map keeps that engine only.
	 * A new root replaces it. The engine gets a copy of the options.
	 * Custom filters and tags are copied onto the new engine.
	 * An empty root has no file root, so includes fail.
	 * The default file read stays inside a directory that Liquid searches.
	 */
	private engineForRender(): LiquidEngine {
		const root = this.rootForRender();
		const cached = this._engines.get(root.key);
		if (cached) {
			this.engine = cached;
			return cached;
		}

		const options: LiquidOptions = {
			...(this.opts as LiquidOptions | undefined),
			root: root.value,
		};
		options.fs = confinedFs(
			options.fs ?? defaultOptions.fs,
			searchDirectories(options),
		);
		const engine = this.trackExtensions(new LiquidEngine(options));
		this._engines.clear();
		this._engines.set(root.key, engine);
		this.engine = engine;
		return engine;
	}

	/**
	 * Copy saved filters and tags onto this engine.
	 * Later register calls update the saved set.
	 */
	private trackExtensions(engine: LiquidEngine): LiquidEngine {
		const registerFilter = engine.registerFilter.bind(engine);
		const unregisterFilter = engine.unregisterFilter.bind(engine);
		const registerTag = engine.registerTag.bind(engine);

		for (const [name, filter] of this._filters) {
			registerFilter(name, filter);
		}
		for (const [name, tag] of this._tags) {
			registerTag(name, tag);
		}

		engine.registerFilter = (name, filter) => {
			this._filters.set(name, filter);
			registerFilter(name, filter);
		};
		engine.unregisterFilter = (name) => {
			this._filters.delete(name);
			unregisterFilter(name);
		};
		engine.registerTag = (name, tag) => {
			this._tags.set(name, tag);
			registerTag(name, tag);
		};
		return engine;
	}

	/**
	 * Resolve the file root for this render.
	 * A template path wins over `opts.root`.
	 */
	private rootForRender(): { key: string; value: string | string[] } {
		const templateRoot = this.canonicalTemplateRoot();
		if (templateRoot) {
			return { key: templateRoot, value: templateRoot };
		}

		const explicit = this.explicitRoot();
		if (explicit !== undefined) {
			return { key: `options:${JSON.stringify(explicit)}`, value: explicit };
		}

		return { key: "", value: [] };
	}

	private canonicalTemplateRoot(): string | undefined {
		const root = this.rootTemplatePath;
		if (typeof root !== "string" || root.trim() === "") return undefined;
		return nodePath.resolve(root);
	}

	private explicitRoot(): string | string[] | undefined {
		const root = this.opts?.root;
		if (typeof root === "string") {
			return root.trim() === "" ? undefined : root;
		}
		if (!Array.isArray(root)) return undefined;

		const paths = root.filter(
			(entry): entry is string =>
				typeof entry === "string" && entry.trim() !== "",
		);
		return paths.length > 0 ? paths : undefined;
	}
}

/**
 * List the directories that Liquid searches for a file.
 * LiquidJS uses `root` when the options have no `partials` or `layouts`.
 */
function searchDirectories(options: LiquidOptions): string[] {
	return [options.root, options.partials, options.layouts]
		.flat()
		.filter((entry): entry is string => typeof entry === "string");
}

/**
 * Make a filesystem that reads a file only inside the directories.
 * The confined read replaces only the default read of LiquidJS.
 * A caller filesystem that has its own read owns that read.
 * The other methods come from the base filesystem, so lookup does not change.
 * LiquidJS checks a path first and reads the path later.
 * The confined read rejects a symlink that appears between the two steps.
 */
function confinedFs(base: FS, directories: string[]): FS {
	const defaults = defaultOptions.fs;
	const read = (filepath: string): string => {
		let failure: unknown = new Error(
			"Ecto rejects a file include when the template root is not set.",
		);
		for (const directory of directories) {
			try {
				return readInsideRoot(directory, filepath).text;
			} catch (error) {
				failure = error;
			}
		}
		throw failure;
	};

	const confined: PropertyDescriptorMap = {};
	if (base.readFile === defaults.readFile) {
		confined.readFile = { value: async (filepath: string) => read(filepath) };
	}
	if (base.readFileSync === defaults.readFileSync) {
		confined.readFileSync = { value: read };
	}
	if (Object.keys(confined).length === 0) return base;

	return bindFilesystem(base, confined);
}

/**
 * Copy each base method onto a new filesystem.
 * Each copied method keeps the caller filesystem as `this`.
 * The confined read methods replace the default LiquidJS reads.
 */
function bindFilesystem(base: FS, confined: PropertyDescriptorMap): FS {
	const wrapped = {} as FS & Record<string, unknown>;
	const seen = new Set<string>();
	let current: object | null = base;
	while (current && current !== Object.prototype) {
		for (const key of Reflect.ownKeys(current)) {
			if (typeof key !== "string" || seen.has(key) || key in confined) {
				continue;
			}
			seen.add(key);
			const value = (base as unknown as Record<string, unknown>)[key];
			wrapped[key] = typeof value === "function" ? value.bind(base) : value;
		}
		current = Object.getPrototypeOf(current);
	}
	for (const [key, descriptor] of Object.entries(confined)) {
		wrapped[key] = descriptor.value;
	}
	return wrapped;
}
