import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { defaultOptions } from "liquidjs";
import { expect, it } from "vitest";
import { Liquid } from "../../src/engines/liquid.js";

const exampleSource1 = "{{name | capitalize}}";
const exampleData1 = { name: "john" };
const exampleSource2 =
	"<ul> {% for todo in todos %} <li>{{forloop.index}} - {{todo}}</li> {% endfor %}</ul>";
const exampleData2 = {
	todos: ["unit tests", "wash car", "go running", "bycicle"],
	name: "John Doe",
};

const testTemplateDirectory = "./test/data/liquid";

it("Liquid - Default Name Liquid", () => {
	const engine = new Liquid();
	expect(engine.names.toString()).toContain("liquid");
});

it("Liquid - Opts should be undefined by default", () => {
	const engine = new Liquid();
	expect(engine.opts).toBe(undefined);
});

it("Liquid - Setting Opts on the Constructor", () => {
	const options = { cool: true };
	const engine = new Liquid(options);
	expect(engine.opts.cool).toBe(true);
});

it("Liquid - Extension should be a count of 1", () => {
	const engine = new Liquid();
	expect(engine.getExtensions().length).toBe(1);
});

it("Liquid - Rendering a simple string", async () => {
	const engine = new Liquid();
	expect(await engine.render(exampleSource1, exampleData1)).toBe("John");
});

it("Liquid - Rendering a simple string synchronous", () => {
	const engine = new Liquid();
	expect(engine.renderSync(exampleSource1, exampleData1)).toBe("John");
});

it("Liquid - Render Sync with Root Template Path", () => {
	const engine = new Liquid();
	engine.rootTemplatePath = testTemplateDirectory;
	expect(engine.renderSync(exampleSource1, exampleData1)).toBe("John");
});

it("Liquid - Rendering a list in html", async () => {
	const engine = new Liquid();
	expect(await engine.render(exampleSource2, exampleData2)).toBe(
		"<ul>  <li>1 - unit tests</li>  <li>2 - wash car</li>  <li>3 - go running</li>  <li>4 - bycicle</li> </ul>",
	);
});

it("Liquid - Rendering Partials", async () => {
	const engine = new Liquid();
	const source = await fs.promises.readFile(
		`${testTemplateDirectory}/example1.liquid`,
		"utf8",
	);

	engine.rootTemplatePath = testTemplateDirectory;

	const output = await engine.render(source, exampleData2);

	expect(output).toContain(
		"<ul>  <li>1 - unit tests</li>  <li>2 - wash car</li>  <li>3 - go running</li>  <li>4 - bycicle</li> </ul>",
	);
	expect(output).toContain("John Doe");
});

it("Liquid - Rendering multiple times with same engine instance (async)", async () => {
	const engine = new Liquid();
	const firstRender = await engine.render(exampleSource1, exampleData1);
	expect(firstRender).toBe("John");

	// Second render should reuse the existing engine
	const secondRender = await engine.render(exampleSource1, exampleData1);
	expect(secondRender).toBe("John");
});

it("Liquid - Rendering multiple times with same engine instance (sync)", () => {
	const engine = new Liquid();
	const firstRender = engine.renderSync(exampleSource1, exampleData1);
	expect(firstRender).toBe("John");

	// Second render should reuse the existing engine
	const secondRender = engine.renderSync(exampleSource1, exampleData1);
	expect(secondRender).toBe("John");
});

it("Liquid - different roots stay isolated", async () => {
	const rootA = fs.mkdtempSync(path.join(os.tmpdir(), "ecto-liquid-a-"));
	const rootB = fs.mkdtempSync(path.join(os.tmpdir(), "ecto-liquid-b-"));
	const options = { cool: true };
	fs.mkdirSync(path.join(rootA, "partials"));
	fs.mkdirSync(path.join(rootB, "partials"));
	fs.writeFileSync(path.join(rootA, "partials", "mark.liquid"), "FROM-A");
	fs.writeFileSync(path.join(rootB, "partials", "mark.liquid"), "FROM-B");
	const engine = new Liquid(options);
	const source = "{% render 'partials/mark.liquid' %}";
	try {
		engine.rootTemplatePath = rootA;
		expect(await engine.render(source)).toContain("FROM-A");
		engine.rootTemplatePath = rootB;
		expect(engine.renderSync(source)).toContain("FROM-B");
		engine.rootTemplatePath = path.join(rootB, "..", path.basename(rootA));
		expect(await engine.render(source)).toContain("FROM-A");
		engine.rootTemplatePath = undefined;
		expect(() => engine.renderSync(source)).toThrow();
		expect(options).toEqual({ cool: true });
	} finally {
		fs.rmSync(rootA, { recursive: true, force: true });
		fs.rmSync(rootB, { recursive: true, force: true });
	}
});

