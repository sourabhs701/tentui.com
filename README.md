<div align="center">
  <br />
  <a href="https://tentui.com">
    <img src="https://cdn.tentui.com/brand/LogoType.svg" alt="TentUI" width="204" />
  </a>
  <p>
    <strong>Hand-crafted React components and landing-page blocks.</strong>
    <br />
    <sub>Built for shadcn, designed for products that should feel as good as they look.</sub>
  </p>

  <p>
    <a href="https://github.com/sourabhs701/tentui.com/stargazers"><img src="https://img.shields.io/github/stars/sourabhs701/tentui.com?style=flat&amp;color=3b82f6" alt="GitHub stars" /></a>
    <a href="https://tentui.com"><img src="https://img.shields.io/badge/website-tentui.com-3b82f6" alt="TentUI website" /></a>
    <a href="https://tentui.com/license"><img src="https://img.shields.io/badge/license-TentUI-18181b" alt="TentUI License" /></a>
  </p>

  <p>
    <a href="https://tentui.com/docs">Documentation</a>
    ·
    <a href="https://tentui.com/components">Components</a>
    ·
    <a href="https://tentui.com/blocks">Blocks</a>
    ·
    <a href="https://tentui.com/blog">Blog</a>
  </p>
  <br />
</div>

<div align="center">
  <a href="https://tentui.com">
    <img src="https://cdn.tentui.com/og-image.png" alt="TentUI component showcase" width="1000" />
  </a>
</div>

<br />

## Why TentUI?

TentUI is a **free and source-available** registry of **49 interactive React components** and **15 production-ready blocks** across 8 categories (hero, pricing, FAQ, testimonials, CTA, footer, legal, and 404), built for [shadcn/ui](https://ui.shadcn.com/) and Tailwind CSS.

Instead of adding a locked-down component runtime, the shadcn CLI copies the source straight into your codebase so you own and customize every interaction, animation, and style.

## Features

- **49 components & 15 blocks** — interactive buttons, inputs, pickers, overlays, charts, AI states, text effects, and full landing-page sections
- **Source-available copy-paste** — installed directly into your project via the shadcn CLI with no TentUI runtime package
- **Accessible & tactile** — keyboard navigation, reduced-motion support, and optional haptic/sound polish
- **AI-ready** — works with the shadcn MCP server and exposes [`/llms.txt`](https://tentui.com/llms.txt) and `.mdx` docs for every item

## Installation

Add the `@tentui` registry to your project's `components.json`:

```json
{
  "registries": {
    "@tentui": "https://tentui.com/r/{name}.json"
  }
}
```

Then install any component or block with the shadcn CLI:

```bash
# Install a component
npx shadcn@latest add @tentui/stateful-button

# Install a block
npx shadcn@latest add @tentui/hero-01
```

You can also install directly from the item URL without editing `components.json`:

```bash
npx shadcn@latest add https://tentui.com/r/stateful-button.json
```

See the [installation guide](https://tentui.com/docs/installation) for prerequisites and manual copy-paste instructions.

### MCP setup

Connect TentUI to Claude Code, Cursor, or any MCP-compatible editor with the shadcn MCP server:

```bash
npx shadcn@latest mcp init
```

Once `@tentui` is in your `components.json`, your assistant can search the registry and install components directly from natural-language prompts. See the [MCP guide](https://tentui.com/docs/mcp) for details.

## Local development

Prerequisites: Node.js 20+ and `pnpm` (`pnpm@11.8.0`).

1. Install workspace dependencies:

   ```bash
   pnpm install
   ```

2. Configure environment variables in `packages/env/.env` (or pass `SKIP_ENV_VALIDATION=1` when running the web app without analytics/backend credentials):

   ```env
   NEXT_PUBLIC_OPENPANEL_CLIENT_ID=<uuid>
   NEXT_PUBLIC_SERVER_URL=http://localhost:3000
   ```

3. Start the web app on [http://localhost:3001](http://localhost:3001):

   ```bash
   pnpm dev:web
   ```

4. Useful workspace commands:

   ```bash
   pnpm registry:build     # Rebuild registry manifests and public/r/*.json
   pnpm registry:validate  # Validate generated registry artifacts
   pnpm check-types        # Run TypeScript checks across packages
   pnpm check              # Run Biome formatting and lint checks
   ```

## Sponsors

TentUI is supported by these sponsors:

**[Become a sponsor](https://tentui.com/sponsor)** — reach developers building React and shadcn/ui products.

## Contributing

We'd love your help! Check the [open issues](https://github.com/sourabhs701/tentui.com/issues) and read the [contribution guide](https://github.com/sourabhs701/tentui.com/blob/main/CONTRIBUTING.md) first.

## Contributors

<a href="https://github.com/sourabhs701/tentui.com/graphs/contributors">
  <img src="https://contrib.rocks/image?repo=sourabhs701/tentui.com" />
</a>

## Maintainer

**[Sourabh Soni](https://x.com/srbcode)** — creator & lead maintainer
