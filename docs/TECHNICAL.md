# Technical Documentation

## Component Detection Algorithm

### Overview
The plugin automatically identifies repeating UI patterns and converts them into Figma components with variants.

### Detection Process

#### 1. Structural Signature
Generates a fingerprint of the element's DOM structure:
```
tagName:div > children:3 > [BUTTON, IMG, P]
```

Elements with the same structural signature are grouped together.

#### 2. Style Signature
Captures visual differences between variants:
```javascript
{
  backgroundColor: "rgb(255, 0, 0)",
  borderColor: "rgb(0, 0, 0)",
  color: "rgb(255, 255, 255)",
  fontWeight: "bold"
}
```

#### 3. Component Groups
Elements are organized into groups:
- **ComponentGroup**: All elements with the same structure (e.g., "MuiButtonBase Root")
- **Variants**: Different visual styles within the group (e.g., primary, secondary, disabled)

### Example
For a Material-UI button appearing 5 times with different colors:
- **Structural Signature**: All 5 buttons match
- **Style Signatures**: 3 unique styles → 3 variants
- **Result**: 1 Component Set with 3 variants, 5 instances

## Three-Phase Import Process

### Phase 1: Master Pre-Binding
**Purpose**: Create empty component shells before traversing the design tree

**Process**:
1. Detect all component groups
2. For each variant, create an empty `ComponentNode` on the Library page
3. Store reference in `variant.component`

**Why**: Ensures instances always have a master to link to, even if the instance appears before the master in the DOM.

### Phase 2: Populate Masters
**Purpose**: Fill component definitions with content

**Process**:
1. For each variant's master component
2. Call `createNode(variant.masterNode, variant.component, ..., inComponentDefinition=true)`
3. Build internal structure using tree-relative positioning

**Key**: `inComponentDefinition=true` prevents creating instances while building the master.

### Phase 3: Import Design
**Purpose**: Create the actual design with instances

**Process**:
1. Traverse the captured DOM tree
2. For each element:
   - If it matches a component → create instance
   - If it's the master node itself → skip (already created in Phase 2)
   - Otherwise → create frame/text/image

## Tree-Relative Positioning

### Problem
When wrapper divs are pruned (removed), their children lose their coordinate reference.

### Solution
Pass `parentGlobalBounds` through the entire recursion:

```typescript
function createNode(
  parsedNode,
  parent,
  ...
  parentGlobalBounds?: { x: number, y: number }
) {
  // Calculate position relative to parent's global coordinates
  const relativeX = parsedNode.bounds.x - (parentGlobalBounds?.x || 0);
  const relativeY = parsedNode.bounds.y - (parentGlobalBounds?.y || 0);
  
  node.x = relativeX;
  node.y = relativeY;
  
  // Pass parent's global bounds to children
  const nextParentGlobalBounds = { 
    x: parsedNode.bounds.x, 
    y: parsedNode.bounds.y 
  };
  
  for (const child of children) {
    createNode(child, node, ..., nextParentGlobalBounds);
  }
}
```

**Result**: Pixel-perfect positioning even when intermediate divs are removed.

## Content Overrides

### Purpose
Apply unique content (text, images) to component instances without breaking the link to the master.

### Process
```typescript
async function applyContentOverrides(instance, parsedNode) {
  // Find matching nodes by layer name
  for (const child of instance.children) {
    const correspondingNode = findMatchingNode(child.name, parsedNode);
    
    if (child.type === 'TEXT' && correspondingNode.textContent) {
      child.characters = correspondingNode.textContent;
    }
    
    if (child.type === 'RECTANGLE' && correspondingNode.imageBase64) {
      child.fills = [{ type: 'IMAGE', imageHash: ... }];
    }
    
    // Recurse for nested content
    applyContentOverrides(child, correspondingNode);
  }
}
```

## Library Organization

### Structure
All master components are organized on a dedicated "❖ Library" page:

```
❖ Library
└── Library Components (Frame)
    ├── Group: MuiButtonBase Root (Frame)
    │   └── MuiButtonBase Root (Component Set)
    │       ├── Style=Primary (Component)
    │       ├── Style=Secondary (Component)
    │       └── Style=Disabled (Component)
    ├── Group: MuiPaper Root (Frame)
    │   └── ...
    └── ...
```

### Benefits
- Clean separation from design
- Professional organization
- Easy to browse and manage
- Ready for publishing as a Figma library

## Error Handling

### "Cannot move node" Error
**Cause**: Attempting to create a component inside another component definition

**Fix**: `inComponentDefinition` flag prevents nested component creation

### Font Loading Failures
**Cause**: Custom fonts not available in Figma

**Solution**: Fallback to Roboto Regular

### Instance Creation Failure
**Cause**: Master component not ready or corrupted

**Current Behavior**: Returns `null`, preventing fallthrough to frame creation

## Performance Optimizations

### DOM Pruning
Removes unnecessary wrapper divs with no visual styles:
```typescript
const shouldPrune = 
  !hasVisuals &&           // No background, border, shadow
  !isSemantic &&           // Not a semantic tag (nav, section)
  !hasId &&                // No ID attribute
  !isLayoutContainer &&    // Not a flex/grid container
  !hasPadding;             // No padding

if (shouldPrune) {
  // Flatten: create children directly in parent
  for (const child of children) {
    createNode(child, parent, ...);
  }
  return null;
}
```

**Result**: Cleaner Figma layer tree, fewer nodes.

### Signature Caching
Structural and style signatures are calculated once per node and reused.

## Debugging Tips

### Enable Verbose Logging
Look for console logs prefixed with:
- `[PLUGIN]`: General plugin logs
- `[INSTANCE]`: Instance creation
- `[DEDUP]`: Deduplication checks
- `[COMPONENT]`: Component detection

### Common Issues

**Issue**: Components not detected  
**Check**: Ensure at least 2 identical elements exist

**Issue**: Wrong variants grouped together  
**Check**: Style signature calculation in `getStyleSignature()`

**Issue**: Positioning off by X pixels  
**Check**: `parentGlobalBounds` being passed correctly through recursion

**Issue**: Missing content in instances  
**Check**: `applyContentOverrides` matching logic

## Future Enhancements

### Planned Features
1. **UI Toggle for Component Sensitivity**: Allow users to adjust how aggressive component detection is
2. **Deduplication System**: Robust instance tracking to prevent duplicates
3. **Responsive Variant Detection**: Detect mobile/tablet/desktop variants
4. **CSS Transform Support**: Handle rotated/scaled elements
5. **Shadow DOM Support**: Import web components

### Known Technical Debt
1. **Duplicate Instance Bug**: Root cause still under investigation
2. **Font Handling**: Need better fallback strategy
3. **Performance**: Large pages (>1000 elements) may be slow

---

**Last Updated**: January 21, 2026
