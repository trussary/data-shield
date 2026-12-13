/**
 * Safely parses a Fetch API Response as JSON.
 * Prevents raw `SyntaxError: Unexpected token 'A', "An error o"... is not valid JSON`
 * when Vercel/proxy returns plain-text or HTML errors (504 timeout, 413 payload too large, 500 crash).
 */
export async function readJsonResponse<T = Record<string, unknown>>(
  res: Response,
  fallbackError = 'Máy chủ trả về phản hồi không hợp lệ. Vui lòng thử lại.'
): Promise<T> {
  const rawText = await res.text();
  const trimmed = rawText.trim();

  if (trimmed) {
    try {
      const parsed = JSON.parse(trimmed) as T & { error?: string };
      if (!res.ok) {
        const msg =
          parsed && typeof parsed === 'object' && typeof parsed.error === 'string' && parsed.error
            ? parsed.error
            : `${fallbackError} (HTTP ${res.status})`;
        throw new Error(msg);
      }
      return parsed;
    } catch (err) {
      // Re-throw structured API error thrown above
      if (err instanceof Error && !(err instanceof SyntaxError)) {
        throw err;
      }
    }
  }

  // Non-JSON response (e.g. Vercel 504 FUNCTION_INVOCATION_TIMEOUT, 413 payload too large, 500 HTML/text)
  if (res.status === 413 || /payload too large|entity too large/i.test(trimmed)) {
    throw new Error(
      'Dung lượng ảnh/file gửi lên quá lớn (giới hạn 4.5MB). Vui lòng giảm số trang ảnh mỗi lần gửi (tốt nhất 1–4 trang) hoặc chọn file nhẹ hơn.'
    );
  }
  if (
    res.status === 504 ||
    res.status === 408 ||
    /FUNCTION_INVOCATION_TIMEOUT|timed out|timeout/i.test(trimmed)
  ) {
    throw new Error(
      'Quá trình phân tích AI mất nhiều thời gian hơn dự kiến (Timeout). Vui lòng thử lại hoặc gửi ít trang ảnh hơn mỗi lượt (1–4 trang).'
    );
  }
  if (res.status === 502 || res.status === 503) {
    throw new Error(
      'Hệ thống AI đang quá tải tạm thời. Vui lòng chờ vài giây rồi bấm thử lại.'
    );
  }
  if (!res.ok) {
    throw new Error(`${fallbackError} (HTTP ${res.status})`);
  }

  throw new Error(fallbackError);
}
