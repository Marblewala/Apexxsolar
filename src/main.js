document.documentElement.classList.add('js');

const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

/* --------------------------------------------------------------------------
   Header and mobile navigation
   -------------------------------------------------------------------------- */
function initNavigation() {
  const header = document.querySelector('.site-header');
  const nav = document.getElementById('primaryNav');
  const toggle = document.querySelector('.nav-toggle');

  const closeNav = () => {
    if (!nav || !toggle) return;
    nav.classList.remove('is-open');
    document.body.classList.remove('nav-open');
    toggle.setAttribute('aria-expanded', 'false');
    toggle.setAttribute('aria-label', 'Open menu');
  };

  if (toggle && nav) {
    toggle.addEventListener('click', () => {
      const open = nav.classList.toggle('is-open');
      document.body.classList.toggle('nav-open', open);
      toggle.setAttribute('aria-expanded', String(open));
      toggle.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
    });

    nav.querySelectorAll('a').forEach((link) => link.addEventListener('click', closeNav));

    document.addEventListener('click', (event) => {
      if (!nav.classList.contains('is-open')) return;
      if (nav.contains(event.target) || toggle.contains(event.target)) return;
      closeNav();
    });

    document.addEventListener('keydown', (event) => {
      if (event.key === 'Escape') closeNav();
    });

    window.addEventListener('resize', () => {
      if (window.innerWidth > 1120) closeNav();
    });
  }

  if (header) {
    const setHeaderState = () => header.classList.toggle('is-scrolled', window.scrollY > 8);
    setHeaderState();
    window.addEventListener('scroll', setHeaderState, { passive: true });
  }
}

/* --------------------------------------------------------------------------
   Scroll reveal
   -------------------------------------------------------------------------- */
function initReveal() {
  const elements = Array.from(document.querySelectorAll('.reveal'));
  if (!elements.length) return;

  if (!('IntersectionObserver' in window) || prefersReducedMotion.matches) {
    elements.forEach((element) => element.classList.add('is-visible'));
    return;
  }

  const observer = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        entry.target.classList.add('is-visible');
        observer.unobserve(entry.target);
      });
    },
    { threshold: 0.1, rootMargin: '0px 0px -40px 0px' }
  );

  elements.forEach((element) => observer.observe(element));
}

/* --------------------------------------------------------------------------
   Solar load calculator
   -------------------------------------------------------------------------- */
