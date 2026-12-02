import '@testing-library/jest-dom';
import { render, screen, fireEvent } from '@testing-library/react';
import { Default as Navigation } from '../../../components/navigation/Navigation';
import { mockNavigationProps, mockNavigationPropsFlat, mockNavigationPropsDisplayName, mockNavigationPropsEmpty } from './Navigation.mockProps';

// No submenu Link Lists: the site root lookup resolves without a rootPath
jest.mock('lib/sitecore-client', () => ({ __esModule: true, default: { getData: jest.fn(async () => ({})) } }));

// Navigation is an async server component: resolve it before rendering
const renderNavigation = async (props: Parameters<typeof Navigation>[0]) => render(await Navigation(props));

const getNavigationDiv = () => document.querySelector('.navigation');
const getNavElement = () => document.querySelector('nav');
const getHamburger = () => document.querySelector('.navigation-hamburger') as HTMLButtonElement;

describe('Navigation Component should', () => {
  it('render without crashing', async () => {
    await renderNavigation(mockNavigationProps);
    expect(getNavigationDiv()).toBeInTheDocument();
  });

  it('apply correct CSS classes', async () => {
    await renderNavigation(mockNavigationProps);
    expect(getNavigationDiv()).toHaveClass('component', 'navigation', 'navigation-styles');
  });

  it('have correct ID attribute', async () => {
    await renderNavigation(mockNavigationProps);
    expect(getNavigationDiv()).toHaveAttribute('id', 'navigation-test-id');
  });

  it('render all top-level navigation items', async () => {
    await renderNavigation(mockNavigationProps);
    expect(screen.getByText('Home')).toBeInTheDocument();
    expect(screen.getByText('About')).toBeInTheDocument();
    expect(screen.getByText('Contact Us')).toBeInTheDocument();
  });

  it('render child navigation items', async () => {
    await renderNavigation(mockNavigationProps);
    expect(screen.getByText('Team')).toBeInTheDocument();
    expect(screen.getByText('History')).toBeInTheDocument();
  });

  it('render navigation inside nav element', async () => {
    await renderNavigation(mockNavigationProps);
    expect(getNavElement()).toBeInTheDocument();
  });

  it('render navigation items inside ul element', async () => {
    await renderNavigation(mockNavigationProps);
    expect(document.querySelectorAll('ul').length).toBeGreaterThan(0);
  });

  it('render navigation items as li elements', async () => {
    await renderNavigation(mockNavigationProps);
    expect(document.querySelectorAll('li').length).toBeGreaterThan(0);
  });

  it('apply rel-level1 class to top-level items', async () => {
    await renderNavigation(mockNavigationProps);
    expect(screen.getByText('Home').closest('li')).toHaveClass('rel-level1');
  });

  it('apply rel-level2 class to child items', async () => {
    await renderNavigation(mockNavigationProps);
    expect(screen.getByText('Team').closest('li')).toHaveClass('rel-level2');
  });

  it('apply custom styles to navigation items', async () => {
    await renderNavigation(mockNavigationProps);
    expect(screen.getByText('Home').closest('li')).toHaveClass('home-style');
  });

  it('apply has-children class when item has children', async () => {
    await renderNavigation(mockNavigationProps);
    expect(screen.getByText('About').closest('li')).toHaveClass('has-children');
  });

  it('not apply has-children class when item has no children', async () => {
    await renderNavigation(mockNavigationProps);
    expect(screen.getByText('Home').closest('li')).not.toHaveClass('has-children');
  });

  it('render nested ul for items with children', async () => {
    await renderNavigation(mockNavigationProps);
    expect(document.querySelectorAll('ul.navigation-submenu').length).toBeGreaterThan(0);
  });

  it('render links with correct href attributes', async () => {
    await renderNavigation(mockNavigationProps);
    expect(screen.getByText('Home').closest('a')).toHaveAttribute('href', '/');
    expect(screen.getByText('Team').closest('a')).toHaveAttribute('href', '/about/team');
  });

  it('render a top-level item with a submenu as a button, not a link', async () => {
    await renderNavigation(mockNavigationProps);
    const about = screen.getByRole('button', { name: /About/ });
    expect(about).toHaveClass('navigation-section');
    expect(about.closest('li')?.querySelector(':scope > .navigation-title a')).toBeNull();
    expect(about).toHaveAttribute('aria-controls', about.closest('li')?.querySelector('.navigation-submenu')?.id);
  });

  it('render mobile menu toggle button', async () => {
    await renderNavigation(mockNavigationProps);
    expect(getHamburger()).toHaveAttribute('aria-expanded', 'false');
    expect(getHamburger()).toHaveAttribute('aria-controls', 'navigation-test-id-menu');
  });

  it('toggle menu state when hamburger is clicked', async () => {
    await renderNavigation(mockNavigationProps);
    const hamburger = getHamburger();

    fireEvent.click(hamburger);
    expect(hamburger).toHaveAttribute('aria-expanded', 'true');
    expect(getNavigationDiv()).toHaveClass('menu-open');
    fireEvent.click(hamburger);
    expect(hamburger).toHaveAttribute('aria-expanded', 'false');
    expect(getNavigationDiv()).not.toHaveClass('menu-open');
  });

  it('toggle open state when a top-level item with a submenu is clicked', async () => {
    await renderNavigation(mockNavigationProps);
    const toggle = screen.getByRole('button', { name: /About/ });
    const aboutLi = toggle.closest('li');

    expect(aboutLi).not.toHaveClass('open');
    fireEvent.click(toggle);
    expect(aboutLi).toHaveClass('open');
    expect(toggle).toHaveAttribute('aria-expanded', 'true');
    fireEvent.click(toggle);
    expect(aboutLi).not.toHaveClass('open');
  });

  it('close an open submenu on Escape and on a click outside', async () => {
    await renderNavigation(mockNavigationProps);
    const toggle = screen.getByRole('button', { name: /About/ });
    const aboutLi = toggle.closest('li');

    fireEvent.click(toggle);
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(aboutLi).not.toHaveClass('open');

    fireEvent.click(toggle);
    fireEvent.pointerDown(document.body);
    expect(aboutLi).not.toHaveClass('open');
  });

  it('close the submenu when one of its links is followed', async () => {
    await renderNavigation(mockNavigationProps);
    const toggle = screen.getByRole('button', { name: /About/ });

    fireEvent.click(toggle);
    fireEvent.click(screen.getByRole('link', { name: /Team/ }));
    expect(toggle.closest('li')).not.toHaveClass('open');
  });

  it('use NavigationTitle when available', async () => {
    await renderNavigation(mockNavigationProps);
    expect(screen.getByText('Home')).toBeInTheDocument();
  });

  it('fall back to Title when NavigationTitle is not available', async () => {
    await renderNavigation(mockNavigationProps);
    expect(screen.getByText('Contact Us')).toBeInTheDocument();
  });

  it('fall back to DisplayName when neither Title nor NavigationTitle available', async () => {
    await renderNavigation(mockNavigationPropsDisplayName);
    expect(screen.getByText('Simple Link')).toBeInTheDocument();
  });

  it('render flat navigation without children', async () => {
    await renderNavigation(mockNavigationPropsFlat);
    expect(screen.getByText('Page 1')).toBeInTheDocument();
    expect(screen.getByText('Page 2')).toBeInTheDocument();
  });

  it('show placeholder when no fields provided', async () => {
    await renderNavigation(mockNavigationPropsEmpty);
    expect(screen.getByText('[Navigation]')).toBeInTheDocument();
  });

  it('not render nav element when no fields provided', async () => {
    await renderNavigation(mockNavigationPropsEmpty);
    expect(getNavElement()).toBeNull();
  });

  it('render hamburger menu element', async () => {
    await renderNavigation(mockNavigationProps);
    expect(getHamburger()).toBeInTheDocument();
  });

  it('render component-content wrapper', async () => {
    await renderNavigation(mockNavigationProps);
    expect(document.querySelector('.component-content')).toBeInTheDocument();
  });
});

