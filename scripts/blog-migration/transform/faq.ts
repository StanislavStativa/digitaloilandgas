/**
 * Finds an FAQ section in cleaned body HTML and moves it into FAQ items. Only clear-cut
 * structures are extracted; anything else stays in the body with a warning. Pure.
 */
import { parseFragment, serializeOuter } from 'parse5';
import {
  childrenOf,
  escapeText,
  isElement,
  isText,
  normalizeSpace,
  textOf,
  type ChildNode,
  type Element,
} from '../lib/html';
import type { FaqItem } from '../types';

export const FAQ_HEADING = /^\s*(faqs?\b|frequently asked questions)/i;

const headingLevel = (node: ChildNode): number | undefined =>
  isElement(node) && /^h[1-6]$/.test(node.tagName) ? Number(node.tagName[1]) : undefined;

/** `<p><strong>Question?</strong></p>` */
const isBoldQuestion = (node: ChildNode): boolean => {
  if (!isElement(node) || node.tagName !== 'p') return false;
  const meaningful = childrenOf(node).filter((c) => !(isText(c) && !c.value.trim()));
  return (
    meaningful.length === 1 &&
    isElement(meaningful[0]) &&
    meaningful[0].tagName === 'strong' &&
    normalizeSpace(textOf(node)).endsWith('?')
  );
};

const serialize = (nodes: ChildNode[]): string =>
  nodes
    .filter(isElement)
    .map((n) => serializeOuter(n))
    .join('\n');

export interface BodyFaqResult {
  html: string;
  faq?: { heading: string; items: FaqItem[] };
  /** Set when an FAQ heading was found but not extracted */
  warning?: string;
}

export function findFaqHeading(html: string): string | undefined {
  const fragment = parseFragment(html);
  const heading = childrenOf(fragment).find(
    (n): n is Element => headingLevel(n) !== undefined && FAQ_HEADING.test(textOf(n)),
  );
  return heading ? normalizeSpace(textOf(heading)) : undefined;
}

export function extractBodyFaq(html: string): BodyFaqResult {
  const nodes = childrenOf(parseFragment(html));
  const start = nodes.findIndex((n) => headingLevel(n) !== undefined && FAQ_HEADING.test(textOf(n)));
  if (start < 0) return { html };

  const level = headingLevel(nodes[start])!;
  const heading = normalizeSpace(textOf(nodes[start]));
  let end = start + 1;
  while (end < nodes.length && !((headingLevel(nodes[end]) ?? 99) <= level)) end++;

  const section = nodes.slice(start + 1, end).filter((n) => isElement(n));
  const isQuestion = (n: ChildNode) => {
    const l = headingLevel(n);
    return (l !== undefined && l > level) || isBoldQuestion(n);
  };

  const items: { question: string; answer: ChildNode[] }[] = [];
  let intro = false;
  for (const node of section) {
    if (isQuestion(node)) items.push({ question: normalizeSpace(textOf(node)), answer: [] });
    else if (items.length) items[items.length - 1].answer.push(node);
    else intro = true;
  }

  const complete = items.length >= 2 && items.every((i) => i.question && normalizeSpace(i.answer.map(textOf).join(' ')));
  if (intro || !complete) {
    return { html, warning: `FAQ-like heading "${heading}" kept in the body: structure not recognized, check by hand` };
  }

  const rest = [...nodes.slice(0, start), ...nodes.slice(end)];
  return {
    html: rest
      .map((n) => (isElement(n) ? serializeOuter(n) : isText(n) ? escapeText(n.value) : ''))
      .join('')
      .trim(),
    faq: { heading, items: items.map((i) => ({ question: i.question, answer: serialize(i.answer) })) },
  };
}
