/**
 * A compiled Handlebars template.
 */
export type CompiledTemplate = (
	data?: Record<string, unknown>,
	runtime?: Record<string, unknown>,
) => string;

type Compiler = {
	compile: (
		source: string,
		options?: Record<string, unknown>,
	) => CompiledTemplate;
};

const templateLimit = 1000;

/**
 * The options that change the code that Handlebars makes.
 */
const compileOptionNames = [
	"assumeObjects",
	"compat",
	"explicitPartialContext",
	"ignoreStandalone",
	"knownHelpers",
	"knownHelpersOnly",
	"noEscape",
	"preventIndent",
	"strict",
	"stringParams",
	"trackIds",
	"useDepths",
];

/**
 * Keep the compiled templates of one compiler and one set of options. A
 * different compiler or a changed option clears the cache.
 */
export class CompileCache {
	private readonly templates = new Map<string, CompiledTemplate>();
	private compiler?: Compiler;
	private options?: Record<string, unknown>;
	private signature = "";

	/**
	 * Set the compiler and the options for the next templates.
	 */
	use(compiler: Compiler, options: Record<string, unknown> = {}): void {
		const signature = JSON.stringify([
			!("data" in options) || Boolean(options.data),
			...compileOptionNames.map((name) => options[name]),
		]);
		if (this.compiler !== compiler || this.signature !== signature) {
			this.templates.clear();
			this.compiler = compiler;
			this.signature = signature;
		}

		this.options = options;
	}

	/**
	 * Give the compiled template for this source. A compiled template has
	 * state during a render, so each role has its own template. The role is
	 * the name of a partial, or `undefined` for the main template.
	 */
	get(compiler: Compiler, source: string, role?: string): CompiledTemplate {
		const key = `${JSON.stringify(role)}${source}`;
		const template =
			this.templates.get(key) ?? compiler.compile(source, this.options);

		// The first key of the map is the template with the oldest use
		this.templates.delete(key);
		this.templates.set(key, template);
		if (this.templates.size > templateLimit) {
			this.templates.delete(this.templates.keys().next().value as string);
		}

		return template;
	}
}
