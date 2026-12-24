import fs from "node:fs";
import os from "node:os";
import nodePath from "node:path";
import { faker } from "@faker-js/faker";
import { expect, it } from "vitest";
import { Ecto, EctoEvents } from "../src/ecto.js";

const engines: string[] = [
	"ejs",
	"markdown",
	"pug",
	"nunjucks",
	"mustache",
	"handlebars",
	"liquid",
];

const ejsExampleSource = "<% if (test) { %><h2><%= test.foo %></h2><% } %>";
const ejsExampleData = { user: { name: "Joe" }, test: { foo: "bar" } };
const ejsExampleData2 = {
	fruits: ["Apple", "Pear", "Orange", "Lemon"],
	user: { name: "John Doe" },
};

const handlebarsExampleSource =
	"<p>Hello, my name is {{name}}. I'm from {{hometown}}. I have {{kids.length}} kids:</p> <ul>{{#kids}}<li>{{name}} is {{age}}</li>{{/kids}}</ul>";
const handlebarsExampleData = {
	name: "Alan O'Connor",
	hometown: "Somewhere, TX",
	kids: [
		{ name: "Jimmy", age: "12" },
		{ name: "Sally", age: "4" },
	],
};

const testOutputDirectory = "./test/output";
const testRootDirectory = "./test/data";

it("Init and Verify defaultEngine", () => {
	const ecto = new Ecto();
	expect(ecto.defaultEngine).toBe("ejs");
});

it("Options Should Set defaultEngine", () => {
	const ecto = new Ecto({ defaultEngine: "handlebars" });
	expect(ecto.defaultEngine).toBe("handlebars");
});

it("Options Should Stay EJS if invalid defaultEngine", () => {
	const ecto = new Ecto({ defaultEngine: "cool" });
	expect(ecto.defaultEngine).toBe("ejs");
});

it("Set defaultEngine as valid", () => {
	const ecto = new Ecto();
	ecto.defaultEngine = "pug";
	expect(ecto.defaultEngine).toBe("pug");
});

it("Set defaultEngine as invalid", () => {
	const ecto = new Ecto();
	ecto.defaultEngine = "cool";
	expect(ecto.defaultEngine).toBe("ejs");
});

it("EJS should be registered", () => {
	const ecto = new Ecto();
	expect(ecto.mappings.get("ejs")?.length).toBe(1);
});

it("Handlebars should be registered", () => {
	const ecto = new Ecto();
	expect(ecto.mappings.get("handlebars")?.length).toBe(4);
});

it("Mustache should be registered", () => {
	const ecto = new Ecto();
	expect(ecto.mappings.get("mustache")?.length).toBe(4);
});

it("EJS is valid instance", () => {
	const ecto = new Ecto();
	expect(ecto.ejs.names.toString()).toContain("ejs");
});

it("markdown is valid instance", () => {
	const ecto = new Ecto();
	expect(ecto.markdown.names.toString()).toContain("markdown");
});

it("pug is valid instance", () => {
	const ecto = new Ecto();
	expect(ecto.pug.names.toString()).toContain("pug");
});

it("nunjucks is valid instance", () => {
	const ecto = new Ecto();
	expect(ecto.nunjucks.names.toString()).toContain("nunjucks");
});

it("handlebars is valid instance", () => {
	const ecto = new Ecto();
	expect(ecto.handlebars.names.toString()).toContain("handlebars");
});

it("liquid is valid instance", () => {
	const ecto = new Ecto();
	expect(ecto.liquid.names.toString()).toContain("liquid");
});

it("isValidEngine should return true", () => {
	const ecto = new Ecto();
	expect(ecto.isValidEngine("pug")).toBe(true);
});

it("isValidEngine should return false because bad name", () => {
	const ecto = new Ecto();
	expect(ecto.isValidEngine("cool")).toBe(false);
});

it("registerEngineMappings should register mappings", () => {
	const ecto = new Ecto();

	ecto.mappings.deleteExtension("handlebars", "hbs");
	expect(ecto.mappings.get("handlebars")?.includes("hbs")).toBe(false);

	ecto.registerEngineMappings();

	expect(ecto.mappings.get("handlebars")?.includes("hbs")).toBe(true);
});

it("getRenderEngine should return the default ejs", () => {
	const ecto = new Ecto();

	expect(ecto.getRenderEngine("cool").names.toString()).toBe("ejs");
});

it("getRenderEngine should return valid for each", () => {
	const ecto = new Ecto();

	for (const engine of engines) {
		expect(ecto.getRenderEngine(engine).names.toString()).toContain(engine);
	}
});

it("getEngineByTemplatePath should return default ejs", () => {
	const ecto = new Ecto();

	expect(ecto.getEngineByFilePath("foo.html")).toBe("ejs");
});

it("getEngineByTemplatePath should return nunjucks", () => {
	const ecto = new Ecto();

	expect(ecto.getEngineByFilePath("foo.njk")).toBe("nunjucks");
});

it("getEngineByTemplatePath should return pug for jade", () => {
	const ecto = new Ecto();

	expect(ecto.getEngineByFilePath("./this/is/a/long/pathfoo.jade")).toBe("pug");
});

