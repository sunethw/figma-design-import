# Figma Design Import Plugin

Convert websites into editable Figma designs with intelligent component detection, auto-layout, and variants.

## 🎯 Features

### ✅ Implemented
- **Chrome Extension Capture**: Captures live websites with pixel-perfect layout data
- **SVG & Image Support**: Imports SVG icons and raster images (Base64)
- **Intelligent Component Detection**: Automatically identifies repeating UI patterns
- **Figma Variants**: Groups stylistic variations into Component Sets
- **Content Overrides**: Applies unique text and images to component instances
- **Library Organization**: Organizes master components on a dedicated Library page
- **Tree-Relative Positioning**: Ensures pixel-perfect alignment even with pruned DOM elements
- **Auto-Layout Recreation**: Converts CSS Flexbox to Figma Auto Layout

### 🔧 Known Issues
- **Duplicate Component Instances**: Some component instances may appear duplicated in the layers panel
  - **Workaround**: The layout is visually correct; duplicates can be manually cleaned up in Figma
  - **Status**: Under investigation

## 📦 Installation

### Prerequisites
- Node.js 18+
- Chrome Browser
- Figma Desktop App

### Setup
```bash
# Clone the repository
git clone https://github.com/sunethwilliam/figma-design-import.git
cd figma-design-import

# Install dependencies
npm install

# Build the project
npm run build
```

### Load Chrome Extension
1. Open Chrome and navigate to `chrome://extensions/`
2. Enable "Developer mode"
3. Click "Load unpacked"
4. Select the `chrome-extension` folder

### Install Figma Plugin
1. Open Figma Desktop
2. Go to Plugins → Development → Import plugin from manifest
3. Select `figma-plugin/manifest.json`

## 🚀 Usage

### Step 1: Capture Website
1. Navigate to the website you want to import in Chrome
2. Click the "Figma Import" extension icon
3. Click "Capture Page"
4. The JSON data will be copied to your clipboard

### Step 2: Import to Figma
1. Open Figma and create a new file
2. Run the "HTML to Figma" plugin (Plugins → Development → HTML to Figma)
3. Paste the captured JSON
4. Click "Import"

### Step 3: Review
- **❖ Design Page**: Your imported website layout
- **❖ Library Page**: Auto-generated component library

## 🏗️ Architecture

### Chrome Extension (`chrome-extension/`)
- **`content.ts`**: Captures DOM structure, computed styles, and bounding boxes
- **`background.ts`**: Manages extension lifecycle
- **Output**: JSON representation of the page

### Figma Plugin (`figma-plugin/`)
- **`code.ts`**: Main plugin logic
  - Phase 1: Master Pre-Binding (creates component shells)
  - Phase 2: Populate Masters (fills component definitions)
  - Phase 3: Import Design (creates instances and frames)
- **`component-detection.js`**: Identifies repeating patterns
- **`ui.html`/`ui.ts`**: Plugin interface

### Key Concepts
- **ParsedNode**: Represents a DOM element with styles and bounds
- **ComponentGroup**: A collection of similar elements grouped as a component
- **Variant**: A stylistic variation within a ComponentGroup
- **Tree-Relative Positioning**: Uses `parentGlobalBounds` to ensure children are positioned relative to their parent's absolute coordinates

## 📖 Development

### Build Commands
```bash
# Build everything
npm run build

# Build plugin only
npm run build:plugin

# Build extension only
npm run build:extension

# Watch mode (auto-rebuild on changes)
npm run watch
```

### File Structure
```
figma-design-import/
├── chrome-extension/       # Chrome extension source
│   ├── content.ts         # Page capture logic
│   ├── background.ts      # Extension background script
│   └── manifest.json      # Extension manifest
├── figma-plugin/          # Figma plugin source
│   ├── code.ts           # Main plugin code
│   ├── ui.ts             # Plugin UI logic
│   └── manifest.json     # Plugin manifest
├── docs/                 # Documentation
└── package.json
```

## 🐛 Debugging

### Figma Plugin Console
1. Open Figma Desktop
2. Go to Plugins → Development → Open Console
3. Run the plugin and check logs prefixed with `[PLUGIN]`

### Chrome Extension Console
1. Open the website you're capturing
2. Right-click → Inspect → Console tab
3. Capture the page and check logs

## 🔄 Git Workflow

### Current Branch
- `feature/identify-variants`: Intelligent component detection with variants

### Commits
- `bb17f78`: Fix: prevent 'Cannot move node' error by disallowing nested master components
- `d17136a`: Feat: implement intelligent component detection engine
- `909d2c1`: Feat: stabilize layout with pixel-perfect positioning

## 📝 Known Limitations

1. **Component Duplicates**: Under some conditions, component instances may be created multiple times
   - Root cause: Under investigation
   - Impact: Visual layout is correct, but layers panel shows duplicates
   - Workaround: Manually clean up duplicates in Figma

2. **Font Loading**: Some custom fonts may fail to load
   - Fallback: Uses Roboto Regular

3. **Complex CSS**: Advanced CSS features (transforms, filters) may not be fully supported

## 🤝 Contributing

This is a personal project. For issues or suggestions, please create an issue in the repository.

## 📄 License

MIT

---

**Last Updated**: January 21, 2026  
**Version**: 0.1.0  
**Author**: Suneth Wijayasiri
