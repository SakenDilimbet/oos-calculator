(function () {
  "use strict";

  const STORAGE_KEY = "oos-calculator-v1";
  const OOS_TARGET_NORM = 2;

  const DEFAULTS = {
    revenue: 5000000,
    oos: 8,
    margin: 28,
    currency: "KZT",
  };

  const els = {
    revenue: document.getElementById("revenue"),
    oos: document.getElementById("oos"),
    oosRange: document.getElementById("oos-range"),
    margin: document.getElementById("margin"),
    currency: document.getElementById("currency"),
    currencySuffix: document.getElementById("currency-suffix"),
    lostRevenueMonth: document.getElementById("lost-revenue-month"),
    lostRevenueYear: document.getElementById("lost-revenue-year"),
    lostProfitMonth: document.getElementById("lost-profit-month"),
    lostProfitYear: document.getElementById("lost-profit-year"),
    oosImpact: document.getElementById("oos-impact-value"),
    formulaHint: document.getElementById("formula-hint"),
    insight: document.getElementById("insight"),
    insightText: document.getElementById("insight-text"),
    printBtn: document.getElementById("print-btn"),
    resetBtn: document.getElementById("reset-btn"),
  };

  const currencySymbols = {
    RUB: "₽",
    USD: "$",
    EUR: "€",
    KZT: "₸",
  };

  function parseMoney(raw) {
    const cleaned = String(raw).replace(/\s/g, "").replace(",", ".");
    const value = parseFloat(cleaned);
    return Number.isFinite(value) && value >= 0 ? value : NaN;
  }

  function parsePercent(input) {
    const value = parseFloat(input.value);
    return Number.isFinite(value) ? value : NaN;
  }

  function formatMoney(amount, currencyCode) {
    if (!Number.isFinite(amount)) return "—";
    return new Intl.NumberFormat("ru-RU", {
      style: "currency",
      currency: currencyCode,
      maximumFractionDigits: 0,
    }).format(amount);
  }

  function formatMoneyInput(value) {
    if (!Number.isFinite(value) || value === 0) return "";
    return new Intl.NumberFormat("ru-RU", {
      maximumFractionDigits: 0,
    }).format(value);
  }

  function formatPct(value, digits) {
    if (!Number.isFinite(value)) return "—";
    return `${value.toLocaleString("ru-RU", { maximumFractionDigits: digits ?? 1 })}%`;
  }

  function calculateResults(revenue, oosPercent, marginPercent) {
    const lostRevenueMonth = revenue * (oosPercent / 100);
    const lostProfitMonth = lostRevenueMonth * (marginPercent / 100);

    return {
      lostRevenueMonth,
      lostRevenueYear: lostRevenueMonth * 12,
      lostProfitMonth,
      lostProfitYear: lostProfitMonth * 12,
      oosImpactPct: oosPercent,
    };
  }

  function calculateRecovery(revenue, oosPercent, marginPercent) {
    const reducibleOos = Math.max(0, oosPercent - OOS_TARGET_NORM);
    const extraRevenueMonth = revenue * (reducibleOos / 100);
    const extraProfitMonth = extraRevenueMonth * (marginPercent / 100);

    return {
      reducibleOos,
      extraRevenueMonth,
      extraRevenueYear: extraRevenueMonth * 12,
      extraProfitMonth,
      extraProfitYear: extraProfitMonth * 12,
    };
  }

  function buildInsight(revenue, oosPercent, marginPercent, currencyCode, results) {
    if (!Number.isFinite(revenue) || revenue <= 0) {
      return { html: "Укажите среднемесячный оборот больше нуля.", warning: true };
    }

    if (!Number.isFinite(oosPercent) || oosPercent < 0 || oosPercent > 50) {
      return { html: "Укажите уровень Out-of-Stock от 0 до 50%.", warning: true };
    }

    if (!Number.isFinite(marginPercent) || marginPercent <= 0 || marginPercent > 100) {
      return { html: "Укажите маржинальность от 0,1 до 100%.", warning: true };
    }

    const recovery = calculateRecovery(revenue, oosPercent, marginPercent);

    if (oosPercent <= OOS_TARGET_NORM) {
      return {
        html:
          `Ваш OOS <strong>${formatPct(oosPercent)}</strong> — на уровне или ниже отраслевой нормы ` +
          `<strong>${formatPct(OOS_TARGET_NORM)}</strong>. Поддерживайте доступность товара, ` +
          `чтобы не терять <strong>${formatMoney(results.lostProfitYear, currencyCode)}</strong> прибыли в год.`,
        warning: false,
      };
    }

    return {
      html:
        `При снижении Out-of-Stock до нормы в <strong>${formatPct(OOS_TARGET_NORM)}</strong> ` +
        `вы заработаете на <strong>${formatMoney(recovery.extraProfitYear, currencyCode)}</strong> больше в год ` +
        `(<strong>${formatMoney(recovery.extraProfitMonth, currencyCode)}</strong> в месяц) ` +
        `и вернёте <strong>${formatMoney(recovery.extraRevenueYear, currencyCode)}</strong> выручки.`,
      warning: false,
    };
  }

  function updateFormulaHint(oosPercent, marginPercent) {
    if (!Number.isFinite(oosPercent) || !Number.isFinite(marginPercent)) {
      els.formulaHint.textContent =
        "Упущенная выручка = оборот × уровень OOS · Прибыль = выручка × маржа";
      return;
    }

    els.formulaHint.textContent =
      `При OOS ${formatPct(oosPercent)} и марже ${formatPct(marginPercent)}: ` +
      `потери ≈ ${formatPct(oosPercent)} выручки и ${formatPct((oosPercent * marginPercent) / 100)} прибыли от оборота`;
  }

  function flashUpdate(nodes) {
    nodes.forEach((node) => {
      node.classList.add("is-updating");
      requestAnimationFrame(() => node.classList.remove("is-updating"));
    });
  }

  function readState() {
    return {
      revenue: parseMoney(els.revenue.value),
      oos: parsePercent(els.oos),
      margin: parsePercent(els.margin),
      currency: els.currency.value,
    };
  }

  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(readState()));
    } catch (_) {
      /* ignore */
    }
  }

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return false;

      const data = JSON.parse(raw);
      if (Number.isFinite(data.revenue) && data.revenue > 0) {
        els.revenue.value = formatMoneyInput(data.revenue);
      }
      if (Number.isFinite(data.oos)) {
        els.oos.value = data.oos;
        els.oosRange.value = Math.min(30, Math.max(0, data.oos));
      }
      if (Number.isFinite(data.margin)) els.margin.value = data.margin;
      if (data.currency) els.currency.value = data.currency;
      return true;
    } catch (_) {
      return false;
    }
  }

  function applyDefaults() {
    els.revenue.value = formatMoneyInput(DEFAULTS.revenue);
    els.oos.value = DEFAULTS.oos;
    els.oosRange.value = DEFAULTS.oos;
    els.margin.value = DEFAULTS.margin;
    els.currency.value = DEFAULTS.currency;
  }

  function calculate() {
    const revenue = parseMoney(els.revenue.value);
    const oosPercent = parsePercent(els.oos);
    const marginPercent = parsePercent(els.margin);
    const currencyCode = els.currency.value;
    const symbol = currencySymbols[currencyCode] || currencyCode;

    els.currencySuffix.textContent = symbol;
    updateFormulaHint(oosPercent, marginPercent);

    const valueNodes = [
      els.lostRevenueMonth,
      els.lostRevenueYear,
      els.lostProfitMonth,
      els.lostProfitYear,
      els.oosImpact,
    ];

    const valid =
      Number.isFinite(revenue) &&
      revenue > 0 &&
      Number.isFinite(oosPercent) &&
      oosPercent >= 0 &&
      oosPercent <= 50 &&
      Number.isFinite(marginPercent) &&
      marginPercent > 0 &&
      marginPercent <= 100;

    if (!valid) {
      valueNodes.forEach((n) => (n.textContent = "—"));
      const emptyResults = { lostProfitYear: NaN };
      const insight = buildInsight(revenue, oosPercent, marginPercent, currencyCode, emptyResults);
      els.insightText.innerHTML = insight.html;
      els.insight.classList.toggle("insight--warning", insight.warning);
      saveState();
      return;
    }

    const results = calculateResults(revenue, oosPercent, marginPercent);

    flashUpdate(valueNodes);

    els.lostRevenueMonth.textContent = formatMoney(results.lostRevenueMonth, currencyCode);
    els.lostRevenueYear.textContent = formatMoney(results.lostRevenueYear, currencyCode);
    els.lostProfitMonth.textContent = formatMoney(results.lostProfitMonth, currencyCode);
    els.lostProfitYear.textContent = formatMoney(results.lostProfitYear, currencyCode);
    els.oosImpact.textContent = formatPct(results.oosImpactPct);

    const insight = buildInsight(revenue, oosPercent, marginPercent, currencyCode, results);
    els.insightText.innerHTML = insight.html;
    els.insight.classList.toggle("insight--warning", insight.warning);

    saveState();
  }

  function onMoneyBlur(input) {
    const value = parseMoney(input.value);
    if (Number.isFinite(value)) {
      input.value = formatMoneyInput(value);
    }
    calculate();
  }

  function syncOosFromRange() {
    els.oos.value = els.oosRange.value;
    calculate();
  }

  function syncOosFromInput() {
    let val = parseFloat(els.oos.value);
    if (!Number.isFinite(val)) val = DEFAULTS.oos;
    val = Math.min(50, Math.max(0, val));
    els.oos.value = val;
    els.oosRange.value = Math.min(30, val);
    calculate();
  }

  function onReset() {
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch (_) {
      /* ignore */
    }
    applyDefaults();
    calculate();
  }

  els.revenue.addEventListener("input", calculate);
  els.revenue.addEventListener("blur", () => onMoneyBlur(els.revenue));
  els.oos.addEventListener("input", syncOosFromInput);
  els.oosRange.addEventListener("input", syncOosFromRange);
  els.margin.addEventListener("input", calculate);
  els.currency.addEventListener("change", calculate);
  els.printBtn.addEventListener("click", () => window.print());
  els.resetBtn.addEventListener("click", onReset);

  if (!loadState()) {
    applyDefaults();
  }
  calculate();
})();
