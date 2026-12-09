// Injected into the page under test. Measures what one setting's CSS rules change.
window.__ytdc = {
  rulesFor(attr, value) {
    const sheet = document.getElementById('ytdc-style')?.sheet;
    if (!sheet) return [];
    const tag = value === undefined ? `[${attr}]` : `[${attr}="${value}"]`;
    return [...sheet.cssRules].filter(r => r.selectorText && r.selectorText.includes(tag));
  },
  strip(sel) { return sel.replace(/html\[ytdc-[\w-]+(="[^"]*")?\]/g, 'html'); },
  label(el) {
    const t = (el.getAttribute('aria-label') || el.getAttribute('title') || el.getAttribute('tab-title') || el.textContent || '').trim().replace(/\s+/g, ' ');
    return el.tagName.toLowerCase() + (el.id ? '#' + el.id : '') + (t ? ' "' + t.slice(0, 40) + '"' : '');
  },
  visible(el) { const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0; },
  // Snapshot computed values of the properties each rule sets, on elements the rule targets.
  snap(attr, value, keep) {
    const out = [];
    const rules = this.rulesFor(attr, value);
    rules.forEach((r, i) => {
      let els;
      if (keep) els = this.kept[i] || [];
      else {
        try { els = [...document.querySelectorAll(this.strip(r.selectorText))].slice(0, 40); } catch { els = []; }
        (this.kept ||= [])[i] = els;
      }
      const props = [...r.style].filter(p => !p.startsWith('--'));
      const vars = [...r.style].filter(p => p.startsWith('--'));
      els.forEach((el, j) => out.push({ i, j, vis: this.visible(el), label: this.label(el),
        vals: props.map(p => getComputedStyle(el).getPropertyValue(p)).concat(vars.map(p => getComputedStyle(el).getPropertyValue(p).trim())) }));
    });
    if (!keep) this.kept.length = rules.length;
    return { rules: rules.length, out };
  },
  overflow() { return document.documentElement.scrollWidth - document.documentElement.clientWidth; }
};