it("getEngineByFilePath should return default engine for undefined filePath", () => {
	const ecto = new Ecto();

	// biome-ignore lint/suspicious/noExplicitAny: Testing undefined parameter edge case
	expect(ecto.getEngineByFilePath(undefined as any)).toBe("ejs");
});

it("getEngineByFilePath should return default engine for file with no extension", () => {
	const ecto = new Ecto();

	expect(ecto.getEngineByFilePath("README")).toBe("ejs");
	expect(ecto.getEngineByFilePath("file-without-extension")).toBe("ejs");
	expect(ecto.getEngineByFilePath("/path/to/file-without-extension")).toBe(
		"ejs",
	);
});

it("getEngineByFilePath should return default engine for file with unknown extension", () => {
	const ecto = new Ecto();

	expect(ecto.getEngineByFilePath("file.unknown")).toBe("ejs");
	expect(ecto.getEngineByFilePath("document.xyz")).toBe("ejs");
	expect(ecto.getEngineByFilePath("/path/file.notreal")).toBe("ejs");
	expect(ecto.getEngineByFilePath("template.nunjucks")).toBe("ejs");
});

it("getEngineByFilePath should return correct engine for various extensions", () => {
	const ecto = new Ecto();

	expect(ecto.getEngineByFilePath("template.ejs")).toBe("ejs");
	expect(ecto.getEngineByFilePath("template.hbs")).toBe("mustache");
	expect(ecto.getEngineByFilePath("template.handlebars")).toBe("mustache");
	expect(ecto.getEngineByFilePath("template.mustache")).toBe("mustache");
	expect(ecto.getEngineByFilePath("template.md")).toBe("markdown");
	expect(ecto.getEngineByFilePath("template.markdown")).toBe("markdown");
	expect(ecto.getEngineByFilePath("template.pug")).toBe("pug");
	expect(ecto.getEngineByFilePath("template.jade")).toBe("pug");
	expect(ecto.getEngineByFilePath("template.njk")).toBe("nunjucks");
	expect(ecto.getEngineByFilePath("template.liquid")).toBe("liquid");
});

it("getEngineByFilePath should handle files with multiple dots correctly", () => {
	const ecto = new Ecto();

	expect(ecto.getEngineByFilePath("file.name.with.dots.ejs")).toBe("ejs");
	expect(ecto.getEngineByFilePath("template.min.hbs")).toBe("mustache");
	expect(ecto.getEngineByFilePath("component.spec.pug")).toBe("pug");
});

it("getEngineByFilePath should handle empty string filePath", () => {
	const ecto = new Ecto();

	expect(ecto.getEngineByFilePath("")).toBe("ejs");
});

it("render via ejs", async () => {
	const ecto = new Ecto();

	expect(await ecto.render(ejsExampleSource, ejsExampleData)).toBe(
		"<h2>bar</h2>",
	);
});

it("render via ejs synchronous", () => {
	const ecto = new Ecto();

	expect(ecto.renderSync(ejsExampleSource, ejsExampleData)).toBe(
		"<h2>bar</h2>",
	);
});

it("renderSync should handle errors and return empty string", () => {
	const ecto = new Ecto();
	let errorEmitted = false;

	ecto.on("error", () => {
		errorEmitted = true;
	});

	const malformedEjsSource =
		"<% if (test) { %><h2><%= test.foo %></h2><% } %><%";
	const result = ecto.renderSync(malformedEjsSource, ejsExampleData);

	expect(result).toBe("");
	expect(errorEmitted).toBe(true);
});

it("render via ejs synchronous with file", () => {
	const ecto = new Ecto();
	const uniqueId = faker.string.alphanumeric(10);
	const testOutputFullDirectory = `${testOutputDirectory}/ejs-${uniqueId}`;
	const filePath = `${testOutputFullDirectory}/ecto-ejs-test.html`;

	if (fs.existsSync(filePath)) {
		fs.rmSync(testOutputFullDirectory, { recursive: true, force: true });
	}

	const content = ecto.renderSync(
		ejsExampleSource,
		ejsExampleData,
		undefined,
		undefined,
		filePath,
	);

	expect(content).toBe("<h2>bar</h2>");
	expect(fs.existsSync(filePath)).toBe(true);

	fs.rmSync(testOutputFullDirectory, { recursive: true, force: true });
});

it("render via ejs hello from docs", async () => {
	const ecto = new Ecto();
	const source = "<h1>Hello <%= firstName%> <%= lastName %>!</h1>";
	const data = { firstName: "John", lastName: "Doe" };
	expect(await ecto.render(source, data)).toBe("<h1>Hello John Doe!</h1>");
});

it("render via handlebars", async () => {
	const ecto = new Ecto();

	expect(
		await ecto.render(
			handlebarsExampleSource,
			handlebarsExampleData,
			"handlebars",
		),
	).toBe(
		"<p>Hello, my name is Alan O&#x27;Connor. I'm from Somewhere, TX. I have 2 kids:</p> <ul><li>Jimmy is 12</li><li>Sally is 4</li></ul>",
	);
});

