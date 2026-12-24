// Every string the patient sees, in both languages, in one place for review.
import { useSyncExternalStore } from 'react'
import { MED_NAME } from './meds'
import { dayEn, dayFil } from './ui/format'

export type Lang = 'fil' | 'en'

const fil = {
  other: 'English',
  day: dayFil,

  med: {
    diabetes: 'Gamot sa diabetes',
    bp: 'Gamot sa altapresyon',
    cholesterol: 'Gamot sa kolesterol',
    vitamins: 'Bitamina',
  },
  helps: {
    kidneys: 'Tumutulong protektahan ang mga bato (kidney)',
    heart: 'Tumutulong protektahan ang puso',
    vessels: 'Tumutulong protektahan ang mga ugat na dinadaluyan ng dugo',
    none: 'Walang partikular na bahagi ng katawan',
  },
  mark: {
    full: 'Bilhin nang buo',
    fewer: 'Puwedeng mas kaunting araw',
    wait: 'Puwedeng ipagpaliban',
  },
  action: {
    contacted: 'Nakipag-ugnayan na ang klinika',
    assistance: 'May iminungkahing tulong pinansyal ang klinika',
    to_doctor: 'Ipinasa na sa doktor',
  },

  loading: 'Binubuksan',
  live: 'Konektado',
  offline: 'Kumokonekta',
  refresh: 'I-refresh',
  back: 'Bumalik',
  waitingTitle: 'Wala pang reseta',
  waiting: 'Lalabas dito ang listahan kapag naipadala na ito ng doktor',
  goneTitle: 'Wala rito ang reseta',
  gone: 'Binura na ito ng klinika, o mali ang link. Humingi ng bagong link sa klinika.',
  errorTitle: 'Hindi mabuksan ang reseta',
  error: 'Tingnan ang koneksyon, saka i-refresh',

  medsTitle: 'Ang reseta mo',
  medsLead: 'Nakaayos ayon sa doktor mo',
  medsFor: (name: string) => `Para kay ${name}, nakaayos ayon sa doktor`,
  dose: (perDay: number, days: number) => `${perDay} tableta kada araw, ${days} araw`,
  toBudget: 'Ilagay ang budget',

  budgetTitle: 'Magkano ang budget mo?',
  budget: 'Budget',
  pricesTitle: 'Presyo ng bawat tableta',
  pricesLead: 'Itanong sa botika. Dito lang ito sa telepono mo.',
  perTablet: 'bawat tableta',
  unavailable: 'Wala rito',
  badBudget: 'Ilagay ang budget, halimbawa 500',
  badPrice: 'Ilagay ang presyo ng isang tableta, halimbawa 3.50',
  toPlan: 'Tingnan ang mungkahi',

  planTitle: 'Mungkahing bilhin',
  left: (peso: string) => `${peso} ang matitira`,
  tablets: (n: number) => `${n} tableta`,
  daysCovered: (n: number, of: number) => `${n} sa ${of} araw ang may gamot`,
  note: {
    full: 'Kumpleto',
    partial: 'Kulang pa',
    below_min: 'Hindi abot sa pinakamababang bilang ng araw na itinakda ng doktor. Sabihin sa klinika.',
    not_this_time: 'Hindi muna ngayon',
    unavailable: 'Wala sa botika',
    covered: 'Kumpleto na',
  },
  didBuy: 'Nabili ko na ito',

  shortTitle: 'Kulang ang budget',
  short: (peso: string) => `Kulang ng ${peso} para sa mga gamot na kailangang bilhin nang buo. Hindi pipili ang app para sa iyo.`,
  pharmacist: 'Kausapin muna ang parmasyutiko bago umalis',
  askGeneric: 'Magtanong ng mas murang generic',
  messageClinic: 'Mag-message sa klinika',
  recordAnyway: 'Itala ang nabili ko',

  boughtTitle: 'Ilan ang nabili mo?',
  boughtLead: 'Baguhin ang bilang kung iba ang nabili mo.',
  badTablets: 'Ilagay ang bilang mula 0 hanggang 120',
  less: 'Bawasan ng isa',
  more: 'Dagdagan ng isa',
  toReview: 'Suriin bago ipadala',

  reviewTitle: 'Ito ang makikita ng klinika',
  boughtOn: (date: string) => `Binili noong ${date}`,
  nothing: 'Walang nabili',
  urgent: 'Humihingi ng tulong mula sa klinika',
  notSent: 'Hindi ipapadala ang budget at mga presyo mo',
  send: 'Ipadala sa klinika',
  sending: 'Ipinapadala',
  failed: 'Hindi pa naipapadala. Subukan ulit.',
  retry: 'Subukan ulit',

  statusTitle: 'Mga gamot mo',
  sent: 'Naipadala',
  seen: 'Nakita ng klinika',
  notSeen: 'Hindi pa nakikita ng klinika',
  notYetSent: 'Wala pang naipapadala',
  through: (date: string) => `May gamot hanggang ${date}`,
  noTablets: 'Wala pang nabibili',
  countNote: 'Ang mga nabili mo lang dito ang binibilang, hindi ang mga nasa bahay na.',
  again: 'Bibili ulit ako',
  cheaper: (med: string) => `Pumayag ang doktor sa mas murang opsyon para sa ${med}`,
  newPrice: 'Ilagay ang bagong presyo',
  gapOk: 'Ayos lang muna, sabi ng doktor',

  safety: 'Huwag hintayin ang app na ito kung masama ang pakiramdam mo. Tumawag sa klinika o magpatingin agad.',
  sample: 'Halimbawa lang. Hindi pa nasuri ng doktor o parmasyutiko.',
  prototype: 'Prototype ang app na ito at hindi pa nasuri ng mga eksperto. Doktor at parmasyutiko mo ang sundin.',
  show3d: 'Tingnan sa 3D',
  loading3d: 'Binubuksan ang 3D',
  failed3d: 'Hindi mabuksan ang 3D sa teleponong ito',
  credit3d: 'Modelo: Kristen Browne, HuBMAP, CC BY 4.0, pinasimple at binago ang kulay',
  bodyLabel: 'Guhit ng katawan',
}

