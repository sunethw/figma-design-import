# Known Issues & Troubleshooting

## 🐛 Known Issues

### 1. Duplicate Component Instances

**Status**: 🔴 Open  
**Severity**: Medium  
**Impact**: Visual layout is correct, but layers panel shows duplicate instances

#### Symptoms
- Multiple instances with the same name (e.g., "MuiButtonBase Root (Variant 1)") appear in the layers panel
- Instances are often stacked on top of each other
- Library page shows components correctly

#### What We Know
- ✅ Website DOM has NO duplicate elements (confirmed via browser inspection)
- ✅ The duplicates are created by the plugin, not the source HTML
- ✅ Layout positioning is pixel-perfect and correct visually
- ❌ Root cause is still under investigation

#### Workaround
Manually clean up duplicates in Figma:
1. Switch to the Design page
2. In the layers panel, look for duplicate instances with identical names
3. Select and delete the duplicate(s)
4. The layout should remain intact

#### Investigation History
Multiple fixes attempted:
1. **`!inComponentDefinition` check**: Prevents instances during master population ❌ Did not resolve
2. **`!isMasterNodeForVariant` check**: Prevents master from being instantiated ❌ Did not resolve  
3. **Early return in catch block**: Prevents fallthrough to frame creation ❌ Did not resolve
4. **Instance deduplication tracking**: Uses `Set<string>` to track created instances ❌ Broke layout

**Current Theory**: The same DOM element may be encountered multiple times during tree traversal, possibly due to:
- Component nesting logic
- Pruning/flatting recursion
- Parent-child relationship handling

### 2. Font Loading Failures

**Status**: 🟡 Expected Limitation  
**Severity**: Low  
**Impact**: Some text may render with fallback font

#### Symptoms
Console warning: `The font "Inter SemiBold" could not be loaded`

#### Cause
Custom fonts used on the website may not be available in Figma's font library.

#### Workaround
- The plugin falls back to "Roboto Regular"
- After import, manually change fonts in Figma to match the design

### 3. Complex CSS Not Fully Supported

**Status**: 🟡 Expected Limitation  
**Severity**: Low  
**Impact**: Some advanced visual effects may not translate

#### Unsupported Features
- CSS Transforms (rotate, scale, skew)
- CSS Filters (blur, brightness)
- CSS Animations/Transitions
- Complex gradients
- Backdrop filters

#### Workaround
Manually recreate these effects in Figma after import.

---

## 🔧 Troubleshooting

### Plugin Not Appearing in Figma

**Check**:
1. Figma Desktop is running (not browser version)
2. Plugin was imported via Plugins → Development → Import plugin from manifest
3. Selected the correct `manifest.json` from `figma-plugin/` folder

**Fix**: Restart Figma Desktop

### Extension Not Capturing Page

**Check**:
1. Extension is installed and enabled in `chrome://extensions/`
2. Extension has permission to access the current website
3. Page is fully loaded before clicking "Capture Page"

**Fix**:
1. Reload the extension
2. Refresh the website
3. Try again

### Import Button Disabled in Plugin

**Cause**: No valid JSON in the text area

**Fix**:
1. Ensure you copied the JSON from the Chrome extension
2. Paste into the plugin UI
3. The "Import" button should enable

### Layout Is Shifted/Misaligned

**Cause**: Coordinate calculation issue

**Check**:
1. Was the page scrolled when captured? (Should be at top)
2. Is the browser zoom level 100%?

**Fix**:
1. Scroll to top of page
2. Reset zoom to 100% (Cmd/Ctrl + 0)
3. Recapture and re-import

### Components Not Detected

**Cause**: Elements don't repeat enough or have too much variation

**Criteria for Detection**:
- At least 2 identical elements (same structure)
- Structural similarity (same tag names, same number of children)

**Fix**:
This is expected behavior for truly unique elements.

### Missing Images

**Cause**: Image failed to load or encode

**Check Console Logs**:
Look for `Failed to create image` warnings

**Common Causes**:
- Cross-origin images (can't be captured)
- Very large images (>10MB)
- Unsupported image formats

**Workaround**: Manually replace images in Figma after import

### "Out of Memory" Error

**Cause**: Page is too large (many thousands of elements)

**Fix**:
- Capture a smaller portion of the page
- Simplify the design before capturing
- Increase Node.js memory: `NODE_OPTIONS=--max-old-space-size=4096 npm run build`

---

## 💡 Best Practices

### Before Capturing
1. ✅ Scroll to the top of the page
2. ✅ Ensure page is fully loaded (no loading spinners)
3. ✅ Close any modal dialogs or dropdowns
4. ✅ Set browser zoom to 100%
5. ✅ Use a standard viewport size (1920x1080 or similar)

### After Import
1. ✅ Check the "❖ Library" page for auto-generated components
2. ✅ Review the "❖ Design" page for layout accuracy
3. ✅ Manually clean up any duplicate layers
4. ✅ Adjust fonts as needed
5. ✅ Replace cross-origin images

### For Best Results
- **Simple pages first**: Start with simpler pages to understand the plugin's behavior
- **Incremental imports**: Import one section at a time for complex sites
- **Consistent design systems**: Pages with consistent UI patterns benefit most from component detection

---

## 📞 Reporting Issues

If you encounter a new issue:

1. **Check Console Logs**:
   - Figma: Plugins → Development → Open Console
   - Chrome: DevTools → Console

2. **Gather Information**:
   - What URL were you capturing?
   - What error message appeared?
   - Screenshot of the issue

3. **Create GitHub Issue**:
   Include all information above

---

**Last Updated**: January 21, 2026
