/* Render explanation text without interpreting source HTML. */
(function (root) {
  function escapeNote(value) {
    return String(value == null ? '' : value).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }
  function renderNote(value) {
    let text = escapeNote(value).replace(/\r\n?/g, '\n');
    // Split option analysis only when A, B and C occur in order with clear labels.
    const patterns = [
      /(?:^|[；;：:]\s*|\n\s*)([A-D])\s*(?:正確|錯誤|對|錯)\s*[：:]/g,
      /(?:^|[；;：:]\s*|\n\s*)[（(]([A-D])[）)]/g,
      /(?:^|[；;：:]\s*|\n\s*)選項\s*([A-D])(?=[：:\s，、。]|(?:正確|錯誤|為|是|則))/g
    ];
    for (const pattern of patterns) {
      const matches = [...text.matchAll(pattern)];
      if (matches.some((m, i) => m[1] === 'A' && matches[i + 1]?.[1] === 'B' && matches[i + 2]?.[1] === 'C')) {
        text = text.replace(pattern, match => match.replace(/([；;：:])\s*/, '$1\n'));
      }
    }
    text = text.replace(/([^\n])\s*(【(?:依據|查證限制[^】]*|爭議|版本註記|補充|答案更正[^】]*)】)/g, '$1\n$2');
    const inline = s => s.replace(/\*\*([^*\n]+)\*\*/g, '<strong>$1</strong>');
    return text.split('\n').filter(line => line.trim()).map(line => {
      const trimmed = line.trim();
      if (/^Codex校訂記錄/.test(trimmed)) return '<p class="note-editorial">' + inline(trimmed) + '</p>';
      if (/^【(?:依據|查證限制|爭議|版本註記|補充|答案更正)/.test(trimmed)) {
        return '<p class="note-callout">' + inline(trimmed.replace(/^(【[^】]+】)/, '<strong>$1</strong>')) + '</p>';
      }
      if (/^(?:[-•]\s+|・\s*|\d+[.、]\s*|[（(]\d+[）)]\s*)/.test(trimmed)) return '<p class="note-list-item">' + inline(trimmed) + '</p>';
      const label = /^(答案|關鍵觀念|計算或判斷過程|疑義|解析|出處條文)([：:])/.exec(trimmed);
      if (label) return '<p' + (label[1] === '答案' ? ' class="note-answer"' : '') + '><strong>' + label[0] + '</strong>' + inline(trimmed.slice(label[0].length)) + '</p>';
      return '<p>' + inline(trimmed) + '</p>';
    }).join('');
  }
  root.renderNote = renderNote;
  if (typeof module !== 'undefined' && module.exports) module.exports = renderNote;
})(typeof window !== 'undefined' ? window : globalThis);
