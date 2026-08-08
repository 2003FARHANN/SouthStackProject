SouthStack Finetune V3

Focus: reduce perceived and repeat model-load slowness without changing the core architecture.

Changes:
- Warm preload of WebLLM module during idle time after boot.
- Model preflight caching for 10 minutes to avoid repeated checks.
- Preflight moved off the critical load path so model initialization starts immediately.
- Server-side preflight probe timeout reduced from 5000ms to 2500ms.

Impact:
- First load still depends on downloading model weights and GPU shader compilation.
- Button-to-progress latency is reduced.
- Repeat loads, retries, and second interactions feel faster.
