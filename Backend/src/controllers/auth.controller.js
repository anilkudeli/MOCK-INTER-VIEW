import { ApiResponse } from '../utils/apiResponse.js';

export class AuthController {
  constructor(service) { this.service = service; }
  register = async (req, res) => ApiResponse.success(res, { status: 201, message: 'Registration successful', data: await this.service.register(req.body, req) });
  login = async (req, res) => ApiResponse.success(res, { message: 'Login successful', data: await this.service.login(req.body, req) });
  refresh = async (req, res) => ApiResponse.success(res, { message: 'Token refreshed', data: await this.service.refresh(req.body.refreshToken, req) });
  logout = async (req, res) => { await this.service.logout(req.user.id, req.body.refreshToken, req.body.all, req); return ApiResponse.success(res, { message: 'Logout successful', data: {} }); };
  logoutAll = async (req, res) => { await this.service.logout(req.user.id, null, true, req); return ApiResponse.success(res, { message: 'All sessions revoked', data: {} }); };
  forgotPassword = async (req, res) => ApiResponse.success(res, { message: 'Request accepted', data: await this.service.forgotPassword(req.body.email, req) });
  resetPassword = async (req, res) => ApiResponse.success(res, { message: 'Password reset successful', data: await this.service.resetPassword(req.body.token, req.body.password, req) });
  changePassword = async (req, res) => ApiResponse.success(res, { message: 'Password changed', data: await this.service.changePassword(req.user.id, req.body.currentPassword, req.body.newPassword, req) });
  verifyEmail = async (req, res) => ApiResponse.success(res, { message: 'Email verified', data: await this.service.verifyEmail(req.params.token, req) });
  resendVerification = async (req, res) => ApiResponse.success(res, { message: 'Verification request accepted', data: await this.service.resendVerification(req.body.email, req) });
  me = async (req, res) => ApiResponse.success(res, { message: 'Profile retrieved', data: await this.service.me(req.user.id) });
  updateMe = async (req, res) => ApiResponse.success(res, { message: 'Profile updated', data: await this.service.updateMe(req.user.id, req.body) });
  deactivateMe = async (req, res) => ApiResponse.success(res, { message: 'Account deactivated', data: await this.service.deactivateMe(req.user.id, req) });
  sessions = async (req, res) => ApiResponse.success(res, { message: 'Sessions retrieved', data: await this.service.listSessions(req.user.id) });
  deleteSession = async (req, res) => ApiResponse.success(res, { message: 'Session revoked', data: await this.service.deleteSession(req.user.id, req.params.id) });
}
