# LinawRx

> **Status: working prototype.** The doctor, patient and clinic screens run end to end. **Try it: [linawrx.vercel.app](https://linawrx.vercel.app)**

LinawRx helps patients who can't afford a full prescription buy what matters most, and shows the clinic what they couldn't buy.

An entry for the [E-Konsulta Christmas Hackathon 2026](https://hackathon.ekonsultaclinic.ph/). This is an independent project and is not connected to E-Konsulta's systems.

## How it works

1. **The doctor** ranks the medicines after an online consultation and marks each one *Buy in full*, *Fewer days OK* or *Can wait*.
2. **The patient** taps a medicine on their phone to see which part of the body it helps protect.
3. **At the pharmacy,** the patient enters their budget and the price per tablet. LinawRx suggests what to buy, following the doctor's order.
4. **The clinic** sees what the patient confirmed buying, what is missing and when each medicine runs out.
5. **The doctor** can approve a cheaper option, and the patient's phone updates.

LinawRx never changes the doctor's order and never chooses a medicine by itself.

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

- **Sample only, not clinically reviewed.** Don't use it for real medical decisions.
- Every patient, price and prescription is invented.
- The budget and prices stay on the patient's phone.
- Nothing is sent to the clinic until the patient taps Send.
- LinawRx does not diagnose, set doses or promise a reply from the clinic.

## Run it

You need Node.js 22 or newer and a free [Supabase](https://supabase.com) project.

1. Install the packages: `npm install`
2. In the Supabase SQL editor, run [`supabase/migrations/20261223140000_rooms.sql`](supabase/migrations/20261223140000_rooms.sql). Use a new project: the script removes public access to every function in the `public` schema except its own three.
3. Copy `.env.example` to `.env.local` and fill in the project URL and **publishable** key. Never use the secret key.
4. Start the app: `npm run dev`

`npm test` runs the budget, date, sorting and database tests. `npm run build` makes the production build. On Vercel, import the repository and add the same two environment variables.

## How it's built

- **App:** React, TypeScript and Vite. Three.js loads only when the patient opens the 3D view.
- **Database:** Supabase. The browser can't read or write the tables. It can only call three functions, and only for a room whose link it has.
- **Privacy:** the database rejects any report with extra fields, so a budget or price can't be stored even by mistake.

## Known limits

- One room link opens all three screens. The roles are for the demo and are not a security boundary.
- Creating demo rooms is not rate limited.
- Only four sample medicines, each one tablet a day for 30 days.
- The Tagalog text hasn't been reviewed by a health professional.

## Documents

- [Prototype plan](docs/PLAN.md): screens, budget rules, test cases and build order

## Credits

The 3D view uses organ models by Kristen Browne from the [HuBMAP CCF 3D Reference Object Library](https://hubmapconsortium.github.io/ccf/pages/ccf-3d-reference-library.html), licensed under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). The models were simplified, compressed and recolored. See [the model credits](public/models/CREDITS.md).

Icons are from [Lucide](https://lucide.dev) (ISC). The typeface is [Geist](https://vercel.com/font) (OFL).

## License

Original code and documents are under the [MIT License](LICENSE). Third-party components keep their own licenses.
