'use client';

import { useEffect, useId, useMemo, useState } from 'react';
import { ChevronDownIcon } from 'components/icons/ChevronDownIcon';
import type { OutlineNode } from 'lib/article-outline/types';

export interface ArticleContentsNavProps {
  label: string;
  tree: OutlineNode[];
}

/** A heading counts as "current" once its top passes this line (below the 80px fixed header) */
const ACTIVE_LINE_PX = 120;

const flatten = (nodes: OutlineNode[]): string[] => nodes.flatMap((node) => [node.id, ...flatten(node.children)]);

/**
 * Client part of Article Contents:
 * - highlights the section being read (`aria-current="location"`), tracked on scroll;
 * - below `lg` the list is one collapsible block behind a toggle button; from `lg` (sidebar) it's
 *   always open and the toggle is hidden (CSS).
 */
export const ArticleContentsNav = ({ label, tree }: ArticleContentsNavProps) => {
  const listId = useId();
  const [open, setOpen] = useState(false);
  const [activeId, setActiveId] = useState<string>();
  const ids = useMemo(() => flatten(tree), [tree]);

  useEffect(() => {
    let frame = 0;
    const update = () => {
      frame = 0;
      let current: string | undefined;
      for (const id of ids) {
        const element = document.getElementById(id);
        if (element && element.getBoundingClientRect().top <= ACTIVE_LINE_PX) current = id;
      }
      setActiveId(current);
    };
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };

    schedule();
    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule);
    return () => {
      window.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', schedule);
      if (frame) cancelAnimationFrame(frame);
    };
  }, [ids]);

  const renderList = (nodes: OutlineNode[], depth: number) => (
    <ul className={depth ? 'article-contents__sublist' : 'article-contents__list'} role="list">
      {nodes.map((node) => (
        <li key={node.id}>
          <a
            href={`#${encodeURIComponent(node.id)}`}
            className="article-contents__link"
            aria-current={node.id === activeId ? 'location' : undefined}
          >
            {node.text}
          </a>
          {node.children.length > 0 && renderList(node.children, depth + 1)}
        </li>
      ))}
    </ul>
  );

  return (
    <nav className={open ? 'article-contents__nav is-open' : 'article-contents__nav'} aria-label={label}>
      <button
        type="button"
        className="article-contents__toggle"
        aria-expanded={open}
        aria-controls={listId}
        onClick={() => setOpen((value) => !value)}
      >
        {label}
        <ChevronDownIcon className="article-contents__chevron" />
      </button>
      <p className="article-contents__title" aria-hidden="true">
        {label}
      </p>
      <div id={listId} className="article-contents__panel">
        {renderList(tree, 0)}
      </div>
    </nav>
  );
};
