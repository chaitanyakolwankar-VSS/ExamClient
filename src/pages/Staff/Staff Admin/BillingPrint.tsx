import type { StaffBill, ModeratorBill } from "../../../services/BillingService";

export interface CollegePrintInfo {
  name?: string;
  trustName?: string;
  address?: string;
  code?: string;
  bannerUrl?: string;
  bannerDataUrl?: string;
}

const escapeHtml = (str: unknown): string =>
  String(str ?? "").replace(/[&<>"']/g, (char) => {
    const map: Record<string, string> = {
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;",
    };
    return map[char] || char;
  });

/** Shared CSS styles designed strictly for a SINGLE A4 PAGE */
const PRINT_CSS = `
  @page {
    size: A4 portrait;
    margin: 6mm 8mm 6mm 8mm;
  }
  * {
    box-sizing: border-box;
  }
  html, body {
    margin: 0;
    padding: 0;
    background-color: #e5e7eb;
    color: #000;
    font-family: 'Times New Roman', Times, serif;
    font-size: 13.5px;
    line-height: 1.35;
    -webkit-print-color-adjust: exact;
    print-color-adjust: exact;
  }
  .no-print-bar {
    position: sticky;
    top: 0;
    left: 0;
    right: 0;
    z-index: 1000;
    background: #1e293b;
    color: #fff;
    padding: 10px 20px;
    display: flex;
    align-items: center;
    justify-content: space-between;
    box-shadow: 0 2px 8px rgba(0,0,0,0.25);
    font-family: system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
  }
  .no-print-bar .title {
    font-size: 15px;
    font-weight: 600;
    display: flex;
    align-items: center;
    gap: 8px;
  }
  .no-print-bar .badge {
    background: #3b82f6;
    color: #fff;
    font-size: 13px;
    padding: 2px 8px;
    border-radius: 4px;
    font-family: monospace;
    font-weight: bold;
  }
  .no-print-bar .btn-group {
    display: flex;
    gap: 10px;
  }
  .no-print-bar button {
    background: #2563eb;
    color: #fff;
    border: none;
    padding: 7px 16px;
    border-radius: 6px;
    font-size: 13.5px;
    font-weight: 500;
    cursor: pointer;
    display: flex;
    align-items: center;
    gap: 6px;
    transition: background 0.15s;
  }
  .no-print-bar button:hover {
    background: #1d4ed8;
  }
  .no-print-bar button.btn-close {
    background: #475569;
  }
  .no-print-bar button.btn-close:hover {
    background: #334155;
  }
  .page-container {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 25px;
    padding: 24px 0 40px 0;
  }
  .single-sheet {
    width: 210mm;
    max-width: 210mm;
    min-height: 282mm;
    height: auto;
    background: #fff;
    padding: 7mm 11mm;
    box-shadow: 0 4px 18px rgba(0,0,0,0.18);
    position: relative;
    box-sizing: border-box;
  }
  table.work-table thead {
    display: table-header-group;
  }
  table.work-table tr {
    page-break-inside: avoid;
    break-inside: avoid;
  }
  .amount-words-box,
  .declaration-text,
  .signatures-row {
    page-break-inside: avoid;
    break-inside: avoid;
  }
  .college-header {
    text-align: center;
    border-bottom: 2px solid #000;
    padding-bottom: 5px;
    margin-bottom: 8px;
  }
  .college-banner-wrap {
    width: 100%;
    text-align: center;
    padding: 0 0 2px 0;
  }
  .college-banner-img {
    max-width: 100%;
    max-height: 28mm;
    height: auto;
    object-fit: contain;
    display: inline-block;
  }
  .college-trust {
    font-size: 13px;
    letter-spacing: 0.5px;
    font-weight: 500;
  }
  .college-name {
    font-size: 20px;
    font-weight: bold;
    text-transform: uppercase;
    letter-spacing: 0.8px;
    margin: 3px 0;
  }
  .college-address {
    font-size: 12px;
    color: #222;
  }
  .bill-title {
    text-align: center;
    font-size: 15px;
    font-weight: bold;
    text-transform: uppercase;
    letter-spacing: 0.6px;
    padding: 4px 0;
    border-bottom: 1px dashed #444;
    margin-bottom: 8px;
  }
  .meta-grid {
    display: grid;
    grid-template-columns: 1fr 1fr;
    row-gap: 4px;
    column-gap: 14px;
    font-size: 13px;
    margin-bottom: 8px;
  }
  .meta-grid .right {
    text-align: right;
  }
  .meta-grid .col-span-2 {
    grid-column: span 2;
  }
  .border-val {
    border-bottom: 1.5px solid #000;
    font-weight: 600;
    padding: 0 4px;
  }
  .work-table {
    width: 100%;
    border-collapse: collapse;
    font-size: 12.5px;
    line-height: 1.35;
    margin-top: 6px;
    margin-bottom: 8px;
  }
  .work-table th, .work-table td {
    border: 1px solid #000;
    padding: 4px 6px;
    vertical-align: top;
  }
  .work-table th {
    background-color: #f2f2f2;
    font-weight: bold;
    text-align: center;
    font-size: 13px;
  }
  .work-table .sec-title {
    font-weight: bold;
    text-transform: uppercase;
    font-size: 12.5px;
    background-color: #fafafa;
  }
  .work-table .sub-item {
    padding-left: 10px;
    font-size: 12px;
  }
  .work-table .text-center {
    text-align: center;
  }
  .work-table .text-right {
    text-align: right;
  }
  .work-table .font-bold {
    font-weight: bold;
  }
  .grand-row td {
    border-top: 2px solid #000 !important;
    font-size: 14px;
    font-weight: bold;
    background-color: #f9f9f9;
  }
  .amount-words-box {
    border: 1px solid #666;
    background: #fafafa;
    padding: 5px 8px;
    font-size: 13px;
    margin-top: 6px;
    margin-bottom: 8px;
  }
  .declaration-text {
    font-size: 11px;
    font-style: italic;
    color: #222;
    line-height: 1.3;
    margin-top: 8px;
  }
  .signatures-row {
    margin-top: 32px;
    display: grid;
    gap: 16px;
    text-align: center;
    font-size: 12.5px;
    font-weight: bold;
  }
  .signatures-row-4 {
    grid-template-columns: repeat(4, 1fr);
  }
  .signatures-row-3 {
    grid-template-columns: repeat(3, 1fr);
  }
  .sig-line {
    border-top: 1.5px solid #000;
    padding-top: 4px;
  }

  @media print {
    html, body {
      background: #fff;
      height: auto;
      overflow: visible;
    }
    .no-print-bar {
      display: none !important;
    }
    .page-container {
      padding: 0 !important;
      margin: 0 !important;
      display: block !important;
      gap: 0 !important;
    }
    .single-sheet {
      width: 100% !important;
      max-width: 100% !important;
      height: auto !important;
      min-height: auto !important;
      max-height: none !important;
      padding: 6mm 10mm !important;
      margin: 0 !important;
      box-shadow: none !important;
      overflow: visible !important;
      page-break-after: always !important;
      break-after: page !important;
      page-break-inside: auto !important;
      break-inside: auto !important;
    }
    .single-sheet:last-child {
      page-break-after: auto !important;
      break-after: auto !important;
    }
    table.work-table {
      page-break-inside: auto !important;
      break-inside: auto !important;
    }
    table.work-table thead {
      display: table-header-group !important;
    }
    table.work-table tr {
      page-break-inside: avoid !important;
      break-inside: avoid !important;
    }
    .amount-words-box,
    .declaration-text,
    .signatures-row {
      page-break-inside: avoid !important;
      break-inside: avoid !important;
    }
  }
`;

