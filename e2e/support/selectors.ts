/**
 * Every selector the tests rely on, in one place. They come from the code (src/Layout.tsx and
 * src/components/*), never from authored texts, so content edits do not break the tests.
 * If markup changes, update it here.
 */
export const S = {
  // src/Layout.tsx: the three placeholders of every page
  header: 'header > #header',
  main: 'main > #content',
  footer: 'footer > #footer',

  // Navigation (src/components/navigation)
  navigation: 'header .component.navigation',
  hamburger: 'header .navigation-hamburger',
  navList: 'header .navigation-list',
  topLevelItem: 'header .navigation-list > li.navigation-item',
  itemLink: ':scope > .navigation-title > a',
  // Opens the submenu: the whole title on top-level items (no link there), a chevron button elsewhere
  itemToggle: ':scope > .navigation-title > button[aria-expanded]',
  submenu: ':scope > .navigation-submenu',
  logoLink: 'header > #header a[href="/"]:has(img)',

  // Footer (src/components/footer)
  footerComponent: 'footer .footer-component',
  footerGroup: 'footer .footer-nav__group',
  footerToggle: '.footer-nav__toggle',
  footerPanel: '.footer-nav__panel',
  footerLink: 'footer .footer-nav__link',
  footerSocialLink: 'footer .footer-social__link',
  footerLogo: 'footer .footer__logo img',

  // Hints rendered only in Pages (editing); they must never reach the live site
  editingHint: '.is-empty-hint',
  jsonLd: 'script[type="application/ld+json"]',
} as const;