it("render via handlebars and not define engineName", async () => {
	const ecto = new Ecto();

	expect(
		await ecto.render(handlebarsExampleSource, handlebarsExampleData),
	).toBe(handlebarsExampleSource);
});

it("write via ejs", async () => {
	const ecto = new Ecto();
	const uniqueId = faker.string.alphanumeric(10);
	const testOutputFullDirectory = `${testOutputDirectory}/ejs-${uniqueId}`;
	const filePath = `${testOutputFullDirectory}/ecto-ejs-test.html`;
	if (fs.existsSync(filePath)) {
		fs.rmSync(filePath);
	}

	await ecto.render(
		ejsExampleSource,
		ejsExampleData,
		"ejs",
		undefined,
		filePath,
	);
	const fileSource = await fs.promises.readFile(filePath, "utf8");

	expect(fileSource).toBe("<h2>bar</h2>");

	await fs.promises.rm(testOutputFullDirectory, { recursive: true });
});

it("write via ejs with long path", async () => {
	const ecto = new Ecto();
	const uniqueId = faker.string.alphanumeric(10);
	const testOutputFullDirectory = `${testOutputDirectory}/ejs-long-${uniqueId}`;
	const filePath = `${testOutputFullDirectory}/foo/wow/ecto-ejs-test.html`;
	if (fs.existsSync(filePath)) {
		fs.rmSync(filePath);
	}

	await ecto.render(
		ejsExampleSource,
		ejsExampleData,
		"ejs",
		undefined,
		filePath,
	);
	const fileSource = await fs.promises.readFile(filePath, "utf8");

	expect(fileSource).toBe("<h2>bar</h2>");

	await fs.promises.rm(testOutputFullDirectory, { recursive: true });
});

it("Render from Template - EJS", async () => {
	const ecto = new Ecto();
	const source = await ecto.renderFromFile(
		`${testRootDirectory}/ejs/example1.ejs`,
		ejsExampleData2,
		`${testRootDirectory}/ejs`,
	);

	expect(source).toContain("Oranges");
});

it("Render from Template - EJS synchronous", () => {
	const ecto = new Ecto();
	const source = ecto.renderFromFileSync(
		`${testRootDirectory}/ejs/example1.ejs`,
		ejsExampleData2,
		`${testRootDirectory}/ejs`,
	);

	expect(source).toContain("Oranges");
});

it("Render from Template - Default to EJS", async () => {
	const ecto = new Ecto();
	const source = await ecto.renderFromFile(
		`${testRootDirectory}/ejs/example1.html`,
		ejsExampleData2,
		`${testRootDirectory}/ejs`,
	);

	expect(source).toContain("Oranges");
});

it("Render from Template - Handlebars", async () => {
	const ecto = new Ecto();
	const source = await ecto.renderFromFile(
		`${testRootDirectory}/handlebars/example1.hbs`,
		handlebarsExampleData,
		`${testRootDirectory}/handlebars`,
	);

	expect(source).toContain("<title>Alan O&#x27;Connor - Header Title </title>");
	expect(source).toContain("Foo!");
});

it("Render from Template - Handlebars infers root path for partials", async () => {
	const ecto = new Ecto();
	const source = await ecto.renderFromFile(
		`${testRootDirectory}/handlebars/example1.hbs`,
		handlebarsExampleData,
	);

	expect(source).toContain("<title>Alan O&#x27;Connor - Header Title </title>");
	expect(source).toContain("Foo!");
	expect(source).toContain("ux layout");
});

it("render uses the partials of the call", async () => {
	const directory = fs.mkdtempSync(nodePath.join(os.tmpdir(), "ecto-part-"));
	const file = nodePath.join(directory, "page.hbs");
	const source = "{{> part}} {{> nav/item}}";
	fs.mkdirSync(nodePath.join(directory, "partials", "nav"), {
		recursive: true,
	});
	fs.writeFileSync(file, source);
	fs.writeFileSync(nodePath.join(directory, "partials", "part.hbs"), "FILE");
	fs.writeFileSync(
		nodePath.join(directory, "partials", "nav", "item.hbs"),
		"FILE",
	);
	const ecto = new Ecto();
	const partials = { part: "{{name}}" };
	const data = { name: "CALL" };
	try {
		expect(await ecto.renderFromFile(file, data, { partials })).toBe(
			"CALL FILE",
		);
		expect(ecto.renderFromFileSync(file, data, { partials })).toBe("CALL FILE");
		const options = {
			engineName: "handlebars",
			rootTemplatePath: directory,
			filePathOutput: nodePath.join(directory, "output.html"),
		};
		expect(await ecto.render(source, data, { ...options, partials })).toBe(
			"CALL FILE",
		);
		expect(fs.readFileSync(options.filePathOutput, "utf8")).toBe("CALL FILE");

		// The partials do not stay on the engine
		expect(ecto.renderSync(source, data, options)).toBe("FILE FILE");
	} finally {
		fs.rmSync(directory, { recursive: true, force: true });
	}
});

