# What a static site can offer an AI agent, and where WebMCP stands

Research for issue #40. Checked on 2026-12-20 against the WebMCP specification and repository, Chrome's developer docs and Chrome Platform Status, the Mozilla and WebKit standards position trackers, the Model Context Protocol specification, llmstxt.org, Google Search Central, the HTML Standard and Cloudflare's docs. Browser status for WebMCP is changing week to week (the specification was edited two days before this was written), so recheck before relying on any version number or date.

This file reports facts and trade-offs. Sentences that start with "Inference" are my reasoning, not something a source states. The recommendation at the end is only a recommendation.

## Question

What can a static site offer an AI agent that wants the owner's public details, and what does each option cost? Settled context: the site is Astro as pure static output on Cloudflare Workers static assets with no server code, a Content Security Policy of `default-src 'self'` with no `unsafe-inline`, a deny-all `Permissions-Policy`, zero requests to a third-party origin, 10 KB of client JavaScript per page, and the rule that an agent gets only the public Career Data a human visitor sees.

## Short answer

- **WebMCP is an experiment, not a standard.** It is a Draft Community Group Report, explicitly off the W3C Standards Track. Chrome and Edge run it as an origin trial. Chrome Platform Status lists it as "Proposed" with no shipping milestone. Mozilla's position is positive, WebKit's is opposed. The API surface changed again this month and the Chrome docs and the specification currently disagree on where `registerTool()` lives.
- **WebMCP can technically run on this site** with one small same-origin script, an origin trial token and one change to the `Permissions-Policy` header. It needs no third-party request and no server.
- **WebMCP does not do what "an agent fetches my details" implies.** Its own README lists agents without a browser UI as a non-goal. A tool only exists while a person has the page open in a supporting browser, and at that moment the agent can already read the page. For a read-only site with no forms, a tool would return the same data that is in the HTML.
- **The static options cover every agent that fetches a URL**, at close to zero cost: semantic HTML, `/resume.json`, schema.org JSON-LD, and `llms.txt` with a Markdown copy. None of them has strong documented uptake by agents, and Google says its Search and AI features use none of the special files. They are cheap, so that weak evidence is enough.
- **A remote MCP server is the only option that makes the site show up as a tool source in MCP clients.** It cannot be static: the MCP transport requires an endpoint that accepts POST. It fits the free Workers plan but reverses the "no server" decision.

## WebMCP

### Specification status

