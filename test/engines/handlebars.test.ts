// biome-ignore-all lint/suspicious/noExplicitAny: test file
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { expect, it, vi } from "vitest";
import { Handlebars } from "../../src/engines/handlebars.js";

const exampleSource1 =
	"<p>Hello, my name is {{name}}. I'm from {{hometown}}. I have {{kids.length}} kids:</p> <ul>{{#kids}}<li>{{name}} is {{age}}</li>{{/kids}}</ul>";
const exampleSource2 =
	"<p>Hello, my name is {{name}}. I'm from {{hometown}}. </p>";
// The apostrophe exercises standard `{{var}}` HTML-escaping: it
// renders as `&#x27;` (see the expectations below).
const exampleData1 = {
	name: "Alan O'Connor",
	hometown: "Somewhere, TX",
	kids: [
		{ name: "Jimmy", age: "12" },
		{ name: "Sally", age: "4" },
	],
};

const testTemplateDirectory = "./test/data/handlebars";

it("Handlebars - Default Name ejs", () => {
	const engine = new Handlebars();
	expect(engine.names.toString()).toContain("handlebars");
});

it("Handlebars - Opts should be undefined by default", () => {
	const engine = new Handlebars();
	expect(engine.opts).toBe(undefined);
});

it("Handlebars - Setting Opts on the Constructor", () => {
	const options = { cool: true };
	const engine = new Handlebars(options);
	expect(engine.opts).toBe(options);
});

it("Handlebars - Extension should be a count of 1", () => {
	const engine = new Handlebars();
	expect(engine.getExtensions().length).toBe(4);
});

it("Handlebars - Rendering a simple string", async () => {
	const engine = new Handlebars();
	expect(await engine.render(exampleSource1, exampleData1)).toContain(
		"Alan O&#x27;Connor",
	);
});

it("Handlebars - Rendering a simple string synchronous", () => {
	const engine = new Handlebars();
	expect(engine.renderSync(exampleSource1, exampleData1)).toContain(
		"Alan O&#x27;Connor",
	);
});

it("Handlebars - Rendering a simple string after inital render", async () => {
	const engine = new Handlebars();
	expect(await engine.render(exampleSource1, exampleData1)).toContain(
		"Alan O&#x27;Connor",
	);
	expect(await engine.render(exampleSource2, exampleData1)).toContain(
		"Somewhere, TX",
	);
});

it("Handlebars - Test Rendering Helper Date", async () => {
	const engine = new Handlebars();
	const source =
		"<p>Hello, my name is {{name}}. I'm from {{hometown}}. {{year}} </p>";
	const year = new Date().getFullYear().toString();
	expect(await engine.render(source, exampleData1)).toContain(year);
});

it("Handlebars - Test Rendering Helper isEmpty Array", async () => {
	const engine = new Handlebars();
	const data = { name: "Joe", hometown: "Somewhere, TX", jobs: [] };
	const source =
		"<p>Hello, my name is {{name}}. I'm from {{hometown}}. {{year}} {{isEmpty jobs}} </p>";
	expect(await engine.render(source, data)).toContain("true");
});

it("Handlebars - Rendering with Partials", async () => {
	const engine = new Handlebars();
	const source = await fs.promises.readFile(
		`${testTemplateDirectory}/example1.hbs`,
		"utf8",
	);
	engine.rootTemplatePath = testTemplateDirectory;
	const result = await engine.render(source, exampleData1);

	expect(result).toContain("Alan O&#x27;Connor");
	expect(result).toContain("Foo!");
	expect(result).toContain("ux layout");
});

it("Handlebars - Render Sync with Partials", () => {
	const engine = new Handlebars();
	const source = fs.readFileSync(
		`${testTemplateDirectory}/example1.hbs`,
		"utf8",
	);
	engine.rootTemplatePath = testTemplateDirectory;

	expect(engine.renderSync(source, exampleData1)).toContain(
		"Alan O&#x27;Connor",
	);
	expect(engine.renderSync(source, exampleData1)).toContain("Foo!");
});

it("Handlebars - Rendering with Partials - Docula", async () => {
	const engine = new Handlebars();
	const source = await fs.promises.readFile(
		"./test/data/docula/template/index.hbs",
		"utf8",
	);
	engine.rootTemplatePath = "./test/data/docula/template";
	const result = await engine.render(source, exampleData1);

	expect(result).toContain('<img src="/logo.svg" alt="logo" />');
});

