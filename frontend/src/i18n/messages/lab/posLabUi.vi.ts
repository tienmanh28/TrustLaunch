/** Codes sent by the PoS lab Worker; see features/lab/labErrorText.ts. */
export default {
  noEligibleStake: 'Cần ít nhất một validator eligible có stake dương; tổng eligible stake phải lớn hơn 0.',
  duplicateId: 'ID validator bị trùng. Mỗi validator cần một ID duy nhất.',
  idFormat: 'ID cần 1–64 ký tự ASCII (chữ, số, _ hoặc -); không trim hay gộp ID.',
  stake: 'Stake cần số nguyên decimal từ 0 đến 2²⁵⁶ − 1, không âm, float, hex hoặc leading zero.',
  eligible: 'Eligibility cần boolean rõ ràng.',
  totalStake: 'Tổng eligible stake phải lớn hơn 0 và không vượt 2²⁵⁶ − 1.',
  seed: 'Seed cần 0x và đúng 64 ký tự hex (32 bytes); đây là seed mẫu công khai.',
  roundCount: 'Số rounds/job phải là số nguyên từ 1 đến 1024.',
  roundIndex: 'Round index cần số nguyên uint64, không dùng số âm hoặc float.',
  range: 'Start round + số rounds vượt miền uint64; giảm index hoặc budget.',
  validators: 'Danh sách cần 1–128 validators hợp lệ, không fields phụ hoặc ID trùng.',
  other: 'Dữ liệu không hợp lệ; kiểm tra validators, seed và round budget.',
};
