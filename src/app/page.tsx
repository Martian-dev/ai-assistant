"use client";
import { Canvas } from "@react-three/fiber";
import { Suspense, useEffect, useRef, useState } from "react";
// @ts-expect-error: No type definitions for GLTFLoader
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader";
import { VRM, VRMLoaderPlugin, VRMUtils } from "@pixiv/three-vrm";
import { Group } from "three";

import { OrbitControls } from "@react-three/drei";
function VRMModel({ url }: { url: string }) {
  const [vrm, setVrm] = useState<VRM | null>(null);
  const groupRef = useRef<Group>(null);

  useEffect(() => {
    const loader = new GLTFLoader();
    loader.register((parser: never) => new VRMLoaderPlugin(parser));
    loader.load(
      url,
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      (gltf: any) => {
        const vrmModel = gltf.userData.vrm as VRM;
        setVrm(vrmModel);
      },
      undefined,
      (err: never) => {
        console.error("Failed to load VRM", err);
      }
    );
  }, [url]);

  useEffect(() => {
    if (vrm && groupRef.current) {
      vrm.scene.position.set(0, -1.2, 0); // try -0.8 to -1.5
      groupRef.current.add(vrm.scene);

      VRMUtils.removeUnnecessaryVertices(vrm?.scene);
      VRMUtils.combineSkeletons(vrm?.scene);
      VRMUtils.combineMorphs(vrm);
    }
  }, [vrm]);

  return <group ref={groupRef} />;
}

export default function Home() {
  return (
    <main className="canvas-container w-full h-full bg-[#fdeed9]">
      <Canvas camera={{ position: [0, 0, -25], fov: 2 }}>
        <ambientLight intensity={0.5} />
        <OrbitControls />
        <directionalLight position={[0, 10, 5]} intensity={1} />
        <Suspense fallback={null}>
          <VRMModel url="/model.vrm" />
        </Suspense>
      </Canvas>
    </main>
  );
}
