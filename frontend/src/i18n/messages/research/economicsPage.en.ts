import type {Value} from '../../text';
import type vi from './economicsPage.vi';

const en: typeof vi = {
  title: (title: Value) => `Business model: ${title}`,
  notFoundTitle: 'This model does not exist',
  notFoundText: 'The address does not match any demo project.',
  back: 'Go to Research',
};

export default en;