it("render refuses partials for an engine that does not accept them", async () => {
	const ecto = new Ecto();
	const errors: Error[] = [];
	ecto.on(EctoEvents.error, (error) => {
		errors.push(error);
	});
	const options = { engineName: "ejs", partials: { part: "text" } };
	expect(await ecto.render("page", {}, options)).toBe("");
	expect(ecto.renderSync("page", {}, options)).toBe("");
	expect(errors.map((error) => error.message)).toEqual([
		"The ejs engine does not accept the partials option.",
		"The ejs engine does not accept the partials option.",
	]);
});

it("Render from Template - Handlebars infers root path for partials synchronously", () => {
	const ecto = new Ecto();
	const source = ecto.renderFromFileSync(
		`${testRootDirectory}/handlebars/example1.hbs`,
		handlebarsExampleData,
	);

	expect(source).toContain("<title>Alan O&#x27;Connor - Header Title </title>");
	expect(source).toContain("Foo!");
	expect(source).toContain("ux layout");
});

it("Find Template without Extension", async () => {
	const ecto = new Ecto();
	const templatePath = `${testRootDirectory}/find-templates`;
	const filePath = await ecto.findTemplateWithoutExtension(templatePath, "bar");
	expect(filePath).toBe(nodePath.join(templatePath, "bar.njk"));
});

it("Find Template without Extension Sync", () => {
	const ecto = new Ecto();
	const templatePath = `${testRootDirectory}/find-templates`;
	const filePath = ecto.findTemplateWithoutExtensionSync(templatePath, "bar");
	expect(filePath).toBe(nodePath.join(templatePath, "bar.njk"));
});

it("Find Template without Extension Sync - not found", () => {
	const ecto = new Ecto();
	const templatePath = `${testRootDirectory}/find-templates`;
	const filePath = ecto.findTemplateWithoutExtensionSync(
		templatePath,
		"nonexistent",
	);
	expect(filePath).toBe("");
});

it("Find Template without Extension on duplicate Sync", async () => {
	const ecto = new Ecto();
	const templatePath = `${testRootDirectory}/find-templates`;
	const filePath = await ecto.findTemplateWithoutExtension(templatePath, "foo");
	expect(filePath).toBe(nodePath.join(templatePath, "foo.ejs"));
});

it("Render with Configuration via Nunjucks", async () => {
	const nunjucksOptions = { autoescape: false };

	const ecto = new Ecto({
		defaultEngine: "nunjucks",
		engineOptions: { nunjucks: nunjucksOptions },
	});
	const userInput = "<script>alert('XSS')</script>";
	const source = await ecto.renderFromFile(
		`${testRootDirectory}/nunjucks/example2.njk`,
		{ name: userInput },
	);

	expect(source).toContain("Hello <script>alert('XSS')</script>");
});

it("ensureFilePath - creates directory when it doesn't exist", async () => {
	const ecto = new Ecto();
	const testPath = `${testOutputDirectory}/new-dir/test.txt`;

	// Clean up if it exists
	if (fs.existsSync(`${testOutputDirectory}/new-dir`)) {
		fs.rmSync(`${testOutputDirectory}/new-dir`, { recursive: true });
	}

	await ecto.ensureFilePath(testPath);
	expect(fs.existsSync(`${testOutputDirectory}/new-dir`)).toBe(true);

	// Clean up
	fs.rmSync(`${testOutputDirectory}/new-dir`, { recursive: true });
});

it("ensureFilePath - does nothing when directory already exists", async () => {
	const ecto = new Ecto();
	const testPath = `${testOutputDirectory}/existing-dir/test.txt`;

	// Ensure directory exists first
	if (!fs.existsSync(`${testOutputDirectory}/existing-dir`)) {
		fs.mkdirSync(`${testOutputDirectory}/existing-dir`, { recursive: true });
	}

	// This should not throw and should handle existing directory
	await ecto.ensureFilePath(testPath);
	expect(fs.existsSync(`${testOutputDirectory}/existing-dir`)).toBe(true);

	// Clean up
	fs.rmSync(`${testOutputDirectory}/existing-dir`, { recursive: true });
});

it("ensureFilePathSync - creates directory when it doesn't exist", () => {
	const ecto = new Ecto();
	const testPath = `${testOutputDirectory}/new-dir-sync/test.txt`;

	// Clean up if it exists
	if (fs.existsSync(`${testOutputDirectory}/new-dir-sync`)) {
		fs.rmSync(`${testOutputDirectory}/new-dir-sync`, { recursive: true });
	}

	ecto.ensureFilePathSync(testPath);
	expect(fs.existsSync(`${testOutputDirectory}/new-dir-sync`)).toBe(true);

	// Clean up
	fs.rmSync(`${testOutputDirectory}/new-dir-sync`, { recursive: true });
});

it("ensureFilePathSync - does nothing when directory already exists", () => {
	const ecto = new Ecto();
	const testPath = `${testOutputDirectory}/existing-dir-sync/test.txt`;

	// Ensure directory exists first
	if (!fs.existsSync(`${testOutputDirectory}/existing-dir-sync`)) {
		fs.mkdirSync(`${testOutputDirectory}/existing-dir-sync`, {
			recursive: true,
		});
	}

	// This should not throw and should handle existing directory
	ecto.ensureFilePathSync(testPath);
	expect(fs.existsSync(`${testOutputDirectory}/existing-dir-sync`)).toBe(true);

	// Clean up
	fs.rmSync(`${testOutputDirectory}/existing-dir-sync`, { recursive: true });
});