/**
 * Builds the HTML content for one Staff Bill sheet (strictly single page).
 */
function renderStaffBillSheet(bill: StaffBill, college: CollegePrintInfo): string {
  const trustName = college.trustName || "";
  const collegeName = college.name || "";
  const address = college.address || "";

  // Build rows for assessment
  const hasAssess = bill.assessmentItems && bill.assessmentItems.length > 0;
  const assessRows = hasAssess
    ? bill.assessmentItems
        .filter((i) => i.count > 0 || i.subject)
        .map(
          (i) => `
            <tr>
              <td class="text-center">•</td>
              <td class="sub-item">${escapeHtml(i.subject || "Theory Paper")} (${escapeHtml(i.semester)})</td>
              <td class="text-center">₹${i.rate} × ${i.count} answer books</td>
              <td class="text-right">${i.total.toFixed(2)}</td>
            </tr>
          `
        )
        .join("")
    : "";

  // Oral With Practical
  const hasOwp = bill.owpItems && bill.owpItems.length > 0;
  const owpRows = hasOwp
    ? bill.owpItems
        .filter((i) => i.count > 0 || i.subject)
        .map(
          (i) => `
            <tr>
              <td class="text-center">•</td>
              <td class="sub-item">${escapeHtml(i.subject)} (${escapeHtml(i.semester)})</td>
              <td class="text-center">₹${i.rate} × ${i.count} students</td>
              <td class="text-right">${i.total.toFixed(2)}</td>
            </tr>
          `
        )
        .join("")
    : "";

  // Term Work
  const hasTw = bill.twItems && bill.twItems.length > 0;
  const twRows = hasTw
    ? bill.twItems
        .filter((i) => i.count > 0 || i.subject)
        .map(
          (i) => `
            <tr>
              <td class="text-center">•</td>
              <td class="sub-item">${escapeHtml(i.subject)} (${escapeHtml(i.semester)})</td>
              <td class="text-center">₹${i.rate} × ${i.count} students</td>
              <td class="text-right">${i.total.toFixed(2)}</td>
            </tr>
          `
        )
        .join("")
    : "";

  // Term Test (IA)
  const hasTt = bill.ttItems && bill.ttItems.length > 0;
  const ttRows = hasTt
    ? bill.ttItems
        .filter((i) => i.count > 0 || i.subject)
        .map(
          (i) => `
            <tr>
              <td class="text-center">•</td>
              <td class="sub-item">${escapeHtml(i.subject)} (${escapeHtml(i.semester)})</td>
              <td class="text-center">₹${i.rate} × ${i.count} students</td>
              <td class="text-right">${i.total.toFixed(2)}</td>
            </tr>
          `
        )
        .join("")
    : "";

  // Oral Examination (Viva-Voce)
  const hasOral = bill.oralItems && bill.oralItems.length > 0;
  const oralRows = hasOral
    ? bill.oralItems
        .filter((i) => i.count > 0 || i.subject)
        .map(
          (i) => `
            <tr>
              <td class="text-center">•</td>
              <td class="sub-item">${escapeHtml(i.subject)} (${escapeHtml(i.semester)})</td>
              <td class="text-center">₹${i.rate} × ${i.count} students</td>
              <td class="text-right">${i.total.toFixed(2)}</td>
            </tr>
          `
        )
        .join("")
    : "";

  // Project Oral Examination
  const hasProjOral = Boolean(bill.projectOralItems && bill.projectOralItems.length > 0);
  const projOralRows = hasProjOral
    ? bill.projectOralItems!
        .filter((i) => i.count > 0 || i.subject)
        .map(
          (i) => `
            <tr>
              <td class="text-center">•</td>
              <td class="sub-item">${escapeHtml(i.subject)} (${escapeHtml(i.semester)})</td>
              <td class="text-center">₹${i.rate} × ${i.count} students</td>
              <td class="text-right">${i.total.toFixed(2)}</td>
            </tr>
          `
        )
        .join("")
    : "";

  // Remuneration for M.E.
  const hasMe = Boolean(bill.meItems && bill.meItems.length > 0);
  const meRows = hasMe
    ? bill.meItems!
        .filter((i) => i.count > 0 || i.subject)
        .map(
          (i) => `
            <tr>
              <td class="text-center">•</td>
              <td class="sub-item">${escapeHtml(i.subject)} (${escapeHtml(i.semester)})</td>
              <td class="text-center">₹${i.rate} × ${i.count} candidates</td>
              <td class="text-right">${i.total.toFixed(2)}</td>
            </tr>
          `
        )
        .join("")
    : "";

  let sr = 1;

  return `
    <div class="single-sheet">
      <!-- College Header / Banner -->
      <div class="college-header">
        ${college.bannerDataUrl || college.bannerUrl
          ? `<div class="college-banner-wrap"><img src="${escapeHtml(college.bannerDataUrl || college.bannerUrl)}" alt="${escapeHtml(collegeName || "College Banner")}" class="college-banner-img" /></div>`
          : `
            ${trustName ? `<div class="college-trust">${escapeHtml(trustName)}</div>` : ""}
            ${collegeName ? `<div class="college-name">${escapeHtml(collegeName)}</div>` : ""}
            ${address ? `<div class="college-address">${escapeHtml(address)}</div>` : ""}
          `
        }
      </div>

      <!-- Bill Title -->
      <div class="bill-title">
        Bill Form · ${escapeHtml(bill.examTitle || "Semester Examination")}
      </div>

      <!-- Metadata Grid -->
      <div class="meta-grid">
        <div>
          <b>Name:</b> <span class="border-val">${escapeHtml(bill.staffName)}</span>
        </div>
        <div class="right">
          <b>Bill No:</b> <span class="border-val">${escapeHtml(bill.billNo)}</span>
        </div>

        <div>
          <b>Department:</b> <span class="border-val">${escapeHtml(bill.department || "Exam Section")}</span>
          ${bill.employeeCode ? `<span style="font-size:11.5px;color:#555;">(Emp Code: ${escapeHtml(bill.employeeCode)})</span>` : ""}
        </div>
        <div class="right">
          <b>Date:</b> <span class="border-val">${escapeHtml(bill.date)}</span>
        </div>

        <div class="col-span-2" style="display:flex;justify-content:space-between;padding-top:2px;">
          <span style="font-style:italic;font-size:11.5px;">I submit my bill for examination work done by me as detailed below:</span>
          <div>
            <b>Bank A/C No.:</b> <span class="border-val" style="font-family:monospace;">${escapeHtml(bill.bankAccNo || "Not Specified")}</span>
          </div>
        </div>
      </div>

      <!-- Itemized Table -->
      <table class="work-table">
        <thead>
          <tr>
            <th style="width:28px;">Sr.</th>
            <th>Particulars of Examination Work</th>
            <th style="width:175px;">Rate × Total (Students / Days)</th>
            <th style="width:85px;" class="text-right">Amount (₹)</th>
          </tr>
        </thead>
        <tbody>
          ${
            bill.seniorSupDays > 0 || !bill.additionalDutyItems || bill.additionalDutyItems.length === 0
              ? `
          <!-- 1. Senior Supervision -->
          <tr>
            <td class="text-center font-bold">${sr++}</td>
            <td>
              <b>Senior Supervision / Chief Conductor</b>
              ${bill.seniorSupDates ? `<div style="font-size:11px;color:#444;">Dates: ${escapeHtml(bill.seniorSupDates)}</div>` : ""}
            </td>
            <td class="text-center">
              ${bill.seniorSupDays > 0 ? `₹${bill.seniorSupRate} × ${bill.seniorSupDays} session(s)` : "-"}
            </td>
            <td class="text-right font-bold">
              ${bill.seniorSupTotal > 0 ? bill.seniorSupTotal.toFixed(2) : "-"}
            </td>
          </tr>`
              : ""
          }

          ${
            bill.juniorSupDays > 0 || !bill.additionalDutyItems || bill.additionalDutyItems.length === 0
              ? `
          <!-- 2. Junior Supervision -->
          <tr>
            <td class="text-center font-bold">${sr++}</td>
            <td>
              <b>Junior Supervision</b>
              ${bill.juniorSupDates ? `<div style="font-size:11px;color:#444;">Dates: ${escapeHtml(bill.juniorSupDates)}</div>` : ""}
            </td>
            <td class="text-center">
              ${bill.juniorSupDays > 0 ? `₹${bill.juniorSupRate} × ${bill.juniorSupDays} session(s)` : "-"}
            </td>
            <td class="text-right font-bold">
              ${bill.juniorSupTotal > 0 ? bill.juniorSupTotal.toFixed(2) : "-"}
            </td>
          </tr>`
              : ""
          }

          ${(bill.additionalDutyItems || [])
            .map(
              (ad) => `
          <tr>
            <td class="text-center font-bold">${sr++}</td>
            <td><b>${escapeHtml(ad.description)}</b></td>
            <td class="text-center">₹${ad.rate} × ${ad.days}</td>
            <td class="text-right font-bold">${ad.total.toFixed(2)}</td>
          </tr>`
            )
            .join("")}

          <!-- 3. Assessment of Theory Papers -->
          ${
            bill.assessmentTotal > 0 || hasAssess
              ? `
              <tr>
                <td class="text-center font-bold">${sr++}</td>
                <td><b>Assessment of Theory Papers</b></td>
                <td class="text-center">${bill.assessmentTotal > 0 ? "" : "-"}</td>
                <td class="text-right font-bold">${bill.assessmentTotal > 0 ? bill.assessmentTotal.toFixed(2) : "-"}</td>
              </tr>
              ${assessRows}
            `
              : ""
          }

          <!-- 4. Oral With Practical / Practical -->
          ${
            bill.owpTotal > 0 || hasOwp
              ? `
              <tr>
                <td class="text-center font-bold">${sr++}</td>
                <td><b>Oral With Practical / Only Practical (OWP)</b></td>
                <td class="text-center"></td>
                <td class="text-right font-bold">${bill.owpTotal.toFixed(2)}</td>
              </tr>
              ${owpRows}
            `
              : ""
          }

          <!-- 5. Term Work -->
          ${
            bill.twTotal > 0 || hasTw
              ? `
              <tr>
                <td class="text-center font-bold">${sr++}</td>
                <td><b>Term Work Assessment (TW)</b></td>
                <td class="text-center"></td>
                <td class="text-right font-bold">${bill.twTotal.toFixed(2)}</td>
              </tr>
              ${twRows}
            `
              : ""
          }

          <!-- 6. Oral Examination (Viva-Voce) -->
          ${
            (bill.oralTotal && bill.oralTotal > 0) || hasOral
              ? `
              <tr>
                <td class="text-center font-bold">${sr++}</td>
                <td><b>Oral Examination (Viva-Voce)</b></td>
                <td class="text-center"></td>
                <td class="text-right font-bold">${(bill.oralTotal || 0).toFixed(2)}</td>
              </tr>
              ${oralRows}
            `
              : ""
          }

          <!-- 7. Project Oral Examination -->
          ${
            ((bill.projectOralTotal && bill.projectOralTotal > 0) || hasProjOral)
              ? `
              <tr>
                <td class="text-center font-bold">${sr++}</td>
                <td><b>Project Oral / Seminar Examination</b></td>
                <td class="text-center"></td>
                <td class="text-right font-bold">${(bill.projectOralTotal || 0).toFixed(2)}</td>
              </tr>
              ${projOralRows}
            `
              : ""
          }

          <!-- 8. Remuneration for M.E. (PG Dissertation) -->
          ${
            ((bill.meTotal && bill.meTotal > 0) || hasMe)
              ? `
              <tr>
                <td class="text-center font-bold">${sr++}</td>
                <td><b>Remuneration for M.E. (PG Thesis / Dissertation)</b></td>
                <td class="text-center"></td>
                <td class="text-right font-bold">${(bill.meTotal || 0).toFixed(2)}</td>
              </tr>
              ${meRows}
            `
              : ""
          }

          <!-- 9. Term Test (Internal Assessment) -->
          ${
            bill.ttTotal > 0 || hasTt
              ? `
              <tr>
                <td class="text-center font-bold">${sr++}</td>
                <td><b>Term Test (Internal Assessment)</b></td>
                <td class="text-center"></td>
                <td class="text-right font-bold">${bill.ttTotal.toFixed(2)}</td>
              </tr>
              ${ttRows}
            `
              : ""
          }

          <!-- 8. Other Remuneration -->
          ${
            bill.otherAmount > 0
              ? `
              <tr>
                <td class="text-center font-bold">${sr++}</td>
                <td>
                  <b>Other Remuneration / Charges</b>
                  ${bill.otherDescription ? `<div style="font-size:9px;color:#444;">${escapeHtml(bill.otherDescription)}</div>` : ""}
                </td>
                <td class="text-center">-</td>
                <td class="text-right font-bold">${bill.otherAmount.toFixed(2)}</td>
              </tr>
            `
              : ""
          }

          <!-- Grand Total Row -->
          <tr class="grand-row">
            <td colspan="3" class="text-right" style="text-transform:uppercase;letter-spacing:0.5px;">Grand Total:</td>
            <td class="text-right font-bold">₹${bill.grandTotal.toFixed(2)}</td>
          </tr>
        </tbody>
      </table>

      <!-- Amount in Words -->
      <div class="amount-words-box">
        <b>Amount in Words:</b> <i>${escapeHtml(bill.amountInWords)}</i>
      </div>

      <!-- Declaration -->
      <div class="declaration-text">
        Certified that the above mentioned duties were actually performed by me, and I have not claimed or received any remuneration previously for the same.
      </div>

      <!-- Signatures (4 Columns) -->
      <div class="signatures-row signatures-row-4">
        <div class="sig-line">Signature of Claimant</div>
        <div class="sig-line">H.O.D.</div>
        <div class="sig-line">Exam In-charge / CEO</div>
        <div class="sig-line">Principal</div>
      </div>
    </div>
  `;
}

