# AI Assistant Codebase Guide

## Stack at a Glance

- Framework: Next.js 16 (App Router)
- Runtime UI: React 19
- Language: TypeScript (strict mode)
- 3D engine: Three.js
- React renderer for Three.js: React Three Fiber
- 3D helpers: Drei
- VRM avatar support: @pixiv/three-vrm
- Styling: Tailwind CSS v4 (via PostCSS plugin) + global CSS
- Linting: ESLint with Next.js presets

## Project Structure

```
public/
  model.vrm
src/
  app/
    globals.css
    layout.tsx
    page.tsx
eslint.config.mjs
next.config.ts
postcss.config.mjs
tsconfig.json
```

## Runtime Flow

1. Next.js loads `src/app/layout.tsx` as the root layout.
2. Global styles from `src/app/globals.css` are applied.
3. The home route `/` renders `src/app/page.tsx`.
4. `page.tsx` creates a React Three Fiber `<Canvas>`.
5. A client-side `VRMModel` component loads `public/model.vrm` with `GLTFLoader` + `VRMLoaderPlugin`.
6. On successful load, the VRM scene is attached to a Three.js group.
7. VRM utility optimization methods run (`removeUnnecessaryVertices`, `combineSkeletons`, `combineMorphs`).
8. Orbit controls and scene lights are active for interactive viewing.

## File-by-File Notes

### `src/app/layout.tsx`

- Uses Next font loading for `Geist` and `Geist Mono`.
- Exports static metadata (currently default starter values).
- Wraps page content in a full-screen container (`w-screen h-screen`).

### `src/app/page.tsx`

- Declared as a client component with `"use client"` because it uses hooks and browser-only 3D APIs.
- Defines `VRMModel`:
  - Uses `useEffect` to create a `GLTFLoader` and register `VRMLoaderPlugin`.
  - Calls `loader.load(url, onLoad, onProgress, onError)`.
  - Pulls `gltf.userData.vrm` and stores it in state.
  - On VRM state update, positions model and adds it to a `Group` ref.
  - Runs VRM optimization helpers after adding model.
- Main scene setup:
  - `<Canvas camera={{ position: [0, 0, -25], fov: 2 }}>`
  - `<ambientLight intensity={0.5} />`
  - `<directionalLight position={[0, 10, 5]} intensity={1} />`
  - `<OrbitControls />`
  - `<Suspense fallback={null}>` around `VRMModel`

### `src/app/globals.css`

- Imports Tailwind v4 with `@import "tailwindcss"`.
- Defines theme variables for foreground/background and font tokens.
- Includes a dark-mode media query that swaps CSS variables.
- Body uses explicit `font-family: Arial, Helvetica, sans-serif;`, which overrides theme token usage for body text.

### `next.config.ts`

- Uses `transpilePackages: ["three"]`.
- Helps ensure `three` package code is transpiled correctly in Next bundling contexts.

### `eslint.config.mjs`

- Uses Flat Config compatibility helper (`FlatCompat`).
- Extends `next/core-web-vitals` and `next/typescript` rule sets.

### `postcss.config.mjs`

- Enables Tailwind v4 PostCSS plugin: `@tailwindcss/postcss`.

### `tsconfig.json`

- `strict: true`, `noEmit: true`, `moduleResolution: "bundler"`.
- Includes Next type plugin and generated `.next` types.
- Defines path alias: `~/* -> ./src/*`.

## Notable Technical Behaviors

- The app currently has one route (`/`) and focuses entirely on rendering one VRM model.
- Model loading is asynchronous and resilient to load errors through console logging.
- `GLTFLoader` typing is bypassed with `@ts-expect-error` and `any` on the loaded glTF payload.
- No cleanup is implemented for unmount/reload in the VRM loading effect (can be improved later).
- No animation loop customization exists yet; camera interaction is delegated to `OrbitControls`.

## Quick Runbook

- Development: `pnpm dev`
- Production build: `pnpm build`
- Production serve: `pnpm start`
- Lint: `pnpm lint`
