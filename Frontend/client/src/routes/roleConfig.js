const roleConfig = {
  super_admin: {
    labelKey: 'dashboard.roles.super_admin',
    basePath: '/admin/super',
    navigation: [
      { id: 'overview', path: '/admin/super', labelKey: 'dashboard.nav.overview', icon: 'overview', kind: 'overview' },
      { id: 'users', path: '/admin/super/users', labelKey: 'dashboard.nav.users', icon: 'users', kind: 'module' },
      { id: 'employers', path: '/admin/super/employers', labelKey: 'dashboard.nav.employers', icon: 'employers', kind: 'module' },
      { id: 'jobs', path: '/admin/super/jobs', labelKey: 'dashboard.nav.jobs', icon: 'jobs', kind: 'module' },
      { id: 'training', path: '/admin/super/training', labelKey: 'admin.nav.training', icon: 'training', kind: 'module' },
      { id: 'reports', path: '/admin/super/reports', labelKey: 'admin.nav.reports', icon: 'reports', kind: 'module' },
      { id: 'feedback', path: '/admin/super/feedback', labelKey: 'admin.nav.feedback', icon: 'reports', kind: 'module' },
      { id: 'settings', path: '/admin/super/settings', labelKey: 'admin.nav.systemSettings', icon: 'settings', kind: 'module' },
      { id: 'admins', path: '/admin/super/admins', labelKey: 'admin.nav.manageAdmins', icon: 'users', kind: 'module' },
      { id: 'roles', path: '/admin/super/roles', labelKey: 'admin.nav.rolePermissions', icon: 'roles', kind: 'module' },
      { id: 'audit', path: '/admin/super/audit', labelKey: 'admin.nav.auditLog', icon: 'reports', kind: 'module' },
      { id: 'profile', path: '/admin/super/profile', labelKey: 'dashboard.nav.profile', icon: 'profile', kind: 'module' },
    ],
    overviewDependencyKey: 'dashboard.dependencies.super_admin',
  },
  admin: {
    labelKey: 'dashboard.roles.admin',
    basePath: '/admin',
    navigation: [
      { id: 'overview', path: '/admin', labelKey: 'dashboard.nav.overview', icon: 'overview', kind: 'overview' },
      { id: 'employers', path: '/admin/employers', labelKey: 'dashboard.nav.employers', icon: 'employers', kind: 'module' },
      { id: 'jobs', path: '/admin/jobs', labelKey: 'dashboard.nav.jobs', icon: 'jobs', kind: 'module' },
      { id: 'users', path: '/admin/users', labelKey: 'dashboard.nav.users', icon: 'users', kind: 'module' },
      { id: 'training', path: '/admin/training', labelKey: 'admin.nav.training', icon: 'training', kind: 'module' },
      { id: 'reports', path: '/admin/reports', labelKey: 'admin.nav.reports', icon: 'reports', kind: 'module' },
      { id: 'feedback', path: '/admin/feedback', labelKey: 'admin.nav.feedback', icon: 'reports', kind: 'module' },
      { id: 'settings', path: '/admin/settings', labelKey: 'admin.nav.systemSettings', icon: 'settings', kind: 'module' },
      { id: 'profile', path: '/admin/profile', labelKey: 'dashboard.nav.profile', icon: 'profile', kind: 'module' },
    ],
    overviewDependencyKey: 'dashboard.dependencies.admin',
  },
  employer: {
    labelKey: 'dashboard.roles.employer',
    basePath: '/employer/dashboard',
    navigation: [
      { id: 'overview', path: '/employer/dashboard', labelKey: 'dashboard.nav.overview', icon: 'overview', kind: 'overview' },
      { id: 'jobs', path: '/employer/jobs', labelKey: 'dashboard.nav.myJobs', icon: 'jobs', kind: 'module' },
      { id: 'job-posting', path: '/employer/jobs/new', labelKey: 'employer.nav.postJob', icon: 'jobs', kind: 'module' },
      { id: 'applicants', path: '/employer/applicants', labelKey: 'dashboard.nav.applicants', icon: 'users', kind: 'module' },
      { id: 'candidates', path: '/employer/candidates', labelKey: 'employer.nav.candidates', icon: 'users', kind: 'module' },
      { id: 'interviews', path: '/employer/interviews', labelKey: 'employer.nav.interviews', icon: 'applications', kind: 'module' },
      { id: 'analytics', path: '/employer/analytics', labelKey: 'employer.nav.analytics', icon: 'reports', kind: 'module' },
      { id: 'notifications', path: '/employer/notifications', labelKey: 'dashboard.notifications', icon: 'reports', kind: 'module' },
      { id: 'company', path: '/employer/company', labelKey: 'dashboard.nav.company', icon: 'employers', kind: 'module' },
      { id: 'profile', path: '/employer/profile', labelKey: 'dashboard.nav.profile', icon: 'profile', kind: 'module' },
    ],
    overviewDependencyKey: 'dashboard.dependencies.employer',
  },
  job_seeker: {
    labelKey: 'dashboard.roles.job_seeker',
    basePath: '/candidate/dashboard',
    navigation: [
      { id: 'overview', path: '/candidate/dashboard', labelKey: 'dashboard.nav.overview', icon: 'overview', kind: 'overview' },
      { id: 'jobs', path: '/candidate/jobs', labelKey: 'dashboard.nav.findJobs', icon: 'jobs', kind: 'module' },
      { id: 'recommendations', path: '/candidate/recommendations', labelKey: 'candidate.nav.recommendations', icon: 'jobs', kind: 'module' },
      { id: 'saved', path: '/candidate/saved-jobs', labelKey: 'dashboard.nav.savedJobs', icon: 'saved', kind: 'module' },
      { id: 'applications', path: '/candidate/applications', labelKey: 'dashboard.nav.applications', icon: 'applications', kind: 'module' },
      { id: 'tracker', path: '/candidate/application-tracker', labelKey: 'candidate.nav.applicationTracker', icon: 'applications', kind: 'module' },
      { id: 'interviews', path: '/candidate/interviews', labelKey: 'candidate.nav.interviews', icon: 'applications', kind: 'module' },
      { id: 'resume', path: '/candidate/resume', labelKey: 'candidate.nav.resume', icon: 'profile', kind: 'module' },
      { id: 'education', path: '/candidate/education', labelKey: 'candidate.nav.education', icon: 'profile', kind: 'module' },
      { id: 'skills', path: '/candidate/skills', labelKey: 'candidate.nav.skills', icon: 'profile', kind: 'module' },
      { id: 'experience', path: '/candidate/experience', labelKey: 'candidate.nav.experience', icon: 'profile', kind: 'module' },
      { id: 'training', path: '/candidate/training', labelKey: 'candidate.nav.trainingRecommendations', icon: 'training', kind: 'module' },
      { id: 'courses', path: '/candidate/courses', labelKey: 'training.nav.catalog', icon: 'training', kind: 'module' },
      { id: 'saved-courses', path: '/candidate/saved-courses', labelKey: 'candidate.nav.savedCourses', icon: 'training', kind: 'module' },
      { id: 'learning', path: '/candidate/learning', labelKey: 'training.nav.history', icon: 'training', kind: 'module' },
      { id: 'assessments', path: '/candidate/assessments', labelKey: 'candidate.nav.assessments', icon: 'training', kind: 'module' },
      { id: 'certificates', path: '/candidate/certificates', labelKey: 'candidate.nav.certificates', icon: 'training', kind: 'module' },
      { id: 'career', path: '/candidate/career-progress', labelKey: 'candidate.nav.careerProgress', icon: 'reports', kind: 'module' },
      { id: 'notifications', path: '/candidate/notifications', labelKey: 'dashboard.notifications', icon: 'reports', kind: 'module' },
      { id: 'profile', path: '/candidate/profile', labelKey: 'dashboard.nav.profile', icon: 'profile', kind: 'module' },
    ],
    overviewDependencyKey: 'dashboard.dependencies.job_seeker',
  },
  training_institute: {
    labelKey: 'dashboard.roles.training_institute',
    basePath: '/training/dashboard',
    navigation: [
      { id: 'overview', path: '/training/dashboard', labelKey: 'dashboard.nav.overview', icon: 'overview', kind: 'overview' },
      { id: 'programs', path: '/training/programs', labelKey: 'dashboard.nav.programs', icon: 'training', kind: 'module' },
      { id: 'batches', path: '/training/batches', labelKey: 'training.nav.batches', icon: 'training', kind: 'module' },
      { id: 'learners', path: '/training/learners', labelKey: 'dashboard.nav.learners', icon: 'users', kind: 'module' },
      { id: 'certificates', path: '/training/certificates', labelKey: 'training.nav.certificates', icon: 'training', kind: 'module' },
      { id: 'instructors', path: '/training/instructors', labelKey: 'dashboard.nav.instructors', icon: 'profile', kind: 'module' },
      { id: 'reports', path: '/training/reports', labelKey: 'dashboard.nav.reports', icon: 'reports', kind: 'module' },
      { id: 'profile', path: '/training/profile', labelKey: 'dashboard.nav.profile', icon: 'profile', kind: 'module' },
    ],
    overviewDependencyKey: 'dashboard.dependencies.training_institute',
  },
  skill_development_coordinator: {
    labelKey: 'dashboard.roles.skill_development_coordinator',
    basePath: '/skills/dashboard',
    navigation: [
      { id: 'overview', path: '/skills/dashboard', labelKey: 'dashboard.nav.overview', icon: 'overview', kind: 'overview' },
      { id: 'programs', path: '/skills/programs', labelKey: 'dashboard.nav.skillPrograms', icon: 'training', kind: 'module' },
      { id: 'enrollments', path: '/skills/enrollments', labelKey: 'training.nav.enrollments', icon: 'applications', kind: 'module' },
      { id: 'participants', path: '/skills/participants', labelKey: 'dashboard.nav.participants', icon: 'users', kind: 'module' },
      { id: 'outcomes', path: '/skills/outcomes', labelKey: 'dashboard.nav.outcomes', icon: 'reports', kind: 'module' },
      { id: 'regions', path: '/skills/regions', labelKey: 'dashboard.nav.regions', icon: 'employers', kind: 'module' },
      { id: 'profile', path: '/skills/profile', labelKey: 'dashboard.nav.profile', icon: 'profile', kind: 'module' },
    ],
    overviewDependencyKey: 'dashboard.dependencies.skill_development_coordinator',
  },
}

export default roleConfig

export function getRoleConfig(role) {
  return roleConfig[role] || null
}

export function getAuthorizedNavigation(role) {
  return getRoleConfig(role)?.navigation || []
}

export function canAccessRoleRoute(role, path) {
  const normalizedPath = path === '/' ? '/' : path.replace(/\/+$/, '')
  return getAuthorizedNavigation(role).some((item) => item.path === normalizedPath)
}

export const roleDashboardPaths = Object.fromEntries(
  Object.entries(roleConfig).map(([role, config]) => [
    role,
    config.navigation.find((item) => item.kind === 'overview').path,
  ]),
)
