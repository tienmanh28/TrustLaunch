import type {Value} from '../../text';

export default {
  missing: 'Hãy chọn ngày kết thúc.',
  invalid: 'Thời gian này chưa phù hợp. Hãy chọn thời gian khác.',
  past: 'Ngày này đã qua. Hãy chọn một ngày khác.',
  dateTime: (day: Value, month: Value, year: Value, time: Value) => `${day}/${month}/${year} lúc ${time}`,
  notChosen: 'Chưa chọn',
  localTime: 'Giờ địa phương',
  localTimeOffset: (part: Value, floor: Value, part2: Value) => `Giờ địa phương (GMT${part}${floor}${part2})`,
};
