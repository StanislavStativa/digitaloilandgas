import AxeBuilder from '@axe-core/playwright';
import { expect, Page, test } from '@playwright/test';
import { openPage, scrollThroughPage } from '../../support/checks';
import { sitePages } from '../../support/inventory';

/**
 * Accessibility (WCAG 2.1 A/AA) with axe-core. Reports critical and serious violations;
 * the full list for each page is attached to the HTML report.
 */
const BLOCKING_IMPACT = new Set(['critical', 'serious']);

/**
 * Known issues that cannot be fixed on our side. Each one skips a single rule for matching elements only;
 * the rule still checks everything else.
 */
const KNOWN_ISSUES: { rule: string; selector: string; reason: string }[] = [
  {
    rule: 'label-content-name-mismatch',
    selector: 'form[data-formid] .submit-button',
    reason: 'XM Cloud Forms sets aria-label="Submits the form" on its submit button; the form builder has no setting for it',
  },
];

type Violations = Awaited<ReturnType<AxeBuilder['analyze']>>['violations'];

const withoutKnownIssues = async (page: Page, violations: Violations): Promise<Violations> => {
  for (const violation of violations) {
    const selectors = KNOWN_ISSUES.filter((issue) => issue.rule === violation.id).map((issue) => issue.selector);
    if (!selectors.length) continue;

    const known = await page.evaluate(
      ({ targets, selector }) => targets.map((target) => document.querySelector(target)?.matches(selector) ?? false),
      { targets: violation.nodes.map((node) => String(node.target[node.target.length - 1])), selector: selectors.join(', ') },
    );
    violation.nodes = violation.nodes.filter((_, index) => !known[index]);
  }
  return violations.filter((violation) => violation.nodes.length > 0);
};

test.describe('Accessibility audit', () => {
  for (const sitePage of sitePages().filter((p) => p.status === 200)) {
    test(`${sitePage.path}: no critical or serious WCAG violations`, async ({ page }, testInfo) => {
      await openPage(page, sitePage.path);
      await scrollThroughPage(page);

      const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
      const violations = await withoutKnownIssues(page, results.violations);
      await testInfo.attach('axe-results.json', { body: JSON.stringify(violations, null, 2), contentType: 'application/json' });

      const blocking = violations
        .filter((violation) => BLOCKING_IMPACT.has(violation.impact ?? ''))
        .map((violation) => `${violation.impact}: ${violation.id} (${violation.nodes.length}×) ${violation.helpUrl}`);
      expect.soft(blocking, 'critical/serious accessibility violations').toEqual([]);
    });
  }
});
