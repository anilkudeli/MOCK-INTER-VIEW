export const openApiDocument = {
  openapi: '3.0.3',
  info: { title: 'MockMate AI Backend', version: '1.0.0', description: 'Offline and online AI mock interview platform API' },
  servers: [{ url: '/api/v1' }],
  components: {
    securitySchemes: { bearerAuth: { type: 'http', scheme: 'bearer', bearerFormat: 'JWT' } },
    schemas: {
      ApiSuccess: { type: 'object', required: ['success', 'message', 'data', 'error'], properties: { success: { type: 'boolean' }, message: { type: 'string' }, data: {}, error: { nullable: true, example: null } } },
      ApiError: { type: 'object', required: ['success', 'message', 'data', 'error'], properties: { success: { type: 'boolean', example: false }, message: { type: 'string' }, data: { nullable: true, example: null }, error: { type: 'object', properties: { code: { type: 'string' }, details: { type: 'array', items: { type: 'object', additionalProperties: true } } } } } }
    }
  },
  paths: {
    '/system/settings': {
      get: { security: [{ bearerAuth: [] }], tags: ['System Settings'], responses: { 200: { description: 'List settings; secret values are redacted' }, 401: { description: 'Authentication required' }, 403: { description: 'Admin role required' } } }
    },
    '/system/settings/{key}': {
      get: { security: [{ bearerAuth: [] }], tags: ['System Settings'], parameters: [{ name: 'key', in: 'path', required: true, schema: { type: 'string', pattern: '^[a-z0-9_.-]+$' } }], responses: { 200: { description: 'Retrieve a setting' }, 401: { description: 'Authentication required' }, 403: { description: 'Admin role required' }, 404: { description: 'Setting not found' } } },
      put: { security: [{ bearerAuth: [] }], tags: ['System Settings'], parameters: [{ name: 'key', in: 'path', required: true, schema: { type: 'string', pattern: '^[a-z0-9_.-]+$' } }], requestBody: { required: true, content: { 'application/json': { schema: { type: 'object', required: ['value'], properties: { value: {}, isSecret: { type: 'boolean' }, valueSchema: { type: 'object' } } } } } }, responses: { 200: { description: 'Setting saved' }, 400: { description: 'Invalid key or payload' }, 401: { description: 'Authentication required' }, 403: { description: 'Admin role required' } } },
      delete: { security: [{ bearerAuth: [] }], tags: ['System Settings'], parameters: [{ name: 'key', in: 'path', required: true, schema: { type: 'string', pattern: '^[a-z0-9_.-]+$' } }], responses: { 200: { description: 'Setting deleted' }, 401: { description: 'Authentication required' }, 403: { description: 'Admin role required' }, 404: { description: 'Setting not found' } } }
    },
    '/admin/users/{id}': {
      get: { security: [{ bearerAuth: [] }], tags: ['Administration'], parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }], responses: { 200: { description: 'User details' }, 403: { description: 'Admin role required' } } },
      delete: { security: [{ bearerAuth: [] }], tags: ['Administration'], parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }], responses: { 200: { description: 'User soft-deleted' }, 403: { description: 'Admin role required' } } }
    },
    '/job-roles/{id}/admin': {
      patch: { security: [{ bearerAuth: [] }], tags: ['Job Roles'], parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }], requestBody: { required: true, content: { 'application/json': { schema: { type: 'object', additionalProperties: true } } } }, responses: { 200: { description: 'Admin role update applied' }, 403: { description: 'Admin role required' } } }
    },
    '/users/me/skills/{id}': {
      patch: { security: [{ bearerAuth: [] }], tags: ['Skills'], parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }], responses: { 200: { description: 'Skill updated' }, 404: { description: 'Skill not found' } } },
      delete: { security: [{ bearerAuth: [] }], tags: ['Skills'], parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }], responses: { 200: { description: 'Skill deleted' }, 404: { description: 'Skill not found' } } }
    },
    '/users/me/education/{id}': {
      patch: { security: [{ bearerAuth: [] }], tags: ['Education'], parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }], responses: { 200: { description: 'Education entry updated' }, 404: { description: 'Entry not found' } } },
      delete: { security: [{ bearerAuth: [] }], tags: ['Education'], parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }], responses: { 200: { description: 'Education entry deleted' }, 404: { description: 'Entry not found' } } }
    },
    '/users/me/experience/{id}': {
      patch: { security: [{ bearerAuth: [] }], tags: ['Work Experience'], parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }], responses: { 200: { description: 'Experience entry updated' }, 404: { description: 'Entry not found' } } },
      delete: { security: [{ bearerAuth: [] }], tags: ['Work Experience'], parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }], responses: { 200: { description: 'Experience entry deleted' }, 404: { description: 'Entry not found' } } }
    },
    '/interviews/rubric': {
      get: { security: [{ bearerAuth: [] }], tags: ['Evaluation'], responses: { 200: { description: 'Evaluation rubric' } } }
    },
    '/evaluation/{id}/evaluate': {
      post: { security: [{ bearerAuth: [] }], tags: ['Evaluation'], parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }], responses: { 200: { description: 'Start evaluation batch' } } }
    },
    '/evaluation/{id}/evaluation/status': {
      get: { security: [{ bearerAuth: [] }], tags: ['Evaluation'], parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }], responses: { 200: { description: 'Evaluation status' } } }
    },
    '/evaluation/{id}/evaluation': {
      get: { security: [{ bearerAuth: [] }], tags: ['Evaluation'], parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }], responses: { 200: { description: 'Overall evaluation' } } }
    },
    '/evaluation/{id}/re-evaluate': {
      post: { security: [{ bearerAuth: [] }], tags: ['Evaluation'], parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }], responses: { 200: { description: 'Re-evaluation started' } } }
    },
    '/evaluation/{id}/questions/{qid}/evaluation': {
      get: { security: [{ bearerAuth: [] }], tags: ['Evaluation'], parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }, { name: 'qid', in: 'path', required: true, schema: { type: 'string' } }], responses: { 200: { description: 'Question evaluation' } } }
    },
    '/evaluation/{id}/questions/{qid}/evaluate': {
      post: { security: [{ bearerAuth: [] }], tags: ['Evaluation'], parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }, { name: 'qid', in: 'path', required: true, schema: { type: 'string' } }], responses: { 200: { description: 'Evaluate one question' } } }
    },
    '/resumes/{id}/questions/generate': {
      post: { security: [{ bearerAuth: [] }], tags: ['Resumes'], parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }], responses: { 200: { description: 'Generate questions based on the owned resume' }, 404: { description: 'Resume not found' } } }
    },
    '/health': { get: { tags: ['Health'], responses: { 200: { description: 'Liveness status' } } } },
    '/system/mode': {
      get: { tags: ['System'], responses: { 200: { description: 'Configured mode, effective mode, reachability and connection state' } } },
      put: { security: [{ bearerAuth: [] }], tags: ['System'], requestBody: { required: true, content: { 'application/json': { schema: { type: 'object', required: ['mode'], properties: { mode: { type: 'string', enum: ['online', 'offline', 'auto'] } } } } } }, responses: { 200: { description: 'Admin runtime override updated' }, 403: { description: 'Admin role required' }, 409: { description: 'Mode is not available' } } }
    },
    '/sync/devices': { post: { security: [{ bearerAuth: [] }], tags: ['Synchronization'], requestBody: { required: true, content: { 'application/json': { schema: { type: 'object', required: ['deviceId'], properties: { deviceId: { type: 'string', maxLength: 128 }, name: { type: 'string', maxLength: 100 } } } } } }, responses: { 201: { description: 'Device registered for the authenticated user' } } } },
    '/sync/push': { post: { security: [{ bearerAuth: [] }], tags: ['Synchronization'], requestBody: { required: true, content: { 'application/json': { schema: { type: 'object', required: ['operations'], properties: { operations: { type: 'array', maxItems: 100, items: { type: 'object', required: ['operationId', 'deviceId', 'entityType', 'entityId', 'operationType', 'baseVersion', 'payload'], properties: { operationId: { type: 'string', format: 'uuid' }, deviceId: { type: 'string' }, entityType: { type: 'string', enum: ['session', 'question', 'answer', 'evaluation', 'report', 'resume', 'profile'] }, entityId: { type: 'string' }, operationType: { type: 'string', enum: ['create', 'update', 'delete'] }, baseVersion: { type: 'integer', minimum: 0 }, payload: { type: 'object' } } } } } } } } }, responses: { 200: { description: 'Ordered batch results including synced, pending, or conflict states' }, 400: { description: 'Invalid payload or batch too large' } } } },
    '/sync/pull': { get: { security: [{ bearerAuth: [] }], tags: ['Synchronization'], parameters: [{ name: 'since', in: 'query', required: false, schema: { type: 'string' } }], responses: { 200: { description: 'Owner-scoped records, tombstones and next cursor' } } } },
    '/sync/status': { get: { security: [{ bearerAuth: [] }], tags: ['Synchronization'], responses: { 200: { description: 'Counts grouped by operation state' } } } },
    '/sync/conflicts': { get: { security: [{ bearerAuth: [] }], tags: ['Synchronization'], responses: { 200: { description: 'Unresolved conflicts for authenticated user' } } } },
    '/sync/conflicts/{id}/resolve': { post: { security: [{ bearerAuth: [] }], tags: ['Synchronization'], parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }], requestBody: { required: true, content: { 'application/json': { schema: { type: 'object', required: ['resolution'], properties: { resolution: { type: 'string', enum: ['keep_local', 'keep_remote', 'merge'] }, mergedPayload: { type: 'object' } } } } } }, responses: { 200: { description: 'Conflict resolved with server version increment' }, 404: { description: 'Conflict not found for this user' } } } },
    '/sync/retry': { post: { security: [{ bearerAuth: [] }], tags: ['Synchronization'], responses: { 200: { description: 'Failed and dead-letter operations reset for retry' } } } },
    '/ai/status': { get: { security: [{ bearerAuth: [] }], tags: ['AI'], responses: { 200: { description: 'Provider status without secrets' } } } },
    '/ai/test': { post: { security: [{ bearerAuth: [] }], tags: ['AI'], responses: { 200: { description: 'Admin AI test completed' } } } },
    '/health/ready': { get: { tags: ['Health'], responses: { 200: { description: 'Readiness status' } } } },
    '/auth/register': { post: { tags: ['Authentication'], responses: { 201: { description: 'Registered' } } } },
    '/auth/login': { post: { tags: ['Authentication'], responses: { 200: { description: 'Login successful' } } } },
    '/auth/logout': { post: { security: [{ bearerAuth: [] }], tags: ['Authentication'], responses: { 200: { description: 'Logout successful' } } } },
    '/auth/logout-all': { post: { security: [{ bearerAuth: [] }], tags: ['Authentication'], responses: { 200: { description: 'All sessions revoked' } } } },
    '/auth/refresh-token': { post: { tags: ['Authentication'], responses: { 200: { description: 'Token pair rotated' } } } },
    '/auth/forgot-password': { post: { tags: ['Authentication'], responses: { 200: { description: 'Generic reset response' } } } },
    '/auth/reset-password': { post: { tags: ['Authentication'], responses: { 200: { description: 'Password reset' } } } },
    '/auth/change-password': { post: { security: [{ bearerAuth: [] }], tags: ['Authentication'], responses: { 200: { description: 'Password changed' } } } },
    '/auth/verify-email/{token}': { get: { tags: ['Authentication'], parameters: [{ name: 'token', in: 'path', required: true, schema: { type: 'string' } }], responses: { 200: { description: 'Email verified' } } } },
    '/auth/resend-verification': { post: { tags: ['Authentication'], responses: { 200: { description: 'Verification requested' } } } },
    '/auth/me': { get: { security: [{ bearerAuth: [] }], tags: ['Authentication'], responses: { 200: { description: 'Current user' } } }, patch: { security: [{ bearerAuth: [] }], tags: ['Authentication'], responses: { 200: { description: 'Profile updated' } } }, delete: { security: [{ bearerAuth: [] }], tags: ['Authentication'], responses: { 200: { description: 'Account deactivated' } } } },
    '/auth/sessions': { get: { security: [{ bearerAuth: [] }], tags: ['Authentication'], responses: { 200: { description: 'Active sessions' } } } },
    '/auth/sessions/{id}': { delete: { security: [{ bearerAuth: [] }], tags: ['Authentication'], parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }], responses: { 200: { description: 'Session revoked' } } } },
    '/users/me/profile': { get: { security: [{ bearerAuth: [] }], tags: ['Users'], responses: { 200: { description: 'Profile retrieved' } } }, patch: { security: [{ bearerAuth: [] }], tags: ['Users'], responses: { 200: { description: 'Profile updated' } } } },
    '/users/me/skills': { get: { security: [{ bearerAuth: [] }], tags: ['Skills'], responses: { 200: { description: 'User skills' } } }, post: { security: [{ bearerAuth: [] }], tags: ['Skills'], responses: { 201: { description: 'Skill added' } } } },
    '/users/skills/catalog': { get: { security: [{ bearerAuth: [] }], tags: ['Skills'], responses: { 200: { description: 'Skill catalog' } } } },
    '/users/me/education': { get: { security: [{ bearerAuth: [] }], tags: ['Education'], responses: { 200: { description: 'Education list' } } }, post: { security: [{ bearerAuth: [] }], tags: ['Education'], responses: { 201: { description: 'Education added' } } } },
    '/users/me/experience': { get: { security: [{ bearerAuth: [] }], tags: ['Work Experience'], responses: { 200: { description: 'Experience list' } } }, post: { security: [{ bearerAuth: [] }], tags: ['Work Experience'], responses: { 201: { description: 'Experience added' } } } },
    '/users/me/preferences': { put: { security: [{ bearerAuth: [] }], tags: ['Users'], responses: { 200: { description: 'Preferences updated' } } } },
    '/users/me/target-roles': { put: { security: [{ bearerAuth: [] }], tags: ['Users'], responses: { 200: { description: 'Target roles updated' } } } },
    '/users/me/interviews': { get: { security: [{ bearerAuth: [] }], tags: ['Users'], responses: { 200: { description: 'Interview history' } } } },
    '/admin/users': { get: { security: [{ bearerAuth: [] }], tags: ['Admin'], responses: { 200: { description: 'User list' } } } },
    '/admin/users/{id}/role': { patch: { security: [{ bearerAuth: [] }], tags: ['Admin'], responses: { 200: { description: 'Role updated' } } } },
    '/admin/users/{id}/suspend': { patch: { security: [{ bearerAuth: [] }], tags: ['Admin'], responses: { 200: { description: 'User suspended' } } } },
    '/admin/users/{id}/activate': { patch: { security: [{ bearerAuth: [] }], tags: ['Admin'], responses: { 200: { description: 'User activated' } } } },
    '/job-roles': { get: { tags: ['Job Roles'], responses: { 200: { description: 'Role list' } } }, post: { security: [{ bearerAuth: [] }], tags: ['Job Roles'], responses: { 201: { description: 'Custom role created' } } } },
    '/job-roles/experience-levels': { get: { tags: ['Job Roles'], responses: { 200: { description: 'Experience levels' } } } },
    '/job-roles/{id}': { get: { tags: ['Job Roles'], parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }], responses: { 200: { description: 'Role retrieved' } } }, patch: { security: [{ bearerAuth: [] }], tags: ['Job Roles'], responses: { 200: { description: 'Custom role updated' } } }, delete: { security: [{ bearerAuth: [] }], tags: ['Job Roles'], responses: { 200: { description: 'Custom role deleted' } } } },
    '/resumes': { get: { security: [{ bearerAuth: [] }], tags: ['Resumes'], responses: { 200: { description: 'Owned resumes' } } }, post: { security: [{ bearerAuth: [] }], tags: ['Resumes'], requestBody: { required: true, content: { 'multipart/form-data': { schema: { type: 'object', required: ['resume'], properties: { resume: { type: 'string', format: 'binary' } } } } } }, responses: { 201: { description: 'Resume uploaded' }, 400: { description: 'Invalid resume' } } } },
    '/resumes/{id}': { get: { security: [{ bearerAuth: [] }], tags: ['Resumes'], parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }], responses: { 200: { description: 'Resume metadata' } } }, put: { security: [{ bearerAuth: [] }], tags: ['Resumes'], responses: { 200: { description: 'Resume replaced or edited' } } }, delete: { security: [{ bearerAuth: [] }], tags: ['Resumes'], responses: { 200: { description: 'Resume deleted' } } } },
    '/resumes/{id}/download': { get: { security: [{ bearerAuth: [] }], tags: ['Resumes'], parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }], responses: { 200: { description: 'Private resume file' } } } },
    '/resumes/{id}/primary': { patch: { security: [{ bearerAuth: [] }], tags: ['Resumes'], parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }], responses: { 200: { description: 'Primary resume updated' } } } },
    '/resumes/{id}/reparse': { post: { security: [{ bearerAuth: [] }], tags: ['Resumes'], parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }], responses: { 200: { description: 'Resume reparsed' } } } },
    '/interviews': {
      get: {
        security: [{ bearerAuth: [] }], tags: ['Interviews'],
        parameters: [
          { name: 'page', in: 'query', schema: { type: 'integer', minimum: 1 } },
          { name: 'limit', in: 'query', schema: { type: 'integer', minimum: 1, maximum: 100 } },
          { name: 'status', in: 'query', schema: { type: 'string', enum: ['created', 'in_progress', 'paused', 'completed', 'cancelled', 'expired'] } },
          { name: 'mode', in: 'query', schema: { type: 'string', enum: ['text', 'voice'] } }
        ],
        responses: { 200: { description: 'Paginated owned interview history' }, 401: { description: 'Authentication required' } }
      },
      post: {
        security: [{ bearerAuth: [] }], tags: ['Interviews'],
        requestBody: {
          required: true,
          content: { 'application/json': { schema: { type: 'object', required: ['jobRoleId', 'experienceLevel', 'difficulty', 'categories', 'durationMinutes', 'operationId'], properties: {
            jobRoleId: { type: 'string' }, resumeId: { type: 'string' }, experienceLevel: { type: 'string', enum: ['Fresher', 'Entry Level', 'Intermediate', 'Experienced'] },
            difficulty: { type: 'string', enum: ['easy', 'medium', 'hard'] }, categories: { type: 'array', items: { type: 'string' } },
            durationMinutes: { type: 'integer', minimum: 5, maximum: 180 }, mode: { type: 'string', enum: ['text', 'voice'] },
            questionCount: { type: 'integer', minimum: 1, maximum: 20 }, operationId: { type: 'string', minLength: 8, maxLength: 128 }
          } } } }
        },
        responses: { 201: { description: 'Interview created' }, 400: { description: 'Invalid interview configuration' }, 429: { description: 'Active session limit reached' } }
      }
    },
    '/interviews/{id}': {
      parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
      get: { security: [{ bearerAuth: [] }], tags: ['Interviews'], responses: { 200: { description: 'Owned interview' }, 404: { description: 'Interview not found' } } },
      delete: { security: [{ bearerAuth: [] }], tags: ['Interviews'], responses: { 200: { description: 'Interview soft-deleted' }, 404: { description: 'Interview not found' } } }
    },
    '/interviews/{id}/start': { post: { security: [{ bearerAuth: [] }], tags: ['Interviews'], responses: { 200: { description: 'Interview started' }, 409: { description: 'Invalid state transition' } } } },
    '/interviews/{id}/pause': { post: { security: [{ bearerAuth: [] }], tags: ['Interviews'], responses: { 200: { description: 'Interview paused and elapsed time persisted' }, 409: { description: 'Invalid state transition' } } } },
    '/interviews/{id}/resume': { post: { security: [{ bearerAuth: [] }], tags: ['Interviews'], responses: { 200: { description: 'Interview resumed' }, 409: { description: 'Invalid state transition' } } } },
    '/interviews/{id}/complete': { post: { security: [{ bearerAuth: [] }], tags: ['Interviews'], responses: { 200: { description: 'Completed and ready for evaluation; no score generated' }, 409: { description: 'Invalid state transition' } } } },
    '/interviews/{id}/cancel': { post: { security: [{ bearerAuth: [] }], tags: ['Interviews'], responses: { 200: { description: 'Interview cancelled' }, 409: { description: 'Invalid state transition' } } } },
    '/interviews/{id}/questions/generate': {
      post: {
        security: [{ bearerAuth: [] }], tags: ['Interviews'],
        requestBody: { content: { 'application/json': { schema: { type: 'object', properties: { count: { type: 'integer', minimum: 1, maximum: 20 } } } } } },
        responses: { 201: { description: 'Persisted questions with AI provider metadata' }, 500: { description: 'AI provider failure; no partial set retained' } }
      }
    },
    '/interviews/{id}/questions': { get: { security: [{ bearerAuth: [] }], tags: ['Interviews'], responses: { 200: { description: 'Persisted interview questions' } } } },
    '/interviews/{id}/questions/next': { get: { security: [{ bearerAuth: [] }], tags: ['Interviews'], responses: { 200: { description: 'Next unanswered question, marked presented' } } } },
    '/interviews/{id}/questions/{qid}/follow-up': {
      post: {
        security: [{ bearerAuth: [] }], tags: ['Interviews'],
        parameters: [
          { name: 'id', in: 'path', required: true, schema: { type: 'string' } },
          { name: 'qid', in: 'path', required: true, schema: { type: 'string' } }
        ],
        responses: { 201: { description: 'Follow-up question based on the submitted answer' }, 400: { description: 'Answer is required' } }
      }
    },
    '/interviews/{id}/answers': {
      get: { security: [{ bearerAuth: [] }], tags: ['Interviews'], responses: { 200: { description: 'Owned answers' } } },
      post: {
        security: [{ bearerAuth: [] }], tags: ['Interviews'],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['questionId', 'answerText', 'operationId'],
                properties: {
                  questionId: { type: 'string' },
                  answerText: { type: 'string', maxLength: 20000 },
                  operationId: { type: 'string', minLength: 8, maxLength: 128 }
                }
              }
            }
          }
        },
        responses: { 201: { description: 'Answer stored or idempotently replayed' }, 409: { description: 'Question already answered or session is not running' } }
      }
    },
    '/interviews/{id}/progress': { get: { security: [{ bearerAuth: [] }], tags: ['Interviews'], responses: { 200: { description: 'Timer and answer progress; no score' } } } },
    '/interviews/{id}/evaluate': { post: { security: [{ bearerAuth: [] }], tags: ['Answer Evaluation'], responses: { 202: { description: 'Async batch evaluation job started' }, 409: { description: 'Interview is not completed' } } } },
    '/interviews/{id}/evaluation/status': { get: { security: [{ bearerAuth: [] }], tags: ['Answer Evaluation'], responses: { 200: { description: 'Evaluation job status' } } } },
    '/interviews/{id}/evaluation': { get: { security: [{ bearerAuth: [] }], tags: ['Answer Evaluation'], responses: { 200: { description: 'Overall and per-question evaluation' } } } },
    '/interviews/{id}/questions/{qid}/evaluate': { post: { security: [{ bearerAuth: [] }], tags: ['Answer Evaluation'], responses: { 200: { description: 'Per-answer AI/rule hybrid evaluation' } } } },
    '/interviews/{id}/questions/{qid}/evaluation': { get: { security: [{ bearerAuth: [] }], tags: ['Answer Evaluation'], responses: { 200: { description: 'Current evaluation for an answer' } } } },
    '/interviews/{id}/re-evaluate': { post: { security: [{ bearerAuth: [] }], tags: ['Answer Evaluation'], responses: { 202: { description: 'Versioned batch re-evaluation started' } } } },
    '/evaluation/rubric': { get: { security: [{ bearerAuth: [] }], tags: ['Answer Evaluation'], responses: { 200: { description: 'Current validated rubric and weights' } } } },
    '/interviews/{id}/questions/{qid}/audio-answer': { post: { security: [{ bearerAuth: [] }], tags: ['Voice'], requestBody: { required: true, content: { 'multipart/form-data': { schema: { type: 'object', required: ['audio'], properties: { audio: { type: 'string', format: 'binary' }, durationSeconds: { type: 'number' } } } } } }, responses: { 202: { description: 'Audio queued for transcription' }, 400: { description: 'Invalid or spoofed audio' } } } },
    '/interviews/{id}/questions/{qid}/audio': { get: { security: [{ bearerAuth: [] }], tags: ['Voice'], responses: { 200: { description: 'Cached or generated question speech' } } } },
    '/audio/{id}': { get: { security: [{ bearerAuth: [] }], tags: ['Voice'], responses: { 200: { description: 'Owner-only private audio stream' } } }, delete: { security: [{ bearerAuth: [] }], tags: ['Voice'], responses: { 200: { description: 'Audio and its private file deleted' } } } },
    '/transcriptions/{id}': { get: { security: [{ bearerAuth: [] }], tags: ['Voice'], responses: { 200: { description: 'Polled transcription status' } } }, patch: { security: [{ bearerAuth: [] }], tags: ['Voice'], responses: { 200: { description: 'User-corrected transcript' } } } },
    '/transcriptions/{id}/retry': { post: { security: [{ bearerAuth: [] }], tags: ['Voice'], responses: { 202: { description: 'Transcription retry queued' } } } },
    '/reports': { get: { security: [{ bearerAuth: [] }], tags: ['Reports'], responses: { 200: { description: 'Paginated owned interview reports' } } } },
    '/reports/attempts': { get: { security: [{ bearerAuth: [] }], tags: ['Reports'], responses: { 200: { description: 'Attempt history filtered by role' } } } },
    '/reports/{id}': { get: { security: [{ bearerAuth: [] }], tags: ['Reports'], responses: { 200: { description: 'Owned report snapshot' } } } },
    '/reports/{id}/pdf': { get: { security: [{ bearerAuth: [] }], tags: ['Reports'], responses: { 200: { description: 'Streaming owner-only PDF report', content: { 'application/pdf': { schema: { type: 'string', format: 'binary' } } } } } } },
    '/reports/{id}/compare/{otherId}': { get: { security: [{ bearerAuth: [] }], tags: ['Reports'], responses: { 200: { description: 'Cross-attempt report comparison' } } } },
    '/interviews/{id}/report': { get: { security: [{ bearerAuth: [] }], tags: ['Reports'], responses: { 200: { description: 'Report for an interview' } } }, post: { security: [{ bearerAuth: [] }], tags: ['Reports'], responses: { 201: { description: 'Report generated or regenerated' } } } },
    '/analytics/summary': { get: { security: [{ bearerAuth: [] }], tags: ['Analytics'], responses: { 200: { description: 'User aggregate summary' } } } },
    '/analytics/skills': { get: { security: [{ bearerAuth: [] }], tags: ['Analytics'], responses: { 200: { description: 'Per-skill/category averages' } } } },
    '/analytics/communication': { get: { security: [{ bearerAuth: [] }], tags: ['Analytics'], responses: { 200: { description: 'Communication average and weak areas' } } } },
    '/analytics/weak-areas': { get: { security: [{ bearerAuth: [] }], tags: ['Analytics'], responses: { 200: { description: 'Weak performance areas' } } } },
    '/analytics/progress': { get: { security: [{ bearerAuth: [] }], tags: ['Analytics'], responses: { 200: { description: 'Time-range progress timeline' } } } },
    '/analytics/history': { get: { security: [{ bearerAuth: [] }], tags: ['Analytics'], responses: { 200: { description: 'Completed interview history with report availability' } } } },
    '/analytics/rebuild': { post: { security: [{ bearerAuth: [] }], tags: ['Analytics'], responses: { 200: { description: 'Rebuilt current user analytics' } } } },
    '/admin/analytics/overview': { get: { security: [{ bearerAuth: [] }], tags: ['Analytics'], responses: { 200: { description: 'Aggregated system totals without personal data' }, 403: { description: 'Admin role required' } } } }
  }
};

