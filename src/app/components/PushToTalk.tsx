"use client";

import { useEffect, useRef } from "react";

export default function PushToTalk() {
  const audioContextRef = useRef<AudioContext | null>(null);
  const workletRef = useRef<AudioWorkletNode | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const isRecordingRef = useRef(false);

  useEffect(() => {
    const handleKeyDown = async (e: KeyboardEvent) => {
      if (e.code === "Space" && !isRecordingRef.current) {
        e.preventDefault();
        isRecordingRef.current = true;
        await startRecording();
      }
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      if (e.code === "Space" && isRecordingRef.current) {
        e.preventDefault();
        isRecordingRef.current = false;
        stopRecording();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    window.addEventListener("keyup", handleKeyUp);

    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("keyup", handleKeyUp);
    };
  }, []);

  async function startRecording() {
    const stream = await navigator.mediaDevices.getUserMedia({
      audio: {
        channelCount: 1,
        echoCancellation: true,
        noiseSuppression: true,
      },
    });

    const audioContext = new AudioContext({ sampleRate: 16000 });

    await audioContext.audioWorklet.addModule("/pcm-processor.js");

    const source = audioContext.createMediaStreamSource(stream);
    const worklet = new AudioWorkletNode(audioContext, "pcm-processor");

    worklet.port.onmessage = (event) => {
      const float32 = event.data as Float32Array;
      const pcm16 = floatTo16BitPCM(float32);

      sendPCMChunk(pcm16);
    };

    source.connect(worklet);
    // optional: remove if you don’t want audio feedback
    // worklet.connect(audioContext.destination);

    audioContextRef.current = audioContext;
    workletRef.current = worklet;
    streamRef.current = stream;
  }

  function stopRecording() {
    workletRef.current?.disconnect();
    audioContextRef.current?.close();
    streamRef.current?.getTracks().forEach((t) => t.stop());
  }

  function floatTo16BitPCM(float32Array: Float32Array) {
    const buffer = new ArrayBuffer(float32Array.length * 2);
    const view = new DataView(buffer);

    let offset = 0;
    for (let i = 0; i < float32Array.length; i++, offset += 2) {
      let s = Math.max(-1, Math.min(1, float32Array[i]));
      view.setInt16(offset, s < 0 ? s * 0x8000 : s * 0x7fff, true);
    }

    return buffer;
  }

  function sendPCMChunk(chunk: ArrayBuffer) {
    // replace with WebSocket in real use
    console.log("PCM chunk size:", chunk.byteLength);
  }

  return <div>Hold SPACE to talk</div>;
}
