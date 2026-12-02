import fs from 'node:fs';
import path from 'node:path';
import PDFDocument from 'pdfkit';
import { formatTZS, getBand, numberToWordsTZS } from './domain.ts';

const SCHOOL_CREST_PATH = path.resolve(
  process.cwd(),
  'public/assets/aistudio/829003702_18178289719427729_4785137553781067230_n_ca24ebe1.jpg'
);
const HAS_SCHOOL_CREST = fs.existsSync(SCHOOL_CREST_PATH);

export interface ReportPdfInput {
  reportId: number;
  schoolName: string;
  studentName: string;
  admissionNo: string;
  className: string;
  childAgeLabel: string;
  monthLabel: string;
  monthUpper: string;
  generatedOn: string;
  attendancePct: number;
  avgScore: number;
  band: 'EE' | 'ME' | 'AE' | 'BE';
  homeworkPct: number;
  trend: string;
  areaNumbers: string;
  areaLanguage: string;
  areaThemeScience: string;
  areaSocialEmotional: string;
  areaPhysicalEducation: string;
  areaHealthcare: string;
  areaArtsCraft: string;
  areaMusic: string;
  classTargetExpectations: string;
  endOfMonthPerformance: string;
  extraordinaryAchievement: string;
  teacherComment: string;
  teacherName: string;
  returnByNote: string;
  parentGuardianName: string;
  parentFeedback: string;
  parentConcerns: string;
  parentGoal1: string;
  parentGoal2: string;
  parentGoal3: string;
  parentSignature: string;
  parentFeedbackDate: string;
  areas: Array<{
    subject: string;
    assessmentCount: number;
    avgPct: number | null;
    bandCode: string;
    bandLabel: string;
  }>;
}

function splitBullets(raw: string): string[] {
  return String(raw || '')
    .split(/\r?\n/)
    .map((line) => line.replace(/^[\s•\-\*]+/, '').trim())
    .filter(Boolean);
}

