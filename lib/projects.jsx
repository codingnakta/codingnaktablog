// Ordered as a project's life usually runs; the editor offers them in this order.
export const STATUS_LABELS = {
  planning: '기획 중', developing: '개발 중', ready: '운영 대기', live: '운영 중',
  paused: '일시 중단', done: '개발 완료', ended: '운영 종료'
};

export function StatusBadge({ status }) {
  return <span className={'status-badge ' + status}>{STATUS_LABELS[status] ?? status}</span>;
}