it("Handlebars - Partials functionality validation", async () => {
	const engine = new Handlebars();

	const mainTemplate = `
		<div class="container">
			{{> userInfo}}
			{{> itemList}}
			{{#if showFooter}}
				{{> footer}}
			{{/if}}
		</div>
	`;

	const userInfoPartial = `
		<div class="user">
			<h2>{{name}}</h2>
			<p>Location: {{location}}</p>
		</div>
	`;

	const itemListPartial = `
		<ul class="items">
			{{#each items}}
				<li>{{this.title}} - \${{this.price}}</li>
			{{/each}}
		</ul>
	`;

	const footerPartial = `
		<footer>
			<p>Copyright {{year}} - {{company}}</p>
		</footer>
	`;

	engine.engine.registerPartial(
		"userInfo",
		engine.engine.compile(userInfoPartial),
	);
	engine.engine.registerPartial(
		"itemList",
		engine.engine.compile(itemListPartial),
	);
	engine.engine.registerPartial("footer", engine.engine.compile(footerPartial));

	const data = {
		name: "John Doe",
		location: "New York, NY",
		items: [
			{ title: "Widget", price: 9.99 },
			{ title: "Gadget", price: 19.99 },
			{ title: "Doohickey", price: 14.99 },
		],
		showFooter: true,
		year: 2025,
		company: "Test Corp",
	};

	const result = await engine.render(mainTemplate, data);

	expect(result).toContain("John Doe");
	expect(result).toContain("New York, NY");
	expect(result).toContain("Widget - $9.99");
	expect(result).toContain("Gadget - $19.99");
	expect(result).toContain("Doohickey - $14.99");
	expect(result).toContain(`Copyright ${new Date().getFullYear()} - Test Corp`);
	expect(result).toContain('<div class="container">');
	expect(result).toContain('<div class="user">');
	expect(result).toContain('<ul class="items">');
	expect(result).toContain("<footer>");

	const dataWithoutFooter = { ...data, showFooter: false };
	const resultNoFooter = await engine.render(mainTemplate, dataWithoutFooter);
	expect(resultNoFooter).not.toContain("<footer>");
	expect(resultNoFooter).not.toContain("Copyright");
});

it("Handlebars - Nested partials validation", async () => {
	const handlebars = new Handlebars();

	const mainTemplate = `{{> outer}}`;

	const outerPartial = `
		<div class="outer">
			<h1>{{title}}</h1>
			{{> inner}}
		</div>
	`;

	const innerPartial = `
		<div class="inner">
			<p>{{message}}</p>
			{{> deepNested}}
		</div>
	`;

	const deepNestedPartial = `
		<span class="deep">{{detail}}</span>
	`;

	handlebars.engine.registerPartial(
		"outer",
		handlebars.engine.compile(outerPartial),
	);
	handlebars.engine.registerPartial(
		"inner",
		handlebars.engine.compile(innerPartial),
	);
	handlebars.engine.registerPartial(
		"deepNested",
		handlebars.engine.compile(deepNestedPartial),
	);

	const data = {
		title: "Nested Partials Test",
		message: "This is a nested partial",
		detail: "Deep nested content",
	};

	const result = await handlebars.render(mainTemplate, data);

	expect(result).toContain("Nested Partials Test");
	expect(result).toContain("This is a nested partial");
	expect(result).toContain("Deep nested content");
	expect(result).toContain('<div class="outer">');
	expect(result).toContain('<div class="inner">');
	expect(result).toContain('<span class="deep">');
});

it("Handlebars - Partial with context switching", async () => {
	const engine = new Handlebars();

	const mainTemplate = `
		{{#each users}}
			{{> userCard}}
		{{/each}}
	`;

	const userCardPartial = `
		<div class="card">
			<h3>{{name}}</h3>
			<p>Email: {{email}}</p>
			{{#if premium}}
				<span class="badge">Premium Member</span>
			{{/if}}
		</div>
	`;

	engine.engine.registerPartial(
		"userCard",
		engine.engine.compile(userCardPartial),
	);

	const data = {
		users: [
			{ name: "Alice", email: "alice@example.com", premium: true },
			{ name: "Bob", email: "bob@example.com", premium: false },
			{ name: "Charlie", email: "charlie@example.com", premium: true },
		],
	};

	const result = await engine.render(mainTemplate, data);

	expect(result).toContain("Alice");
	expect(result).toContain("alice@example.com");
	expect(result).toContain("Bob");
	expect(result).toContain("bob@example.com");
	expect(result).toContain("Charlie");
	expect(result).toContain("charlie@example.com");

	const premiumBadges = (result.match(/Premium Member/g) || []).length;
	expect(premiumBadges).toBe(2);
});

