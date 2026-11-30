'use client';

import { useState } from 'react';
import { FaqAccordionProps } from './faq.props';

/**
 * Question buttons with `aria-expanded` / `aria-controls`; the first answer starts open, as on the
 * old site. Several answers can be open at once. Closed answers stay in the HTML (`hidden`), so
 * search engines and the FAQ structured data see every answer.
 */
export const FaqAccordion = ({ idPrefix, items }: FaqAccordionProps) => {
  const [open, setOpen] = useState<ReadonlySet<number>>(() => new Set([0]));

  const toggle = (index: number) =>
    setOpen((current) => {
      const next = new Set(current);
      if (!next.delete(index)) next.add(index);
      return next;
    });

  return (
    <div className="faq__items">
      {items.map((item, index) => {
        const expanded = open.has(index);
        const panelId = `${idPrefix}-panel-${index}`;
        return (
          <div key={item.id} className="faq__item">
            <h3 className="faq__question">
              <button
                type="button"
                className="faq__toggle"
                aria-expanded={expanded}
                aria-controls={panelId}
                onClick={() => toggle(index)}
              >
                <span className="faq__question-text">{item.title}</span>
                <span className="faq__icon" aria-hidden="true">
                  {expanded ? '−' : '+'}
                </span>
              </button>
            </h3>
            <div id={panelId} className="faq__answer" hidden={!expanded}>
              {item.content}
            </div>
          </div>
        );
      })}
    </div>
  );
};