/**
 * Builds the HTML content for one Moderator Bill sheet (strictly single page).
 */
function renderModeratorBillSheet(bill: ModeratorBill, college: CollegePrintInfo): string {
  const trustName = college.trustName || "";
  const collegeName = college.name || "";
  const address = college.address || "";

  // 1. Moderation items
  const modRows = bill.moderationItems
    .filter((m) => m.count > 0 || m.subject)
    .map(
      (m, idx) => `
        <tr>
          <td class="text-center">${idx + 1}</td>
          <td class="sub-item">${escapeHtml(m.subject || "Paper")} (${escapeHtml(m.semester)})</td>
          <td class="text-center">₹${m.rate} / paper</td>
          <td class="text-center">${m.count} papers</td>
          <td class="text-right">${m.total.toFixed(2)}</td>
        </tr>
      `
    )
    .join("");

  // 2. Travel Allowance items
  const travelRows = bill.travelItems
    .filter((t) => t.days > 0)
    .map(
      (t, idx) => `
        <tr>
          <td class="text-center">${idx + 1}</td>
          <td class="sub-item">${escapeHtml(t.description || "Travel Conveyance")}</td>
          <td class="text-center">₹${t.rate} / day</td>
          <td class="text-center">${t.days} day(s)</td>
          <td class="text-right">${t.total.toFixed(2)}</td>
        </tr>
      `
    )
    .join("");

  // 3. CAP Allowance items
  const capRows = bill.capItems
    .filter((c) => c.days > 0)
    .map(
      (c, idx) => `
        <tr>
          <td class="text-center">${idx + 1}</td>
          <td class="sub-item">${escapeHtml(c.description || "CAP Session Allowance")}</td>
          <td class="text-center">₹${c.rate} / day</td>
          <td class="text-center">${c.days} day(s)</td>
          <td class="text-right">${c.total.toFixed(2)}</td>
        </tr>
      `
    )
    .join("");

  // 4. Other items
  const otherRows = bill.otherItems
    .filter((o) => o.days > 0)
    .map(
      (o, idx) => `
        <tr>
          <td class="text-center">${idx + 1}</td>
          <td class="sub-item">${escapeHtml(o.description)}</td>
          <td class="text-center">₹${o.rate}</td>
          <td class="text-center">${o.days} unit(s)</td>
          <td class="text-right">${o.total.toFixed(2)}</td>
        </tr>
      `
    )
    .join("");

  return `
    <div class="single-sheet">
      <!-- College Header / Banner -->
      <div class="college-header">
        ${college.bannerDataUrl || college.bannerUrl
          ? `<div class="college-banner-wrap"><img src="${escapeHtml(college.bannerDataUrl || college.bannerUrl)}" alt="${escapeHtml(collegeName || "College Banner")}" class="college-banner-img" /></div>`
          : `
            ${trustName ? `<div class="college-trust">${escapeHtml(trustName)}</div>` : ""}
            ${collegeName ? `<div class="college-name">${escapeHtml(collegeName)}</div>` : ""}
            ${address ? `<div class="college-address">${escapeHtml(address)}</div>` : ""}
          `
        }
      </div>

      <!-- Bill Title -->
      <div class="bill-title">
        Moderation Bill
      </div>

      <!-- Metadata Grid -->
      <div class="meta-grid">
        <div>
          <b>Moderator Name:</b> <span class="border-val">${escapeHtml(bill.moderatorName)}</span>
          <span style="font-size:11.5px;color:#555;">(${bill.moderatorType === "external" ? "External" : "Internal"})</span>
        </div>
        <div class="right">
          <b>Bill No:</b> <span class="border-val">${escapeHtml(bill.billNo)}</span>
        </div>

        <div>
          <b>College Name:</b> <span class="border-val">${escapeHtml(bill.collegeName || "")}</span>
          ${bill.city ? `<span style="font-size:11.5px;color:#555;">(${escapeHtml(bill.city)})</span>` : ""}
        </div>
        <div class="right">
          <b>Date:</b> <span class="border-val">${escapeHtml(bill.date)}</span>
        </div>

        <div>
          <b>Branch / Exam:</b> <span class="border-val">${escapeHtml(bill.branch || bill.examTitle || "")}</span>
        </div>
        <div class="right">
          <b>Prepared By:</b> <span class="border-val">${escapeHtml(bill.preparedBy || "Exam Section")}</span>
        </div>
      </div>

      <!-- Table Breakdown -->
      <table class="work-table">
        <thead>
          <tr>
            <th style="width:28px;">Sr.</th>
            <th>Particulars of Moderation Work</th>
            <th style="width:120px;">Rate (₹)</th>
            <th style="width:140px;">No. of Papers / Days</th>
            <th style="width:90px;" class="text-right">Amount (₹)</th>
          </tr>
        </thead>
        <tbody>
          <!-- 1. Moderation -->
          <tr class="sec-title">
            <td colspan="4">1. MODERATION OF PAPERS</td>
            <td class="text-right">₹${bill.moderationTotal.toFixed(2)}</td>
          </tr>
          ${modRows || `<tr><td class="text-center">-</td><td colspan="3" style="color:#777;">No moderation items</td><td class="text-right">0.00</td></tr>`}

          <!-- 2. Travel Allowance -->
          <tr class="sec-title">
            <td colspan="4">2. TRAVEL ALLOWANCE (T.A.)</td>
            <td class="text-right">₹${bill.travelTotal.toFixed(2)}</td>
          </tr>
          ${travelRows || `<tr><td class="text-center">-</td><td colspan="3" style="color:#777;">No travel allowance</td><td class="text-right">0.00</td></tr>`}

          <!-- 3. CAP Allowance -->
          <tr class="sec-title">
            <td colspan="4">3. CENTRAL ASSESSMENT PROGRAM (CAP) ALLOWANCE</td>
            <td class="text-right">₹${bill.capTotal.toFixed(2)}</td>
          </tr>
          ${capRows || `<tr><td class="text-center">-</td><td colspan="3" style="color:#777;">No CAP allowance</td><td class="text-right">0.00</td></tr>`}

          <!-- 4. Others (if any) -->
          ${
            bill.otherTotal > 0
              ? `
            <tr class="sec-title">
              <td colspan="4">4. OTHER CHARGES</td>
              <td class="text-right">₹${bill.otherTotal.toFixed(2)}</td>
            </tr>
            ${otherRows}
          `
              : ""
          }

          <!-- Grand Total Row -->
          <tr class="grand-row">
            <td colspan="4" class="text-right" style="text-transform:uppercase;letter-spacing:0.5px;">Total Bill Amount:</td>
            <td class="text-right font-bold">₹${bill.grandTotal.toFixed(2)}</td>
          </tr>
        </tbody>
      </table>

      <!-- Amount in Words -->
      <div class="amount-words-box">
        <b>Amount in Words:</b> <i>${escapeHtml(bill.amountInWords)}</i>
      </div>

      <!-- Signatures (3 Columns) -->
      <div class="signatures-row signatures-row-3" style="margin-top: 38px;">
        <div class="sig-line">Signature of Moderator</div>
        <div class="sig-line">CAP Officer / Exam Section</div>
        <div class="sig-line">Principal / Director</div>
      </div>
    </div>
  `;
}