// Hook tests
it("beforeRender hook modifies source", async () => {
	const ecto = new Ecto();
	ecto.onHook("beforeRender", (context: { source: string }) => {
		// Replace the template source itself
		context.source = "<%= modified %>";
	});

	const result = await ecto.render("<%= original %>", {
		original: "old",
		modified: "new",
	});
	expect(result).toBe("new");
});

it("beforeRender hook modifies data", async () => {
	const ecto = new Ecto();
	ecto.onHook("beforeRender", (context: { data?: Record<string, unknown> }) => {
		context.data = { ...context.data, injected: "value" };
	});

	const result = await ecto.render("<%= injected %>", {});
	expect(result).toBe("value");
});

it("afterRender hook modifies result", async () => {
	const ecto = new Ecto();
	ecto.onHook("afterRender", (renderResult: { result: string }) => {
		renderResult.result = renderResult.result.toUpperCase();
	});

	const result = await ecto.render("<%= name %>", { name: "hello" });
	expect(result).toBe("HELLO");
});

it("beforeRenderSync hook modifies source", () => {
	const ecto = new Ecto();
	ecto.onHook("beforeRenderSync", (context: { source: string }) => {
		// Replace the template source itself
		context.source = "<%= modified %>";
	});

	const result = ecto.renderSync("<%= original %>", {
		original: "old",
		modified: "sync-new",
	});
	expect(result).toBe("sync-new");
});

it("beforeRenderSync hook modifies data", () => {
	const ecto = new Ecto();
	ecto.onHook(
		"beforeRenderSync",
		(context: { data?: Record<string, unknown> }) => {
			context.data = { ...context.data, injected: "sync-value" };
		},
	);

	const result = ecto.renderSync("<%= injected %>", {});
	expect(result).toBe("sync-value");
});

it("afterRenderSync hook modifies result", () => {
	const ecto = new Ecto();
	ecto.onHook("afterRenderSync", (renderResult: { result: string }) => {
		renderResult.result = renderResult.result.toLowerCase();
	});

	const result = ecto.renderSync("<%= name %>", { name: "WORLD" });
	expect(result).toBe("world");
});

it("multiple hooks chain correctly", async () => {
	const ecto = new Ecto();
	const order: number[] = [];

	ecto.onHook("beforeRender", () => {
		order.push(1);
	});
	ecto.onHook("beforeRender", () => {
		order.push(2);
	});
	ecto.onHook("afterRender", () => {
		order.push(3);
	});
	ecto.onHook("afterRender", () => {
		order.push(4);
	});

	await ecto.render("<%= x %>", { x: "test" });
	expect(order).toEqual([1, 2, 3, 4]);
});

it("hooks receive correct context", async () => {
	const ecto = new Ecto();
	let receivedContext: Record<string, unknown> | undefined;

	ecto.onHook("beforeRender", (context: Record<string, unknown>) => {
		receivedContext = { ...context };
	});

	await ecto.render("<%= name %>", { name: "test" }, "ejs", "/root/path");

	expect(receivedContext).toBeDefined();
	expect(receivedContext?.source).toBe("<%= name %>");
	expect(receivedContext?.data).toEqual({ name: "test" });
	expect(receivedContext?.engineName).toBe("ejs");
	expect(receivedContext?.rootTemplatePath).toBe("/root/path");
	expect(receivedContext?.cached).toBe(false);
});

it("hooks receive cached flag on cache hit", async () => {
	const ecto = new Ecto({ cache: true });
	let beforeCached: boolean | undefined;
	let afterCached: boolean | undefined;

	ecto.onHook("beforeRender", (context: { cached: boolean }) => {
		beforeCached = context.cached;
	});
	ecto.onHook(
		"afterRender",
		(renderResult: { context: { cached: boolean } }) => {
			afterCached = renderResult.context.cached;
		},
	);

	// First render - should not be cached
	await ecto.render("<%= x %>", { x: "1" });
	expect(beforeCached).toBe(false);
	expect(afterCached).toBe(false);

	// Second render - should be cached
	await ecto.render("<%= x %>", { x: "1" });
	expect(beforeCached).toBe(true);
	expect(afterCached).toBe(true);
});

it("hooks receive cached flag on sync cache hit", () => {
	const ecto = new Ecto({ cacheSync: true });
	let beforeCached: boolean | undefined;
	let afterCached: boolean | undefined;

	ecto.onHook("beforeRenderSync", (context: { cached: boolean }) => {
		beforeCached = context.cached;
	});
	ecto.onHook(
		"afterRenderSync",
		(renderResult: { context: { cached: boolean } }) => {
			afterCached = renderResult.context.cached;
		},
	);

	// First render - should not be cached
	ecto.renderSync("<%= x %>", { x: "1" });
	expect(beforeCached).toBe(false);
	expect(afterCached).toBe(false);

	// Second render - should be cached
	ecto.renderSync("<%= x %>", { x: "1" });
	expect(beforeCached).toBe(true);
	expect(afterCached).toBe(true);
});

