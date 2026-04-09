"use client";
import { Canvas } from "@react-three/fiber";
import { useFrame, useThree } from "@react-three/fiber";
import { Suspense, useEffect, useMemo, useRef, useState } from "react";
// @ts-expect-error: No type definitions for GLTFLoader
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader";
import { VRM, VRMLoaderPlugin, VRMUtils } from "@pixiv/three-vrm";
import {
  AnimationClip,
  AnimationMixer,
  Box3,
  Group,
  Quaternion,
  QuaternionKeyframeTrack,
  Vector3,
  VectorKeyframeTrack,
} from "three";
import { FBXLoader } from "three-stdlib";
import { GeminiLiveClient } from "~/lib/geminiLive";
import { AudioEngine } from "~/lib/audioEngine";
import { PCMPlayer } from "~/lib/pcmPlayer";

const mixamoVRMRigMap: Record<string, string> = {
  mixamorigHips: "hips",
  mixamorigSpine: "spine",
  mixamorigSpine1: "chest",
  mixamorigSpine2: "upperChest",
  mixamorigNeck: "neck",
  mixamorigHead: "head",
  mixamorigLeftShoulder: "leftShoulder",
  mixamorigLeftArm: "leftUpperArm",
  mixamorigLeftForeArm: "leftLowerArm",
  mixamorigLeftHand: "leftHand",
  mixamorigRightShoulder: "rightShoulder",
  mixamorigRightArm: "rightUpperArm",
  mixamorigRightForeArm: "rightLowerArm",
  mixamorigRightHand: "rightHand",
  mixamorigLeftUpLeg: "leftUpperLeg",
  mixamorigLeftLeg: "leftLowerLeg",
  mixamorigLeftFoot: "leftFoot",
  mixamorigLeftToeBase: "leftToes",
  mixamorigRightUpLeg: "rightUpperLeg",
  mixamorigRightLeg: "rightLowerLeg",
  mixamorigRightFoot: "rightFoot",
  mixamorigRightToeBase: "rightToes",
};

function createVrmHumanoidClipFromMixamo(fbx: Group, vrm: VRM): AnimationClip {
  const sourceClip =
    AnimationClip.findByName(fbx.animations, "mixamo.com") ?? fbx.animations[0];
  if (!sourceClip) {
    throw new Error("No animation clip found in FBX");
  }

  const tracks: (QuaternionKeyframeTrack | VectorKeyframeTrack)[] = [];
  const restRotationInverse = new Quaternion();
  const parentRestWorldRotation = new Quaternion();
  const rotation = new Quaternion();
  const position = new Vector3();

  const mixamoHipsNode = fbx.getObjectByName("mixamorigHips");
  const motionHipsHeight = mixamoHipsNode?.position.y;
  const vrmHipsHeight = vrm.humanoid?.normalizedRestPose.hips?.position?.[1];
  const hipsPositionScale =
    motionHipsHeight && vrmHipsHeight ? vrmHipsHeight / motionHipsHeight : 1;

  for (const track of sourceClip.tracks) {
    const [mixamoBoneName, propertyName] = track.name.split(".");
    const vrmBoneName = mixamoVRMRigMap[mixamoBoneName];

    if (!vrmBoneName) {
      continue;
    }

    const vrmBoneNode = vrm.humanoid?.getNormalizedBoneNode(
      vrmBoneName as never,
    );
    const mixamoBoneNode = fbx.getObjectByName(mixamoBoneName);

    if (!vrmBoneNode || !mixamoBoneNode || !mixamoBoneNode.parent) {
      continue;
    }

    mixamoBoneNode.getWorldQuaternion(restRotationInverse).invert();
    mixamoBoneNode.parent.getWorldQuaternion(parentRestWorldRotation);

    if (
      track instanceof QuaternionKeyframeTrack &&
      propertyName === "quaternion"
    ) {
      const values: number[] = [];

      for (let i = 0; i < track.values.length; i += 4) {
        rotation.fromArray(track.values, i);
        rotation
          .premultiply(parentRestWorldRotation)
          .multiply(restRotationInverse);

        if (vrm.meta?.metaVersion === "0") {
          rotation.x *= -1;
          rotation.z *= -1;
        }

        rotation.toArray(values, values.length);
      }

      tracks.push(
        new QuaternionKeyframeTrack(
          `${vrmBoneNode.name}.quaternion`,
          track.times,
          values,
        ),
      );
    }

    if (track instanceof VectorKeyframeTrack && propertyName === "position") {
      const values: number[] = [];

      for (let i = 0; i < track.values.length; i += 3) {
        position.fromArray(track.values, i);
        position.multiplyScalar(hipsPositionScale);

        if (vrm.meta?.metaVersion === "0") {
          position.x *= -1;
          position.z *= -1;
        }

        position.toArray(values, values.length);
      }

      tracks.push(
        new VectorKeyframeTrack(
          `${vrmBoneNode.name}.position`,
          track.times,
          values,
        ),
      );
    }
  }

  return new AnimationClip("idle", sourceClip.duration, tracks);
}

