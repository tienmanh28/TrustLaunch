import type {Wrap} from '../../text';
import type vi from './recovery.vi';

const en: typeof vi = {
  home: 'Home',
  research: 'Research',
  sepoliaProjects: 'Sepolia projects',
  title: "This content can't be opened",
  text: "Your connection may be interrupted or the page hit an error. You can go to another page, or reload when you're ready.",
  navLabel: 'Recovery options',
  sepoliaReadOnly: 'Sepolia, read-only',
  unsavedNote: "Changes held only in memory may be lost when you reload or open a new tab. This doesn't delete saved data.",
  reload: 'Reload the page',
  stillFailing: (a: Wrap) => <>If reloading still doesn't help, you can {a('open this page in a new tab')}.</>,
  sectionLabel: 'Content recovery',
};

export default en;