it("Handlebars - forEach with navigation sidebar like docula example", async () => {
	const engine = new Handlebars();

	const mainTemplate = `
		<nav class="sidebar">
			<div class="nav-sections">
				{{#forEach sections}}
					<div class="nav-section">
						<h4 class="section-title">{{title}}</h4>
						<ul class="nav-links">
							{{#forEach items}}
								<li class="nav-item{{#if active}} active{{/if}}">
									<a href="{{url}}" title="{{description}}">
										{{#if icon}}<span class="icon">{{icon}}</span>{{/if}}
										<span class="label">{{label}}</span>
									</a>
									{{#if children}}
										<ul class="sub-nav">
											{{#forEach children}}
												<li class="sub-item">
													<a href="{{url}}">{{label}}</a>
												</li>
											{{/forEach}}
										</ul>
									{{/if}}
								</li>
							{{/forEach}}
						</ul>
					</div>
				{{/forEach}}
			</div>
		</nav>
	`;

	engine.engine.registerHelper("forEach", (context: any, options: any) => {
		let result = "";
		if (Array.isArray(context)) {
			for (let i = 0; i < context.length; i++) {
				result += options.fn(context[i], {
					data: {
						index: i,
						first: i === 0,
						last: i === context.length - 1,
					},
				});
			}
		} else if (context && typeof context === "object") {
			const keys = Object.keys(context);
			for (let i = 0; i < keys.length; i++) {
				result += options.fn(context[keys[i]], {
					data: {
						key: keys[i],
						index: i,
						first: i === 0,
						last: i === keys.length - 1,
					},
				});
			}
		}
		return result;
	});

	const data = {
		sections: [
			{
				title: "Getting Started",
				items: [
					{
						label: "Installation",
						url: "/docs/installation",
						description: "How to install the library",
						icon: "📦",
						active: false,
					},
					{
						label: "Quick Start",
						url: "/docs/quickstart",
						description: "Get up and running quickly",
						icon: "🚀",
						active: true,
						children: [
							{ label: "Basic Setup", url: "/docs/quickstart/basic" },
							{ label: "Configuration", url: "/docs/quickstart/config" },
						],
					},
				],
			},
			{
				title: "API Reference",
				items: [
					{
						label: "Core API",
						url: "/docs/api/core",
						description: "Core functionality reference",
						icon: "📖",
						active: false,
					},
					{
						label: "Advanced Features",
						url: "/docs/api/advanced",
						description: "Advanced API features",
						icon: "⚙️",
						active: false,
						children: [
							{ label: "Plugins", url: "/docs/api/plugins" },
							{ label: "Extensions", url: "/docs/api/extensions" },
							{ label: "Middleware", url: "/docs/api/middleware" },
						],
					},
				],
			},
		],
	};

	const result = await engine.render(mainTemplate, data);

	expect(result).toContain('<nav class="sidebar">');
	expect(result).toContain("Getting Started");
	expect(result).toContain("API Reference");
	expect(result).toContain("Installation");
	expect(result).toContain("Quick Start");
	expect(result).toContain("Core API");
	expect(result).toContain("Advanced Features");

	expect(result).toContain("📦");
	expect(result).toContain("🚀");
	expect(result).toContain("📖");
	expect(result).toContain("⚙️");

	expect(result).toContain('class="nav-item active"');
	expect(result).toContain("/docs/installation");
	expect(result).toContain("/docs/quickstart");
	expect(result).toContain("/docs/api/core");
	expect(result).toContain("/docs/api/advanced");

	expect(result).toContain("Basic Setup");
	expect(result).toContain("Configuration");
	expect(result).toContain("Plugins");
	expect(result).toContain("Extensions");
	expect(result).toContain("Middleware");

	expect(result).toContain("/docs/quickstart/basic");
	expect(result).toContain("/docs/quickstart/config");
	expect(result).toContain("/docs/api/plugins");
	expect(result).toContain("/docs/api/extensions");
	expect(result).toContain("/docs/api/middleware");

	expect(result).toContain('title="How to install the library"');
	expect(result).toContain('title="Get up and running quickly"');
});