const count = (n: number, thing: string) => `${n} ${thing}${n === 1 ? '' : 's'}`

const en: typeof fil = {
  other: 'Tagalog',
  day: dayEn,

  med: MED_NAME,
  helps: {
    kidneys: 'Helps protect your kidneys',
    heart: 'Helps protect your heart',
    vessels: 'Helps protect your blood vessels',
    none: 'Not for one particular part of the body',
  },
  mark: {
    full: 'Buy all of it',
    fewer: 'Fewer days is OK',
    wait: 'Can wait',
  },
  action: {
    contacted: 'The clinic got in touch',
    assistance: 'The clinic suggested financial assistance',
    to_doctor: 'Passed to the doctor',
  },

  loading: 'Opening',
  live: 'Connected',
  offline: 'Reconnecting',
  refresh: 'Refresh',
  back: 'Back',
  waitingTitle: 'No prescription yet',
  waiting: 'The list shows here once your doctor sends it',
  goneTitle: 'This prescription isn’t here',
  gone: 'The clinic deleted it, or the link is wrong. Ask the clinic for a new link.',
  errorTitle: 'The prescription couldn’t load',
  error: 'Check the connection, then refresh',

  medsTitle: 'Your prescription',
  medsLead: 'In the order your doctor set',
  medsFor: (name) => `For ${name}, in the order the doctor set`,
  dose: (perDay, days) => `${count(perDay, 'tablet')} a day for ${count(days, 'day')}`,
  toBudget: 'Enter your budget',

  budgetTitle: 'How much can you spend?',
  budget: 'Budget',
  pricesTitle: 'Price of one tablet',
  pricesLead: 'Ask at the pharmacy. This stays on your phone.',
  perTablet: 'per tablet',
  unavailable: 'Not here',
  badBudget: 'Enter your budget, for example 500',
  badPrice: 'Enter the price of one tablet, for example 3.50',
  toPlan: 'See the suggestion',

  planTitle: 'Suggested to buy',
  left: (peso) => `${peso} left over`,
  tablets: (n) => count(n, 'tablet'),
  daysCovered: (n, of) => `${n} of ${count(of, 'day')} covered`,
  note: {
    full: 'Complete',
    partial: 'Not complete yet',
    below_min: 'Your budget doesn’t reach the fewest days your doctor set. Tell the clinic.',
    not_this_time: 'Not this time',
    unavailable: 'Not at the pharmacy',
    covered: 'Already complete',
  },
  didBuy: 'I bought these',

  shortTitle: 'The budget isn’t enough',
  short: (peso) => `You need ${peso} more for the medicines that must be bought in full. The app won’t choose for you.`,
  pharmacist: 'Talk to the pharmacist before you leave',
  askGeneric: 'Ask for a cheaper generic',
  messageClinic: 'Message the clinic',
  recordAnyway: 'Record what I bought',

  boughtTitle: 'How many did you buy?',
  boughtLead: 'Change the number if you bought a different amount.',
  badTablets: 'Enter a number from 0 to 120',
  less: 'One less',
  more: 'One more',
  toReview: 'Check before sending',

  reviewTitle: 'This is what the clinic will see',
  boughtOn: (date) => `Bought on ${date}`,
  nothing: 'Nothing bought',
  urgent: 'Asking the clinic for help',
  notSent: 'Your budget and prices won’t be sent',
  send: 'Send to the clinic',
  sending: 'Sending',
  failed: 'Not sent yet. Try again.',
  retry: 'Try again',

  statusTitle: 'Your medicines',
  sent: 'Sent',
  seen: 'The clinic has seen it',
  notSeen: 'The clinic hasn’t seen it yet',
  notYetSent: 'Nothing sent yet',
  through: (date) => `Enough until ${date}`,
  noTablets: 'Nothing bought yet',
  countNote: 'This only counts what you bought here, not what you already have at home.',
  again: 'I’m buying again',
  cheaper: (med) => `Your doctor approved a cheaper option for ${med}`,
  newPrice: 'Enter the new price',
  gapOk: 'OK for now, says your doctor',

  safety: 'Don’t wait for this app if you feel unwell. Call the clinic or see a doctor right away.',
  sample: 'Sample only. Not reviewed by a doctor or pharmacist.',
  prototype: 'This app is a prototype and hasn’t been reviewed by experts. Follow your doctor and pharmacist.',
  show3d: 'View in 3D',
  loading3d: 'Opening 3D',
  failed3d: 'This phone can’t open the 3D view',
  credit3d: 'Model: Kristen Browne, HuBMAP, CC BY 4.0, simplified and recolored',
  bodyLabel: 'Drawing of the body',
}

export const COPY = { fil, en }

const KEY = 'linawrx:lang'
const listeners = new Set<() => void>()
let lang: Lang = 'fil'
try {
  if (localStorage.getItem(KEY) === 'en') lang = 'en'
} catch {
  // Storage is blocked. Tagalog it is.
}

export function setLang(next: Lang) {
  lang = next
  try {
    localStorage.setItem(KEY, next)
  } catch {
    // The choice still holds until the tab closes.
  }
  listeners.forEach((l) => l())
}

const subscribe = (l: () => void) => {
  listeners.add(l)
  return () => void listeners.delete(l)
}

export const useLang = () => useSyncExternalStore(subscribe, () => lang)
export const useCopy = () => COPY[useLang()]
