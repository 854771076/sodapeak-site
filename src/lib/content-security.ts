import sanitizeHtml from 'sanitize-html';

export function escapeHtml(value: string) {
  return value.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;').replaceAll("'", '&#39;');
}

export function isSafeUrl(value: string, externalOnly = false) {
  if (!value || /[\u0000-\u0020\\]/.test(value)) return false;
  if (!externalOnly && (/^\/(?!\/)/.test(value) || value.startsWith('#'))) return true;
  try {
    const parsed = new URL(value);
    return externalOnly ? parsed.protocol === 'https:' && !parsed.username && !parsed.password : ['https:', 'mailto:', 'tel:'].includes(parsed.protocol);
  } catch { return false; }
}

export function cleanHtml(html: string) {
  const safeStyle = /^(?!.*(?:url\s*\(|expression\s*\(|@import|javascript:|behavior\s*:|-moz-binding)).*$/i;
  const styleProperties = ['color', 'background', 'background-color', 'font-family', 'font-size', 'font-weight', 'font-style', 'line-height', 'letter-spacing', 'text-align', 'text-transform', 'text-decoration', 'text-shadow', 'display', 'position', 'top', 'bottom', 'left', 'right', 'z-index', 'width', 'height', 'min-width', 'min-height', 'max-width', 'max-height', 'margin', 'margin-top', 'margin-right', 'margin-bottom', 'margin-left', 'padding', 'padding-top', 'padding-right', 'padding-bottom', 'padding-left', 'border', 'border-top', 'border-right', 'border-bottom', 'border-left', 'border-color', 'border-width', 'border-style', 'border-radius', 'box-shadow', 'box-sizing', 'opacity', 'overflow', 'overflow-x', 'overflow-y', 'object-fit', 'aspect-ratio', 'vertical-align', 'flex', 'flex-direction', 'flex-wrap', 'align-items', 'align-self', 'justify-content', 'gap', 'row-gap', 'column-gap', 'grid-template-columns', 'grid-column', 'transform', 'white-space', 'list-style', 'list-style-type', 'pointer-events'];
  return sanitizeHtml(html, {
    allowedTags: [...sanitizeHtml.defaults.allowedTags, 'del', 'ins', 'img', 'button', 'details', 'summary', 'video', 'source', 'svg', 'path', 'circle', 'rect', 'line', 'polyline', 'polygon', 'g', 'defs', 'lineargradient', 'stop', 'text'],
    allowedAttributes: {
      '*': ['class', 'id', 'style', 'title', 'role', 'aria-*', 'data-studio-path', 'data-cms-*', 'hidden', 'tabindex'],
      a: ['href', 'target', 'rel'],
      img: ['src', 'alt', 'width', 'height', 'loading', 'decoding', 'fetchpriority'],
      button: ['type', 'disabled', 'aria-expanded', 'aria-controls'],
      video: ['controls', 'playsinline', 'preload', 'poster', 'width', 'height'],
      source: ['src', 'type'],
      details: ['open'],
      svg: ['viewBox', 'viewbox', 'width', 'height', 'fill', 'stroke', 'stroke-width', 'xmlns', 'aria-hidden'],
      path: ['d', 'fill', 'stroke', 'stroke-width', 'stroke-linecap', 'stroke-linejoin', 'fill-rule', 'clip-rule'],
      circle: ['cx', 'cy', 'r', 'fill', 'stroke'], rect: ['x', 'y', 'width', 'height', 'rx', 'fill'],
      line: ['x1', 'x2', 'y1', 'y2', 'stroke'], polyline: ['points', 'fill', 'stroke'], polygon: ['points', 'fill', 'stroke'],
      stop: ['offset', 'stop-color'], linearGradient: ['id', 'x1', 'x2', 'y1', 'y2'],
      text: ['x', 'y', 'dx', 'dy', 'text-anchor', 'font-family', 'font-weight', 'font-size', 'fill', 'letter-spacing'],
    },
    allowedSchemes: ['https', 'mailto', 'tel'],
    allowProtocolRelative: false,
    allowedStyles: { '*': Object.fromEntries(styleProperties.map(property => [property, [safeStyle]])) },
    transformTags: {
      a: (tagName, attribs) => ({ tagName, attribs: { ...attribs, ...(attribs.target === '_blank' ? { rel: `${attribs.rel || ''} noopener noreferrer`.trim() } : {}) } }),
    },
  });
}
