import { GoogleGenAI, Modality } from '@google/genai';


export async function POST(req: Request) {
  const formData = await req.formData();
  const file = formData.get("file") as File;

  const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
  const model = 'gemini-3.1-flash-live-preview';
  const config = { responseModalities: [Modality.AUDIO] };

  const session = await ai.live.connect({
      model: model,
      callbacks: {
        onopen: function () {
          console.debug('Opened');
        },
        onmessage: function (message) {
          console.debug(message);
        },
        onerror: function (e) {
          console.debug('Error:', e.message);
        },
        onclose: function (e) {
          console.debug('Close:', e.reason);
        },
      },
      config: config,
    });

  console.debug("Session started");

  session.sendRealtimeInput({
    audio: {
      data: file.toString('base64'),
      mimeType: 'audio/pcm;rate=16000'
    }
  });


  return Response.json({ text: transcription.text });
}
