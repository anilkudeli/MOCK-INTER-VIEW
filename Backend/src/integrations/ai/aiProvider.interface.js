export class AIProvider {
  name = 'base';
  model = '';
  async generateQuestions(_input) { throw new Error('generateQuestions not implemented'); }
  async generateFollowUp(_input) { throw new Error('generateFollowUp not implemented'); }
  async evaluateAnswer(_input) { throw new Error('evaluateAnswer not implemented'); }
  async generateText(_prompt) { throw new Error('generateText not implemented'); }
  async healthCheck() { return { status: 'not_configured' }; }
}
