/** Navigation hints describe entry context only. They never authorize an action. */
export const taskOrigins = {
  reviewer: {label: 'Nhiệm vụ Reviewer', to: '/sepolia/reviewer'},
  portfolio: {label: 'Dự án của tôi', to: '/sepolia/dashboard'},
  projects: {label: 'Khám phá dự án', to: '/sepolia/projects'},
} as const;
export type TaskOrigin = keyof typeof taskOrigins;
export interface Crumb {label: string; to?: string}
export function taskOrigin(value: string | null | undefined): TaskOrigin | undefined {
  return value === 'reviewer' || value === 'portfolio' || value === 'projects' ? value : undefined;
}
export function routeOrigin(pathname: string, search: string): TaskOrigin | undefined {
  if (pathname === '/sepolia/reviewer') return 'reviewer';
  if (pathname === '/sepolia/dashboard') return 'portfolio';
  if (pathname === '/sepolia/projects') return 'projects';
  return taskOrigin(new URLSearchParams(search).get('from'));
}
export function withTaskOrigin(path: string, origin?: TaskOrigin) {
  if (!origin || !/^\/sepolia\/projects\/0x[\da-fA-F]{64}(?:\?(?:from=(?:reviewer|portfolio|projects)(?:&registry=v[12])?|registry=v[12]))?(?:#(?:review|current-task))?$/.test(path)) return path;
  const [base, hash] = path.split('#');
  const registry = new URLSearchParams(base.split('?')[1]).get('registry');
  return `${base.split('?')[0]}?from=${origin}${registry ? `&registry=${registry}` : ''}${hash ? `#${hash}` : ''}`;
}
export function projectCrumbs(title: string, origin: TaskOrigin = 'projects', milestone?: string): Crumb[] {
  return [{label: taskOrigins[origin].label, to: taskOrigins[origin].to}, {label: title}, ...(milestone ? [{label: `Milestone ${milestone}`}]: [])];
}
export function routeTask(pathname: string): {crumbs: Crumb[]; objective: string} | undefined {
  const home = {label: 'Trang chủ', to: '/'};
  const routes: Record<string, {label: string; objective: string}> = {
    '/sepolia/projects': {label: 'Khám phá dự án', objective: 'Đọc mục tiêu và tiến độ trước khi chọn dự án để tham gia.'},
    '/sepolia/dashboard': {label: 'Dự án của tôi', objective: 'Mở dự án bạn tạo hoặc đóng góp để tiếp tục đúng việc của ví hiện tại.'},
    '/sepolia/reviewer': {label: 'Nhiệm vụ Reviewer', objective: 'Lời mời và đánh giá đang hoạt động ở trên; tài sản và lịch sử ở dưới.'},
    '/sepolia/create': {label: 'Tạo dự án gọi vốn', objective: 'Điền thông tin dự án, chọn thời hạn và kiểm tra trước khi xác nhận trong ví.'},
    '/sepolia': {label: 'Escrow thử nghiệm', objective: 'Đây là escrow được cấu hình riêng; xem trạng thái trước khi thực hiện thao tác.'},
    '/explore': {label: 'Khám phá demo', objective: 'Dữ liệu mô phỏng trong trình duyệt, tách biệt với dự án on-chain.'},
    '/dashboard': {label: 'Đóng góp demo của tôi', objective: 'Theo dõi khoản đóng góp mô phỏng; không phải số dư hoặc quyền trên chain.'},
    '/create': {label: 'Tạo dự án demo', objective: 'Tạo chiến dịch mô phỏng trong trình duyệt.'},
    '/demo/journey': {label: 'Hành trình tài trợ', objective: 'Theo dõi một dự án thử nghiệm Sepolia từ góp vốn đến rút khoản đã giải ngân.'},
    '/activity': {label: 'Nhật ký hoạt động mô phỏng', objective: 'Xem lịch sử mô phỏng; mở dự án để xem ngữ cảnh hiện tại.'},
    '/research': {label: 'Nghiên cứu kinh doanh', objective: 'Đọc nghiên cứu và nguồn tham chiếu trước khi khám phá ví dụ.'},
    '/lab': {label: 'Phòng thí nghiệm hash', objective: 'Tính hash và đối chiếu cam kết thật trên Sepolia; không cần ví.'},
    '/404': {label: 'Không tìm thấy trang', objective: 'Trở về Trang chủ hoặc danh sách dự án để tiếp tục.'},
  };
  if (routes[pathname]) return {crumbs: [home, {label: routes[pathname].label}], objective: routes[pathname].objective};
  if (/^\/research\/mo-hinh\/[^/]+$/.test(pathname)) return {crumbs: [{label: 'Nghiên cứu kinh doanh', to: '/research'}, {label: 'Mô hình kinh tế'}], objective: 'Số liệu minh họa để học, không phải kết quả của doanh nghiệp thật.'};
  if (/^\/research\/[^/]+$/.test(pathname)) return {crumbs: [{label: 'Nghiên cứu kinh doanh', to: '/research'}, {label: 'Hồ sơ nghiên cứu'}], objective: 'Bạn đang đọc hồ sơ tham chiếu, không thực hiện thao tác tài chính.'};
  const founder = /^\/founder\/projects\/([^/]+)$/.exec(pathname);
  const demo = /^\/projects\/([^/]+)$/.exec(pathname);
  if (founder || demo) {
    const id = (founder || demo)![1];
    return {crumbs: [{label: 'Khám phá demo', to: '/explore'}, ...(founder ? [{label: 'Dự án demo', to: `/projects/${id}`}]: []), {label: founder ? 'Thao tác Creator demo' : 'Chi tiết dự án demo'}], objective: founder ? 'Quản lý milestone mô phỏng; quay lại dự án để xem toàn bộ tiến độ.' : 'Hiểu dự án trước khi đóng góp mô phỏng hoặc mở quản lý Creator.'};
  }
  return undefined;
}