type Framing = {
  targetY: number;
  cameraDistance: number;
};

type VoiceState =
  | "idle"
  | "recording"
  | "sending"
  | "waiting_response"
  | "playing";

function CameraFraming({ framing }: { framing: Framing }) {
  const { camera } = useThree();

  useEffect(() => {
    camera.position.set(0, framing.targetY, framing.cameraDistance);
    camera.lookAt(0, framing.targetY, 0);
    camera.updateProjectionMatrix();
  }, [camera, framing.cameraDistance, framing.targetY]);

  return null;
}

function VRMModel({
  url,
  onFraming,
}: {
  url: string;
  onFraming: (framing: Framing) => void;
}) {
  const [vrm, setVrm] = useState<VRM | null>(null);
  const [clip, setClip] = useState<AnimationClip | null>(null);
  const groupRef = useRef<Group>(null);
  const mixerRef = useRef<AnimationMixer | null>(null);
  const elapsedRef = useRef(0);
  const isBlinkingRef = useRef(false);
  const blinkStartRef = useRef(0);
  const nextBlinkAtRef = useRef(1 + Math.random() * 2);
  const blinkDurationRef = useRef(0.12);

  const fbxLoader = useMemo(() => new FBXLoader(), []);

  useEffect(() => {
    const loader = new GLTFLoader();
    loader.register((parser: never) => new VRMLoaderPlugin(parser));

    let disposed = false;

    loader.load(
      url,
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      (gltf: any) => {
        if (disposed) return;
        const vrmModel = gltf.userData.vrm as VRM;
        VRMUtils.rotateVRM0(vrmModel);

        fbxLoader.load(
          "/Standing Idle.fbx",
          (fbx) => {
            if (disposed) return;

            try {
              const convertedClip = createVrmHumanoidClipFromMixamo(
                fbx,
                vrmModel,
              );
              setClip(convertedClip);
            } catch (error) {
              console.error("Failed to convert FBX clip for VRM", error);
            }
          },
          undefined,
          (error) => {
            console.error("Failed to load FBX", error);
          },
        );

        setVrm(vrmModel);
      },
      undefined,
      (err: never) => {
        console.error("Failed to load VRM", err);
      },
    );

    return () => {
      disposed = true;
    };
  }, [fbxLoader, url]);

  useEffect(() => {
    if (vrm && clip && groupRef.current) {
      const bounds = new Box3().setFromObject(vrm.scene);
      const center = bounds.getCenter(new Vector3());
      const min = bounds.min;
      const max = bounds.max;

      // Keep feet on y=0 and center avatar on screen in x/z.
      groupRef.current.position.set(-center.x, -min.y, -center.z);
      vrm.scene.position.set(0, 0, 0);
      groupRef.current.add(vrm.scene);

      // Frame upper body: target midway between torso midpoint and head.
      const fullHeight = max.y - min.y;
      const topHalfHeight = Math.max(fullHeight * 0.5, 0.1);
      const targetY = fullHeight * 0.75;
      const fov = (30 * Math.PI) / 180;
      const halfTopHalfHeight = topHalfHeight * 0.5;
      const cameraDistance = (halfTopHalfHeight / Math.tan(fov / 2)) * 1;

      onFraming({
        targetY,
        cameraDistance,
      });

      VRMUtils.removeUnnecessaryVertices(vrm.scene);
      VRMUtils.combineSkeletons(vrm.scene);
      VRMUtils.combineMorphs(vrm);

      const mixer = new AnimationMixer(vrm.scene);
      mixer.clipAction(clip).reset().play();
      mixerRef.current = mixer;

      return () => {
        mixer.stopAllAction();
        mixerRef.current = null;
      };
    }
  }, [clip, onFraming, vrm]);

  useEffect(() => {
    // Reset blink scheduling whenever a new VRM is loaded.
    elapsedRef.current = 0;
    isBlinkingRef.current = false;
    blinkStartRef.current = 0;
    nextBlinkAtRef.current = 1 + Math.random() * 2;
  }, [vrm]);

  useFrame((_, delta) => {
    elapsedRef.current += delta;

    if (vrm?.expressionManager) {
      const now = elapsedRef.current;
      let blinkValue = 0;

      if (!isBlinkingRef.current && now >= nextBlinkAtRef.current) {
        isBlinkingRef.current = true;
        blinkStartRef.current = now;
      }

      if (isBlinkingRef.current) {
        const t = now - blinkStartRef.current;
        if (t <= blinkDurationRef.current) {
          const phase = t / blinkDurationRef.current;
          blinkValue = phase < 0.5 ? phase * 2 : (1 - phase) * 2;
        } else {
          isBlinkingRef.current = false;
          nextBlinkAtRef.current = now + 1.5 + Math.random() * 3;
        }
      }

      vrm.expressionManager.setValue("blink", blinkValue);
    }

    mixerRef.current?.update(delta);
    vrm?.update(delta);
  });

  return <group ref={groupRef} />;
}