it("render should handle errors and return empty string", async () => {
	const ecto = new Ecto();
	let errorEmitted = false;

	ecto.on("error", () => {
		errorEmitted = true;
	});

	const malformedEjsSource =
		"<% if (test) { %><h2><%= test.foo %></h2><% } %><%";
	const result = await ecto.render(malformedEjsSource, ejsExampleData);

	expect(result).toBe("");
	expect(errorEmitted).toBe(true);
});

it("forwards Hookified options from the constructor", () => {
	const ecto = new Ecto({ throwOnHookError: true, enforceBeforeAfter: true });
	expect(ecto.throwOnHookError).toBe(true);
	expect(ecto.enforceBeforeAfter).toBe(true);
	expect(() => {
		ecto.onHook("render", () => {});
	}).toThrow(/before/);
});

it("beforeRender awaits async handlers", async () => {
	const ecto = new Ecto();
	ecto.onHook(
		EctoEvents.beforeRender,
		async (context: { data?: Record<string, unknown> }) => {
			await Promise.resolve();
			context.data = { name: "async" };
		},
	);

	expect(await ecto.render("<%= name %>", { name: "sync" })).toBe("async");
});

it("renderSync skips async hook handlers", () => {
	const ecto = new Ecto();
	ecto.onHook(
		"beforeRenderSync",
		async (context: { data?: Record<string, unknown> }) => {
			context.data = { name: "async" };
		},
	);

	expect(ecto.renderSync("<%= name %>", { name: "sync" })).toBe("sync");
});

it("multiple sync hooks chain in registration order", () => {
	const ecto = new Ecto();
	const order: number[] = [];

	ecto.onHook("beforeRenderSync", () => {
		order.push(1);
	});
	ecto.onHook("beforeRenderSync", () => {
		order.push(2);
	});
	ecto.onHook("afterRenderSync", () => {
		order.push(3);
	});
	ecto.onHook("afterRenderSync", () => {
		order.push(4);
	});

	ecto.renderSync("<%= x %>", { x: "test" });
	expect(order).toEqual([1, 2, 3, 4]);
});

it("onHook position Top runs before hooks registered earlier", async () => {
	const ecto = new Ecto();
	const order: string[] = [];

	ecto.onHook(EctoEvents.beforeRender, () => {
		order.push("bottom");
	});
	ecto.onHook(
		{
			event: EctoEvents.beforeRender,
			handler: () => {
				order.push("top");
			},
		},
		{ position: "Top" },
	);

	await ecto.render("<%= x %>", { x: "test" });
	expect(order).toEqual(["top", "bottom"]);
});

it("removeHookById stops a beforeRender hook", async () => {
	const ecto = new Ecto();
	ecto.onHook({
		id: "inject-user",
		event: EctoEvents.beforeRender,
		handler: (context: { data?: Record<string, unknown> }) => {
			context.data = { ...(context.data ?? {}), name: "jared" };
		},
	});

	expect(await ecto.render("<%= name %>", { name: "World" })).toBe("jared");
	ecto.removeHookById("inject-user");
	expect(await ecto.render("<%= name %>", { name: "World" })).toBe("World");
});

it("afterRender runs once per cached call", async () => {
	const ecto = new Ecto({ cache: true });
	ecto.onHook("afterRender", (renderResult: { result: string }) => {
		renderResult.result = `${renderResult.result}!`;
	});

	expect(await ecto.render("<%= name %>", { name: "Ada" })).toBe("Ada!");
	expect(await ecto.render("<%= name %>", { name: "Ada" })).toBe("Ada!");
});

it("afterRenderSync runs once per cached call", () => {
	const ecto = new Ecto({ cacheSync: true });
	ecto.onHook("afterRenderSync", (renderResult: { result: string }) => {
		renderResult.result = `${renderResult.result}!`;
	});

	expect(ecto.renderSync("<%= name %>", { name: "Ada" })).toBe("Ada!");
	expect(ecto.renderSync("<%= name %>", { name: "Ada" })).toBe("Ada!");
});

it("beforeRender data is reused from the cached engine output", async () => {
	const ecto = new Ecto({ cache: true });
	ecto.onHook("beforeRender", (context: { data?: Record<string, unknown> }) => {
		context.data = { ...(context.data ?? {}), name: "Ada" };
	});

	expect(await ecto.render("<%= name %>", { name: "World" })).toBe("Ada");
	expect(await ecto.render("<%= name %>", { name: "World" })).toBe("Ada");
});

it("beforeRenderSync data is reused from the cached engine output", () => {
	const ecto = new Ecto({ cacheSync: true });
	ecto.onHook(
		"beforeRenderSync",
		(context: { data?: Record<string, unknown> }) => {
			context.data = { ...(context.data ?? {}), name: "Ada" };
		},
	);

	expect(ecto.renderSync("<%= name %>", { name: "World" })).toBe("Ada");
	expect(ecto.renderSync("<%= name %>", { name: "World" })).toBe("Ada");
});

