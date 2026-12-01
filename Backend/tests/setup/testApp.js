import { Router } from 'express';
import { createApp } from '../../src/app.js';
import { createHealthRoutes } from '../../src/routes/health.routes.js';
import { createApiRoutes } from '../../src/routes/index.js';
import { createSystemSettingsModel } from '../../src/models/SystemSettings.js';
import { SystemSettingsRepository } from '../../src/repositories/systemSettings.repository.js';
import { SystemSettingsService } from '../../src/services/systemSettings.service.js';
import { createSystemSettingsRoutes } from '../../src/routes/systemSettings.routes.js';
import { createUserModel } from '../../src/models/User.js';
import { createRefreshTokenModel } from '../../src/models/RefreshToken.js';
import { createNotificationModel } from '../../src/models/Notification.js';
import { createAuditLogModel } from '../../src/models/AuditLog.js';
import { AuthRepository } from '../../src/repositories/auth.repository.js';
import { AuthService } from '../../src/services/auth.service.js';
import { TokenService } from '../../src/integrations/auth/tokenService.js';
import { EmailService } from '../../src/integrations/email/emailService.js';
import { AuthController } from '../../src/controllers/auth.controller.js';
import { createAuthenticate } from '../../src/middleware/authenticate.js';
import { createAuthRoutes } from '../../src/routes/auth.routes.js';
import { createSkillModel } from '../../src/models/Skill.js';
import { createInterviewSessionModel } from '../../src/models/InterviewSession.js';
import { UserRepository } from '../../src/repositories/user.repository.js';
import { UserService } from '../../src/services/user.service.js';
import { UserController } from '../../src/controllers/user.controller.js';
import { createUserRoutes } from '../../src/routes/user.routes.js';
import { AdminController } from '../../src/controllers/admin.controller.js';
import { createAdminRoutes } from '../../src/routes/admin.routes.js';
import { createJobRoleModel } from '../../src/models/JobRole.js';
import { RoleRepository } from '../../src/repositories/role.repository.js';
import { RoleService } from '../../src/services/role.service.js';
import { RoleController } from '../../src/controllers/role.controller.js';
import { createRoleRoutes } from '../../src/routes/role.routes.js';
import { createResumeModel } from '../../src/models/Resume.js';
import { ResumeRepository } from '../../src/repositories/resume.repository.js';
import { ResumeService } from '../../src/services/resume.service.js';
import { ResumeController } from '../../src/controllers/resume.controller.js';
import { createResumeRoutes } from '../../src/routes/resume.routes.js';
import { OllamaProvider } from '../../src/integrations/ai/ollamaProvider.js';
import { CloudProvider } from '../../src/integrations/ai/cloudProvider.js';
import { ProviderRegistry } from '../../src/integrations/ai/providerRegistry.js';
import { AIService } from '../../src/services/ai.service.js';
import { AIController } from '../../src/controllers/ai.controller.js';
import { createAIRoutes } from '../../src/routes/ai.routes.js';
import { createInterviewQuestionModel } from '../../src/models/InterviewQuestion.js';
import { createInterviewAnswerModel } from '../../src/models/InterviewAnswer.js';
import { InterviewRepository } from '../../src/repositories/interview.repository.js';
import { InterviewService } from '../../src/services/interview.service.js';
import { InterviewController } from '../../src/controllers/interview.controller.js';
import { createInterviewRoutes } from '../../src/routes/interview.routes.js';
import { createInterviewEvaluationModel } from '../../src/models/InterviewEvaluation.js';
import { EvaluationRepository } from '../../src/repositories/evaluation.repository.js';
import { EvaluationService } from '../../src/services/evaluation.service.js';
import { EvaluationController } from '../../src/controllers/evaluation.controller.js';
import { createEvaluationRoutes } from '../../src/routes/evaluation.routes.js';
import { createVoiceAudioModel } from '../../src/models/VoiceAudio.js';
import { createTranscriptionModel } from '../../src/models/Transcription.js';
import { VoiceRepository } from '../../src/repositories/voice.repository.js';
import { VoiceService } from '../../src/services/voice.service.js';
import { VoiceController } from '../../src/controllers/voice.controller.js';
import { createVoiceRoutes } from '../../src/routes/voice.routes.js';
import { STTProviderRegistry } from '../../src/integrations/voice/sttProvider.js';
import { TTSProviderRegistry } from '../../src/integrations/voice/ttsProvider.js';
import { authorize } from '../../src/middleware/authorize.js';
import { createInterviewReportModel } from '../../src/models/InterviewReport.js';
import { createUserAnalyticsModel } from '../../src/models/UserAnalytics.js';
import { ReportAnalyticsRepository } from '../../src/repositories/reportAnalytics.repository.js';
import { ReportService } from '../../src/services/report.service.js';
import { AnalyticsService } from '../../src/services/analytics.service.js';
import { ReportController } from '../../src/controllers/report.controller.js';
import { AnalyticsController } from '../../src/controllers/analytics.controller.js';
import { createReportRoutes } from '../../src/routes/report.routes.js';
import { createAnalyticsRoutes } from '../../src/routes/analytics.routes.js';

