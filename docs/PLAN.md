# LinawRx prototype plan

Agreed on December 22, 2026. The prototype follows this plan. One rule was added while building: on a later trip, the suggestion subtracts tablets already bought.

## Scope

**Building**
- Doctor screen for ranking medicines
- Patient budget calculator and purchase confirmation
- Clinic list that updates live
- Doctor approval that reaches the patient's phone
- Body view: a flat drawing first, then 3D

**Not building**
- Uploading or reading medical scans
- Accounts and passwords
- Live pharmacy prices, payments or delivery
- Insulin, syrups or fixed packs (only tablets and capsules sold individually)
- Real drug names, doses or medical rules inside the app

## Screens

### Doctor (English)
- Opens with four sample medicines, each one tablet a day for 30 days.
- The doctor can change the order, the marks and the minimum days.
- No adding medicines and no free text, so real patient data can't be typed in. **Changed on December 24:** this now applies to the demo only. A clinic can add its own patients and medicines.
- Every medicine starts as *Buy in full*. The doctor changes only the exceptions.
- The doctor can approve a cheaper option or mark a gap "OK for now".

### Patient (Tagalog)
- Medicine list. Tapping a medicine lights up the part it helps protect:

| Medicine | Lights up |
|---|---|
| Blood pressure | Heart |
| Diabetes | Kidneys |
| Cholesterol | Blood vessels |
| Vitamins | Nothing |

- Enters a budget and a price **per tablet**. Each medicine has a "Not available here" button.
- Sees the suggestion, taps "I bought this" and can edit the number of tablets.
- Sees exactly what the clinic will see before tapping Send.
- Always sees: "Don't wait for this app if you feel unwell. Call the clinic or get medical care."

### Clinic (English)
- One list, sorted in this order:
  1. **Urgent:** the patient tapped "Message the clinic".
  2. **Not started:** a medicine above *Can wait* wasn't bought at all.
  3. **Running out:** fewer days were bought. Soonest date first.
  4. **Not confirmed:** no answer two days after the prescription.
- Skipped *Can wait* medicines appear only in the patient's details.
- Staff can contact the patient, suggest an assistance program or pass the case to the doctor. Only the doctor can approve a cheaper option or mark a gap "OK for now".
- Three extra invented patients show the sorting, with dates relative to today.

## Budget rules

1. Leave out any medicine marked "Not available here" and flag it. Calculate the rest.
2. Buy every *Buy in full* medicine for the full prescription.
3. If the budget can't cover all of them, **suggest nothing**. Offer two buttons:
   - "Ask for a cheaper generic", then enter the new price and recalculate
   - "Message the clinic", which sends an urgent alert

   Also show "Talk to the pharmacist before you leave." The patient can still record anything they buy.
4. Fill *Fewer days OK* medicines in the doctor's order: `days = money left / cost per day`, rounded down, up to the full prescription.
5. If a medicine can't reach the doctor's minimum days, don't suggest it. Flag it and try the next *Fewer days OK* medicine.
6. Suggest *Can wait* medicines only if everything above them is covered for the full prescription and there is enough money left for their full prescription.

The app never changes the doctor's order.

### Coverage dates
- Only tablets the patient confirms are counted. Tablets already at home are not, and the screen says so.
- The purchase date counts as the first day.
- Purchases of the same medicine add up. New days start the day after current coverage ends, or on the new purchase date if coverage has already ended.
- An alert closes when the medicine is fully covered or the doctor marks it "OK for now".

## Test cases

Prices per tablet: diabetes ₱3, blood pressure ₱5, cholesterol ₱12 (minimum 14 days), vitamins ₱10.

| Case | Expected result |
|---|---|
| ₱500 | Diabetes 30, blood pressure 30, cholesterol 21, vitamins 0. Total ₱492. |
| ₱200 | No suggestion. The two *Buy in full* medicines need ₱240. |
| ₱340 | Diabetes 30, blood pressure 30. Cholesterol flagged, vitamins not suggested. Total ₱240. |
| ₱650 | First three in full. Vitamins not suggested, because ₱50 can't cover 30 days. Total ₱600. |
| ₱900 | Everything for 30 days. Total ₱900. |
| ₱500, blood pressure not available | Diabetes 30, cholesterol 30. Blood pressure flagged, vitamins not suggested. Total ₱450. |
| 21 cholesterol tablets bought Dec 29 | Covered through Jan 18 |
| Then 9 more bought by Jan 19 | Covered through Jan 27 |
| Or 9 more bought Jan 25 | Covered Jan 25 through Feb 2 |

## Data and privacy

| Stays on the phone | Sent only after the patient taps Send |
|---|---|
| Budget | Medicines and tablets bought |
| Prices | Purchase dates |
| | Medicines not available |
| | "Message the clinic" request |

- Each visitor gets a separate copy of the case, opened by a long random link or QR code, with a reset button.
- The database must not let a visitor list other people's rooms.
- "Sent" appears only after the database confirms it. If sending fails, show "Not sent yet. Try again" and keep the entries, even after a page refresh.
- The clinic's progress shows only what happened: "Sent", "Seen by the clinic", then the action taken. Never promise a reply time.
- Every screen says "Sample only, not clinically reviewed".

## 3D view

- Source: male heart, kidneys, blood vessels and skin, v1.1, from the [HuBMAP library](https://hubmapconsortium.github.io/ccf/pages/ccf-3d-reference-library.html) (CC BY 4.0, credit required).
- The originals total about 20 MB. Shrink them to under 5 MB.
- The flat drawing always shows first. 3D loads only when the patient opens it, and the calculator never waits for it.

## Build order

All times are Philippine time.

| When | What must work | If it doesn't |
|---|---|---|
| Dec 23, after 8:30 PM | Rooms, and the doctor's list appearing on the phone, online | Simplify the screens |
| Dec 25 | Calculator, confirmation, clinic list, doctor's approval | Replace live updates with a refresh button |
| Dec 26 | Flat drawing, then 3D, and Tagalog text | Keep the flat drawing |
| Dec 27, noon | Features frozen | Cut whatever is unfinished |
| Dec 27, night | Tested on real phones and submitted | Dec 28 before 9 AM is the buffer |

Never cut the calculator, the purchase confirmation or the update back to the patient's phone.

## Not yet known

- Whether the 3D models shrink below 5 MB and run smoothly on phones
- Whether pharmacies sell each of these medicines by the tablet
- Whether the doctor's step takes under 30 seconds
- Whether a doctor and a pharmacist agree with the marks, wording and rules
