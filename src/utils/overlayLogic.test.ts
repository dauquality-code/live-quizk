import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_BOX_CONFIG,
  DEFAULT_ICON_CONFIG,
  OVERLAY_PRESETS,
  STAGE_HEIGHT,
  STAGE_WIDTH,
  applyPreset,
  clampBoxDimensions,
  clampBoxPosition,
  clampIconPosition,
  generateAndroidKotlinCode,
  getBoxAnchorPosition,
  getContrastRatio,
  hexToRgba,
  validateConfigImport,
} from './overlayLogic';

test('clampIconPosition keeps icon inside safe bounds and snaps to nearest edge when enabled', () => {
  const leftSnap = clampIconPosition(90, 120, 52, STAGE_WIDTH, STAGE_HEIGHT, true);
  assert.equal(leftSnap.x, 10);
  assert.equal(leftSnap.y, 120);

  const rightSnap = clampIconPosition(240, 900, 52, STAGE_WIDTH, STAGE_HEIGHT, true);
  assert.equal(rightSnap.x, STAGE_WIDTH - 52 - 10);
  assert.equal(rightSnap.y, STAGE_HEIGHT - 22 - 52 - 10);

  const freePos = clampIconPosition(150, 5, 52, STAGE_WIDTH, STAGE_HEIGHT, false);
  assert.equal(freePos.x, 150);
  assert.equal(freePos.y, 44);
});

test('clampBoxDimensions and clampBoxPosition keep floating answer box inside stage including compact 60px width', () => {
  const dims = clampBoxDimensions(999, 20, STAGE_WIDTH, STAGE_HEIGHT);
  assert.equal(dims.width, 340);
  assert.equal(dims.maxHeight, 32);

  const compactDims = clampBoxDimensions(72, 40, STAGE_WIDTH, STAGE_HEIGHT);
  assert.equal(compactDims.width, 72);
  assert.equal(compactDims.maxHeight, 40);

  const pos = clampBoxPosition(-40, 2000, 300, 200, STAGE_WIDTH, STAGE_HEIGHT);
  assert.equal(pos.x, 10);
  assert.ok(pos.y <= STAGE_HEIGHT - 22 - 120 - 10);
});

test('hexToRgba and getContrastRatio compute accurate color outputs across 0-100% opacity', () => {
  assert.equal(hexToRgba('#111315', 0), 'rgba(17, 19, 21, 0)');
  assert.equal(hexToRgba('#111315', 50), 'rgba(17, 19, 21, 0.5)');
  assert.equal(hexToRgba('#fff', 100), 'rgba(255, 255, 255, 1)');

  const blackWhite = getContrastRatio('#000000', '#FFFFFF');
  assert.equal(blackWhite, 21);

  const lowContrast = getContrastRatio('#EEEEEE', '#FFFFFF');
  assert.ok(lowContrast < 1.5);
});

test('applyPreset updates visual theme while preserving screen coordinates and zero white border', () => {
  const customIcon = { ...DEFAULT_ICON_CONFIG, x: 42, y: 210 };
  const customBox = { ...DEFAULT_BOX_CONFIG, x: 18, y: 315 };
  const amoledPreset = OVERLAY_PRESETS.find((p) => p.id === 'amoled-mono')!;

  const { iconConfig, boxConfig } = applyPreset(customIcon, customBox, amoledPreset);
  assert.equal(iconConfig.x, 42);
  assert.equal(iconConfig.y, 210);
  assert.equal(iconConfig.borderWidth, 0);
  assert.equal(boxConfig.x, 18);
  assert.equal(boxConfig.y, 315);
  assert.equal(boxConfig.bgColor, '#111315');
  assert.equal(boxConfig.hideBorder, true);
});

test('getBoxAnchorPosition positions box cleanly at top, middle, and bottom', () => {
  const topPos = getBoxAnchorPosition('top', DEFAULT_BOX_CONFIG);
  const midPos = getBoxAnchorPosition('middle', DEFAULT_BOX_CONFIG);
  const botPos = getBoxAnchorPosition('bottom', DEFAULT_BOX_CONFIG);

  assert.ok(topPos.y < midPos.y);
  assert.ok(midPos.y < botPos.y);
});

test('validateConfigImport accepts 0-100% opacity and hideBorder option', () => {
  const res = validateConfigImport(
    JSON.stringify({
      iconConfig: { size: 200, opacity: 0, fgColor: '#000' },
      boxConfig: {
        fontSize: 40,
        width: 40,
        opacity: 0,
        bgOpacity: 0,
        hideBorder: true,
        compactMode: true,
        bgColor: '#123456',
      },
      scanMode: 'translate',
    })
  );
  assert.equal(res.ok, true);
  if (res.ok) {
    assert.equal(res.iconConfig.size, 84);
    assert.equal(res.iconConfig.opacity, 0);
    assert.equal(res.iconConfig.fgColor, '#000000');
    assert.equal(res.boxConfig.fontSize, 28);
    assert.equal(res.boxConfig.width, 60);
    assert.equal(res.boxConfig.opacity, 0);
    assert.equal(res.boxConfig.bgOpacity, 0);
    assert.equal(res.boxConfig.hideBorder, true);
    assert.equal(res.boxConfig.compactMode, true);
    assert.equal(res.scanMode, 'translate');
  }

  const invalid = validateConfigImport('{ bad json');
  assert.equal(invalid.ok, false);
});

test('generateAndroidKotlinCode embeds 0-100% opacity and hideBorder configuration', () => {
  const icon = {
    ...DEFAULT_ICON_CONFIG,
    size: 64,
    opacity: 0,
    fgColor: '#F9FAFB',
    bgColor: '#18181B',
  };
  const box = {
    ...DEFAULT_BOX_CONFIG,
    fontSize: 21,
    width: 320,
    opacity: 45,
    bgOpacity: 0,
    hideBorder: true,
    bgColor: '#09090B',
  };
  const code = generateAndroidKotlinCode(icon, box, 'ocr');

  assert.match(code, /iconSizeDp = 64/);
  assert.match(code, /iconAlpha = 0\.00f/);
  assert.match(code, /boxWidthDp = 320/);
  assert.match(code, /boxAlpha = 0\.45f/);
  assert.match(code, /boxFontSizeSp = 21f/);
  assert.match(code, /hideBorder = true/);
  assert.match(code, /defaultScanRegion = "FULL_SCREEN"/);
  assert.match(code, /createVirtualDisplay/);
  assert.match(code, /visibility = View\.GONE/);
  assert.match(code, /TYPE_APPLICATION_OVERLAY/);
});
