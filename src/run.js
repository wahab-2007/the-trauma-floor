export const capacity = 6;
export const reloadDuration = 1500;

export class Run {
  constructor(nextQuestion, getAllowance) {
    this.nextQuestion = nextQuestion;
    this.getAllowance = getAllowance;
    this.score = 0;
    this.rounds = capacity;
    this.elapsed = 0;
    this.lastTime = null;
    this.deadline = null;
    this.reloadAt = null;
    this.failure = null;
    this.question = nextQuestion(0);
  }

  resume(now) {
    if (!this.failure && this.lastTime === null) this.lastTime = now;
  }

  pause(now) {
    this.tick(now);
    this.lastTime = null;
  }

  ready(now) {
    this.tick(now);
    if (this.failure || this.deadline !== null) return;
    this.allowance = this.getAllowance(this.score, this.question);
    this.deadline = this.elapsed + this.allowance;
  }

  tick(now) {
    if (this.lastTime === null || this.failure) return;
    this.elapsed += Math.max(0, now - this.lastTime);
    this.lastTime = now;
    if (this.deadline !== null && this.elapsed >= this.deadline) {
      this.elapsed = this.deadline;
      this.failure = { reason: 'timeout' };
      return;
    }
    if (this.reloadAt !== null && this.elapsed >= this.reloadAt) {
      this.rounds = capacity;
      this.reloadAt = null;
    }
  }

  countdown() {
    return this.deadline === null ? 1 : Math.max(0, (this.deadline - this.elapsed) / this.allowance);
  }

  reload(now) {
    this.tick(now);
    if (this.failure || this.lastTime === null || this.reloadAt !== null || this.rounds === capacity) return false;
    this.reloadAt = this.elapsed + reloadDuration;
    return true;
  }

  shoot(now, getHit) {
    this.tick(now);
    if (this.failure || this.lastTime === null || this.deadline === null) return 'blocked';
    if (this.reloadAt !== null) return 'blocked';
    if (!this.rounds) return 'dry';
    this.rounds -= 1;

    const hit = getHit();
    if (hit === undefined) return 'miss';
    if (hit !== this.question.answer) {
      this.failure = { reason: 'incorrect', hit };
      return 'incorrect';
    }
    this.score += 1;
    this.question = this.nextQuestion(this.score);
    this.deadline = null;
    return 'correct';
  }
}
