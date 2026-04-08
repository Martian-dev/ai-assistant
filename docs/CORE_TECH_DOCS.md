# Core Technology Docs Index

This file maps the major technologies and APIs used in this repository to official documentation.

## 1) Next.js (App Router)

- Docs home: https://nextjs.org/docs
- App Router overview: https://nextjs.org/docs/app
- Project structure (`app` directory): https://nextjs.org/docs/app/getting-started/project-structure
- Root layout: https://nextjs.org/docs/app/api-reference/file-conventions/layout
- Metadata API: https://nextjs.org/docs/app/building-your-application/optimizing/metadata
- Client Components (`"use client"`): https://nextjs.org/docs/app/getting-started/server-and-client-components
- TypeScript in Next.js: https://nextjs.org/docs/app/api-reference/config/typescript
- Config reference (`next.config.ts`): https://nextjs.org/docs/app/api-reference/config/next-config-js
- Turbopack in dev: https://nextjs.org/docs/app/api-reference/turbopack

Used in:

- `src/app/layout.tsx`
- `src/app/page.tsx`
- `next.config.ts`
- `next-env.d.ts`

## 2) React

- Docs home: https://react.dev
- `useEffect`: https://react.dev/reference/react/useEffect
- `useRef`: https://react.dev/reference/react/useRef
- `useState`: https://react.dev/reference/react/useState
- `Suspense`: https://react.dev/reference/react/Suspense

Used in:

- `src/app/page.tsx`

## 3) Three.js

- Docs home: https://threejs.org/docs/
- Core scene graph (`Group`): https://threejs.org/docs/#api/en/objects/Group
- GLTFLoader docs: https://threejs.org/docs/#examples/en/loaders/GLTFLoader
- Three.js examples directory: https://github.com/mrdoob/three.js/tree/dev/examples/jsm

Used in:

- `src/app/page.tsx`
- `next.config.ts` (transpiling package)

## 4) React Three Fiber

- Docs home: https://docs.pmnd.rs/react-three-fiber
- Canvas API: https://docs.pmnd.rs/react-three-fiber/api/canvas
- Objects and JSX model: https://docs.pmnd.rs/react-three-fiber/getting-started/your-first-scene

Used in:

- `src/app/page.tsx`

## 5) Drei

- Docs home: https://docs.pmnd.rs/drei/introduction
- OrbitControls helper: https://github.com/pmndrs/drei#controls

Used in:

- `src/app/page.tsx`

## 6) VRM (`@pixiv/three-vrm`)

- Package: https://www.npmjs.com/package/@pixiv/three-vrm
- Project repository: https://github.com/pixiv/three-vrm
- Loading VRM with GLTFLoader plugin pattern: https://github.com/pixiv/three-vrm/tree/release/packages/three-vrm

Used in:

- `src/app/page.tsx`

## 7) Tailwind CSS v4 + PostCSS

- Tailwind docs home: https://tailwindcss.com/docs
- Tailwind installation (framework + PostCSS): https://tailwindcss.com/docs/installation/framework-guides/nextjs
- Tailwind v4 theme variables and CSS-first config: https://tailwindcss.com/docs/theme
- PostCSS docs: https://postcss.org/

Used in:

- `src/app/globals.css`
- `postcss.config.mjs`

## 8) TypeScript

- TS docs home: https://www.typescriptlang.org/docs/
- TSConfig reference: https://www.typescriptlang.org/tsconfig
- `paths` compiler option: https://www.typescriptlang.org/tsconfig#paths

Used in:

- `tsconfig.json`
- All `.ts` and `.tsx` files

## 9) ESLint + Next.js linting presets

- ESLint docs home: https://eslint.org/docs/latest/
- Flat config migration/context: https://eslint.org/docs/latest/use/configure/migration-guide
- Next.js ESLint integration: https://nextjs.org/docs/app/api-reference/config/eslint

Used in:

- `eslint.config.mjs`
- `package.json` (`pnpm lint`)

## 10) Package Manager and Scripts

- pnpm docs: https://pnpm.io/
- npm scripts reference: https://docs.npmjs.com/cli/v10/using-npm/scripts

Used in:

- `package.json`
