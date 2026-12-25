import type {Locale} from '../../../i18n';
import type {CreateDraft} from '../types';

/** One story per promise: what the creator hands in, what a reviewer finds missing, and how the creator puts it right. */
export interface Story {evidence: string[]; pass: string; short: string; ask: string; fixed: string; stillShort: string}
interface Samples {
  drafts: CreateDraft[];
  /** Same order as the drafts and their milestones. */
  stories: Story[][];
  /** For a promise that the visitor wrote. */
  own: (criterion: string) => Story;
  again: string;
  file: (lines: string) => string;
}

/**
 * The made-up projects and what people write about them, in both languages at once. They are data, not a dictionary: a
 * project keeps the words it was created with, so its story has to be found after the visitor changes the language.
 */
export const SAMPLES: Record<Locale, Samples> = {
  vi: {
    drafts: [
      {title: 'Vườn rau trên sân thượng', description: 'Biến sân thượng bỏ trống của khu nhà thành vườn rau chung cho 20 gia đình.', fundingDays: 14, milestones: [{criteria: 'Dựng xong 10 luống rau, có ảnh chụp từng luống và danh sách cây đã trồng.', amount: '300', days: 30}]},
      {title: 'Tủ sách trước cổng trường', description: 'Một tủ sách nhỏ, ai cũng mượn được, đặt trước cổng trường tiểu học.', fundingDays: 14, milestones: [{criteria: 'Đặt xong tủ sách với ít nhất 100 cuốn, có ảnh và danh sách sách.', amount: '200', days: 14}]},
      {title: 'Trạm sửa xe đạp miễn phí', description: 'Một trạm nhỏ có đồ nghề để ai cũng tự sửa được xe đạp.', fundingDays: 14, milestones: [
        {criteria: 'Mua đủ bộ đồ nghề theo danh sách, có hoá đơn.', amount: '150', days: 14}, {criteria: 'Mở trạm và ghi lại ít nhất 20 lượt sửa xe.', amount: '100', days: 30}]},
    ],
    stories: [
      [
      {
        evidence: ['Đã dựng xong 10 luống rau trên sân thượng.', 'Ảnh từng luống, đánh số 1 đến 10: https://anh.example/vuon-rau', 'Danh sách cây: rau muống, cải ngọt, cà chua, húng quế.'],
        pass: 'Ảnh có đủ 10 luống rau, kèm danh sách cây đã trồng. Đúng với lời hứa.',
        short: 'Danh sách cây đã có, nhưng ảnh mới thấy 8 trên 10 luống rau.', ask: 'Bạn bổ sung ảnh luống 9 và luống 10 nhé.',
        fixed: 'Bổ sung ảnh luống 9 và luống 10: https://anh.example/vuon-rau-bo-sung', stillShort: 'Ảnh bổ sung vẫn thiếu luống 10, nên chưa đủ 10 luống như lời hứa.'}],
      [
      {
        evidence: ['Đã đặt tủ sách trước cổng trường với 112 cuốn.', 'Ảnh tủ sách: https://anh.example/tu-sach', 'Danh sách 112 cuốn: https://anh.example/danh-sach-sach'],
        pass: 'Ảnh thấy rõ tủ sách, danh sách có 112 cuốn, nhiều hơn 100 cuốn đã hứa.',
        short: 'Ảnh thấy rõ tủ sách, nhưng danh sách mở ra mới có 86 cuốn, chưa đủ 100.', ask: 'Bạn gửi lại danh sách đầy đủ nhé.',
        fixed: 'Danh sách đầy đủ 112 cuốn: https://anh.example/danh-sach-day-du', stillShort: 'Danh sách gửi lại có nhiều tên trùng nhau, đếm lại vẫn chưa đủ 100 cuốn.'}],
      [
      {
        evidence: ['Đã mua đủ 14 món đồ nghề theo danh sách.', 'Ảnh hoá đơn: https://anh.example/hoa-don-do-nghe', 'Ảnh bộ đồ nghề: https://anh.example/do-nghe'],
        pass: 'Hoá đơn có đủ 14 món đồ nghề, khớp với danh sách. Đúng với lời hứa.',
        short: 'Hoá đơn mới có 11 trên 14 món đồ nghề.', ask: 'Bạn bổ sung hoá đơn của 3 món còn lại nhé.',
        fixed: 'Hoá đơn của 3 món còn lại: https://anh.example/hoa-don-bo-sung', stillShort: 'Hoá đơn bổ sung vẫn thiếu 1 món so với danh sách.'},
      {
        evidence: ['Trạm đã mở, sổ ghi lại 23 lượt sửa xe.', 'Ảnh trạm: https://anh.example/tram-sua-xe', 'Ảnh sổ ghi: https://anh.example/so-sua-xe'],
        pass: 'Trạm đã mở, sổ ghi 23 lượt sửa xe, nhiều hơn 20 lượt đã hứa.',
        short: 'Trạm đã mở, nhưng ảnh sổ mới đọc được 15 lượt sửa xe, chưa đủ 20.', ask: 'Bạn chụp lại đủ các trang sổ nhé.',
        fixed: 'Ảnh chụp lại đủ các trang sổ: https://anh.example/so-sua-xe-du-trang', stillShort: 'Ảnh sổ chụp lại vẫn chỉ đếm được 18 lượt, chưa đủ 20.'}],
    ],
    own: criterion => ({
      evidence: [`Đã làm xong điều đã hứa: ${criterion}`, 'Ảnh chụp: https://anh.example/ket-qua'], pass: 'Phần mô tả và ảnh chụp khớp với lời hứa.',
      short: 'Bằng chứng chưa đủ để thấy lời hứa đã làm xong.', ask: 'Bạn bổ sung ảnh chụp kết quả nhé.',
      fixed: 'Bổ sung ảnh chụp kết quả: https://anh.example/ket-qua-bo-sung', stillShort: 'Phần bổ sung vẫn chưa cho thấy lời hứa đã làm xong.'}),
    again: 'Nộp lại vì lần trước chưa có ai thẩm định.',
    file: lines => `Bằng chứng (mô phỏng)\n\n${lines}\n\nĐây là ví dụ nên các đường dẫn không mở ra ảnh thật.\n`,
  },
  en: {
    drafts: [
      {title: 'Rooftop vegetable garden', description: 'Turn the empty roof of our apartment building into a shared vegetable garden for 20 families.', fundingDays: 14, milestones: [{criteria: 'Build 10 vegetable beds, with a photo of each bed and a list of what was planted.', amount: '300', days: 30}]},
      {title: 'Bookcase at the school gate', description: 'A small bookcase at the primary school gate that anyone can borrow from.', fundingDays: 14, milestones: [{criteria: 'Set up the bookcase with at least 100 books, with photos and a list of the books.', amount: '200', days: 14}]},
      {title: 'Free bike repair station', description: 'A small station with tools, so anyone can repair their own bike.', fundingDays: 14, milestones: [
        {criteria: 'Buy every tool on the list, with receipts.', amount: '150', days: 14}, {criteria: 'Open the station and record at least 20 bike repairs.', amount: '100', days: 30}]},
    ],
    stories: [
      [
      {
        evidence: ['All 10 vegetable beds on the roof are built.', 'Photos of each bed, numbered 1 to 10: https://photos.example/rooftop-garden', 'Planted: water spinach, choy sum, tomatoes, Thai basil.'],
        pass: 'The photos show all 10 beds, and there is a list of what was planted. This matches the promise.',
        short: 'The planting list is there, but the photos show only 8 of the 10 beds.', ask: 'Please add photos of beds 9 and 10.',
        fixed: 'Added photos of beds 9 and 10: https://photos.example/rooftop-garden-more', stillShort: 'The added photos still leave out bed 10, so the 10 promised beds are not all shown.'}],
      [
      {
        evidence: ['The bookcase is at the school gate, with 112 books.', 'Photos of the bookcase: https://photos.example/bookcase', 'List of the 112 books: https://photos.example/book-list'],
        pass: 'The photos clearly show the bookcase, and the list has 112 books, more than the 100 promised.',
        short: 'The photos clearly show the bookcase, but the list has only 86 books, short of 100.', ask: 'Please send the full list again.',
        fixed: 'Full list of the 112 books: https://photos.example/full-book-list', stillShort: 'The new list repeats many titles. Counted again, it is still short of 100 books.'}],
      [
      {
        evidence: ['All 14 tools on the list are bought.', 'Photo of the receipts: https://photos.example/tool-receipts', 'Photo of the tools: https://photos.example/tools'],
        pass: 'The receipts cover all 14 tools and match the list. This matches the promise.',
        short: 'The receipts cover only 11 of the 14 tools.', ask: 'Please add the receipts for the other 3 tools.',
        fixed: 'Receipts for the other 3 tools: https://photos.example/more-receipts', stillShort: 'The added receipts are still 1 tool short of the list.'},
      {
        evidence: ['The station is open, and the logbook shows 23 bike repairs.', 'Photo of the station: https://photos.example/repair-station', 'Photo of the logbook: https://photos.example/repair-log'],
        pass: 'The station is open, and the logbook shows 23 bike repairs, more than the 20 promised.',
        short: 'The station is open, but only 15 bike repairs can be read in the logbook photo, short of 20.', ask: 'Please take photos of every logbook page.',
        fixed: 'New photos of every logbook page: https://photos.example/full-repair-log', stillShort: 'The new logbook photos still show only 18 repairs, short of 20.'}],
    ],
    own: criterion => ({
      evidence: [`The promised work is done: ${criterion}`, 'Photos: https://photos.example/result'], pass: 'The description and the photos match the promise.',
      short: 'The evidence is not enough to show that the promise was kept.', ask: 'Please add photos of the result.',
      fixed: 'Added photos of the result: https://photos.example/result-more', stillShort: 'What was added still does not show that the promise was kept.'}),
    again: 'Submitted again because nobody reviewed it last time.',
    file: lines => `Evidence (simulated)\n\n${lines}\n\nThis is an example, so the links do not open real photos.\n`,
  },
};
