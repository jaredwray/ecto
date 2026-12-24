import fs from "node:fs";
import nodePath from "node:path";
import { BaseEngine } from "../base-engine.js";
import { readInsideRoot } from "../confined-read.js";
import type {
	EngineInterface,
	EngineRenderOptions,
} from "../engine-interface.js";
import { CompileCache } from "./compile-cache.js";
import { createSafeFumanchu } from "./fumanchu-safety.js";

export class Handlebars extends BaseEngine implements EngineInterface {
	public partialsPath = ["partials", "includes", "templates"];
	public readonly supportsPartials = true;
	private compileCache = new CompileCache();

	constructor(options?: Record<string, unknown>) {
		super();

		this.names = ["handlebars", "mustache"];
		this.opts = options;

		// `unsafeHelpers` selects helpers. It is not a Handlebars compile option.
		this.engine = createSafeFumanchu(options);

		this.setExtensions(["hbs", "hjs", "handlebars", "mustache"]);
	}

	async render(
		source: string,
		data?: Record<string, unknown>,
		options?: EngineRenderOptions,
	): Promise<string> {
		return this.renderTemplate(source, data, options);
	}

	renderSync(
		source: string,
		data?: Record<string, unknown>,
		options?: EngineRenderOptions,
	): string {
		return this.renderTemplate(source, data, options);
	}

	/**
	 * Handlebars compile options. Omit `unsafeHelpers` so the flag
	 * does not reach the compiler.
	 */
	private templateOptions(): Record<string, unknown> | undefined {
		if (!this.opts || !Object.hasOwn(this.opts, "unsafeHelpers")) {
			return this.opts;
		}

		const { unsafeHelpers: _unsafeHelpers, ...rest } = this.opts;
		return rest;
	}

	/**
	 * Render one template.
	 * File partials and the partials of this call apply to this call only.
	 *
	 * The engine compiles each template one time and keeps it. A helper can
	 * start a render in this render. The two renders must not use the same
	 * compiled template, so the inner render gets a new cache.
	 */
	private renderTemplate(
		source: string,
		data?: Record<string, unknown>,
		renderOptions?: EngineRenderOptions,
	): string {
		const cache = this.compileCache;
		this.compileCache = new CompileCache();
		try {
			return this.renderWithCache(cache, source, data, renderOptions);
		} finally {
			this.compileCache = cache;
		}
	}

	private renderWithCache(
		cache: CompileCache,
		source: string,
		data?: Record<string, unknown>,
		renderOptions?: EngineRenderOptions,
	): string {
		const options = this.templateOptions();
		cache.use(this.engine, options);
		const template = cache.get(this.engine, source);
		const configured = (options?.partials ?? {}) as Record<string, unknown>;
		const partials: Record<string, unknown> = {
			...this.engine.partials,
			...this.filePartials(),
			...configured,
			...renderOptions?.partials,
		};
		for (const [name, partial] of Object.entries(partials)) {
			if (typeof partial === "string") {
				partials[name] = cache.get(this.engine, partial, name);
			}
		}
		const runtime = { ...(options ?? {}), partials };

		// Standard Handlebars semantics: `{{var}}` HTML-escapes, `{{{var}}}`
		// inserts raw. No post-render entity decoding — a blanket decode
		// corrupts legitimately escaped content in the data (for example
		// `&#x3C;` inside pre-rendered code blocks) and re-activates
		// escaped markup.
		return template(data, runtime);
	}

	/**
	 * Load partials for this root. The result is not stored on the engine.
	 * A symlink or a file outside the root is skipped.
	 */
	private filePartials(): Record<string, string> {
		const root = this.rootTemplatePath?.trim();
		if (!root) return {};

		let realRoot: string;
		try {
			realRoot = fs.realpathSync(root);
			if (!fs.statSync(realRoot).isDirectory()) return {};
		} catch {
			return {};
		}

		const partials: Record<string, string> = {};
		for (const partialPath of this.partialsPath) {
			this.collectPartials(realRoot, partialPath, partials);
		}
		return partials;
	}

	private collectPartials(
		realRoot: string,
		partialPath: string,
		partials: Record<string, string>,
	): void {
		const directory = nodePath.resolve(realRoot, partialPath);
		let realDirectory: string;
		try {
			const stat = fs.lstatSync(directory);
			if (stat.isSymbolicLink() || !stat.isDirectory()) return;
			realDirectory = fs.realpathSync(directory);
		} catch {
			return;
		}

		const relativeDirectory = nodePath.relative(realRoot, realDirectory);
		if (
			relativeDirectory.startsWith("..") ||
			nodePath.isAbsolute(relativeDirectory)
		) {
			return;
		}

		this.walkPartials(realRoot, realDirectory, realDirectory, partials);
	}

	/**
	 * Read partial files under this directory.
	 * Skip a symlink that leaves the root.
	 * Skip a pipe.
	 * Skip a directory when the read fails.
	 */
	private walkPartials(
		realRoot: string,
		base: string,
		current: string,
		partials: Record<string, string>,
	): void {
		let entries: fs.Dirent[];
		try {
			entries = fs.readdirSync(current, { withFileTypes: true });
		} catch {
			return;
		}

		const allowed = new Set(this.getExtensions());
		for (const entry of entries) {
			const fullPath = nodePath.join(current, entry.name);
			if (entry.isDirectory()) {
				this.walkPartials(realRoot, base, fullPath, partials);
				continue;
			}

			if (!entry.isFile()) continue;

			const extension = nodePath.extname(entry.name).slice(1).toLowerCase();
			if (!allowed.has(extension)) continue;

			let text: string;
			try {
				text = readInsideRoot(realRoot, fullPath).text;
			} catch {
				continue;
			}

			const relativeParent = nodePath.relative(base, current);
			const stem = nodePath.basename(entry.name, nodePath.extname(entry.name));
			const name =
				relativeParent === ""
					? stem
					: `${relativeParent.split(nodePath.sep).join("/")}/${stem}`;
			partials[name] = text;
		}
	}
}
