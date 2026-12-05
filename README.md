# Shorts Factory v2 — CapCut Pro Editing Engine

Motor de edición automatizada de vídeos verticales (**1080×1920 @ 60 FPS**) construido sobre **Remotion 4** y **FFmpeg**.

## Arquitectura

- `src/types/timeline.ts` — Esquema Zod del timeline (`ShortProject`, `VideoClip`, `CameraKeyframe`, `WordToken`, `AudioConfig`, `OverlayBadge`).
- `src/engine/smart-editor.ts` — **Edición Inteligente**: evita repetir transiciones consecutivas, reserva `cameraShake`, `flashImpact`, `chromaticAberration` y `motionBlur` para momentos `high`/`peak`, mantiene momentos `calm` limpios, sincroniza SFX y posiciona subtítulos sin tapar la zona focal.
- `src/engine/audio-mixer.ts` — **Edición de Audio**: fade-in/out y *ducking* automático de música cuando hay narración.
- `src/engine/ffmpeg-pipeline.ts` — **Integración FFmpeg**: `ffprobe`, normalización `loudnorm` (-14 LUFS) y generación de SFX/clips procedurales para pruebas.
- `src/effects/` — `CameraRig`, `ImpactEffects`, `CustomTransitions` (`whip-pan`, `zoom-burst`, `flash`, `glitch`, `slide`, `wipe`, `fade`), `CapCutCaptions` (palabra por palabra con `@remotion/captions` + `@remotion/google-fonts`), `OverlayElements` (`@remotion/shapes`).

## Comandos

```bash
npm run typecheck      # Verificación TypeScript
npm test               # Tests unitarios
npm run render:test    # Genera assets de prueba y renderiza out/test-short.mp4
npm run studio         # Abre Remotion Studio
```
