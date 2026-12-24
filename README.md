# LinawRx

> **Status: working prototype.** A clinic can add its own patients and medicines, or try the demo with an invented patient. **Try it: [linawrx.vercel.app](https://linawrx.vercel.app)**

LinawRx helps patients who can't afford a full prescription buy what matters most, and shows the clinic what they couldn't buy.

An entry for the [E-Konsulta Christmas Hackathon 2026](https://hackathon.ekonsultaclinic.ph/). This is an independent project and is not connected to E-Konsulta's systems.

## How it works

1. **The doctor** ranks the medicines after an online consultation and marks each one *Buy in full*, *Fewer days OK* or *Can wait*.
2. **The patient** taps a medicine on their phone to see which part of the body it helps protect.
3. **At the pharmacy,** the patient enters their budget and the price per tablet. LinawRx suggests what to buy, following the doctor's order.
4. **The clinic** sees what the patient confirmed buying, what is missing and when each medicine runs out.
5. **The doctor** can approve a cheaper option, and the patient's phone updates.

LinawRx never changes the doctor's order and never chooses a medicine by itself.

The patient's screens are in Tagalog, with a button for English.

## Two ways to open it

- **Set up your clinic** creates an empty clinic with a private staff link. The doctor adds each patient's medicines (name, tablets a day, number of days) and gets a link or QR code for that patient. The patient doesn't need an account.
- **Try the demo** opens the example below, with all three screens in one place.

## Example

Lolo Ben has ₱500 for a 30-day prescription that costs ₱900.

| Medicine | Doctor's mark | Full price | Suggested |
|---|---|---|---|
| Diabetes | Buy in full | ₱90 | 30 days (₱90) |
| Blood pressure | Buy in full | ₱150 | 30 days (₱150) |
| Cholesterol | Fewer days OK, at least 14 | ₱360 | 21 days (₱252) |
| Vitamins | Can wait | ₱300 | Not this time |

Total: ₱492. The clinic sees that the cholesterol medicine will run out early.

## Safety and privacy

- **A prototype, not clinically reviewed.** Before a clinic uses it with real patients, it needs a clinical review and a check against the Philippine Data Privacy Act.
- Everything in the demo is invented.
- A patient's link can read that patient's prescription and send a report. It can't change the prescription or see anyone else.
- The clinic link can read and change every prescription of that clinic, so only staff should have it.
- Patients are listed by nickname or initials, and the clinic can delete a patient for good.
- The budget and prices stay on the patient's phone.
- Nothing is sent to the clinic until the patient taps Send.
- LinawRx does not diagnose, set doses or promise a reply from the clinic.

## Run it

You need Node.js 22 or newer and a free [Supabase](https://supabase.com) project.

1. Install the packages: `npm install`
2. In the Supabase SQL editor, run the two files in [`supabase/migrations`](supabase/migrations) in order. Use a new project: they remove public access to every function in the `public` schema except their own.
3. Copy `.env.example` to `.env.local` and fill in the project URL and **publishable** key. Never use the secret key.
4. Start the app: `npm run dev`

`npm test` runs the budget, date, sorting and database tests. `npm run build` makes the production build. On Vercel, import the repository and add the same two environment variables.

## How it's built

- **App:** React, TypeScript and Vite. Three.js loads only when the patient opens the 3D view.
- **Database:** Supabase. The browser can't read or write the tables. It can only call a few functions, and only for a clinic or patient whose link it has.
- **Privacy:** the database rejects any report with extra fields, so a budget or price can't be stored even by mistake.

## Known limits

- There are no staff accounts. Anyone with the clinic link is staff, and a lost or leaked link can't be replaced yet.
- In the demo, one link opens all three screens.
- Creating clinics and demos is not rate limited.
- Tablets and capsules only: 1 to 4 a day, for up to 30 days, up to 12 medicines per patient.
- The Tagalog and English text hasn't been reviewed by a health professional.

## Documents

- [Prototype plan](docs/PLAN.md): screens, budget rules, test cases and build order

## Credits

The 3D view uses organ models by Kristen Browne from the [HuBMAP CCF 3D Reference Object Library](https://hubmapconsortium.github.io/ccf/pages/ccf-3d-reference-library.html), licensed under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). The models were simplified, compressed and recolored. See [the model credits](public/models/CREDITS.md).

Icons are from [Lucide](https://lucide.dev) (ISC). The typeface is [Geist](https://vercel.com/font) (OFL).

## License

Original code and documents are under the [MIT License](LICENSE). Third-party components keep their own licenses.