export function generateReportCardPdf(data: ReportPdfInput): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({
      size: 'A4',
      margin: 48,
      info: {
        Title: `Monthly Report - ${data.studentName} (${data.monthLabel})`,
        Author: data.schoolName,
      },
    });
    const chunks: Buffer[] = [];
    doc.on('data', (c: Buffer) => chunks.push(c));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    const margin = 48;
    const pageWidth = doc.page.width - margin * 2;
    const bottomLimit = doc.page.height - 54;
    const leftColW = 162;
    const rightColW = pageWidth - leftColW;
    const rightX = margin + leftColW;
    const contentPadX = 10;
    const contentInnerW = rightColW - contentPadX * 2;

    const crimson = '#9B1621';
    const ink = '#1F1819';
    const muted = '#4B5563';
    const borderCol = '#4B5563';
    const navy = '#233B5D';

    // Page 1 Centered Header matching scanned template
    let y = 42;
    if (HAS_SCHOOL_CREST) {
      try {
        doc.image(SCHOOL_CREST_PATH, (doc.page.width - 52) / 2, y, { width: 52, height: 52 });
        y += 58;
      } catch {
        y += 8;
      }
    }

    const schoolHeading = 'ST. MADELEINE INTERNATIONAL SCHOOL';
    doc.fillColor(ink).font('Times-Bold').fontSize(12.5);
    const shWidth = doc.widthOfString(schoolHeading);
    doc.text(schoolHeading, margin, y, { width: pageWidth, align: 'center' });
    const shX = (doc.page.width - shWidth) / 2;
    doc.moveTo(shX, y + 14).lineTo(shX + shWidth, y + 14).strokeColor(ink).lineWidth(0.8).stroke();
    y += 20;

    doc
      .fillColor(ink)
      .font('Times-Bold')
      .fontSize(11)
      .text(`MONTHLY REPORT – ${data.monthUpper}`, margin, y, { width: pageWidth, align: 'center' });
    y += 16;

    const classHeading = data.className.toUpperCase().includes('CLASS')
      ? data.className.toUpperCase()
      : `${data.className.toUpperCase()} CLASS`;
    doc
      .fillColor(ink)
      .font('Times-Bold')
      .fontSize(10.5)
      .text(classHeading, margin, y, { width: pageWidth, align: 'center' });
    y += 18;

    // Helpers for multi-page bordered 2-column table
    function drawTableSegmentBox(startY: number, endY: number, drawTopBorder: boolean, drawBottomBorder: boolean) {
      doc.strokeColor(borderCol).lineWidth(0.75);
      // Left, middle, right vertical borders
      doc.moveTo(margin, startY).lineTo(margin, endY).stroke();
      doc.moveTo(rightX, startY).lineTo(rightX, endY).stroke();
      doc.moveTo(margin + pageWidth, startY).lineTo(margin + pageWidth, endY).stroke();
      if (drawTopBorder) {
        doc.moveTo(margin, startY).lineTo(margin + pageWidth, startY).stroke();
      }
      if (drawBottomBorder) {
        doc.moveTo(margin, endY).lineTo(margin + pageWidth, endY).stroke();
      }
    }

    function drawSimpleRow(label: string, value: string, boldValue = true) {
      doc.font('Times-Bold').fontSize(9.5);
      const labelH = doc.heightOfString(label, { width: leftColW - 16 });
      doc.font(boldValue ? 'Times-Bold' : 'Times-Roman').fontSize(9.5);
      const valH = doc.heightOfString(value || '—', { width: contentInnerW });
      const rowH = Math.max(labelH, valH) + 10;

      if (y + rowH > bottomLimit) {
        doc.addPage();
        y = margin;
      }

      const startY = y;
      doc.fillColor(ink).font('Times-Bold').fontSize(9.5).text(label, margin + 8, startY + 5, {
        width: leftColW - 16,
      });
      doc
        .fillColor(ink)
        .font(boldValue ? 'Times-Bold' : 'Times-Roman')
        .fontSize(9.5)
        .text(value || '—', rightX + contentPadX, startY + 5, {
          width: contentInnerW,
        });

      y = startY + rowH;
      drawTableSegmentBox(startY, y, true, true);
    }

    type FlowBlock =
      | { kind: 'heading'; text: string }
      | { kind: 'bullet'; text: string }
      | { kind: 'paragraph'; text: string }
      | { kind: 'spacer'; height: number };

    function measureBlockHeight(b: FlowBlock): number {
      if (b.kind === 'spacer') return b.height;
      if (b.kind === 'heading') {
        doc.font('Times-Bold').fontSize(9.5);
        return doc.heightOfString(b.text, { width: contentInnerW }) + 4;
      }
      if (b.kind === 'bullet') {
        doc.font('Times-Roman').fontSize(9.5);
        return doc.heightOfString(b.text, { width: contentInnerW - 14, lineGap: 1.5 }) + 4;
      }
      doc.font('Times-Roman').fontSize(9.5);
      return doc.heightOfString(b.text, { width: contentInnerW, lineGap: 2 }) + 6;
    }

    function drawFlowRow(leftLabel: string, blocks: FlowBlock[], minHeight = 28) {
      doc.font('Times-Bold').fontSize(9.5);
      const labelH = doc.heightOfString(leftLabel, { width: leftColW - 16 }) + 12;

      if (y + Math.max(labelH, 34) > bottomLimit) {
        doc.addPage();
        y = margin;
      }

      let segmentStartY = y;
      let cursorY = y + 6;
      let isFirstSegmentOfRow = true;

      doc.fillColor(ink).font('Times-Bold').fontSize(9.5).text(leftLabel, margin + 8, cursorY, {
        width: leftColW - 16,
      });

      const effectiveBlocks: FlowBlock[] =
        blocks.length > 0 ? blocks : [{ kind: 'paragraph', text: 'Not yet recorded by teacher.' }];

      for (const block of effectiveBlocks) {
        const bh = measureBlockHeight(block);
        if (cursorY + bh > bottomLimit - 6) {
          const segEndY = Math.max(cursorY + 4, isFirstSegmentOfRow ? segmentStartY + labelH : cursorY + 4);
          drawTableSegmentBox(segmentStartY, segEndY, isFirstSegmentOfRow, true);
          doc.addPage();
          y = margin;
          segmentStartY = margin;
          cursorY = margin + 6;
          isFirstSegmentOfRow = false;
        }

        if (block.kind === 'spacer') {
          cursorY += block.height;
        } else if (block.kind === 'heading') {
          doc.fillColor(ink).font('Times-Bold').fontSize(9.5).text(block.text, rightX + contentPadX, cursorY, {
            width: contentInnerW,
          });
          cursorY += measureBlockHeight(block);
        } else if (block.kind === 'bullet') {
          doc.fillColor(ink).font('Times-Roman').fontSize(9.5).text('•', rightX + contentPadX + 2, cursorY);
          doc
            .fillColor(ink)
            .font('Times-Roman')
            .fontSize(9.5)
            .text(block.text, rightX + contentPadX + 14, cursorY, {
              width: contentInnerW - 14,
              lineGap: 1.5,
            });
          cursorY += measureBlockHeight(block);
        } else {
          doc
            .fillColor(ink)
            .font('Times-Roman')
            .fontSize(9.5)
            .text(block.text, rightX + contentPadX, cursorY, {
              width: contentInnerW,
              lineGap: 2,
            });
          cursorY += measureBlockHeight(block);
        }
      }

      const finalEndY = Math.max(
        cursorY + 6,
        isFirstSegmentOfRow ? segmentStartY + Math.max(labelH, minHeight) : segmentStartY + minHeight
      );
      drawTableSegmentBox(segmentStartY, finalEndY, isFirstSegmentOfRow, true);
      y = finalEndY;
    }

    // Top identity rows
    drawSimpleRow('NAME OF A CHILD', data.studentName.toUpperCase(), true);
    drawSimpleRow('AGE', (data.childAgeLabel || '—').toUpperCase(), true);
    drawSimpleRow('CLASS', data.className.toUpperCase(), true);

    // 8 Areas of Assessment row
    const assessmentSections: Array<[string, string]> = [
      ['NUMBERS:', data.areaNumbers],
      ['LANGUAGE:', data.areaLanguage],
      ['THEME AND SCIENCE:', data.areaThemeScience],
      ['SOCIAL AND EMOTIONAL DEVELOPMENT:', data.areaSocialEmotional],
      ['PHYSICAL EDUCATION:', data.areaPhysicalEducation],
      ['HEALTHCARE:', data.areaHealthcare],
      ['ARTS AND CRAFT:', data.areaArtsCraft],
      ['MUSIC:', data.areaMusic],
    ];

    const areaBlocks: FlowBlock[] = [];
    assessmentSections.forEach(([title, body], idx) => {
      areaBlocks.push({ kind: 'heading', text: title });
      const lines = splitBullets(body);
      if (lines.length === 0) {
        areaBlocks.push({ kind: 'bullet', text: 'Not recorded.' });
      } else {
        for (const line of lines) {
          areaBlocks.push({ kind: 'bullet', text: line });
        }
      }
      if (idx < assessmentSections.length - 1) {
        areaBlocks.push({ kind: 'spacer', height: 5 });
      }
    });
    drawFlowRow('AREAS OF ASSESSMENT', areaBlocks, 60);

    // Class Target Expectations
    const monthOnlyUpper = data.monthUpper.replace(/\s+\d{4}$/, '');
    const targetLines = splitBullets(data.classTargetExpectations);
    drawFlowRow(
      `CLASS TARGET: EXPECTATIONS AT THE END OF ${monthOnlyUpper}`,
      targetLines.map((line) => ({ kind: 'bullet', text: line })),
      42
    );

    // End of Month Performance Report
    const perfLines = splitBullets(data.endOfMonthPerformance);
    drawFlowRow(
      `END OF ${monthOnlyUpper} PERFORMANCE REPORT`,
      perfLines.map((line) => ({ kind: 'bullet', text: line })),
      42
    );

    // Any Extraordinary Achievement
    drawFlowRow(
      'ANY EXTRAORDINARY ACHIEVEMENT',
      data.extraordinaryAchievement.trim()
        ? [{ kind: 'paragraph', text: data.extraordinaryAchievement.trim() }]
        : [],
      40
    );

    // Teacher's Comment
    drawFlowRow(
      "TEACHER'S COMMENT",
      data.teacherComment.trim() ? [{ kind: 'paragraph', text: data.teacherComment.trim() }] : [],
      48
    );

    // Teacher's Name row + official stamp ring
    drawSimpleRow("TEACHER'S NAME", data.teacherName || 'Class Teacher', false);

    if (y + 62 <= bottomLimit) {
      const stampCenterX = rightX + 95;
      const stampCenterY = y + 26;
      doc.save();
      doc.strokeColor('#1E3A8A').opacity(0.65);
      doc.circle(stampCenterX, stampCenterY, 26).lineWidth(1.1).stroke();
      doc.circle(stampCenterX, stampCenterY, 21).lineWidth(0.6).stroke();
      doc.fillColor('#1E3A8A').font('Helvetica-Bold').fontSize(5.5);
      doc.text('ST. MADELEINE INT. SCHOOL', stampCenterX - 24, stampCenterY - 12, {
        width: 48,
        align: 'center',
      });
      doc.font('Helvetica').fontSize(5).text(data.generatedOn, stampCenterX - 20, stampCenterY - 2, {
        width: 40,
        align: 'center',
      });
      doc.font('Helvetica-Bold').fontSize(5.5).text('DAR-ES-SALAAM', stampCenterX - 24, stampCenterY + 7, {
        width: 48,
        align: 'center',
      });
      doc.restore();
    }

    // =========================================================================
    // LAST PAGE: PARENT FEEDBACK REPORT (Filled by Parent)
    // =========================================================================
    doc.addPage();
    let py = 44;

    if (HAS_SCHOOL_CREST) {
      try {
        doc.image(SCHOOL_CREST_PATH, (doc.page.width - 52) / 2, py, { width: 52, height: 52 });
        py += 58;
      } catch {
        py += 8;
      }
    }

    doc
      .fillColor(ink)
      .font('Times-Bold')
      .fontSize(11.5)
      .text('ST. MADELEINE INTERNATIONAL SCHOOL', margin, py, { width: pageWidth, align: 'center' });
    py += 18;
    doc.moveTo(margin, py).lineTo(margin + pageWidth, py).strokeColor(crimson).lineWidth(1.4).stroke();
    py += 18;

    // Subtle crest watermark behind Parent Feedback form
    if (HAS_SCHOOL_CREST) {
      try {
        doc.save();
        doc.opacity(0.08);
        doc.image(SCHOOL_CREST_PATH, (doc.page.width - 210) / 2, 330, { width: 210, height: 210 });
        doc.restore();
      } catch {
        // Ignore watermark error
      }
    }

    doc
      .fillColor(ink)
      .font('Helvetica-Bold')
      .fontSize(13)
      .text('PARENT FEEDBACK REPORT', margin, py, { width: pageWidth, align: 'center' });
    py += 26;

    function drawDottedFillLine(label: string, value: string, startY: number): number {
      doc.fillColor(ink).font('Helvetica-Bold').fontSize(10.5).text(label, margin, startY);
      const labelW = doc.widthOfString(label) + 8;
      const lineStart = margin + labelW;
      const lineEnd = margin + pageWidth;
      if (value.trim()) {
        doc.fillColor('#1D3557').font('Times-Italic').fontSize(11.5).text(value.trim(), lineStart + 4, startY - 1, {
          width: lineEnd - lineStart - 8,
        });
      }
      doc.save();
      doc.strokeColor('#6B7280').dash(2, { space: 2 }).lineWidth(0.8);
      doc.moveTo(lineStart, startY + 13).lineTo(lineEnd, startY + 13).stroke();
      doc.undash();
      doc.restore();
      return startY + 22;
    }

    py = drawDottedFillLine("Child's name:", data.studentName, py);
    py = drawDottedFillLine('Parent/Guardian name:', data.parentGuardianName || '', py);
    py += 10;

    function drawMultiLineParentSection(heading: string, content: string, blankLines: number, startY: number): number {
      doc.fillColor(ink).font('Helvetica-Bold').fontSize(10.5).text(heading, margin, startY, { width: pageWidth });
      let curY = startY + 18;

      if (content.trim()) {
        doc.fillColor('#1D3557').font('Times-Italic').fontSize(11);
        const textH = doc.heightOfString(content.trim(), { width: pageWidth - 8, lineGap: 4 });
        const lineCount = Math.max(blankLines, Math.ceil(textH / 18));
        doc.save();
        doc.strokeColor('#9CA3AF').dash(2, { space: 2 }).lineWidth(0.75);
        for (let i = 0; i < lineCount; i++) {
          const ly = curY + i * 18 + 13;
          doc.moveTo(margin, ly).lineTo(margin + pageWidth, ly).stroke();
        }
        doc.undash();
        doc.restore();
        doc.fillColor('#1D3557').font('Times-Italic').fontSize(11).text(content.trim(), margin + 4, curY, {
          width: pageWidth - 8,
          lineGap: 4,
        });
        return curY + lineCount * 18 + 12;
      }

      doc.save();
      doc.strokeColor('#9CA3AF').dash(2, { space: 2 }).lineWidth(0.75);
      for (let i = 0; i < blankLines; i++) {
        const ly = curY + i * 18 + 13;
        doc.moveTo(margin, ly).lineTo(margin + pageWidth, ly).stroke();
      }
      doc.undash();
      doc.restore();
      return curY + blankLines * 18 + 12;
    }

    py = drawMultiLineParentSection(
      `Parent feedback based on ${data.monthLabel} progress report:`,
      data.parentFeedback,
      4,
      py
    );

    py = drawMultiLineParentSection('Parent Concerns:', data.parentConcerns, 3, py);

    // Parent goals to your child (1, 2, 3)
    doc.fillColor(ink).font('Helvetica-Bold').fontSize(10.5).text('Parent goals to your child:', margin, py);
    py += 20;
    const goals = [data.parentGoal1, data.parentGoal2, data.parentGoal3];
    goals.forEach((g, idx) => {
      doc.fillColor(ink).font('Helvetica-Bold').fontSize(10.5).text(`${idx + 1}.`, margin + 8, py);
      const gx = margin + 26;
      if (g && g.trim()) {
        doc.fillColor('#1D3557').font('Times-Italic').fontSize(11).text(g.trim(), gx + 4, py - 1, {
          width: pageWidth - 32,
        });
      }
      doc.save();
      doc.strokeColor('#9CA3AF').dash(2, { space: 2 }).lineWidth(0.75);
      doc.moveTo(gx, py + 13).lineTo(margin + pageWidth, py + 13).stroke();
      doc.undash();
      doc.restore();
      py += 22;
    });

    // Parent Signature & Date
    py = Math.max(py + 22, 650);
    doc.fillColor(ink).font('Helvetica-Bold').fontSize(10);
    doc.text('Parent Signature', margin + 25, py, { width: 150, align: 'center' });
    doc.text('Date', margin + pageWidth - 175, py, { width: 150, align: 'center' });
    py += 20;

    if (data.parentSignature.trim()) {
      doc
        .fillColor('#1D3557')
        .font('Times-Italic')
        .fontSize(12)
        .text(data.parentSignature.trim(), margin + 20, py - 5, { width: 160, align: 'center' });
    }
    if (data.parentFeedbackDate.trim()) {
      doc
        .fillColor('#1D3557')
        .font('Times-Italic')
        .fontSize(11)
        .text(data.parentFeedbackDate.trim(), margin + pageWidth - 180, py - 4, { width: 160, align: 'center' });
    }

    doc.save();
    doc.strokeColor('#6B7280').dash(2, { space: 2 }).lineWidth(0.8);
    doc.moveTo(margin + 20, py + 12).lineTo(margin + 180, py + 12).stroke();
    doc.moveTo(margin + pageWidth - 180, py + 12).lineTo(margin + pageWidth - 20, py + 12).stroke();
    doc.undash();
    doc.restore();

    py += 24;
    doc
      .fillColor(ink)
      .font('Helvetica-BoldOblique')
      .fontSize(9.5)
      .text(
        `NB: ${data.returnByNote || 'Kindly review and submit your feedback report to the class teacher.'}`,
        margin,
        py,
        { width: pageWidth, align: 'center' }
      );

    // Bottom school footer matching Page 5
    const footerY = doc.page.height - 82;
    doc.fillColor(muted).font('Helvetica').fontSize(8);
    doc.text('+255(0) 758 674 040\n+255(0) 718 262 369', margin + 16, footerY);
    doc.text(
      'St. Madeleine Int. School\nHouse No. 117 · Mbweni Masaiti, Mbweni Rd\nDar es Salaam, Tanzania',
      margin + pageWidth - 220,
      footerY - 4,
      { width: 220 }
    );

    const barY = doc.page.height - 42;
    doc.rect(margin, barY, pageWidth, 18).fill(navy);
    doc
      .fillColor('#FFFFFF')
      .font('Helvetica-Bold')
      .fontSize(8.5)
      .text('ST. MADELEINE INTERNATIONAL SCHOOL', margin, barY + 4.5, {
        width: pageWidth - 12,
        align: 'right',
      });

    doc.end();
  });
}