it("beforeRender can change the output path", async () => {
	const ecto = new Ecto();
	const uniqueId = faker.string.alphanumeric(10);
	const directory = `${testOutputDirectory}/hooks-${uniqueId}`;
	const originalPath = `${directory}/original.html`;
	const redirectedPath = `${directory}/redirected.html`;

	ecto.onHook("beforeRender", (context: { filePathOutput?: string }) => {
		context.filePathOutput = redirectedPath;
	});

	const content = await ecto.render(
		"<%= name %>",
		{ name: "Ada" },
		"ejs",
		undefined,
		originalPath,
	);

	expect(content).toBe("Ada");
	expect(fs.existsSync(originalPath)).toBe(false);
	expect(fs.readFileSync(redirectedPath, "utf8")).toBe("Ada");
	fs.rmSync(directory, { recursive: true, force: true });
});

it("afterRender result is what gets written", async () => {
	const ecto = new Ecto();
	const uniqueId = faker.string.alphanumeric(10);
	const directory = `${testOutputDirectory}/hooks-write-${uniqueId}`;
	const filePath = `${directory}/out.html`;

	ecto.onHook("afterRender", (renderResult: { result: string }) => {
		renderResult.result = renderResult.result.toUpperCase();
	});

	const content = await ecto.render(
		"<%= name %>",
		{ name: "Ada" },
		"ejs",
		undefined,
		filePath,
	);

	expect(content).toBe("ADA");
	expect(fs.readFileSync(filePath, "utf8")).toBe("ADA");
	fs.rmSync(directory, { recursive: true, force: true });
});

it("beforeRenderSync can change the output path", () => {
	const ecto = new Ecto();
	const uniqueId = faker.string.alphanumeric(10);
	const directory = `${testOutputDirectory}/hooks-sync-${uniqueId}`;
	const originalPath = `${directory}/original.html`;
	const redirectedPath = `${directory}/redirected.html`;

	ecto.onHook("beforeRenderSync", (context: { filePathOutput?: string }) => {
		context.filePathOutput = redirectedPath;
	});

	const content = ecto.renderSync(
		"<%= name %>",
		{ name: "Ada" },
		"ejs",
		undefined,
		originalPath,
	);

	expect(content).toBe("Ada");
	expect(fs.existsSync(originalPath)).toBe(false);
	expect(fs.readFileSync(redirectedPath, "utf8")).toBe("Ada");
	fs.rmSync(directory, { recursive: true, force: true });
});

it("hook errors continue rendering by default", async () => {
	const ecto = new Ecto();
	const messages: string[] = [];
	ecto.on("error", (error: Error) => {
		messages.push(error.message);
	});
	ecto.onHook("beforeRender", () => {
		throw new Error("nope");
	});

	expect(await ecto.render("<%= name %>", { name: "ok" })).toBe("ok");
	expect(messages.some((message) => message.includes("nope"))).toBe(true);
});

it("hook errors continue rendering when nobody is listening", async () => {
	const ecto = new Ecto();
	ecto.onHook("beforeRender", () => {
		throw new Error("nope");
	});

	expect(await ecto.render("<%= name %>", { name: "ok" })).toBe("ok");
	expect(ecto.listenerCount("error")).toBe(0);
});

it("sync hook errors continue rendering by default", () => {
	const ecto = new Ecto();
	const messages: string[] = [];
	ecto.on("error", (error: Error) => {
		messages.push(error.message);
	});
	ecto.onHook("beforeRenderSync", () => {
		throw new Error("nope");
	});

	expect(ecto.renderSync("<%= name %>", { name: "ok" })).toBe("ok");
	expect(messages.some((message) => message.includes("nope"))).toBe(true);
});

it("sync hook errors continue rendering when nobody is listening", () => {
	const ecto = new Ecto();
	ecto.onHook("beforeRenderSync", () => {
		throw new Error("nope");
	});

	expect(ecto.renderSync("<%= name %>", { name: "ok" })).toBe("ok");
	expect(ecto.listenerCount("error")).toBe(0);
});

it("throwOnHookError rejects render and emits once", async () => {
	const ecto = new Ecto({ throwOnHookError: true });
	let count = 0;
	ecto.on("error", () => {
		count += 1;
	});
	ecto.onHook("beforeRender", () => {
		throw new Error("nope");
	});

	await expect(ecto.render("<%= name %>", { name: "ok" })).rejects.toThrow(
		/nope/,
	);
	expect(count).toBe(1);
});

it("throwOnHookError rejects render when nobody is listening", async () => {
	const ecto = new Ecto({ throwOnHookError: true });
	ecto.onHook("afterRender", () => {
		throw new Error("after failed");
	});

	await expect(ecto.render("<%= name %>", { name: "ok" })).rejects.toThrow(
		/after failed/,
	);
});

it("throwOnHookError throws from renderSync", () => {
	const ecto = new Ecto({ throwOnHookError: true });
	let count = 0;
	ecto.on("error", () => {
		count += 1;
	});
	ecto.onHook("afterRenderSync", () => {
		throw new Error("sync failed");
	});

	expect(() => {
		ecto.renderSync("<%= name %>", { name: "ok" });
	}).toThrow(/sync failed/);
	expect(count).toBe(1);
});

