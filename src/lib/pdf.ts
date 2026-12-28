import { readFile } from "node:fs/promises";
import path from "node:path";
import { PDFDocument, rgb, type PDFFont, type PDFPage } from "pdf-lib";
import * as fontkitNamespace from "@pdf-lib/fontkit";
import type { Client, Invoice, InvoiceLineItem, InvoicePayment, Profile } from "./supabase";

export type InvoicePdfData = {
  invoice: Invoice;
  client: Client | null;
  items: InvoiceLineItem[];
  payments: InvoicePayment[];
  profile: Profile;
};

const PAGE_WIDTH = 595.28; // A4
const PAGE_HEIGHT = 841.89;
const MARGIN = 48;
const CONTENT_WIDTH = PAGE_WIDTH - MARGIN * 2;

const INDIGO = rgb(0.31, 0.27, 0.9);
const DARK = rgb(0.06, 0.09, 0.16);
const MUTED = rgb(0.39, 0.45, 0.54);
const BORDER = rgb(0.89, 0.91, 0.94);
const SOFT = rgb(0.97, 0.98, 0.99);
const GREEN = rgb(0.12, 0.59, 0.37);

export function formatNaira(amount: number): string {
  return (
    "₦" +
    new Intl.NumberFormat("en-US", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(amount)
  );
}

function formatDate(value: string | null | undefined): string {
  if (!value) return "—";
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(value);
  if (!match) return "—";
  const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const month = months[Number(match[2]) - 1];
  if (!month) return "—";
  return `${Number(match[3])} ${month} ${match[1]}`;
}

function rightText(
  page: PDFPage,
  text: string,
  font: PDFFont,
  size: number,
  xRight: number,
  y: number,
  color = DARK
) {
  const width = font.widthOfTextAtSize(text, size);
  page.drawText(text, { x: xRight - width, y, size, font, color });
}

function wrapLines(
  text: string,
  font: PDFFont,
  size: number,
  maxWidth: number,
  maxLines: number
): string[] {
  const words = text.trim().split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let current = "";

  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (font.widthOfTextAtSize(candidate, size) <= maxWidth) {
      current = candidate;
    } else {
      if (current) lines.push(current);
      current = word;
      if (lines.length === maxLines) break;
    }
  }
  if (current && lines.length < maxLines) lines.push(current);
  return lines;
}

async function embedLogo(pdfDoc: PDFDocument, dataUrl: string | null) {
  if (!dataUrl) return null;
  const match = /^data:image\/(png|jpeg|jpg);base64,([A-Za-z0-9+/=]+)$/.exec(dataUrl);
  if (!match) return null;
  const bytes = Buffer.from(match[2], "base64");
  if (bytes.length > 300_000) return null;

  try {
    if (match[1] === "png") return await pdfDoc.embedPng(bytes);
    return await pdfDoc.embedJpg(bytes);
  } catch {
    return null;
  }
}

