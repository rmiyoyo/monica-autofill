(function (root) {
  const SENSITIVE = [
    /password|passcode/,
    /passport|national id|\bid (no|number|card)\b|identity (card|number)|^id$/,
    /\bkra\b|\bpin\b|tax (id|number)|\bssn\b|social security|nhif|nssf|\bsha\b|huduma/,
    /date of birth|\bdob\b|birth ?date|\bage\b|year of birth/,
    /gender|\bsex\b|\bpronouns?\b|marital|religio|tribe|ethnic|race\b|caste|nationality|citizenship/,
    /disab|health condition|medical condition|veteran/,
    /criminal|convict|offen[cs]e|arrest/,
    /salary|pay expectation|expected pay|remuneration|compensation|current pay/,
    /bank|account (no|number)|iban|card number|mpesa|m-pesa/,
    /captcha|security (question|answer)|verification code|one.?time/,
    /consent|i agree|terms|privacy policy|declar|signature|sign here|certify/,
    /referee|reference (name|phone|email)/,
  ];

  const AUTOCOMPLETE = {
    'given-name': 'firstName',
    'family-name': 'lastName',
    'name': 'fullName',
    'email': 'email',
    'tel': 'phone',
    'tel-national': 'phone',
    'address-level2': 'city',
    'address-level1': 'county',
    'country-name': 'country',
    'country': 'country',
    'organization': 'currentCompany',
    'organization-title': 'currentTitle',
    'url': 'website',
  };

  const RULES = [
    ['email', /e-?mail/],
    ['linkedin', /linked ?in/],
    ['github', /git ?hub|git ?lab|bitbucket/],
    ['website', /website|portfolio|personal (site|url|page)|\burl\b/],
    ['firstName', /first ?name|given ?name|\bfname\b|forename/],
    ['lastName', /last ?name|surname|family ?name|\blname\b/],
    ['skip', /middle ?name|other ?names?|maiden/],
    ['fullName', /full ?name|^name$|^your name|(candidate|applicant)'?s? name|^names?\b/],
    ['phone', /phone|mobile|telephone|\btel\b|cell|whatsapp|contact number/],
    ['yearsExperience', /years? (of )?(relevant |work |professional )?experience|experience \(years\)|how many years/],
    ['currentTitle', /current (job )?(title|role|position)|job title|designation|^title$/],
    ['currentCompany', /current (company|employer|organi[sz]ation)|^employer$|company name|^company$/],
    ['headline', /headline|professional title/],
    ['county', /county|\bstate\b|province|region/],
    ['city', /\bcity\b|\btown\b/],
    ['country', /country/],
    ['location', /location|where (do )?you (live|are based)|based in|residence|home address|current address|^address$/],
    ['school', /school|university|college|institution/],
    ['degree', /degree|qualification|course of study|field of study|discipline|major/],
    ['licenceNumber', /licen[cs]e (no|number)|registration (no|number)|practi[cs]ing (no|number)|board number/],
    ['skills', /^skills|key skills|your skills/],
    ['summary', /summary|about (you|yourself)\b|^profile$|^bio$|short bio/],
  ];

  const AVOID = /applied for|applying for|position you are applying|vacancy|job reference|ref(erence)? (no|number|code)|how did you hear|heard about|\bsource\b|pronunciation|pronounce|preferred name|nickname/;

  function clean(text) {
    return String(text || '')
      .replace(/([a-z])([A-Z])/g, '$1 $2')
      .replace(/[_\-.\[\]]+/g, ' ')
      .replace(/[*:]+/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()
      .toLowerCase();
  }

  function describe(field) {
    return [field.label, field.ariaLabel, field.placeholder, field.name, field.id].map(clean).filter(Boolean);
  }

  function isSensitive(field) {
    const type = String(field.type || '').toLowerCase();
    if (['password', 'file', 'hidden', 'checkbox', 'radio', 'date', 'submit', 'button', 'image', 'reset'].includes(type)) {
      return true;
    }
    return describe(field).some((text) => SENSITIVE.some((pattern) => pattern.test(text)));
  }

  const OPEN_QUESTION = /^(why|how would|how do|how have|describe|tell us|explain|please (describe|explain|tell)|give an example|share)/;
  const YES_NO = /^(are|am|do|does|have|has|had|will|would|can|could|did|is|was|were|should|may)\b/;

  function mainText(field) {
    return clean(field.label || field.ariaLabel || field.placeholder);
  }

  function looksLikeQuestion(field) {
    const label = mainText(field);
    if (label.length < 12) {
      return false;
    }
    return field.tag === 'textarea' || OPEN_QUESTION.test(label);
  }

  function isTooLongForProfile(field) {
    const label = mainText(field);
    return YES_NO.test(label) || label.length > 80;
  }

  function classify(field) {
    if (isSensitive(field)) {
      return { kind: 'sensitive' };
    }
    const auto = String(field.autocomplete || '').toLowerCase().split(/\s+/).pop();
    if (AUTOCOMPLETE[auto]) {
      return { kind: 'profile', key: AUTOCOMPLETE[auto] };
    }
    const texts = describe(field);
    if (texts.some((text) => AVOID.test(text))) {
      return { kind: 'unknown' };
    }
    if (isTooLongForProfile(field)) {
      return { kind: looksLikeQuestion(field) ? 'question' : 'unknown' };
    }
    if (field.tag === 'textarea' && texts.some((text) => /cover ?letter|motivation|why (do )?you|why are you/.test(text))) {
      return { kind: 'question' };
    }
    for (const text of texts) {
      for (const [key, pattern] of RULES) {
        if (pattern.test(text)) {
          if (key === 'skip') {
            return { kind: 'unknown' };
          }
          if (field.tag === 'textarea' && !['summary', 'skills', 'location'].includes(key) && looksLikeQuestion(field)) {
            return { kind: 'question' };
          }
          return { kind: 'profile', key };
        }
      }
    }
    if (looksLikeQuestion(field)) {
      return { kind: 'question' };
    }
    return { kind: 'unknown' };
  }

  function valueFor(key, profile) {
    const p = profile || {};
    const first = (list) => (Array.isArray(list) && list.length ? list[0] : {});
    const parts = String(p.fullName || '').trim().split(/\s+/).filter(Boolean);
    const values = {
      firstName: p.firstName || parts[0] || '',
      lastName: p.lastName || (parts.length > 1 ? parts[parts.length - 1] : ''),
      fullName: p.fullName || [p.firstName, p.lastName].filter(Boolean).join(' '),
      email: p.email,
      phone: p.phone,
      linkedin: p.linkedin,
      github: p.github,
      website: p.website || p.linkedin,
      city: p.city,
      county: p.county,
      country: p.country,
      location: p.location || [p.city, p.county, p.country].filter(Boolean).join(', '),
      headline: p.headline || p.currentTitle,
      currentTitle: p.currentTitle || first(p.experience).title,
      currentCompany: p.currentCompany || first(p.experience).company,
      yearsExperience: p.yearsExperience === 0 || p.yearsExperience ? String(p.yearsExperience) : '',
      school: first(p.education).school,
      degree: first(p.education).degree,
      licenceNumber: p.licenceNumber,
      skills: Array.isArray(p.skills) ? p.skills.join(', ') : p.skills,
      summary: p.summary,
    };
    const value = values[key];
    return value === undefined || value === null ? '' : String(value).trim();
  }

  function pickOption(options, value) {
    const wanted = clean(value);
    if (!wanted) {
      return null;
    }
    const usable = options.filter((option) => clean(option.text) && !option.disabled);
    const exact = usable.find((option) => clean(option.text) === wanted || clean(option.value) === wanted);
    if (exact) {
      return exact.value;
    }
    const number = Number(wanted);
    if (Number.isFinite(number)) {
      const range = usable.find((option) => {
        const bounds = clean(option.text).match(/\d+/g);
        if (!bounds) {
          return false;
        }
        const low = Number(bounds[0]);
        const high = bounds.length > 1 ? Number(bounds[1]) : /\+|more|above|over/.test(clean(option.text)) ? Infinity : low;
        return number >= low && number <= high;
      });
      return range ? range.value : null;
    }
    const partial = usable.find((option) => clean(option.text).includes(wanted) || wanted.includes(clean(option.text)));
    return partial && clean(partial.text).length > 2 ? partial.value : null;
  }

  const api = { classify, valueFor, pickOption, isSensitive, clean };
  root.MonicaFields = api;
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this);