it("Liquid - include fails when no root is set", () => {
	const fileName = `ecto-cwd-${Date.now()}.liquid`;
	const filePath = path.join(process.cwd(), fileName);
	fs.writeFileSync(filePath, "FROM-CWD");
	const source = `{% render '${fileName}' %}`;
	try {
		const engine = new Liquid();
		expect(() => engine.renderSync(source)).toThrow();
		engine.rootTemplatePath = "";
		expect(() => engine.renderSync(source)).toThrow();
		engine.rootTemplatePath = "   ";
		expect(() => engine.renderSync(source)).toThrow();
		const blankRoot = new Liquid({ root: "" });
		expect(() => blankRoot.renderSync(source)).toThrow();
		const emptyList = new Liquid({ root: ["", " "] });
		expect(() => emptyList.renderSync(source)).toThrow();
	} finally {
		fs.rmSync(filePath, { force: true });
	}
});

it("Liquid - a root keeps spaces in the directory name", () => {
	const plain = fs.mkdtempSync(path.join(os.tmpdir(), "ecto-liquid-plain-"));
	const spaced = `${plain} `;
	const source = "{% render 'partials/mark.liquid' %}";
	fs.mkdirSync(path.join(plain, "partials"));
	fs.mkdirSync(path.join(spaced, "partials"), { recursive: true });
	fs.writeFileSync(path.join(plain, "partials", "mark.liquid"), "PLAIN");
	fs.writeFileSync(path.join(spaced, "partials", "mark.liquid"), "SPACED");
	try {
		const byPath = new Liquid();
		byPath.rootTemplatePath = spaced;
		expect(byPath.renderSync(source)).toContain("SPACED");

		const byOption = new Liquid({ root: spaced });
		expect(byOption.renderSync(source)).toContain("SPACED");

		const byList = new Liquid({ root: [spaced] });
		expect(byList.renderSync(source)).toContain("SPACED");
	} finally {
		fs.rmSync(spaced, { recursive: true, force: true });
		fs.rmSync(plain, { recursive: true, force: true });
	}
});

it("Liquid - custom filters and tags survive a root change", () => {
	const rootA = fs.mkdtempSync(path.join(os.tmpdir(), "ecto-liquid-ext-a-"));
	const rootB = fs.mkdtempSync(path.join(os.tmpdir(), "ecto-liquid-ext-b-"));
	const engine = new Liquid();
	try {
		engine.rootTemplatePath = rootA;
		expect(engine.renderSync("{{ name }}", { name: "Ada" })).toBe("Ada");
		engine.engine.registerFilter("shout", (value: unknown) =>
			String(value).toUpperCase(),
		);
		engine.engine.registerTag("loud", {
			render(_ctx: unknown, emitter: { write: (value: string) => void }) {
				emitter.write("LOUD");
			},
		});
		expect(engine.renderSync("{{ name | shout }}", { name: "Ada" })).toBe(
			"ADA",
		);
		expect(engine.renderSync("{% loud %}")).toBe("LOUD");

		engine.rootTemplatePath = rootB;
		expect(engine.renderSync("{{ name | shout }}", { name: "Ada" })).toBe(
			"ADA",
		);
		expect(engine.renderSync("{% loud %}")).toBe("LOUD");

		engine.engine.unregisterFilter("shout");
		engine.rootTemplatePath = rootA;
		expect(engine.renderSync("{{ name | shout }}", { name: "Ada" })).toBe(
			"Ada",
		);
		expect(engine.renderSync("{% loud %}")).toBe("LOUD");
	} finally {
		fs.rmSync(rootA, { recursive: true, force: true });
		fs.rmSync(rootB, { recursive: true, force: true });
	}
});

