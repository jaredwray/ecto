/**
 * Values that apply to one render call of an engine.
 */
export type EngineRenderOptions = {
	/**
	 * The source of each partial. Each key is the name of a partial.
	 */
	partials?: Record<string, string>;
};

export type EngineInterface = {
	names: string[];
	// biome-ignore lint/suspicious/noExplicitAny: Different engines use different types, any is required for flexibility
	engine: any;
	opts?: Record<string, unknown>;
	rootTemplatePath?: string;
	/**
	 * True when the engine accepts partials for one render call.
	 */
	supportsPartials?: boolean;
	render(
		source: string,
		data?: Record<string, unknown>,
		options?: EngineRenderOptions,
	): Promise<string>;
	renderSync(
		source: string,
		data?: Record<string, unknown>,
		options?: EngineRenderOptions,
	): string;
};
