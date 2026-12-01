// Simulated calendar, ported from the original Calendar.cs.
// Starts 1 January 2025, 06:00. Advances SIM_MINUTES_PER_SECOND sim-minutes
// per real second (default: 1 real second = 1 sim minute).

import { SIM_MINUTES_PER_SECOND } from './lines.js';

const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

export class Clock {
  year = 2025;
  month = 1; // 1..12
  day = 1;
  hour = 6;
  minute = 0;
  private carry = 0;

  update(dtSeconds: number): void {
    this.carry += dtSeconds * SIM_MINUTES_PER_SECOND;
    while (this.carry >= 1) { this.carry -= 1; this.advanceMinute(); }
  }

  private advanceMinute(): void {
    if (++this.minute < 60) return;
    this.minute = 0;
    if (++this.hour < 24) return;
    this.hour = 0;
    if (++this.day <= daysInMonth(this.month, this.year)) return;
    this.day = 1;
    if (++this.month <= 12) return;
    this.month = 1;
    this.year++;
  }

  get season(): string {
    const m = this.month;
    if (m === 12 || m === 1 || m === 2) return 'Winter';
    if (m <= 5) return 'Spring';
    if (m <= 8) return 'Summer';
    return 'Autumn';
  }

  get time(): string {
    return `${String(this.hour).padStart(2, '0')}:${String(this.minute).padStart(2, '0')}`;
  }

  get date(): string {
    return `${this.day} ${MONTHS[this.month - 1]} ${this.year}`;
  }
}

function daysInMonth(month: number, year: number): number {
  if (month === 2) return (year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0)) ? 29 : 28;
  if (month === 4 || month === 6 || month === 9 || month === 11) return 30;
  return 31;
}