export interface ReceiptPdfInput {
  receiptNo: string;
  schoolName: string;
  paidOn: string;
  amount: number;
  method: string;
  reference: string;
  studentName: string;
  admissionNo: string;
  className: string;
  invoiceNo: string;
  invoiceTotal: number;
  totalPaidToDate: number;
  balanceAfterPayment: number;
  receivedByName: string;
}

export function generateReceiptPdf(data: ReceiptPdfInput): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({
      size: 'A4',
      margin: 48,
      info: {
        Title: `Official Receipt ${data.receiptNo}`,
        Author: data.schoolName,
      },
    });
    const chunks: Buffer[] = [];
    doc.on('data', (c: Buffer) => chunks.push(c));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    const pageWidth = doc.page.width - 96;
    const crimson = '#9B1621';
    const ink = '#1F1819';
    const muted = '#635758';
    const border = '#DDD3CC';
    const paperTint = '#FAF8F6';

    // Header with optional school crest
    let titleX = 48;
    if (HAS_SCHOOL_CREST) {
      try {
        doc.image(SCHOOL_CREST_PATH, 48, 44, { width: 42, height: 42 });
        titleX = 100;
      } catch {
        titleX = 48;
      }
    }

    doc.fillColor(crimson).font('Times-Bold').fontSize(19).text(data.schoolName, titleX, 48);
    doc
      .fillColor(muted)
      .font('Helvetica')
      .fontSize(9)
      .text('Dar es Salaam, Tanzania  |  Official Fee Payment Receipt', titleX, 72);

    doc
      .fillColor(ink)
      .font('Helvetica-Bold')
      .fontSize(12.5)
      .text(`RECEIPT ${data.receiptNo}`, 48, 50, { align: 'right', width: pageWidth });
    doc
      .fillColor(muted)
      .font('Helvetica')
      .fontSize(9.5)
      .text(`Date: ${data.paidOn}`, 48, 68, { align: 'right', width: pageWidth });

    doc.moveTo(48, 98).lineTo(48 + pageWidth, 98).strokeColor(crimson).lineWidth(1.5).stroke();

    // Large Figure + Amount in Words
    let y = 118;
    doc.rect(48, y, pageWidth, 82).fillAndStroke(paperTint, border);
    doc.fillColor(muted).font('Helvetica-Bold').fontSize(8.5).text('AMOUNT RECEIVED', 64, y + 14);
    doc.fillColor(crimson).font('Helvetica-Bold').fontSize(24).text(formatTZS(data.amount, true), 64, y + 28);
    doc
      .fillColor(ink)
      .font('Helvetica-Oblique')
      .fontSize(9.5)
      .text(numberToWordsTZS(data.amount), 64, y + 60, { width: pageWidth - 32 });

    // Payment Details Table
    y += 104;
    const rows: Array<[string, string]> = [
      ['Student Name', `${data.studentName} (${data.admissionNo})`],
      ['Class', data.className],
      ['Invoice Reference', data.invoiceNo],
      ['Payment Method', data.method],
      ['Payment Reference', data.reference || '-'],
      ['Invoice Total', formatTZS(data.invoiceTotal, true)],
      ['Total Paid to Date', formatTZS(data.totalPaidToDate, true)],
      ['Balance After Payment', formatTZS(data.balanceAfterPayment, true)],
      ['Received By', data.receivedByName],
    ];

    for (const [k, v] of rows) {
      doc.rect(48, y, pageWidth, 28).fillAndStroke('#FFFFFF', border);
      doc.fillColor(muted).font('Helvetica').fontSize(9.5).text(k, 62, y + 9, { width: 180 });
      doc
        .fillColor('#1F1819')
        .font(k === 'Balance After Payment' ? 'Helvetica-Bold' : 'Helvetica')
        .fontSize(10)
        .text(v, 240, y + 9, { width: pageWidth - 208, align: 'right' });
      y += 28;
    }

    // Signature
    const sigY = y + 64;
    doc.moveTo(48, sigY).lineTo(240, sigY).strokeColor('#4B5563').lineWidth(0.8).stroke();
    doc.fillColor(muted).font('Helvetica').fontSize(9).text('Authorized Receiver Signature & Stamp', 48, sigY + 8);

    doc
      .fillColor('#9CA3AF')
      .font('Helvetica')
      .fontSize(8)
      .text('Thank you for partnering with St. Madeleine International.', 48, sigY + 48, {
        align: 'center',
        width: pageWidth,
      });

    doc.end();
  });
}
