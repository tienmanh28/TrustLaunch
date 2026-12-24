import {renderToStaticMarkup} from 'react-dom/server';
import {MemoryRouter} from 'react-router-dom';
import {expect, it} from 'vitest';
import {TechnicalDocsPage} from './TechnicalDocsPage';

it('tells the life of a v2 project in the order the v2 contracts enforce', () => {
  const html = renderToStaticMarkup(<MemoryRouter><TechnicalDocsPage/></MemoryRouter>);
  const steps = [...html.slice(html.indexOf('id="docs-flow"')).split('</ol>')[0].matchAll(/<li>(.*?)<\/li>/g)].map(match => match[1]);
  // v1 let people contribute before the project was registered (H1). v2 refuses it: registration first, money second.
  const at = (words: string) => steps.findIndex(step => step.includes(words));
  const order = [at('Creator tạo dự án'), at('đăng ký dự án với ReviewCoordinator'), at('contribute MockUSDC'), at('kích hoạt chậm nhất 7 ngày'), at('nộp bằng chứng'), at('rút phần vốn'), at('chuyển sang hoàn tiền'), at('CredentialNFT.issue')];
  expect(order).toEqual([0, 1, 2, 3, 4, 5, 6, 7]); expect(steps).toHaveLength(8);
});
