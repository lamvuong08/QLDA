/** Dinh dang JSON chung cua API: { success, data, message }. */
export function sendSuccess(res, data, message = 'Thành công', status = 200) {
  res.status(status).json({ success: true, data, message });
}

export function sendError(res, status, message, errors) {
  res.status(status).json({ success: false, data: null, message, ...(errors && { errors }) });
}
