import { Button } from '@astryxdesign/core/Button';
import { Text } from '@astryxdesign/core/Text';
import { ApiError } from '../../services/apiClient';

export function packageLoadError(error: unknown, resource: string) {
  if (error instanceof ApiError) {
    if (error.status === 429) return 'Có quá nhiều yêu cầu. Vui lòng thử lại sau.';
    if (error.status === 400) return 'Yêu cầu danh mục gói không hợp lệ.';
    if (error.code === 'NETWORK_ERROR' || error.code === 'TIMEOUT') {
      return `Chưa kết nối được để tải ${resource}. Vui lòng kiểm tra kết nối rồi thử lại.`;
    }
  }
  return `Không thể tải ${resource}. Vui lòng thử lại sau.`;
}

export function PackageListStatus({ state, retry }: {
  state: { status: 'loading' } | { status: 'ready'; data: { items: unknown[] } } | { status: 'error'; error: unknown };
  retry: () => void;
}) {
  if (state.status === 'loading') return <Text as="p" role="status">Đang tải danh sách gói liệu trình…</Text>;
  if (state.status === 'ready') return state.data.items.length ? null : <Text as="p" role="status">Hiện chưa có gói liệu trình nào.</Text>;
  return <>
    <Text as="p" role="alert">{packageLoadError(state.error, 'danh sách gói liệu trình')}</Text>
    <Button className="spa-button" label="Thử lại" onClick={retry} />
  </>;
}
