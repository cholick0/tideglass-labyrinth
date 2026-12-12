// tide.js — the rising and falling tide that seals shortcut channels.
//
// Each tide channel has its own phase offset. The global tide height follows
// a sine over the level's tide period; a channel floods when the height
// passes its personal threshold, so shortcuts open and close in a rolling
// rhythm the player can learn to read from the water gauge in the HUD.

export function createTide(periodSeconds) {
  return {
    periodSeconds,
    elapsed: 0,
    height: 0, // 0 = low tide, 1 = high tide
    rising: true,
    warnedThisCycle: false,

    update(dt, events) {
      const before = this.height;
      this.elapsed += dt;
      const phase = (this.elapsed / this.periodSeconds) * Math.PI * 2;
      this.height = 0.5 - 0.5 * Math.cos(phase);
      this.rising = this.height > before;
      // One warning chime as the water starts to cover the channels.
      if (this.rising && this.height > 0.55 && !this.warnedThisCycle) {
        this.warnedThisCycle = true;
        events.push({ type: "tide-warning" });
      }
      if (!this.rising && this.height < 0.4) this.warnedThisCycle = false;
    },

    channelFlooded(channel) {
      // phase 0..1 spreads thresholds so channels seal one after another.
      const threshold = 0.45 + channel.phase * 0.4;
      return this.height > threshold;
    },

    channelFloodAmount(channel) {
      // 0 = dry shortcut, 1 = fully under water; for rendering foam edges.
      const threshold = 0.45 + channel.phase * 0.4;
      const amount = (this.height - (threshold - 0.18)) / 0.36;
      return Math.max(0, Math.min(1, amount));
    },

    label() {
      if (this.height > 0.8) return "HIGH TIDE";
      if (this.height < 0.2) return "LOW TIDE";
      return this.rising ? "TIDE RISING" : "TIDE FALLING";
    },
  };
}
