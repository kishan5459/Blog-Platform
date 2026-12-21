import DOMPurify from 'dompurify';
import { JSDOM } from 'jsdom';

const purify = DOMPurify(new JSDOM('').window);

/** Remove scripts and unsafe attributes from editor HTML before it is stored. */
export const sanitizeHtml = (html: string) => purify.sanitize(html);

/** True when the HTML has no visible text or image (an empty editor sends "<p></p>"). */
export const isEmptyHtml = (html: string) =>
  !/<img\b/i.test(html) &&
  !purify
    .sanitize(html, { ALLOWED_TAGS: [] })
    .replace(/&nbsp;/g, ' ')
    .trim();
