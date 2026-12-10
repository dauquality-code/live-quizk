export type MonochromeGlyph =
  | 'lens'
  | 'scan'
  | 'eye'
  | 'target'
  | 'aperture'
  | 'text';

export type IconShape = 'circle' | 'squircle' | 'rounded';

export type IconSurfaceStyle = 'solid' | 'frosted' | 'minimal' | 'outline';

export type ScanMode = 'solve' | 'ocr' | 'translate' | 'summarize';

export type AnswerEngine = 'ai' | 'free';

export interface FloatingIconConfig {
  glyph: MonochromeGlyph;
  shape: IconShape;
  surfaceStyle: IconSurfaceStyle;
  size: number; // 28 to 84 px
  opacity: number; // 0 to 100 %
  fgColor: string; // hex
  bgColor: string; // hex
  borderWidth: number; // 0 to 4 px (0 = no border)
  snapToEdge: boolean;
  x: number; // left offset inside stage
  y: number; // top offset inside stage
  showLabel: boolean;
}

export interface AnswerBoxConfig {
  width: number; // 60 to 340 px
  maxHeight: number; // 32 to 420 px
  fontSize: number; // 11 to 28 px
  lineHeight: number; // 1.2 to 1.85
  fontWeight: 400 | 500 | 600;
  bgColor: string; // hex
  textColor: string; // hex
  accentColor: string; // hex
  borderColor: string; // hex
  opacity: number; // 0 to 100 % (overall box & text opacity)
  bgOpacity: number; // 0 to 100 % (background fill opacity)
  hideBorder: boolean; // hide border & shadow outline
  compactMode: boolean; // stealth compact pill ("...(t1)" -> "1A 2C")
  borderRadius: number; // 0 to 28 px
  padding: number; // 4 to 24 px
  backdropBlur: boolean;
  showExtractedText: boolean;
  showExplanation: boolean;
  x: number;
  y: number;
  collapsed: boolean;
  visible: boolean;
}

export interface LensResult {
  id: string;
  timestamp: number;
  sourceTitle: string;
  mode: ScanMode;
  answer: string;
  compactAnswer?: string;
  extractedText: string;
  explanation: string;
  detectedType: string;
  confidenceLabel: string;
  googleLensQuery: string;
  googleLensImageUrl?: string;
}

export interface OverlayPreset {
  id: string;
  name: string;
  summary: string;
  icon: Partial<FloatingIconConfig>;
  box: Partial<AnswerBoxConfig>;
}

export interface CropRegion {
  x: number; // 0..1 normalized
  y: number; // 0..1 normalized
  w: number; // 0..1 normalized
  h: number; // 0..1 normalized
}

export interface PersistedStudioState {
  iconConfig: FloatingIconConfig;
  boxConfig: AnswerBoxConfig;
  scanMode: ScanMode;
  answerEngine?: AnswerEngine;
  activePresetId: string | null;
  history: LensResult[];
}
