export class CircuitBreaker {
  constructor({ threshold = 3, resetMs = 30000 } = {}) { this.threshold = threshold; this.resetMs = resetMs; this.failures = 0; this.openUntil = 0; }
  isOpen() { return Date.now() < this.openUntil; }
  recordSuccess() { this.failures = 0; this.openUntil = 0; }
  recordFailure() { this.failures += 1; if (this.failures >= this.threshold) this.openUntil = Date.now() + this.resetMs; }
}