function initCalculator() {
  const form = document.getElementById('loadCalculator');
  if (!form) return;

  const result = document.getElementById('calcResult');
  const announce = document.getElementById('calcAnnounce');
  const resetButton = document.getElementById('resetCalc');
  const waButton = document.getElementById('calcWhatsApp');

  // Rajasthan planning assumptions. Final sizing is confirmed by a site survey.
  const ONGRID_YIELD = 3.6; // kWh generated per kW per day (4.5 sun hours x system losses)
  const HYBRID_YIELD = 3.1; // lower yield to account for battery charging losses
  const RATE_ONGRID = 60000;
  const RATE_HYBRID = 70000;
  const DAYS_PER_MONTH = 30;
  const numberFormat = new Intl.NumberFormat('en-IN');

  const defaults = {
    bulbQty: 5,
    bulbHours: 5,
    tubeQty: 2,
    tubeHours: 6,
    acQty: 1,
    acHours: 4,
    coolerQty: 1,
    coolerHours: 6,
    fanQty: 2,
    fanHours: 8,
    pressQty: 1,
    fridgeQty: 1,
    tariff: 8,
  };

  const readNumber = (id) => {
    const input = document.getElementById(id);
    if (!input) return 0;
    const value = parseFloat(input.value);
    return Number.isFinite(value) && value > 0 ? value : 0;
  };

  const roundUpHalf = (value) => Math.ceil((value - 1e-9) * 2) / 2;
  const formatRupees = (value) => `₹${numberFormat.format(Math.round(value))}`;
  const formatEnergy = (value) => {
    if (value <= 0) return '0';
    if (value < 10) return String(Number(value.toFixed(2)));
    return value.toFixed(1);
  };
  const formatKw = (value) =>
    value >= 100 ? value.toFixed(0) : value >= 10 ? value.toFixed(1) : value.toFixed(2);
  // Units are shown and billed with the same rounding, so the figures and notes always agree.
  const roundUnits = (value) => {
    if (value <= 0) return 0;
    return value < 10 ? Number(value.toFixed(2)) : Math.round(value);
  };
  const formatUnits = (value) => {
    const units = roundUnits(value);
    return units < 10 ? String(units) : numberFormat.format(units);
  };
  const formatTariff = (value) => `₹${Number(value.toFixed(2))}`;

  const getRows = () =>
    Array.from(form.querySelectorAll('.calc-row')).map((row) => {
      const name = row.dataset.name;
      const watt = parseFloat(row.dataset.watt) || 0;
      const qty =
        row.dataset.qtyFixed !== undefined
          ? parseFloat(row.dataset.qtyFixed) || 0
          : readNumber(row.dataset.qtyId);
      const hours =
        row.dataset.hoursFixed !== undefined
          ? parseFloat(row.dataset.hoursFixed) || 0
          : readNumber(row.dataset.hoursId);
      const kwh = (watt * qty * hours) / 1000;
      const connectedKw = (watt * qty) / 1000;

      return {
        row,
        name,
        watt,
        qty,
        hours,
        kwh,
        connectedKw,
        color: row.dataset.color || '#FFB703',
        useEl: document.getElementById(row.dataset.useId),
      };
    });

  const updateCalculator = () => {
    const rows = getRows();
    let dailyKwh = 0;
    let connectedKw = 0;

    rows.forEach((item) => {
      dailyKwh += item.kwh;
      connectedKw += item.connectedKw;
      if (item.useEl) {
        item.useEl.textContent = item.kwh > 0.0005 ? `${formatEnergy(item.kwh)} kWh/day` : '—';
      }
    });

    const averageKw = dailyKwh / 24;
    const onGridKw = dailyKwh > 0 ? Math.max(1, roundUpHalf(dailyKwh / ONGRID_YIELD)) : 0;
    const hybridKw = dailyKwh > 0 ? Math.max(1, roundUpHalf(dailyKwh / HYBRID_YIELD)) : 0;
    // Suggested capacity based on average load (×2.1). Formula is not shown to the user.
    const avgLoadKw = dailyKwh > 0 ? Math.max(1, roundUpHalf(averageKw * 2.1)) : 0;
    const onGridGenKwh = onGridKw * ONGRID_YIELD;
    const hybridGenKwh = hybridKw * HYBRID_YIELD;
    const avgLoadGenKwh = avgLoadKw * ONGRID_YIELD;
    const tariff = readNumber('tariff');
    const monthlyUnits = dailyKwh * DAYS_PER_MONTH;
    const currentBill = roundUnits(monthlyUnits) * tariff;
    // Savings follow the suggested systems' generation, not the full daily use.
    const onGridMonthlyUnits = onGridGenKwh * DAYS_PER_MONTH;
    const hybridMonthlyUnits = hybridGenKwh * DAYS_PER_MONTH;
    const avgLoadMonthlyUnits = avgLoadGenKwh * DAYS_PER_MONTH;
    const monthlySaving = roundUnits(onGridMonthlyUnits) * tariff;
    const hybridSaving = roundUnits(hybridMonthlyUnits) * tariff;
    const avgLoadSaving = roundUnits(avgLoadMonthlyUnits) * tariff;

    const averageEl = document.getElementById('resAverage');
    const connectedEl = document.getElementById('resConnected');
    const dailyEl = document.getElementById('resDaily');
    const onGridKwEl = document.getElementById('resOnGridKw');
    const hybridKwEl = document.getElementById('resHybridKw');
    const onGridGenEl = document.getElementById('resOnGridGen');
    const hybridGenEl = document.getElementById('resHybridGen');
    const onGridCostEl = document.getElementById('resOnGridCost');
    const hybridCostEl = document.getElementById('resHybridCost');
    const avgLoadKwEl = document.getElementById('resAvgLoadKw');
    const avgLoadGenEl = document.getElementById('resAvgLoadGen');
    const avgLoadCostEl = document.getElementById('resAvgLoadCost');
    const onGridSavingEl = document.getElementById('resOnGridSaving');
    const hybridSavingEl = document.getElementById('resHybridSaving');
    const avgLoadSavingEl = document.getElementById('resAvgLoadSaving');
    const monthlyEl = document.getElementById('resMonthly');
    const billEl = document.getElementById('resBill');
    const savingEl = document.getElementById('resSaving');
    const savingDetailEl = document.getElementById('resSavingDetail');

    if (averageEl) averageEl.textContent = formatKw(averageKw);
    if (connectedEl) connectedEl.textContent = connectedKw.toFixed(2);
    if (dailyEl) dailyEl.textContent = formatEnergy(dailyKwh);
    if (monthlyEl) monthlyEl.textContent = formatUnits(monthlyUnits);
    if (billEl) billEl.textContent = formatRupees(currentBill);
    if (savingEl) savingEl.textContent = formatRupees(monthlySaving);
    if (savingDetailEl) {
      if (dailyKwh <= 0) {
        savingDetailEl.textContent = 'Add appliances to see your estimated monthly bill and savings.';
      } else if (tariff <= 0) {
        savingDetailEl.textContent = 'Enter your electricity tariff to see the bill and saving.';
      } else {
        savingDetailEl.textContent = `Current bill uses ${formatUnits(monthlyUnits)} units. Saving uses the ${onGridKw.toFixed(1)} kW on-grid system's ${formatUnits(onGridMonthlyUnits)} units a month, both at ${formatTariff(tariff)} per unit.`;
      }
    }

    if (dailyKwh > 0) {
      if (onGridKwEl) onGridKwEl.textContent = onGridKw.toFixed(1);
      if (hybridKwEl) hybridKwEl.textContent = hybridKw.toFixed(1);
      if (avgLoadKwEl) avgLoadKwEl.textContent = avgLoadKw.toFixed(1);
      if (onGridGenEl) onGridGenEl.textContent = `Generates about ${formatEnergy(onGridGenKwh)} kWh/day`;
      if (hybridGenEl) hybridGenEl.textContent = `Generates about ${formatEnergy(hybridGenKwh)} kWh/day`;
      if (avgLoadGenEl) avgLoadGenEl.textContent = `Generates about ${formatEnergy(avgLoadGenKwh)} kWh/day`;
      if (onGridCostEl) onGridCostEl.textContent = `Est. cost from ${formatRupees(onGridKw * RATE_ONGRID)}`;
      if (hybridCostEl) hybridCostEl.textContent = `Est. cost from ${formatRupees(hybridKw * RATE_HYBRID)}`;
      if (avgLoadCostEl) avgLoadCostEl.textContent = `Est. cost from ${formatRupees(avgLoadKw * RATE_ONGRID)}`;
      if (onGridSavingEl) onGridSavingEl.textContent = tariff > 0 ? `Est. monthly bill saving: ${formatRupees(monthlySaving)}` : 'Enter tariff to see saving';
      if (hybridSavingEl) hybridSavingEl.textContent = tariff > 0 ? `Est. monthly bill saving: ${formatRupees(hybridSaving)}` : 'Enter tariff to see saving';
      if (avgLoadSavingEl) avgLoadSavingEl.textContent = tariff > 0 ? `Est. monthly bill saving: ${formatRupees(avgLoadSaving)}` : 'Enter tariff to see saving';
    } else {
      if (onGridKwEl) onGridKwEl.textContent = '—';
      if (hybridKwEl) hybridKwEl.textContent = '—';
      if (avgLoadKwEl) avgLoadKwEl.textContent = '—';
      if (onGridGenEl) onGridGenEl.textContent = 'Add an appliance to see generation';
      if (hybridGenEl) hybridGenEl.textContent = 'Add an appliance to see generation';
      if (avgLoadGenEl) avgLoadGenEl.textContent = 'Add an appliance to see generation';
      if (onGridCostEl) onGridCostEl.textContent = 'Add an appliance to see a size';
      if (hybridCostEl) hybridCostEl.textContent = 'Add an appliance to see a size';
      if (avgLoadCostEl) avgLoadCostEl.textContent = 'Add an appliance to see a size';
      if (onGridSavingEl) onGridSavingEl.textContent = 'Add an appliance to see saving';
      if (hybridSavingEl) hybridSavingEl.textContent = 'Add an appliance to see saving';
      if (avgLoadSavingEl) avgLoadSavingEl.textContent = 'Add an appliance to see saving';
    }

    // Energy mix bar + legend (top four uses, the rest grouped as "Other")
    const mixBar = document.getElementById('mixBar');
    const mixLegend = document.getElementById('mixLegend');
    if (mixBar && mixLegend) {
      mixBar.innerHTML = '';
      mixLegend.innerHTML = '';

      const activeRows = rows.filter((item) => item.kwh > 0.0005).sort((a, b) => b.kwh - a.kwh);

      if (!activeRows.length) {
        const empty = document.createElement('span');
        empty.className = 'mix-empty';
        empty.textContent = 'Add appliances to see your daily energy mix.';
        mixBar.appendChild(empty);
      } else {
        const topRows = activeRows.slice(0, 4);
        const otherKwh = activeRows.slice(4).reduce((sum, item) => sum + item.kwh, 0);
        const segments = [...topRows];
        if (otherKwh > 0.0005) {
          segments.push({ name: 'Other', kwh: otherKwh, color: 'rgba(255,255,255,.32)' });
        }

        segments.forEach((segment) => {
          const width = (segment.kwh / dailyKwh) * 100;

          const bar = document.createElement('span');
          bar.className = 'mix-seg';
          bar.style.width = `${width}%`;
          bar.style.background = segment.color;
          bar.title = `${segment.name}: ${formatEnergy(segment.kwh)} kWh/day`;
          mixBar.appendChild(bar);

          const legendItem = document.createElement('li');
          const dot = document.createElement('span');
          dot.className = 'mix-dot';
          dot.style.background = segment.color;
          const text = document.createElement('span');
          text.textContent = `${segment.name} · ${formatEnergy(segment.kwh)} kWh/day`;
          legendItem.append(dot, text);
          mixLegend.appendChild(legendItem);
        });
      }
    }

    // WhatsApp estimate link
    if (waButton) {
      let message;
      if (dailyKwh > 0) {
        message = [
          'Hello APEXX Solar Energy, I used your load calculator.',
          '',
          `Average load: ${formatKw(averageKw)} kW`,
          `Connected load if all appliances run together: ${connectedKw.toFixed(2)} kW`,
          `Daily requirement: ${formatEnergy(dailyKwh)} kWh/day`,
          `Monthly units (30 days): ${formatUnits(monthlyUnits)} units`,
          ...(tariff > 0
            ? [
                `Electricity tariff: ${formatTariff(tariff)} per unit`,
                `Estimated current monthly bill: ${formatRupees(currentBill)} per month (without solar)`,
                `Estimated monthly bill savings: ${formatRupees(monthlySaving)} per month (from the ${onGridKw.toFixed(1)} kW on-grid system)`,
              ]
            : [`Electricity tariff: not entered`]),
          '',
          `Suggested On-Grid Solar: ${onGridKw.toFixed(1)} kW to generate about ${formatEnergy(onGridGenKwh)} kWh/day (estimated from ${formatRupees(onGridKw * RATE_ONGRID)})`,
          `Suggested On-Grid + Battery Inverter: ${hybridKw.toFixed(1)} kW to generate about ${formatEnergy(hybridGenKwh)} kWh/day (estimated from ${formatRupees(hybridKw * RATE_HYBRID)})`,
          `Suggested based on average load: ${avgLoadKw.toFixed(1)} kW to generate about ${formatEnergy(avgLoadGenKwh)} kWh/day (estimated from ${formatRupees(avgLoadKw * RATE_ONGRID)})`,
          '',
          'Please review my solar requirement.',
        ].join('\n');
      } else {
        message = 'Hello APEXX Solar Energy, I would like help calculating my solar requirement.';
      }
      waButton.href = `https://wa.me/919214986356?text=${encodeURIComponent(message)}`;
    }

    return {
      dailyKwh,
      averageKw,
      connectedKw,
      onGridKw,
      hybridKw,
      avgLoadKw,
      onGridGenKwh,
      hybridGenKwh,
      avgLoadGenKwh,
      tariff,
      monthlyUnits,
      currentBill,
      onGridMonthlyUnits,
      monthlySaving,
      hybridSaving,
      avgLoadSaving,
    };
  };

  const normalizeInput = (input) => {
    const min = parseFloat(input.min);
    const max = parseFloat(input.max);
    let value = parseFloat(input.value);
    if (!Number.isFinite(value)) value = Number.isFinite(min) ? min : 0;
    if (Number.isFinite(min)) value = Math.max(min, value);
    if (Number.isFinite(max)) value = Math.min(max, value);

    if (input.dataset.integer === 'true') {
      input.value = String(Math.round(value));
    } else {
      const step = parseFloat(input.step) || 1;
      input.value = step < 1 ? String(Number(value.toFixed(1))) : String(Math.round(value));
    }
  };

  form.addEventListener('input', (event) => {
    if (event.target.matches('input')) updateCalculator();
  });

  form.addEventListener('focusout', (event) => {
    if (!event.target.matches('input[type="number"]')) return;
    normalizeInput(event.target);
    updateCalculator();
  });

  form.addEventListener('click', (event) => {
    const button = event.target.closest('.stepper button');
    if (!button) return;

    const input = document.getElementById(button.dataset.target);
    if (!input) return;

    const min = parseFloat(input.min);
    const max = parseFloat(input.max);
    const step = parseFloat(button.dataset.step || input.step) || 1;
    let value = parseFloat(input.value);
    if (!Number.isFinite(value)) value = 0;

    value += step;
    if (Number.isFinite(min)) value = Math.max(min, value);
    if (Number.isFinite(max)) value = Math.min(max, value);

    if (input.dataset.integer === 'true' || step >= 1) {
      input.value = String(Math.round(value));
    } else {
      input.value = String(Number(value.toFixed(1)));
    }

    input.dispatchEvent(new Event('input', { bubbles: true }));
  });

  form.addEventListener('submit', (event) => {
    event.preventDefault();
    const summary = updateCalculator();

    if (result) {
      if (!prefersReducedMotion.matches) {
        result.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      }
      result.classList.remove('is-pulsing');
      // Restart the pulse animation
      void result.offsetWidth;
      result.classList.add('is-pulsing');
      window.setTimeout(() => result.classList.remove('is-pulsing'), 900);
    }

    if (announce) {
      if (summary.dailyKwh > 0) {
        const billText =
          summary.tariff > 0
            ? `Electricity tariff ${formatTariff(summary.tariff)} per unit. Estimated current monthly bill ${formatRupees(summary.currentBill)}. Estimated monthly bill savings from the suggested on-grid system, generating about ${formatUnits(summary.onGridMonthlyUnits)} units a month, ${formatRupees(summary.monthlySaving)}.`
            : 'Electricity tariff not entered, so the bill and savings are not estimated.';
        announce.textContent = `Average load ${formatKw(summary.averageKw)} kilowatts. Daily requirement ${formatEnergy(summary.dailyKwh)} kilowatt hours per day. Monthly units ${formatUnits(summary.monthlyUnits)} over 30 days. Connected load ${summary.connectedKw.toFixed(2)} kilowatts. ${billText} Suggested on-grid system ${summary.onGridKw.toFixed(1)} kilowatts, generating about ${formatEnergy(summary.onGridGenKwh)} kilowatt hours per day. Suggested on-grid plus battery system ${summary.hybridKw.toFixed(1)} kilowatts, generating about ${formatEnergy(summary.hybridGenKwh)} kilowatt hours per day. Suggested based on average load ${summary.avgLoadKw.toFixed(1)} kilowatts, generating about ${formatEnergy(summary.avgLoadGenKwh)} kilowatt hours per day. Estimated monthly bill saving from that system ${formatRupees(summary.avgLoadSaving)}.`;
      } else {
        announce.textContent = 'Add at least one appliance to calculate your solar requirement.';
      }
    }
  });

  if (resetButton) {
    resetButton.addEventListener('click', () => {
      Object.entries(defaults).forEach(([id, value]) => {
        const input = document.getElementById(id);
        if (input) input.value = String(value);
      });

      updateCalculator();
      if (announce) announce.textContent = 'Calculator reset to a typical home.';
    });
  }

  updateCalculator();
}

