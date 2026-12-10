# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: tests\foundation.spec.mjs >> shared components handle search, date bounds, toggles, paging, dialog and states
- Location: tests\foundation.spec.mjs:599:1

# Error details

```
Error: page.goto: Protocol error (Page.navigate): Cannot navigate to invalid URL
Call log:
  - navigating to "/tests/components.html", waiting until "load"

```

# Test source

```ts
  500 | 
  501 |   await expect(
  502 |     page.getByRole('heading', {
  503 |       name: 'Customer List',
  504 |       exact: true,
  505 |     })
  506 |   ).toBeVisible();
  507 | 
  508 |   await expect(search).toHaveValue('');
  509 | });
  510 | 
  511 | // TEST 4 — Policy tabs and profile dropdown
  512 | test('supports policy tabs and profile dropdown without non-auth API requests', async ({ page }) => {
  513 |   const requests = [];
  514 | 
  515 |   page.on('request', (request) => {
  516 |     if (
  517 |       new URL(request.url()).pathname.startsWith('/api/')
  518 |     ) {
  519 |       requests.push(request.url());
  520 |     }
  521 |   });
  522 | 
  523 |   const policyTabs = [
  524 |     ['Terms & Conditions', 'terms-condition'],
  525 |     ['Privacy Policy', 'privacy-policy'],
  526 |     ['Shipping and Return', 'shipping-and-return'],
  527 |     ['CSR Policy', 'csr-policy'],
  528 |   ];
  529 | 
  530 |   await page.goto(
  531 |     '/admin/business-settings/terms-condition'
  532 |   );
  533 | 
  534 |   for (const [label, suffix] of policyTabs) {
  535 |     const tab = page.getByRole('link', {
  536 |       name: label,
  537 |       exact: true,
  538 |     });
  539 | 
  540 |     await tab.click();
  541 | 
  542 |     await expect(page).toHaveURL(
  543 |       new RegExp(
  544 |         '/admin/business-settings/' + suffix + '$'
  545 |       )
  546 |     );
  547 | 
  548 |     await expect(tab).toHaveAttribute(
  549 |       'aria-current',
  550 |       'page'
  551 |     );
  552 | 
  553 |     await expect(
  554 |       page.getByRole('link', {
  555 |         name: 'Pages',
  556 |         exact: true,
  557 |       })
  558 |     ).toHaveClass(/is-active/);
  559 |   }
  560 | 
  561 |   await page.reload();
  562 | 
  563 |   await expect(
  564 |     page.getByRole('link', {
  565 |       name: 'CSR Policy',
  566 |       exact: true,
  567 |     })
  568 |   ).toHaveAttribute('aria-current', 'page');
  569 | 
  570 |   await page.goBack();
  571 | 
  572 |   await expect(page).toHaveURL(
  573 |     /\/shipping-and-return$/
  574 |   );
  575 | 
  576 |   await page.goForward();
  577 | 
  578 |   await expect(page).toHaveURL(/\/csr-policy$/);
  579 | 
  580 |   await page.locator('.profile summary').click();
  581 | 
  582 |   await expect(
  583 |     page.locator('.profile-menu')
  584 |   ).toBeVisible();
  585 | 
  586 |   await page.keyboard.press('Escape');
  587 | 
  588 |   await expect(
  589 |     page.locator('.profile-menu')
  590 |   ).toBeHidden();
  591 | 
  592 |   expect(requests.every((url) => {
  593 |     const path = new URL(url).pathname;
  594 |     return path.startsWith('/api/admin/auth/') || path === '/api/admin/editorial/pages/terms-condition' || path === '/api/admin/editorial/pages/privacy-policy' || path === '/api/admin/editorial/pages/shipping-and-return' || path === '/api/admin/editorial/pages/csr-policy';
  595 |   })).toBe(true);
  596 | });
  597 | 
  598 | // TEST 5 — Shared Admin UI components
  599 | test('shared components handle search, date bounds, toggles, paging, dialog and states', async ({ page }) => {
> 600 |   await page.goto('/tests/components.html');
      |              ^ Error: page.goto: Protocol error (Page.navigate): Cannot navigate to invalid URL
  601 | 
  602 |   await expect(
  603 |     page.getByRole('status').filter({
  604 |       hasText: 'Loading',
  605 |     })
  606 |   ).toBeVisible();
  607 | 
  608 |   await expect(
  609 |     page.getByText('No data to show')
  610 |   ).toBeVisible();
  611 | 
  612 |   await expect(
  613 |     page.getByRole('cell', {
  614 |       name: 'Synthetic row',
  615 |     })
  616 |   ).toBeVisible();
  617 | 
  618 |   const result = page.locator('output');
  619 | 
  620 |   await page.getByRole('button', {
  621 |     name: 'Retry',
  622 |   }).click();
  623 | 
  624 |   await expect(result).toHaveText('Retried');
  625 | 
  626 |   await page.getByRole('searchbox').fill('Fixture');
  627 | 
  628 |   await page.getByRole('button', {
  629 |     name: 'Search',
  630 |     exact: true,
  631 |   }).click();
  632 | 
  633 |   await expect(result).toHaveText('Fixture');
  634 | 
  635 |   await page.getByLabel('Start Date').fill(
  636 |     '2026-01-01'
  637 |   );
  638 | 
  639 |   await expect(
  640 |     page.getByLabel('End Date')
  641 |   ).toHaveAttribute('min', '2026-01-01');
  642 | 
  643 |   await page.getByLabel('End Date').fill(
  644 |     '2026-01-05'
  645 |   );
  646 | 
  647 |   await page.getByRole('button', {
  648 |     name: 'Show Data',
  649 |   }).click();
  650 | 
  651 |   await expect(result).toHaveText(
  652 |     '2026-01-01 to 2026-01-05'
  653 |   );
  654 | 
  655 |   await page.getByRole('button', {
  656 |     name: 'Reset',
  657 |   }).click();
  658 | 
  659 |   await expect(
  660 |     page.getByLabel('Start Date')
  661 |   ).toHaveValue('');
  662 | 
  663 |   await page.getByRole('switch').click();
  664 | 
  665 |   await expect(
  666 |     page.getByRole('switch')
  667 |   ).toHaveAttribute('aria-checked', 'true');
  668 | 
  669 |   await expect(
  670 |     page.getByRole('button', {
  671 |       name: 'Previous',
  672 |     })
  673 |   ).toBeDisabled();
  674 | 
  675 |   await page.getByRole('button', {
  676 |     name: 'Next',
  677 |   }).click();
  678 | 
  679 |   await expect(
  680 |     page.getByText('Page 2 of 2')
  681 |   ).toBeVisible();
  682 | 
  683 |   await page.getByRole('button', {
  684 |     name: 'Open confirmation',
  685 |   }).click();
  686 | 
  687 |   await expect(
  688 |     page.getByRole('dialog')
  689 |   ).toBeVisible();
  690 | 
  691 |   await page.keyboard.press('Escape');
  692 | 
  693 |   await expect(
  694 |     page.getByRole('dialog')
  695 |   ).toBeHidden();
  696 | 
  697 |   await page.getByRole('button', {
  698 |     name: 'Open confirmation',
  699 |   }).click();
  700 | 
```