# Command Center concept draft

This route is an isolated product-direction draft. It is intentionally separate from the current live Excelsior interface.

- Current live experience: `/` (`src/app/page.tsx`)
- Concept draft: `/command-center` (`src/app/command-center/page.tsx`)
- Draft UI implementation: `src/components/CommandCenter.tsx`

The draft explores a dashboard-first experience based on frequently logged data. Clara remains available as a secondary drawer rather than the primary interface. The body trend belongs on Dashboard, while the complete Training, Body, Eagles Peak, Climbing, History, Settings, and logging workflows remain available.

## Implementation rule

The live Excelsior implementation is the behavioral source of truth. Reuse its components and data semantics directly wherever possible. New draft layouts may reorganize those capabilities, but they should not simplify away established behavior—for example, body charts retain the calendar-based seven-day rolling average, individual observations, long-range aggregation, gap markers, and detailed tooltips.

For draft QA only, `/command-center?previewModules=all` reveals Nutrition and Recovery without changing the user's saved module preferences.

Do not replace the live route or deploy this direction without an explicit decision. Continue iterating here, then selectively migrate approved pieces into the live experience.
