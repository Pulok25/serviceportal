import { formatPdfCurrency } from "./invoiceMapper.js";

const PAGE_W = 595.28; // A4 width in pt (210mm)
const PAGE_H = 841.89; // A4 height in pt (297mm)
const K = 0.5522847498;

const COLORS = {
  navy: [22 / 255, 50 / 255, 105 / 255],
  royal: [45 / 255, 116 / 255, 196 / 255],
  cyan: [94 / 255, 194 / 255, 231 / 255],
  sidebar: [231 / 255, 233 / 255, 238 / 255],
  dark: [30 / 255, 41 / 255, 59 / 255],
  muted: [71 / 255, 85 / 255, 105 / 255],
  lightLine: [203 / 255, 213 / 255, 225 / 255],
  white: [1, 1, 1],
};

function py(topY) {
  return PAGE_H - topY;
}

function fmtNum(n) {
  return Number(n).toFixed(2);
}

function sanitizeWinAnsi(str) {
  return String(str ?? "")
    .replace(/৳/g, "BDT ")
    .replace(/[\u2013\u2014]/g, "-")
    .replace(/[‘’]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/•/g, "-")
    .replace(/[^\x20-\x7E\xA0-\xFF]/g, " ");
}

function escapePdfString(str) {
  return sanitizeWinAnsi(str)
    .replace(/\\/g, "\\\\")
    .replace(/\(/g, "\\(")
    .replace(/\)/g, "\\)");
}

function approxCharWidth(fontSize, bold = false) {
  return fontSize * (bold ? 0.54 : 0.49);
}

function wrapText(text, maxWidth, fontSize, bold = false) {
  const clean = sanitizeWinAnsi(text).trim();
  if (!clean) return [];
  const words = clean.split(/\s+/);
  const lines = [];
  let current = "";
  const charW = approxCharWidth(fontSize, bold);

  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (candidate.length * charW <= maxWidth) {
      current = candidate;
    } else {
      if (current) lines.push(current);
      if (word.length * charW > maxWidth) {
        const chunkLen = Math.max(4, Math.floor(maxWidth / charW));
        for (let i = 0; i < word.length; i += chunkLen) {
          lines.push(word.slice(i, i + chunkLen));
        }
        current = "";
      } else {
        current = word;
      }
    }
  }
  if (current) lines.push(current);
  return lines;
}

class PdfPageStream {
  constructor() {
    this.ops = [];
  }

  setFill(rgb) {
    this.ops.push(`${rgb.map(fmtNum).join(" ")} rg`);
  }

  setStroke(rgb) {
    this.ops.push(`${rgb.map(fmtNum).join(" ")} RG`);
  }

  rect(x, topY, w, h, rgb) {
    if (rgb) this.setFill(rgb);
    const bottomY = py(topY + h);
    this.ops.push(`${fmtNum(x)} ${fmtNum(bottomY)} ${fmtNum(w)} ${fmtNum(h)} re f`);
  }

  line(x1, topY1, x2, topY2, width = 1, rgb = COLORS.royal) {
    this.ops.push(`${fmtNum(width)} w`);
    this.setStroke(rgb);
    this.ops.push(`${fmtNum(x1)} ${fmtNum(py(topY1))} m ${fmtNum(x2)} ${fmtNum(py(topY2))} l S`);
  }

  circle(cx, topCy, r, rgb) {
    this.setFill(rgb);
    const cy = py(topCy);
    const ox = r * K;
    const oy = r * K;
    this.ops.push(
      `${fmtNum(cx - r)} ${fmtNum(cy)} m`,
      `${fmtNum(cx - r)} ${fmtNum(cy + oy)} ${fmtNum(cx - ox)} ${fmtNum(cy + r)} ${fmtNum(cx)} ${fmtNum(cy + r)} c`,
      `${fmtNum(cx + ox)} ${fmtNum(cy + r)} ${fmtNum(cx + r)} ${fmtNum(cy + oy)} ${fmtNum(cx + r)} ${fmtNum(cy)} c`,
      `${fmtNum(cx + r)} ${fmtNum(cy - oy)} ${fmtNum(cx + ox)} ${fmtNum(cy - r)} ${fmtNum(cx)} ${fmtNum(cy - r)} c`,
      `${fmtNum(cx - ox)} ${fmtNum(cy - r)} ${fmtNum(cx - r)} ${fmtNum(cy - oy)} ${fmtNum(cx - r)} ${fmtNum(cy)} c`,
      "f"
    );
  }

