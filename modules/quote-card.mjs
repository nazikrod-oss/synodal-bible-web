const SIZE = 1080;
const CONTENT_WIDTH = 872;
const TOP_PADDING = 120;
const BOTTOM_PADDING = 130;

function graphemes(text) {
  if (typeof Intl.Segmenter === 'function') {
    const segmenter = new Intl.Segmenter('ru', { granularity: 'grapheme' });
    return [...segmenter.segment(text)].map(part => part.segment);
  }
  return Array.from(text);
}

export function wrapQuoteText(value, width, measure) {
  return String(value || '').split(/\r?\n/).flatMap(paragraph => {
    const words = paragraph.trim().split(/\s+/u).filter(Boolean);
    if (!words.length) return [''];
    const lines = [];
    let line = '';
    for (const word of words) {
      const proposed = line ? line + ' ' + word : word;
      if (measure(proposed) <= width) { line = proposed; continue; }
      if (line) { lines.push(line); line = ''; }
      if (measure(word) <= width) { line = word; continue; }
      for (const part of graphemes(word)) {
        if (line && measure(line + part) > width) { lines.push(line); line = ''; }
        line += part;
      }
    }
    if (line) lines.push(line);
    return lines;
  });
}

export function layoutQuote(text, caption, measure) {
  let quoteLines = [];
  let quoteSize = 48;
  const captionSize = 30;
  const captionLines = wrapQuoteText(caption, CONTENT_WIDTH, line => measure(line, captionSize, true));
  for (const size of [48, 44, 40, 36, 32]) {
    quoteSize = size;
    quoteLines = wrapQuoteText('«' + text + '»', CONTENT_WIDTH, line => measure(line, size, false));
    if (quoteLines.length * Math.ceil(size * 1.35) + captionLines.length * 41 + TOP_PADDING + BOTTOM_PADDING + 54 <= SIZE) break;
  }
  const lineHeight = Math.ceil(quoteSize * 1.35);
  const captionLineHeight = 41;
  const contentHeight = quoteLines.length * lineHeight + 54 + captionLines.length * captionLineHeight;
  const height = Math.max(SIZE, TOP_PADDING + BOTTOM_PADDING + contentHeight);
  return { width: SIZE, height, quoteSize, captionSize, lineHeight, captionLineHeight, quoteLines, captionLines,
    top: Math.max(TOP_PADDING, Math.floor((height - contentHeight) / 2)) };
}

export function drawQuoteCard(ctx, text, caption, palette) {
  const setFont = (size, caption) => { ctx.font = caption ? '600 ' + size + 'px system-ui, sans-serif' : size + 'px Georgia, serif'; };
  const measure = (line, size, captionLine) => { setFont(size, captionLine); return ctx.measureText(line).width; };
  const layout = layoutQuote(text, caption, measure);
  const { width, height, quoteSize, captionSize, lineHeight, captionLineHeight, quoteLines, captionLines, top } = layout;
  ctx.canvas.width = width;
  ctx.canvas.height = height;
  const grad = ctx.createLinearGradient(0, 0, width, height);
  grad.addColorStop(0, palette.backgroundTop || '#101b15');
  grad.addColorStop(1, palette.backgroundBottom || '#0b100d');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, height);
  ctx.strokeStyle = palette.accent || '#70c39b';
  ctx.lineWidth = 3;
  ctx.strokeRect(56, 56, width - 112, height - 112);
  ctx.textBaseline = 'top';
  ctx.fillStyle = palette.text || '#ffffff';
  setFont(quoteSize, false);
  quoteLines.forEach((line, i) => ctx.fillText(line, 104, top + i * lineHeight));
  const capTop = top + quoteLines.length * lineHeight + 54;
  setFont(captionSize, true);
  captionLines.forEach((line, i) => ctx.fillText(line, 104, capTop + i * captionLineHeight));
  return layout;
}

export function quoteTextAlternative(text, caption) {
  return '«' + text + '»\n\n' + caption;
}

export async function tryClipboard(writer, value) {
  if (typeof writer !== 'function') return false;
  try { await writer(value); return true; } catch { return false; }
}

export function isShareCancellation(err) {
  return err?.name === 'AbortError';
}