it("Liquid - explicit root option is used when the template root is absent", async () => {
	const source = fs.readFileSync(
		`${testTemplateDirectory}/example1.liquid`,
		"utf8",
	);
	const byString = new Liquid({ root: testTemplateDirectory });
	expect(await byString.render(source, exampleData2)).toContain("John Doe");

	const byList = new Liquid({
		root: [testTemplateDirectory, ""],
	});
	expect(byList.renderSync(source, exampleData2)).toContain("John Doe");
});

it("Liquid - renderSync does not read a symlink that appears after the root check", () => {
	const parent = fs.mkdtempSync(path.join(os.tmpdir(), "ecto-liquid-swap-"));
	const root = path.join(parent, "root");
	const outside = path.join(parent, "secret.liquid");
	const page = path.join(root, "page.liquid");
	fs.mkdirSync(root);
	fs.writeFileSync(outside, "LIQUID-SECRET");
	fs.writeFileSync(page, "INSIDE");
	const originalRealpath = fs.realpathSync;
	let swapped = false;
	// LiquidJS checks the real path of the file, then reads the file.
	// Swap the file in that gap so the later read follows the symlink.
	fs.realpathSync = ((target: fs.PathLike, options?: fs.EncodingOption) => {
		const real = originalRealpath.call(fs, target, options);
		if (!swapped && String(target) === page) {
			swapped = true;
			fs.rmSync(page);
			fs.symlinkSync(outside, page);
		}
		return real;
	}) as typeof fs.realpathSync;
	try {
		const engine = new Liquid();
		engine.rootTemplatePath = root;
		expect(() => engine.renderSync("{% render 'page.liquid' %}")).toThrow(
			/leaves the template root/,
		);
		expect(swapped).toBe(true);
	} finally {
		fs.realpathSync = originalRealpath;
		fs.rmSync(parent, { recursive: true, force: true });
	}
});

it("Liquid - render does not read a symlink that appears after the root check", async () => {
	const parent = fs.mkdtempSync(path.join(os.tmpdir(), "ecto-liquid-swap-"));
	const root = path.join(parent, "root");
	const outside = path.join(parent, "secret.liquid");
	const page = path.join(root, "page.liquid");
	fs.mkdirSync(root);
	fs.writeFileSync(outside, "LIQUID-SECRET");
	fs.writeFileSync(page, "INSIDE");
	const originalLstat = fs.lstat;
	let swapped = false;
	// LiquidJS keeps the callback `fs.realpath` from the time of its load.
	// Node `fs.realpath` calls `fs.lstat` for each part of the path.
	// Swap the file after that check so the later read follows the symlink.
	fs.lstat = ((target: fs.PathLike, ...rest: unknown[]) => {
		const callback = rest.pop() as (...results: unknown[]) => void;
		const forward = originalLstat as unknown as (...args: unknown[]) => void;
		forward.call(fs, target, ...rest, (...results: unknown[]) => {
			if (!swapped && String(target) === page) {
				swapped = true;
				fs.rmSync(page);
				fs.symlinkSync(outside, page);
			}
			callback(...results);
		});
	}) as typeof fs.lstat;
	try {
		const engine = new Liquid();
		engine.rootTemplatePath = root;
		await expect(engine.render("{% render 'page.liquid' %}")).rejects.toThrow(
			/leaves the template root/,
		);
		expect(swapped).toBe(true);
	} finally {
		fs.lstat = originalLstat;
		fs.rmSync(parent, { recursive: true, force: true });
	}
});

it("Liquid - each search directory confines its own files", () => {
	const parent = fs.mkdtempSync(path.join(os.tmpdir(), "ecto-liquid-dirs-"));
	const first = path.join(parent, "first");
	const second = path.join(parent, "second");
	const partials = path.join(parent, "partials");
	for (const directory of [first, second, partials]) {
		fs.mkdirSync(directory);
	}
	fs.writeFileSync(path.join(parent, "secret.liquid"), "LIQUID-SECRET");
	fs.writeFileSync(path.join(second, "page.liquid"), "SECOND");
	fs.writeFileSync(path.join(partials, "part.liquid"), "PARTIAL");
	try {
		const byList = new Liquid({ root: [first, second] });
		expect(byList.renderSync("{% render 'page.liquid' %}")).toBe("SECOND");
		expect(() => byList.renderSync("{% render 'part.liquid' %}")).toThrow();

		const byPartials = new Liquid({ partials });
		byPartials.rootTemplatePath = first;
		expect(byPartials.renderSync("{% render 'part.liquid' %}")).toBe("PARTIAL");
		expect(() =>
			byPartials.renderSync("{% render '../secret.liquid' %}"),
		).toThrow();
	} finally {
		fs.rmSync(parent, { recursive: true, force: true });
	}
});

