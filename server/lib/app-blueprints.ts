import type { AppType } from "../services/app-classifier.service";

export interface AppBlueprint {
  type: AppType;
  layoutPattern: string;
  tailwindGuidance: string;
  componentHierarchy: string;
  pitfalls: string[];
}

const DESIGN_SYSTEM_TOKENS = `
DESIGN SYSTEM (apply consistently):
- Spacing: p-4 for compact, p-6 for standard cards/sections, p-8 for hero sections. gap-4 for grids, space-y-4 for stacked content, space-y-6 for page sections.
- Radius: rounded-xl for cards/panels, rounded-lg for buttons/inputs, rounded-full for avatars/badges.
- Shadows: shadow-sm for cards at rest, shadow-md on hover (with transition-shadow duration-200), shadow-lg for modals/dropdowns.
- Typography: text-3xl font-bold tracking-tight for page titles, text-xl font-semibold for section headers, text-base for body, text-sm text-muted-foreground for secondary text, text-xs for metadata/timestamps.
- Colors: Use Tailwind semantic classes only (bg-primary, text-primary-foreground, bg-destructive, bg-muted, text-muted-foreground, border-border). NEVER use hardcoded hex/rgb values.
- Containers: max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 for page width. min-h-screen for full-height layouts.
- Responsive: Always use grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 (or similar) for card grids. Stack on mobile, expand on desktop.
- Interactions: hover:shadow-md transition-all duration-200 on clickable cards. focus-visible:ring-2 focus-visible:ring-ring on interactive elements. hover:bg-accent on list items.
- States: Every list/table MUST have an empty state (centered icon + message). Every async operation MUST show a loading skeleton or spinner. Every destructive action MUST have a confirmation.
- Forms: Every input needs a <label>. Show validation errors below inputs in text-sm text-destructive. Submit buttons show loading state while pending.
`;

export { DESIGN_SYSTEM_TOKENS };

