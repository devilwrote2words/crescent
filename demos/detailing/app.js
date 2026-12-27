(() => {
  const motionPreference = matchMedia('(prefers-reduced-motion: reduce)');
  const compare = document.querySelector('[data-compare]');
  const compareRange = compare?.querySelector('input[type="range"]');
  const vehicleInputs = [...document.querySelectorAll('input[name="vehicle"]')];
  const serviceInputs = [...document.querySelectorAll('.service-option input[type="checkbox"]')];
  const vehicleLabel = document.getElementById('vehicle-label');
  const vehicleFactor = document.getElementById('vehicle-factor');
  const estimateList = document.getElementById('estimate-list');
  const totalPrice = document.getElementById('total-price');
  const totalDigits = totalPrice.firstChild;
  const durationLabel = document.getElementById('duration-label');
  const leadForm = document.getElementById('lead-form');
  const successPanel = document.getElementById('success-panel');
  let displayedTotal = 0;
  let estimateTotal = 0;
  let totalFrame = 0;
  if (compare && compareRange) {
    const setSplit = () => compare.style.setProperty('--split', `${compareRange.value}%`);
    let hintFrame = 0;
    let hintObserver;
    const stopHint = () => {
      hintObserver?.disconnect();
      cancelAnimationFrame(hintFrame);
      compare.style.removeProperty('--hint-offset');
    };
    compareRange.addEventListener('input', () => {
      stopHint();
      setSplit();
    });
    compareRange.addEventListener('pointerdown', stopHint);
    compareRange.addEventListener('focus', stopHint);
    setSplit();

    if ('IntersectionObserver' in window && !motionPreference.matches) {
      hintObserver = new IntersectionObserver(([entry]) => {
        if (!entry.isIntersecting) return;
        hintObserver.disconnect();
        const start = performance.now() + 260;
        function moveHint(now) {
          if (motionPreference.matches || now >= start + 1400) {
            stopHint();
            return;
          }
          const progress = Math.max(0, (now - start) / 1400);
          const eased = progress * progress * (3 - 2 * progress);
          const offset = -10 * Math.sin(2 * Math.PI * eased);
          compare.style.setProperty('--hint-offset', `${offset}%`);
          hintFrame = requestAnimationFrame(moveHint);
        }
        hintFrame = requestAnimationFrame(moveHint);
      }, { threshold: .42 });
      hintObserver.observe(compare);
    }
  }

  const money = new Intl.NumberFormat('ru-RU');
  const formatMoney = (value) => money.format(value);
  const selectedServices = () => serviceInputs.filter((input) => input.checked);
  const updateEstimate = () => {
    const vehicle = vehicleInputs.find((input) => input.checked);
    const multiplier = Number(vehicle?.value || 1);
    const picked = selectedServices();
    const baseTotal = picked.reduce((sum, input) => sum + Number(input.value), 0);
    const total = Math.round(baseTotal * multiplier / 5) * 5;
    estimateTotal = total;
    const serviceDays = picked.map((input) => Number(input.dataset.days || 1));
    const days = serviceDays.reduce((sum, n) => sum + n, 0);
    const duration = days === 0 ? '—' : days === 1 ? '1 день' : `${days} ${days < 5 ? 'дня' : 'дней'}`;

    vehicleLabel.textContent = vehicle?.dataset.label || 'Седан / Купе';
    vehicleFactor.textContent = `×${multiplier.toFixed(multiplier % 1 ? 2 : 1).replace(/0$/, '').replace(/\.$/, '')}`;
    cancelAnimationFrame(totalFrame);
    const from = displayedTotal;
    const started = performance.now();
    const animateTotal = (now) => {
      const progress = motionPreference.matches || from === total ? 1 : Math.min(1, (now - started) / 320);
      displayedTotal = Math.round(from + (total - from) * (1 - (1 - progress) ** 3));
      totalDigits.nodeValue = `${formatMoney(displayedTotal)} `;
      if (progress < 1) totalFrame = requestAnimationFrame(animateTotal);
    };
    animateTotal(started);
    durationLabel.textContent = duration;

    if (!picked.length) {
      estimateList.innerHTML = '<p class="empty-state">Выберите услуги слева,<br>чтобы собрать смету.</p>';
      return;
    }
    estimateList.replaceChildren(...picked.map((input) => {
      const row = document.createElement('div');
      row.className = 'estimate-item';
      const name = document.createElement('span');
      name.textContent = input.dataset.name;
      const amount = document.createElement('strong');
      amount.textContent = `${formatMoney(Math.round(Number(input.value) * multiplier / 5) * 5)} BYN`;
      row.append(name, amount);
      return row;
    }));
  };

  vehicleInputs.forEach((input) => input.addEventListener('change', () => {
    document.querySelectorAll('.vehicle-option').forEach((option) => option.classList.toggle('is-selected', option.contains(input) && input.checked));
    updateEstimate();
  }));
  serviceInputs.forEach((input) => input.addEventListener('change', updateEstimate));
  updateEstimate();

  leadForm?.addEventListener('submit', (event) => {
    event.preventDefault();
    if (!selectedServices().length) {
      const firstOption = serviceInputs[0];
      firstOption?.focus();
      document.querySelector('.service-group legend')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      const existing = document.getElementById('service-validation');
      if (!existing) {
        const note = document.createElement('p');
        note.id = 'service-validation';
        note.className = 'validation-note';
        note.setAttribute('role', 'alert');
        note.textContent = 'Сначала выберите хотя бы одну услугу.';
        document.querySelector('.service-group legend')?.after(note);
      }
      return;
    }
    document.getElementById('service-validation')?.remove();
    if (!leadForm.reportValidity()) return;
    const data = new FormData(leadForm);
    const name = String(data.get('name') || '').trim();
    const car = String(data.get('car') || '').trim();
    const number = `KD-${Math.floor(1000 + Math.random() * 9000)}`;
    document.getElementById('success-name').textContent = name.split(/\s+/)[0];
    document.getElementById('ticket-number').textContent = number;
    document.getElementById('success-car').textContent = car;
    document.getElementById('success-price').textContent = `${formatMoney(estimateTotal)} BYN`;
    leadForm.hidden = true;
    successPanel.hidden = false;
    successPanel.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  });

  document.getElementById('edit-request')?.addEventListener('click', () => {
    successPanel.hidden = true;
    leadForm.hidden = false;
    leadForm.scrollIntoView({ behavior: 'smooth', block: 'center' });
  });

  if ('IntersectionObserver' in window && !motionPreference.matches) {
    const revealObserver = new IntersectionObserver((entries) => {
      let rowDelay = 0;
      entries.forEach(({ target, isIntersecting }) => {
        if (!isIntersecting) return;
        revealObserver.unobserve(target);
        if (target.matches('.service-option')) {
          target.style.setProperty('--reveal-delay', `${rowDelay}ms`);
          rowDelay += 45;
        }
        target.classList.remove('studio-awaiting');
        target.classList.add('studio-reveal');
      });
    }, { threshold: .12 });
    document.querySelectorAll('.section-heading, .compare-frame, .service-option').forEach(element => {
      // The first screen stays visible while its photos and fonts load.
      if (element.getBoundingClientRect().top >= window.innerHeight) {
        element.classList.add('studio-awaiting');
      }
      revealObserver.observe(element);
    });
  }

  const hero = document.querySelector('#hero');
  const header = document.querySelector('.site-header');
  const blueprint = document.querySelector('#hero-blueprint');
  const heroCurves = [...document.querySelectorAll('[data-hero-curve]')];
  const scrollHint = document.querySelector('#hero-scroll-hint');
  let currentProgress = 0;
  let targetProgress = 0;
  let heroFrame = 0;

  function revealDistance() {
    return Math.max(1, Math.min(hero.getBoundingClientRect().height * .38, window.innerHeight * .55));
  }

  function heroScrollProgress() {
    const rect = hero.getBoundingClientRect();
    const initialTop = header.getBoundingClientRect().height;
    return Math.min(1, Math.max(0, (initialTop - rect.top) / revealDistance()));
  }
  function applyHeroProgress(progress) {
    hero.style.setProperty('--hero-progress', String(progress));
    const controlY = 158 - 270 * progress;
    const curve = `M0 158Q600 ${controlY.toFixed(2)} 1200 158`;
    heroCurves.forEach(path => path.setAttribute('d', curve));
    hero.classList.toggle('is-revealed', progress > 0);
    blueprint.setAttribute('aria-hidden', String(progress === 0));
  }

  function animateHero() {
    heroFrame = 0;
    if (motionPreference.matches || Math.abs(targetProgress - currentProgress) < .001) {
      currentProgress = targetProgress;
    } else {
      currentProgress += (targetProgress - currentProgress) * .08;
    }
    applyHeroProgress(currentProgress);
    if (currentProgress !== targetProgress) heroFrame = requestAnimationFrame(animateHero);
  }

  function updateHeroTarget(immediate = false) {
    targetProgress = window.scrollY <= 0 ? 0 : heroScrollProgress();
    if (immediate === true || motionPreference.matches || window.scrollY <= 0) {
      cancelAnimationFrame(heroFrame);
      heroFrame = 0;
      currentProgress = targetProgress;
      applyHeroProgress(currentProgress);
    } else if (!heroFrame && currentProgress !== targetProgress) {
      heroFrame = requestAnimationFrame(animateHero);
    }
  }

  if (hero && header && blueprint && scrollHint) {
    scrollHint.addEventListener('click', () => window.scrollTo({ top: revealDistance(), behavior: motionPreference.matches ? 'instant' : 'smooth' }));
    window.addEventListener('scroll', updateHeroTarget, { passive: true });
    window.addEventListener('resize', updateHeroTarget, { passive: true });
    motionPreference.addEventListener('change', () => updateHeroTarget(true));
    updateHeroTarget(true);
  }
  const year = document.getElementById('footer-year');
  if (year) year.textContent = new Date().getFullYear();
  document.querySelectorAll('[data-demo-contact]').forEach((link) => {
    link.addEventListener('click', (event) => {
      event.preventDefault();
      document.getElementById('calculator')?.scrollIntoView({ behavior: 'smooth' });
      document.querySelector('#lead-form input[name="contact"]')?.focus({ preventScroll: true });
    });
  });
})();
