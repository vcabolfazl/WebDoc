/* ==========================================================================
   وبداک — رفتارهای صفحه (حداقلی و بدون وابستگی)
   ۱) ناوبری موبایل  ۲) تب‌های ARIA با پشتیبانی RTL  ۳) اعتبارسنجی فرم  ۴) نمایش تدریجی
   ========================================================================== */
(() => {
  const doc = document.documentElement;
  doc.classList.add('js');
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

  /* ---------- ۰) نمایش تدریجی هنگام ورود به دید (پیش از سایر راه‌اندازها) ----------
     اگر راه‌انداز دیگری خطا بدهد، محتوای [data-reveal] نباید پنهان بماند. */
  const revealItems = Array.from(document.querySelectorAll('[data-reveal]'));
  if (revealItems.length) {
    if (!('IntersectionObserver' in window) || reduceMotion.matches) {
      revealItems.forEach((el) => el.classList.add('is-visible'));
    } else {
      const observer = new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            if (entry.isIntersecting) {
              entry.target.classList.add('is-visible');
              observer.unobserve(entry.target);
            }
          });
        },
        { rootMargin: '0px 0px -6% 0px', threshold: 0.06 },
      );
      revealItems.forEach((el) => observer.observe(el));
    }
  }

  /* ---------- ۱) ناوبری موبایل ---------- */
  const header = document.querySelector('[data-header]');
  const navToggle = document.querySelector('[data-nav-toggle]');
  const nav = document.getElementById('site-nav');

  if (header && navToggle && nav) {
    const isOpen = () => navToggle.getAttribute('aria-expanded') === 'true';
    const setOpen = (open, { returnFocus = false } = {}) => {
      header.classList.toggle('is-nav-open', open);
      navToggle.setAttribute('aria-expanded', String(open));
      if (!open && returnFocus) navToggle.focus();
    };

    navToggle.addEventListener('click', () => setOpen(!isOpen()));

    nav.addEventListener('click', (event) => {
      const link = event.target.closest('a');
      if (link && isOpen()) setOpen(false);
    });

    // بستن منو با کلیک/لمس بیرون از سربرگ
    document.addEventListener('pointerdown', (event) => {
      if (isOpen() && !header.contains(event.target) && !nav.contains(event.target)) setOpen(false);
    });

    document.addEventListener('keydown', (event) => {
      if (event.key === 'Escape' && isOpen()) {
        setOpen(false, { returnFocus: true });
      }
    });
  }

  /* ---------- ۲) تب‌های ARIA (جهت کلیدها برای RTL قرینه است) ---------- */
  document.querySelectorAll('[data-tabs]').forEach((widget) => {
    const tabs = Array.from(widget.querySelectorAll('[role="tab"]'));
    const panels = tabs.map((tab) => document.getElementById(tab.getAttribute('aria-controls')));
    if (!tabs.length || panels.some((panel) => !panel)) return;

    const select = (index, { focus = false } = {}) => {
      tabs.forEach((tab, i) => {
        const selected = i === index;
        tab.setAttribute('aria-selected', String(selected));
        tab.tabIndex = selected ? 0 : -1;
        panels[i].hidden = !selected;
      });
      if (focus) tabs[index].focus();
    };

    tabs.forEach((tab, index) => {
      tab.addEventListener('click', () => select(index));
      tab.addEventListener('keydown', (event) => {
        let next = null;
        if (event.key === 'ArrowLeft') next = (index + 1) % tabs.length;
        else if (event.key === 'ArrowRight') next = (index - 1 + tabs.length) % tabs.length;
        else if (event.key === 'Home') next = 0;
        else if (event.key === 'End') next = tabs.length - 1;
        if (next !== null) {
          event.preventDefault();
          select(next, { focus: true });
        }
      });
    });

    const initial = tabs.findIndex((tab) => tab.getAttribute('aria-selected') === 'true');
    select(initial >= 0 ? initial : 0);
  });

  /* ---------- ۳) اعتبارسنجی فرم نمونه ---------- */
  const form = document.querySelector('[data-form]');
  if (form) {
    const status = form.querySelector('[data-form-status]');
    const fields = [
      {
        name: 'name',
        error: 'name-error',
        validate: (value) => value.trim().length >= 3,
        message: 'نام را کامل‌تر بنویسید (حداقل ۳ نویسه).',
      },
      {
        name: 'email',
        error: 'email-error',
        validate: (value) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value.trim()),
        message: 'نشانی ایمیل را به شکل name@example.com وارد کنید.',
      },
      {
        name: 'project',
        error: 'project-error',
        validate: (value) => value !== '',
        message: 'نوع پروژه را انتخاب کنید.',
      },
      {
        name: 'message',
        error: 'message-error',
        validate: (value) => value.trim().length >= 10,
        message: 'توضیح پروژه را کمی کامل‌تر بنویسید (حداقل ۱۰ نویسه).',
      },
    ];

    const getControl = (name) => form.elements.namedItem(name);

    const setFieldState = (field, valid) => {
      const control = getControl(field.name);
      const errorEl = document.getElementById(field.error);
      if (!control || !errorEl) return;
      const wrapper = control.closest('.field');
      if (!wrapper) return;

      errorEl.hidden = valid;
      const described = (control.getAttribute('aria-describedby') || '')
        .split(/\s+/)
        .filter((id) => id && id !== field.error);

      if (valid) {
        wrapper.classList.remove('is-invalid');
        control.removeAttribute('aria-invalid');
        described.length
          ? control.setAttribute('aria-describedby', described.join(' '))
          : control.removeAttribute('aria-describedby');
      } else {
        wrapper.classList.add('is-invalid');
        control.setAttribute('aria-invalid', 'true');
        described.push(field.error);
        control.setAttribute('aria-describedby', described.join(' '));
      }
    };

    const clearStatus = () => {
      if (!status) return;
      status.textContent = '';
      status.classList.remove('is-success');
    };

    fields.forEach((field) => {
      const control = getControl(field.name);
      if (!control) return;
      const onEdit = () => {
        if (control.getAttribute('aria-invalid') === 'true') {
          setFieldState(field, field.validate(control.value));
        }
        clearStatus();
      };
      control.addEventListener('input', onEdit);
      control.addEventListener('change', onEdit);
    });

    form.addEventListener('submit', (event) => {
      event.preventDefault();
      let firstInvalid = null;

      fields.forEach((field) => {
        const control = getControl(field.name);
        if (!control) return;
        const valid = field.validate(control.value);
        setFieldState(field, valid);
        if (!valid) {
          const errorEl = document.getElementById(field.error);
          if (errorEl) errorEl.textContent = field.message;
          if (!firstInvalid) firstInvalid = control;
        }
      });

      if (firstInvalid) {
        clearStatus();
        firstInvalid.focus();
        return;
      }

      if (status) {
        status.textContent = 'فرم نمونه با موفقیت بررسی شد؛ این صفحهٔ نمایشی است و اطلاعاتی ارسال نشد.';
        status.classList.add('is-success');
      }
      form.reset();
      fields.forEach((field) => setFieldState(field, true));
    });
  }
})();
