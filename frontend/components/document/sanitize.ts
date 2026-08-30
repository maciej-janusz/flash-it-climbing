// Tags/attrs the TextCell editor can actually produce (StarterKit prose + HoldTagExtension
// + the mention/hashtag nodes). Restricting to this allowlist, rather than DOMPurify's full
// default set, keeps an `<a>`/`<img>`/etc. from ever rendering even if it ends up in stored
// HTML (old data, a future editor bug, a different client).
export const descriptionSanitizeConfig = {
  ALLOWED_TAGS: ['p', 'strong', 'em', 's', 'h2', 'h3', 'ul', 'ol', 'li', 'blockquote', 'span', 'br'],
  ALLOWED_ATTR: [
    'class',
    'data-type',
    'data-id',
    'data-label',
    'data-mention-suggestion-char',
    'data-hold-id',
    'data-ref-id',
    'data-type-val',
    'data-display-name',
  ],
};