/* --------------------------------------------------------------------------
   Contact form: hands the enquiry to WhatsApp with a ready-to-send message
   -------------------------------------------------------------------------- */
function initContactForm() {
  const form = document.getElementById('contactForm');
  if (!form) return;

  const status = document.getElementById('formStatus');
  const phoneInput = form.elements['phone'];

  if (phoneInput) {
    phoneInput.addEventListener('input', () => phoneInput.setCustomValidity(''));
  }

  form.addEventListener('submit', (event) => {
    event.preventDefault();

    if (phoneInput) {
      const digits = phoneInput.value.replace(/\D/g, '');
      if (digits.length < 10 || digits.length > 12) {
        phoneInput.setCustomValidity('Please enter a valid 10-digit mobile number.');
        phoneInput.reportValidity();
        return;
      }
      phoneInput.setCustomValidity('');
    }

    if (!form.checkValidity()) {
      form.reportValidity();
      return;
    }

    const data = new FormData(form);
    const interestSelect = form.elements['interest'];
    const interestLabel =
      interestSelect && interestSelect.selectedOptions[0]
        ? interestSelect.selectedOptions[0].textContent.trim()
        : '';

    const lines = [
      'Hello APEXX Solar Energy,',
      '',
      'I would like to discuss a solar installation.',
      `Name: ${String(data.get('fullName') || '').trim()}`,
      `Phone: ${String(data.get('phone') || '').trim()}`,
    ];

    const city = String(data.get('city') || '').trim();
    const bill = String(data.get('bill') || '').trim();
    const notes = String(data.get('message') || '').trim();

    if (city) lines.push(`City / village: ${city}`);
    if (interestLabel) lines.push(`Interested in: ${interestLabel}`);
    if (bill) lines.push(`Average monthly electricity bill: ${bill}`);
    if (notes) lines.push(`Message: ${notes}`);
    lines.push('', 'Please contact me.');

    const url = `https://wa.me/919214986356?text=${encodeURIComponent(lines.join('\n'))}`;

    if (status) {
      status.innerHTML =
        'Opening WhatsApp with your enquiry… If nothing opens, <a href="tel:+919214986356">call 92149 86356</a>.';
      status.classList.add('is-visible');
    }

    const opened = window.open(url, '_blank');
    if (opened) {
      opened.opener = null;
    } else {
      window.location.href = url;
    }
  });
}

/* --------------------------------------------------------------------------
   Preselect the contact form interest from a link such as ?system=on-grid
   -------------------------------------------------------------------------- */
function initInterestPrefill() {
  const select = document.getElementById('interest');
  if (!select) return;

  const system = new URLSearchParams(window.location.search).get('system');
  const allowed = ['off-grid', 'on-grid', 'hybrid'];
  if (!system || !allowed.includes(system)) return;

  const hasOption = Array.from(select.options).some((option) => option.value === system);
  if (hasOption) select.value = system;
}

initNavigation();
initReveal();
initCalculator();
initContactForm();
initInterestPrefill();
