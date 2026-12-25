// The ring retains reading conditions only. Entries are independent of live worlds.
export class ExplorationHistory {
  constructor(capacity = 300, interval = 1000) {
    this.entries = new Array(capacity);
    this.interval = interval;
    this.next = 0;
    this.size = 0;
    this.due = -Infinity;
  }
  begin() {
    this.due = -Infinity;
  }
  sample(now, captureEntry) {
    if (now < this.due) return;
    this.entries[this.next] = { observedAt: now, ...captureEntry() };
    this.next = (this.next + 1) % this.entries.length;
    this.size = Math.min(this.size + 1, this.entries.length);
    this.due = now + this.interval;
  }
  timeline() {
    const first = this.next - this.size + this.entries.length;
    return Array.from(
      { length: this.size },
      (_, i) => this.entries[(first + i) % this.entries.length],
    );
  }
}
