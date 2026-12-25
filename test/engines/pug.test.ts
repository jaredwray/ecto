import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { expect, it } from "vitest";
import { Pug } from "../../src/engines/pug.js";

const exampleSource1 = "p #{name}'s Pug source code!";
const exampleData1 = { name: "John Doe" };
const exampleSource2 = "ul\neach val in items\n\tli= val";
const exampleData2 = { items: [1, 2, 3, 4, 5] };

const testTemplateDirectory = "./test/data/pug";

it("Pug - Default Name Pug", () => {
	const engine = new Pug();
	expect(engine.names.toString()).toContain("pug");
});

it("Pug - Opts should be undefined by default", () => {
	const engine = new Pug();
	expect(engine.opts).toBe(undefined);
});

it("Pug - Setting Opts on the Constructor", () => {
	const options = { cool: true };
	const engine = new Pug(options);
	expect(engine.opts.cool).toBe(true);
});

it("Pug - Extension should be a count of 1", () => {
	const engine = new Pug();
	expect(engine.getExtensions().length).toBe(2);
});

it("Pug - Rendering a simple string", async () => {
	const engine = new Pug();
	expect(await engine.render(exampleSource1, exampleData1)).toBe(
		"<p>John Doe's Pug source code!</p>",
	);
});

it("Pug - Rendering a simple string synchronous", () => {
	const engine = new Pug();
	expect(engine.renderSync(exampleSource1, exampleData1)).toBe(
		"<p>John Doe's Pug source code!</p>",
	);
});

it("Pug - Render Sync with Root Template Path", () => {
	const engine = new Pug();
	engine.rootTemplatePath = testTemplateDirectory;
	expect(engine.renderSync(exampleSource1, exampleData1)).toBe(
		"<p>John Doe's Pug source code!</p>",
	);
	expect(engine.opts).toBe(undefined);
});

it("Pug - Rendering a list in html", async () => {
	const engine = new Pug();
	expect(await engine.render(exampleSource2, exampleData2)).toBe(
		"<ul></ul><li>1</li><li>2</li><li>3</li><li>4</li><li>5</li>",
	);
});

it("Pug - Rendering with Includes", async () => {
	const engine = new Pug();
	const source = await fs.promises.readFile(
		`${testTemplateDirectory}/example1.pug`,
		"utf8",
	);

	engine.rootTemplatePath = testTemplateDirectory;

	const output = await engine.render(source, exampleData1);

	expect(output).toContain("<h2>By John Doe</h2>");
	expect(output).toContain("Header!");
});

it("Pug - an include cannot leave the template root", async () => {
	const parent = fs.mkdtempSync(path.join(os.tmpdir(), "ecto-pug-"));
	const root = path.join(parent, "root");
	const outside = path.join(parent, "secret.pug");
	fs.mkdirSync(path.join(root, "sub"), { recursive: true });
	fs.writeFileSync(outside, "p PUG-SECRET");
	fs.writeFileSync(path.join(root, "page.pug"), "p INSIDE");
	fs.writeFileSync(path.join(root, "sub", "near.pug"), "include ../page.pug");
	fs.symlinkSync(outside, path.join(root, "leak.pug"));
	const options = { cool: true };
	const engine = new Pug(options);
	engine.rootTemplatePath = root;
	try {
		expect(engine.renderSync("include /page.pug")).toBe("<p>INSIDE</p>");
		expect(await engine.render("include /sub/near.pug")).toBe("<p>INSIDE</p>");
		for (const source of [
			"include /../secret.pug",
			"include /leak.pug",
			"extends /../secret.pug",
			"extends /leak.pug",
		]) {
			expect(() => engine.renderSync(source)).toThrow(
				/leaves the template root/,
			);
			await expect(engine.render(source)).rejects.toThrow(
				/leaves the template root/,
			);
		}
		expect(engine.opts).toBe(options);
		expect(options).toEqual({ cool: true });
	} finally {
		fs.rmSync(parent, { recursive: true, force: true });
	}
});

