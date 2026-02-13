import { db } from "./db";
import { promptTemplates, designPresets, componentEntries } from "@shared/schema";
import { randomUUID } from "crypto";
import { sql } from "drizzle-orm";
import { logger } from "./lib/logger";

export async function seedFeatureData() {
  if (!db) return;

  const [{ count: templateCount }] = await db.select({ count: sql<number>`count(*)` }).from(promptTemplates);
  if (Number(templateCount) === 0) {
    const now = Date.now();
    await db.insert(promptTemplates).values([
      {
        id: randomUUID(),
        name: "Todo App",
        description: "Build a task manager with add, complete, and delete",
        category: "productivity",
        prompt: "Build a fully functional task management application. Users should be able to add new tasks with titles and optional descriptions, mark tasks as complete or incomplete, and delete tasks they no longer need. Include filtering by status (all, active, completed) and a count of remaining tasks.",
        tags: ["tasks", "crud", "productivity", "beginner"],
        difficulty: "beginner",
        designHints: { style: "clean" },
        icon: "list-todo",
        usageCount: 0,
        createdAt: now,
      },
      {
        id: randomUUID(),
        name: "Calculator",
        description: "Build a calculator with basic arithmetic",
        category: "utility",
        prompt: "Build a calculator application that supports basic arithmetic operations: addition, subtraction, multiplication, and division. Include a clean display showing the current input and result, a clear button, and support for decimal numbers. Handle edge cases like division by zero gracefully.",
        tags: ["math", "utility", "interactive", "beginner"],
        difficulty: "beginner",
        designHints: { style: "minimal" },
        icon: "calculator",
        usageCount: 0,
        createdAt: now,
      },
      {
        id: randomUUID(),
        name: "Weather Dashboard",
        description: "Build a weather info display",
        category: "dashboard",
        prompt: "Build a weather dashboard that displays current weather conditions including temperature, humidity, wind speed, and weather description. Include a search bar for looking up weather by city name, a 5-day forecast section, and visually appealing weather icons that match the current conditions.",
        tags: ["weather", "api", "dashboard", "data-display"],
        difficulty: "beginner",
        designHints: { palette: "cool", style: "modern" },
        icon: "cloud-sun",
        usageCount: 0,
        createdAt: now,
      },
      {
        id: randomUUID(),
        name: "Recipe Book",
        description: "Build a recipe collection app",
        category: "productivity",
        prompt: "Build a recipe collection application where users can browse, add, and organize their favorite recipes. Each recipe should include a title, ingredients list, step-by-step instructions, cooking time, and difficulty level. Include category filtering and a search feature to find recipes quickly.",
        tags: ["recipes", "cooking", "collection", "organizing"],
        difficulty: "beginner",
        designHints: { palette: "warm", style: "cozy" },
        icon: "utensils",
        usageCount: 0,
        createdAt: now,
      },
      {
        id: randomUUID(),
        name: "Quiz Game",
        description: "Build an interactive quiz game",
        category: "game",
        prompt: "Build an interactive quiz game with multiple-choice questions across different categories. Include a scoring system, a timer for each question, immediate feedback on answers, and a final results screen showing the score and correct answers. Support at least 10 questions per quiz round.",
        tags: ["quiz", "game", "interactive", "education"],
        difficulty: "beginner",
        designHints: { style: "playful" },
        icon: "brain",
        usageCount: 0,
        createdAt: now,
      },
      {
        id: randomUUID(),
        name: "E-Commerce Store",
        description: "Build a product catalog with cart and checkout",
        category: "ecommerce",
        prompt: "Build an e-commerce store with a product catalog featuring product cards with images, prices, and descriptions. Include a shopping cart with quantity controls, a checkout flow with form validation, and category-based product filtering. Add sorting options by price and name, and display a running cart total.",
        tags: ["ecommerce", "shopping", "cart", "products", "checkout"],
        difficulty: "intermediate",
        designHints: { palette: "warm", style: "modern" },
        icon: "shopping-cart",
        usageCount: 0,
        createdAt: now,
      },
      {
        id: randomUUID(),
        name: "Social Feed",
        description: "Build a social media feed with posts, likes, comments",
        category: "social",
        prompt: "Build a social media feed application where users can create text posts, like and unlike posts, and add comments. Include user avatars, timestamps, a character counter for new posts, and infinite scroll or pagination. Display like counts and comment counts on each post.",
        tags: ["social", "feed", "posts", "likes", "comments"],
        difficulty: "intermediate",
        designHints: { style: "modern" },
        icon: "users",
        usageCount: 0,
        createdAt: now,
      },
      {
        id: randomUUID(),
        name: "Project Dashboard",
        description: "Build a project management dashboard with kanban",
        category: "dashboard",
        prompt: "Build a project management dashboard with a kanban board featuring draggable task cards across columns (To Do, In Progress, Done). Include task creation with titles and descriptions, assignee selection, priority labels, and a project overview panel showing completion statistics and team member activity.",
        tags: ["kanban", "project-management", "dashboard", "tasks", "drag-drop"],
        difficulty: "intermediate",
        designHints: { palette: "cool", style: "professional" },
        icon: "layout-dashboard",
        usageCount: 0,
        createdAt: now,
      },
      {
        id: randomUUID(),
        name: "Blog Platform",
        description: "Build a blog with posts, categories, and search",
        category: "landing",
        prompt: "Build a blog platform with a clean article listing, individual post pages with rich content, category tags for filtering, and a full-text search bar. Include a featured post section on the homepage, reading time estimates, and a responsive layout that works well on mobile and desktop.",
        tags: ["blog", "articles", "categories", "search", "content"],
        difficulty: "intermediate",
        designHints: { style: "editorial" },
        icon: "newspaper",
        usageCount: 0,
        createdAt: now,
      },
      {
        id: randomUUID(),
        name: "Portfolio Site",
        description: "Build a personal portfolio with projects gallery",
        category: "portfolio",
        prompt: "Build a personal portfolio website showcasing projects in a visually appealing gallery grid. Include an about section with bio and skills, a project detail view with descriptions and tech stack used, a contact form, and smooth scroll navigation between sections. Make it fully responsive.",
        tags: ["portfolio", "gallery", "personal", "projects", "contact"],
        difficulty: "intermediate",
        designHints: { style: "creative" },
        icon: "briefcase",
        usageCount: 0,
        createdAt: now,
      },
      {
        id: randomUUID(),
        name: "SaaS Landing Page",
        description: "Build a SaaS landing page with pricing tiers, testimonials, and CTA",
        category: "landing",
        prompt: "Build a professional SaaS landing page with a compelling hero section, a features grid highlighting key product benefits, a pricing table with three tiers (Free, Pro, Enterprise), customer testimonials with ratings, and prominent call-to-action buttons. Include a FAQ accordion section and a newsletter signup form.",
        tags: ["saas", "landing", "pricing", "testimonials", "cta", "marketing"],
        difficulty: "advanced",
        designHints: { palette: "professional", style: "modern", font: "sans-serif" },
        icon: "rocket",
        usageCount: 0,
        createdAt: now,
      },
      {
        id: randomUUID(),
        name: "Real-time Chat",
        description: "Build a chat app with rooms, typing indicators, message history",
        category: "social",
        prompt: "Build a real-time chat application with multiple chat rooms, a user presence indicator showing who is online, typing indicators when someone is composing a message, and scrollable message history. Include message timestamps, user avatars, and the ability to create new chat rooms with custom names.",
        tags: ["chat", "realtime", "messaging", "rooms", "websocket"],
        difficulty: "advanced",
        designHints: { style: "modern" },
        icon: "message-circle",
        usageCount: 0,
        createdAt: now,
      },
      {
        id: randomUUID(),
        name: "Analytics Dashboard",
        description: "Build a data analytics dashboard with charts, filters, and export",
        category: "dashboard",
        prompt: "Build a comprehensive data analytics dashboard with interactive charts (line, bar, pie), date range filters, key metric cards showing totals and trends, and a data export feature to CSV. Include a sidebar for navigation between different report views and responsive chart layouts that adapt to screen size.",
        tags: ["analytics", "charts", "data", "dashboard", "export", "filters"],
        difficulty: "advanced",
        designHints: { palette: "cool", style: "professional" },
        icon: "bar-chart-3",
        usageCount: 0,
        createdAt: now,
      },
      {
        id: randomUUID(),
        name: "Marketplace",
        description: "Build a multi-vendor marketplace with seller profiles",
        category: "ecommerce",
        prompt: "Build a multi-vendor marketplace where sellers can create profiles and list products. Include product search with filters (category, price range, rating), seller profile pages with reviews, a product detail view with image gallery, and a shopping cart that supports items from multiple vendors with separate checkout flows.",
        tags: ["marketplace", "multi-vendor", "sellers", "products", "reviews"],
        difficulty: "advanced",
        designHints: { palette: "warm", style: "modern" },
        icon: "store",
        usageCount: 0,
        createdAt: now,
      },
      {
        id: randomUUID(),
        name: "Fitness Tracker",
        description: "Build a workout tracker with exercise logs and progress charts",
        category: "productivity",
        prompt: "Build a fitness tracking application where users can log workouts with exercise type, sets, reps, and weight. Include a calendar view for workout history, progress charts showing strength gains over time, a library of exercises organized by muscle group, and weekly workout summary statistics with personal records.",
        tags: ["fitness", "workout", "tracker", "health", "charts", "progress"],
        difficulty: "advanced",
        designHints: { palette: "energetic", style: "bold" },
        icon: "activity",
        usageCount: 0,
        createdAt: now,
      },
    ]);
    logger.info("[seed] Inserted 15 prompt templates");
  }

  const [{ count: presetCount }] = await db.select({ count: sql<number>`count(*)` }).from(designPresets);
  if (Number(presetCount) === 0) {
    const now = Date.now();
    await db.insert(designPresets).values([
      {
        id: randomUUID(),
        name: "Ocean Breeze",
        description: "A calming blue and teal palette inspired by coastal waters, perfect for clean and minimal interfaces",
        category: "minimal",
        palette: { primary: "#0EA5E9", secondary: "#14B8A6", accent: "#06B6D4", background: "#F8FAFC", foreground: "#0F172A" },
        fontPairing: { heading: "Inter", body: "System UI" },
        style: "clean",
        borderRadius: "md",
        preview: "Light background with ocean blue accents and teal highlights",
        createdAt: now,
      },
      {
        id: randomUUID(),
        name: "Sunset Warm",
        description: "Warm orange and amber tones that evoke golden hour, ideal for modern and inviting designs",
        category: "modern",
        palette: { primary: "#F97316", secondary: "#F59E0B", accent: "#EF4444", background: "#FFFBEB", foreground: "#1C1917" },
        fontPairing: { heading: "Poppins", body: "Open Sans" },
        style: "warm",
        borderRadius: "lg",
        preview: "Cream background with vibrant orange primary and amber secondary accents",
        createdAt: now,
      },
      {
        id: randomUUID(),
        name: "Forest Deep",
        description: "Rich greens and emerald tones reminiscent of dense forests, suitable for corporate and trustworthy designs",
        category: "corporate",
        palette: { primary: "#059669", secondary: "#10B981", accent: "#34D399", background: "#F0FDF4", foreground: "#14532D" },
        fontPairing: { heading: "Merriweather", body: "Source Sans Pro" },
        style: "traditional",
        borderRadius: "sm",
        preview: "Soft green background with deep emerald primary and fresh green accents",
        createdAt: now,
      },
      {
        id: randomUUID(),
        name: "Midnight Purple",
        description: "Deep purples and violet shades for creative and expressive interfaces with a touch of mystery",
        category: "creative",
        palette: { primary: "#8B5CF6", secondary: "#A78BFA", accent: "#C084FC", background: "#FAF5FF", foreground: "#1E1B4B" },
        fontPairing: { heading: "Space Grotesk", body: "Inter" },
        style: "expressive",
        borderRadius: "lg",
        preview: "Light lavender background with rich purple primary and violet accent colors",
        createdAt: now,
      },
      {
        id: randomUUID(),
        name: "Rose Gold",
        description: "Soft pinks and rose tones for playful and elegant designs with a feminine touch",
        category: "playful",
        palette: { primary: "#EC4899", secondary: "#F472B6", accent: "#FB7185", background: "#FFF1F2", foreground: "#1C1917" },
        fontPairing: { heading: "Quicksand", body: "Nunito" },
        style: "soft",
        borderRadius: "xl",
        preview: "Blush pink background with rose primary and warm pink accent highlights",
        createdAt: now,
      },
      {
        id: randomUUID(),
        name: "Charcoal Slate",
        description: "Strong grays and slate tones for bold, high-contrast interfaces with a commanding presence",
        category: "bold",
        palette: { primary: "#475569", secondary: "#64748B", accent: "#94A3B8", background: "#F8FAFC", foreground: "#0F172A" },
        fontPairing: { heading: "Oswald", body: "Roboto" },
        style: "industrial",
        borderRadius: "sm",
        preview: "Clean white background with dark slate gray primary and muted steel accents",
        createdAt: now,
      },
      {
        id: randomUUID(),
        name: "Arctic Frost",
        description: "Cool cyans and sky blues for minimal, airy interfaces that feel light and spacious",
        category: "minimal",
        palette: { primary: "#06B6D4", secondary: "#0EA5E9", accent: "#38BDF8", background: "#F0F9FF", foreground: "#0C4A6E" },
        fontPairing: { heading: "Geist", body: "Geist Mono" },
        style: "airy",
        borderRadius: "md",
        preview: "Ice blue background with cyan primary and sky blue secondary accents",
        createdAt: now,
      },
      {
        id: randomUUID(),
        name: "Ember Glow",
        description: "Fiery reds and warm oranges for modern interfaces that demand attention and energy",
        category: "modern",
        palette: { primary: "#DC2626", secondary: "#EA580C", accent: "#F97316", background: "#FEF2F2", foreground: "#1C1917" },
        fontPairing: { heading: "DM Sans", body: "DM Mono" },
        style: "energetic",
        borderRadius: "md",
        preview: "Warm off-white background with bold red primary and orange gradient accents",
        createdAt: now,
      },
    ]);
    logger.info("[seed] Inserted 8 design presets");
  }

  const [{ count: componentCount }] = await db.select({ count: sql<number>`count(*)` }).from(componentEntries);
  if (Number(componentCount) === 0) {
    const now = Date.now();
    await db.insert(componentEntries).values([
      {
        id: randomUUID(),
        name: "Top Navbar",
        description: "A responsive horizontal navigation bar with logo, links, and mobile menu",
        category: "navigation",
        tags: ["navbar", "responsive", "header", "navigation"],
        codeSnippet: `<nav className="flex items-center justify-between p-4 border-b">
  <div className="text-xl font-bold">Logo</div>
  <div className="hidden md:flex gap-4">
    <a href="#" className="hover:text-primary">Home</a>
    <a href="#" className="hover:text-primary">About</a>
    <a href="#" className="hover:text-primary">Contact</a>
  </div>
  <Button size="icon" className="md:hidden"><Menu /></Button>
</nav>`,
        promptFragment: "Include a responsive top navigation bar with logo, nav links, and a mobile hamburger menu",
        difficulty: "beginner",
        preview: "Horizontal bar with logo on the left, navigation links centered or right-aligned, and a hamburger icon on mobile",
        usageCount: 0,
        createdAt: now,
      },
      {
        id: randomUUID(),
        name: "Sidebar Navigation",
        description: "A vertical sidebar with icon-based navigation and collapsible sections",
        category: "navigation",
        tags: ["sidebar", "vertical", "navigation", "collapsible"],
        codeSnippet: `<aside className="w-64 h-screen border-r p-4 flex flex-col gap-2">
  <div className="text-lg font-bold mb-4">App Name</div>
  {items.map(item => (
    <a key={item.label} href={item.href} className="flex items-center gap-2 p-2 rounded hover-elevate">
      <item.icon className="w-4 h-4" />
      <span>{item.label}</span>
    </a>
  ))}
</aside>`,
        promptFragment: "Include a vertical sidebar navigation with icons and labels for each menu item, supporting active state highlighting",
        difficulty: "intermediate",
        preview: "Vertical panel on the left with stacked navigation items, each with an icon and label",
        usageCount: 0,
        createdAt: now,
      },
      {
        id: randomUUID(),
        name: "Breadcrumb Bar",
        description: "A breadcrumb trail showing the current navigation path",
        category: "navigation",
        tags: ["breadcrumb", "navigation", "path"],
        codeSnippet: `<nav className="flex items-center gap-1 text-sm text-muted-foreground p-2">
  {segments.map((seg, i) => (
    <span key={i} className="flex items-center gap-1">
      {i > 0 && <ChevronRight className="w-3 h-3" />}
      <a href={seg.href} className="hover:text-foreground">{seg.label}</a>
    </span>
  ))}
</nav>`,
        promptFragment: "Include a breadcrumb navigation bar that displays the current page hierarchy with clickable parent links",
        difficulty: "beginner",
        preview: "A horizontal trail of links separated by chevron arrows showing the navigation path",
        usageCount: 0,
        createdAt: now,
      },
      {
        id: randomUUID(),
        name: "Hero with CTA",
        description: "A full-width hero section with headline, subtitle, and call-to-action button",
        category: "hero",
        tags: ["hero", "cta", "landing", "headline"],
        codeSnippet: `<section className="flex flex-col items-center justify-center py-20 px-4 text-center">
  <h1 className="text-4xl font-bold mb-4">Build Something Amazing</h1>
  <p className="text-lg text-muted-foreground mb-8 max-w-2xl">
    Create beautiful applications with our intuitive platform.
  </p>
  <Button size="lg">Get Started</Button>
</section>`,
        promptFragment: "Include a hero section with a large headline, descriptive subtitle text, and a prominent call-to-action button",
        difficulty: "beginner",
        preview: "A centered section with large bold headline, supporting text, and a prominent action button",
        usageCount: 0,
        createdAt: now,
      },
      {
        id: randomUUID(),
        name: "Split Hero",
        description: "A two-column hero with content on one side and an image or illustration on the other",
        category: "hero",
        tags: ["hero", "split", "two-column", "image"],
        codeSnippet: `<section className="grid md:grid-cols-2 gap-8 items-center py-16 px-4">
  <div>
    <h1 className="text-4xl font-bold mb-4">Welcome to Our Platform</h1>
    <p className="text-muted-foreground mb-6">Start building your next project today.</p>
    <Button>Learn More</Button>
  </div>
  <div className="bg-muted rounded-md aspect-video flex items-center justify-center">
    <span className="text-muted-foreground">Image Placeholder</span>
  </div>
</section>`,
        promptFragment: "Include a split hero section with text content and call-to-action on the left, and an image or visual on the right",
        difficulty: "intermediate",
        preview: "Two columns: left side has headline, body text and button; right side has an image or illustration",
        usageCount: 0,
        createdAt: now,
      },
      {
        id: randomUUID(),
        name: "Contact Form",
        description: "A contact form with name, email, message fields and validation",
        category: "form",
        tags: ["form", "contact", "email", "validation"],
        codeSnippet: `<form className="space-y-4 max-w-md">
  <div><Label>Name</Label><Input placeholder="Your name" /></div>
  <div><Label>Email</Label><Input type="email" placeholder="you@example.com" /></div>
  <div><Label>Message</Label><Textarea placeholder="Your message..." /></div>
  <Button type="submit" className="w-full">Send Message</Button>
</form>`,
        promptFragment: "Include a contact form with name, email, and message fields, along with form validation and a submit button",
        difficulty: "beginner",
        preview: "Vertically stacked form with labeled input fields for name, email, a textarea for message, and a submit button",
        usageCount: 0,
        createdAt: now,
      },
      {
        id: randomUUID(),
        name: "Login Form",
        description: "A login form with email, password, remember me, and forgot password link",
        category: "form",
        tags: ["form", "login", "auth", "password"],
        codeSnippet: `<Card className="max-w-sm mx-auto">
  <CardHeader><CardTitle>Sign In</CardTitle></CardHeader>
  <CardContent className="space-y-4">
    <div><Label>Email</Label><Input type="email" /></div>
    <div><Label>Password</Label><Input type="password" /></div>
    <div className="flex items-center justify-between gap-2">
      <label className="flex items-center gap-2 text-sm"><Checkbox />Remember me</label>
      <a href="#" className="text-sm text-primary">Forgot password?</a>
    </div>
    <Button className="w-full">Sign In</Button>
  </CardContent>
</Card>`,
        promptFragment: "Include a login form with email and password inputs, a remember me checkbox, forgot password link, and submit button inside a card",
        difficulty: "beginner",
        preview: "A centered card with sign-in heading, email and password inputs, remember me toggle, and sign-in button",
        usageCount: 0,
        createdAt: now,
      },
      {
        id: randomUUID(),
        name: "Multi-Step Form",
        description: "A multi-step form wizard with progress indicator and step navigation",
        category: "form",
        tags: ["form", "wizard", "multi-step", "progress"],
        codeSnippet: `<div className="max-w-lg mx-auto space-y-6">
  <div className="flex gap-2">
    {steps.map((s, i) => (
      <div key={i} className={\`flex-1 h-2 rounded \${i <= current ? 'bg-primary' : 'bg-muted'}\`} />
    ))}
  </div>
  <div>{steps[current].content}</div>
  <div className="flex justify-between gap-2">
    <Button variant="outline" onClick={prev} disabled={current === 0}>Back</Button>
    <Button onClick={next}>{current === steps.length - 1 ? 'Submit' : 'Next'}</Button>
  </div>
</div>`,
        promptFragment: "Include a multi-step form wizard with a progress bar showing completed steps, back and next navigation buttons, and validation per step",
        difficulty: "advanced",
        preview: "A form with progress bar at the top, step content in the middle, and back/next buttons at the bottom",
        usageCount: 0,
        createdAt: now,
      },
      {
        id: randomUUID(),
        name: "Product Card",
        description: "A product display card with image, title, price, and add-to-cart button",
        category: "card",
        tags: ["card", "product", "ecommerce", "price"],
        codeSnippet: `<Card>
  <div className="aspect-square bg-muted rounded-t-md" />
  <CardContent className="p-4">
    <h3 className="font-semibold">{product.name}</h3>
    <p className="text-sm text-muted-foreground">{product.description}</p>
    <div className="flex items-center justify-between gap-2 mt-3">
      <span className="font-bold">\${product.price}</span>
      <Button size="sm">Add to Cart</Button>
    </div>
  </CardContent>
</Card>`,
        promptFragment: "Include product cards with an image area, product name, short description, price display, and an add-to-cart button",
        difficulty: "beginner",
        preview: "A vertical card with image placeholder on top, product name and price below, and an action button",
        usageCount: 0,
        createdAt: now,
      },
      {
        id: randomUUID(),
        name: "Profile Card",
        description: "A user profile card with avatar, name, bio, and action buttons",
        category: "card",
        tags: ["card", "profile", "user", "avatar"],
        codeSnippet: `<Card className="max-w-xs text-center">
  <CardContent className="pt-6 space-y-3">
    <Avatar className="w-16 h-16 mx-auto">
      <AvatarFallback>JD</AvatarFallback>
    </Avatar>
    <div>
      <h3 className="font-semibold">Jane Doe</h3>
      <p className="text-sm text-muted-foreground">Product Designer</p>
    </div>
    <Button variant="outline" className="w-full">View Profile</Button>
  </CardContent>
</Card>`,
        promptFragment: "Include a user profile card with avatar image, full name, role or bio text, and a view profile action button",
        difficulty: "beginner",
        preview: "A compact card centered with circular avatar, name, title, and a button below",
        usageCount: 0,
        createdAt: now,
      },
      {
        id: randomUUID(),
        name: "Stats Card",
        description: "A statistics card showing a metric value with label and trend indicator",
        category: "card",
        tags: ["card", "stats", "metrics", "dashboard"],
        codeSnippet: `<Card>
  <CardContent className="p-4">
    <div className="flex items-center justify-between gap-2">
      <p className="text-sm text-muted-foreground">{label}</p>
      <TrendingUp className="w-4 h-4 text-green-500" />
    </div>
    <p className="text-2xl font-bold mt-1">{value}</p>
    <p className="text-xs text-muted-foreground mt-1">+12% from last month</p>
  </CardContent>
</Card>`,
        promptFragment: "Include statistics cards that display a key metric value, a descriptive label, and a trend indicator with percentage change",
        difficulty: "beginner",
        preview: "A compact card with a label, large numeric value, and a small trend arrow with percentage",
        usageCount: 0,
        createdAt: now,
      },
      {
        id: randomUUID(),
        name: "Simple Footer",
        description: "A minimal footer with copyright and basic links",
        category: "footer",
        tags: ["footer", "minimal", "copyright", "links"],
        codeSnippet: `<footer className="border-t py-6 px-4">
  <div className="flex flex-wrap items-center justify-between gap-4 text-sm text-muted-foreground">
    <span>2026 Your Company. All rights reserved.</span>
    <div className="flex gap-4">
      <a href="#">Privacy</a>
      <a href="#">Terms</a>
      <a href="#">Contact</a>
    </div>
  </div>
</footer>`,
        promptFragment: "Include a simple footer with copyright text and links to privacy policy, terms of service, and contact page",
        difficulty: "beginner",
        preview: "A horizontal bar at the bottom with copyright on the left and links on the right",
        usageCount: 0,
        createdAt: now,
      },
      {
        id: randomUUID(),
        name: "Multi-Column Footer",
        description: "A footer with multiple columns for links, organized by category",
        category: "footer",
        tags: ["footer", "multi-column", "links", "sitemap"],
        codeSnippet: `<footer className="border-t py-10 px-4">
  <div className="grid grid-cols-2 md:grid-cols-4 gap-8">
    {columns.map(col => (
      <div key={col.title}>
        <h4 className="font-semibold mb-3">{col.title}</h4>
        <ul className="space-y-2 text-sm text-muted-foreground">
          {col.links.map(link => <li key={link}><a href="#">{link}</a></li>)}
        </ul>
      </div>
    ))}
  </div>
</footer>`,
        promptFragment: "Include a multi-column footer with categorized link sections such as Product, Company, Resources, and Support",
        difficulty: "intermediate",
        preview: "A wide footer area with 3-4 columns of grouped links under category headings",
        usageCount: 0,
        createdAt: now,
      },
      {
        id: randomUUID(),
        name: "Filter Sidebar",
        description: "A sidebar with filter controls for category, price range, and checkboxes",
        category: "sidebar",
        tags: ["sidebar", "filter", "checkbox", "range"],
        codeSnippet: `<aside className="w-64 p-4 space-y-6 border-r">
  <div>
    <h3 className="font-semibold mb-2">Category</h3>
    {categories.map(c => (
      <label key={c} className="flex items-center gap-2 text-sm py-1">
        <Checkbox />{c}
      </label>
    ))}
  </div>
  <div>
    <h3 className="font-semibold mb-2">Price Range</h3>
    <Slider defaultValue={[0, 100]} max={100} step={1} />
  </div>
</aside>`,
        promptFragment: "Include a filter sidebar with category checkboxes, a price range slider, and clear filters button for refining product or content listings",
        difficulty: "intermediate",
        preview: "A vertical panel with grouped checkbox filters and a range slider control",
        usageCount: 0,
        createdAt: now,
      },
      {
        id: randomUUID(),
        name: "Data Table",
        description: "A data table with headers, rows, and basic styling",
        category: "table",
        tags: ["table", "data", "grid", "rows"],
        codeSnippet: `<Table>
  <TableHeader>
    <TableRow>
      {columns.map(col => <TableHead key={col}>{col}</TableHead>)}
    </TableRow>
  </TableHeader>
  <TableBody>
    {rows.map((row, i) => (
      <TableRow key={i}>
        {columns.map(col => <TableCell key={col}>{row[col]}</TableCell>)}
      </TableRow>
    ))}
  </TableBody>
</Table>`,
        promptFragment: "Include a data table with column headers, sortable rows, and alternating row styling for easy readability",
        difficulty: "beginner",
        preview: "A structured table with header row and data rows, with clean borders and alignment",
        usageCount: 0,
        createdAt: now,
      },
      {
        id: randomUUID(),
        name: "Sortable Table",
        description: "A data table with sortable column headers and pagination controls",
        category: "table",
        tags: ["table", "sortable", "pagination", "interactive"],
        codeSnippet: `<div className="space-y-4">
  <Table>
    <TableHeader>
      <TableRow>
        {columns.map(col => (
          <TableHead key={col} className="cursor-pointer" onClick={() => sort(col)}>
            {col} <ArrowUpDown className="w-3 h-3 inline ml-1" />
          </TableHead>
        ))}
      </TableRow>
    </TableHeader>
    <TableBody>
      {pageData.map((row, i) => (
        <TableRow key={i}>{columns.map(c => <TableCell key={c}>{row[c]}</TableCell>)}</TableRow>
      ))}
    </TableBody>
  </Table>
  <div className="flex justify-end gap-2"><Button size="sm" variant="outline">Prev</Button><Button size="sm" variant="outline">Next</Button></div>
</div>`,
        promptFragment: "Include a sortable data table with clickable column headers for sorting, pagination controls, and row count indicator",
        difficulty: "intermediate",
        preview: "A data table with sort arrows in headers and pagination buttons below the table",
        usageCount: 0,
        createdAt: now,
      },
      {
        id: randomUUID(),
        name: "Confirmation Modal",
        description: "A confirmation dialog with title, message, and confirm/cancel buttons",
        category: "modal",
        tags: ["modal", "dialog", "confirmation", "alert"],
        codeSnippet: `<AlertDialog>
  <AlertDialogTrigger asChild><Button variant="destructive">Delete</Button></AlertDialogTrigger>
  <AlertDialogContent>
    <AlertDialogHeader>
      <AlertDialogTitle>Are you sure?</AlertDialogTitle>
      <AlertDialogDescription>This action cannot be undone.</AlertDialogDescription>
    </AlertDialogHeader>
    <AlertDialogFooter>
      <AlertDialogCancel>Cancel</AlertDialogCancel>
      <AlertDialogAction>Confirm</AlertDialogAction>
    </AlertDialogFooter>
  </AlertDialogContent>
</AlertDialog>`,
        promptFragment: "Include a confirmation modal dialog that asks users to confirm destructive actions with clear cancel and confirm buttons",
        difficulty: "beginner",
        preview: "An overlay dialog with a question, description text, and two action buttons",
        usageCount: 0,
        createdAt: now,
      },
      {
        id: randomUUID(),
        name: "Form Modal",
        description: "A modal dialog containing a form for creating or editing data",
        category: "modal",
        tags: ["modal", "dialog", "form", "create", "edit"],
        codeSnippet: `<Dialog>
  <DialogTrigger asChild><Button>Create New</Button></DialogTrigger>
  <DialogContent>
    <DialogHeader><DialogTitle>Create Item</DialogTitle></DialogHeader>
    <form className="space-y-4">
      <div><Label>Name</Label><Input placeholder="Item name" /></div>
      <div><Label>Description</Label><Textarea placeholder="Describe the item..." /></div>
      <Button type="submit" className="w-full">Save</Button>
    </form>
  </DialogContent>
</Dialog>`,
        promptFragment: "Include a form modal dialog for creating or editing items, with input fields, validation, and save/cancel actions",
        difficulty: "intermediate",
        preview: "A modal overlay with a form containing labeled inputs and a save button",
        usageCount: 0,
        createdAt: now,
      },
      {
        id: randomUUID(),
        name: "Activity Feed",
        description: "A vertical list of activity items with timestamps and user info",
        category: "list",
        tags: ["list", "activity", "feed", "timeline"],
        codeSnippet: `<div className="space-y-4">
  {activities.map(item => (
    <div key={item.id} className="flex items-start gap-3">
      <Avatar className="w-8 h-8"><AvatarFallback>{item.initials}</AvatarFallback></Avatar>
      <div>
        <p className="text-sm"><span className="font-medium">{item.user}</span> {item.action}</p>
        <p className="text-xs text-muted-foreground">{item.time}</p>
      </div>
    </div>
  ))}
</div>`,
        promptFragment: "Include an activity feed list showing recent user actions with avatars, action descriptions, and relative timestamps",
        difficulty: "intermediate",
        preview: "A vertical list of activity entries, each with a small avatar, action text, and time ago label",
        usageCount: 0,
        createdAt: now,
      },
      {
        id: randomUUID(),
        name: "Dashboard Grid",
        description: "A responsive grid layout for organizing dashboard widgets and cards",
        category: "layout",
        tags: ["layout", "grid", "dashboard", "responsive"],
        codeSnippet: `<div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 p-4">
  {widgets.map(w => (
    <Card key={w.id} className={w.span ? \`md:col-span-\${w.span}\` : ''}>
      <CardContent className="p-4">
        <h3 className="font-semibold text-sm text-muted-foreground">{w.title}</h3>
        <div className="mt-2">{w.content}</div>
      </CardContent>
    </Card>
  ))}
</div>`,
        promptFragment: "Include a responsive dashboard grid layout with cards that span multiple columns, using a 4-column layout on desktop and single column on mobile",
        difficulty: "intermediate",
        preview: "A responsive grid of dashboard cards, with some spanning two columns, adapting from 4 columns to 1 on smaller screens",
        usageCount: 0,
        createdAt: now,
      },
    ]);
    logger.info("[seed] Inserted 20 component entries");
  }
}
