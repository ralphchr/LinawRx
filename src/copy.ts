// Every Tagalog string the patient sees, in one place for review.
import type { ClinicAction, Mark, MedId } from './types'

export const MED: Record<MedId, string> = {
  diabetes: 'Gamot sa diabetes',
  bp: 'Gamot sa altapresyon',
  cholesterol: 'Gamot sa kolesterol',
  vitamins: 'Bitamina',
}

export const HELPS: Record<MedId, string> = {
  diabetes: 'Tumutulong protektahan ang mga bato (kidney)',
  bp: 'Tumutulong protektahan ang puso',
  cholesterol: 'Tumutulong protektahan ang mga ugat na dinadaluyan ng dugo',
  vitamins: 'Walang partikular na bahagi ng katawan',
}

export const MARK: Record<Mark, string> = {
  full: 'Bilhin nang buo',
  fewer: 'Puwedeng mas kaunting araw',
  wait: 'Puwedeng ipagpaliban',
}

export const ACTION: Record<ClinicAction, string> = {
  contacted: 'Nakipag-ugnayan na ang klinika',
  assistance: 'May iminungkahing tulong pinansyal ang klinika',
  to_doctor: 'Ipinasa na sa doktor',
}

export const T = {
  loading: 'Binubuksan',
  live: 'Konektado',
  offline: 'Kumokonekta',
  refresh: 'I-refresh',
  back: 'Bumalik',
  waitingTitle: 'Wala pang reseta',
  waiting: 'Lalabas dito ang listahan kapag naipadala na ito ng doktor',

  medsTitle: 'Ang reseta mo',
  medsLead: 'Nakaayos ayon sa doktor mo. Pindutin ang gamot para makita kung ano ang tinutulungan nito.',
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
  total: 'Kabuuan',
  left: (peso: string) => `${peso} ang matitira`,
  tablets: (n: number) => `${n} tableta`,
  days: (n: number) => `${n} araw`,
  daysCovered: (n: number) => `${n} sa 30 araw ang may gamot`,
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
  tabletsLabel: 'tableta',
  badTablets: 'Ilagay ang bilang mula 0 hanggang 90',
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
  cheaper: (med: string) => `Pumayag ang doktor sa mas murang opsyon para sa ${med.toLowerCase()}`,
  newPrice: 'Ilagay ang bagong presyo',
  gapOk: 'Ayos lang muna, sabi ng doktor',

  safety: 'Huwag hintayin ang app na ito kung masama ang pakiramdam mo. Tumawag sa klinika o magpatingin agad.',
  show3d: 'Tingnan sa 3D',
  loading3d: 'Binubuksan ang 3D',
  failed3d: 'Hindi mabuksan ang 3D sa teleponong ito',
  credit3d: 'Modelo: Kristen Browne, HuBMAP, CC BY 4.0, pinasimple at binago ang kulay',
  bodyLabel: 'Guhit ng katawan',
}