  // Rounded rectangle with individual corner radii: [tl, tr, br, bl]
  roundedRect(x, topY, w, h, radii, rgb) {
    this.setFill(rgb);
    const [rtl, rtr, rbr, rbl] = radii;
    const x0 = x;
    const x1 = x + w;
    const yTop = py(topY);
    const yBot = py(topY + h);

    this.ops.push(`${fmtNum(x0 + rtl)} ${fmtNum(yTop)} m`);
    // Top edge -> top-right corner
    this.ops.push(`${fmtNum(x1 - rtr)} ${fmtNum(yTop)} l`);
    if (rtr > 0) {
      this.ops.push(
        `${fmtNum(x1 - rtr * (1 - K))} ${fmtNum(yTop)} ${fmtNum(x1)} ${fmtNum(yTop - rtr * (1 - K))} ${fmtNum(x1)} ${fmtNum(yTop - rtr)} c`
      );
    }
    // Right edge -> bottom-right corner
    this.ops.push(`${fmtNum(x1)} ${fmtNum(yBot + rbr)} l`);
    if (rbr > 0) {
      this.ops.push(
        `${fmtNum(x1)} ${fmtNum(yBot + rbr * (1 - K))} ${fmtNum(x1 - rbr * (1 - K))} ${fmtNum(yBot)} ${fmtNum(x1 - rbr)} ${fmtNum(yBot)} c`
      );
    }
    // Bottom edge -> bottom-left corner
    this.ops.push(`${fmtNum(x0 + rbl)} ${fmtNum(yBot)} l`);
    if (rbl > 0) {
      this.ops.push(
        `${fmtNum(x0 + rbl * (1 - K))} ${fmtNum(yBot)} ${fmtNum(x0)} ${fmtNum(yBot + rbl * (1 - K))} ${fmtNum(x0)} ${fmtNum(yBot + rbl)} c`
      );
    }
    // Left edge -> top-left corner
    this.ops.push(`${fmtNum(x0)} ${fmtNum(yTop - rtl)} l`);
    if (rtl > 0) {
      this.ops.push(
        `${fmtNum(x0)} ${fmtNum(yTop - rtl * (1 - K))} ${fmtNum(x0 + rtl * (1 - K))} ${fmtNum(yTop)} ${fmtNum(x0 + rtl)} ${fmtNum(yTop)} c`
      );
    }
    this.ops.push("h f");
  }

  text(str, x, topY, { size = 10, bold = false, color = COLORS.dark, align = "left" } = {}) {
    const clean = sanitizeWinAnsi(str);
    if (!clean) return;
    const font = bold ? "/F2" : "/F1";
    let tx = x;
    if (align === "right") {
      tx = x - clean.length * approxCharWidth(size, bold);
    } else if (align === "center") {
      tx = x - (clean.length * approxCharWidth(size, bold)) / 2;
    }
    this.setFill(color);
    this.ops.push(
      "BT",
      `${font} ${fmtNum(size)} Tf`,
      `1 0 0 1 ${fmtNum(tx)} ${fmtNum(py(topY))} Tm`,
      `(${escapePdfString(clean)}) Tj`,
      "ET"
    );
  }

  signatureStroke(x, topY) {
    this.ops.push("1.3 w");
    this.setStroke(COLORS.dark);
    const y = py(topY);
    this.ops.push(
      `${fmtNum(x)} ${fmtNum(y - 2)} m`,
      `${fmtNum(x + 12)} ${fmtNum(y + 12)} ${fmtNum(x + 22)} ${fmtNum(y - 8)} ${fmtNum(x + 30)} ${fmtNum(y + 6)} c`,
      `${fmtNum(x + 38)} ${fmtNum(y + 18)} ${fmtNum(x + 42)} ${fmtNum(y - 10)} ${fmtNum(x + 54)} ${fmtNum(y + 2)} c`,
      `${fmtNum(x + 65)} ${fmtNum(y + 10)} ${fmtNum(x + 76)} ${fmtNum(y - 2)} ${fmtNum(x + 92)} ${fmtNum(y + 4)} c`,
      "S"
    );
  }

  build() {
    return this.ops.join("\n");
  }
}

