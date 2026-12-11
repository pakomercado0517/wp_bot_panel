import { jsx as _jsx } from "react/jsx-runtime";
import { Fragment } from 'react';
const WA_TOKEN = /(\*[^*\n]+\*|_[^_\n]+_|~[^~\n]+~|```[^`\n]+```)/g;
function stripDelimiters(token) {
    if (token.startsWith('```') && token.endsWith('```') && token.length >= 6) {
        return { kind: 'mono', value: token.slice(3, -3) };
    }
    if (token.startsWith('*') && token.endsWith('*') && token.length >= 3) {
        return { kind: 'bold', value: token.slice(1, -1) };
    }
    if (token.startsWith('_') && token.endsWith('_') && token.length >= 3) {
        return { kind: 'italic', value: token.slice(1, -1) };
    }
    if (token.startsWith('~') && token.endsWith('~') && token.length >= 3) {
        return { kind: 'strike', value: token.slice(1, -1) };
    }
    return null;
}
export function parseWhatsAppText(text) {
    const segments = [];
    let lastIndex = 0;
    for (const match of text.matchAll(WA_TOKEN)) {
        const index = match.index ?? 0;
        if (index > lastIndex) {
            segments.push({ kind: 'text', value: text.slice(lastIndex, index) });
        }
        const token = match[0] ?? '';
        const marked = stripDelimiters(token);
        if (marked) {
            segments.push(marked);
        }
        else {
            segments.push({ kind: 'text', value: token });
        }
        lastIndex = index + token.length;
    }
    if (lastIndex < text.length) {
        segments.push({ kind: 'text', value: text.slice(lastIndex) });
    }
    return segments;
}
function renderSegment(segment, key) {
    switch (segment.kind) {
        case 'text':
            return _jsx(Fragment, { children: segment.value }, key);
        case 'bold':
            return (_jsx("strong", { className: "font-semibold", children: segment.value }, key));
        case 'italic':
            return (_jsx("em", { className: "italic", children: segment.value }, key));
        case 'strike':
            return (_jsx("s", { className: "line-through", children: segment.value }, key));
        case 'mono':
            return (_jsx("code", { className: "rounded-sm bg-light-surface-container px-0.5 font-mono text-[0.92em]", children: segment.value }, key));
    }
}
/** Renderiza markup de WhatsApp (*negrita*, _cursiva_, ~tachado~, ```mono```). */
export function WhatsAppText({ text, className }) {
    const segments = parseWhatsAppText(text);
    return (_jsx("p", { className: className, children: segments.map((segment, index) => renderSegment(segment, `${segment.kind}-${index}`)) }));
}
