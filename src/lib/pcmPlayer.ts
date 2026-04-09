type PCMPlayerEvents = {
  onPlaybackStart?: () => void;
  onPlaybackStop?: () => void;
};

export class PCMPlayer {
  private audioCtx: AudioContext | null = null;
  private queue: Array<{ samples: Float32Array; sampleRate: number }> = [];
  private isPlaying = false;
  private readonly events: PCMPlayerEvents;

  constructor(events?: PCMPlayerEvents) {
    this.events = events ?? {};
  }

  async enqueue(int16: Int16Array, sampleRate = 16000) {
    if (int16.length === 0) return;

    const audioCtx = this.getAudioContext();

    if (audioCtx.state === "suspended") {
      await audioCtx.resume();
    }

    const float32 = new Float32Array(int16.length);

    for (let i = 0; i < int16.length; i++) {
      float32[i] = int16[i] / 32768;
    }

    this.queue.push({ samples: float32, sampleRate });

    if (!this.isPlaying) {
      this.playNext();
    }
  }

  clear() {
    this.queue.length = 0;
  }

  async destroy() {
    this.clear();
    this.isPlaying = false;

    if (this.audioCtx) {
      await this.audioCtx.close();
      this.audioCtx = null;
    }
  }

  private getAudioContext() {
    if (!this.audioCtx) {
      this.audioCtx = new AudioContext();
    }

    return this.audioCtx;
  }

  private playNext() {
    const audioCtx = this.audioCtx;

    if (!audioCtx) return;

    if (this.queue.length === 0) {
      this.isPlaying = false;
      this.events.onPlaybackStop?.();
      return;
    }

    const chunk = this.queue.shift()!;

    if (!this.isPlaying) {
      this.events.onPlaybackStart?.();
    }

    this.isPlaying = true;

    const buffer = audioCtx.createBuffer(1, chunk.samples.length, chunk.sampleRate);
    buffer.copyToChannel(new Float32Array(chunk.samples), 0);

    const src = audioCtx.createBufferSource();
    src.buffer = buffer;
    src.connect(audioCtx.destination);
    src.onended = () => this.playNext();
    src.start();
  }
}