export default function Home() {
  const [framing, setFraming] = useState<Framing>({
    targetY: 1.2,
    cameraDistance: 2.4,
  });
  const [voiceState, setVoiceState] = useState<VoiceState>("idle");
  const [outboundChunks, setOutboundChunks] = useState(0);
  const [inboundChunks, setInboundChunks] = useState(0);
  const isAwaitingResponseRef = useRef(false);

  useEffect(() => {
    const gemini = new GeminiLiveClient(process.env.NEXT_PUBLIC_GEMINI_API_KEY!);
    const audio = new AudioEngine();
    const player = new PCMPlayer({
      onPlaybackStart: () => setVoiceState("playing"),
      onPlaybackStop: () => {
        if (isAwaitingResponseRef.current) {
          setVoiceState("waiting_response");
          return;
        }

        setVoiceState("idle");
      },
    });
    gemini
      .connect(
        async (pcmResponse, sampleRate) => {
          isAwaitingResponseRef.current = false;
          setInboundChunks((prev) => prev + 1);
          await player.enqueue(pcmResponse, sampleRate);
        },
        {
          onSend: (bytes) => {
            setOutboundChunks((prev) => prev + 1);
            setVoiceState("sending");
            console.log("Sent chunk", bytes);
          },
          onAudioChunk: (samples, sampleRate) => {
            console.log("Received audio samples", samples, "rate", sampleRate);
          },
          onTurnComplete: () => {
            if (isAwaitingResponseRef.current) {
              setVoiceState("idle");
            }
          },
          onInterrupted: () => {
            player.clear();
            setVoiceState("idle");
          },
          onError: (error) => {
            console.error("Gemini Live error", error);
            setVoiceState("idle");
          },
        },
      )
      .catch((error) => {
        console.error("Failed to connect Gemini Live", error);
        setVoiceState("idle");
      });

    audio
      .init((pcmChunk) => {
        if (!isAwaitingResponseRef.current) {
          setVoiceState("sending");
        }

        try {
          gemini.sendAudio(pcmChunk);
        } catch (error) {
          console.error("Failed to send audio chunk", error);
        }
      })
      .catch((error) => {
        console.error("Failed to initialize audio engine", error);
        setVoiceState("idle");
      });

    const down = (e: KeyboardEvent) => {
      if (e.code === "Space" && !e.repeat) {
        isAwaitingResponseRef.current = false;
        player.clear();
        setVoiceState("recording");
        audio.start();
      }
    };

    const up = (e: KeyboardEvent) => {
      if (e.code === "Space") {
        audio.stop();
        isAwaitingResponseRef.current = true;
        setVoiceState("waiting_response");
        try {
          gemini.endAudioStream();
        } catch (error) {
          console.error("Failed to send audioStreamEnd", error);
        }
      }
    };

    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);

    return () => {
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
      audio.destroy();
      gemini.close();
      void player.destroy();
    };
  }, []);

  return (
    <main className="canvas-container relative h-full w-full bg-[#fdeed9]">
      <Canvas
        camera={{
          position: [0, framing.targetY, framing.cameraDistance],
          fov: 30,
        }}
      >
        <CameraFraming framing={framing} />
        <ambientLight intensity={0.5} />
        <directionalLight position={[0, 10, 5]} intensity={1} />
        <Suspense fallback={null}>
          <VRMModel url="/model.vrm" onFraming={setFraming} />
        </Suspense>
      </Canvas>
      <div className="pointer-events-none absolute left-4 top-4 rounded-md bg-black/70 px-3 py-2 text-xs text-white">
        <div>state: {voiceState}</div>
        <div>sent: {outboundChunks}</div>
        <div>received: {inboundChunks}</div>
      </div>
    </main>
  );
}

