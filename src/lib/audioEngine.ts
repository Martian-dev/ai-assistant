export class AudioEngine {
  private audioContext!: AudioContext;
  private worklet!: AudioWorkletNode;
  private stream!: MediaStream;
  private isRecording = false;

  async init(onPCM: (pcm: ArrayBuffer) => void) {
    this.audioContext = new AudioContext();

    await this.audioContext.audioWorklet.addModule("/pcm-processor.js");

    this.stream = await navigator.mediaDevices.getUserMedia({ audio: true });

    const source = this.audioContext.createMediaStreamSource(this.stream);

    this.worklet = new AudioWorkletNode(this.audioContext, "pcm-processor");

    this.worklet.port.onmessage = (event) => {
      if (!this.isRecording) return;

      const float32 = event.data;

      const downsampled = downsampleBuffer(
        float32,
        this.audioContext.sampleRate,
        16000
      );

      const pcm = floatTo16BitPCM(downsampled);

      onPCM(pcm);
    };

    source.connect(this.worklet);

    // mute
    const gain = this.audioContext.createGain();
    gain.gain.value = 0;
    this.worklet.connect(gain);
    gain.connect(this.audioContext.destination);
  }

  start() {
    this.isRecording = true;
  }

  stop() {
    this.isRecording = false;
  }

  destroy() {
    this.stream?.getTracks().forEach((t) => t.stop());
    this.audioContext?.close();
  }
}

function downsampleBuffer(
  input: Float32Array,
  inputSampleRate: number,
  outputSampleRate: number,
) {
  if (outputSampleRate > inputSampleRate) {
    throw new Error("Output sample rate must be <= input sample rate");
  }

  if (outputSampleRate === inputSampleRate) {
    return input;
  }

  const sampleRateRatio = inputSampleRate / outputSampleRate;
  const outputLength = Math.round(input.length / sampleRateRatio);
  const output = new Float32Array(outputLength);

  let outputIndex = 0;
  let inputIndex = 0;

  while (outputIndex < outputLength) {
    const nextInputIndex = Math.round((outputIndex + 1) * sampleRateRatio);
    let accum = 0;
    let count = 0;

    for (
      let i = inputIndex;
      i < nextInputIndex && i < input.length;
      i += 1
    ) {
      accum += input[i];
      count += 1;
    }

    output[outputIndex] = count > 0 ? accum / count : 0;
    outputIndex += 1;
    inputIndex = nextInputIndex;
  }

  return output;
}

function floatTo16BitPCM(float32Array: Float32Array) {
  const buffer = new ArrayBuffer(float32Array.length * 2);
  const view = new DataView(buffer);

  let offset = 0;

  for (let i = 0; i < float32Array.length; i += 1) {
    const sample = Math.max(-1, Math.min(1, float32Array[i]));
    view.setInt16(
      offset,
      sample < 0 ? sample * 0x8000 : sample * 0x7fff,
      true,
    );
    offset += 2;
  }

  return buffer;
}