/**
 * Builds the complete wrapper HTML document containing one or more sheets.
 */
function buildBatchDocumentHtml(
  sheets: string[],
  title: string,
  badge: string,
  metaSub: string,
  printButtonLabel: string
): string {
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <title>${escapeHtml(title)}</title>
  <style>${PRINT_CSS}</style>
</head>
<body>
  <!-- Top Floating Controls (Screen Only) -->
  <div class="no-print-bar">
    <div class="title">
      <span>${escapeHtml(title)}</span>
      <span class="badge">${escapeHtml(badge)}</span>
      <span style="font-size:12px;opacity:0.85;">${escapeHtml(metaSub)}</span>
    </div>
    <div class="btn-group">
      <button onclick="window.print()">
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <polyline points="6 9 6 2 18 2 18 9"></polyline>
          <path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"></path>
          <rect x="6" y="14" width="12" height="8"></rect>
        </svg>
        ${escapeHtml(printButtonLabel)}
      </button>
      <button class="btn-close" onclick="window.close()">Close</button>
    </div>
  </div>

  <div class="page-container">
    ${sheets.join("\n")}
  </div>
</body>
</html>`;
}

/**
 * Opens a single Staff Bill in a NEW TAB with full preview and 1-page print optimization.
 */
export function openStaffBillPrintWindow(bill: StaffBill, college: CollegePrintInfo = {}) {
  openStaffBillsBatchPrintWindow([bill], college);
}

/**
 * Opens one or MORE Staff Bills in a NEW TAB for simultaneous batch printing.
 * Each bill cleanly prints on its own individual single A4 page.
 */
export function openStaffBillsBatchPrintWindow(bills: StaffBill[], college: CollegePrintInfo = {}) {
  if (!bills || bills.length === 0) return;
  const win = window.open("", "_blank");
  if (!win) {
    alert("Please allow pop-ups in your browser to view the bill preview in a new tab.");
    return;
  }
  const sheets = bills.map((b) => renderStaffBillSheet(b, college));
  const totalSum = bills.reduce((s, b) => s + (b.grandTotal || 0), 0);
  const isMultiple = bills.length > 1;
  const title = isMultiple ? `Batch Staff Bills (${bills.length})` : `Staff Bill - ${bills[0].billNo}`;
  const badge = isMultiple ? `${bills.length} Bills` : bills[0].billNo;
  const metaSub = isMultiple
    ? `• Total: ₹${totalSum.toFixed(2)} • 1 Page per Faculty`
    : `• ${bills[0].staffName} • ₹${bills[0].grandTotal.toFixed(2)}`;
  const btnLabel = isMultiple ? `Print All (${bills.length} Pages)` : "Print (Single Page)";

  const html = buildBatchDocumentHtml(sheets, title, badge, metaSub, btnLabel);
  win.document.open();
  win.document.write(html);
  win.document.close();
  win.focus();
}

/**
 * Opens a single Moderator Bill in a NEW TAB with full preview and 1-page print optimization.
 */
export function openModeratorBillPrintWindow(bill: ModeratorBill, college: CollegePrintInfo = {}) {
  openModeratorBillsBatchPrintWindow([bill], college);
}

/**
 * Opens one or MORE Moderator Bills in a NEW TAB for simultaneous batch printing.
 * Each bill cleanly prints on its own individual single A4 page.
 */
export function openModeratorBillsBatchPrintWindow(bills: ModeratorBill[], college: CollegePrintInfo = {}) {
  if (!bills || bills.length === 0) return;
  const win = window.open("", "_blank");
  if (!win) {
    alert("Please allow pop-ups in your browser to view the bill preview in a new tab.");
    return;
  }
  const sheets = bills.map((b) => renderModeratorBillSheet(b, college));
  const totalSum = bills.reduce((s, b) => s + (b.grandTotal || 0), 0);
  const isMultiple = bills.length > 1;
  const title = isMultiple ? `Batch Moderator Bills (${bills.length})` : `Moderator Bill - ${bills[0].billNo}`;
  const badge = isMultiple ? `${bills.length} Bills` : bills[0].billNo;
  const metaSub = isMultiple
    ? `• Total: ₹${totalSum.toFixed(2)} • 1 Page per Moderator`
    : `• ${bills[0].moderatorName} • ₹${bills[0].grandTotal.toFixed(2)}`;
  const btnLabel = isMultiple ? `Print All (${bills.length} Pages)` : "Print (Single Page)";

  const html = buildBatchDocumentHtml(sheets, title, badge, metaSub, btnLabel);
  win.document.open();
  win.document.write(html);
  win.document.close();
  win.focus();
}

export interface UnifiedBillPrintItem {
  type: "staff" | "moderator";
  staffBill?: StaffBill;
  modBill?: ModeratorBill;
}

/**
 * Opens any mix of Staff Bills and Moderator Bills in a NEW TAB for simultaneous batch printing.
 * Each bill cleanly prints on its own individual single A4 page with medium fonts.
 */
export function openUnifiedBillsBatchPrintWindow(
  items: UnifiedBillPrintItem[],
  college: CollegePrintInfo = {}
) {
  if (!items || items.length === 0) return;
  const win = window.open("", "_blank");
  if (!win) {
    alert("Please allow pop-ups in your browser to view the bill preview in a new tab.");
    return;
  }

  const sheets: string[] = [];
  let totalSum = 0;

  items.forEach((it) => {
    if (it.type === "moderator" && it.modBill) {
      sheets.push(renderModeratorBillSheet(it.modBill, college));
      totalSum += it.modBill.grandTotal || 0;
    } else if (it.staffBill) {
      sheets.push(renderStaffBillSheet(it.staffBill, college));
      totalSum += it.staffBill.grandTotal || 0;
    }
  });

  const isMultiple = sheets.length > 1;
  const title = isMultiple ? `Batch Exam Bills (${sheets.length})` : "Exam Remuneration Bill";
  const badge = `${sheets.length} Bills`;
  const metaSub = `• Total: ₹${totalSum.toFixed(2)} • 1 Page per Bill`;
  const btnLabel = isMultiple ? `Print All (${sheets.length} Pages)` : "Print (Single Page)";

  const html = buildBatchDocumentHtml(sheets, title, badge, metaSub, btnLabel);
  win.document.open();
  win.document.write(html);
  win.document.close();
  win.focus();
}