it("Pug - an include stays inside the root on the Windows reader", () => {
	const parent = fs.mkdtempSync(path.join(os.tmpdir(), "ecto-pug-win-"));
	const root = path.join(parent, "root");
	const outside = path.join(parent, "secret.pug");
	fs.mkdirSync(path.join(root, "sub"), { recursive: true });
	fs.writeFileSync(outside, "p PUG-SECRET");
	fs.writeFileSync(path.join(root, "page.pug"), "p INSIDE");
	fs.writeFileSync(path.join(root, "sub", "near.pug"), "include ../page.pug");
	fs.mkdirSync(path.join(root, "folder.pug"));
	fs.writeFileSync(path.join(root, "note.pug"), "p NOTE");
	fs.symlinkSync(outside, path.join(root, "leak.pug"));
	fs.symlinkSync(parent, path.join(root, "trap"));
	const platform = Object.getOwnPropertyDescriptor(process, "platform");
	const engine = new Pug();
	engine.rootTemplatePath = root;
	try {
		Object.defineProperty(process, "platform", { value: "win32" });
		expect(engine.renderSync("include /page.pug")).toBe("<p>INSIDE</p>");
		expect(engine.renderSync("include /sub/near.pug")).toBe("<p>INSIDE</p>");
		expect(() => engine.renderSync("include /leak.pug")).toThrow(
			/leaves the template root/,
		);
		expect(() => engine.renderSync("include /trap/secret.pug")).toThrow(
			/leaves the template root/,
		);
		expect(() => engine.renderSync("include /folder.pug")).toThrow(
			/leaves the template root/,
		);
		expect(() => engine.renderSync("include /note.pug/child.pug")).toThrow(
			/leaves the template root/,
		);
		expect(() => engine.renderSync("include /../secret.pug")).toThrow(
			/leaves the template root/,
		);
	} finally {
		if (platform) Object.defineProperty(process, "platform", platform);
		fs.rmSync(parent, { recursive: true, force: true });
	}
});

it("Pug - an include fails after the caller clears the template root", async () => {
	const root = fs.mkdtempSync(path.join(os.tmpdir(), "ecto-pug-clear-"));
	fs.writeFileSync(path.join(root, "page.pug"), "p INSIDE");
	const source = "include /page.pug";
	const engine = new Pug();
	try {
		engine.rootTemplatePath = root;
		expect(engine.renderSync(source)).toBe("<p>INSIDE</p>");

		engine.rootTemplatePath = undefined;
		expect(() => engine.renderSync(source)).toThrow(/basedir/);
		await expect(engine.render(source)).rejects.toThrow(/basedir/);
		expect(engine.opts).toBe(undefined);

		expect(() => new Pug().renderSync(source)).toThrow(/basedir/);
	} finally {
		fs.rmSync(root, { recursive: true, force: true });
	}
});

it("Pug - a file include fails when the root is not set", () => {
	const directory = fs.mkdtempSync(path.join(os.tmpdir(), "ecto-pug-noroot-"));
	fs.writeFileSync(path.join(directory, "secret.pug"), "p PUG-SECRET");
	const options = {
		basedir: directory,
		filename: path.join(directory, "page.pug"),
	};
	try {
		const engine = new Pug(options);
		expect(() => engine.renderSync("include /secret.pug")).toThrow(/basedir/);
		expect(() => engine.renderSync("include secret.pug")).toThrow(
			/root is not set/,
		);
		expect(options.basedir).toBe(directory);
	} finally {
		fs.rmSync(directory, { recursive: true, force: true });
	}
});

it("Pug - caller plugins stay active", () => {
	const parent = fs.mkdtempSync(path.join(os.tmpdir(), "ecto-pug-plugin-"));
	const root = path.join(parent, "root");
	fs.mkdirSync(root);
	fs.writeFileSync(path.join(parent, "secret.pug"), "p PUG-SECRET");
	fs.writeFileSync(path.join(root, "page.pug"), "p INSIDE");
	try {
		// Pug throws when two plugins implement `read`.
		const options = { plugins: [{ read: () => "p VIRTUAL" }] };
		const virtual = new Pug(options);
		virtual.rootTemplatePath = root;
		expect(virtual.renderSync("include /missing.pug")).toBe("<p>VIRTUAL</p>");
		expect(options.plugins).toHaveLength(1);

		const renamed = new Pug({
			plugins: [
				{ preLex: (source: string) => source.replace("alias", "page") },
			],
		});
		renamed.rootTemplatePath = root;
		expect(renamed.renderSync("include /alias.pug")).toBe("<p>INSIDE</p>");
		expect(() => renamed.renderSync("include /../secret.pug")).toThrow(
			/leaves the template root/,
		);
	} finally {
		fs.rmSync(parent, { recursive: true, force: true });
	}
});
