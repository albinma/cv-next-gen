# What a Figma to code workflow through the Figma MCP supports

Research for issue #6. Sources read on 2026-12-18. Every claim links to the Figma page it came from. Figma states that rate limits can change at any time, so re-check the numbers before a decision that depends on them.

This file reports facts and trade-offs. The recommendation at the end is a recommendation only. The decision belongs to a later ticket with the owner.

## Short answer

The Figma MCP server supports a real round trip. Agents can read a design into code context (layout, variables, components, screenshots, Code Connect snippets) and can write native Figma content (frames, components, variants, variables, auto layout) back into a file. Nothing in the tooling keeps the two sides in sync automatically, and Figma's docs do not name either side as the source of truth for tokens. The team has to pick one.

Almost everything that matters for this project is gated by plan. On the free Starter plan the MCP server is effectively a trial (20 tool calls per month), agents cannot write to the canvas, and there are no variable modes, no library publishing, no Dev Mode and no Code Connect. The realistic minimum is one Full seat on the Professional plan (16 USD per month).

A file shared as "anyone with the link can view" exposes the whole file, and by default lets viewers copy, duplicate and export it. Turning that off needs a paid plan.

## 1. The server and how agents connect

- There are two servers. The remote server is hosted by Figma at `https://mcp.figma.com/mcp`, is the recommended option and has the broadest feature set. The desktop server runs through the Figma desktop app and needs a Dev or Full seat on a paid plan. ([Introduction](https://developers.figma.com/docs/figma-mcp-server/))
- Writing to the canvas is remote server only. ([Introduction](https://developers.figma.com/docs/figma-mcp-server/), [Write to canvas](https://developers.figma.com/docs/figma-mcp-server/write-to-canvas/))
- Claude Code is a supported client for the remote server and for write to canvas. Setup is `claude plugin install figma@claude-plugins-official`, or `claude mcp add --transport http figma https://mcp.figma.com/mcp`. Sign in happens in the browser with a Figma account. ([Remote server setup](https://developers.figma.com/docs/figma-mcp-server/remote-server-installation/))
- The server acts as the signed in user: "You can only use the MCP server with Figma files you already have access to." ([Rate limits and access](https://developers.figma.com/docs/figma-mcp-server/rate-limits-access/))
- Skills are instruction packages that tell an agent which tools to call and in what order. They add no capability of their own. ([Introduction](https://developers.figma.com/docs/figma-mcp-server/))

## 2. Reading a design into code

Tools, from [Tools and prompts](https://developers.figma.com/docs/figma-mcp-server/tools-and-prompts/):

| Tool | What it returns |
|---|---|
| `get_design_context` | Design context and reference code for a layer or selection. The primary design to code tool. |
| `get_variable_defs` | The variables and styles used in a selection (colours, spacing, typography). |
| `get_metadata` | A lightweight XML outline of a selection. |
| `get_screenshot` | A screenshot of a selection. |
| `search_design_system` | Components, variables and styles found in libraries. Remote only. |
| `get_libraries` | Subscribed and available libraries. Remote only. |
| `get_code_connect_map` | Code Connect mappings for selected instances. |
| `get_comments` | Comment threads on a file. Remote only. |
| `download_assets` | PNG, JPG, SVG and PDF exports, up to 20 nodes per call. Remote only. |

Facts that shape the workflow:

- `get_variable_defs` is scoped to a selection. The tools page does not list a tool that dumps every variable in a file in one call. An agent can inspect a file programmatically through `use_figma`, which runs against the Plugin API. ([Tools and prompts](https://developers.figma.com/docs/figma-mcp-server/tools-and-prompts/), [Write to canvas](https://developers.figma.com/docs/figma-mcp-server/write-to-canvas/))
- Each tool call returns at most 48,000 UTF-8 bytes, so large frames have to be read in parts. ([Write to canvas](https://developers.figma.com/docs/figma-mcp-server/write-to-canvas/))
- Figma's guidance for good output: make repeated elements components, use variables for spacing, colour, radius and typography, give layers semantic names, use auto layout, and annotate behaviour that the canvas cannot show. Figma calls Code Connect "the most effective way to get your agent to reuse your real components". ([Structure your Figma file](https://developers.figma.com/docs/figma-mcp-server/structure-figma-file/))
- A variable can carry up to three code syntaxes (Web, Android, iOS), which is how a Figma variable is given the name of its token in code. ([Create and manage variables and collections](https://help.figma.com/hc/en-us/articles/15145852043927-Create-and-manage-variables-and-collections))
- `create_design_system_rules` is an MCP prompt that produces a rules file so generated code fits the codebase. ([Tools and prompts](https://developers.figma.com/docs/figma-mcp-server/tools-and-prompts/))

## 3. Writing into Figma

There are two different write paths, with different results.

**Write to canvas (`use_figma`).** The agent builds "frames, components, variants, variables, and auto layout" in a real file through the Plugin API, using the file's existing components and variables. It can convert raw values to variables and rebind the surrounding components. ([Write to canvas](https://developers.figma.com/docs/figma-mcp-server/write-to-canvas/))

- Requires the remote server, edit access to the file, and a Professional, Education, Organization or Enterprise plan. Starter is not listed. ([Write to canvas](https://developers.figma.com/docs/figma-mcp-server/write-to-canvas/), [Guide to the Figma MCP server](https://help.figma.com/hc/en-us/articles/32132100833559-Guide-to-the-Figma-MCP-server))
- Editing Design files outside drafts requires a Full seat. ([Guide to the Figma MCP server](https://help.figma.com/hc/en-us/articles/32132100833559-Guide-to-the-Figma-MCP-server))
- Limits: it cannot add images by itself (`upload_assets` or `generate_image` do that), fonts installed only on the local machine are unavailable (they must be uploaded to the Figma account), and components must be published by hand before Code Connect mappings can be completed. Figma says "Output may need manual review and cleanup." ([Write to canvas](https://developers.figma.com/docs/figma-mcp-server/write-to-canvas/))
- Figma's own caution is to test on a duplicate or draft file and keep a backup. `save_file_version` can save a named version before a risky change. ([Write to canvas](https://developers.figma.com/docs/figma-mcp-server/write-to-canvas/), [Tools and prompts](https://developers.figma.com/docs/figma-mcp-server/tools-and-prompts/))

**Code to canvas (`generate_figma_design`, `html_to_figma`).** Captures a running UI, or HTML, as design layers. ([Code to canvas](https://developers.figma.com/docs/figma-mcp-server/code-to-canvas/))

- Available on all plans including Starter, with Claude Code among the supported clients.
- The result is "flat layers, without a connection to your libraries". It creates no components and no variables. If the target file already has a library with variables, matching colour, number and string variables are bound automatically.
- This is a snapshot path, useful for getting an existing page onto the canvas for review. It is not a way to build a design system.

## 4. Variables and design tokens

- Variables exist on all plans. Extra modes (the columns that hold, for example, light and dark values) need a paid or Education plan. ([Create and manage variables and collections](https://help.figma.com/hc/en-us/articles/15145852043927-Create-and-manage-variables-and-collections), [Modes for variables](https://help.figma.com/hc/en-us/articles/15343816063383-Modes-for-variables))
- Mode limits per collection: 10 on Professional, 20 on Organization, unlimited with extended collections on Enterprise. ([Figma plans and features](https://help.figma.com/hc/en-us/articles/360040328273-Figma-plans-and-features))
- A collection holds up to 5,000 variables. ([Create and manage variables and collections](https://help.figma.com/hc/en-us/articles/15145852043927-Create-and-manage-variables-and-collections))
- Publishing variables in a library needs a paid plan. ([Guide to variables in Figma](https://help.figma.com/hc/en-us/articles/15339657135383-Guide-to-variables-in-Figma))
- Figma imports and exports variable modes as JSON in the Design Tokens Community Group (DTCG) format, from the Variables view: export one mode or all modes of a collection, and import a file into a new or existing mode. ([Modes for variables](https://help.figma.com/hc/en-us/articles/15343816063383-Modes-for-variables)). This was read through a search summary of that article, not the full page, and the page sits under the paid plan mode feature. Whether Starter can use it was not verified.
- The Variables REST API (read and write) is Enterprise only and needs a Full seat in an Enterprise organisation. It is not an option for this project. ([Variables REST API](https://developers.figma.com/docs/rest-api/variables/))

**Which direction is the source of truth.** Figma's MCP docs do not say. Both directions are technically supported for tokens:

| Direction | How it works | Trade-offs |
|---|---|---|
| Figma is the source | The owner or an agent edits variables in Figma. An agent reads them (`get_variable_defs`, `use_figma` inspection, or a DTCG JSON export) and regenerates the token file in the repo. | Matches "the owner sets creative direction in Figma". Token changes are not reviewed in a pull request until they are ported. The port is a model driven step unless it uses the DTCG export, which is a manual click in the Figma UI. Every agent read spends rate limit. |
| Code is the source | Tokens live in the repo as a file (DTCG JSON is the natural format). An agent pushes them into Figma variables with `use_figma`, or the owner imports the JSON. | Tokens are versioned and reviewed in pull requests, and the site build never depends on Figma or a model. The Figma file can drift if someone edits variables there by hand. Needs a paid plan for agent writes and for modes. |

No tool keeps the two in sync continuously. Either direction is a deliberate, repeated step.

## 5. Components, variants and Code Connect

- Agents can create components and variants with `use_figma`. ([Write to canvas](https://developers.figma.com/docs/figma-mcp-server/write-to-canvas/))
- Code Connect links a Figma component to its code component. When a frame contains connected components, the MCP server wraps each one in a `CodeConnectSnippet` marker carrying the design properties, import statement, a usage snippet and any custom instructions. ([Code Connect integration](https://developers.figma.com/docs/figma-mcp-server/code-connect-integration/))
- Code Connect needs a Professional, Education, Organization, Government or Enterprise plan and a Full or Dev seat. It is not on Starter. ([Code Connect](https://help.figma.com/hc/en-us/articles/23920389749655-Code-Connect))
- Two ways to author it. The Code Connect UI runs inside Figma, links published library components, works with any language, and takes per component instructions for MCP, but its snippets are basic. The Code Connect CLI keeps template files in the repo with exact prop mappings. CLI connections show in the UI but can only be edited through the CLI. ([Code Connect](https://help.figma.com/hc/en-us/articles/23920389749655-Code-Connect), [Code Connect integration](https://developers.figma.com/docs/figma-mcp-server/code-connect-integration/))
- On Professional, only one library and one framework are active at a time, and the MCP server returns connections only for those. That is enough for a single site with a single framework. ([Code Connect](https://help.figma.com/hc/en-us/articles/23920389749655-Code-Connect))
- Agents can write mappings with `add_code_connect_map`, which does not count toward rate limits. ([Tools and prompts](https://developers.figma.com/docs/figma-mcp-server/tools-and-prompts/), [Rate limits and access](https://developers.figma.com/docs/figma-mcp-server/rate-limits-access/))
- For components, code is the natural owner of behaviour and the Figma component is its visual specification. Code Connect is a pointer from one to the other, not a sync.

## 6. What the plan limits

Prices are per seat per month in USD, from the [pricing page](https://www.figma.com/pricing/). The feature rows on that page did not extract cleanly, so each row below is taken from the help centre or developer docs instead.

| Capability | Starter (free) | Professional, Full seat (16 USD) | Source |
|---|---|---|---|
| MCP tool calls | 20 per month | 5,000 per day | [Rate limits and access](https://developers.figma.com/docs/figma-mcp-server/rate-limits-access/) |
| MCP read tools | Yes, within the limit | Yes | [Guide to the Figma MCP server](https://help.figma.com/hc/en-us/articles/32132100833559-Guide-to-the-Figma-MCP-server) |
| Write to canvas (`use_figma`) | No | Yes | [Write to canvas](https://developers.figma.com/docs/figma-mcp-server/write-to-canvas/) |
| Code to canvas (flat capture) | Yes | Yes | [Code to canvas](https://developers.figma.com/docs/figma-mcp-server/code-to-canvas/) |
| Variables | Yes | Yes | [Create and manage variables and collections](https://help.figma.com/hc/en-us/articles/15145852043927-Create-and-manage-variables-and-collections) |
| Variable modes | No extra modes | 10 per collection | [Figma plans and features](https://help.figma.com/hc/en-us/articles/360040328273-Figma-plans-and-features) |
| Team libraries and publishing | No | Yes | [Figma plans and features](https://help.figma.com/hc/en-us/articles/360040328273-Figma-plans-and-features) |
| Dev Mode | No | Yes | [Guide to Dev Mode](https://help.figma.com/hc/en-us/articles/15023124644247-Guide-to-Dev-Mode) |
| Code Connect | No | Yes, one library and one framework | [Code Connect](https://help.figma.com/hc/en-us/articles/23920389749655-Code-Connect) |
| Files in a team | One team, one folder, 3 files, plus unlimited drafts | Unlimited folders | [Figma plans and features](https://help.figma.com/hc/en-us/articles/360040328273-Figma-plans-and-features), [pricing](https://www.figma.com/pricing/) |
| Version history | 30 days | Unlimited | [Figma plans and features](https://help.figma.com/hc/en-us/articles/360040328273-Figma-plans-and-features) |
| Restrict viewer copy and export | No | Yes | [Restrict copying and sharing on files](https://help.figma.com/hc/en-us/articles/360040045574-Restrict-copying-and-sharing-on-files) |
| Password on a share link | No | Yes | [Share files and prototypes](https://help.figma.com/hc/en-us/articles/360040531773-Share-files-and-prototypes) |
| Branching | No | No (Organization and Enterprise) | [Figma plans and features](https://help.figma.com/hc/en-us/articles/360040328273-Figma-plans-and-features) |
| Variables REST API | No | No (Enterprise) | [Variables REST API](https://developers.figma.com/docs/rest-api/variables/) |

Other rate limit facts, all from [Rate limits and access](https://developers.figma.com/docs/figma-mcp-server/rate-limits-access/):

- A Dev seat on Professional (12 USD) gets 200 calls per day. View and Collab seats get 20 per month on every plan.
- Exempt from the limit: `add_code_connect_map`, `create_new_file`, `generate_figma_design`, `send_feedback`, `whoami`. The page describes the exemption as covering tools that write to Figma files, but the list it gives does not include `use_figma`. Whether `use_figma` calls count was not verified.
- `generate_image` and `generate_vector_illustration` spend Figma AI credits instead (3,000 per month on a Professional Full seat, per the [pricing page](https://www.figma.com/pricing/)).
- No per minute limit is documented.
- `whoami` reports the signed in account's plans and seats, which is the way to confirm what the owner's account can do.

Not verified: whether write to canvas will stay included in the seat price. The pages read give no pricing for it beyond plan eligibility.

## 7. Making the file public, and what that exposes

There are two ways to make a design file public.

**A view link.** In Share, set who has access to "anyone" with view permission and copy the link. "Anyone, even those outside your organization, will be able to access this file." ([Share files and prototypes](https://help.figma.com/hc/en-us/articles/360040531773-Share-files-and-prototypes))

- The link is to the live file. Visitors see the current state, including work in progress, and every page in it. The help pages read do not describe any way to hide individual pages from a view link, so treat the whole file as public. (Not stated outright by Figma. Verify in the product.)
- View access allows "read only" actions such as inspecting properties, following and commenting. ([Guide to sharing and permissions](https://help.figma.com/hc/en-us/articles/1500007609322-Guide-to-sharing-and-permissions)). Existing comment threads should be assumed visible to visitors.
- "By default, anyone with can view access to a file can copy, share, and export the file and its contents." With the setting turned off, viewers cannot copy frames, layers or text, duplicate the file, export assets or save a local copy. Turning it off needs a paid plan. On Starter, a public file can be copied wholesale. ([Restrict copying and sharing on files](https://help.figma.com/hc/en-us/articles/360040045574-Restrict-copying-and-sharing-on-files))
- Even with copying off, everything remains readable on screen: layer names, text content, component and variable names and values.
- Password protection is a paid plan feature. Link expiry is Enterprise only. ([Share files and prototypes](https://help.figma.com/hc/en-us/articles/360040531773-Share-files-and-prototypes))
- Visitors arriving through a public link are not recorded in the file's view history. ([See viewer history for your files](https://help.figma.com/hc/en-us/articles/29638316371479-See-viewer-history-for-your-files)). This was read from a search summary, not the full page.
- A public file can be embedded in a web page. A visitor who is not logged in is prompted to log in before interacting with the embed. ([Embed files and prototypes](https://help.figma.com/hc/en-us/articles/360039827134-Embed-files-and-prototypes-with-Figma-Live-Embeds)). Also read from a search summary.
- Not verified: whether a visitor with no Figma account can open a plain view link without signing in, and whether such a visitor can comment. No help page read answers this directly. Test in a private browser window before relying on it.

**Figma Community.** Publishing adds "a snapshot of that file to the Community". It is available on every plan including Starter. ([Publish files to the Figma Community](https://help.figma.com/hc/en-us/articles/360040035974-Publish-files-to-the-Figma-Community))

- Anyone can duplicate it, and a duplicate comes "without any updates, version history or comments".
- Free Community files are licensed CC BY 4.0, so others may reuse the work with attribution. ([Duplicate Community files](https://help.figma.com/hc/en-us/articles/360038510873-Duplicate-Community-files), read from a search summary.)
- It is a snapshot, not the live file. Updates are published deliberately, and the working file can stay private.
- It can be unpublished later, but existing duplicates remain. ([Remove or unpublish Community files](https://help.figma.com/hc/en-us/articles/1500007575382-Remove-or-unpublish-Community-files), linked from the publishing article and not read in full.)

**Privacy consequence for this repo.** Whichever route is used, the public file must hold only what the public site already shows. Tailored Resume or Cover Letter layouts filled with real data, Private Contact Details and anything else that counts as Private Material must never be placed in it, including in comments, hidden layers and old pages. Whether a view link visitor can browse the file's version history was not verified, so do not rely on old versions being private.

## 8. Recommendation (not a decision)

1. **Plan.** Budget for one Professional Full seat. Starter cannot support the stated workflow: agents cannot write, 20 calls a month is not enough to read a design system, and there are no modes for light and dark. This conflicts mildly with "running cost stays near zero" (16 USD per month), so it needs the owner's call. A cheaper variant is to pay only during the design and build phase and drop to Starter afterwards, accepting the loss of modes editing, Code Connect and copy protection. What happens to existing modes and settings on downgrade was not researched.
2. **Tokens: code is the source of truth.** Keep tokens in the repo in DTCG JSON, reviewed in pull requests, and have agents push them into Figma variables. This fits the map's constraints that rendering is a pure function and that changes are reviewed in pull requests, and it keeps the site build independent of Figma, of rate limits and of the plan. The owner still makes taste calls in Figma. An agent then ports an approved change back into the token file as a pull request.
3. **Components: code owns behaviour, Figma holds the visual specification.** Use Code Connect (UI first, since one library and one framework is all this site needs) so agents reuse real components when reading designs.
4. **Public file.** Decide between a live view link (always current, shows work in progress, copy protection needs the paid plan) and a Community snapshot (stable, deliberately published, explicitly reusable under CC BY 4.0). A reasonable shape is a private working file plus a public showcase file or Community snapshot.
5. **Before deciding, verify in the product:** the account's current plan and seat (`whoami`), whether logged out visitors can open a view link, whether `use_figma` calls count toward the daily limit, and whether DTCG import and export is available on the chosen plan.