it("Handlebars - double-stash escapes HTML in data", async () => {
	const engine = new Handlebars();
	const result = await engine.render("{{content}}", {
		content: "<script>alert(1)</script>",
	});
	expect(result).toBe("&lt;script&gt;alert(1)&lt;/script&gt;");
});

it("Handlebars - file read helper is blocked by default", () => {
	const directory = fs.mkdtempSync(path.join(os.tmpdir(), "ecto-hbs-"));
	const file = path.join(directory, "secret.txt");
	fs.writeFileSync(file, "TOP-SECRET-VALUE");
	try {
		const engine = new Handlebars();
		expect(() => engine.renderSync(`{{read "${file}"}}`)).toThrow(/read/);
	} finally {
		fs.rmSync(directory, { recursive: true, force: true });
	}
});

it("Handlebars - helpers cannot pollute Object.prototype", () => {
	const marker = `ectoPolluted${Date.now().toString(36)}`;
	const engine = new Handlebars();
	const payload = `{"${marker}":"yes"}`;
	try {
		expect(() =>
			engine.renderSync('{{merge (get "__proto__" obj) (JSONparse payload)}}', {
				obj: {},
				payload,
			}),
		).toThrow();
		expect(({} as Record<string, unknown>)[marker]).toBeUndefined();
	} finally {
		delete (Object.prototype as Record<string, unknown>)[marker];
	}
});

it("Handlebars - kept helpers block prototype keys", () => {
	const engine = new Handlebars();
	const data = {
		language: "en",
		en: { hello: "world", prototype: { leaked: "SECRET" } },
	};
	expect(engine.renderSync('{{i18n "hello"}}', data)).toBe("world");
	expect(() => engine.renderSync('{{i18n "constructor"}}', data)).toThrow(
		/blocks this object key/,
	);
	expect(() => engine.renderSync('{{i18n "__proto__"}}', data)).toThrow(
		/blocks this object key/,
	);
	expect(() => engine.renderSync('{{i18n "prototype.leaked"}}', data)).toThrow(
		/blocks this object key/,
	);
	expect(() =>
		engine.renderSync("{{pick paths obj}}", {
			paths: ["hello", "constructor"],
			obj: { hello: "world" },
		}),
	).toThrow(/blocks this object key/);
	expect(() =>
		engine.renderSync("{{i18n count}}", { ...data, count: 5 }),
	).toThrow(/string/);
});

it("Handlebars - extend blocks a __proto__ key", () => {
	const engine = new Handlebars();
	const payload = '{"__proto__":{"polluted":"yes"}}';
	expect(() =>
		engine.renderSync("{{extend base (JSONparse payload)}}", {
			base: { ok: true },
			payload,
		}),
	).toThrow(/blocks this object key/);
	expect(() =>
		engine.renderSync("{{extend base (JSONparse payload)}}", {
			base: { ok: true },
			payload: '[{"__proto__":{"polluted":"yes"}}]',
		}),
	).toThrow(/blocks this object key/);
	expect(() =>
		engine.engine.helpers.extend(
			{ ok: true },
			JSON.parse('{"__proto__":{"polluted":"yes"}}'),
		),
	).toThrow(/blocks this object key/);

	const cyclic: Record<string, unknown> = { name: "ada" };
	cyclic.self = cyclic;
	expect(
		engine.renderSync("{{extend base extra}}", {
			base: cyclic,
			extra: { city: "TX" },
		}),
	).toContain("[object Object]");
});

it("Handlebars - unsafeHelpers allowlist enables only named helpers", () => {
	const directory = fs.mkdtempSync(path.join(os.tmpdir(), "ecto-hbs-"));
	const file = path.join(directory, "secret.txt");
	fs.writeFileSync(file, "TOP-SECRET-VALUE");
	try {
		const engine = new Handlebars({
			unsafeHelpers: ["read", "not-a-helper", 1],
		});
		expect(engine.renderSync(`{{read "${file}"}}`)).toContain(
			"TOP-SECRET-VALUE",
		);
		expect(() => engine.renderSync(`{{readdir "${directory}"}}`)).toThrow(
			/readdir/,
		);
	} finally {
		fs.rmSync(directory, { recursive: true, force: true });
	}
});

