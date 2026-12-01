import { Router } from 'express';

export function createApiRoutes({ healthRoutes, systemSettingsRoutes, modeRoutes, syncRoutes, authRoutes, userRoutes, adminRoutes, roleRoutes, resumeRoutes, aiRoutes, interviewRoutes, evaluationRoutes, voiceRoutes, reportRoutes, analyticsRoutes }) {
  const router = Router();
  router.use('/health', healthRoutes);
  router.use('/system/settings', systemSettingsRoutes);
  if (modeRoutes) router.use('/system/mode', modeRoutes);
  if (syncRoutes) router.use('/sync', syncRoutes);
  if (authRoutes) router.use('/auth', authRoutes);
  if (userRoutes) router.use('/users', userRoutes);
  if (adminRoutes) router.use('/admin', adminRoutes);
  if (roleRoutes) router.use('/job-roles', roleRoutes);
  if (resumeRoutes) router.use('/resumes', resumeRoutes);
  if (aiRoutes) router.use('/ai', aiRoutes);
  if (interviewRoutes) router.use('/interviews', interviewRoutes);
  if (evaluationRoutes) {
    router.use('/interviews', evaluationRoutes);
    router.use('/evaluation', evaluationRoutes);
  }
  if (voiceRoutes) router.use('/', voiceRoutes);
  if (reportRoutes) router.use('/', reportRoutes);
  if (analyticsRoutes) router.use('/', analyticsRoutes);
  return router;
}
