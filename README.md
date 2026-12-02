# monica-autofill

A browser extension for Chrome and Firefox that fills job application forms from your details and drafts answers to open questions from your CV. It never submits a form. You read every field and press submit yourself.

It is the autofill behind [Monica](https://monicahr.com/me/autofill/). It works without a Monica account too: type your details once in its settings and it fills forms from those.

## What it does

1. **Fills the usual fields.** Name, email, phone, town, county, country, LinkedIn, current job, years of experience, school, qualification, licence number, skills and summary. It reads each field's label, `aria-label`, placeholder, `name`, `id` and `autocomplete`, so it works on plain HTML forms and on React and Angular forms (values are set through the native setter, then `input` and `change` fire).
2. **Leaves personal declarations to you.** ID and passport numbers, KRA PIN, date of birth, gender, marital status, disability, criminal record, salary, bank details, referees, consent boxes, file uploads, passwords and every checkbox and radio button are never touched. The popup lists them under "Left for you".
3. **Never overwrites.** A field that already has something in it is skipped.
4. **Drafts answers when connected.** Questions such as "Why do you want this job?" or a cover letter box are listed in the popup. With a connected account, "Draft answers from my CV" sends those questions and the page's text to the server, which writes drafts from your CV. You edit them in the popup, then "Fill these answers" puts them on the page.

Filled fields get an orange outline so you can see what changed.

## Install

From source, in either browser:

- **Chrome, Edge, Brave:** open `chrome://extensions`, turn on Developer mode, press "Load unpacked" and pick this folder.
- **Firefox 128 or later:** open `about:debugging#/runtime/this-firefox`, press "Load Temporary Add-on" and pick `manifest.json`.

`npm run pack` builds `dist/monica-autofill-<version>.zip` for the Chrome Web Store and Firefox Add-ons.

## Permissions

| Permission | Why |
| --- | --- |
| `activeTab` | Read and fill the form on the tab you clicked the button on, and only that tab, only then. |
| `scripting` | Run the fill code in that tab when you press the button. |
| `storage` | Keep your details and key in this browser. |

There are no host permissions and no background script. Nothing runs until you open the popup. Your details are stored with `storage.local` and leave the browser only when you press "Draft answers".

Forms inside an iframe from another site (some Greenhouse and Workable embeds) are out of reach of `activeTab`. Open the form on its own page and it fills.

## Use your own server

Point "Server" in the settings at any server that implements these two calls. Both take `Authorization: Bearer <key>` and must answer CORS preflight requests, since they are called from the extension's pages.

`GET /api/autofill/profile/`

```json
{
  "account": "achieng@example.com",
  "profile": {
    "firstName": "Achieng",
    "lastName": "Otieno",
    "fullName": "Achieng Otieno",
    "email": "achieng@example.com",
    "phone": "+254700000000",
    "city": "Kisumu",
    "county": "Kisumu",
    "country": "Kenya",
    "location": "Kisumu, Kenya",
    "headline": "Registered Nurse",
    "currentTitle": "Registered Nurse",
    "currentCompany": "Lakeside Hospital",
    "yearsExperience": 6,
    "linkedin": "",
    "github": "",
    "website": "",
    "licenceNumber": "",
    "summary": "",
    "skills": ["Triage", "Wound care"],
    "experience": [{ "title": "Registered Nurse", "company": "Lakeside Hospital", "dates": "2019 to now" }],
    "education": [{ "school": "Kenya Medical Training College", "degree": "Diploma in Nursing", "dates": "2015 to 2018" }]
  }
}
```

Every field is optional.

`POST /api/autofill/answers/`

```json
{ "questions": ["Why do you want to work with us?"], "page": { "url": "https://...", "title": "...", "text": "..." } }
```

answers with one draft per question, in the same order:

```json
{ "answers": ["..."], "used": 1, "limit": 15 }
```

`used` and `limit` are optional. An error is any non-2xx status with `{ "error": "message shown to the person" }`.

## How fields are matched

`src/fields.js` holds all of the matching and has no browser code, so it is tested in Node:

```sh
npm test
```

The order of checks matters:

1. Field types that are never filled (password, file, hidden, checkbox, radio, date).
2. Sensitive wording in any of the field's texts. This runs first so "Referee phone number" is not filled with your phone.
3. The `autocomplete` attribute, which is the most reliable signal when a site sets it.
4. Wording that looks like a profile field but is not, such as "Position applied for" or "Job reference number".
5. Profile rules in a fixed order: email before address, so "Email address" is an email; first and last name before name.
6. Long labels on text areas, or labels ending in a question mark, become questions to draft.

Select boxes are matched by option text, then by number range ("6" picks "6-10 years"), then by partial text.

To add a rule, add a case to `test/fields.test.js` first.

## Layout

| Path | Contents |
| --- | --- |
| `manifest.json` | One Manifest V3 file for both browsers |
| `src/fields.js` | Field matching and values, shared with the tests |
| `src/page.js` | Runs in the page: finds fields and labels, fills them |
| `src/popup.*` | The toolbar popup |
| `src/options.*` | Settings: server, key and your details |
| `src/api.js` | Storage and server calls |
| `scripts/pack.js` | Builds the store zip with no dependencies |

## Licence

MIT