- The specification is titled "WebMCP", a "Draft Community Group Report" of the W3C Web Machine Learning Community Group, dated 18 December 2026 when read. It states: "It is not a W3C Standard nor is it on the W3C Standards Track." Editors are from Microsoft and Google. Source: [WebMCP specification](https://webmachinelearning.github.io/webmcp/).
- The repository had commits on 2026-12-16 and 2026-12-18 that renamed and moved API members (`ToolManager`, `Tool.execute()`). Source: [webmachinelearning/webmcp commits](https://github.com/webmachinelearning/webmcp/commits/main), read through the GitHub API.
- The README says the specification is a draft that has changed a lot since first publication on 13 August 2025. Source: [README](https://github.com/webmachinelearning/webmcp/blob/main/README.md).

### The API, and a disagreement between sources

- In the specification as of 18 December 2026, a page registers tools with `window.toolManager.registerTool(tool, options)`. In-page agents list and run tools through `document.modelContext`. Both are `[SecureContext]`. Source: [WebMCP specification](https://webmachinelearning.github.io/webmcp/), [README](https://github.com/webmachinelearning/webmcp/blob/main/README.md).
- A tool is a dictionary with a required `name`, a required `execute` callback, and `naturalLanguageProperties` holding `title`, a required `description`, a required `inputSchema`, a required `outputSchema` and optional `annotations` (`readOnlyHint`, `untrustedContentHint`, `consequentialHint`, `debugging`). The README says only tools with `naturalLanguageProperties` are exposed to the browser's agent. Source: same.
- Chrome's own imperative API page, last updated 26 November 2026, still shows `document.modelContext.registerTool({...})` with `description` and `inputSchema` at the top level. Source: [Chrome for Developers, WebMCP imperative API](https://developer.chrome.com/docs/ai/webmcp/imperative-api).
- Chrome Platform Status explains the gap. The note on the latest origin trial extension (created 2026-12-11) says the team is implementing "a new API surface area alongside lingering support for the 'old' API", that the plan is to ship WebMCP based on the new API before Chrome 166, and that the trial for the old API is extended to 166. It points to [pull request 375](https://github.com/webmachinelearning/webmcp/pull/375) as the record of the changes agreed with Mozilla. Source: [Chrome Platform Status, WebMCP](https://chromestatus.com/feature/5117755740913664), read through its JSON API.
- Earlier versions used `navigator.modelContext`. That name appears in neither the current specification nor the current Chrome docs. The date of that move was reported only by secondary sources and I did not verify it.
- Inference: code written today against either surface is likely to need rewriting at least once before anything ships.

### Declarative API

- Chrome documents a declarative form: `toolname` and `tooldescription` attributes on a `<form>`, with optional `toolparamdescription` on fields and `toolautosubmit`. It is described only for forms. Source: [Chrome for Developers, WebMCP declarative API](https://developer.chrome.com/docs/ai/webmcp/declarative-api), last updated 25 September 2026.
- The README files the declarative API under "Future Exploration" and says the imperative API "is what the specification defines". The specification text has no form attributes. Source: [README](https://github.com/webmachinelearning/webmcp/blob/main/README.md), [declarative API explainer](https://github.com/webmachinelearning/webmcp/blob/main/declarative-api-explainer.md).
- The site has no forms (the Public Contact Channel is a `mailto:` link, and a contact form is ruled out). Inference: the declarative API has nothing to attach to here, so WebMCP on this site means JavaScript.

### Browser and agent support

From the repository's [implementation-status.md](https://github.com/webmachinelearning/webmcp/blob/main/implementation-status.md), [Chrome Platform Status](https://chromestatus.com/feature/5117755740913664) and the vendors' position trackers:

| Browser or agent | State on 2026-12-20 |
| --- | --- |
| Chrome | Origin trial since Chrome 149 (announced 9 June 2026), extended twice, now through Chrome 166. Status "Proposed". No shipping milestone. A local flag exists for development. |
| Edge | Its own origin trial, live in Edge 150. |
| Firefox | Standards position set to positive on 2026-12-16. A Bugzilla entry exists. The status file lists no implementation. |
| Safari | WebKit standards position: oppose, stated 2026-06-03. No implementation listed. |
| Opera | Status file says supported in Opera AI and Neon Chat. |
| Brave | Status file says supported in Leo from Brave 1.102.2, expected 5 January 2027. |
| ChatGPT Desktop | Status file says supported. No detail given. |
| Meta Ray-Ban Display | "Coming soon", off by default. |

- Chrome 166 reaches early stable on 2027-03-17 and Chrome 160 did on 2026-12-09, per the [Chromium release schedule](https://chromiumdash.appspot.com/schedule).
- Mozilla's reason for moving to positive: the planned incorporation of generic tool calling, with a stated reservation about the natural language annotations and prompt injection risk. Source: [mozilla/standards-positions issue 1412](https://github.com/mozilla/standards-positions/issues/1412).
- WebKit's stated objection: a parallel agent-facing tool layer is the wrong fix, and gaps should be closed in HTML and ARIA where users, assistive technology and agents all benefit. Source: [WebKit/standards-positions issue 670](https://github.com/WebKit/standards-positions/issues/670).
- Chrome's docs say Chrome extensions can query and run WebMCP tools from content scripts, and that the demo extensions "are separate from Gemini in Chrome". The docs I read do not say whether Gemini in Chrome itself calls page tools. Source: [Chrome for Developers, WebMCP](https://developer.chrome.com/docs/ai/webmcp), last updated 7 October 2026.
- Lighthouse has an experimental Agentic Browsing category (Chrome 150 or later) that checks WebMCP tool registration, a subset of accessibility audits, layout stability and the presence of `llms.txt`. Source: [Lighthouse agentic browsing scoring](https://developer.chrome.com/docs/lighthouse/agentic-browsing/scoring).

### What WebMCP is for, in its own words

- Goals: human-in-the-loop workflows in a visible page, and reuse of client-side logic as tools.
- Non-goal, verbatim: "The API is not intended for fully autonomous agents where a browser UI is not present, it is meant to be a client-side implementation that can also call server-side APIs. It would not make sense for purely server-side task completion."
- Non-goal: replacing backend integrations such as MCP.
- Tools are registered by page script, so they exist only after a browser has loaded the page. Discovery of tools on a site the user does not have open is an open proposal in a [service workers explainer](https://github.com/webmachinelearning/webmcp/blob/main/docs/service-workers.md), not part of the specification.

Source: [README](https://github.com/webmachinelearning/webmcp/blob/main/README.md).

Inference: WebMCP serves a visitor who is already on the page and asks their browser's assistant about it. It does nothing for an agent that fetches a URL from a server, a chat product's web search, or an MCP client. For those, the page tool is invisible.

### Does it work under this site's constraints?

| Constraint | Result | Basis |
| --- | --- | --- |
| Pure static output, no server | Works | Registration is client-side script. The origin trial token can be a `<meta http-equiv="origin-trial">` tag or an `Origin-Trial` response header, both of which a static site can emit ([Chrome origin trials guide](https://developer.chrome.com/docs/web-platform/origin-trials)). |
| CSP `default-src 'self'`, no `unsafe-inline` | Works | Inference. The specification does not mention Content Security Policy. A script file served from the site's own origin is allowed by `default-src 'self'`, and a same-origin `fetch('/resume.json')` inside `execute` is allowed by the same fallback. An inline script would need a hash, as already decided. |
| Deny-all `Permissions-Policy` | Needs a change | The specification defines a policy-controlled feature named `tools` with default allowlist `'self'`, and documents `Permissions-Policy: tools=()` as the opt-out. If the site's deny-all header lists `tools=()`, registration fails with `NotAllowedError`. The header would need `tools=(self)`. |
| Zero third-party requests | Works, one point unverified | Nothing in the API requires a third-party script. The npm polyfill is not needed for a native agent. I did not verify whether Chrome contacts any server to validate an origin trial token at page load. |
| 10 KB client JavaScript per page | Works | Inference. One `registerTool` call with a schema and a `fetch` is well under 1 KB compressed. Not measured. |
| Near-zero client JavaScript as a principle | Costs the principle | It would be among the only scripts on the site, shipped to every visitor for an audience that can use it only in trial browsers. |
| Public Career Data only | Works | A tool that returns `/resume.json` returns exactly what the site already publishes. |

### What it would cost

- **Build:** one script, feature-detected, registering one read-only tool (for example "get public Career Data") that returns the JSON Resume export. An origin trial registration per origin (production, and any preview origin that should work), a token in `_headers` or the page head, and renewal when the trial is extended. Tokens expire and renewal asks for feedback each time.
- **Quality gates:** the `_headers` unit test must accept `tools=(self)`. The byte budget counts the script. Playwright on stock Chromium cannot exercise a tool call without the development flag, so the realistic gate is "the script loads with no policy violation". Inference.
- **Running cost:** none in money. A recurring maintenance cost while the API keeps moving, with a silent failure mode: an expired token or a renamed method just makes the tool disappear.
- **Security:** the specification's own considerations list prompt injection through tool metadata and output. A read-only tool returning the owner's own public data adds little, since the same text is in the page. Inference.

## Static alternatives

### 1. Semantic HTML (already there)

- Every agent that can fetch a URL reads HTML. The accessibility work already gated in CI (axe at WCAG 2.2 AA, real headings, landmarks) is the same thing WebKit argues agents should rely on, and the same thing Lighthouse's agentic category audits.
- Google's guidance for its AI features: "a page must be indexed and eligible to be shown in Google Search with a snippet", plus ordinary crawlability. Source: [Google Search Central, AI features](https://developers.google.com/search/docs/appearance/ai-features).
- Inference: because the site is static with near-zero JavaScript, a fetch without script execution sees the full content. This is the option with the widest reach and it is already paid for.
- Cost: none beyond what is decided.

### 2. JSON Resume export at `/resume.json`

- Already recommended by the career data standards research and already listed in the content integrity gates. It is the complete public Career Data in one fetch, in a schema with published field names.
- Consumption: I found no first-party documentation from any agent vendor saying it looks for a JSON Resume file. Inference: its value is that an agent told the URL, or following a link to it, gets structured data with no scraping. Advertise it with `<link rel="alternate" type="application/json" href="/resume.json">` in the page head and a line in `llms.txt`.
- Cost: no new build work beyond the export already planned. One more link element.

### 3. schema.org JSON-LD

- Google documents `ProfilePage` with a `Person` as `mainEntity`, as the earlier research recorded. Google also states: "Structured data isn't required for generative AI search, and there's no special schema.org markup you need to add." Source: [Google Search Central, AI features](https://developers.google.com/search/docs/appearance/ai-features).
- OpenAI's crawler documentation describes GPTBot, OAI-SearchBot and ChatGPT-User and says nothing about JSON-LD, JavaScript execution or `llms.txt`. Source: [OpenAI, bots](https://developers.openai.com/api/docs/bots). So no vendor I read documents an AI agent reading JSON-LD as such. An agent that reads raw HTML sees it as text.
- CSP: the HTML Standard defines a script element with a non-script type as a data block, "not processed by the user agent". In "prepare the script element", the step that returns for an unrecognised type comes before the step that asks whether inline behaviour should be blocked by Content Security Policy. Source: [HTML Standard, scripting](https://html.spec.whatwg.org/multipage/scripting.html). Inference: an inline `<script type="application/ld+json">` needs no hash under this site's policy. The browser suite already fails on any policy violation, so this is confirmed or refuted on the first run.
- Cost: a small pure function of Career Data in the build, a few hundred bytes of HTML per page, counted in the page total. A unit test that the JSON-LD parses and matches Career Data.

### 4. `llms.txt` and a Markdown copy

- Status: a proposal by Jeremy Howard, first published 3 September 2024, not a standard. Format: Markdown with a required H1, an optional blockquote summary, and H2 sections of link lists. It also proposes a Markdown version of each page at the same URL with `.md` appended (`index.md` for a directory URL), advertised with `rel="alternate" type="text/markdown"`. Source: [llmstxt.org](https://llmstxt.org/).
- Consumption: llmstxt.org says it expects use at inference time, mainly by coding agents reading documentation. Google states: "You don't need to create new machine readable files, AI text files, markup, or Markdown to appear in Google Search", and that Search does not use them. Chrome's Lighthouse nevertheless audits for its presence. OpenAI's crawler page does not mention it. Sources as above.
- Inference: for a personal site the realistic consumer is an agent a person points at the domain, not a crawler. `llms.txt` is the natural place to say in two lines who the owner is and where `/resume.json` and the Markdown copy live.
- Cloudflare's Markdown for Agents converts HTML to Markdown at the edge on `Accept: text/markdown`, but only on Pro, Business and Enterprise plans. Source: [Cloudflare, Markdown for Agents](https://developers.cloudflare.com/fundamentals/reference/markdown-for-agents/). Inference: a build-time `.md` file gives the same content on the free plan, without content negotiation.
- Cost: two generated text files. A link check already covers the URLs inside them. A test that both are generated from Career Data and contain nothing else keeps the Public Contact Channel rule.

### 5. Remote MCP server on the same Worker

- It cannot be static. The MCP specification revision 2026-07-28 says: "The server MUST provide a single HTTP endpoint path (hereafter referred to as the MCP endpoint) that supports POST", must validate `MCP-Protocol-Version`, `Mcp-Method` and `Mcp-Name` headers against the request body, and must validate `Origin`. Source: [MCP, Streamable HTTP](https://modelcontextprotocol.io/specification/2026-07-28/basic/transports/streamable-http). A file host that answers GET with fixed bytes cannot conform.
- That revision removed protocol-level sessions and the GET stream, so a server can be stateless. Cloudflare's guide builds one with `createMcpHandler` from the Agents SDK: "each request gets a fresh `McpServer` from a factory function, so the server needs no Durable Object or session". Without auth, anyone can connect, which matches public data. Source: [Cloudflare, build a remote MCP server](https://developers.cloudflare.com/agents/guides/remote-mcp-server/).
- A Worker script can sit beside static assets. By default assets are matched first and the Worker runs only when no asset matches, and `run_worker_first` accepts a list of route patterns. Source: [Cloudflare, Worker script routing](https://developers.cloudflare.com/workers/static-assets/routing/worker-script/). Static asset requests stay free and unlimited. Worker invocations on the free plan are capped at 100,000 per day with 10 ms CPU each. Source: [Cloudflare, Workers pricing](https://developers.cloudflare.com/workers/platform/pricing/).
- Discovery: MCP Server Cards (SEP-2127) are Final as an Extensions Track SEP. A card is a static document describing a remote server's endpoint, with `/.well-known/ai-catalog.json` as the domain-level index. Cards deliberately carry no tool list. Source: [SEP-2127](https://modelcontextprotocol.io/seps/2127-mcp-server-cards). A card is only useful with a live endpoint behind it.
- Who consumes it: MCP clients, where a person adds the server URL. I did not survey which chat products accept a custom remote server on which plans.
- Cost: this is the expensive one. It adds server code to a site decided as pure static output (ADR 0003), a runtime dependency on the Agents SDK and the MCP SDK, unit tests for the handler, a smoke check that POSTs to `/mcp`, a public endpoint that accepts arbitrary POST bodies, and exposure to MCP revisions (the transport changed shape in 2026-07-28). Money cost is zero within the free plan. Inference: the free daily cap also becomes something a hostile client can exhaust, though exhausting it would only take the endpoint down, not the static pages.

## Ranking

By reach per unit of cost, for an agent that wants the owner's public details:

| Rank | Option | Who it reaches | Evidence agents use it | Cost |
| --- | --- | --- | --- | --- |
| 1 | Semantic HTML | Anything that fetches a URL | Strong (documented by Google, the basis of WebKit's position) | Already paid |
| 2 | `/resume.json` plus a `rel="alternate"` link | An agent given or following the link | None documented, structurally sound | Already planned |
| 3 | schema.org JSON-LD (`ProfilePage`, `Person`) | Google Search, any raw HTML reader | Documented for Search rich results only | Small build function, some HTML bytes |
| 4 | `llms.txt` plus a Markdown copy | An agent pointed at the domain | Weak. Google says it ignores it. Lighthouse audits it | Two generated files |
| 5 | WebMCP tool | A visitor's in-browser assistant, in trial browsers | Vendor claims only, API unstable | One script, a trial token to renew, a header change |
| 6 | Remote MCP server | MCP clients where someone adds the URL | Protocol is real and widely implemented | Server code, reverses a decision |

## Recommendation

1. **Ship the static set in version 1:** JSON-LD `ProfilePage` with `Person`, `/resume.json` advertised by a `rel="alternate"` link, and an `llms.txt` plus a Markdown copy of the main page, all generated from Career Data by the same build. Together they cost a few small pure functions and no JavaScript, and they serve every agent that exists today, including the ones WebMCP explicitly does not.
2. **Do not ship WebMCP in version 1.** It is an origin trial with an API that changed this month, opposed by one engine, and its design excludes the server-side agents most likely to look someone up. On a read-only page it would return what the page already says.
3. **Revisit WebMCP on a concrete trigger:** an Intent to Ship for the new API in Chrome (the stated plan is before Chrome 166, which reaches stable in March 2027). At that point it is a progressive enhancement of under 1 KB that needs no token: one feature-detected, read-only tool that returns `/resume.json`, plus `tools=(self)` in the `Permissions-Policy`. Keeping `/resume.json` as the single source means the tool is a thin wrapper and nothing has to be redesigned.
4. **Treat a remote MCP server as a separate decision for the owner.** It is the only route to the site appearing as a tool source in MCP clients, and the only one that is not static. If it is wanted, it needs an ADR amending the static output decision, and it should serve the same `/resume.json` content through one or two read-only tools.

## Not verified

- Whether Gemini in Chrome calls WebMCP tools registered by a page. Chrome's docs describe extensions and say the demo extensions are separate from Gemini in Chrome.
- The claims in `implementation-status.md` for Opera, Brave and ChatGPT Desktop. I read the status file, not each vendor's own documentation.
- When `navigator.modelContext` was replaced, and whether Chrome's current origin trial build still accepts it.
- Whether Chrome makes any network request to validate an origin trial token. The origin trials guide does not say.
- Whether the site's deny-all `Permissions-Policy` will name `tools`. The header's exact contents are not written yet.
- That an inline JSON-LD data block passes the site's CSP in practice. The HTML Standard's algorithm order says it should. The browser suite will confirm it.
- The compressed size of a WebMCP registration script. It was estimated, not measured.
- Which chat products accept a user-added remote MCP server, and on which plans.
- Whether any AI agent reads JSON-LD, JSON Resume or `llms.txt` by default. I found no first-party statement that one does, and one first-party statement (Google) that its Search features do not use special files.
- Several pages were read through a fetch tool that summarises. Quotations from the WebMCP README, the MCP transport page, SEP-2127 and Google's AI features page were checked against the page text. Other quotations were not checked a second time.
