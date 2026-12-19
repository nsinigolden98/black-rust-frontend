export function sanitizeEditorHtml(html: string): string {
  const doc = new DOMParser().parseFromString(html, 'text/html');
  doc.querySelectorAll('script,style,iframe,object,embed,form,video,audio,source').forEach(node => node.remove());
  doc.body.querySelectorAll('*').forEach(element => {
    [...element.attributes].forEach(attribute => {
      if (attribute.name.toLowerCase().startsWith('on')) element.removeAttribute(attribute.name);
    });
    if (element.tagName === 'A') {
      const href = element.getAttribute('href');
      if (href) {
        try { const parsed = new URL(href, window.location.origin); if (!['https:', 'mailto:'].includes(parsed.protocol)) element.removeAttribute('href'); }
        catch { element.removeAttribute('href'); }
      }
      element.setAttribute('rel', 'noopener noreferrer');
    }
    if (element.tagName === 'IMG') {
      const src = element.getAttribute('src');
      if (src) { try { if (new URL(src, window.location.origin).protocol !== 'https:') element.removeAttribute('src'); } catch { element.removeAttribute('src'); } }
    }
  });
  return doc.body.innerHTML;
}
