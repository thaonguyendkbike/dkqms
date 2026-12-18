export type QmsToastType = 'success' | 'info' | 'error';

export function inferQmsToastType(message: string): QmsToastType {
  const lower = message.toLowerCase();
  if (
    message.includes('❌') ||
    message.includes('⛔') ||
    message.includes('⚠️') ||
    lower.includes('lỗi') ||
    lower.includes('không thể') ||
    lower.includes('thất bại') ||
    lower.includes('quyền hạn') ||
    lower.includes('chỉ xem') ||
    lower.includes('chưa được cấp quyền') ||
    lower.includes('vui lòng') ||
    lower.includes('không tìm thấy') ||
    lower.includes('không hợp lệ') ||
    lower.includes('trống') ||
    lower.includes('chưa có') ||
    lower.includes('chưa chọn') ||
    lower.includes('chưa nhập') ||
    lower.includes('cảnh báo')
  ) {
    return 'error';
  }
  if (
    message.includes('✅') ||
    message.includes('🎉') ||
    lower.includes('thành công') ||
    lower.includes('đã lưu') ||
    lower.includes('đã xóa') ||
    lower.includes('đã cập nhật') ||
    lower.includes('đã xuất') ||
    lower.includes('đã tạo') ||
    lower.includes('đã sao chép') ||
    lower.includes('đã đồng bộ')
  ) {
    return 'success';
  }
  return 'info';
}

let fallbackTimer: ReturnType<typeof setTimeout> | null = null;

function renderFallbackToast(message: string, type: QmsToastType): void {
  if (typeof document === 'undefined') return;
  const existing = document.getElementById('dk_qms_fallback_toast');
  if (existing) existing.remove();
  if (fallbackTimer) clearTimeout(fallbackTimer);

  const palette =
    type === 'error'
      ? { bg: '#fff1f2', border: '#fecdd3', text: '#881337', badge: '#ffe4e6', label: 'Cảnh báo / Lỗi' }
      : type === 'info'
        ? { bg: '#eff6ff', border: '#bfdbfe', text: '#1e3a8a', badge: '#dbeafe', label: 'Thông báo' }
        : { bg: '#ecfdf5', border: '#a7f3d0', text: '#064e3b', badge: '#d1fae5', label: 'Thành công' };

  const el = document.createElement('div');
  el.id = 'dk_qms_fallback_toast';
  el.setAttribute('role', 'status');
  el.style.cssText = [
    'position:fixed',
    'bottom:20px',
    'right:20px',
    'left:auto',
    'max-width:min(420px, calc(100vw - 24px))',
    'z-index:2147483647',
    `background:${palette.bg}`,
    `border:1px solid ${palette.border}`,
    `color:${palette.text}`,
    'border-radius:12px',
    'padding:12px 14px',
    'box-shadow:0 20px 25px -5px rgba(15,23,42,0.18)',
    'font-family:system-ui,-apple-system,sans-serif',
    'font-size:13px',
    'line-height:1.45',
    'display:flex',
    'align-items:flex-start',
    'gap:10px',
    'white-space:pre-line',
  ].join(';');

  const body = document.createElement('div');
  body.style.cssText = 'flex:1;min-width:0;';

  const title = document.createElement('div');
  title.textContent = palette.label.toUpperCase();
  title.style.cssText = 'font-size:10px;font-weight:800;letter-spacing:0.06em;opacity:0.7;margin-bottom:2px;';

  const content = document.createElement('div');
  content.textContent = message;
  content.style.cssText = 'font-weight:600;word-break:break-word;';

  const closeBtn = document.createElement('button');
  closeBtn.type = 'button';
  closeBtn.textContent = '✕';
  closeBtn.setAttribute('aria-label', 'Đóng thông báo');
  closeBtn.style.cssText =
    'border:none;background:transparent;color:inherit;opacity:0.6;cursor:pointer;font-size:14px;font-weight:700;padding:2px 6px;line-height:1;';
  closeBtn.onclick = () => el.remove();

  body.appendChild(title);
  body.appendChild(content);
  el.appendChild(body);
  el.appendChild(closeBtn);
  document.body.appendChild(el);

  fallbackTimer = setTimeout(() => {
    el.remove();
  }, 5000);
}

/**
 * Hiển thị thông báo dạng Toast mượt không khóa màn hình (thay thế native window.alert).
 * Tự động kết nối vào #app_custom_toast của App.tsx khi đang ở giao diện chính,
 * hoặc tự hiển thị toast nổi ở các trang độc lập (/lk, /bm, /tv).
 */
export function showQmsToast(message: unknown, type?: QmsToastType): void {
  const text = String(message ?? '').trim();
  if (!text) return;
  const resolvedType = type ?? inferQmsToastType(text);

  if (typeof window !== 'undefined' && typeof document !== 'undefined') {
    const hasMainAppShell = Boolean(document.getElementById('app_root'));
    if (hasMainAppShell) {
      window.dispatchEvent(
        new CustomEvent('dk_qms_toast', {
          detail: { message: text, type: resolvedType },
        })
      );
    } else {
      renderFallbackToast(text, resolvedType);
    }
  }
}
