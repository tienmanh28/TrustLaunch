/** The site header stays on screen, so anything above this line is covered. */
const HEADER = 96;
/** Moves the reading position to a new step, and scrolls only when its title would be hidden or far down. */
export function focusHeading(heading: HTMLElement | null) {
  if (!heading) return;
  heading.focus({preventScroll: true});
  const top = (heading.closest('.bf-card') ?? heading).getBoundingClientRect().top, {bottom} = heading.getBoundingClientRect();
  if (top < HEADER || bottom > window.innerHeight * .6) window.scrollTo({top: Math.max(0, window.scrollY + top - HEADER)});
}
/** Goes to the first wrong field and shows it together with its label and message, never under the header. */
export const focusFirstError = () => setTimeout(() => {
  const field = document.querySelector<HTMLElement>('.bf [aria-invalid="true"]');
  if (!field) return;
  field.focus({preventScroll: true}); (field.closest('.bf-field, fieldset, label') ?? field).scrollIntoView({block: 'center'});
});
