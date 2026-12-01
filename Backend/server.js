import { Router } from 'express';
import { env as loadedEnv } from './src/config/env.js';
import { createLogger } from './src/config/logger.js';
import { DatabaseManager, connectConfiguredDatabases } from './src/config/database.js';
import { OperatingMode } from './src/config/operatingMode.js';
import { createApp } from './src/app.js';
import { createHealthRoutes } from './src/routes/health.routes.js';
import { createApiRoutes } from './src/routes/index.js';
import { createSystemSettingsModel } from './src/models/SystemSettings.js';
import { SystemSettingsRepository } from './src/repositories/systemSettings.repository.js';
import { SystemSettingsService } from './src/services/systemSettings.service.js';
import { createSystemSettingsRoutes } from './src/routes/systemSettings.routes.js';
import { createUserModel } from './src/models/User.js';
import { createRefreshTokenModel } from './src/models/RefreshToken.js';
import { createNotificationModel } from './src/models/Notification.js';
import { createAuditLogModel } from './src/models/AuditLog.js';
import { AuthRepository } from './src/repositories/auth.repository.js';
import { AuthService } from './src/services/auth.service.js';
import { TokenService } from './src/integrations/auth/tokenService.js';
import { EmailService } from './src/integrations/email/emailService.js';
import { AuthController } from './src/controllers/auth.controller.js';
import { createAuthenticate } from './src/middleware/authenticate.js';
import { authorize } from './src/middleware/authorize.js';
import { createAuthRoutes } from './src/routes/auth.routes.js';
import { createSkillModel } from './src/models/Skill.js';
import { createInterviewSessionModel } from './src/models/InterviewSession.js';
import { UserRepository } from './src/repositories/user.repository.js';
import { UserService } from './src/services/user.service.js';
import { UserController } from './src/controllers/user.controller.js';
import { createUserRoutes } from './src/routes/user.routes.js';
import { AdminController } from './src/controllers/admin.controller.js';
import { createAdminRoutes } from './src/routes/admin.routes.js';
import { createJobRoleModel } from './src/models/JobRole.js';
import { RoleRepository } from './src/repositories/role.repository.js';
import { RoleService } from './src/services/role.service.js';
import { RoleController } from './src/controllers/role.controller.js';
import { createRoleRoutes } from './src/routes/role.routes.js';
import { createResumeModel } from './src/models/Resume.js';
import { ResumeRepository } from './src/repositories/resume.repository.js';
import { ResumeService } from './src/services/resume.service.js';
import { ResumeController } from './src/controllers/resume.controller.js';
import { createResumeRoutes } from './src/routes/resume.routes.js';
import { createResumeCleanupJob } from './src/jobs/resumeCleanup.job.js';
import { OllamaProvider } from './src/integrations/ai/ollamaProvider.js';
import { CloudProvider } from './src/integrations/ai/cloudProvider.js';
import { ProviderRegistry } from './src/integrations/ai/providerRegistry.js';
import { AIService } from './src/services/ai.service.js';
import { AIController } from './src/controllers/ai.controller.js';
import { createAIRoutes } from './src/routes/ai.routes.js';
import { createInterviewQuestionModel } from './src/models/InterviewQuestion.js';
import { createInterviewAnswerModel } from './src/models/InterviewAnswer.js';
import { InterviewRepository } from './src/repositories/interview.repository.js';
import { InterviewService } from './src/services/interview.service.js';
import { InterviewController } from './src/controllers/interview.controller.js';
import { createInterviewRoutes } from './src/routes/interview.routes.js';
import { createInterviewExpiryJob } from './src/jobs/interviewExpiry.job.js';
import { createInterviewReportModel } from './src/models/InterviewReport.js';
import { createUserAnalyticsModel } from './src/models/UserAnalytics.js';
import { ReportAnalyticsRepository } from './src/repositories/reportAnalytics.repository.js';
import { ReportService } from './src/services/report.service.js';
import { AnalyticsService } from './src/services/analytics.service.js';
import { ReportController } from './src/controllers/report.controller.js';
import { AnalyticsController } from './src/controllers/analytics.controller.js';
import { createReportRoutes } from './src/routes/report.routes.js';
import { createAnalyticsRoutes } from './src/routes/analytics.routes.js';
import { createAnalyticsRebuildJob } from './src/jobs/analyticsRebuild.job.js';
import { createVoiceAudioModel } from './src/models/VoiceAudio.js';
import { createTranscriptionModel } from './src/models/Transcription.js';
import { VoiceRepository } from './src/repositories/voice.repository.js';
import { VoiceService } from './src/services/voice.service.js';
import { VoiceController } from './src/controllers/voice.controller.js';
import { createVoiceRoutes } from './src/routes/voice.routes.js';
import { LocalSTTProvider, CloudSTTProvider, STTProviderRegistry } from './src/integrations/voice/sttProvider.js';
import { LocalTTSProvider, CloudTTSProvider, TTSProviderRegistry } from './src/integrations/voice/ttsProvider.js';
import { createVoiceCleanupJob } from './src/jobs/voiceCleanup.job.js';
import { createInterviewEvaluationModel } from './src/models/InterviewEvaluation.js';
import { EvaluationRepository } from './src/repositories/evaluation.repository.js';
import { EvaluationService } from './src/services/evaluation.service.js';
import { EvaluationController } from './src/controllers/evaluation.controller.js';
import { createEvaluationRoutes } from './src/routes/evaluation.routes.js';
import { createModeRoutes } from './src/routes/mode.routes.js';
import { createSyncRoutes } from './src/routes/sync.routes.js';
import { SyncService } from './src/services/sync.service.js';
import { createOfflineSyncOperationModel, createSyncConflictModel, createSyncDeviceModel, createSyncDocumentModel } from './src/models/OfflineSyncOperation.js';
import { createSyncJob } from './src/jobs/sync.job.js';

