(function () {
  const Fields = globalThis.MonicaFields;
  const MARK = 'monicaAutofill';
  const FILLED_STYLE = '2px solid #ff6600';

  function textOf(node) {
    return String((node && (node.innerText || node.textContent)) || '').replace(/\s+/g, ' ').trim();
  }

  function visible(el) {
    if (el.disabled || el.readOnly) {
      return false;
    }
    const style = getComputedStyle(el);
    return style.visibility !== 'hidden' && style.display !== 'none' && el.getClientRects().length > 0;
  }

  function withoutControls(node) {
    const copy = node.cloneNode(true);
    copy.querySelectorAll('input, select, textarea, option, button').forEach((child) => child.remove());
    return copy.textContent;
  }

  function isEmpty(el) {
    if (el.tagName === 'SELECT') {
      return el.selectedIndex <= 0 || !String(el.value || '').trim();
    }
    return !String(el.value || '').trim();
  }

  function labelFor(el) {
    if (el.labels && el.labels.length) {
      return withoutControls(el.labels[0]).replace(/\s+/g, ' ').trim();
    }
    const labelledBy = el.getAttribute('aria-labelledby');
    if (labelledBy) {
      const text = labelledBy.split(/\s+/).map((id) => textOf(document.getElementById(id))).join(' ').trim();
      if (text) {
        return text;
      }
    }
    let node = el;
    for (let depth = 0; depth < 4 && node.parentElement; depth += 1) {
      node = node.parentElement;
      if (node.querySelectorAll('input, textarea, select').length > 1) {
        break;
      }
      const text = withoutControls(node).replace(/\s+/g, ' ').trim();
      if (text && text.length <= 300) {
        return text;
      }
    }
    return '';
  }

  function controls() {
    return Array.from(document.querySelectorAll('input, textarea, select')).filter(visible);
  }

  function describe(el, index) {
    if (!el.dataset[MARK]) {
      el.dataset[MARK] = 'f' + index;
    }
    const field = {
      ref: el.dataset[MARK],
      tag: el.tagName.toLowerCase(),
      type: el.type || '',
      label: labelFor(el),
      ariaLabel: el.getAttribute('aria-label') || '',
      placeholder: el.getAttribute('placeholder') || '',
      name: el.getAttribute('name') || '',
      id: el.id || '',
      autocomplete: el.getAttribute('autocomplete') || '',
      empty: isEmpty(el),
    };
    return Object.assign(field, Fields.classify(field));
  }

  function setValue(el, value) {
    const proto = el.tagName === 'TEXTAREA' ? HTMLTextAreaElement.prototype
      : el.tagName === 'SELECT' ? HTMLSelectElement.prototype : HTMLInputElement.prototype;
    el.focus();
    Object.getOwnPropertyDescriptor(proto, 'value').set.call(el, value);
    el.dispatchEvent(new Event('input', { bubbles: true }));
    el.dispatchEvent(new Event('change', { bubbles: true }));
    el.blur();
    el.style.outline = FILLED_STYLE;
  }

  function put(el, value) {
    if (!value) {
      return false;
    }
    if (el.tagName === 'SELECT') {
      const options = Array.from(el.options).map((o) => ({ text: o.text, value: o.value, disabled: o.disabled }));
      const choice = Fields.pickOption(options, value);
      if (choice === null) {
        return false;
      }
      setValue(el, choice);
      return true;
    }
    if (el.maxLength > 0 && value.length > el.maxLength) {
      return false;
    }
    setValue(el, value);
    return true;
  }

  function scan() {
    const fields = controls().map(describe);
    return {
      url: location.href,
      title: document.title,
      text: textOf(document.body).slice(0, 8000),
      fields: fields.map(({ ref, tag, label, ariaLabel, placeholder, name, kind, key, empty }) => ({
        ref, tag, kind, key, empty, label: label || ariaLabel || placeholder || name,
      })),
    };
  }

  function fill(profile, answers) {
    const filled = [];
    const left = [];
    controls().forEach((el, index) => {
      const field = describe(el, index);
      const label = field.label || field.ariaLabel || field.placeholder || field.name;
      const answer = answers && answers[field.ref];
      if (answer && field.empty && put(el, answer)) {
        filled.push(label);
        return;
      }
      if (field.kind === 'profile' && field.empty && put(el, Fields.valueFor(field.key, profile))) {
        filled.push(label);
        return;
      }
      if (field.empty && label) {
        left.push({ label, kind: field.kind });
      }
    });
    return { filled, left };
  }

  globalThis.MonicaAutofill = { scan, fill };
})();
