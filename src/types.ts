export interface PipelineEvent {
  stage: number;
  stageName: string;
  status: "starting" | "running" | "complete" | "error";
  message: string;
  data?: unknown;
  timestamp: string;
}

export interface ParsedRequirements {
  projectName: string;
  description: string;
  targetUsers: string[];
  coreFeatures: Feature[];
  userFlows: UserFlow[];
  dataModels: DataModel[];
  pages: Page[];
  techStack: TechStack;
  colorTheme: "light" | "dark" | "both";
  tone: "professional" | "playful" | "minimal" | "bold";
}

export interface Feature {
  name: string;
  description: string;
  priority: "must-have" | "should-have" | "nice-to-have";
  components: string[];
}

export interface UserFlow {
  name: string;
  steps: string[];
  startPage: string;
  endPage: string;
}

export interface DataModel {
  name: string;
  fields: { name: string; type: string; required: boolean }[];
  relationships: string[];
}

export interface Page {
  name: string;
  route: string;
  description: string;
  components: string[];
  isAuthRequired: boolean;
}

export interface TechStack {
  frontend: string;
  styling: string;
  stateManagement: string;
  backend: string;
  database: string;
}

export interface DesignSpec {
  colorPalette: ColorPalette;
  typography: TypographySystem;
  spacing: SpacingScale;
  borderRadius: string;
  shadows: string[];
  components: ComponentSpec[];
  pageLayouts: PageLayout[];
}

export interface ColorPalette {
  primary: string;
  primaryLight: string;
  primaryDark: string;
  secondary: string;
  accent: string;
  background: string;
  surface: string;
  text: string;
  textSecondary: string;
  border: string;
  success: string;
  warning: string;
  error: string;
}

export interface TypographySystem {
  fontFamily: string;
  headingFamily: string;
  sizes: {
    xs: number;
    sm: number;
    base: number;
    lg: number;
    xl: number;
    "2xl": number;
    "3xl": number;
    "4xl": number;
  };
  weights: {
    normal: number;
    medium: number;
    semibold: number;
    bold: number;
  };
}

export interface SpacingScale {
  unit: number;
  scale: number[];
}

export interface ComponentSpec {
  name: string;
  type: "button" | "card" | "input" | "nav" | "modal" | "table" | "form" | "hero" | "sidebar" | "custom";
  variants: string[];
  props: { name: string; type: string; description: string }[];
  description: string;
}

export interface PageLayout {
  pageName: string;
  route: string;
  layout: "full-width" | "sidebar" | "centered" | "split";
  sections: Section[];
}

export interface Section {
  name: string;
  component: string;
  props: Record<string, unknown>;
  order: number;
}

export interface FigmaResult {
  fileKey: string;
  fileUrl: string;
  frameIds: Record<string, string>;
  componentIds: Record<string, string>;
}

export interface GeneratedApp {
  projectName: string;
  outputDir: string;
  files: GeneratedFile[];
  githubUrl?: string;
  previewUrl?: string;
}

export interface GeneratedFile {
  path: string;
  content: string;
  type: "component" | "page" | "api" | "config" | "style" | "util";
}

export interface PipelineResult {
  requirements: ParsedRequirements;
  design: DesignSpec;
  figma: FigmaResult;
  app: GeneratedApp;
  totalDuration: number;
}
