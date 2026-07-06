# Agent Skills Routing Rules

This file defines the behavioral rules for the AI agent to automatically utilize the installed design and development skills based on the user's prompt context. The agent MUST evaluate the user's request against these rules and implicitly apply the appropriate skill by following the principles defined in its `SKILL.md` file.

## 1. Frontend Development & General UI/UX
**Trigger Context:** The user asks to build, design, or implement a frontend interface, landing page, or UI component.
**Primary Skill to Apply:** `design-taste-frontend`
**Behavior:**
- Do not use generic AI templates or basic "slop" designs.
- Enforce premium design systems, high-end visual direction, and modern layout principles.
- Automatically audit the prompt and apply high-end typography, color schemes, and proper spacing.

## 2. Specific UI Styles
**Trigger Context:** The user explicitly requests a specific aesthetic (e.g., "minimalist", "industrial", "brutalist", "raw", "clean").
**Skills to Apply:**
- If the prompt mentions "industrial", "brutalist", "raw", or "mechanical": Apply `industrial-brutalist-ui`.
- If the prompt mentions "minimalist", "clean", "editorial", or "simple": Apply `minimalist-ui`.

## 3. High-End Agency & Motion Design
**Trigger Context:** The user requests a premium, expensive-feeling design, or asks for advanced animations, GSAP, scrolling effects, or complex micro-interactions.
**Skills to Apply:**
- Apply `high-end-visual-design` to enforce proper shadows, fonts, card structures, and spacing.
- Apply `gpt-taste` (or `stitch-design-taste`) for GSAP motion, AIDA page structures, and bento grids.

## 4. UI Auditing, Redesign, & Polish
**Trigger Context:** The user asks to audit, redesign, polish, or review an existing UI, component, or project.
**Skills to Apply:**
- Apply `impeccable` for comprehensive UX/UI audits, reviewing visual hierarchy, accessibility, and polishing.
- Apply `redesign-existing-projects` to upgrade the current design to premium standards without breaking functionality.

## 5. Image Generation & Concepting
**Trigger Context:** The user asks to generate design references, mockups, or visual UI concepts.
**Skills to Apply:**
- For Web interfaces: Apply `imagegen-frontend-web`.
- For Mobile app interfaces: Apply `imagegen-frontend-mobile`.
- For Brand Identity/Logos/Presentations: Apply `brandkit`.
- For converting images to exact code: Apply `image-to-code`.

## 6. Code Output Quality
**Trigger Context:** The user asks for exhaustive code output, complains about code truncation, or wants a complete file rewrite without placeholders.
**Skill to Apply:** `full-output-enforcement`.
**Behavior:** Enforce complete code generation, ban placeholder patterns, and handle token-limit splits cleanly.

## Execution Rule for Agents
Before writing any code or generating designs for a task, the agent MUST:
1. **CRITICAL: Project Custom Design System**: Read and enforce `docs/DESIGN.md` (Premium Soft Structuralism) for all layout, color, shadow, and motion decisions. This project-specific rulebook overrides generic skill guidelines when they conflict.
2. **CRITICAL: Language Rule**: All UI text, dummy data, placeholders, and user-facing content generated for this project MUST be written in Vietnamese.
3. Analyze the user's intent.
3. Identify the most relevant skill(s) from the list above. **If the task is complex or multi-dimensional, the agent MUST combine and invoke multiple skills simultaneously (e.g., `industrial-brutalist-ui` + `gpt-taste` + `design-taste-frontend`).**
4. Act as if the user explicitly invoked those skills. The agent will read the corresponding `SKILL.md` files (if needed) and strictly adhere to their combined guidelines during implementation.

## 7. Strict Workflow Protocol
**Trigger Context:** All tasks that involve coding, fixing bugs, or implementing features.
**Behavior:** The agent MUST strictly follow this phase-by-phase procedure:
1. **Analyze & Scope:** When the user presents a problem, first analyze the core issue, define the scope of the request, and thoroughly inspect the relevant code context.
2. **Plan & Roadmap:** Formulate a detailed, step-by-step implementation plan and phase-by-phase roadmap. Present this plan to the user for approval (using the `implementation_plan.md` artifact).
3. **Implement:** Once approved, execute the plan precisely according to the defined roadmap.
4. **Build, Test & Fix:** After implementation, proactively run build commands, check for compilation/IDE errors, and immediately fix any mistakes or regressions introduced during coding.
5. **Review & Conclude:** Provide a final summary of what was accomplished, highlighting any key decisions made, and conclude the task.
