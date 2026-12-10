import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildGoogleLensUrls,
  cleanOcrText,
  evaluateBasicArithmetic,
  extractSmartSearchQuery,
  matchMultipleChoiceByDefinition,
  solveMathFromText,
  summarizeTextLocally,
} from './freeAnswerEngine';

test('solveMathFromText solves multi-question calculus exam into compact 1A 2C answer', () => {
  const multiText = `Câu 1: Hàm số y = f(x) có đạo hàm trên khoảng K và thỏa mãn f'(x) > 0 với mọi x ∈ K. Kết luận nào đúng?
A. Hàm số đồng biến trên khoảng K.
B. Hàm số nghịch biến trên khoảng K.
Câu 2: Cho hàm số y = f(x) tăng trên các khoảng (-∞; 1) và (5; +∞), giảm trên khoảng (1; 5). Hàm số đồng biến trên khoảng nào?
A. (1; 5)
B. (-∞; 5)
C. (-∞; 1) và (5; +∞)`;
  const multiRes = solveMathFromText(multiText);
  assert.ok(multiRes);
  assert.equal(multiRes.answer, '1A 2C');
  assert.equal(multiRes.compactAnswer, '1A 2C');
});

test('solveMathFromText solves cubic extrema and matches multiple choice option', () => {
  const text = `Câu 14 / 50
Cho hàm số y = x³ − 3x² + 2 trên tập số thực. Giá trị cực tiểu của hàm số đã cho bằng bao nhiêu?
A. y_CT = −2
B. y_CT = 0
C. y_CT = 2
D. y_CT = 4`;
  const result = solveMathFromText(text);
  assert.ok(result);
  assert.match(result.answer, /Đáp án A/);
  assert.equal(result.compactAnswer, '1A');
  assert.match(result.explanation, /-2/);
});

test('solveMathFromText solves quadratic equation roots accurately', () => {
  const result = solveMathFromText('Giải phương trình: x^2 - 5x + 6 = 0');
  assert.ok(result);
  assert.match(result.answer, /3/);
  assert.match(result.answer, /2/);
});

test('evaluateBasicArithmetic safely evaluates expressions without eval', () => {
  assert.equal(evaluateBasicArithmetic('(12 + 8) * 3 - 10 / 2'), 55);
  assert.equal(evaluateBasicArithmetic('10 / 0'), null);
  assert.equal(evaluateBasicArithmetic('alert(1)'), null);
});

test('extractSmartSearchQuery prioritizes quoted vocabulary words in reading questions', () => {
  const reading = 'Passage 2\nQuestion: What does the word "ubiquitous" most closely mean in this context?\nA. Rare\nB. Present everywhere';
  assert.equal(extractSmartSearchQuery(reading), 'ubiquitous');
});

test('matchMultipleChoiceByDefinition matches ubiquitous definition to option B (1B)', () => {
  const reading = `Ubiquitous Computing in Urban Mobility
Question: What does the word "ubiquitous" most closely mean in this context?
A. Extremely rare
B. Present everywhere
C. Technically outdated
D. Temporarily unavailable`;
  const matched = matchMultipleChoiceByDefinition(
    reading,
    'Being present everywhere at once; seeming to be everywhere.',
    ['omnipresent', 'everywhere']
  );
  assert.ok(matched);
  assert.equal(matched.letter, 'B');
  assert.equal(matched.compactAnswer, '1B');
  assert.equal(matched.answer, 'Đáp án B: Present everywhere');
});

test('matchMultipleChoiceByDefinition returns null when definition has no clear choice winner', () => {
  const reading = `Question: Pick one
A. Alpha
B. Beta`;
  assert.equal(matchMultipleChoiceByDefinition(reading, 'completely unrelated words'), null);
});

test('buildGoogleLensUrls creates direct uploadbyurl link when public image URL exists', () => {
  const links = buildGoogleLensUrls(
    'Cầu Vàng Đà Nẵng',
    'https://example.run.app/api/lens/temp/abc123.jpg'
  );
  assert.equal(
    links.lensUrl,
    'https://lens.google.com/uploadbyurl?url=https%3A%2F%2Fexample.run.app%2Fapi%2Flens%2Ftemp%2Fabc123.jpg'
  );
  assert.match(links.searchUrl, /google\.com\/search\?q=/);
  assert.match(links.translateUrl, /translate\.google\.com/);
});

test('cleanOcrText and summarizeTextLocally produce concise readable text', () => {
  assert.equal(cleanOcrText('  Xin   chào\r\n\r\n\r\nViệt Nam  '), 'Xin chào\n\nViệt Nam');
  const summary = summarizeTextLocally('Câu một giới thiệu hệ thống. Câu hai giải thích chi tiết cách hoạt động. Câu ba bổ sung ví dụ mở rộng.');
  assert.ok(summary.includes('Câu một'));
  assert.ok(!summary.includes('Câu ba'));
});
