// Project-specific interaction scenario for the prototype bench.
// Loaded by: node qa/scripts/runtime-audit.mjs --extra qa/scenarios/prototype-smoke.mjs
// Exercises: mobile/desktop navigation, ARIA tabs (click + RTL keyboard), native accordion,
// form validation (empty -> partial invalid -> valid success), and scroll-reveal completion.

export default async function prototypeSmoke({ page, viewport, check }) {
  const vp = viewport.name;

  /* 1) Navigation ------------------------------------------------------- */
  const toggleVisible = await page
    .locator('[data-nav-toggle]')
    .evaluate((el) => el.offsetParent !== null)
    .catch(() => false);

  if (toggleVisible) {
    await page.locator('[data-nav-toggle]').click();
    const expanded = await page.locator('[data-nav-toggle]').getAttribute('aria-expanded');
    const navVisible = await page.locator('#site-nav').isVisible();
    check('nav-toggle-opens', expanded === 'true' && navVisible, `aria-expanded="${expanded}", nav visible=${navVisible} (${vp})`);

    // Escape must close the menu and return focus to the toggle button.
    await page.keyboard.press('Escape');
    const afterEsc = await page.evaluate(() => {
      const t = document.querySelector('[data-nav-toggle]');
      const n = document.getElementById('site-nav');
      const cs = n ? getComputedStyle(n) : null;
      return {
        expanded: t ? t.getAttribute('aria-expanded') : null,
        visible: !!cs && cs.display !== 'none' && cs.visibility !== 'hidden',
        focused: document.activeElement === t,
      };
    });
    check(
      'nav-escape-closes',
      afterEsc.expanded === 'false' && !afterEsc.visible && afterEsc.focused,
      `Escape → aria-expanded="${afterEsc.expanded}", nav visible=${afterEsc.visible}, focus returned=${afterEsc.focused} (${vp})`,
    );

    await page.locator('[data-nav-toggle]').click();
    await page.locator('#site-nav a[href="#components"]').click();
    await page.waitForFunction(() => location.hash === '#components').catch(() => {});
    await page.waitForTimeout(150);
    const after = await page.locator('[data-nav-toggle]').getAttribute('aria-expanded');
    const hash = await page.evaluate(() => location.hash);
    check('nav-link-navigates', hash === '#components' && after === 'false', `hash="${hash}", aria-expanded="${after}" after link click (${vp})`);
  } else {
    await page.locator('#site-nav a[href="#components"]').click();
    // Smooth scrolling can take longer than a fixed timeout on long pages: wait for the target.
    await page
      .waitForFunction(
        () => {
          const el = document.getElementById('components');
          if (!el) return false;
          const r = el.getBoundingClientRect();
          return r.top >= 0 && r.top < window.innerHeight;
        },
        null,
        { timeout: 3000 },
      )
      .catch(() => {});
    const hash = await page.evaluate(() => location.hash);
    const inView = await page.evaluate(() => {
      const r = document.getElementById('components').getBoundingClientRect();
      return r.top >= 0 && r.top < window.innerHeight;
    });
    check('nav-link-navigates', hash === '#components' && inView, `hash="${hash}", target in view=${inView} (${vp})`);
  }

  /* 2) Tabs: click + RTL keyboard --------------------------------------- */
  await page.locator('#tab-space').click();
  const clickState = await page.evaluate(() => ({
    selected: document.getElementById('tab-space').getAttribute('aria-selected'),
    panelVisible: !document.getElementById('panel-space').hidden,
    firstHidden: document.getElementById('panel-type').hidden,
  }));
  check(
    'tabs-click',
    clickState.selected === 'true' && clickState.panelVisible && clickState.firstHidden,
    `clicked second tab → selected=${clickState.selected}, panel visible=${clickState.panelVisible}, first hidden=${clickState.firstHidden} (${vp})`,
  );

  await page.locator('#tab-space').focus();
  await page.keyboard.press('ArrowLeft'); // RTL: left arrow moves to the next tab
  const afterLeft = await page.evaluate(() => ({
    focused: document.activeElement && document.activeElement.id,
    panelVisible: !document.getElementById('panel-motion').hidden,
  }));
  check('tabs-keyboard-rtl', afterLeft.focused === 'tab-motion' && afterLeft.panelVisible, `ArrowLeft → focus=${afterLeft.focused}, third panel visible=${afterLeft.panelVisible} (${vp})`);

  await page.keyboard.press('ArrowRight'); // RTL: right arrow moves to the previous tab
  const afterRight = await page.evaluate(() => ({
    focused: document.activeElement && document.activeElement.id,
    panelVisible: !document.getElementById('panel-space').hidden,
  }));
  check('tabs-keyboard-back', afterRight.focused === 'tab-space' && afterRight.panelVisible, `ArrowRight → focus=${afterRight.focused}, second panel visible=${afterRight.panelVisible} (${vp})`);

  await page.keyboard.press('Home');
  const afterHome = await page.evaluate(() => ({
    focused: document.activeElement && document.activeElement.id,
    panelVisible: !document.getElementById('panel-type').hidden,
  }));
  check('tabs-home-key', afterHome.focused === 'tab-type' && afterHome.panelVisible, `Home → focus=${afterHome.focused}, first panel visible=${afterHome.panelVisible} (${vp})`);

  /* 3) Accordion (native details, single-open via name) ------------------ */
  const accordion = page.locator('details.accordion__item').nth(2);
  const summary = accordion.locator('summary');
  await summary.click();
  const thirdOpen = await accordion.evaluate((el) => el.open);
  const bodyVisible = await accordion.locator('.accordion__body').isVisible();
  check('accordion-opens', thirdOpen && bodyVisible, `third item open=${thirdOpen}, body visible=${bodyVisible} (${vp})`);

  /* 4) Form validation --------------------------------------------------- */
  const urlBefore = page.url();
  await page.locator('[data-form] button[type="submit"]').click();
  const emptyAttempt = await page.evaluate(() => {
    const vis = (id) => !document.getElementById(id).hidden;
    const active = document.activeElement;
    return {
      url: location.href,
      errors: ['name-error', 'email-error', 'project-error', 'message-error'].filter(vis),
      nameInvalid: document.getElementById('name').getAttribute('aria-invalid'),
      focusId: active ? active.id : null,
      errorText: document.getElementById('name-error').textContent.trim(),
    };
  });
  check(
    'form-empty-validation',
    emptyAttempt.url === urlBefore &&
      emptyAttempt.errors.length === 4 &&
      emptyAttempt.nameInvalid === 'true' &&
      emptyAttempt.focusId === 'name' &&
      emptyAttempt.errorText.length > 0,
    `empty submit → ${emptyAttempt.errors.length} inline errors, aria-invalid="${emptyAttempt.nameInvalid}", focus="${emptyAttempt.focusId}" (${vp})`,
  );

  await page.fill('#name', 'سارا محمدی');
  await page.fill('#email', 'not-an-email');
  await page.selectOption('#project', 'corporate');
  await page.fill('#message', 'کوتاه');
  await page.locator('[data-form] button[type="submit"]').click();
  const partialAttempt = await page.evaluate(() => {
    const vis = (id) => !document.getElementById(id).hidden;
    return {
      nameError: vis('name-error'),
      emailError: vis('email-error'),
      projectError: vis('project-error'),
      messageError: vis('message-error'),
      focusId: document.activeElement ? document.activeElement.id : null,
      statusText: (document.querySelector('[data-form-status]') || {}).textContent || '',
    };
  });
  check(
    'form-partial-validation',
    !partialAttempt.nameError &&
      partialAttempt.emailError &&
      !partialAttempt.projectError &&
      partialAttempt.messageError &&
      partialAttempt.focusId === 'email' &&
      partialAttempt.statusText === '',
    `partial invalid → emailError=${partialAttempt.emailError}, messageError=${partialAttempt.messageError}, focus="${partialAttempt.focusId}" (${vp})`,
  );

  await page.fill('#email', 'sara@example.com');
  await page.fill('#message', 'طراحی سایت شرکتی با بخش‌های معرفی، خدمات و فرم تماس.');
  await page.locator('[data-form] button[type="submit"]').click();
  const successAttempt = await page.evaluate(() => {
    const status = document.querySelector('[data-form-status]');
    const vis = (id) => !document.getElementById(id).hidden;
    return {
      statusText: status ? status.textContent.trim() : '',
      successClass: status ? status.classList.contains('is-success') : false,
      errorsVisible: ['name-error', 'email-error', 'project-error', 'message-error'].filter(vis),
      nameValue: document.getElementById('name').value,
      invalidCount: document.querySelectorAll('[aria-invalid="true"]').length,
    };
  });
  check(
    'form-valid-success',
    successAttempt.statusText.length > 10 &&
      successAttempt.successClass &&
      successAttempt.errorsVisible.length === 0 &&
      successAttempt.nameValue === '' &&
      successAttempt.invalidCount === 0,
    `valid submit → status shown=${successAttempt.statusText.length > 10}, errors visible=${successAttempt.errorsVisible.length}, form reset=${successAttempt.nameValue === ''} (${vp})`,
  );

  /* 5) All reveal elements become visible after scrolling through -------- */
  await page.evaluate(async () => {
    const step = Math.max(240, Math.floor(window.innerHeight * 0.7));
    for (let y = 0; y <= document.documentElement.scrollHeight; y += step) {
      window.scrollTo(0, y);
      await new Promise((r) => setTimeout(r, 60));
    }
    window.scrollTo(0, document.documentElement.scrollHeight);
  });
  await page.waitForTimeout(800);
  const reveal = await page.evaluate(() => {
    const items = Array.from(document.querySelectorAll('[data-reveal]'));
    const hidden = items.filter((el) => !el.classList.contains('is-visible'));
    return { total: items.length, hidden: hidden.length };
  });
  check('reveal-completes', reveal.total > 0 && reveal.hidden === 0, `${reveal.total - reveal.hidden}/${reveal.total} reveal elements visible after scrolling (${vp})`);
}