describe('Navigation Component Accessibility should', () => {
  it('use semantic nav element', async () => {
    await renderNavigation(mockNavigationProps);
    expect(screen.getByRole('navigation')).toBeInTheDocument();
  });

  it('have accessible links for all navigation items', async () => {
    await renderNavigation(mockNavigationProps);
    expect(screen.getByRole('link', { name: /Home/i })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Contact Us/i })).toBeInTheDocument();
  });

  it('provide keyboard accessible navigation', async () => {
    await renderNavigation(mockNavigationProps);
    // Submenus are expanded via real buttons, so they are focusable and announce their state
    expect(screen.getByRole('button', { name: /About/ })).toHaveAttribute('aria-expanded', 'false');
  });

  it('maintain proper link structure for screen readers', async () => {
    await renderNavigation(mockNavigationProps);
    screen.getAllByRole('link').forEach((link) => {
      expect(link).toHaveAttribute('href');
    });
  });

  it('have accessible nested navigation structure', async () => {
    await renderNavigation(mockNavigationProps);
    expect(screen.getByRole('link', { name: /Team/i })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /History/i })).toBeInTheDocument();
  });
});

describe('Navigation Component Error Handling should', () => {
  it('handle missing fields gracefully', async () => {
    await renderNavigation(mockNavigationPropsEmpty);
    expect(screen.getByText('[Navigation]')).toBeInTheDocument();
  });

  it('handle undefined children in navigation items', async () => {
    await renderNavigation(mockNavigationPropsFlat);
    expect(screen.getByRole('link', { name: /Page 1/i })).toBeInTheDocument();
  });

  it('handle missing NavigationTitle field', async () => {
    await renderNavigation(mockNavigationPropsDisplayName);
    expect(screen.getByText('Simple Link')).toBeInTheDocument();
  });

  it('handle multiple click events on mobile toggle', async () => {
    await renderNavigation(mockNavigationProps);
    const hamburger = getHamburger();

    fireEvent.click(hamburger);
    fireEvent.click(hamburger);
    fireEvent.click(hamburger);

    expect(hamburger).toHaveAttribute('aria-expanded', 'true');
  });

  it('render without params', async () => {
    await renderNavigation({ ...mockNavigationProps, params: {} as typeof mockNavigationProps.params });
    expect(screen.getByRole('link', { name: /Home/i })).toBeInTheDocument();
  });
});

