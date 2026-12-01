export class ApiResponse {
  static success(res, { status = 200, message = '', data = {} } = {}) {
    return res.status(status).json({ success: true, message, data, error: null });
  }

  static error(res, { status = 500, message = 'Internal server error', code = 'INTERNAL_ERROR', details = [] } = {}) {
    return res.status(status).json({ success: false, message, data: null, error: { code, details } });
  }
}
