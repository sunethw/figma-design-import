# Figma Design Import

Convert any website into fully editable Figma designs with autolayout, components, and variants.

## Features

- 🎨 **Autolayout Generation** - Automatically converts CSS Flexbox and Grid to Figma autolayout
- 🧩 **Component Detection** - Intelligently identifies and creates reusable components
- 🎭 **Variant Creation** - Generates variants for interactive states (hover, active, focus)
- 📐 **Accurate Styling** - Preserves colors, typography, spacing, and effects
- 🖼️ **Asset Import** - Imports images and SVGs

## Project Structure

```
figma-design-import/
├── figma-plugin/          # Figma plugin code
│   ├── manifest.json
│   ├── code.ts
│   ├── ui.html
│   └── ...
├── chrome-extension/      # Chrome extension code
│   ├── manifest.json
│   ├── content.js
│   ├── popup/
│   └── ...
├── shared/               # Shared types and utilities
│   ├── types.ts
│   └── constants.ts
└── package.json
```

## Development Setup

### Prerequisites

- [Node.js](https://nodejs.org/) (v18 or higher)
- [Figma Desktop App](https://www.figma.com/downloads/)
- [Chrome Browser](https://www.google.com/chrome/)

### Installation

1. Clone the repository:
   ```bash
   git clone <repository-url>
   cd figma-design-import
   ```

2. Install dependencies:
   ```bash
   npm install
   ```

3. Build the project:
   ```bash
   npm run build
   ```

4. Or watch for changes during development:
   ```bash
   npm run watch
   ```

## Loading the Figma Plugin

1. Open Figma Desktop App
2. Go to **Plugins** → **Development** → **Import plugin from manifest**
3. Navigate to `figma-design-import/figma-plugin/manifest.json`
4. The plugin will appear in your **Development** section

## Loading the Chrome Extension

1. Open Chrome and go to `chrome://extensions/`
2. Enable **Developer mode** (top right toggle)
3. Click **Load unpacked**
4. Select the `figma-design-import/dist/chrome-extension` folder
5. The extension icon will appear in your toolbar

## Usage

### Method 1: Using Chrome Extension (Recommended)

1. Navigate to any website you want to import
2. Click the extension icon
3. Click "Capture Page"
4. Copy the generated JSON
5. Open Figma and run the plugin
6. Paste the JSON and click "Import"

### Method 2: Manual HTML/CSS

1. Copy the HTML and CSS from any webpage
2. Open Figma and run the plugin
3. Paste the HTML in the plugin UI
4. Click "Import"

## Configuration Options

- **Enable Autolayout**: Automatically apply autolayout to flex/grid containers
- **Detect Components**: Find repeating patterns and create components
- **Generate Variants**: Create variants for interactive states
- **Component Threshold**: Minimum similar elements to create a component (default: 3)
- **Skip Hidden Elements**: Ignore elements with `display: none` or `visibility: hidden`

## Development

### Build Commands

- `npm run build` - Build both plugin and extension
- `npm run build:plugin` - Build only the Figma plugin
- `npm run build:extension` - Build only the Chrome extension
- `npm run watch` - Watch both for changes
- `npm run clean` - Clean build artifacts

### Project Status

🚧 **Currently in development** - MVP in progress

See [task.md](/.gemini/antigravity/brain/a8159b79-d0b0-4c7f-954f-4698cbd34d68/task.md) for current progress.

## Technical Details

### How It Works

1. **Capture**: Chrome extension traverses the DOM and extracts computed styles
2. **Parse**: Data is structured into a tree representation
3. **Generate**: Figma plugin creates corresponding Figma nodes
4. **Autolayout**: Flexbox/Grid layouts are converted to Figma autolayout
5. **Components**: Repeating patterns are identified and componentized

### Architecture

```mermaid
graph LR
    A[Website] --> B[Chrome Extension]
    B --> C[DOM Parser]
    C --> D[JSON Data]
    D --> E[Figma Plugin]
    E --> F[Node Generator]
    F --> G[Autolayout Engine]
    G --> H[Component Creator]
    H --> I[Figma Design]
```

## Limitations

- Some CSS effects cannot be perfectly replicated in Figma
- Web fonts must be installed in Figma or will fall back to defaults
- Dynamic JavaScript content may need manual adjustment
- Very large pages (1000+ elements) may take time to process

## Contributing

Contributions are welcome! Please feel free to submit issues and pull requests.

## License

MIT License - See LICENSE file for details

## Roadmap

- [x] Project setup
- [ ] Basic HTML parsing
- [ ] Figma node generation
- [ ] Autolayout engine
- [ ] Component detection
- [ ] Chrome extension
- [ ] Variant generation
- [ ] CSS Grid support
- [ ] Public release

---

**Note**: This tool is not affiliated with Figma Inc. It's an independent project to help designers work more efficiently.
