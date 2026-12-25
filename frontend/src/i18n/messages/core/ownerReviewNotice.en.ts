import type vi from './ownerReviewNotice.vi';

const en: typeof vi = {
  restricted: 'Writing on-chain is locked on the public website. To practise, use the simulation.',
  readOnly: "Real data on the Sepolia testnet, view only. You don't need a wallet. The page only connects one when you press Connect, and it never signs, sends transactions or mints.",
  historyLabel: 'SEPOLIA READ-ONLY · HISTORY',
  history: 'Evidence at the recorded block/date, not the latest balance or state.',
  featuresLabel: 'EXPLORE THE FEATURES',
  features: 'Each feature is labelled DEMO / SIMULATION, SEPOLIA READ-ONLY or RESTRICTED.',
  aboutLabel: 'ABOUT TRUSTLAUNCH',
  about: "Introduction and docs. The website doesn't sign or send transactions.",
  demo: "Demo data and actions aren't blockchain transactions. No real tokens move.",
  modeLabel: 'Experience mode',
  chooseOther: 'Choose another group of features',
};

export default en;
