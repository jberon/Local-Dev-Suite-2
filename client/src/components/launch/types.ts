export interface LaunchGuideProps {
  projectName: string;
  isFullStack: boolean;
  entityCount: number;
}

export interface ChecklistItem {
  id: string;
  label: string;
  description: string;
  required: boolean;
  link?: string;
}

export interface CommandBlockProps {
  command: string;
  description?: string;
}

export const PREREQUISITES: ChecklistItem[] = [
  {
    id: "nodejs",
    label: "Node.js 18+",
    description: "JavaScript runtime for running the server",
    required: true,
    link: "https://nodejs.org/",
  },
  {
    id: "postgres",
    label: "PostgreSQL 14+",
    description: "Database for storing your application data",
    required: true,
    link: "https://www.postgresql.org/download/",
  },
  {
    id: "npm",
    label: "npm or yarn",
    description: "Package manager (comes with Node.js)",
    required: true,
  },
];

export const FRONTEND_PREREQUISITES: ChecklistItem[] = [
  {
    id: "nodejs",
    label: "Node.js 18+",
    description: "JavaScript runtime for the development server",
    required: true,
    link: "https://nodejs.org/",
  },
  {
    id: "browser",
    label: "Modern Browser",
    description: "Chrome, Firefox, Safari, or Edge",
    required: true,
  },
];