function drawHeader(stream, data, isContinuation = false) {
  // Top-left brand mark (stylized dual wave/leaf inspired by reference & GenacFix)
  stream.circle(46, 52, 13, COLORS.royal);
  stream.roundedRect(33, 39, 14, 14, [14, 0, 14, 0], COLORS.cyan);
  stream.text(data.company.name.toUpperCase(), 66, 48, {
    size: 12,
    bold: true,
    color: COLORS.navy,
  });
  stream.text(data.company.tagline, 66, 62, {
    size: 7.5,
    bold: false,
    color: COLORS.muted,
  });

  // Top-right navy header banner with rounded bottom-left & bottom-right corners
  stream.roundedRect(174, 0, PAGE_W - 174, 102, [0, 0, 42, 42], COLORS.navy);

  // Top-right Bauhaus geometric composition (clipped visually inside top-right area)
  // Cyan pill with 2 navy dots on far right
  stream.roundedRect(536, 0, 32, 48, [0, 0, 16, 16], COLORS.cyan);
  stream.circle(552, 16, 3, COLORS.navy);
  stream.circle(552, 32, 3, COLORS.navy);

  // Horizontal striped royal-blue & cyan block
  stream.rect(476, 0, 60, 14, COLORS.royal);
  stream.rect(476, 14, 60, 10, COLORS.navy);
  stream.rect(476, 24, 60, 12, COLORS.royal);
  stream.rect(476, 36, 60, 12, COLORS.cyan);

  // Cyan quarter circle left of block
  stream.roundedRect(442, 0, 34, 34, [0, 0, 0, 34], COLORS.cyan);

  // Lower-right royal-blue curved accent
  stream.roundedRect(528, 48, 67, 54, [42, 0, 42, 0], COLORS.royal);
  stream.roundedRect(492, 54, 36, 48, [36, 0, 0, 0], COLORS.royal);
  stream.circle(512, 82, 11, COLORS.navy);

  // INVOICE title
  stream.text(isContinuation ? "INVOICE: (CONT.)" : "INVOICE:", 212, 62, {
    size: isContinuation ? 22 : 30,
    bold: true,
    color: COLORS.white,
  });
}

function drawFooter(stream, data, pageNum, totalPages) {
  const barTop = PAGE_H - 76;
  stream.rect(0, barTop, PAGE_W, 76, COLORS.navy);

  // Bottom-left Bauhaus geometric shapes
  stream.roundedRect(0, barTop - 16, 46, 46, [46, 0, 0, 0], COLORS.royal);
  stream.roundedRect(46, barTop - 16, 46, 46, [0, 0, 32, 0], COLORS.navy);
  stream.roundedRect(46, barTop + 26, 46, 50, [0, 0, 0, 0], COLORS.royal);
  stream.rect(46, barTop + 42, 46, 10, COLORS.navy);
  stream.rect(46, barTop + 60, 46, 10, COLORS.cyan);

  stream.roundedRect(14, barTop + 30, 32, 46, [16, 16, 0, 0], COLORS.cyan);
  stream.circle(30, barTop + 46, 3, COLORS.navy);
  stream.circle(30, barTop + 62, 3, COLORS.navy);
  stream.roundedRect(92, barTop + 38, 32, 38, [0, 32, 0, 0], COLORS.cyan);

  // Contact info in center-left of footer
  stream.text(data.company.phone, 178, barTop + 26, {
    size: 10.5,
    bold: true,
    color: COLORS.white,
  });
  stream.text(data.company.email, 178, barTop + 44, {
    size: 9.5,
    bold: false,
    color: COLORS.white,
  });
  stream.text(data.company.website, 178, barTop + 60, {
    size: 9.5,
    bold: false,
    color: COLORS.white,
  });

  // Bottom-right royal blue curve with cyan dot
  stream.roundedRect(486, barTop - 8, PAGE_W - 486, 84, [72, 0, 0, 0], COLORS.royal);
  stream.circle(554, barTop + 42, 13, COLORS.cyan);

  if (totalPages > 1) {
    stream.text(`Page ${pageNum} of ${totalPages}`, 468, barTop + 60, {
      size: 8,
      bold: false,
      color: COLORS.cyan,
      align: "right",
    });
  }
}