it("Liquid - a caller fs that uses the default read stays inside the root", async () => {
	const parent = fs.mkdtempSync(path.join(os.tmpdir(), "ecto-liquid-fs-"));
	const root = path.join(parent, "root");
	fs.mkdirSync(root);
	fs.writeFileSync(path.join(parent, "secret.liquid"), "LIQUID-SECRET");
	fs.writeFileSync(path.join(root, "page.liquid"), "INSIDE");
	const defaults = defaultOptions.fs;
	// This filesystem has no `contains`, so LiquidJS accepts each path.
	const callerFs = {
		exists: defaults.exists,
		existsSync: defaults.existsSync,
		readFile: defaults.readFile,
		readFileSync: defaults.readFileSync,
		resolve: (directory: string, file: string) =>
			path.resolve(directory, `${file}.liquid`),
	};
	const engine = new Liquid({ fs: callerFs, relativeReference: false });
	engine.rootTemplatePath = root;
	try {
		expect(engine.renderSync("{% render 'page' %}")).toBe("INSIDE");
		expect(await engine.render("{% render 'page' %}")).toBe("INSIDE");
		expect(() => engine.renderSync("{% render '../secret' %}")).toThrow(
			/leaves the template root/,
		);
		await expect(engine.render("{% render '../secret' %}")).rejects.toThrow(
			/leaves the template root/,
		);
		expect(callerFs.readFile).toBe(defaults.readFile);
		expect(callerFs.readFileSync).toBe(defaults.readFileSync);
	} finally {
		fs.rmSync(parent, { recursive: true, force: true });
	}
});

it("Liquid - a caller fs keeps private state when it uses the default read", () => {
	const parent = fs.mkdtempSync(path.join(os.tmpdir(), "ecto-liquid-fs-this-"));
	const root = path.join(parent, "root");
	fs.mkdirSync(root);
	fs.writeFileSync(path.join(root, "page.liquid"), "INSIDE");
	const defaults = defaultOptions.fs;
	class HybridFs {
		readonly #ready = true;

		existsSync(filepath: string): boolean {
			return this.#ready && fs.existsSync(filepath);
		}

		async exists(filepath: string): Promise<boolean> {
			return this.existsSync(filepath);
		}

		readFile = defaults.readFile;
		readFileSync = defaults.readFileSync;

		resolve(directory: string, file: string): string {
			return path.resolve(directory, `${file}.liquid`);
		}
	}
	const engine = new Liquid({ fs: new HybridFs(), relativeReference: false });
	engine.rootTemplatePath = root;
	try {
		expect(engine.renderSync("{% render 'page' %}")).toBe("INSIDE");
	} finally {
		fs.rmSync(parent, { recursive: true, force: true });
	}
});

it("Liquid - a caller fs with its own read owns the read", async () => {
	// The disk has no file of this filesystem.
	class MemoryFs {
		readonly #files = new Map([["/memory/page", "MEMORY"]]);

		async exists(filepath: string): Promise<boolean> {
			return this.existsSync(filepath);
		}

		existsSync(filepath: string): boolean {
			return this.#files.has(filepath);
		}

		async readFile(filepath: string): Promise<string> {
			return this.readFileSync(filepath);
		}

		readFileSync(filepath: string): string {
			return this.#files.get(filepath) as string;
		}

		resolve(_directory: string, file: string): string {
			return `/memory/${file}`;
		}
	}
	const engine = new Liquid({ fs: new MemoryFs(), relativeReference: false });
	engine.rootTemplatePath = "/memory";
	expect(engine.renderSync("{% render 'page' %}")).toBe("MEMORY");
	expect(await engine.render("{% render 'page' %}")).toBe("MEMORY");
});