export function createTestApp({ env, logger, database, aiService: suppliedAIService }) {
  const connection = database.selectConnection();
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
  if (connection) {
    const authRepository = new AuthRepository({
      User: createUserModel(connection),
      RefreshToken: createRefreshTokenModel(connection),
      Notification: createNotificationModel(connection),
      AuditLog: createAuditLogModel(connection)
    });
    const tokens = new TokenService(env);
    const emailService = new EmailService(env, logger);
    const authService = new AuthService({ env, repository: authRepository, tokens, emailService, logger });
    const authenticate = createAuthenticate(tokens, authRepository);
    authRoutes = createAuthRoutes({ controller: new AuthController(authService), authenticate, env });
    const model = createSystemSettingsModel(connection);
    systemSettingsRoutes = createSystemSettingsRoutes(new SystemSettingsService(new SystemSettingsRepository(model)), authenticate);

    const User = createUserModel(connection);
    const Skill = createSkillModel(connection);
    const InterviewSession = createInterviewSessionModel(connection);
    const AuditLog = createAuditLogModel(connection);
    const JobRole = createJobRoleModel(connection);
    const Resume = createResumeModel(connection);
    const userRepository = new UserRepository({ User, Skill, InterviewSession, AuditLog, JobRole });
    const userService = new UserService(userRepository);
    userRoutes = createUserRoutes({ controller: new UserController(userService), authenticate });
    adminRoutes = createAdminRoutes({ controller: new AdminController(userService), authenticate });

    const roleService = new RoleService(new RoleRepository(JobRole));
    roleRoutes = createRoleRoutes({ controller: new RoleController(roleService), authenticate });

    const aiRegistry = new ProviderRegistry({ env, localProvider: new OllamaProvider(env), cloudProvider: new CloudProvider(env), logger });
    const aiService = suppliedAIService || new AIService(aiRegistry);
    aiRoutes = createAIRoutes({ controller: new AIController(aiService), authenticate, env });

    const resumeService = new ResumeService({ repository: new ResumeRepository({ Resume, Skill }), env, logger, aiService });
    resumeRoutes = createResumeRoutes({ controller: new ResumeController(resumeService), authenticate, env });
    const interviewService = new InterviewService({
      repository: new InterviewRepository({
        InterviewSession,
        InterviewQuestion: createInterviewQuestionModel(connection),
        InterviewAnswer: createInterviewAnswerModel(connection),
        JobRole,
        Resume,
        User
      }),
      aiService,
      env
    });
    interviewRoutes = createInterviewRoutes({ controller: new InterviewController(interviewService), authenticate, env });
    const evaluationRepository = new EvaluationRepository({
      InterviewSession,
      InterviewQuestion: createInterviewQuestionModel(connection),
      InterviewAnswer: createInterviewAnswerModel(connection),
      InterviewEvaluation: createInterviewEvaluationModel(connection)
    });
    const reportAnalyticsRepository = new ReportAnalyticsRepository({
      InterviewReport: createInterviewReportModel(connection),
      UserAnalytics: createUserAnalyticsModel(connection),
      InterviewSession,
      InterviewQuestion: createInterviewQuestionModel(connection),
      InterviewAnswer: createInterviewAnswerModel(connection),
      InterviewEvaluation: createInterviewEvaluationModel(connection),
      JobRole
    });
    const analyticsService = new AnalyticsService({ repository: reportAnalyticsRepository });
    const reportService = new ReportService({ repository: reportAnalyticsRepository, analyticsService, aiService, env });
    const evaluationService = new EvaluationService({ repository: evaluationRepository, aiService, systemSettingsRepository: new SystemSettingsRepository(model), reportService, env });
    evaluationRoutes = createEvaluationRoutes({ controller: new EvaluationController(evaluationService), authenticate });
    reportRoutes = createReportRoutes({ controller: new ReportController(reportService), authenticate });
    analyticsRoutes = createAnalyticsRoutes({ controller: new AnalyticsController(analyticsService), authenticate, authorize });

    const sttRegistry = new STTProviderRegistry({ env, localProvider: null, cloudProvider: null, logger });
    const ttsRegistry = new TTSProviderRegistry({ env, localProvider: null, cloudProvider: null, logger });
    const voiceService = new VoiceService({
      repository: new VoiceRepository({ VoiceAudio: createVoiceAudioModel(connection), Transcription: createTranscriptionModel(connection), InterviewSession, InterviewQuestion: createInterviewQuestionModel(connection), InterviewAnswer: createInterviewAnswerModel(connection) }),
      sttRegistry, ttsRegistry, env, logger
    });
    voiceRoutes = createVoiceRoutes({ controller: new VoiceController(voiceService), authenticate, env });
  } else {
    systemSettingsRoutes = Router();
  }
  const healthRoutes = createHealthRoutes({ env, database, aiStatus: async () => {
    if (typeof aiRoutes === 'undefined') return { status: 'not_configured', provider: null };
    const aiRegistry = new ProviderRegistry({ env, localProvider: new OllamaProvider(env), cloudProvider: new CloudProvider(env), logger });
    const status = await aiRegistry.status();
    return { status: status.providers.some((item) => item.status === 'healthy') ? 'healthy' : 'not_configured', mode: status.mode, providers: status.providers };
  } });
  const apiRoutes = createApiRoutes({ healthRoutes, systemSettingsRoutes, authRoutes, userRoutes, adminRoutes, roleRoutes, resumeRoutes, aiRoutes, interviewRoutes, evaluationRoutes, voiceRoutes, reportRoutes, analyticsRoutes });
  return createApp({ env, logger, database, apiRoutes });
}