function drawCustomerAndMeta(stream, data) {
  // Subtle company address strip
  stream.text(`${data.company.name}  |  ${data.company.address}`, 40, 124, {
    size: 8,
    bold: false,
    color: COLORS.muted,
  });

  // Left: INVOICE TO + Customer Name
  stream.text("INVOICE TO :", 40, 152, {
    size: 9.5,
    bold: true,
    color: COLORS.royal,
  });
  stream.text(data.customer.name, 114, 152, {
    size: 16,
    bold: true,
    color: COLORS.dark,
  });

  let cy = 172;
  const addrLines = wrapText(data.customer.address, 220, 9);
  if (addrLines.length > 0) {
    stream.circle(118, cy - 3, 2.5, COLORS.royal);
    for (const line of addrLines.slice(0, 2)) {
      stream.text(line, 126, cy, { size: 9, color: COLORS.muted });
      cy += 13;
    }
  }
  if (data.customer.phone) {
    stream.circle(118, cy - 3, 2.5, COLORS.royal);
    stream.text(data.customer.phone, 126, cy, { size: 9, color: COLORS.muted });
    cy += 13;
  }
  if (data.customer.email) {
    stream.circle(118, cy - 3, 2.5, COLORS.royal);
    stream.text(data.customer.email, 126, cy, { size: 8.5, color: COLORS.muted });
  }

  // Right: Invoice metadata
  const metaX = 398;
  stream.text("Invoice No:", metaX, 146, { size: 9, bold: true, color: COLORS.dark });
  stream.text(data.meta.invoiceNumber, metaX + 64, 146, { size: 9, color: COLORS.muted });

  stream.text("Invoice Date:", metaX, 162, { size: 9, bold: true, color: COLORS.dark });
  stream.text(data.meta.invoiceDate, metaX + 64, 162, { size: 9, color: COLORS.muted });

  stream.text("Account No:", metaX, 178, { size: 9, bold: true, color: COLORS.dark });
  stream.text(data.meta.accountNumber, metaX + 64, 178, { size: 9, color: COLORS.muted });

  stream.text("Status:", metaX, 194, { size: 9, bold: true, color: COLORS.dark });
  stream.text(`${data.meta.status} (${data.meta.paymentStatus})`, metaX + 64, 194, {
    size: 9,
    color: COLORS.royal,
    bold: true,
  });
}

function drawSidebar(stream, data, topY, height) {
  stream.roundedRect(0, topY, 176, height, [0, 28, 28, 0], COLORS.sidebar);

  let y = topY + 28;
  stream.text("PAYMENT", 34, y, { size: 10, bold: true, color: COLORS.dark });
  y += 13;
  stream.text("METHOD", 34, y, { size: 10, bold: true, color: COLORS.dark });
  y += 16;

  for (const method of data.sidebar.paymentMethods.slice(0, 5)) {
    const wrapped = wrapText(method, 126, 8.5);
    for (const wLine of wrapped) {
      if (y > topY + height - 20) break;
      stream.text(wLine, 34, y, { size: 8.5, color: COLORS.muted });
      y += 12;
    }
  }

  y += 16;
  if (y < topY + height - 40) {
    stream.text("TERMS &", 34, y, { size: 10, bold: true, color: COLORS.dark });
    y += 13;
    stream.text("CONDITIONS:", 34, y, { size: 10, bold: true, color: COLORS.dark });
    y += 16;

    for (const term of data.sidebar.termsLines) {
      const wrapped = wrapText(term, 126, 8.2);
      for (const wLine of wrapped) {
        if (y > topY + height - 16) break;
        stream.text(wLine, 34, y, { size: 8.2, color: COLORS.muted });
        y += 11.5;
      }
      y += 4;
    }
  }
}

function drawTableHeader(stream, startX, topY) {
  stream.text("PRODUCT / SERVICE", startX + 8, topY + 18, {
    size: 9.5,
    bold: true,
    color: COLORS.dark,
  });
  stream.text("PRICE", 408, topY + 18, {
    size: 9.5,
    bold: true,
    color: COLORS.dark,
    align: "right",
  });
  stream.text("QTY", 464, topY + 18, {
    size: 9.5,
    bold: true,
    color: COLORS.dark,
    align: "right",
  });
  stream.text("TOTAL", 554, topY + 18, {
    size: 9.5,
    bold: true,
    color: COLORS.dark,
    align: "right",
  });
  stream.line(startX, topY + 29, 558, topY + 29, 1.2, COLORS.royal);
  return topY + 46;
}

