import {messages} from '../../i18n';

const t = () => messages('sepolia').reviewerTrustNotice;
/** Presentation only: these limits describe existing protocol rules. */
export function ReviewerTrustNotice() {
  return <section className="reviewer-trust-notice text-sm space-y-2" aria-label={t().label}>
    <p>{t().intro}</p>
    <details className="space-y-2">
      <summary className="tl-action tl-action--disclosure">{t().question}</summary>
      <p>{t().selection}</p>
      <p>{t().collateral}</p>
      <p>{t().limits}</p>
    </details>
  </section>;
}
