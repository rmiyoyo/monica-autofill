const test = require('node:test');
const assert = require('node:assert/strict');
const { classify, valueFor, pickOption } = require('../src/fields.js');

const field = (label, extra) => Object.assign({ tag: 'input', type: 'text', label }, extra);
const keyOf = (f) => {
  const result = classify(f);
  return result.kind === 'profile' ? result.key : result.kind;
};

const profile = {
  firstName: 'Achieng',
  lastName: 'Otieno',
  email: 'achieng@example.com',
  phone: '+254700000000',
  city: 'Kisumu',
  county: 'Kisumu',
  country: 'Kenya',
  yearsExperience: 6,
  experience: [{ title: 'Registered Nurse', company: 'Lakeside Hospital' }],
  education: [{ school: 'Kenya Medical Training College', degree: 'Diploma in Nursing' }],
  skills: ['Triage', 'Wound care'],
};

test('common contact fields map to the profile', () => {
  assert.equal(keyOf(field('First Name *')), 'firstName');
  assert.equal(keyOf(field('Surname')), 'lastName');
  assert.equal(keyOf(field('Full name')), 'fullName');
  assert.equal(keyOf(field('Email Address')), 'email');
  assert.equal(keyOf(field('Email ID')), 'email');
  assert.equal(keyOf(field('Mobile number')), 'phone');
  assert.equal(keyOf(field('LinkedIn Profile URL')), 'linkedin');
  assert.equal(keyOf(field('', { name: 'candidate[first_name]' })), 'firstName');
  assert.equal(keyOf(field('', { name: 'phoneNumber' })), 'phone');
  assert.equal(keyOf(field('County of residence')), 'county');
  assert.equal(keyOf(field('Years of experience')), 'yearsExperience');
  assert.equal(keyOf(field('Current employer')), 'currentCompany');
  assert.equal(keyOf(field('Highest qualification')), 'degree');
  assert.equal(keyOf(field('Nursing Council licence number')), 'licenceNumber');
});

test('autocomplete attributes win over labels', () => {
  assert.equal(keyOf(field('Name', { autocomplete: 'given-name' })), 'firstName');
  assert.equal(keyOf(field('Contact', { autocomplete: 'section-a tel' })), 'phone');
});

test('sensitive fields are always left for the person', () => {
  for (const label of [
    'National ID number', 'Passport number', 'KRA PIN', 'Date of birth', 'Gender', 'Marital status',
    'Do you have a disability?', 'Expected salary', 'Have you ever been convicted of a crime?',
    'I agree to the privacy policy', 'Nationality', 'Referee phone number',
  ]) {
    assert.equal(keyOf(field(label)), 'sensitive', label);
  }
  assert.equal(keyOf(field('Password', { type: 'password' })), 'sensitive');
  assert.equal(keyOf(field('CV', { type: 'file' })), 'sensitive');
  assert.equal(keyOf(field('Willing to relocate', { type: 'checkbox' })), 'sensitive');
});

test('open questions are found for drafting', () => {
  assert.equal(keyOf(field('Why do you want to work with us?', { tag: 'textarea' })), 'question');
  assert.equal(keyOf(field('Cover letter', { tag: 'textarea' })), 'question');
  assert.equal(keyOf(field('Describe a time you handled a difficult patient', { tag: 'textarea' })), 'question');
  assert.equal(keyOf(field('Tell us about your experience with Excel', { tag: 'textarea' })), 'question');
  assert.equal(keyOf(field('Personal statement', { tag: 'textarea' })), 'question');
});

test('fields that only look like profile fields are not guessed', () => {
  assert.equal(keyOf(field('Position applied for')), 'unknown');
  assert.equal(keyOf(field('Job reference number')), 'unknown');
  assert.equal(keyOf(field('How did you hear about this job?')), 'unknown');
  assert.equal(keyOf(field('Middle name')), 'unknown');
  assert.equal(keyOf(field('Favourite colour')), 'unknown');
});

test('yes or no questions that mention a profile word are not filled from the profile', () => {
  assert.equal(keyOf(field('Are you subject to any employment agreements with your current employer?*')), 'unknown');
  assert.equal(keyOf(field('Will you now or in the future require sponsorship for a visa to remain in your current location?*')), 'unknown');
  assert.equal(keyOf(field('Do you have a valid NCK licence number?')), 'unknown');
  assert.equal(keyOf(field('Have you worked at a county hospital before?', { tag: 'textarea' })), 'question');
  assert.equal(keyOf(field('What is your current country of residence?*')), 'country');
});

test('short answer boxes are not sent for drafting', () => {
  assert.equal(keyOf(field('What is your GitLab username?')), 'github');
  assert.equal(keyOf(field("What's the name you'd prefer us to use?")), 'unknown');
  assert.equal(keyOf(field('Why are you leaving your current job?')), 'question');
});

test('values come from the profile, with sensible fallbacks', () => {
  assert.equal(valueFor('fullName', profile), 'Achieng Otieno');
  assert.equal(valueFor('currentTitle', profile), 'Registered Nurse');
  assert.equal(valueFor('currentCompany', profile), 'Lakeside Hospital');
  assert.equal(valueFor('school', profile), 'Kenya Medical Training College');
  assert.equal(valueFor('skills', profile), 'Triage, Wound care');
  assert.equal(valueFor('yearsExperience', profile), '6');
  assert.equal(valueFor('location', profile), 'Kisumu, Kisumu, Kenya');
  assert.equal(valueFor('firstName', { fullName: 'Juma Mwangi Kamau' }), 'Juma');
  assert.equal(valueFor('lastName', { fullName: 'Juma Mwangi Kamau' }), 'Kamau');
  assert.equal(valueFor('website', {}), '');
});

test('select options are matched by text, number range or partial text', () => {
  const counties = [{ text: 'Select', value: '' }, { text: 'Nairobi', value: '47' }, { text: 'Kisumu', value: '42' }];
  assert.equal(pickOption(counties, 'kisumu'), '42');
  const years = [{ text: '0-2 years', value: 'a' }, { text: '3-5 years', value: 'b' }, { text: '6-10 years', value: 'c' }, { text: '10+ years', value: 'd' }];
  assert.equal(pickOption(years, '6'), 'c');
  assert.equal(pickOption(years, '14'), 'd');
  const countries = [{ text: 'Kenya (+254)', value: 'KE' }, { text: 'Uganda (+256)', value: 'UG' }];
  assert.equal(pickOption(countries, 'Kenya'), 'KE');
  assert.equal(pickOption(countries, 'Peru'), null);
});

test('labels found on Lever forms', () => {
  assert.equal(keyOf(field('Name Pronunciation | How do you pronounce your name?')), 'unknown');
  assert.equal(keyOf(field('Pronouns')), 'sensitive');
  assert.equal(keyOf(field('Please tell us how you heard about this opportunity', { tag: 'textarea' })), 'unknown');
  assert.equal(keyOf(field('Why do you want to work at Palantir?', { tag: 'textarea' })), 'question');
  assert.equal(keyOf(field('GitHub URL')), 'github');
});
