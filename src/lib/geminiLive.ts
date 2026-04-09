import { GoogleGenAI, Modality } from "@google/genai";

type GeminiLiveEvents = {
  onOpen?: () => void;
  onSend?: (chunkBytes: number) => void;
  onAudioStreamEndSent?: () => void;
  onAudioStart?: () => void;
  onAudioChunk?: (pcmSamples: number, sampleRate: number) => void;
  onText?: (text: string) => void;
  onTurnComplete?: () => void;
  onInterrupted?: () => void;
  onClose?: () => void;
  onError?: (error: unknown) => void;
};

type LiveSession = Awaited<ReturnType<GoogleGenAI["live"]["connect"]>>;

type LiveMessage = {
  text?: string;
  data?: string;
  audio?: {
    data?: string;
    mimeType?: string;
  };
  serverContent?: {
    turnComplete?: boolean;
    interrupted?: boolean;
    modelTurn?: {
      parts?: Array<{
        inlineData?: {
          data?: string;
          mimeType?: string;
        };
      }>;
    };
  };
};

export class GeminiLiveClient {
  private ai: GoogleGenAI;
  private session: LiveSession | null = null;
  private events: GeminiLiveEvents = {};

  constructor(apiKey: string) {
    this.ai = new GoogleGenAI({ apiKey });
  }

  async connect(
    onAudioResponse: (pcm: Int16Array, sampleRate: number) => void,
    events?: GeminiLiveEvents,
  ) {
    this.events = events ?? {};

    this.session = await this.ai.live.connect({
      model: "gemini-3.1-flash-live-preview",
      config: {
        responseModalities: [Modality.AUDIO],
        speechConfig: {
          voiceConfig: {
            prebuiltVoiceConfig: {
              voiceName: "Zephyr",
            },
          },
        },
      },
      callbacks: {
        onopen: () => {
          console.log("Gemini Live connected");
          this.events.onOpen?.();
        },

        onmessage: (msg: LiveMessage) => {
          const audioChunks = extractAudioChunks(msg);
          const hasAudio = audioChunks.length > 0;

          if (hasAudio) {
            this.events.onAudioStart?.();
            for (const chunk of audioChunks) {
              const pcm = base64ToInt16(chunk.base64Data);
              this.events.onAudioChunk?.(pcm.length, chunk.sampleRate);
              onAudioResponse(pcm, chunk.sampleRate);
            }
          }

          if (typeof msg?.text === "string" && msg.text.length > 0) {
            this.events.onText?.(msg.text);
          }

          if (msg?.serverContent?.turnComplete) {
            this.events.onTurnComplete?.();
          }

          if (msg?.serverContent?.interrupted) {
            this.events.onInterrupted?.();
          }
        },

        onerror: (e: unknown) => {
          console.error(e);
          this.events.onError?.(e);
        },
        onclose: () => {
          console.log("Gemini Live closed");
          this.events.onClose?.();
        },
      },
    });
  }

  sendAudio(pcmBuffer: ArrayBuffer) {
    const base64 = arrayBufferToBase64(pcmBuffer);
    try {
      this.session?.sendRealtimeInput({
        audio: {
          data: base64,
          mimeType: "audio/pcm;rate=16000",
        },
      });

      this.events.onSend?.(pcmBuffer.byteLength);
    } catch (error) {
      this.events.onError?.(error);
      throw error;
    }
  }

  endAudioStream() {
    try {
      this.session?.sendRealtimeInput({
        audioStreamEnd: true,
      });
      this.events.onAudioStreamEndSent?.();
    } catch (error) {
      this.events.onError?.(error);
      throw error;
    }
  }

  close() {
    this.session?.close();
  }
}

function arrayBufferToBase64(buffer: ArrayBuffer) {
  let binary = "";
  const bytes = new Uint8Array(buffer);
  const chunkSize = 0x8000;

  for (let i = 0; i < bytes.length; i += chunkSize) {
    const chunk = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode(...chunk);
  }

  return btoa(binary);
}

function base64ToInt16(base64: string) {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);

  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }

  return new Int16Array(bytes.buffer);
}

type AudioChunk = {
  base64Data: string;
  sampleRate: number;
};

function extractAudioChunks(msg: LiveMessage): AudioChunk[] {
  const chunks: AudioChunk[] = [];

  if (typeof msg?.audio?.data === "string") {
    const sampleRate = parseSampleRate(msg?.audio?.mimeType) ?? 16000;
    chunks.push({
      base64Data: msg.audio.data,
      sampleRate,
    });
  }

  if (typeof msg?.data === "string" && msg.data.length > 0) {
    let sampleRate = 16000;
    const parts = msg?.serverContent?.modelTurn?.parts;
    if (Array.isArray(parts)) {
      for (const part of parts) {
        const mimeType = part?.inlineData?.mimeType;
        if (typeof mimeType === "string" && mimeType.startsWith("audio/")) {
          sampleRate = parseSampleRate(mimeType) ?? sampleRate;
          break;
        }
      }
    }

    chunks.push({
      base64Data: msg.data,
      sampleRate,
    });
  } else {
    const parts = msg?.serverContent?.modelTurn?.parts;
    if (Array.isArray(parts)) {
      for (const part of parts) {
        const inlineData = part?.inlineData;
        if (
          inlineData &&
          typeof inlineData.data === "string" &&
          typeof inlineData.mimeType === "string" &&
          inlineData.mimeType.startsWith("audio/")
        ) {
          chunks.push({
            base64Data: inlineData.data,
            sampleRate: parseSampleRate(inlineData.mimeType) ?? 16000,
          });
        }
      }
    }
  }

  return chunks;
}

function parseSampleRate(mimeType?: string): number | undefined {
  if (!mimeType) return undefined;
  const match = mimeType.match(/rate=(\d+)/i);
  if (!match) return undefined;
  const value = Number(match[1]);
  return Number.isFinite(value) ? value : undefined;
}