it("throwOnHookError throws from renderSync when nobody is listening", () => {
	const ecto = new Ecto({ throwOnHookError: true });
	ecto.onHook("beforeRenderSync", () => {
		throw new Error("sync nope");
	});

	expect(() => {
		ecto.renderSync("<%= name %>", { name: "ok" });
	}).toThrow(/sync nope/);
});

it("an explicit engine name wins over the file extension", () => {
	const directory = fs.mkdtempSync(nodePath.join(os.tmpdir(), "ecto-named-"));
	const filePath = nodePath.join(directory, "page.md");
	fs.writeFileSync(filePath, "<%= 6 * 7 %>\n");
	const ecto = new Ecto();
	try {
		expect(
			ecto.renderFromFileSync(filePath, {}, undefined, undefined, "ejs"),
		).toBe("42\n");
	} finally {
		fs.rmSync(directory, { recursive: true, force: true });
	}
});

it("a blank engine name uses the file extension", async () => {
	const directory = fs.mkdtempSync(nodePath.join(os.tmpdir(), "ecto-blank-"));
	const filePath = nodePath.join(directory, "page.md");
	fs.writeFileSync(filePath, "<%= 6 * 7 %>\n");
	const ecto = new Ecto();
	ecto.on("error", () => {});
	try {
		const asyncResult = await ecto.renderFromFile(
			filePath,
			{},
			undefined,
			undefined,
			"",
		);
		const syncResult = ecto.renderFromFileSync(
			filePath,
			{},
			undefined,
			undefined,
			"  ",
		);
		expect(asyncResult).not.toBe("42");
		expect(asyncResult).toContain("6 * 7");
		expect(syncResult).not.toBe("42");
		expect(syncResult).toContain("6 * 7");
	} finally {
		fs.rmSync(directory, { recursive: true, force: true });
	}
});

it("a removed ejs mapping does not render EJS", async () => {
	const ecto = new Ecto();
	ecto.on("error", () => {});
	ecto.mappings.delete("ejs");
	expect(await ecto.render("<%= 6 * 7 %>")).not.toBe("42");
	expect(ecto.defaultEngine).toBe("markdown");
	expect(ecto.getRenderEngine("ejs").names.toString()).toBe("markdown");
	expect(ecto.getEngineByFilePath("sample.ejs")).toBe("markdown");
});

it("the default engine name is stored in lower case", async () => {
	const ecto = new Ecto({ defaultEngine: "MARKDOWN" });
	expect(ecto.defaultEngine).toBe("markdown");
	expect(await ecto.render("<%= 6 * 7 %>")).not.toBe("42");
	ecto.mappings.set("custom", ["txt"]);
	ecto.defaultEngine = "custom";
	expect(ecto.defaultEngine).toBe("markdown");
});

it("an unknown mapping name uses the default engine", async () => {
	const ecto = new Ecto({ defaultEngine: "markdown" });
	ecto.mappings.set("custom", ["txt"]);
	const output = await ecto.render("<%= 6 * 7 %>", {}, "custom");
	expect(output).not.toBe("42");
	expect(output).toContain("6 * 7");
});

it("getRenderEngine throws when no built-in engine remains", () => {
	const ecto = new Ecto();
	for (const name of [
		"ejs",
		"markdown",
		"pug",
		"nunjucks",
		"handlebars",
		"mustache",
		"liquid",
	]) {
		ecto.mappings.delete(name);
	}
	expect(() => ecto.getRenderEngine("ejs")).toThrow(/Unknown engine/);
	expect(() => ecto.getRenderEngine("cool")).toThrow(/Unknown engine/);
});

it("findTemplateWithoutExtension ignores unsafe names", async () => {
	const ecto = new Ecto();
	const directory = fs.mkdtempSync(nodePath.join(os.tmpdir(), "ecto-find-"));
	fs.writeFileSync(nodePath.join(directory, ".env"), "SECRET");
	fs.writeFileSync(nodePath.join(directory, ".env.local"), "SECRET");
	fs.writeFileSync(nodePath.join(directory, "page.ejs"), "PAGE");
	fs.mkdirSync(nodePath.join(directory, "page.d"));
	try {
		expect(ecto.findTemplateWithoutExtensionSync(directory, "")).toBe("");
		expect(ecto.findTemplateWithoutExtensionSync(directory, ".env")).toBe("");
		expect(ecto.findTemplateWithoutExtensionSync(directory, "env")).toBe("");
		expect(ecto.findTemplateWithoutExtensionSync(directory, "page/ejs")).toBe(
			"",
		);
		expect(ecto.findTemplateWithoutExtensionSync(directory, "page")).toBe(
			nodePath.join(directory, "page.ejs"),
		);
		expect(await ecto.findTemplateWithoutExtension(directory, ".env")).toBe("");
		fs.writeFileSync(nodePath.join(directory, "page.aaa"), "NO");
		fs.writeFileSync(nodePath.join(directory, "plain"), "NO");
		expect(ecto.findTemplateWithoutExtensionSync(directory, "plain")).toBe("");
		expect(ecto.findTemplateWithoutExtensionSync(directory, "page")).toBe(
			nodePath.join(directory, "page.ejs"),
		);
	} finally {
		fs.rmSync(directory, { recursive: true, force: true });
	}
});
