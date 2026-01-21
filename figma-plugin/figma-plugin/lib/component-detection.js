"use strict";
/**
 * Component Detection Engine
 * analyzes nodes to find repeating patterns based on structure and styling.
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.getNodeSignature = getNodeSignature;
exports.detectComponents = detectComponents;
exports.collectNodes = collectNodes;
/**
 * Generate a unique signature for a node
 */
function getNodeSignature(node) {
    if (!node)
        return 'null';
    // 1. Tag Name
    let sig = node.tagName || 'DIV';
    // 2. Class Names (Sorted)
    if (node.attributes && node.attributes.class) {
        const classes = node.attributes.class.split(' ')
            .filter(c => c.trim().length > 0)
            .sort()
            .join('.');
        if (classes) {
            sig += `.${classes}`;
        }
    }
    // 3. Size Ratio
    const ratio = node.bounds ? Math.round((node.bounds.width / node.bounds.height) * 10) : 0;
    sig += `|R:${ratio}`;
    // 4. Structure (Children count & types)
    if (node.children && node.children.length > 0) {
        sig += `[${node.children.length}`;
        const childTypes = node.children.slice(0, 3).map(c => c.tagName).join(',');
        sig += `:${childTypes}]`;
    }
    return sig;
}
/**
 * Detects potential components from a flat list of nodes.
 */
function detectComponents(nodes) {
    const groups = {};
    // 1. Group by Signature
    for (const node of nodes) {
        if (node.type === 'text')
            continue;
        if (node.type === 'DOCUMENT' || node.type === 'PAGE')
            continue;
        const signature = getNodeSignature(node);
        if (!groups[signature]) {
            groups[signature] = [];
        }
        groups[signature].push(node);
    }
    // 2. Filter for Threshold
    const potentialComponents = [];
    for (const [signature, group] of Object.entries(groups)) {
        if (group.length >= 2) {
            const firstNode = group[0];
            const hasComplexity = (firstNode.children && firstNode.children.length > 0) ||
                (firstNode.attributes && firstNode.attributes.class);
            if (hasComplexity) {
                potentialComponents.push({
                    signature: signature,
                    nodes: group,
                    name: generateComponentName(firstNode),
                    masterNode: firstNode
                });
            }
        }
    }
    return potentialComponents;
}
/**
 * Generate a human-readable name
 */
function generateComponentName(node) {
    if (node.attributes && node.attributes.class) {
        const classes = node.attributes.class.split(' ');
        const priorityClass = classes.find(c => c.includes('Mui') || c.includes('btn') || c.includes('card'));
        if (priorityClass) {
            return priorityClass.replace(/Mui|root|Base|-/g, '');
        }
        return classes[0];
    }
    return node.tagName;
}
function collectNodes(node, collection) {
    if (!node)
        return;
    collection.push(node);
    if (node.children) {
        for (const child of node.children) {
            collectNodes(child, collection);
        }
    }
}
