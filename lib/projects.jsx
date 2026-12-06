export const STATUS_LABELS = { active: '진행 중', done: '완료', paused: '쉬는 중' };

export function StatusBadge({ status }) {
  return <span className={'status-badge ' + status}>{STATUS_LABELS[status] ?? status}</span>;
}
