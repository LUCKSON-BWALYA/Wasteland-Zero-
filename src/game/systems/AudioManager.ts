import type { ControlSettings, SpecialWeaponId, WeaponId } from '../types';

export class AudioManager {
  private ctx: AudioContext | null = null;
  private musicVolume = 0.45;
  private sfxVolume = 0.75;
  private muted = false;
  private musicTimer: number | null = null;
  private musicStep = 0;
  private musicMode:
    | 'ambient'
    | 'combat'
    | 'boss'
    | 'bunker'
    | 'nest'
    | 'blacksite'
    | 'sunken'
    | 'void'
    | 'none' = 'none';

  applySettings(settings: Pick<ControlSettings, 'musicVolume' | 'sfxVolume' | 'muted'>): void {
    this.musicVolume = settings.musicVolume;
    this.sfxVolume = settings.sfxVolume;
    this.muted = settings.muted;
  }

  unlock(): void {
    if (typeof window === 'undefined') return;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  private getEffectiveSfx(): number {
    if (this.muted) return 0;
    return this.sfxVolume;
  }

  private getEffectiveMusic(): number {
    if (this.muted) return 0;
    return this.musicVolume;
  }

  private playTone(
    freq: number,
    endFreq: number,
    duration: number,
    type: OscillatorType,
    gainLevel: number,
    isMusic = false,
  ): void {
    if (!this.ctx || this.ctx.state !== 'running') return;
    const vol = isMusic ? this.getEffectiveMusic() * gainLevel : this.getEffectiveSfx() * gainLevel;
    if (vol <= 0.002) return;

    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(30, freq), now);
    if (endFreq !== freq) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(25, endFreq), now + duration);
    }
    gain.gain.setValueAtTime(vol, now);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + duration);

    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.01);
  }

  private playNoise(duration: number, filterFreq: number, gainLevel: number): void {
    if (!this.ctx || this.ctx.state !== 'running') return;
    const vol = this.getEffectiveSfx() * gainLevel;
    if (vol <= 0.002) return;

    const sampleCount = Math.max(1, Math.floor(this.ctx.sampleRate * duration));
    const buffer = this.ctx.createBuffer(1, sampleCount, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < sampleCount; i++) {
      data[i] = Math.random() * 2 - 1;
    }

    const source = this.ctx.createBufferSource();
    source.buffer = buffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = filterFreq;

    const gain = this.ctx.createGain();
    const now = this.ctx.currentTime;
    gain.gain.setValueAtTime(vol, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

    source.connect(filter);
    filter.connect(gain);
    gain.connect(this.ctx.destination);
    source.start(now);
  }

  playShot(weaponId: WeaponId): void {
    this.unlock();
    const jitter = 0.92 + Math.random() * 0.16;
    switch (weaponId) {
      case 'pistol':
        this.playTone(380 * jitter, 115, 0.075, 'triangle', 0.18);
        this.playNoise(0.045, 2100, 0.14);
        break;
      case 'revolver':
        this.playTone(320 * jitter, 90, 0.09, 'sawtooth', 0.22);
        this.playNoise(0.06, 1800, 0.16);
        break;
      case 'shotgun':
        this.playTone(170 * jitter, 52, 0.16, 'square', 0.24);
        this.playNoise(0.14, 1200, 0.28);
        break;
      case 'assault_rifle':
        this.playTone(270 * jitter, 95, 0.07, 'sawtooth', 0.17);
        this.playNoise(0.05, 2200, 0.12);
        break;
      case 'smg':
        this.playTone(390 * jitter, 140, 0.05, 'triangle', 0.14);
        this.playNoise(0.04, 2600, 0.1);
        break;
      case 'sniper_rifle':
        this.playTone(540 * jitter, 70, 0.22, 'sawtooth', 0.26);
        this.playNoise(0.16, 3200, 0.22);
        break;
      case 'rocket_launcher':
        this.playTone(140 * jitter, 58, 0.22, 'sawtooth', 0.24);
        this.playNoise(0.18, 900, 0.22);
        break;
      case 'flamethrower':
        this.playNoise(0.08, 950, 0.12);
        break;
      case 'plasma_rifle':
        this.playTone(560 * jitter, 220, 0.1, 'sawtooth', 0.16);
        this.playTone(280 * jitter, 140, 0.09, 'sine', 0.12);
        break;
      case 'laser_shotgun':
        this.playTone(840 * jitter, 210, 0.13, 'sawtooth', 0.19);
        this.playNoise(0.09, 2800, 0.16);
        break;
      case 'cryo_blaster':
        this.playTone(720 * jitter, 340, 0.11, 'triangle', 0.16);
        this.playNoise(0.08, 3400, 0.11);
        break;
      case 'energy_cannon':
        this.playTone(680 * jitter, 190, 0.14, 'sine', 0.22);
        this.playTone(340 * jitter, 120, 0.12, 'sawtooth', 0.1);
        break;
      case 'tesla_cannon':
        this.playTone(940 * jitter, 260, 0.12, 'square', 0.15);
        this.playNoise(0.08, 4200, 0.14);
        break;
      case 'railgun':
        this.playTone(980 * jitter, 95, 0.24, 'sawtooth', 0.24);
        this.playNoise(0.14, 3600, 0.22);
        break;
      case 'void_splitter':
        this.playTone(480 * jitter, 160, 0.16, 'sine', 0.2);
        this.playTone(240 * jitter, 520, 0.14, 'triangle', 0.12);
        break;
      case 'chrono_carbine':
        this.playTone(760 * jitter, 240, 0.08, 'triangle', 0.16);
        this.playNoise(0.04, 3000, 0.09);
        break;
      case 'singularity_lance':
        this.playTone(880 * jitter, 120, 0.24, 'sawtooth', 0.22);
        this.playTone(310 * jitter, 640, 0.2, 'sine', 0.14);
        break;
    }
  }

  playReload(): void {
    this.unlock();
    this.playTone(420, 580, 0.06, 'triangle', 0.14);
    setTimeout(() => this.playTone(660, 740, 0.07, 'triangle', 0.15), 90);
  }

  playHit(heavy = false): void {
    const jitter = 0.92 + Math.random() * 0.16;
    this.playTone((heavy ? 180 : 240) * jitter, 70, heavy ? 0.09 : 0.05, 'triangle', heavy ? 0.16 : 0.1);
  }

  playExplosion(): void {
    this.playTone(115, 32, 0.34, 'sawtooth', 0.28);
    this.playNoise(0.32, 700, 0.32);
  }

  playPlayerHurt(): void {
    this.playTone(190, 68, 0.18, 'sawtooth', 0.26);
    this.playNoise(0.12, 1100, 0.18);
  }

  playPickup(): void {
    this.playTone(520, 780, 0.08, 'sine', 0.14);
  }

  playDash(): void {
    this.playTone(300, 620, 0.09, 'sine', 0.14);
    this.playNoise(0.07, 2400, 0.09);
  }

  playLevelUp(): void {
    this.playTone(440, 440, 0.12, 'triangle', 0.18);
    setTimeout(() => this.playTone(554, 554, 0.12, 'triangle', 0.18), 90);
    setTimeout(() => this.playTone(659, 880, 0.22, 'triangle', 0.2), 180);
  }

  playUiClick(): void {
    this.unlock();
    this.playTone(580, 420, 0.04, 'triangle', 0.12);
  }

  playBossWarning(): void {
    this.playTone(150, 95, 0.35, 'sawtooth', 0.24);
    setTimeout(() => this.playTone(150, 95, 0.35, 'sawtooth', 0.24), 400);
  }

  playSwitchClick(): void {
    this.unlock();
    this.playTone(460, 720, 0.08, 'square', 0.16);
    setTimeout(() => this.playTone(760, 980, 0.09, 'triangle', 0.14), 70);
  }

  private lastReactionSfxAt = 0;

  playSecretDiscovered(): void {
    this.unlock();
    this.playTone(392, 392, 0.14, 'triangle', 0.18);
    setTimeout(() => this.playTone(523.25, 523.25, 0.14, 'triangle', 0.18), 110);
    setTimeout(() => this.playTone(659.25, 783.99, 0.26, 'sine', 0.2), 220);
  }

  playWeaponUpgrade(): void {
    this.unlock();
    this.playTone(480, 640, 0.08, 'triangle', 0.16);
    setTimeout(() => this.playTone(720, 960, 0.12, 'sine', 0.18), 75);
  }

  playSpecialWeaponUnlock(): void {
    this.unlock();
    this.playTone(330, 440, 0.14, 'triangle', 0.2);
    setTimeout(() => this.playTone(440, 660, 0.16, 'triangle', 0.2), 110);
    setTimeout(() => this.playTone(660, 990, 0.28, 'sine', 0.24), 220);
  }

  playPhaseCounter(): void {
    this.unlock();
    this.playTone(620, 1180, 0.14, 'sine', 0.22);
    this.playNoise(0.08, 4400, 0.18);
  }

  playComboTick(combo: number): void {
    this.unlock();
    const freq = Math.min(1100, 420 + combo * 34);
    this.playTone(freq, freq * 1.18, 0.06, 'triangle', 0.11);
  }

  playLoopPortal(): void {
    this.unlock();
    this.playTone(220, 440, 0.22, 'sine', 0.2);
    setTimeout(() => this.playTone(330, 660, 0.24, 'triangle', 0.2), 120);
    setTimeout(() => this.playTone(440, 880, 0.34, 'sine', 0.22), 240);
  }

  playSpecialWeapon(id: SpecialWeaponId): void {
    this.unlock();
    switch (id) {
      case 'thunder_hammer':
        this.playTone(150, 48, 0.24, 'square', 0.28);
        this.playTone(920, 260, 0.18, 'sawtooth', 0.2);
        this.playNoise(0.22, 3800, 0.24);
        break;
      case 'leopard_fire_crossbow':
        this.playTone(620, 140, 0.16, 'triangle', 0.22);
        this.playNoise(0.14, 1800, 0.18);
        break;
      case 'void_reaper':
        this.playTone(220, 55, 0.36, 'sine', 0.28);
        this.playTone(440, 110, 0.32, 'triangle', 0.16);
        this.playNoise(0.24, 900, 0.16);
        break;
      case 'frostbite_cannon':
        this.playTone(860, 280, 0.22, 'triangle', 0.22);
        this.playNoise(0.2, 4200, 0.22);
        break;
      case 'apocalypse':
        this.playTone(130, 42, 0.32, 'sawtooth', 0.28);
        this.playNoise(0.28, 1200, 0.26);
        setTimeout(() => this.playTone(180, 60, 0.22, 'sawtooth', 0.2), 100);
        break;
    }
  }

  playReaction(
    sfx: 'hit' | 'crit' | 'explosion' | 'shock' | 'shatter' | 'ignite' | 'acid' | 'rad' | 'bleed',
  ): void {
    const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
    if (now - this.lastReactionSfxAt < 75) return;
    this.lastReactionSfxAt = now;

    switch (sfx) {
      case 'shatter':
        this.playTone(920, 320, 0.14, 'triangle', 0.18);
        this.playNoise(0.11, 4600, 0.22);
        break;
      case 'shock':
        this.playTone(840, 210, 0.13, 'square', 0.14);
        this.playNoise(0.08, 3900, 0.14);
        break;
      case 'ignite':
        this.playTone(220, 95, 0.2, 'sawtooth', 0.18);
        this.playNoise(0.18, 1200, 0.22);
        break;
      case 'acid':
        this.playTone(460, 260, 0.12, 'sawtooth', 0.13);
        this.playNoise(0.09, 2800, 0.12);
        break;
      case 'rad':
        this.playTone(560, 410, 0.15, 'sine', 0.14);
        this.playTone(740, 610, 0.11, 'triangle', 0.09);
        break;
      case 'bleed':
        this.playTone(260, 110, 0.12, 'sawtooth', 0.16);
        break;
      case 'explosion':
        this.playExplosion();
        break;
      case 'crit':
        this.playHit(true);
        break;
      default:
        this.playHit(false);
        break;
    }
  }

  startMusic(
    mode: 'ambient' | 'combat' | 'boss' | 'bunker' | 'nest' | 'blacksite' | 'sunken' | 'void',
  ): void {
    if (this.musicMode === mode && this.musicTimer !== null) return;
    this.stopMusic();
    this.musicMode = mode;
    if (typeof window === 'undefined') return;

    const scales: Record<typeof mode, number[]> = {
      ambient: [110, 130.81, 146.83, 164.81, 196.0, 146.83],
      combat: [110, 110, 130.81, 146.83, 110, 164.81, 155.56, 130.81],
      boss: [98, 98, 116.54, 130.81, 98, 146.83, 138.59, 116.54],
      bunker: [92.5, 110, 138.59, 110, 146.83, 138.59, 92.5, 123.47],
      nest: [103.83, 123.47, 130.81, 155.56, 130.81, 116.54, 103.83, 138.59],
      blacksite: [130.81, 164.81, 196.0, 246.94, 196.0, 164.81, 146.83, 196.0],
      sunken: [116.54, 146.83, 174.61, 155.56, 130.81, 146.83, 116.54, 174.61],
      void: [82.41, 123.47, 116.54, 164.81, 155.56, 110, 98, 146.83],
    };
    const intervalMs =
      mode === 'boss'
        ? 210
        : mode === 'void'
          ? 230
          : mode === 'blacksite'
            ? 240
            : mode === 'bunker' || mode === 'nest' || mode === 'sunken'
              ? 250
              : mode === 'combat'
                ? 260
                : 520;
    const waveType: OscillatorType =
      mode === 'boss' || mode === 'bunker'
        ? 'sawtooth'
        : mode === 'blacksite'
          ? 'square'
          : mode === 'void'
            ? 'sine'
            : 'triangle';

    this.musicTimer = window.setInterval(() => {
      if (!this.ctx || this.ctx.state !== 'running' || this.getEffectiveMusic() <= 0.01) return;
      const notes = scales[mode];
      const freq = notes[this.musicStep % notes.length];
      this.playTone(
        freq,
        freq * 0.98,
        mode === 'ambient' ? 0.42 : 0.18,
        waveType,
        mode === 'ambient' ? 0.07 : 0.075,
        true,
      );
      if (mode !== 'ambient' && this.musicStep % 2 === 0) {
        this.playTone(freq * 0.5, freq * 0.48, 0.14, 'sine', 0.1, true);
      }
      this.musicStep += 1;
    }, intervalMs);
  }

  stopMusic(): void {
    if (this.musicTimer !== null && typeof window !== 'undefined') {
      window.clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
    this.musicMode = 'none';
  }
}