export async function buildInvoicePdf(data: InvoicePdfData): Promise<Uint8Array> {
  const { invoice, client, items, payments, profile } = data;
  const pdfDoc = await PDFDocument.create();
  // @pdf-lib/fontkit is CommonJS; Node ESM exposes it under .default while
  // bundlers expose create() directly on the namespace.
  const fontkit =
    typeof (fontkitNamespace as unknown as { create?: unknown }).create === "function"
      ? fontkitNamespace
      : ((fontkitNamespace as unknown as { default: typeof fontkitNamespace }).default);
  pdfDoc.registerFontkit(fontkit);

  const [regularBytes, boldBytes] = await Promise.all([
    readFile(path.join(process.cwd(), "public", "fonts", "DejaVuSans.ttf")),
    readFile(path.join(process.cwd(), "public", "fonts", "DejaVuSans-Bold.ttf")),
  ]);
  const regular = await pdfDoc.embedFont(regularBytes);
  const bold = await pdfDoc.embedFont(boldBytes);

  const logo = await embedLogo(pdfDoc, profile.logo_data_url);

  const page = pdfDoc.addPage([PAGE_WIDTH, PAGE_HEIGHT]);
  const right = MARGIN + CONTENT_WIDTH;
  const paid = payments.reduce((sum, p) => sum + p.amount, 0);
  const balance = Math.max(0, invoice.amount - paid);

  // Top accent bar
  page.drawRectangle({ x: 0, y: PAGE_HEIGHT - 8, width: PAGE_WIDTH, height: 8, color: INDIGO });

  // Header: business identity + logo
  let textX = MARGIN;
  if (logo) {
    const maxBox = 62;
    const scale = Math.min(maxBox / logo.width, maxBox / logo.height);
    const w = logo.width * scale;
    const h = logo.height * scale;
    page.drawImage(logo, {
      x: MARGIN,
      y: 752 + (maxBox - h) / 2,
      width: w,
      height: h,
    });
    textX = MARGIN + maxBox + 14;
  }

  const businessName = profile.business_name?.trim() || profile.full_name?.trim() || "Veltro Client";
  page.drawText(businessName, { x: textX, y: 786, size: 15, font: bold, color: DARK });
  let subY = 768;
  if (profile.business_name?.trim() && profile.full_name?.trim()) {
    page.drawText(profile.full_name.trim(), { x: textX, y: subY, size: 9, font: regular, color: MUTED });
    subY -= 13;
  }
  if (profile.email) {
    page.drawText(profile.email, { x: textX, y: subY, size: 9, font: regular, color: MUTED });
  }

  rightText(page, "INVOICE", bold, 24, right, 782, INDIGO);
  rightText(page, invoice.invoice_number ?? "—", regular, 10, right, 764, MUTED);

  page.drawLine({ start: { x: MARGIN, y: 738 }, end: { x: right, y: 738 }, thickness: 1, color: BORDER });

  // From / Bill to
  const colY = 716;
  page.drawText("FROM", { x: MARGIN, y: colY, size: 8, font: bold, color: MUTED });
  const fromLines = [businessName];
  if (profile.email) fromLines.push(profile.email);
  if (profile.bank_name?.trim()) fromLines.push(`Bank: ${profile.bank_name.trim()}`);
  if (profile.bank_account_name?.trim()) fromLines.push(`Account name: ${profile.bank_account_name.trim()}`);
  if (profile.bank_account_number?.trim()) fromLines.push(`Account no: ${profile.bank_account_number.trim()}`);
  fromLines.forEach((line, i) => {
    const wrapped = wrapLines(line, regular, 9, 230, 2);
    wrapped.forEach((w, j) => {
      page.drawText(w, { x: MARGIN, y: colY - 16 - (i + j) * 13, size: 9, font: regular, color: DARK });
    });
  });

  const billX = MARGIN + 265;
  page.drawText("BILL TO", { x: billX, y: colY, size: 8, font: bold, color: MUTED });
  const billLines = [client?.name?.trim() || "Client"];
  if (client?.company?.trim()) billLines.push(client.company.trim());
  if (client?.email?.trim()) billLines.push(client.email.trim());
  if (client?.phone?.trim()) billLines.push(client.phone.trim());
  billLines.forEach((line, i) => {
    const wrapped = wrapLines(line, regular, 9, 230, 2);
    wrapped.forEach((w, j) => {
      page.drawText(w, { x: billX, y: colY - 16 - (i + j) * 13, size: 9, font: regular, color: DARK });
    });
  });

  // Meta strip
  const metaY = 626;
  page.drawRectangle({ x: MARGIN, y: metaY, width: CONTENT_WIDTH, height: 50, color: SOFT });
  const meta = [
    { label: "ISSUED", value: formatDate(invoice.created_at) },
    { label: "DUE DATE", value: formatDate(invoice.due_date) },
    { label: "STATUS", value: balance <= 0 ? "PAID" : paid > 0 ? "PARTIALLY PAID" : invoice.status.toUpperCase() },
    { label: "BALANCE DUE", value: formatNaira(balance) },
  ];
  meta.forEach((m, i) => {
    const x = MARGIN + 14 + i * 126;
    page.drawText(m.label, { x, y: metaY + 33, size: 7, font: bold, color: MUTED });
    page.drawText(m.value, { x, y: metaY + 16, size: 9, font: bold, color: i === 3 && balance > 0 ? INDIGO : DARK });
  });

  // Line items table
  const qtyX = MARGIN + 300;
  const unitX = MARGIN + 358;
  const amountX = right;
  let y = 598;

  page.drawRectangle({ x: MARGIN, y: y - 6, width: CONTENT_WIDTH, height: 26, color: INDIGO });
  page.drawText("DESCRIPTION", { x: MARGIN + 10, y: y + 3, size: 8, font: bold, color: rgb(1, 1, 1) });
  rightText(page, "QTY", bold, 8, qtyX + 36, y + 3, rgb(1, 1, 1));
  rightText(page, "UNIT PRICE", bold, 8, unitX + 62, y + 3, rgb(1, 1, 1));
  rightText(page, "AMOUNT", bold, 8, amountX - 10, y + 3, rgb(1, 1, 1));
  y -= 32;

  if (items.length > 0) {
    for (const [index, item] of items.entries()) {
      const descriptionLines = wrapLines(item.description, regular, 9, 275, 3);
      const rowHeight = Math.max(26, descriptionLines.length * 13 + 12);
      if (y - rowHeight < 150) break; // keep room for totals and footer

      if (index % 2 === 1) {
        page.drawRectangle({ x: MARGIN, y: y - rowHeight + 18, width: CONTENT_WIDTH, height: rowHeight, color: SOFT });
      }
      descriptionLines.forEach((line, i) => {
        page.drawText(line, { x: MARGIN + 10, y: y + 3 - i * 13, size: 9, font: regular, color: DARK });
      });
      rightText(page, String(item.quantity), regular, 9, qtyX + 36, y + 3, DARK);
      rightText(page, formatNaira(item.unit_price), regular, 9, unitX + 62, y + 3, DARK);
      rightText(page, formatNaira(item.quantity * item.unit_price), bold, 9, amountX - 10, y + 3, DARK);
      y -= rowHeight;
    }
  } else {
    // Legacy invoices created before line items existed.
    page.drawText(invoice.project_id ? "Professional services" : "Services rendered", {
      x: MARGIN + 10,
      y: y + 3,
      size: 9,
      font: regular,
      color: DARK,
    });
    rightText(page, "1", regular, 9, qtyX + 36, y + 3, DARK);
    rightText(page, formatNaira(invoice.amount), regular, 9, unitX + 62, y + 3, DARK);
    rightText(page, formatNaira(invoice.amount), bold, 9, amountX - 10, y + 3, DARK);
    y -= 30;
  }

  page.drawLine({ start: { x: MARGIN, y: y + 10 }, end: { x: right, y: y + 10 }, thickness: 1, color: BORDER });

  // Totals
  let totalY = y - 10;
  rightText(page, "Subtotal", regular, 9, unitX, totalY, MUTED);
  rightText(page, formatNaira(invoice.amount), regular, 9, amountX - 10, totalY, DARK);
  totalY -= 17;

  if (paid > 0) {
    rightText(page, "Payments received", regular, 9, unitX, totalY, MUTED);
    rightText(page, `- ${formatNaira(paid)}`, regular, 9, amountX - 10, totalY, GREEN);
    totalY -= 17;
  }

  page.drawLine({ start: { x: unitX, y: totalY + 8 }, end: { x: right, y: totalY + 8 }, thickness: 1, color: BORDER });
  rightText(page, "Balance due", bold, 11, unitX, totalY - 9, DARK);
  rightText(page, formatNaira(balance), bold, 12, amountX - 10, totalY - 9, balance > 0 ? INDIGO : GREEN);

  // Payment history (if any)
  if (payments.length > 0) {
    let historyY = Math.min(totalY - 38, 180);
    if (historyY > 100) {
      page.drawText("PAYMENTS RECEIVED", { x: MARGIN, y: historyY, size: 8, font: bold, color: MUTED });
      historyY -= 16;
      for (const p of payments.slice(0, 6)) {
        if (historyY < 70) break;
        const label = `${formatDate(p.paid_on)} · ${p.method}`;
        page.drawText(label, { x: MARGIN, y: historyY, size: 8, font: regular, color: MUTED });
        rightText(page, formatNaira(p.amount), regular, 8, right, historyY, DARK);
        historyY -= 14;
      }
    }
  }

  // Footer
  page.drawLine({ start: { x: MARGIN, y: 56 }, end: { x: right, y: 56 }, thickness: 0.5, color: BORDER });
  page.drawText("Thank you for your business.", { x: MARGIN, y: 40, size: 9, font: regular, color: MUTED });
  rightText(page, "Generated with Veltro", regular, 8, right, 40, MUTED);

  pdfDoc.setTitle(`Invoice ${invoice.invoice_number ?? ""}`);
  pdfDoc.setAuthor(businessName);
  pdfDoc.setProducer("Veltro");

  return pdfDoc.save();
}