it("Handlebars - unsafeHelpers true still blocks prototype keys", () => {
	const marker = `ectoPolluted${Date.now().toString(36)}opt`;
	const engine = new Handlebars({ unsafeHelpers: true });
	const payload = `{"${marker}":"yes"}`;
	try {
		expect(() =>
			engine.renderSync('{{merge (get "__proto__" obj) (JSONparse payload)}}', {
				obj: {},
				payload,
			}),
		).toThrow(/blocks this object key/);
		expect(({} as Record<string, unknown>)[marker]).toBeUndefined();
		expect(() =>
			engine.renderSync("{{merge base (JSONparse payload)}}", {
				base: { ok: true },
				payload: '{"__proto__":{"polluted":"yes"}}',
			}),
		).toThrow(/blocks this object key/);
	} finally {
		delete (Object.prototype as Record<string, unknown>)[marker];
	}
});

it("Handlebars - triple-stash inserts raw HTML without decoding entities", async () => {
	const engine = new Handlebars();
	// Pre-escaped entities (e.g. from a rendered markdown code block)
	// must survive verbatim — a post-render entity decode would turn
	// `&#x3C;APP_ID>` into `<APP_ID>`, which a browser then swallows
	// as an unknown tag.
	const html = "<pre><code>curl /v1/apps/&#x3C;APP_ID>/config</code></pre>";
	const result = await engine.render("{{{generatedHtml}}}", {
		generatedHtml: html,
	});
	expect(result).toBe(html);
	expect(
		engine.renderSync("{{{generatedHtml}}}", { generatedHtml: html }),
	).toBe(html);
});

it("Handlebars - compiles a template and its partials one time", async () => {
	const engine = new Handlebars({ partials: { name: "{{person}}" } });
	const compile = vi.spyOn(engine.engine, "compile");
	const source = "Hello {{> name}}";

	expect(await engine.render(source, { person: "Ada" })).toBe("Hello Ada");
	expect(engine.renderSync(source, { person: "Bea" })).toBe("Hello Bea");
	expect(compile.mock.calls.map(([text]) => text)).toEqual([
		source,
		"{{person}}",
	]);

	// The engine removes the oldest templates, so the memory has a limit
	for (let index = 0; index < 1000; index++) {
		engine.renderSync(`${index}`);
	}
	compile.mockClear();
	engine.renderSync(source, { person: "Ada" });
	expect(compile).toHaveBeenCalledWith(source, engine.opts);
});

it("Handlebars - compiles again after a change of the options or the engine", () => {
	const engine = new Handlebars();
	engine.engine.registerHelper("hasData", (options: { data?: unknown }) =>
		String(Boolean(options.data)),
	);
	const source = "{{value}}{{> part}} {{hasData}}";
	const data = { value: "&" };
	const options = { partials: { part: "{{value}}" } };
	expect(engine.renderSync(source, data, options)).toBe("&amp;&amp; true");

	engine.opts = { noEscape: true };
	expect(engine.renderSync(source, data, options)).toBe("&& true");

	engine.opts = { noEscape: true, data: false };
	expect(engine.renderSync(source, data, options)).toBe("&& false");

	const other = new Handlebars();
	other.engine.registerHelper("value", () => "HELPER");
	other.engine.registerHelper("hasData", () => "");
	engine.engine = other.engine;
	expect(engine.renderSync(source, data, options)).toBe("HELPERHELPER ");
});

it("Handlebars - a render in a helper does not change the outer render", () => {
	const engine = new Handlebars();
	const source = "{{nested}}{{#if show}}{{> part}}{{/if}}";
	engine.engine.registerHelper("nested", function (this: { inner?: boolean }) {
		return this.inner
			? ""
			: engine.renderSync(
					source,
					{ show: true, inner: true },
					{ partials: { part: "INNER " } },
				);
	});

	expect(
		engine.renderSync(source, { show: true }, { partials: { part: "OUTER" } }),
	).toBe("INNER OUTER");
});

