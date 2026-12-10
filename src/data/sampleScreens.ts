import type { LensResult } from '../types/overlay';

export interface ExamQuestionItem {
  number: number;
  tag: string;
  prompt: string;
  choices: Array<{ key: string; text: string }>;
}

export interface SampleAndroidScreen {
  id: string;
  title: string;
  appHeader: string;
  examBanner?: string;
  category: 'exam' | 'document' | 'photo';
  imageUrl?: string;
  questionMeta?: string;
  heading?: string;
  bodyParagraphs?: string[];
  choices?: Array<{ key: string; text: string }>;
  questions?: ExamQuestionItem[];
  photoCaption?: string;
  visualSubject?: string;
}

export const SAMPLE_ANDROID_SCREENS: SampleAndroidScreen[] = [
  {
    id: 'math-quiz-multi',
    title: 'Đề Toán 12 (1A 2C)',
    appHeader: 'Bài Tập Giải Tích 12 Trực Tuyến',
    examBanner: 'BÀI TẬP TRẮC NGHIỆM GIẢI TÍCH 12 — CHƯƠNG 1',
    category: 'exam',
    questions: [
      {
        number: 1,
        tag: 'Nhận biết',
        prompt:
          "Hàm số y = f(x) có đạo hàm trên khoảng K và thỏa mãn f'(x) > 0 với mọi x ∈ K. Kết luận nào đúng?",
        choices: [
          { key: 'A', text: 'Hàm số đồng biến trên khoảng K.' },
          { key: 'B', text: 'Hàm số nghịch biến trên khoảng K.' },
          { key: 'C', text: 'Hàm số không đổi trên khoảng K.' },
          { key: 'D', text: 'Hàm số đạt cực tiểu trên khoảng K.' },
        ],
      },
      {
        number: 2,
        tag: 'Nhận biết',
        prompt:
          'Cho hàm số y = f(x) tăng trên các khoảng (-∞; 1) và (5; +∞), giảm trên khoảng (1; 5). Hàm số đồng biến trên khoảng nào?',
        choices: [
          { key: 'A', text: '(1; 5)' },
          { key: 'B', text: '(-∞; 5)' },
          { key: 'C', text: '(-∞; 1) và (5; +∞)' },
        ],
      },
    ],
  },
  {
    id: 'math-quiz',
    title: 'Cực trị Toán 12',
    appHeader: 'Luyện Thi Trắc Nghiệm 12',
    category: 'exam',
    questionMeta: 'Câu 14 / 50 · Giải tích 12',
    heading:
      'Cho hàm số y = x³ − 3x² + 2 trên tập số thực ℝ. Giá trị cực tiểu của hàm số đã cho bằng bao nhiêu?',
    choices: [
      { key: 'A', text: 'y_CT = −2' },
      { key: 'B', text: 'y_CT = 0' },
      { key: 'C', text: 'y_CT = 2' },
      { key: 'D', text: 'y_CT = 4' },
    ],
  },
  {
    id: 'english-doc',
    title: 'Đọc hiểu Anh văn',
    appHeader: 'IELTS Academic Reader',
    category: 'document',
    questionMeta: 'Passage 2 · Technology & Society',
    heading: 'Ubiquitous Computing in Urban Mobility',
    bodyParagraphs: [
      'Ubiquitous computing embeds compact sensors and processors into everyday transit infrastructure, allowing traffic networks to adapt in real time.',
      'Question: What does the word "ubiquitous" most closely mean in this context?',
    ],
    choices: [
      { key: 'A', text: 'Rare and expensive' },
      { key: 'B', text: 'Present everywhere' },
      { key: 'C', text: 'Temporarily disabled' },
      { key: 'D', text: 'Manually operated' },
    ],
  },
  {
    id: 'photo-landmark',
    title: 'Ảnh địa danh',
    appHeader: 'Thư viện ảnh · Chuyến đi',
    category: 'photo',
    imageUrl: '/src/assets/images/sample_golden_bridge_1796876304453.jpg',
    photoCaption: 'IMG_20261204_1540.jpg · Miền Trung Việt Nam',
    visualSubject: 'Cầu Vàng',
  },
];

export const INITIAL_SEED_HISTORY: LensResult[] = [
  {
    id: 'seed-0',
    timestamp: Date.now() - 1000 * 60 * 3,
    sourceTitle: 'Đề Toán 12 (1A 2C)',
    mode: 'solve',
    answer: '1A 2C',
    compactAnswer: '1A 2C',
    extractedText:
      "Câu 1: f'(x) > 0 với mọi x ∈ K ⇒ đồng biến trên K (A). Câu 2: Hàm số tăng trên (-∞; 1) và (5; +∞) ⇒ đồng biến trên (-∞; 1) và (5; +∞) (C).",
    explanation:
      "Câu 1 → A (vì f'(x) > 0 trên K nên hàm số đồng biến trên K). Câu 2 → C (hàm số đồng biến trên (-∞; 1) và (5; +∞)).",
    detectedType: 'Trắc nghiệm Toán',
    confidenceLabel: 'Giải trực tiếp · Không API',
    googleLensQuery: 'xét tính đồng biến nghịch biến của hàm số đạo hàm',
  },
  {
    id: 'seed-1',
    timestamp: Date.now() - 1000 * 60 * 14,
    sourceTitle: 'Cực trị Toán 12',
    mode: 'solve',
    answer: 'Đáp án A: y_CT = −2',
    compactAnswer: '1A',
    extractedText:
      'Cho hàm số y = x³ − 3x² + 2. Giá trị cực tiểu của hàm số bằng: A. −2  B. 0  C. 2  D. 4',
    explanation:
      "Đạo hàm y' = 3x² − 6x = 0 cho hai nghiệm x = 0 và x = 2. Điểm cực tiểu tại x = 2 ⇒ y(2) = 8 − 12 + 2 = −2.",
    detectedType: 'Trắc nghiệm Toán',
    confidenceLabel: 'Độ tin cậy cao',
    googleLensQuery: 'giá trị cực tiểu hàm số y = x^3 - 3x^2 + 2',
  },
  {
    id: 'seed-2',
    timestamp: Date.now() - 1000 * 60 * 48,
    sourceTitle: 'Ảnh địa danh',
    mode: 'solve',
    answer: 'Cầu Vàng — Khu du lịch Bà Nà Hills, Đà Nẵng',
    compactAnswer: 'Cầu Vàng (Đà Nẵng)',
    extractedText:
      'Cầu đi bộ trên cao màu vàng được nâng đỡ bởi hai bàn tay đá khổng lồ giữa núi rừng.',
    explanation:
      'Cầu Vàng dài khoảng 150m, nằm ở độ cao 1.414m so với mực nước biển tại Sun World Bà Nà Hills, Đà Nẵng.',
    detectedType: 'Địa danh',
    confidenceLabel: 'Độ tin cậy cao',
    googleLensQuery: 'Cầu Vàng Bà Nà Hills Đà Nẵng',
  },
];
