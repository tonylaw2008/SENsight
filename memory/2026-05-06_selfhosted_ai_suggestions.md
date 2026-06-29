# Memory: Self-Hosted AI Suggestions (May 2026)

Date: 2026-05-06

## Recommended Models

| Model Tier | Recommendation | Pros | Cons |
| :--- | :--- | :--- | :--- |
| **Enterprise** | **DeepSeek V3.2 (685B MoE)** | Top-tier reasoning, coding, and agentic capabilities. MIT license. | Massive hardware requirement (multiple H100/H200). |
| **Mid-Range** | **Llama 4 (400B MoE)** | Meta's latest, 10M token context, highly versatile. | Large footprint; requires high-end VRAM. |
| **Consumer Balanced** | **Qwen 3.5 (72B or 27B)** | Excellent efficiency, multilingual, Apache 2.0 license. | 72B still needs ~48GB+ VRAM for good quantization. |
| **Lightweight** | **Gemma 4 (26B MoE)** | Very fast (85+ t/s), low latency, great for real-time. | Lower intelligence ceiling than larger models. |

## Machine Specifications

| Tier | GPU Recommendation | CPU / RAM | Target Performance |
| :--- | :--- | :--- | :--- |
| **Enterprise** | 8x NVIDIA H200 (1.1TB VRAM) | Dual EPYC 9004, 2TB DDR5 | Full 600B+ models at high speed. |
| **Workstation** | 2x - 4x NVIDIA RTX 6000 Ada | Threadripper, 256GB RAM | Llama 4 (400B) quantized or Qwen 3.5 (110B). |
| **High-End Consumer** | 1x NVIDIA RTX 4090 (24GB VRAM) | i9-14900K / Ryzen 9, 64GB RAM | Qwen 3.5 (27B) or Gemma 4 (26B) at high speed. |
| **Entry-Level** | 1x NVIDIA RTX 3060 (12GB VRAM) | i5 / Ryzen 5, 32GB RAM | Small models (4B - 9B) for basic tasks. |

## Pros & Cons of Self-Hosting

### Pros
- **Data Privacy:** Full control over sensitive data (e.g., student records).
- **Cost at Scale:** Cheaper than high-volume API calls in the long run.
- **Customization:** Ability to fine-tune or use specific system prompts without censorship/limitations.
- **Offline/Air-gapped:** Can run without internet access.

### Cons
- **Upfront Cost:** Significant initial investment in hardware.
- **Maintenance:** Requires technical expertise to manage drivers, updates, and optimization.
- **Power Consumption:** High-end GPUs consume significant electricity.
- **Obsolescence:** Hardware and models evolve rapidly.