const logger = createLogger(loadedEnv);
const database = new DatabaseManager(loadedEnv, logger);

async function bootstrap() {
  await connectConfiguredDatabases(database, loadedEnv);

  const operatingMode = new OperatingMode({ env: loadedEnv, database, logger });
  database.setOperatingMode(operatingMode);
  operatingMode.start();
  const connection = database.selectConnection();
  const modelConnection = database.modelConnection();
  let modeRoutes;
  let syncRoutes;
  let systemSettingsRoutes;
  let authRoutes;
  let userRoutes;
  let adminRoutes;
  let roleRoutes;
  let resumeRoutes;
  let aiRoutes;
  let interviewRoutes;
  let evaluationRoutes;
  let voiceRoutes;
  let reportRoutes;
  let analyticsRoutes;
  let interviewExpiry;
  let voiceCleanup;
  let analyticsRebuild;
  let syncJob;
  let authenticate;
  let aiRegistry;
  if (connection) {
    const authRepository = new AuthRepository({
      User: createUserModel(modelConnection),
      RefreshToken: createRefreshTokenModel(modelConnection),
      Notification: createNotificationModel(modelConnection),
      AuditLog: createAuditLogModel(modelConnection),
      LocalUser: database.get('local') ? createUserModel(database.get('local')) : null
    });
    const tokens = new TokenService(loadedEnv, operatingMode);
    const authService = new AuthService({ env: loadedEnv, repository: authRepository, tokens, emailService: new EmailService(loadedEnv, logger), logger });
    authenticate = createAuthenticate(tokens, authRepository, operatingMode);
    const model = createSystemSettingsModel(modelConnection);
    systemSettingsRoutes = createSystemSettingsRoutes(new SystemSettingsService(new SystemSettingsRepository(model)), authenticate);
    authRoutes = createAuthRoutes({ controller: new AuthController(authService), authenticate, env: loadedEnv });
    modeRoutes = createModeRoutes({ modeManager: operatingMode, authenticate });

    const User = createUserModel(modelConnection);
    const Skill = createSkillModel(modelConnection);
    const InterviewSession = createInterviewSessionModel(modelConnection);
    const AuditLog = createAuditLogModel(modelConnection);
    const JobRole = createJobRoleModel(modelConnection);
    const Resume = createResumeModel(modelConnection);
    const userRepository = new UserRepository({ User, Skill, InterviewSession, AuditLog, JobRole });
    const userService = new UserService(userRepository);
    userRoutes = createUserRoutes({ controller: new UserController(userService), authenticate });
    adminRoutes = createAdminRoutes({ controller: new AdminController(userService), authenticate });

    const roleService = new RoleService(new RoleRepository(JobRole));
    roleRoutes = createRoleRoutes({ controller: new RoleController(roleService), authenticate });

    const localAI = new OllamaProvider(loadedEnv);
    const cloudAI = new CloudProvider(loadedEnv);
    aiRegistry = new ProviderRegistry({ env: loadedEnv, localProvider: localAI, cloudProvider: cloudAI, logger, modeManager: operatingMode });
    const aiService = new AIService(aiRegistry);
    aiRoutes = createAIRoutes({ controller: new AIController(aiService), authenticate, env: loadedEnv });
    const interviewService = new InterviewService({
      repository: new InterviewRepository({
        InterviewSession,
        InterviewQuestion: createInterviewQuestionModel(modelConnection),
        InterviewAnswer: createInterviewAnswerModel(modelConnection),
        JobRole,
        Resume,
        User
      }),
      aiService,
      env: loadedEnv
    });
    interviewRoutes = createInterviewRoutes({ controller: new InterviewController(interviewService), authenticate, env: loadedEnv });
    const evaluationRepository = new EvaluationRepository({
      InterviewSession,
      InterviewQuestion: interviewService.repository.InterviewQuestion,
      InterviewAnswer: interviewService.repository.InterviewAnswer,
      InterviewEvaluation: createInterviewEvaluationModel(modelConnection)
    });
    const InterviewQuestion = interviewService.repository.InterviewQuestion;
    const InterviewAnswer = interviewService.repository.InterviewAnswer;
    const reportAnalyticsRepository = new ReportAnalyticsRepository({
      InterviewReport: createInterviewReportModel(modelConnection),
      UserAnalytics: createUserAnalyticsModel(modelConnection),
      InterviewSession,
      InterviewQuestion,
      InterviewAnswer,
      InterviewEvaluation: createInterviewEvaluationModel(modelConnection),
      JobRole
    });
    const analyticsService = new AnalyticsService({ repository: reportAnalyticsRepository });
    const reportService = new ReportService({ repository: reportAnalyticsRepository, analyticsService, aiService, env: loadedEnv });
    const evaluationService = new EvaluationService({ repository: evaluationRepository, aiService, systemSettingsRepository: new SystemSettingsRepository(model), reportService, env: loadedEnv });
    evaluationRoutes = createEvaluationRoutes({ controller: new EvaluationController(evaluationService), authenticate });
    reportRoutes = createReportRoutes({ controller: new ReportController(reportService), authenticate });
    analyticsRoutes = createAnalyticsRoutes({ controller: new AnalyticsController(analyticsService), authenticate, authorize });
    analyticsRebuild = createAnalyticsRebuildJob({ analyticsService, repository: reportAnalyticsRepository, logger });
    analyticsRebuild.start();

    const sttRegistry = new STTProviderRegistry({ env: loadedEnv, localProvider: new LocalSTTProvider(loadedEnv), cloudProvider: new CloudSTTProvider(loadedEnv), logger, modeManager: operatingMode });
    const ttsRegistry = new TTSProviderRegistry({ env: loadedEnv, localProvider: new LocalTTSProvider(loadedEnv), cloudProvider: new CloudTTSProvider(loadedEnv), logger, modeManager: operatingMode });
    const VoiceAudio = createVoiceAudioModel(modelConnection);
    const voiceService = new VoiceService({
      repository: new VoiceRepository({ VoiceAudio, Transcription: createTranscriptionModel(modelConnection), InterviewSession, InterviewQuestion: interviewService.repository.InterviewQuestion, InterviewAnswer: interviewService.repository.InterviewAnswer }),
      sttRegistry, ttsRegistry, env: loadedEnv, logger
    });
    voiceRoutes = createVoiceRoutes({ controller: new VoiceController(voiceService), authenticate, env: loadedEnv });
    voiceCleanup = createVoiceCleanupJob({ service: voiceService, logger });
    voiceCleanup.start();

    interviewExpiry = createInterviewExpiryJob({ service: interviewService, logger });
    interviewExpiry.start();

    const resumeService = new ResumeService({ repository: new ResumeRepository({ Resume, Skill }), env: loadedEnv, logger, aiService });
    resumeRoutes = createResumeRoutes({ controller: new ResumeController(resumeService), authenticate, env: loadedEnv });
    const resumeCleanup = createResumeCleanupJob({ service: resumeService, logger, intervalMs: 3600000 });
    resumeCleanup.start();

    const localConnection = database.get('local') || connection;
    const cloudConnection = database.get('cloud') || connection;
    const syncService = new SyncService({
      Operation: createOfflineSyncOperationModel(localConnection),
      Document: createSyncDocumentModel(localConnection),
      Conflict: createSyncConflictModel(localConnection),
      Device: createSyncDeviceModel(localConnection),
      RemoteOperation: createOfflineSyncOperationModel(cloudConnection),
      RemoteDocument: createSyncDocumentModel(cloudConnection),
      syncModels: [
        { model: createUserModel(localConnection), entityType: 'profile' },
        { model: createInterviewSessionModel(localConnection), entityType: 'session' },
        { model: createInterviewQuestionModel(localConnection), entityType: 'question' },
        { model: createInterviewAnswerModel(localConnection), entityType: 'answer' },
        { model: createInterviewEvaluationModel(localConnection), entityType: 'evaluation' },
        { model: createInterviewReportModel(localConnection), entityType: 'report' },
        { model: createResumeModel(localConnection), entityType: 'resume' }
      ],
      logger,
      env: loadedEnv,
      modeManager: operatingMode
    });
    syncRoutes = createSyncRoutes({ service: syncService, authenticate });
    syncJob = createSyncJob({ service: syncService, logger, intervalMs: loadedEnv.SYNC_JOB_INTERVAL_MS });
    await syncJob.start();
  } else {
    systemSettingsRoutes = Router();
  }

  if (!aiRegistry) {
    const localAI = new OllamaProvider(loadedEnv);
    const cloudAI = new CloudProvider(loadedEnv);
    aiRegistry = new ProviderRegistry({ env: loadedEnv, localProvider: localAI, cloudProvider: cloudAI, logger, modeManager: operatingMode });
  }
  const healthRoutes = createHealthRoutes({ env: loadedEnv, database, aiStatus: async () => {
    const status = await aiRegistry.status();
    return { status: status.providers.some((item) => item.status === 'healthy') ? 'healthy' : 'not_configured', mode: status.mode, providers: status.providers };
  } });
  const apiRoutes = createApiRoutes({ healthRoutes, systemSettingsRoutes, modeRoutes, syncRoutes, authRoutes, userRoutes, adminRoutes, roleRoutes, resumeRoutes, aiRoutes, interviewRoutes, evaluationRoutes, voiceRoutes, reportRoutes, analyticsRoutes });
  const app = createApp({ env: loadedEnv, logger, database, apiRoutes });

  const server = app.listen(loadedEnv.PORT, () => {
    logger.info({ port: loadedEnv.PORT, mode: loadedEnv.APP_MODE }, 'MockMate backend listening');
  });

  let shuttingDown = false;
  async function shutdown(signal) {
    if (shuttingDown) return;
    shuttingDown = true;
    logger.info({ signal }, 'Graceful shutdown started');
    interviewExpiry?.stop();
    voiceCleanup?.stop();
    analyticsRebuild?.stop();
    syncJob?.stop();
    operatingMode.stop();
    server.close(async () => {
      await database.disconnect();
      logger.info('Graceful shutdown complete');
      process.exit(0);
    });
    setTimeout(() => process.exit(1), 10000).unref();
  }

  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
  if (process.platform === 'win32') process.on('SIGBREAK', () => shutdown('SIGBREAK'));
  if (process.send) process.on('message', (message) => {
    if (message === 'shutdown') shutdown('IPC');
  });
}

bootstrap().catch((error) => {
  logger.fatal({ err: error }, 'Backend startup failed');
  process.exit(1);
});