function drawTotalsAndSignature(stream, data, startY) {
  let y = startY;
  const labelX = 352;
  const valueX = 554;

  const summaryRows = [
    ["SUB TOTAL", formatPdfCurrency(data.financials.subtotal), false],
  ];
  if (data.financials.discountAmount > 0) {
    summaryRows.push([
      data.financials.discountRate > 0
        ? `DISCOUNT (${data.financials.discountRate}%)`
        : "DISCOUNT",
      `-${formatPdfCurrency(data.financials.discountAmount)}`,
      false,
    ]);
  }
  summaryRows.push([
    data.financials.vatRate > 0 ? `TAX / VAT (${data.financials.vatRate}%)` : "TAX",
    formatPdfCurrency(data.financials.vatAmount),
    false,
  ]);
  summaryRows.push(["TOTAL", formatPdfCurrency(data.financials.totalAmount), true]);

  if (data.financials.paidAmount > 0 || data.financials.balanceDue !== data.financials.totalAmount) {
    summaryRows.push([
      data.financials.visitFeeCredited > 0 &&
      data.financials.paidAmount === data.financials.visitFeeCredited
        ? "VISIT FEE CREDITED"
        : "PAID",
      formatPdfCurrency(data.financials.paidAmount),
      false,
    ]);
    summaryRows.push(["BALANCE DUE", formatPdfCurrency(data.financials.balanceDue), true]);
  }

  for (const [label, val, bold] of summaryRows) {
    stream.text(label, labelX, y, {
      size: bold ? 10 : 9,
      bold: true,
      color: bold ? COLORS.navy : COLORS.dark,
    });
    stream.text(val, valueX, y, {
      size: bold ? 10 : 9,
      bold,
      color: bold ? COLORS.navy : COLORS.muted,
      align: "right",
    });
    y += 17;
  }

  // Bottom blue rule under body section
  const ruleY = y + 8;
  stream.line(36, ruleY, 558, ruleY, 1.4, COLORS.royal);

  // Authorized Signature block
  const sigY = ruleY + 34;
  stream.text(data.signature.name, 456, sigY, {
    size: 9.5,
    color: COLORS.muted,
    align: "center",
  });
  stream.signatureStroke(410, sigY + 20);
  stream.line(396, sigY + 36, 518, sigY + 36, 0.8, COLORS.lightLine);
  stream.text(data.signature.title, 456, sigY + 50, {
    size: 10,
    bold: true,
    color: COLORS.dark,
    align: "center",
  });
}

function measureTotalsHeight(data) {
  let rows = 3; // subtotal, tax, total
  if (data.financials.discountAmount > 0) rows += 1;
  if (data.financials.paidAmount > 0 || data.financials.balanceDue !== data.financials.totalAmount) {
    rows += 2;
  }
  return rows * 17 + 96; // includes bottom rule + signature
}

