import { glock } from './weapons.js';

export class Run {
  constructor(nextQuestion, getAllowance, lessons = null, zombies = null) {
    this.nextQuestion = nextQuestion;
    this.getAllowance = getAllowance;
    this.lessons = lessons;
    this.zombies = zombies;
    this.stopped = 0;
    this.nextShotAt = 0;
    this.score = 0;
    this.elapsed = 0;
    this.lastTime = null;
    this.deadline = null;
    this.failure = null;
    this.isReady = false;
    this.answered = false;
    this.complete = false;
    this.question = lessons ? lessons[0] : nextQuestion(0);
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
    if (this.failure || this.isReady) return;
    this.isReady = true;
    if (!this.lessons) {
      this.allowance = this.getAllowance(this.score, this.question);
      this.deadline = this.elapsed + this.allowance;
    }
  }

  tick(now) {
    if (this.lastTime === null || this.failure || this.complete) return;
    this.elapsed += Math.max(0, now - this.lastTime);
    this.lastTime = now;
    const expired = this.deadline !== null && this.elapsed >= this.deadline;
    if (expired) this.elapsed = this.deadline;
    const breach = this.zombies?.advance(this.elapsed, this.score);
    if (breach !== undefined) {
      this.elapsed = breach;
      this.failure = { reason: 'zombie' };
    } else if (expired) {
      this.failure = { reason: 'timeout' };
    }
  }

  countdown() {
    if (this.lessons) return null;
    return this.deadline === null ? 1 : Math.max(0, (this.deadline - this.elapsed) / this.allowance);
  }

  advanceLesson() {
    if (!this.lessons || !this.answered || this.complete) return false;
    this.score += 1;
    this.complete = this.score === this.lessons.length;
    this.answered = false;
    this.isReady = false;
    if (!this.complete) this.question = this.lessons[this.score];
    return true;
  }

  shoot(now, getHit) {
    this.tick(now);
    if (this.failure || this.complete || this.lastTime === null || !this.isReady || this.answered) return 'blocked';
    if (this.elapsed < this.nextShotAt) return 'blocked';
    this.nextShotAt = this.elapsed + glock.shotInterval;
    const hit = getHit();
    if (hit === undefined) return 'miss';
    if (hit === 'zombie-stopped') this.stopped += 1;
    if (hit === 'zombie-hit' || hit === 'zombie-stopped') return hit;
    if (hit !== this.question.answer) {
      if (!this.lessons) this.failure = { reason: 'incorrect', hit };
      return 'incorrect';
    }
    if (this.lessons) {
      this.answered = true;
    } else {
      this.score += 1;
      this.question = this.nextQuestion(this.score);
      this.isReady = false;
      this.deadline = null;
    }
    return 'correct';
  }
}
