'use client';
import React, { useEffect, useId, useRef, useState, JSX } from 'react';
import { usePathname } from 'next/navigation';
import { LinkField, Text, useSitecore, FieldMetadata } from '@sitecore-content-sdk/nextjs';
import { CompatibleLink } from 'components/content-sdk/CompatibleLink';
import { ChevronDownIcon } from 'components/icons/ChevronDownIcon';
import { getFieldValue } from 'lib/component-props';
import { NavigationFields as Fields, NavigationListItemProps, NavigationMenuProps } from './navigation.props';
import { normalizePath } from './navigation.utils';

const MOBILE_QUERY = '(max-width: 992px)';
const CTA_MATCHER = /contact/i;

const getTextContent = (fields?: Fields): JSX.Element | string => {
  if (!fields) {
    return '';
  }

  const navigationTitle = getFieldValue(fields.NavigationTitle);
  const title = getFieldValue(fields.Title);

  if (navigationTitle) return <Text field={navigationTitle} />;
  if (title) return <Text field={title} />;

  return fields.DisplayName ?? '';
};

const getTitleString = (fields?: Fields): string =>
  getFieldValue(fields?.NavigationTitle)?.value?.toString() ?? getFieldValue(fields?.Title)?.value?.toString() ?? fields?.DisplayName ?? '';

const getLinkField = (fields?: Fields): LinkField & FieldMetadata => ({
  value: {
    href: fields?.Href ?? '',
    title: getTitleString(fields),
    querystring: fields?.Querystring ?? '',
    target: fields?.Target,
  },
  metadata: getFieldValue(fields?.NavigationTitle)?.metadata ?? getFieldValue(fields?.Title)?.metadata,
});

/** An item is "current" when it is the current page, or (for non-home items) an ancestor of it. */
const isCurrentItem = (fields: Fields, pathname: string): boolean => {
  // In-page anchor links (e.g. /Who-we-are#meet-the-team) are never marked current themselves.
  if (fields.Href?.includes('#')) return false;
  const href = normalizePath(fields.Href);
  const current = normalizePath(pathname);
  if (!href || !current) return false;
  if (href === current) return true;
  if (href !== '/' && current.startsWith(`${href}/`)) return true;
  return fields.Children?.some((child) => isCurrentItem(child, pathname)) ?? false;
};

const isCtaItem = (fields: Fields): boolean =>
  !fields.Children?.length && (CTA_MATCHER.test(fields.Href ?? '') || CTA_MATCHER.test(getTitleString(fields)));

