import type {ReactNode} from 'react';

export default {
  stepCount: (count: ReactNode) => <>{count} bước </>,
  whatToday: 'Hôm nay bạn muốn làm gì?',
  meetVaulty: 'Mình là bé Két. Mình giữ tiền cho tới khi người thẩm định duyệt, hoặc tới khi hoàn tiền. Chọn một việc, mình dẫn bạn đi từng bước.',
  onlySimulation: <><strong>Đây là bản MÔ PHỎNG.</strong> Bạn không cần ví, không có tiền thật và không có gì được gửi lên blockchain.</>,
  justLook: 'Chỉ muốn xem, không cần ví',
};