function assemblePdf(pageStreams) {
  const objects = [];
  const addObj = (body) => {
    objects.push(body);
    return objects.length;
  };

  const fontRegularId = addObj(
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>"
  );
  const fontBoldId = addObj(
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>"
  );

  const pageIds = [];
  const pagesPlaceholderIdx = objects.length;
  objects.push(""); // placeholder for /Pages

  for (const content of pageStreams) {
    const contentId = addObj(`<< /Length ${content.length} >>\nstream\n${content}\nendstream`);
    const pageId = addObj(
      `<< /Type /Page /Parent ${pagesPlaceholderIdx + 1} 0 R /MediaBox [0 0 ${fmtNum(
        PAGE_W
      )} ${fmtNum(PAGE_H)}] /Resources << /Font << /F1 ${fontRegularId} 0 R /F2 ${fontBoldId} 0 R >> >> /Contents ${contentId} 0 R >>`
    );
    pageIds.push(pageId);
  }

  objects[pagesPlaceholderIdx] = `<< /Type /Pages /Kids [${pageIds
    .map((id) => `${id} 0 R`)
    .join(" ")}] /Count ${pageIds.length} >>`;

  const catalogId = addObj(`<< /Type /Catalog /Pages ${pagesPlaceholderIdx + 1} 0 R >>`);

  let pdf = "%PDF-1.4\n";
  const offsets = [0];
  for (let i = 0; i < objects.length; i++) {
    offsets.push(pdf.length);
    pdf += `${i + 1} 0 obj\n${objects[i]}\nendobj\n`;
  }
  const xrefPos = pdf.length;
  pdf += `xref\n0 ${objects.length + 1}\n`;
  pdf += "0000000000 65535 f \n";
  for (let i = 1; i < offsets.length; i++) {
    pdf += `${String(offsets[i]).padStart(10, "0")} 00000 n \n`;
  }
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root ${catalogId} 0 R >>\nstartxref\n${xrefPos}\n%%EOF`;

  return new TextEncoder().encode(pdf);
}

export function generateInvoicePdfBytes(data) {
  const preparedItems = (data.lineItems || []).map((item) => {
    const nameLines = wrapText(item.name, 146, 9, true);
    const descLines = item.description ? wrapText(item.description, 146, 7.8, false) : [];
    const totalLines = Math.max(1, nameLines.length + descLines.length);
    const rowHeight = Math.max(24, totalLines * 11.5 + 8);
    return { item, nameLines, descLines, rowHeight };
  });

  if (preparedItems.length === 0) {
    preparedItems.push({
      item: { unitPrice: 0, quantity: 1, total: 0 },
      nameLines: ["Service Charges"],
      descLines: [],
      rowHeight: 26,
    });
  }

  const pages = [];
  const footerReserved = PAGE_H - 96; // keep clear of footer
  const totalsBlockHeight = measureTotalsHeight(data);

  let itemIdx = 0;
  let pageIndex = 0;

  while (itemIdx < preparedItems.length || pageIndex === 0) {
    const stream = new PdfPageStream();
    const isFirst = pageIndex === 0;

    drawHeader(stream, data, !isFirst);

    const bodyTop = isFirst ? 222 : 126;
    if (isFirst) {
      drawCustomerAndMeta(stream, data);
    }

    stream.line(36, bodyTop, 558, bodyTop, 1.4, COLORS.royal);

    const tableStartX = isFirst ? 190 : 40;
    const sidebarBottom = Math.min(footerReserved - 24, bodyTop + 390);
    if (isFirst) {
      drawSidebar(stream, data, bodyTop + 6, sidebarBottom - (bodyTop + 6));
    }

    let y = drawTableHeader(stream, tableStartX, bodyTop + 6);
    const maxRowY = footerReserved - 20;

    while (itemIdx < preparedItems.length) {
      const row = preparedItems[itemIdx];
      if (y + row.rowHeight > maxRowY) {
        break;
      }

      let ty = y;
      for (const nLine of row.nameLines) {
        stream.text(nLine, tableStartX + 8, ty, { size: 9, bold: true, color: COLORS.dark });
        ty += 11.5;
      }
      for (const dLine of row.descLines) {
        stream.text(dLine, tableStartX + 8, ty, { size: 7.8, color: COLORS.muted });
        ty += 10.5;
      }

      stream.text(formatPdfCurrency(row.item.unitPrice), 408, y, {
        size: 8.8,
        color: COLORS.muted,
        align: "right",
      });
      stream.text(String(row.item.quantity), 464, y, {
        size: 8.8,
        color: COLORS.muted,
        align: "right",
      });
      stream.text(formatPdfCurrency(row.item.total), 554, y, {
        size: 8.8,
        bold: true,
        color: COLORS.dark,
        align: "right",
      });

      y += row.rowHeight;
      itemIdx++;
    }

    const allRowsDrawn = itemIdx >= preparedItems.length;
    if (allRowsDrawn) {
      const minTotalsY = isFirst ? Math.max(y + 12, bodyTop + 230) : y + 14;
      if (minTotalsY + totalsBlockHeight <= footerReserved) {
        drawTotalsAndSignature(stream, data, minTotalsY);
        pages.push(stream);
        break;
      }
      // Totals don't fit on this page -> close page and draw totals on next page
      pages.push(stream);
      const finalStream = new PdfPageStream();
      drawHeader(finalStream, data, true);
      finalStream.line(36, 126, 558, 126, 1.4, COLORS.royal);
      drawTotalsAndSignature(finalStream, data, 160);
      pages.push(finalStream);
      break;
    }

    pages.push(stream);
    pageIndex++;
  }

  const totalPages = pages.length;
  const builtStreams = pages.map((stream, i) => {
    drawFooter(stream, data, i + 1, totalPages);
    return stream.build();
  });

  return assemblePdf(builtStreams);
}

export function generateInvoicePdfBlob(data) {
  const bytes = generateInvoicePdfBytes(data);
  return new Blob([bytes], { type: "application/pdf" });
}

export function downloadInvoicePdf(data, filename) {
  const blob = generateInvoicePdfBlob(data);
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename || `${data?.meta?.invoiceNumber || "invoice"}.pdf`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
