/** Presentation-only aliases for canonical Sepolia demo fixtures.
 * Never feed these values into metadata hashing, evidence, or transactions.
 */
const fixtureDisplay: Readonly<Record<string, {
  displayTitle: string;
  displayDescription: string;
  technicalFixtureLabel: string;
}>> = Object.freeze({
  '0x5f738245f07113f5646582c9f56386390176bb6a7512b70395c5e0a05810be38': {
    displayTitle: 'Chương trình tài trợ nghiên cứu',
    displayDescription: 'Tài trợ theo từng cột mốc với bằng chứng có thể kiểm chứng, hỗ trợ các dự án nghiên cứu và phát triển ý tưởng mới.',
    technicalFixtureLabel: 'D2',
  },
  '0x22d7edcc6b25f222062febd29053830bf99622a0edc4b0768007122715459840': {
    displayTitle: 'Quỹ đổi mới cộng đồng',
    displayDescription: 'Hỗ trợ các ý tưởng và dự án đổi mới từ cộng đồng, với Reviewer đánh giá theo tiêu chí từng cột mốc; khác địa chỉ không bảo đảm độc lập danh tính.',
    technicalFixtureLabel: 'D2-M',
  },
  '0x9db2e7f89aab7a2f43534c1b2685fc4ac3888231c2ce987cfd8d3c1c27326a96': {
    displayTitle: 'Dự án mẫu TrustLaunch v2',
    displayDescription: 'Dự án thật trên mạng thử Sepolia, đã đi hết vòng đời: góp vốn, nộp bằng chứng, thẩm định, nhận tiền và huy hiệu. Chỉ dùng token thử.',
    technicalFixtureLabel: 'v2 demo',
  },
});

type ProjectDisplayMetadata = {
  displayTitle?: string;
  displayDescription?: string;
  technicalFixtureLabel?: string;
};
export function getProjectDisplayMetadata(projectId: string, metadata: {title: string; description?: string}): ProjectDisplayMetadata & {displayTitle: string};
export function getProjectDisplayMetadata(projectId: string, metadata?: {title?: string; description?: string}): ProjectDisplayMetadata;
export function getProjectDisplayMetadata(projectId: string, metadata: {title?: string; description?: string} = {}): ProjectDisplayMetadata {
  const key = projectId.toLowerCase();
  const fixture = Object.hasOwn(fixtureDisplay, key) ? fixtureDisplay[key] : undefined;
  return fixture ? {...fixture} : {displayTitle: metadata.title, displayDescription: metadata.description};
}
