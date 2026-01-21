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
    var sig = node.tagName || 'DIV';
    // 2. Class Names (Sorted)
    if (node.attributes && node.attributes.class) {
        var classes = node.attributes.class.split(' ')
            .filter(function (c) { return c.trim().length > 0; })
            .sort()
            .join('.');
        if (classes) {
            sig += ".".concat(classes);
        }
    }
    // 3. Size Ratio
    var ratio = node.bounds ? Math.round((node.bounds.width / node.bounds.height) * 10) : 0;
    sig += "|R:".concat(ratio);
    // 4. Structure (Children count & types)
    if (node.children && node.children.length > 0) {
        sig += "[".concat(node.children.length);
        var childTypes = node.children.slice(0, 3).map(function (c) { return c.tagName; }).join(',');
        sig += ":".concat(childTypes, "]");
    }
    return sig;
}
/**
 * Detects potential components from a flat list of nodes.
 */
function detectComponents(nodes) {
    var groups = {};
    // 1. Group by Signature
    for (var _i = 0, nodes_1 = nodes; _i < nodes_1.length; _i++) {
        var node = nodes_1[_i];
        if (node.type === 'text')
            continue;
        if (node.type === 'DOCUMENT' || node.type === 'PAGE')
            continue;
        var signature = getNodeSignature(node);
        if (!groups[signature]) {
            groups[signature] = [];
        }
        groups[signature].push(node);
    }
    // 2. Filter for Threshold
    var potentialComponents = [];
    for (var _a = 0, _b = Object.entries(groups); _a < _b.length; _a++) {
        var _c = _b[_a], signature = _c[0], group = _c[1];
        if (group.length >= 2) {
            var firstNode = group[0];
            var hasComplexity = (firstNode.children && firstNode.children.length > 0) ||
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
        var classes = node.attributes.class.split(' ');
        var priorityClass = classes.find(function (c) { return c.includes('Mui') || c.includes('btn') || c.includes('card'); });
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
        for (var _i = 0, _a = node.children; _i < _a.length; _i++) {
            var child = _a[_i];
            collectNodes(child, collection);
        }
    }
}