describe('Navigation Component Edge Cases should', () => {
  it('render correct DOM structure', async () => {
    await renderNavigation(mockNavigationProps);
    const container = getNavigationDiv();
    expect(container).toBeInTheDocument();
    expect(container).toHaveClass('component', 'navigation');

    const contentDiv = container?.querySelector('.component-content');
    expect(contentDiv).toBeInTheDocument();

    const navElement = contentDiv?.querySelector('nav');
    expect(navElement).toBeInTheDocument();

    const menuList = navElement?.querySelector('ul.navigation-list');
    expect(menuList).toBeInTheDocument();
  });

  it('handle missing params gracefully', async () => {
    const propsWithoutParams = {
      ...mockNavigationProps,
      params: {} as typeof mockNavigationProps.params,
    };

    await renderNavigation(propsWithoutParams);
    expect(screen.getByText('Home')).toBeInTheDocument();
  });

  it('handle empty fields object', async () => {
    const propsWithEmptyFields = {
      ...mockNavigationProps,
      fields: {} as unknown as typeof mockNavigationProps.fields,
    };

    await renderNavigation(propsWithEmptyFields);
    expect(screen.getByText('[Navigation]')).toBeInTheDocument();
  });

  it('handle single navigation item with proper structure', async () => {
    const propsWithSingleItem = {
      ...mockNavigationProps,
      fields: {
        Home: {
          Id: 'home-id',
          DisplayName: 'Home',
          NavigationTitle: { value: 'Home' },
          Href: '/',
          Children: [],
          Styles: ['home-style'],
        },
      } as unknown as typeof mockNavigationProps.fields,
    };

    await renderNavigation(propsWithSingleItem);
    expect(screen.getByText('Home')).toBeInTheDocument();
    const navElement = screen.getByRole('navigation');
    expect(navElement).toBeInTheDocument();
  });
});