const NavigationListItem: React.FC<NavigationListItemProps> = ({ fields, handleClick, relativeLevel }) => {
  const [isOpen, setIsOpen] = useState(false);
  const submenuId = useId();
  const itemRef = useRef<HTMLLIElement>(null);
  const { page } = useSitecore();

  // An opened submenu closes on a click outside the item or on Escape
  useEffect(() => {
    if (!isOpen) return;
    const onPointerDown = (event: PointerEvent) => {
      if (!itemRef.current?.contains(event.target as Node)) setIsOpen(false);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setIsOpen(false);
    };
    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [isOpen]);
  // Not usePathname(): the proxy rewrites the URL to /[site]/[locale]/..., so the server and the browser
  // can see different paths (hydration mismatch). The route's item path is identical on both sides.
  const currentPath = page.layout.sitecore.context.itemPath ?? '';

  if (!fields) {
    return null;
  }

  const children = fields.Children ?? [];
  const hasChildren = children.length > 0;
  const isCurrent = isCurrentItem(fields, currentPath);
  const isCta = relativeLevel === 1 && isCtaItem(fields);

  const classNames = [
    ...(fields.Styles ?? []),
    'navigation-item',
    `rel-level${relativeLevel}`,
    hasChildren ? 'has-children' : '',
    isOpen ? 'open' : '',
    isCurrent ? 'current' : '',
    isCta ? 'btn-primary' : '',
  ]
    .filter(Boolean)
    .join(' ');

  const toggle = () => setIsOpen((prev) => !prev);

  // A top-level item with a submenu is a section heading, not a page link: the whole title opens the submenu.
  // In the editor it stays a link, so authors can still edit the title in place.
  const isSectionToggle = relativeLevel === 1 && hasChildren && !page.mode.isEditing;

  // Following a submenu link closes this submenu, so it does not stay open on the next page
  const onChildClick = (event: React.MouseEvent<HTMLElement>) => {
    setIsOpen(false);
    handleClick(event);
  };

  const onLinkClick = (event: React.MouseEvent<HTMLElement>) => {
    // On mobile, a parent item expands/collapses its submenu instead of navigating.
    if (hasChildren && typeof window !== 'undefined' && window.matchMedia(MOBILE_QUERY).matches) {
      event.preventDefault();
      toggle();
      return;
    }
    handleClick(event);
  };

  return (
    <li className={classNames} key={fields.Id} ref={itemRef}>
      <div className="navigation-title">
        {isSectionToggle ? (
          <button type="button" className="navigation-section" aria-expanded={isOpen} aria-controls={submenuId} onClick={toggle}>
            <span>{getTextContent(fields)}</span>
            <ChevronDownIcon className="navigation-chevron" />
          </button>
        ) : (
          <>
            <CompatibleLink
              field={getLinkField(fields)}
              editable={page.mode.isEditing}
              onClick={onLinkClick}
              aria-current={isCurrent && !hasChildren ? 'page' : undefined}
            >
              {getTextContent(fields)}
            </CompatibleLink>
            {hasChildren && (
              <button
                type="button"
                className="navigation-toggle"
                aria-expanded={isOpen}
                aria-controls={submenuId}
                aria-label={`${isOpen ? 'Collapse' : 'Expand'} ${getTitleString(fields)}`}
                onClick={toggle}
              >
                <ChevronDownIcon className="navigation-chevron" />
              </button>
            )}
          </>
        )}
      </div>
      {hasChildren && (
        <ul className="navigation-submenu" id={submenuId}>
          {children.map((child, index) => (
            <NavigationListItem key={`${index}-${child.Id}`} fields={child} handleClick={onChildClick} relativeLevel={relativeLevel + 1} />
          ))}
        </ul>
      )}
    </li>
  );
};

export const NavigationMenu = ({ params, fields }: NavigationMenuProps) => {
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const { page } = useSitecore();
  const pathname = usePathname();
  const { styles, RenderingIdentifier: id } = params;

  // Close the mobile menu on route change (incl. back/forward), adjusted during render
  // so the new page never paints with the menu still open
  const [menuPathname, setMenuPathname] = useState(pathname);
  if (pathname !== menuPathname) {
    setMenuPathname(pathname);
    setIsMenuOpen(false);
  }

  // Lock page scroll while the mobile menu is open.
  useEffect(() => {
    document.body.classList.toggle('navigation-open', isMenuOpen);
    return () => document.body.classList.remove('navigation-open');
  }, [isMenuOpen]);

  const items = fields.filter(Boolean);

  if (!items.length) {
    return (
      <div className={`component navigation ${styles}`} id={id}>
        <div className="component-content">[Navigation]</div>
      </div>
    );
  }

  const handleToggleMenu = (event?: React.MouseEvent<HTMLElement>, forceState?: boolean) => {
    if (event && page.mode.isEditing) {
      event.preventDefault();
    }

    setIsMenuOpen(forceState ?? !isMenuOpen);
  };

  const root = items.length === 1 ? items[0] : undefined;

  // With AddRoot = 1 the resolver returns a single Home item; flatten it so Home sits beside its children.
  const menuItems = root && normalizePath(root.Href) === '/' && root.Children?.length ? [{ ...root, Children: [] }, ...root.Children] : items;

  const navigationItems = menuItems.map((item, index) => (
    <NavigationListItem key={`${index}-${item.Id}`} fields={item} handleClick={(event) => handleToggleMenu(event, false)} relativeLevel={1} />
  ));

  return (
    <div className={`component navigation ${styles} ${isMenuOpen ? 'menu-open' : ''}`} id={id}>
      <button
        type="button"
        className="navigation-hamburger"
        aria-expanded={isMenuOpen}
        aria-controls={`${id ?? 'navigation'}-menu`}
        aria-label={isMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
        onClick={() => handleToggleMenu()}
      >
        <span />
        <span />
      </button>
      <div className="component-content" id={`${id ?? 'navigation'}-menu`}>
        <nav>
          <ul className="navigation-list">{navigationItems}</ul>
        </nav>
      </div>
    </div>
  );
};