const operationMethods = new Set(['get', 'post', 'put', 'patch', 'delete']);
const binaryResponses = {
  '/resumes/{id}/download': {
    'application/pdf': { schema: { type: 'string', format: 'binary' } },
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document': { schema: { type: 'string', format: 'binary' } }
  },
  '/audio/{id}': {
    'audio/*': { schema: { type: 'string', format: 'binary' } }
  },
  '/interviews/{id}/questions/{qid}/audio': {
    'audio/*': { schema: { type: 'string', format: 'binary' } }
  }
};

function operationIdFor(method, route) {
  const pathParts = route.split('/').filter(Boolean).map((part) => {
    if (part.startsWith('{') && part.endsWith('}')) return `By${part.slice(1, -1)}`;
    return part.split(/[^A-Za-z0-9]+/).filter(Boolean).map((word) => word[0].toUpperCase() + word.slice(1)).join('');
  });
  return `${method}${pathParts.join('')}`;
}

for (const [route, methods] of Object.entries(openApiDocument.paths)) {
  for (const [method, operation] of Object.entries(methods)) {
    if (!operationMethods.has(method)) continue;
    const successResponse = Object.entries(operation.responses || {}).find(([status]) => status.startsWith('2'))?.[1];
    operation.summary ||= successResponse?.description || `${method.toUpperCase()} ${route}`;
    operation.operationId ||= operationIdFor(method, route);

    const declaredParameters = new Set((operation.parameters || []).filter((parameter) => parameter.in === 'path').map((parameter) => parameter.name));
    const requiredParameters = [...route.matchAll(/\{([^}]+)\}/g)].map((match) => match[1]);
    operation.parameters ||= [];
    for (const name of requiredParameters) {
      if (!declaredParameters.has(name)) operation.parameters.push({ name, in: 'path', required: true, schema: { type: 'string' } });
    }

    if (binaryResponses[route] && successResponse) successResponse.content = binaryResponses[route];
    for (const [status, response] of Object.entries(operation.responses || {})) {
      if (response.content) continue;
      const isSuccess = status.startsWith('2');
      response.content = {
        'application/json': {
          schema: { $ref: `#/components/schemas/${isSuccess ? 'ApiSuccess' : 'ApiError'}` }
        }
      };
    }
  }
}