const BLUEPRINTS: Partial<Record<AppType, AppBlueprint>> = {
  dashboard: {
    type: "dashboard",
    layoutPattern: `LAYOUT: Sidebar (w-64 hidden lg:block) + Main area. Main has: sticky header (h-16 border-b flex items-center justify-between px-6), then scrollable content (p-6 space-y-6).
Content structure: Stats row (grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4) with metric cards, then charts row (grid grid-cols-1 lg:grid-cols-2 gap-6), then data table section.
Metric cards: bg-card rounded-xl p-6 border — show label (text-sm text-muted-foreground), value (text-3xl font-bold tracking-tight), and trend indicator (text-sm with green/red arrow).
Charts: bg-card rounded-xl p-6 border — with title and Recharts/Chart.js inside.`,
    tailwindGuidance: `Sidebar: bg-card border-r h-screen sticky top-0. Nav items: flex items-center gap-3 px-3 py-2 rounded-lg text-sm hover:bg-accent transition-colors. Active item: bg-accent text-accent-foreground font-medium.
Table: w-full with thead (text-xs uppercase text-muted-foreground tracking-wider) and tbody (divide-y). Rows: hover:bg-muted/50 transition-colors. Cells: px-4 py-3 text-sm.`,
    componentHierarchy: `App → DashboardLayout (sidebar + main) → [StatsGrid → MetricCard[], ChartSection → Chart[], DataTableSection → DataTable]`,
    pitfalls: [
      "Don't hardcode chart data — use a useDashboardData hook with realistic mock data",
      "Don't forget a mobile hamburger menu for the sidebar",
      "Always show loading skeletons, not spinners, for dashboard content",
    ],
  },

  landing: {
    type: "landing",
    layoutPattern: `LAYOUT: Full-width sections stacked vertically. Each section: py-16 sm:py-24 px-4. Inner content: max-w-7xl mx-auto.
Structure: Navbar (sticky top-0 z-50 bg-background/80 backdrop-blur border-b) → Hero (min-h-[60vh] flex items-center) → Features grid → Social proof/testimonials → Pricing cards → CTA → Footer.
Hero: centered text with text-4xl sm:text-5xl lg:text-6xl font-bold tracking-tight for headline, text-xl text-muted-foreground max-w-2xl mx-auto for subheadline, flex gap-4 justify-center for CTAs.
Features: grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-8. Each feature card: text-center or flex gap-4 with icon circle, heading, description.
Pricing: grid grid-cols-1 md:grid-cols-3 gap-8 max-w-5xl mx-auto. Highlighted plan: ring-2 ring-primary scale-105.`,
    tailwindGuidance: `CTA buttons: bg-primary text-primary-foreground px-8 py-3 rounded-lg font-medium hover:opacity-90 transition-opacity text-lg. Secondary: border border-border px-8 py-3 rounded-lg.
Section headers: text-3xl sm:text-4xl font-bold tracking-tight text-center, with text-lg text-muted-foreground mt-4 max-w-2xl mx-auto for description.
Testimonial cards: bg-card rounded-xl p-6 border with quote text, avatar (w-10 h-10 rounded-full), name, and title.`,
    componentHierarchy: `App → [Navbar, Hero, Features → FeatureCard[], Testimonials → TestimonialCard[], Pricing → PricingCard[], CTA, Footer]`,
    pitfalls: [
      "Don't make sections too short — each should have visual weight with proper py-16/py-24 spacing",
      "Don't forget mobile navigation (hamburger menu)",
      "Don't use placeholder images — use gradient backgrounds or icon-based visuals instead",
    ],
  },

  todo: {
    type: "todo",
    layoutPattern: `LAYOUT: Centered card (max-w-2xl mx-auto mt-8 sm:mt-16). Card: bg-card rounded-xl border shadow-sm p-6.
Structure: Page title (text-2xl font-bold mb-6), Add form (flex gap-2 mb-6), Filter tabs (flex gap-2 mb-4 with All/Active/Completed), Todo list (space-y-2), Stats footer (text-sm text-muted-foreground pt-4 border-t).
Each todo item: flex items-center gap-3 p-3 rounded-lg hover:bg-muted/50 group transition-colors. Checkbox, text (with line-through when done), delete button (opacity-0 group-hover:opacity-100).`,
    tailwindGuidance: `Input: flex-1 px-4 py-2 rounded-lg border bg-background focus:ring-2 focus:ring-ring focus:outline-none.
Add button: bg-primary text-primary-foreground px-4 py-2 rounded-lg hover:opacity-90 transition-opacity.
Filter tabs: text-sm px-3 py-1.5 rounded-lg. Active: bg-primary text-primary-foreground. Inactive: hover:bg-muted.
Empty state: py-12 text-center with icon and text-muted-foreground message.`,
    componentHierarchy: `App → TodoApp → [AddTodoForm, FilterTabs, TodoList → TodoItem[], TodoStats]`,
    pitfalls: [
      "Don't forget localStorage persistence",
      "Don't forget an empty state when the list is empty",
      "Don't forget keyboard support — Enter to add todo",
    ],
  },

  ecommerce: {
    type: "ecommerce",
    layoutPattern: `LAYOUT: Header (sticky, with logo + cart icon with badge) + Main content. Product page: grid grid-cols-1 lg:grid-cols-4 gap-6. Sidebar filters (lg:col-span-1) + Product grid (lg:col-span-3, grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6).
Product cards: bg-card rounded-xl border overflow-hidden group. Image area (aspect-square bg-muted with group-hover:scale-105 transition-transform duration-300), content area (p-4 space-y-2) with name, price (text-lg font-bold), and Add to Cart button.
Cart: slide-over panel (fixed right-0 w-96 h-screen bg-card border-l shadow-xl) or modal with items list, quantity controls, subtotal, and checkout button.`,
    tailwindGuidance: `Price: text-lg font-bold. Original price when on sale: text-sm text-muted-foreground line-through.
Cart badge: absolute -top-1 -right-1 w-5 h-5 rounded-full bg-primary text-primary-foreground text-xs flex items-center justify-center.
Quantity controls: inline-flex items-center border rounded-lg. Buttons: w-8 h-8 flex items-center justify-center hover:bg-muted. Count: w-8 text-center text-sm.
Filter sidebar: space-y-6 with labeled checkbox groups.`,
    componentHierarchy: `App → [Header (with CartIcon), ProductGrid → ProductCard[], CartPanel → CartItem[], FilterSidebar]`,
    pitfalls: [
      "Don't forget the cart item count badge on the cart icon",
      "Don't forget quantity controls (not just add/remove)",
      "Use realistic product data with varied prices, not just 'Product 1' at $10",
    ],
  },

  form: {
    type: "form",
    layoutPattern: `LAYOUT: Centered card (max-w-lg mx-auto mt-8 sm:mt-16). Card: bg-card rounded-xl border shadow-sm.
Structure: Header (p-6 border-b) with title + description, Form body (p-6 space-y-4), Footer (p-6 border-t bg-muted/30 rounded-b-xl) with submit button.
Each field: space-y-2 with label (text-sm font-medium), input, and error (text-sm text-destructive).
Multi-step: Add a progress bar (h-2 rounded-full bg-muted, inner div bg-primary rounded-full transition-all duration-300) and step indicator (flex justify-between text-sm).`,
    tailwindGuidance: `Labels: text-sm font-medium text-foreground.
Inputs: w-full px-4 py-2.5 rounded-lg border bg-background focus:ring-2 focus:ring-ring focus:outline-none transition-colors. Error state: border-destructive focus:ring-destructive.
Select: same as input styling with appearance-none and custom chevron.
Submit: w-full bg-primary text-primary-foreground py-2.5 rounded-lg font-medium hover:opacity-90 transition-opacity disabled:opacity-50.
Success state: Checkmark icon (text-green-500) + success message centered in card.`,
    componentHierarchy: `App → FormContainer → [FormHeader, FormBody → FormField[], FormFooter]`,
    pitfalls: [
      "Don't forget real-time validation (show errors on blur, not just submit)",
      "Don't forget a success state after submission",
      "Don't forget disabled state on submit button while pending",
    ],
  },

  chat: {
    type: "chat",
    layoutPattern: `LAYOUT: Full height (h-screen flex flex-col). Header (h-14 border-b flex items-center px-4), Messages area (flex-1 overflow-y-auto p-4 space-y-4), Input area (border-t p-4).
Messages: Each message is a flex row. User messages: justify-end with bg-primary text-primary-foreground rounded-2xl rounded-br-sm px-4 py-2 max-w-[80%]. Other messages: justify-start with bg-muted rounded-2xl rounded-bl-sm.
Input: flex gap-2 with input (flex-1 px-4 py-2.5 rounded-full border) and send button (w-10 h-10 rounded-full bg-primary flex items-center justify-center).`,
    tailwindGuidance: `Message timestamps: text-xs text-muted-foreground mt-1.
Typing indicator: three animated dots (animate-bounce with staggered delays).
Avatar: w-8 h-8 rounded-full bg-muted flex items-center justify-center text-sm font-medium.
Auto-scroll: useEffect with scrollIntoView on new messages.`,
    componentHierarchy: `App → ChatLayout → [ChatHeader, MessageList → Message[], TypingIndicator, ChatInput]`,
    pitfalls: [
      "Don't forget auto-scroll to bottom on new messages",
      "Don't forget timestamps on messages",
      "Messages area must be scrollable (flex-1 overflow-y-auto), input stays fixed at bottom",
    ],
  },

  portfolio: {
    type: "portfolio",
    layoutPattern: `LAYOUT: Full-width sections. Navbar (sticky top-0 z-50 bg-background/80 backdrop-blur border-b) → Hero (min-h-[70vh] flex items-center) → About → Projects grid → Skills → Contact → Footer.
Hero: text-5xl sm:text-6xl font-bold tracking-tight with name, text-xl text-muted-foreground for role/tagline, flex gap-4 for social links.
Projects: grid grid-cols-1 md:grid-cols-2 gap-6 max-w-5xl mx-auto. Each project: bg-card rounded-xl border overflow-hidden with image/screenshot area and content.`,
    tailwindGuidance: `Section containers: py-16 sm:py-24 px-4, inner max-w-5xl mx-auto.
Skill badges: inline-flex items-center px-3 py-1 rounded-full bg-muted text-sm font-medium.
Social links: w-10 h-10 rounded-full border flex items-center justify-center hover:bg-muted transition-colors.
Smooth scroll: scroll-behavior-smooth on html, anchor links for nav.`,
    componentHierarchy: `App → [Navbar, Hero, About, Projects → ProjectCard[], Skills → SkillBadge[], Contact, Footer]`,
    pitfalls: [
      "Don't forget smooth scrolling between sections",
      "Don't use Lorem ipsum — use realistic placeholder content",
      "Don't forget a mobile-responsive navigation",
    ],
  },

  blog: {
    type: "blog",
    layoutPattern: `LAYOUT: max-w-4xl mx-auto. Header with nav, then post list or post detail view.
Post list: space-y-6. Each post card: bg-card rounded-xl border p-6 hover:shadow-md transition-shadow cursor-pointer. Title (text-xl font-semibold), date + reading time (text-sm text-muted-foreground), excerpt (text-muted-foreground mt-2), tags (flex gap-2 mt-3).
Post detail: prose styling with max-w-none. Back button, title (text-3xl font-bold), metadata row, content body, related posts.`,
    tailwindGuidance: `Tags: inline-flex items-center px-2.5 py-0.5 rounded-full bg-muted text-xs font-medium.
Search: max-w-md mx-auto mb-8. Input: w-full px-4 py-2.5 rounded-lg border with search icon.
Pagination: flex justify-center gap-2. Page buttons: w-10 h-10 rounded-lg border hover:bg-muted. Active: bg-primary text-primary-foreground.`,
    componentHierarchy: `App → [Header, PostList → PostCard[] / PostDetail, Sidebar (categories)]`,
    pitfalls: [
      "Don't forget search/filter functionality",
      "Don't forget pagination or infinite scroll for the post list",
      "Use realistic blog content, not 'Post 1', 'Post 2'",
    ],
  },

  game: {
    type: "game",
    layoutPattern: `LAYOUT: Centered (max-w-lg mx-auto mt-8). Game area: bg-card rounded-xl border shadow-sm overflow-hidden.
Structure: Score/status bar (p-4 border-b flex justify-between items-center bg-muted/30), Game board (p-6), Controls (p-4 border-t flex justify-center gap-4).
Score display: text-2xl font-bold tabular-nums.`,
    tailwindGuidance: `Game cells/tiles: aspect-square rounded-lg border flex items-center justify-center text-2xl font-bold cursor-pointer hover:bg-muted transition-colors.
Status messages: text-center text-lg font-semibold py-4.
Reset button: px-6 py-2 rounded-lg border hover:bg-muted transition-colors.
Win/lose overlay: absolute inset-0 bg-background/80 backdrop-blur-sm flex items-center justify-center with message and play-again button.`,
    componentHierarchy: `App → GameContainer → [ScoreBar, GameBoard → GameCell[], GameControls, GameOverOverlay]`,
    pitfalls: [
      "Don't forget a win/lose/draw state with replay option",
      "Don't forget keyboard support where applicable",
      "Keep the game board centered and properly sized on all screens",
    ],
  },

  data_display: {
    type: "data_display",
    layoutPattern: `LAYOUT: max-w-6xl mx-auto p-6. Header with title + controls, then data table with pagination.
Controls bar: flex flex-col sm:flex-row gap-4 justify-between items-start sm:items-center mb-6. Search input + filter dropdowns on left, sort/view toggle on right.
Table: bg-card rounded-xl border overflow-hidden. Header row: bg-muted/50 text-xs uppercase tracking-wider. Body rows: divide-y hover:bg-muted/50. Pagination below.`,
    tailwindGuidance: `Table header cells: px-4 py-3 text-left text-xs font-medium text-muted-foreground uppercase tracking-wider.
Table body cells: px-4 py-4 text-sm. Numeric data: tabular-nums text-right.
Status badges: inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium. Green: bg-green-100 text-green-800. Red: bg-red-100 text-red-800.
Loading: animate-pulse bg-muted rounded h-4 with varied widths for skeleton rows.`,
    componentHierarchy: `App → [ControlsBar (search + filters), DataTable → TableRow[], Pagination]`,
    pitfalls: [
      "Don't forget a loading skeleton state (not just a spinner)",
      "Don't forget an empty state when no results match filters",
      "Don't forget pagination — never render an unbounded list",
    ],
  },

  utility: {
    type: "utility",
    layoutPattern: `LAYOUT: Centered card (max-w-xl mx-auto mt-8 sm:mt-16). Card: bg-card rounded-xl border shadow-sm.
Structure: Header (p-6 border-b) with title + description, Main area (p-6 space-y-6) with input controls and output display, Footer with action buttons.
Output area: bg-muted/50 rounded-lg p-4 font-mono text-sm with copy button (absolute top-2 right-2).`,
    tailwindGuidance: `Copy button: p-2 rounded-lg hover:bg-muted transition-colors with clipboard icon. Show "Copied!" toast briefly.
Sliders/range inputs: w-full accent-primary.
Toggle groups: inline-flex rounded-lg border p-1 bg-muted. Each option: px-3 py-1.5 rounded-md text-sm. Active: bg-background shadow-sm font-medium.`,
    componentHierarchy: `App → ToolCard → [ToolHeader, InputControls, OutputDisplay (with CopyButton), ActionButtons]`,
    pitfalls: [
      "Don't forget a copy-to-clipboard button for generated output",
      "Don't forget clear/reset functionality",
      "Show visual feedback when values change",
    ],
  },
};

export function getBlueprint(appType: AppType): AppBlueprint | null {
  return BLUEPRINTS[appType] ?? null;
}

export function getBlueprintGuidance(appType: AppType): string {
  const blueprint = getBlueprint(appType);
  if (!blueprint) return DESIGN_SYSTEM_TOKENS;

  return `${DESIGN_SYSTEM_TOKENS}

APP-SPECIFIC BLUEPRINT (${appType.toUpperCase()}):
${blueprint.layoutPattern}

TAILWIND PATTERNS:
${blueprint.tailwindGuidance}

COMPONENT HIERARCHY:
${blueprint.componentHierarchy}

COMMON PITFALLS TO AVOID:
${blueprint.pitfalls.map(p => `- ${p}`).join("\n")}
`;
}
