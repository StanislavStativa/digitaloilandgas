/** Small helpers over parse5's default tree */
import type { DefaultTreeAdapterMap } from 'parse5';

export type Node = DefaultTreeAdapterMap['node'];
export type ChildNode = DefaultTreeAdapterMap['childNode'];
export type Element = DefaultTreeAdapterMap['element'];
export type TextNode = DefaultTreeAdapterMap['textNode'];

export const isElement = (node: Node): node is Element => 'tagName' in node;
export const isText = (node: Node): node is TextNode => node.nodeName === '#text';

export const childrenOf = (node: Node): ChildNode[] => ('childNodes' in node ? node.childNodes : []);

export const getAttr = (el: Element, name: string): string | undefined =>
  el.attrs.find((a) => a.name === name)?.value;

export const hasClass = (el: Element, className: string): boolean =>
  (getAttr(el, 'class') ?? '').split(/\s+/).includes(className);

/** Depth-first search in document order */
export function findElement(root: Node, predicate: (el: Element) => boolean): Element | undefined {
  for (const child of childrenOf(root)) {
    if (isElement(child) && predicate(child)) return child;
    const found = findElement(child, predicate);
    if (found) return found;
  }
  return undefined;
}

export function findAllElements(root: Node, predicate: (el: Element) => boolean, out: Element[] = []): Element[] {
  for (const child of childrenOf(root)) {
    if (isElement(child) && predicate(child)) out.push(child);
    findAllElements(child, predicate, out);
  }
  return out;
}

/** Text content, with element boundaries treated as spaces so words don't run together */
export function textOf(node: Node): string {
  if (isText(node)) return node.value;
  if (isElement(node) && (node.tagName === 'script' || node.tagName === 'style')) return '';
  return childrenOf(node).map(textOf).join(' ');
}

export const normalizeSpace = (text: string): string => text.replace(/\s+/g, ' ').trim();

export const countWords = (text: string): number => normalizeSpace(text).split(' ').filter(Boolean).length;

export const escapeText = (text: string): string =>
  text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

export const escapeAttr = (value: string): string => value.replace(/&/g, '&amp;').replace(/"/g, '&quot;');

/** Strips tags and decodes the common entities; for word counts and comparisons */
export const htmlToText = (html: string): string =>
  normalizeSpace(
    html
      .replace(/<[^>]+>/g, ' ')
      .replace(/&nbsp;/g, ' ')
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>')
      .replace(/&quot;/g, '"')
      .replace(/&#39;/g, "'")
      .replace(/&amp;/g, '&'),
  );