it("Handlebars - file partials stay inside one root", () => {
	const rootA = fs.mkdtempSync(path.join(os.tmpdir(), "ecto-hbs-a-"));
	const rootB = fs.mkdtempSync(path.join(os.tmpdir(), "ecto-hbs-b-"));
	const outside = path.join(os.tmpdir(), `ecto-hbs-out-${Date.now()}.hbs`);
	fs.mkdirSync(path.join(rootA, "partials"));
	fs.mkdirSync(path.join(rootB, "partials"));
	fs.writeFileSync(path.join(rootA, "partials", "onlya.hbs"), "ONLY-A");
	fs.writeFileSync(path.join(rootA, "partials", "header.v2.hbs"), "VERSIONED");
	fs.writeFileSync(path.join(rootA, "partials", "notes.txt"), "TEXT-SECRET");
	fs.writeFileSync(path.join(rootB, "partials", "header.hbs"), "FROM-B");
	fs.writeFileSync(outside, "OUTSIDE-SECRET");
	fs.writeFileSync(path.join(rootA, "notes.txt"), "TEXT-SECRET");
	const outsidePartials = path.join(path.dirname(rootA), "outside-partials");
	fs.mkdirSync(outsidePartials);
	fs.writeFileSync(path.join(outsidePartials, "onlya.hbs"), "ESCAPED");
	fs.symlinkSync(outside, path.join(rootA, "partials", "link.hbs"));
	fs.symlinkSync(
		path.join(rootA, "missing.hbs"),
		path.join(rootA, "partials", "broken.hbs"),
	);
	execFileSync("mkfifo", [path.join(rootA, "partials", "pipe.hbs")]);
	const locked = path.join(rootA, "partials", "locked");
	fs.mkdirSync(locked);
	fs.writeFileSync(path.join(locked, "secret.hbs"), "LOCKED-SECRET");
	fs.chmodSync(locked, 0);
	fs.writeFileSync(
		path.join(rootA, "partials", "blocked.hbs"),
		"BLOCKED-SECRET",
	);
	fs.chmodSync(path.join(rootA, "partials", "blocked.hbs"), 0);
	const linked = fs.mkdtempSync(path.join(os.tmpdir(), "ecto-hbs-link-"));
	fs.writeFileSync(path.join(linked, "hid.hbs"), "LINKED-SECRET");
	fs.symlinkSync(linked, path.join(rootA, "partials", "linked"));
	const engine = new Handlebars();
	try {
		engine.rootTemplatePath = rootA;
		expect(engine.renderSync("{{> onlya}}")).toContain("ONLY-A");
		engine.opts = { partials: { onlya: "CUSTOM" } };
		expect(engine.renderSync("{{> onlya}}")).toBe("CUSTOM");
		engine.opts = undefined;
		expect(engine.renderSync("{{> onlya}}")).toContain("ONLY-A");
		expect(() => engine.renderSync("{{> linked/hid}}")).toThrow();
		expect(engine.renderSync("{{> header.v2}}")).toContain("VERSIONED");
		expect(() => engine.renderSync("{{> notes}}")).toThrow();
		expect(() => engine.renderSync("{{> link}}")).toThrow();
		expect(() => engine.renderSync("{{> broken}}")).toThrow();
		expect(() => engine.renderSync("{{> pipe}}")).toThrow();
		expect(() => engine.renderSync("{{> locked/secret}}")).toThrow();
		expect(() => engine.renderSync("{{> blocked}}")).toThrow();
		expect(engine.renderSync("{{> onlya}}")).not.toContain("LOCKED-SECRET");

		engine.rootTemplatePath = rootB;
		expect(engine.renderSync("{{> header}}")).toContain("FROM-B");
		expect(() => engine.renderSync("{{> onlya}}")).toThrow();

		engine.rootTemplatePath = rootA;
		engine.partialsPath = ["../outside-partials", "notes.txt"];
		expect(() => engine.renderSync("{{> onlya}}")).toThrow();
		expect(engine.renderSync("Hello {{name}}", { name: "Ada" })).toContain(
			"Ada",
		);

		const fileRoot = new Handlebars();
		fileRoot.rootTemplatePath = path.join(rootA, "partials", "onlya.hbs");
		expect(() => fileRoot.renderSync("{{> onlya}}")).toThrow();
		fileRoot.rootTemplatePath = path.join(rootA, "missing-root");
		expect(() => fileRoot.renderSync("{{> onlya}}")).toThrow();

		engine.partialsPath = ["partials", "includes", "templates"];
		engine.rootTemplatePath = undefined;
		engine.engine.registerPartial("mine", "MANUAL");
		expect(engine.renderSync("{{> mine}}")).toContain("MANUAL");
		expect(() => engine.renderSync("{{> header}}")).toThrow();
	} finally {
		fs.chmodSync(path.join(rootA, "partials", "locked"), 0o700);
		fs.rmSync(rootA, { recursive: true, force: true });
		fs.rmSync(rootB, { recursive: true, force: true });
		fs.rmSync(outside, { force: true });
		fs.rmSync(outsidePartials, { recursive: true, force: true });
		fs.rmSync(linked, { recursive: true, force: true });
	}
});
