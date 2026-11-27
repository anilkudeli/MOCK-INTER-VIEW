import { describe, expect, it } from 'vitest'
import roleConfig, { canAccessRoleRoute, getAuthorizedNavigation } from '@/routes/roleConfig'

const expectedRoleCount = 6

describe('role navigation', () => {
  it('defines role-based navigation for all six roles and denies cross-role paths', () => {
    const roles = Object.keys(roleConfig)
    expect(roles).toHaveLength(expectedRoleCount)

    for (const role of roles) {
      const routes = getAuthorizedNavigation(role)
      expect(routes.length).toBeGreaterThan(0)
      expect(routes.some(({ kind }) => kind === 'overview')).toBe(true)
      for (const route of routes) expect(canAccessRoleRoute(role, route.path)).toBe(true)

      for (const otherRole of roles.filter((candidate) => candidate !== role)) {
        for (const route of routes) expect(canAccessRoleRoute(otherRole, route.path)).toBe(false)
      }
    }
  })
})
