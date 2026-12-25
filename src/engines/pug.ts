import nodePath from "node:path";
import * as pug from "pug";
import { BaseEngine } from "../base-engine.js";
import { readInsideRoot } from "../confined-read.js";
import type { EngineInterface } from "../engine-interface.js";

type PugPlugin = {
	read?: (filename: string, options: unknown) => string | Buffer;
};
type PugOptions = pug.Options & { plugins?: PugPlugin[] };

export class Pug extends BaseEngine implements EngineInterface {
	constructor(options?: Record<string, unknown>) {
		super();

		this.names = ["pug"];

		this.engine = pug;

		if (options) {
			this.opts = options;
		}

		this.setExtensions(["pug", "jade"]);
	}

	async render(
		source: string,
		data?: Record<string, unknown>,
	): Promise<string> {
		return this.renderTemplate(source, data);
	}

	renderSync(source: string, data?: Record<string, unknown>): string {
		return this.renderTemplate(source, data);
	}

	/**
	 * Render with a copy of the options.
	 * The copy does not change `this.opts`.
	 */
	private renderTemplate(
		source: string,
		data?: Record<string, unknown>,
	): string {
		const template = pug.compile(source, this.compileOptions());

		return template(data);
	}

	/**
	 * Build options for this render.
	 * The copy has `basedir` only when this render has a template root.
	 * An include must stay inside that root.
	 */
	private compileOptions(): PugOptions {
		const options: PugOptions = {
			...(this.opts as PugOptions | undefined),
		};
		const root = this.templateRoot();
		if (root) {
			options.basedir = root;
		} else {
			delete options.basedir;
		}

		const plugins = [...(options.plugins ?? [])];
		// Pug accepts only one plugin with `read`.
		// A caller plugin with `read` owns the read.
		if (!plugins.some((plugin) => plugin.read)) {
			plugins.push({ read: (filename) => readInclude(filename, root) });
		}
		options.plugins = plugins;
		return options;
	}

	private templateRoot(): string | undefined {
		const root = this.rootTemplatePath;
		if (typeof root !== "string" || root.trim() === "") return undefined;
		return nodePath.resolve(root);
	}
}

/**
 * Read an include that stays inside the template root.
 * Pug receives the file text and does not open the path.
 * Pug can give a relative path when the caller `filename` is relative.
 * Node resolves that path from the current directory.
 */
function readInclude(filename: string, root: string | undefined): string {
	if (!root) {
		throw new Error(
			"Ecto rejects a file include when the template root is not set.",
		);
	}

	return readInsideRoot(root, nodePath.resolve(filename)).text;
}
