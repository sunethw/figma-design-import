"use strict";
/**
 * Shared constants between Figma plugin and Chrome extension
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.MESSAGE_TYPES = exports.BATCH_SIZE = exports.IGNORED_ELEMENTS = exports.FONT_FALLBACKS = exports.FLEX_ALIGN_MAPPING = exports.FLEX_JUSTIFY_MAPPING = exports.ELEMENT_MAPPING = exports.DEFAULT_OPTIONS = void 0;
exports.DEFAULT_OPTIONS = {
    enableAutolayout: true,
    detectComponents: true,
    generateVariants: false,
    componentThreshold: 3,
    skipHiddenElements: true,
    maxDepth: 50,
};
exports.ELEMENT_MAPPING = {
    // Block elements → Frame
    FRAME_ELEMENTS: [
        'div', 'section', 'article', 'aside', 'header', 'footer', 'nav', 'main',
        'form', 'fieldset', 'ul', 'ol', 'li', 'dl', 'dt', 'dd',
        'table', 'thead', 'tbody', 'tfoot', 'tr', 'td', 'th',
    ],
    // Text elements → Text
    TEXT_ELEMENTS: [
        'p', 'span', 'a', 'label', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6',
        'strong', 'em', 'b', 'i', 'u', 'small', 'code', 'pre',
    ],
    // Image elements → Image
    IMAGE_ELEMENTS: ['img', 'picture'],
    // SVG elements → Vector
    SVG_ELEMENTS: ['svg'],
    // Interactive elements → Component
    INTERACTIVE_ELEMENTS: ['button', 'input', 'select', 'textarea'],
};
exports.FLEX_JUSTIFY_MAPPING = {
    'flex-start': 'MIN',
    'flex-end': 'MAX',
    'center': 'CENTER',
    'space-between': 'SPACE_BETWEEN',
    'space-around': 'SPACE_BETWEEN', // Approximation
    'space-evenly': 'SPACE_BETWEEN', // Approximation
};
exports.FLEX_ALIGN_MAPPING = {
    'flex-start': 'MIN',
    'flex-end': 'MAX',
    'center': 'CENTER',
    'stretch': 'STRETCH',
    'baseline': 'MIN', // Approximation
};
exports.FONT_FALLBACKS = {
    'Arial': 'Roboto',
    'Helvetica': 'Roboto',
    'Times New Roman': 'Roboto Serif',
    'Georgia': 'Roboto Serif',
    'Courier New': 'Roboto Mono',
    'monospace': 'Roboto Mono',
    'sans-serif': 'Roboto',
    'serif': 'Roboto Serif',
};
exports.IGNORED_ELEMENTS = [
    'script', 'style', 'meta', 'link', 'title', 'head',
    'noscript', 'iframe', 'embed', 'object',
];
exports.BATCH_SIZE = 50; // Process nodes in batches to avoid freezing
// For Figma plugin-UI communication
exports.MESSAGE_TYPES = {
    IMPORT_HTML: 'import-html',
    IMPORT_JSON: 'import-json',
    PROGRESS: 'progress',
    ERROR: 'error',
    COMPLETE: 'complete',
    CANCEL: 'cancel',
};
