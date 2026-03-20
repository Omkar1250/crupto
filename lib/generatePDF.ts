import { PDFDocument, rgb, StandardFonts } from "pdf-lib";
import type { Order } from "@/types";
import { formatInr, formatDate, formatCrypto } from "./orderUtils";

const BRAND_GREEN = rgb(0.06, 0.78, 0.44);
const WHITE = rgb(1, 1, 1);
const DARK = rgb(0.05, 0.05, 0.08);
const GRAY = rgb(0.5, 0.5, 0.55);
const LIGHT_GRAY = rgb(0.15, 0.15, 0.2);

export async function generateOrderPDF(order: Order): Promise<Uint8Array> {
  const pdfDoc = await PDFDocument.create();
  const page = pdfDoc.addPage([595, 842]); // A4
  const { width, height } = page.getSize();

  const boldFont = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
  const regularFont = await pdfDoc.embedFont(StandardFonts.Helvetica);

  // Background
  page.drawRectangle({
    x: 0, y: 0,
    width, height,
    color: DARK,
  });

  // Header bar
  page.drawRectangle({
    x: 0, y: height - 90,
    width, height: 90,
    color: rgb(0.05, 0.15, 0.1),
  });

  // Header accent line
  page.drawRectangle({
    x: 0, y: height - 93,
    width, height: 3,
    color: BRAND_GREEN,
  });

  // Logo / Title
  page.drawText("◈ CRYPTO EXCHANGE", {
    x: 40, y: height - 50,
    size: 22,
    font: boldFont,
    color: BRAND_GREEN,
  });

  page.drawText("Order Confirmation", {
    x: 40, y: height - 72,
    size: 11,
    font: regularFont,
    color: GRAY,
  });

  // Order ID badge
  const orderIdText = order.orderId;
  const orderIdWidth = boldFont.widthOfTextAtSize(orderIdText, 14);
  page.drawRectangle({
    x: width - orderIdWidth - 60, y: height - 65,
    width: orderIdWidth + 20, height: 26,
    color: BRAND_GREEN,
    borderRadius: 4,
  });
  page.drawText(orderIdText, {
    x: width - orderIdWidth - 50, y: height - 55,
    size: 13,
    font: boldFont,
    color: DARK,
  });

  // Status badge
  const statusColor =
    order.status === "completed" ? BRAND_GREEN :
    order.status === "rejected" ? rgb(0.9, 0.2, 0.2) :
    rgb(0.9, 0.7, 0.1);

  page.drawText(`Status: ${order.status.toUpperCase()}`, {
    x: width - 140, y: height - 80,
    size: 10,
    font: boldFont,
    color: statusColor,
  });

  // ── Section: Order Details ───────────────────────────────────────────────
  let yPos = height - 130;

  const drawSectionHeader = (title: string, y: number) => {
    page.drawRectangle({
      x: 40, y: y - 8,
      width: width - 80, height: 28,
      color: LIGHT_GRAY,
      borderRadius: 4,
    });
    page.drawRectangle({ x: 40, y: y - 8, width: 4, height: 28, color: BRAND_GREEN });
    page.drawText(title, {
      x: 54, y: y + 4,
      size: 11,
      font: boldFont,
      color: WHITE,
    });
  };

  const drawRow = (label: string, value: string, y: number, highlight = false) => {
    page.drawText(label, {
      x: 54, y,
      size: 10,
      font: regularFont,
      color: GRAY,
    });
    page.drawText(value || "—", {
      x: 220, y,
      size: 10,
      font: highlight ? boldFont : regularFont,
      color: highlight ? BRAND_GREEN : WHITE,
    });
  };

  // Order Info Section
  drawSectionHeader("ORDER DETAILS", yPos);
  yPos -= 38;
  drawRow("Order ID", order.orderId, yPos, true); yPos -= 22;
  drawRow("Type", order.type.toUpperCase(), yPos); yPos -= 22;
  drawRow("Cryptocurrency", order.crypto, yPos); yPos -= 22;
  drawRow("Network", order.network, yPos); yPos -= 22;
  drawRow("Crypto Amount", formatCrypto(order.cryptoAmount, order.crypto), yPos, true); yPos -= 22;
  drawRow("INR Amount", formatInr(order.inrAmount), yPos, true); yPos -= 22;
  drawRow("Exchange Rate", `₹${order.rate.toLocaleString()}/${order.crypto}`, yPos); yPos -= 22;
  drawRow("Created At", formatDate(order.createdAt), yPos); yPos -= 30;

  // User Info Section
  drawSectionHeader("USER INFORMATION", yPos);
  yPos -= 38;
  drawRow("Name", order.name, yPos); yPos -= 22;
  drawRow("Email", order.email, yPos); yPos -= 22;
  drawRow("Mobile", order.mobile, yPos); yPos -= 22;
  drawRow("Transaction ID", order.txId, yPos); yPos -= 30;

  // Payment Details Section
  if (order.type === "buy") {
    drawSectionHeader("PAYMENT DETAILS (BUY)", yPos);
    yPos -= 38;
    drawRow("Wallet Address", order.walletAddress || "", yPos); yPos -= 30;
  } else {
    drawSectionHeader("PAYMENT DETAILS (SELL)", yPos);
    yPos -= 38;
    if (order.bankName) {
      drawRow("Bank Name", order.bankName, yPos); yPos -= 22;
      drawRow("Account Number", order.accountNumber || "", yPos); yPos -= 22;
      drawRow("IFSC Code", order.ifsc || "", yPos); yPos -= 22;
    }
    if (order.upiId) {
      drawRow("UPI ID", order.upiId, yPos); yPos -= 22;
    }
    yPos -= 8;
  }

  // Admin Section (if completed/rejected)
  if (order.adminMessage || order.adminTxId) {
    drawSectionHeader("ADMIN RESPONSE", yPos);
    yPos -= 38;
    if (order.adminTxId) {
      drawRow("Admin Tx ID", order.adminTxId, yPos, true); yPos -= 22;
    }
    if (order.adminMessage) {
      drawRow("Message", order.adminMessage, yPos); yPos -= 22;
    }
  }

  // Footer
  page.drawRectangle({
    x: 0, y: 0,
    width, height: 60,
    color: LIGHT_GRAY,
  });
  page.drawRectangle({ x: 0, y: 60, width, height: 1, color: BRAND_GREEN });

  page.drawText("This is a computer-generated document. No signature is required.", {
    x: 40, y: 38,
    size: 9,
    font: regularFont,
    color: GRAY,
  });
  page.drawText(`Generated: ${new Date().toLocaleString("en-IN")}`, {
    x: 40, y: 22,
    size: 9,
    font: regularFont,
    color: GRAY,
  });
  page.drawText("support@cryptoexchange.in", {
    x: width - 200, y: 30,
    size: 9,
    font: regularFont,
    color: BRAND_GREEN,
  });

  return await pdfDoc.save();
}
