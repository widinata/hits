import test from 'node:test';
import assert from 'node:assert/strict';
import * as XLSX from 'xlsx';
import {
  buildWorkbookFromSheets,
  parseSpreadsheetBufferToRows,
  rowsToCsvText,
  sanitizeExcelCellValue,
  sanitizeSheetName,
} from './excelAndPdf';

test('sanitizeExcelCellValue neutralizes formula injection while preserving numbers', () => {
  assert.equal(sanitizeExcelCellValue('=SUM(A1:A5)'), "'=SUM(A1:A5)");
  assert.equal(sanitizeExcelCellValue('+1+2'), "'+1+2");
  assert.equal(sanitizeExcelCellValue('-cmd|calc'), "'-cmd|calc");
  assert.equal(sanitizeExcelCellValue('@admin'), "'@admin");
  assert.equal(sanitizeExcelCellValue('Normal Text'), 'Normal Text');
  assert.equal(sanitizeExcelCellValue(4.75), 4.75);
  assert.equal(sanitizeExcelCellValue(null), '');
});

test('sanitizeSheetName removes forbidden Excel characters and trims to 31 chars', () => {
  assert.equal(
    sanitizeSheetName('Rekap/Jurnal:Siswa*2026?[Perhotelan] Panjang Sekali'),
    'Rekap Jurnal Siswa 2026  Perhot'
  );
  assert.equal(sanitizeSheetName(''), 'Sheet1');
});

test('buildWorkbookFromSheets round-trips cleanly through XLSX buffer parsing', () => {
  const wb = buildWorkbookFromSheets([
    {
      name: 'Data Siswa',
      headers: ['NIS', 'Nama', 'Nilai'],
      rows: [
        ['26101', 'Ni Putu Ayu, S.Tr', 4.8],
        ['26102', '=HYPERLINK("http://evil")', 4.5],
      ],
    },
  ]);

  const buffer = XLSX.write(wb, { type: 'array', bookType: 'xlsx' }) as ArrayBuffer;
  const rows = parseSpreadsheetBufferToRows(buffer);

  assert.equal(rows.length, 3);
  assert.deepEqual(rows[0], ['NIS', 'Nama', 'Nilai']);
  assert.equal(rows[1][0], '26101');
  assert.equal(rows[1][1], 'Ni Putu Ayu, S.Tr');
  assert.equal(rows[2][1], '\'=HYPERLINK("http://evil")');

  const csv = rowsToCsvText(rows);
  assert.match(csv, /"Ni Putu Ayu, S\.Tr"/);
});
