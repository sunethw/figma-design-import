/**
 * Shared type definitions for both Figma plugin and Chrome extension
 */

export interface ParsedNode {
    id: string;
    type: 'element' | 'text';
    tagName: string;
    textContent?: string;
    bounds: {
        x: number;
        y: number;
        width: number;
        height: number;
    };
    styles: ComputedStyles;
    children: ParsedNode[];
    attributes: Record<string, string>;
}

export interface ComputedStyles {
    // Layout properties
    display: string;
    position: string;
    flexDirection?: string;
    justifyContent?: string;
    alignItems?: string;
    alignContent?: string;
    flexWrap?: string;
    gap?: string;
    rowGap?: string;
    columnGap?: string;

    // Grid properties
    gridTemplateColumns?: string;
    gridTemplateRows?: string;
    gridAutoFlow?: string;

    // Spacing
    padding: {
        top: number;
        right: number;
        bottom: number;
        left: number;
    };
    margin: {
        top: number;
        right: number;
        bottom: number;
        left: number;
    };

    // Visual properties
    backgroundColor: string;
    color: string;
    opacity: string;

    // Typography
    fontSize: string;
    fontFamily: string;
    fontWeight: string;
    fontStyle: string;
    lineHeight: string;
    letterSpacing: string;
    textAlign: string;
    textDecoration: string;
    textTransform: string;

    // Border
    borderTopWidth: string;
    borderRightWidth: string;
    borderBottomWidth: string;
    borderLeftWidth: string;
    borderTopColor: string;
    borderRightColor: string;
    borderBottomColor: string;
    borderLeftColor: string;
    borderTopLeftRadius: string;
    borderTopRightRadius: string;
    borderBottomLeftRadius: string;
    borderBottomRightRadius: string;
    borderStyle: string;

    // Effects
    boxShadow: string;
    filter: string;
    backdropFilter: string;
    transform: string;

    // Sizing
    width: string;
    height: string;
    minWidth: string;
    minHeight: string;
    maxWidth: string;
    maxHeight: string;

    // Overflow
    overflow: string;
    overflowX: string;
    overflowY: string;

    // Z-index
    zIndex: string;
}

export interface CapturedPage {
    url: string;
    title: string;
    viewport: {
        width: number;
        height: number;
    };
    rootNode: ParsedNode;
    assets: CapturedAsset[];
    fonts: string[];
    timestamp: number;
}

export interface CapturedAsset {
    type: 'image' | 'svg' | 'font';
    url: string;
    dataUrl?: string; // Base64 encoded data
    alt?: string;
}

export interface PluginMessage {
    type: 'import-html' | 'import-json' | 'progress' | 'error' | 'complete' | 'cancel';
    data?: any;
}

export interface ConversionOptions {
    enableAutolayout: boolean;
    detectComponents: boolean;
    generateVariants: boolean;
    componentThreshold: number; // Minimum similar elements to create component
    skipHiddenElements: boolean;
    maxDepth?: number; // Maximum nesting depth
}

export interface ConversionProgress {
    currentNode: number;
    totalNodes: number;
    currentPhase: 'parsing' | 'generating' | 'autolayout' | 'components' | 'complete';
    message: string;
}
