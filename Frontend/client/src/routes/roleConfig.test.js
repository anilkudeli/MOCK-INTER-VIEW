import assert from 'node:assert/strict'
import test from 'node:test'
import roleConfig, { canAccessRoleRoute, getAuthorizedNavigation } from './roleConfig.js'

const roles = Object.keys(roleConfig)

test('every configured role has a unique overview and role-only navigation', () => {
  for (const role of roles) {
    const config = roleConfig[role]
    const navigation = getAuthorizedNavigation(role)
    const overview = navigation.find((item) => item.kind === 'overview')

    assert.ok(overview, `${role} must have an overview route`)
    assert.equal(overview.path, config.basePath)
    assert.equal(new Set(navigation.map((item) => item.path)).size, navigation.length)

    for (const item of navigation) {
      assert.equal(canAccessRoleRoute(role, item.path), true, `${role} must access ${item.path}`)
      assert.equal(canAccessRoleRoute(role, `${item.path}/`), true, `${role} must access trailing slash for ${item.path}`)

      for (const otherRole of roles.filter((candidate) => candidate !== role)) {
        assert.equal(
          canAccessRoleRoute(otherRole, item.path),
          false,
          `${otherRole} must not access ${role}'s ${item.path}`,
        )
      }
    }
  }
})

test('unknown roles receive no navigation and no route access', () => {
  assert.deepEqual(getAuthorizedNavigation('unknown'), [])
  assert.equal(canAccessRoleRoute('unknown', '/candidate/dashboard'), false)
})

test('job seeker navigation includes the Phase 7 modules and no other role receives them', () => {
  const expectedModules = [
    'profile',
    'resume',
    'education',
    'skills',
    'experience',
    'recommendations',
    'jobs',
    'courses',
    'saved',
    'applications',
    'tracker',
    'interviews',
    'notifications',
    'training',
    'saved-courses',
    'learning',
    'assessments',
    'certificates',
    'career',
  ]
  const jobSeekerItems = getAuthorizedNavigation('job_seeker')

  assert.deepEqual(
    jobSeekerItems.filter((item) => item.kind === 'module').map((item) => item.id).sort(),
    expectedModules.sort(),
  )

  for (const item of jobSeekerItems.filter((entry) => entry.kind === 'module')) {
    for (const role of roles.filter((candidate) => candidate !== 'job_seeker')) {
      assert.equal(canAccessRoleRoute(role, item.path), false, `${role} must not access ${item.path}`)
    }
  }
})

test('employer navigation includes the Phase 8 workflows and remains employer-only', () => {
  const expectedModules = [
    'jobs',
    'job-posting',
    'applicants',
    'candidates',
    'interviews',
    'analytics',
    'notifications',
    'company',
    'profile',
  ]
  const employerItems = getAuthorizedNavigation('employer')

  assert.deepEqual(
    employerItems.filter((item) => item.kind === 'module').map((item) => item.id).sort(),
    expectedModules.sort(),
  )

  for (const item of employerItems.filter((entry) => entry.kind === 'module')) {
    for (const role of roles.filter((candidate) => candidate !== 'employer')) {
      assert.equal(canAccessRoleRoute(role, item.path), false, `${role} must not access ${item.path}`)
    }
  }
})

test('admin roles receive core administration modules while super-admin-only modules stay gated', () => {
  const adminModules = getAuthorizedNavigation('admin')
    .filter((item) => item.kind === 'module')
    .map((item) => item.id)
  const superAdminModules = getAuthorizedNavigation('super_admin')
    .filter((item) => item.kind === 'module')
    .map((item) => item.id)

  assert.deepEqual(
    adminModules.sort(),
    ['employers', 'feedback', 'jobs', 'profile', 'reports', 'settings', 'training', 'users'].sort(),
  )
  assert.deepEqual(
    superAdminModules.sort(),
    ['admins', 'audit', 'employers', 'feedback', 'jobs', 'profile', 'reports', 'roles', 'settings', 'training', 'users'].sort(),
  )
  assert.equal(adminModules.includes('admins'), false)
  assert.equal(adminModules.includes('audit'), false)
  assert.equal(adminModules.includes('roles'), false)
})

test('training and coordinator dashboards expose only their authorized training modules', () => {
  const trainingModules = getAuthorizedNavigation('training_institute')
    .filter((item) => item.kind === 'module')
    .map((item) => item.id)
  const coordinatorModules = getAuthorizedNavigation('skill_development_coordinator')
    .filter((item) => item.kind === 'module')
    .map((item) => item.id)

  assert.deepEqual(
    trainingModules.sort(),
    ['batches', 'certificates', 'instructors', 'learners', 'profile', 'programs', 'reports'].sort(),
  )
  assert.deepEqual(
    coordinatorModules.sort(),
    ['enrollments', 'outcomes', 'participants', 'profile', 'programs', 'regions'].sort(),
  )
  assert.equal(trainingModules.includes('enrollments'), false)
  assert.equal(coordinatorModules.includes('batches'), false)
  assert.equal(coordinatorModules.includes('certificates'), false)
})
