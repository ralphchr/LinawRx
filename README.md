# LinawRx

> **Status: planning.** There is no code yet. Building starts after the hackathon kickoff on December 23, 2026, 8:30 PM PHT. This README is tentative.

LinawRx helps patients who can't afford a full prescription buy what matters most, and shows the clinic what they couldn't buy.

An entry for the [E-Konsulta Christmas Hackathon 2026](https://hackathon.ekonsultaclinic.ph/). This is an independent project and is not connected to E-Konsulta's systems.

## How it will work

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

## Planned tools

React, Three.js and Supabase. Setup steps and a demo link will be added once there is something to run.

## Documents

- [Prototype plan](docs/PLAN.md): screens, budget rules, test cases and build order

## Credits

The 3D view is planned to use organ models by Kristen Browne from the [HuBMAP CCF 3D Reference Object Library](https://hubmapconsortium.github.io/ccf/pages/ccf-3d-reference-library.html), licensed under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). No model files are in this repository yet.

## License

Original code and documents are under the [MIT License](LICENSE). Third-party components keep their own licenses.
