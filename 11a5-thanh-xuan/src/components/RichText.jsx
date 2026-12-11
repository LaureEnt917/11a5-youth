import React from 'react';

/**
 * Renders member-written text exactly as entered: single line breaks are kept (white-space: pre-line)
 * and blank lines start a new paragraph with comfortable spacing.
 */
export default function RichText({ text, fallback = '', className = '' }) {
  const value = String(text ?? '').replace(/\r\n?/g, '\n').normalize('NFC');
  const paragraphs = value.trim() ? value.trim().split(/\n[ \t]*\n+/) : [];
  if (!paragraphs.length) return fallback ? <div className={`rich-text rich-text--empty ${className}`}><p>{fallback}</p></div> : null;
  return (
    <div className={`rich-text ${className}`}>
      {paragraphs.map((paragraph, index) => <p key={index}>{paragraph}</p>)}
    </div>
  );
}
