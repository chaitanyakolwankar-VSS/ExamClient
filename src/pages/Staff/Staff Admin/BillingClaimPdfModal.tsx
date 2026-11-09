import { useRef, useEffect } from "react";
import { createPortal } from "react-dom";
import { Download, Printer, X, CheckCircle, ShieldCheck } from "lucide-react";
import type { StaffClaimResponse } from "../../../services/BillingService";

interface Props {
  claim: StaffClaimResponse;
  collegeInfo?: {
    name?: string;
    trustName?: string;
    address?: string;
    bannerUrl?: string;
    bannerDataUrl?: string;
  };
  onClose: () => void;
}

export default function BillingClaimPdfModal({ claim, collegeInfo, onClose }: Props) {
  const printContentRef = useRef<HTMLDivElement>(null);

  const trustName = collegeInfo?.trustName || "";
  const collegeName = collegeInfo?.name || "";
  const address = collegeInfo?.address || "";

  const isModerator = claim.roleType === "moderator" || claim.roleType === "external" || claim.isExternal;

  const srTotal = (claim.attendedSeniorSupDays || 0) * (claim.seniorSupRate || 250);
  const jrTotal = (claim.attendedJuniorSupDays || 0) * (claim.juniorSupRate || 150);
  const travelTotal = (claim.travelDays || 0) * (claim.travelRate || 200);
  const capTotal = (claim.capDays || 0) * (claim.capRate || 175);
  const paperTotal =
    claim.paperItems && claim.paperItems.length > 0
      ? claim.paperItems.reduce((acc, it) => acc + (Number(it.theoryCount ?? it.count) || 0) * (it.theoryRate || it.rate || claim.paperRate || (isModerator ? 20 : 16)), 0)
      : (claim.paperCount || 0) * (claim.paperRate || (isModerator ? 20 : 16));
  const owpTotal =
    claim.paperItems && claim.paperItems.length > 0
      ? claim.paperItems.reduce((acc, it) => acc + (Number(it.owpCount) || 0) * (it.owpRate || claim.owpRate || 10), 0)
      : (claim.owpCount || 0) * (claim.owpRate || 10);
  const twTotal =
    claim.paperItems && claim.paperItems.length > 0
      ? claim.paperItems.reduce(
          (acc, it) =>
            acc +
            (Number(it.twCount) || 0) * (it.twRate || claim.twRate || 6) +
            (Number(it.ttCount) || 0) * (it.ttRate || claim.ttRate || 4),
          0
        )
      : (claim.twCount || 0) * (claim.twRate || 6) + (claim.ttCount || 0) * (claim.ttRate || 4);
  const projectOralTotal =
    claim.paperItems && claim.paperItems.length > 0
      ? claim.paperItems.reduce((acc, it) => acc + (Number(it.projectOralCount) || 0) * (it.projectOralRate || claim.projectOralRate || 25), 0)
      : (claim.projectOralCount || 0) * (claim.projectOralRate || 25);
  const meTotal =
    claim.paperItems && claim.paperItems.length > 0
      ? claim.paperItems.reduce((acc, it) => acc + (Number(it.meCount) || 0) * (it.meRate || claim.meRate || 100), 0)
      : (claim.meCount || 0) * (claim.meRate || 100);

  const handlePrint = () => {
    const printWindow = window.open("", "_blank");
    if (!printWindow) {
      alert("Please allow pop-ups to open the print dialog.");
      return;
    }

    const html = `
      <!DOCTYPE html>
      <html>
        <head>
          <title>Bill_${claim.savedBillNo || "Claim"}_${claim.staffName}</title>
          <style>
            @page {
              size: A4 portrait;
              margin: 8mm 10mm 8mm 10mm;
            }
            * { box-sizing: border-box; }
            body {
              font-family: 'Times New Roman', Times, serif;
              color: #000;
              margin: 0;
              padding: 0;
              background: #fff;
              font-size: 13.5px;
              line-height: 1.35;
            }
            .header { text-align: center; border-bottom: 2.5px solid #000; padding-bottom: 6px; margin-bottom: 8px; }
            .trust { font-size: 13px; font-weight: 500; }
            .college { font-size: 20px; font-weight: bold; text-transform: uppercase; margin: 3px 0; }
            .address { font-size: 12px; color: #222; }
            .title { text-align: center; font-size: 13.5px; font-weight: bold; text-transform: uppercase; padding: 4px 0; border: 1px dashed #444; margin-bottom: 8px; }
            .meta { display: grid; grid-template-columns: 1fr 1fr; row-gap: 4px; column-gap: 14px; font-size: 12.5px; margin-bottom: 8px; }
            .meta .right { text-align: right; }
            .val { border-bottom: 1.5px solid #000; font-weight: 600; padding: 0 4px; }
            table { width: 100%; border-collapse: collapse; font-size: 12px; margin-top: 6px; margin-bottom: 8px; page-break-inside: auto; break-inside: auto; }
            thead { display: table-header-group; }
            tr { page-break-inside: avoid; break-inside: avoid; }
            th, td { border: 1px solid #000; padding: 4px 6px; }
            th { background: #f2f2f2; font-weight: bold; }
            .text-center { text-align: center; }
            .text-right { text-align: right; }
            .font-bold { font-weight: bold; }
            .box { border: 1px solid #000; background: #fff; padding: 6px 8px; font-size: 12px; margin-top: 6px; margin-bottom: 6px; page-break-inside: avoid; break-inside: avoid; }
            .signatures { margin-top: 36px; display: grid; grid-template-columns: repeat(4, 1fr); gap: 16px; text-align: center; font-size: 12px; font-weight: bold; page-break-inside: avoid; break-inside: avoid; }
            .sig-line { border-top: 1.5px solid #000; padding-top: 4px; }
          </style>
        </head>
        <body onload="window.print();">
          ${printContentRef.current?.innerHTML || ""}
        </body>
      </html>
    `;

    printWindow.document.open();
    printWindow.document.write(html);
    printWindow.document.close();
  };

  const renderModeratorRows = () => {
    let sr = 1;
    const rows: React.ReactNode[] = [];

    // 1. Moderation of Examination Papers
    const modItems =
      claim.paperItems && claim.paperItems.length > 0
        ? claim.paperItems
            .filter((it) => (Number(it.theoryCount ?? it.count) || 0) > 0 || it.subject)
            .map((it) => {
              const cnt = Number(it.theoryCount ?? it.count) || 0;
              const r = Number(it.theoryRate ?? it.rate) || claim.paperRate || 20;
              return {
                id: it.id,
                subject: it.subject || "Paper Moderation",
                semester: it.semester || "Sem-3",
                count: cnt,
                rate: r,
                total: cnt * r,
              };
            })
        : claim.paperCount > 0
        ? [
            {
              id: "mod-fallback",
              subject: claim.paperSubject || "Paper Moderation",
              semester: claim.paperSemester || "Sem-3",
              count: claim.paperCount,
              rate: claim.paperRate || 20,
              total: claim.paperCount * (claim.paperRate || 20),
            },
          ]
        : [];

    const modSubtotal = modItems.reduce((acc, it) => acc + it.total, 0);
    if (modItems.length > 0) {
      const sectionSr = sr++;
      rows.push(
        <tr key="sec-mod">
          <td className="border border-black px-2 py-1 text-center font-bold">{sectionSr}</td>
          <td className="border border-black px-2 py-1 font-bold">
            Assessment & Moderation of Examination Papers
          </td>
          <td className="border border-black px-2 py-1 text-center"></td>
          <td className="border border-black px-2 py-1 text-right font-bold">
            {modSubtotal.toFixed(2)}
          </td>
        </tr>
      );
      modItems.forEach((it, idx) => {
        rows.push(
          <tr key={`mod-item-${it.id || idx}`}>
            <td className="border border-black px-2 py-1 text-center">•</td>
            <td className="border border-black px-2 py-1 pl-4">
              {it.subject} ({it.semester})
            </td>
            <td className="border border-black px-2 py-1 text-center">
              ₹{it.rate} × {it.count} papers
            </td>
            <td className="border border-black px-2 py-1 text-right font-medium">
              {it.total.toFixed(2)}
            </td>
          </tr>
        );
      });
    }

    // 2. Travel Allowance (T.A.)
    if ((claim.travelDays ?? 0) > 0 || travelTotal > 0) {
      rows.push(
        <tr key="ta-row">
          <td className="border border-black px-2 py-1 text-center font-bold">{sr++}</td>
          <td className="border border-black px-2 py-1">
            <b>Travel Allowance (T.A. Conveyance)</b>
            {claim.travelDates && (
              <span className="block text-[11px] text-gray-700">Dates: {claim.travelDates}</span>
            )}
          </td>
          <td className="border border-black px-2 py-1 text-center">
            ₹{claim.travelRate || 200} × {claim.travelDays} day(s)
          </td>
          <td className="border border-black px-2 py-1 text-right font-bold">
            {travelTotal.toFixed(2)}
          </td>
        </tr>
      );
    }

    // 3. CAP Allowance
    if ((claim.capDays ?? 0) > 0 || capTotal > 0) {
      rows.push(
        <tr key="cap-row">
          <td className="border border-black px-2 py-1 text-center font-bold">{sr++}</td>
          <td className="border border-black px-2 py-1">
            <b>Central Assessment Program (CAP) Allowance</b>
          </td>
          <td className="border border-black px-2 py-1 text-center">
            ₹{claim.capRate || 175} × {claim.capDays} day(s)
          </td>
          <td className="border border-black px-2 py-1 text-right font-bold">
            {capTotal.toFixed(2)}
          </td>
        </tr>
      );
    }

    // 4. Other Charges
    if (claim.otherAmount > 0) {
      rows.push(
        <tr key="mod-other">
          <td className="border border-black px-2 py-1 text-center font-bold">{sr++}</td>
          <td className="border border-black px-2 py-1">
            <b>Other Official Expenses / Charges</b>
            {claim.otherDescription && (
              <span className="block text-[11px] text-gray-700">{claim.otherDescription}</span>
            )}
          </td>
          <td className="border border-black px-2 py-1 text-center">Lump Sum</td>
          <td className="border border-black px-2 py-1 text-right font-bold">
            {claim.otherAmount.toFixed(2)}
          </td>
        </tr>
      );
    }

    return rows;
  };

  const renderFacultyRows = () => {
    let sr = 1;
    const rows: React.ReactNode[] = [];

    // 1. Senior Supervision
    const srDays = claim.attendedSeniorSupDays || claim.assignedSeniorSupDays || 0;
    const srRate = claim.seniorSupRate || 250;
    if (srDays > 0 || srTotal > 0) {
      rows.push(
        <tr key="sr-sup">
          <td className="border border-black px-2 py-1 text-center font-bold">{sr++}</td>
          <td className="border border-black px-2 py-1">
            <b>Senior Supervision / Chief Conductor</b>
            {claim.assignedSeniorSupDates && (
              <span className="block text-[11px] text-gray-700">
                Dates: {claim.assignedSeniorSupDates}
              </span>
            )}
          </td>
          <td className="border border-black px-2 py-1 text-center">
            ₹{srRate} × {srDays} session(s)
          </td>
          <td className="border border-black px-2 py-1 text-right font-bold">
            {(srDays * srRate).toFixed(2)}
          </td>
        </tr>
      );
    }

    // 2. Junior Supervision
    const jrDays = claim.attendedJuniorSupDays || claim.assignedJuniorSupDays || 0;
    const jrRate = claim.juniorSupRate || 150;
    if (jrDays > 0 || jrTotal > 0) {
      rows.push(
        <tr key="jr-sup">
          <td className="border border-black px-2 py-1 text-center font-bold">{sr++}</td>
          <td className="border border-black px-2 py-1">
            <b>Junior Supervision</b>
            {claim.assignedJuniorSupDates && (
              <span className="block text-[11px] text-gray-700">
                Dates: {claim.assignedJuniorSupDates}
              </span>
            )}
          </td>
          <td className="border border-black px-2 py-1 text-center">
            ₹{jrRate} × {jrDays} session(s)
          </td>
          <td className="border border-black px-2 py-1 text-right font-bold">
            {(jrDays * jrRate).toFixed(2)}
          </td>
        </tr>
      );
    }

    // 3. Assessment of Theory Papers
    const theoryItems =
      claim.paperItems && claim.paperItems.length > 0
        ? claim.paperItems
            .filter((it) => (Number(it.theoryCount ?? it.count) || 0) > 0 || (it.subject && Number(it.theoryCount ?? it.count) > 0))
            .map((it) => {
              const cnt = Number(it.theoryCount ?? it.count) || 0;
              const r = it.theoryRate || it.rate || claim.paperRate || 16;
              return {
                id: it.id,
                subject: it.subject || "Theory Paper",
                semester: it.semester || "Sem-3",
                count: cnt,
                rate: r,
                total: cnt * r,
              };
            })
        : claim.paperCount > 0
        ? [
            {
              id: "th-fallback",
              subject: claim.paperSubject || "Theory Paper",
              semester: claim.paperSemester || "Sem-3",
              count: claim.paperCount,
              rate: claim.paperRate || 16,
              total: claim.paperCount * (claim.paperRate || 16),
            },
          ]
        : [];

    const theorySubtotal = theoryItems.reduce((acc, it) => acc + it.total, 0);
    if (theoryItems.length > 0) {
      const sectionSr = sr++;
      rows.push(
        <tr key="sec-theory">
          <td className="border border-black px-2 py-1 text-center font-bold">{sectionSr}</td>
          <td className="border border-black px-2 py-1 font-bold">
            Assessment of Theory Papers
          </td>
          <td className="border border-black px-2 py-1 text-center"></td>
          <td className="border border-black px-2 py-1 text-right font-bold">
            {theorySubtotal.toFixed(2)}
          </td>
        </tr>
      );
      theoryItems.forEach((it, idx) => {
        rows.push(
          <tr key={`th-item-${it.id || idx}`}>
            <td className="border border-black px-2 py-1 text-center">•</td>
            <td className="border border-black px-2 py-1 pl-4">
              {it.subject} ({it.semester})
            </td>
            <td className="border border-black px-2 py-1 text-center">
              ₹{it.rate} × {it.count} answer books
            </td>
            <td className="border border-black px-2 py-1 text-right font-medium">
              {it.total.toFixed(2)}
            </td>
          </tr>
        );
      });
    }

    // 4. Oral With Practical / Only Practical (OWP)
    const owpItems =
      claim.paperItems && claim.paperItems.length > 0
        ? claim.paperItems
            .filter((it) => (Number(it.practicalCount !== undefined ? it.practicalCount : (it.owpCount || 0))) > 0)
            .map((it) => {
              const cnt = Number(it.practicalCount !== undefined ? it.practicalCount : (it.owpCount || 0));
              const r = it.practicalRate || it.owpRate || claim.practicalRate || claim.owpRate || 10;
              return {
                id: it.id,
                subject: it.subject || "Practical Exam",
                semester: it.semester || "Sem-3",
                count: cnt,
                rate: r,
                total: cnt * r,
              };
            })
        : (claim.practicalCount || claim.owpCount || 0) > 0
        ? [
            {
              id: "owp-fallback",
              subject: claim.owpSubject || "Practical Exam",
              semester: "Sem-3",
              count: claim.practicalCount || claim.owpCount || 0,
              rate: claim.practicalRate || claim.owpRate || 10,
              total: (claim.practicalCount || claim.owpCount || 0) * (claim.practicalRate || claim.owpRate || 10),
            },
          ]
        : [];

    const owpSubtotal = owpItems.reduce((acc, it) => acc + it.total, 0);
    if (owpItems.length > 0) {
      const sectionSr = sr++;
      rows.push(
        <tr key="sec-owp">
          <td className="border border-black px-2 py-1 text-center font-bold">{sectionSr}</td>
          <td className="border border-black px-2 py-1 font-bold">
            Oral With Practical / Only Practical (OWP)
          </td>
          <td className="border border-black px-2 py-1 text-center"></td>
          <td className="border border-black px-2 py-1 text-right font-bold">
            {owpSubtotal.toFixed(2)}
          </td>
        </tr>
      );
      owpItems.forEach((it, idx) => {
        rows.push(
          <tr key={`owp-item-${it.id || idx}`}>
            <td className="border border-black px-2 py-1 text-center">•</td>
            <td className="border border-black px-2 py-1 pl-4">
              {it.subject} ({it.semester})
            </td>
            <td className="border border-black px-2 py-1 text-center">
              ₹{it.rate} × {it.count} students
            </td>
            <td className="border border-black px-2 py-1 text-right font-medium">
              {it.total.toFixed(2)}
            </td>
          </tr>
        );
      });
    }

    // 5. Term Work Assessment (TW)
    const twItems =
      claim.paperItems && claim.paperItems.length > 0
        ? claim.paperItems
            .filter((it) => (Number(it.twCount) || 0) > 0)
            .map((it) => {
              const cnt = Number(it.twCount) || 0;
              const r = it.twRate || claim.twRate || 6;
              return {
                id: it.id,
                subject: it.subject || "Term Work",
                semester: it.semester || "Sem-3",
                count: cnt,
                rate: r,
                total: cnt * r,
              };
            })
        : claim.twCount > 0
        ? [
            {
              id: "tw-fallback",
              subject: claim.twSubject || "Term Work",
              semester: "Sem-3",
              count: claim.twCount,
              rate: claim.twRate || 6,
              total: claim.twCount * (claim.twRate || 6),
            },
          ]
        : [];

    const twSubtotal = twItems.reduce((acc, it) => acc + it.total, 0);
    if (twItems.length > 0) {
      const sectionSr = sr++;
      rows.push(
        <tr key="sec-tw">
          <td className="border border-black px-2 py-1 text-center font-bold">{sectionSr}</td>
          <td className="border border-black px-2 py-1 font-bold">
            Term Work Assessment (TW)
          </td>
          <td className="border border-black px-2 py-1 text-center"></td>
          <td className="border border-black px-2 py-1 text-right font-bold">
            {twSubtotal.toFixed(2)}
          </td>
        </tr>
      );
      twItems.forEach((it, idx) => {
        rows.push(
          <tr key={`tw-item-${it.id || idx}`}>
            <td className="border border-black px-2 py-1 text-center">•</td>
            <td className="border border-black px-2 py-1 pl-4">
              {it.subject} ({it.semester})
            </td>
            <td className="border border-black px-2 py-1 text-center">
              ₹{it.rate} × {it.count} students
            </td>
            <td className="border border-black px-2 py-1 text-right font-medium">
              {it.total.toFixed(2)}
            </td>
          </tr>
        );
      });
    }

    // 6. Oral Examination (Viva-Voce)
    const oralItems =
      claim.paperItems && claim.paperItems.length > 0
        ? claim.paperItems
            .filter((it) => (Number(it.oralCount) || 0) > 0)
            .map((it) => {
              const cnt = Number(it.oralCount) || 0;
              const r = it.oralRate || claim.oralRate || 10;
              return {
                id: it.id,
                subject: it.subject || "Oral Exam",
                semester: it.semester || "Sem-3",
                count: cnt,
                rate: r,
                total: cnt * r,
              };
            })
        : claim.oralCount && claim.oralCount > 0
        ? [
            {
              id: "oral-fallback",
              subject: "Oral Exam",
              semester: "Sem-3",
              count: claim.oralCount,
              rate: claim.oralRate || 10,
              total: claim.oralCount * (claim.oralRate || 10),
            },
          ]
        : [];

    const oralSubtotal = oralItems.reduce((acc, it) => acc + it.total, 0);
    if (oralItems.length > 0) {
      const sectionSr = sr++;
      rows.push(
        <tr key="sec-oral">
          <td className="border border-black px-2 py-1 text-center font-bold">{sectionSr}</td>
          <td className="border border-black px-2 py-1 font-bold">
            Oral Examination (Viva-Voce)
          </td>
          <td className="border border-black px-2 py-1 text-center"></td>
          <td className="border border-black px-2 py-1 text-right font-bold">
            {oralSubtotal.toFixed(2)}
          </td>
        </tr>
      );
      oralItems.forEach((it, idx) => {
        rows.push(
          <tr key={`oral-item-${it.id || idx}`}>
            <td className="border border-black px-2 py-1 text-center">•</td>
            <td className="border border-black px-2 py-1 pl-4">
              {it.subject} ({it.semester})
            </td>
            <td className="border border-black px-2 py-1 text-center">
              ₹{it.rate} × {it.count} students
            </td>
            <td className="border border-black px-2 py-1 text-right font-medium">
              {it.total.toFixed(2)}
            </td>
          </tr>
        );
      });
    }

    // 7. Project Oral Examination
    const projOralItems =
      claim.paperItems && claim.paperItems.length > 0
        ? claim.paperItems
            .filter((it) => (Number(it.projectOralCount) || 0) > 0)
            .map((it) => {
              const cnt = Number(it.projectOralCount) || 0;
              const r = it.projectOralRate || claim.projectOralRate || 25;
              return {
                id: it.id,
                subject: it.subject || "Project Viva",
                semester: it.semester || "Sem-7/8",
                count: cnt,
                rate: r,
                total: cnt * r,
              };
            })
        : claim.projectOralCount && claim.projectOralCount > 0
        ? [
            {
              id: "proj-fallback",
              subject: "Project Viva",
              semester: "Sem-7/8",
              count: claim.projectOralCount,
              rate: claim.projectOralRate || 25,
              total: claim.projectOralCount * (claim.projectOralRate || 25),
            },
          ]
        : [];

    const projOralSubtotal = projOralItems.reduce((acc, it) => acc + it.total, 0);
    if (projOralItems.length > 0) {
      const sectionSr = sr++;
      rows.push(
        <tr key="sec-proj">
          <td className="border border-black px-2 py-1 text-center font-bold">{sectionSr}</td>
          <td className="border border-black px-2 py-1 font-bold">
            Project Oral / Seminar Examination
          </td>
          <td className="border border-black px-2 py-1 text-center"></td>
          <td className="border border-black px-2 py-1 text-right font-bold">
            {projOralSubtotal.toFixed(2)}
          </td>
        </tr>
      );
      projOralItems.forEach((it, idx) => {
        rows.push(
          <tr key={`proj-item-${it.id || idx}`}>
            <td className="border border-black px-2 py-1 text-center">•</td>
            <td className="border border-black px-2 py-1 pl-4">
              {it.subject} ({it.semester})
            </td>
            <td className="border border-black px-2 py-1 text-center">
              ₹{it.rate} × {it.count} students
            </td>
            <td className="border border-black px-2 py-1 text-right font-medium">
              {it.total.toFixed(2)}
            </td>
          </tr>
        );
      });
    }

    // 8. Remuneration for M.E.
    const meItems =
      claim.paperItems && claim.paperItems.length > 0
        ? claim.paperItems
            .filter((it) => (Number(it.meCount) || 0) > 0)
            .map((it) => {
              const cnt = Number(it.meCount) || 0;
              const r = it.meRate || claim.meRate || 100;
              return {
                id: it.id,
                subject: it.subject || "Dissertation / Viva",
                semester: it.semester || "M.E.",
                count: cnt,
                rate: r,
                total: cnt * r,
              };
            })
        : claim.meCount && claim.meCount > 0
        ? [
            {
              id: "me-fallback",
              subject: "Dissertation / Viva",
              semester: "M.E.",
              count: claim.meCount,
              rate: claim.meRate || 100,
              total: claim.meCount * (claim.meRate || 100),
            },
          ]
        : [];

    const meSubtotal = meItems.reduce((acc, it) => acc + it.total, 0);
    if (meItems.length > 0) {
      const sectionSr = sr++;
      rows.push(
        <tr key="sec-me">
          <td className="border border-black px-2 py-1 text-center font-bold">{sectionSr}</td>
          <td className="border border-black px-2 py-1 font-bold">
            Remuneration for M.E. / M.Pharm Dissertation / Viva
          </td>
          <td className="border border-black px-2 py-1 text-center"></td>
          <td className="border border-black px-2 py-1 text-right font-bold">
            {meSubtotal.toFixed(2)}
          </td>
        </tr>
      );
      meItems.forEach((it, idx) => {
        rows.push(
          <tr key={`me-item-${it.id || idx}`}>
            <td className="border border-black px-2 py-1 text-center">•</td>
            <td className="border border-black px-2 py-1 pl-4">
              {it.subject} ({it.semester})
            </td>
            <td className="border border-black px-2 py-1 text-center">
              ₹{it.rate} × {it.count} candidates
            </td>
            <td className="border border-black px-2 py-1 text-right font-medium">
              {it.total.toFixed(2)}
            </td>
          </tr>
        );
      });
    }

    // 9. Term Test (Internal Assessment)
    const ttItems =
      claim.paperItems && claim.paperItems.length > 0
        ? claim.paperItems
            .filter((it) => (Number(it.ttCount) || 0) > 0)
            .map((it) => {
              const cnt = Number(it.ttCount) || 0;
              const r = it.ttRate || claim.ttRate || 4;
              return {
                id: it.id,
                subject: it.subject || "Internal Test",
                semester: it.semester || "Sem-3",
                count: cnt,
                rate: r,
                total: cnt * r,
              };
            })
        : claim.ttCount > 0
        ? [
            {
              id: "tt-fallback",
              subject: "Internal Test",
              semester: "Sem-3",
              count: claim.ttCount,
              rate: claim.ttRate || 4,
              total: claim.ttCount * (claim.ttRate || 4),
            },
          ]
        : [];

    const ttSubtotal = ttItems.reduce((acc, it) => acc + it.total, 0);
    if (ttItems.length > 0) {
      const sectionSr = sr++;
      rows.push(
        <tr key="sec-tt">
          <td className="border border-black px-2 py-1 text-center font-bold">{sectionSr}</td>
          <td className="border border-black px-2 py-1 font-bold">
            Term Test (Internal Assessment)
          </td>
          <td className="border border-black px-2 py-1 text-center"></td>
          <td className="border border-black px-2 py-1 text-right font-bold">
            {ttSubtotal.toFixed(2)}
          </td>
        </tr>
      );
      ttItems.forEach((it, idx) => {
        rows.push(
          <tr key={`tt-item-${it.id || idx}`}>
            <td className="border border-black px-2 py-1 text-center">•</td>
            <td className="border border-black px-2 py-1 pl-4">
              {it.subject} ({it.semester})
            </td>
            <td className="border border-black px-2 py-1 text-center">
              ₹{it.rate} × {it.count} students
            </td>
            <td className="border border-black px-2 py-1 text-right font-medium">
              {it.total.toFixed(2)}
            </td>
          </tr>
        );
      });
    }

    // 10. Conveyance / Other Official Allowances
    if (claim.otherAmount > 0) {
      rows.push(
        <tr key="other-charges">
          <td className="border border-black px-2 py-1 text-center font-bold">{sr++}</td>
          <td className="border border-black px-2 py-1">
            <b>Conveyance / Other Official Allowances</b>
            {claim.otherDescription && (
              <span className="block text-[11px] text-gray-700">
                {claim.otherDescription}
              </span>
            )}
          </td>
          <td className="border border-black px-2 py-1 text-center">Lump Sum</td>
          <td className="border border-black px-2 py-1 text-right font-bold">
            {claim.otherAmount.toFixed(2)}
          </td>
        </tr>
      );
    }

    return rows;
  };

  useEffect(() => {
    const origOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        onClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);

    return () => {
      document.body.style.overflow = origOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [onClose]);

  return createPortal(
    <div
      className="swal-modal-overlay transition-opacity duration-200"
      style={{
        position: "fixed",
        inset: 0,
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        width: "100vw",
        height: "100vh",
        zIndex: 999999,
        backgroundColor: "rgba(15, 23, 42, 0.75)",
        backdropFilter: "blur(4px)",
        WebkitBackdropFilter: "blur(4px)",
        overflowY: "auto",
        display: "flex",
        alignItems: "flex-start",
        justifyContent: "center",
        padding: "1rem",
        boxSizing: "border-box",
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className="relative z-10 my-4 sm:my-8 flex max-h-[92vh] w-full max-w-4xl flex-col rounded-2xl bg-white shadow-2xl ring-1 ring-black/10 dark:bg-gray-900"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header Bar */}
        <div className="flex items-center justify-between border-b border-gray-200 px-6 py-4 dark:border-gray-800">
          <div className="flex items-center gap-3">
            <div className="flex size-9 items-center justify-center rounded-xl bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-300">
              <ShieldCheck className="size-4" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-gray-800 dark:text-white/90">
                Examination Remuneration Bill
              </h2>
              <p className="text-xs text-gray-500 dark:text-gray-400">
                Official single-page statement • Approved by Exam Office
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={handlePrint}
              className="inline-flex items-center gap-1.5 rounded-lg bg-brand-500 px-3.5 py-1.5 text-xs font-medium text-white shadow-theme-xs transition hover:bg-brand-600"
            >
              <Printer className="size-3.5" />
              <span>Print / Save PDF</span>
            </button>
            <button
              onClick={onClose}
              className="rounded-lg p-1.5 text-gray-400 transition hover:bg-gray-100 hover:text-gray-700 dark:hover:bg-gray-800 dark:hover:text-gray-200"
            >
              <X className="size-5" />
            </button>
          </div>
        </div>

        {/* Scrollable Preview Container */}
        <div className="flex-1 overflow-y-auto bg-gray-100 p-6 dark:bg-gray-950/50">
          {/* A4 Sheet Container */}
          <div
            ref={printContentRef}
            className="mx-auto max-w-[210mm] border border-gray-300 bg-white p-8 text-black shadow-lg"
            style={{ fontFamily: "'Times New Roman', Times, serif" }}
          >
            {/* College Header / Banner */}
            <div className="header text-center border-b-2 border-black pb-2 mb-2">
              {collegeInfo?.bannerDataUrl || collegeInfo?.bannerUrl ? (
                <div className="flex justify-center items-center py-1">
                  <img
                    src={collegeInfo.bannerDataUrl || collegeInfo.bannerUrl}
                    alt={collegeName || "College Banner"}
                    className="max-h-[28mm] max-w-full object-contain"
                  />
                </div>
              ) : (
                <>
                  {trustName && <div className="trust text-xs tracking-wider">{trustName}</div>}
                  {collegeName && (
                    <div className="college text-xl font-bold uppercase tracking-wide my-1">
                      {collegeName}
                    </div>
                  )}
                  {address && <div className="address text-[11px] text-gray-800">{address}</div>}
                </>
              )}
            </div>

            {/* Bill Title Banner */}
            <div className="title text-center text-xs font-bold uppercase tracking-wider py-1 border border-dashed border-gray-600 mb-2 bg-gray-50/40">
              BILL FORM · {claim.sessionName || claim.examTitle || "B.PHARM SEM-VI REGULAR EXAM REGULAR"}
            </div>

            {/* Metadata Grid */}
            <div className="meta grid grid-cols-2 gap-y-1 gap-x-4 text-xs mb-2">
              <div>
                <b>Name: </b>
                <span className="val border-b border-black font-semibold px-1">
                  {claim.staffName}
                </span>
              </div>
              <div className="text-right">
                <b>Bill No: </b>
                <span className="val border-b border-black font-semibold px-1">
                  {claim.savedBillNo || "STF/" + new Date().getFullYear() + "/005"}
                </span>
              </div>

              <div>
                <b>Department: </b>
                <span className="val border-b border-black font-semibold px-1">
                  {isModerator
                    ? claim.visitingCollegeName || claim.collegeName || "External Moderator"
                    : claim.department || "Administration"}
                </span>
                {claim.employeeCode ? (
                  <span className="text-[11px] text-gray-700 ml-1">
                    (Emp Code: {claim.employeeCode})
                  </span>
                ) : null}
              </div>
              <div className="text-right">
                <b>Date: </b>
                <span className="val border-b border-black font-semibold px-1">
                  {claim.approvedAt
                    ? new Date(claim.approvedAt).toISOString().split("T")[0]
                    : claim.submittedAt
                    ? new Date(claim.submittedAt).toISOString().split("T")[0]
                    : new Date().toISOString().split("T")[0]}
                </span>
              </div>

              <div className="col-span-2 flex justify-between items-baseline pt-1">
                <span className="italic text-[11.5px] text-gray-800">
                  I submit my bill for examination work done by me as detailed below:
                </span>
                <div>
                  <b>Bank A/C No.: </b>
                  <span className="val border-b border-black font-semibold px-1 font-mono">
                    {claim.bankAccNo || "Not Specified"}
                  </span>
                </div>
              </div>
            </div>

            {/* Work Breakdown Table */}
            <table className="w-full border-collapse text-xs my-2">
              <thead>
                <tr className="bg-gray-100">
                  <th style={{ width: "32px" }} className="border border-black px-2 py-1 text-center font-bold">
                    Sr.
                  </th>
                  <th className="border border-black px-2 py-1 text-left font-bold">
                    {isModerator ? "Particulars of Moderation Work" : "Particulars of Examination Work"}
                  </th>
                  <th style={{ width: "190px" }} className="border border-black px-2 py-1 text-center font-bold">
                    Rate × Total (Students / Days)
                  </th>
                  <th style={{ width: "95px" }} className="border border-black px-2 py-1 text-right font-bold">
                    Amount (₹)
                  </th>
                </tr>
              </thead>
              <tbody>
                {isModerator ? renderModeratorRows() : renderFacultyRows()}

                <tr className="bg-gray-50 font-bold border-t-2 border-black">
                  <td colSpan={3} className="border border-black px-3 py-1.5 text-right font-bold tracking-wider">
                    GRAND TOTAL:
                  </td>
                  <td className="border border-black px-3 py-1.5 text-right font-bold text-sm">
                    ₹{claim.grandTotal.toFixed(2)}
                  </td>
                </tr>
              </tbody>
            </table>

            {/* Amount in words */}
            <div className="box border border-black bg-white p-1.5 text-xs my-2">
              <b>Amount in Words: </b>
              <span className="italic">{claim.amountInWords}</span>
            </div>

            {/* Declaration Note */}
            <div className="text-[11.5px] italic text-gray-800 my-2 leading-normal">
              Certified that the above mentioned duties were actually performed by me, and I have not claimed or received any remuneration previously for the same.
            </div>

            {/* Signature Block */}
            {isModerator ? (
              <div className="signatures mt-8 grid grid-cols-4 gap-4 text-center text-xs font-bold">
                <div>
                  <div className="sig-line border-t border-black pt-1">Signature of Moderator</div>
                </div>
                <div>
                  <div className="sig-line border-t border-black pt-1">CAP Officer / Exam Section</div>
                </div>
                <div>
                  <div className="sig-line border-t border-black pt-1">Exam In-charge / CEO</div>
                </div>
                <div>
                  <div className="sig-line border-t border-black pt-1">Principal</div>
                </div>
              </div>
            ) : (
              <div className="signatures mt-8 grid grid-cols-4 gap-4 text-center text-xs font-bold">
                <div>
                  <div className="sig-line border-t border-black pt-1">Signature of Claimant</div>
                </div>
                <div>
                  <div className="sig-line border-t border-black pt-1">H.O.D.</div>
                </div>
                <div>
                  <div className="sig-line border-t border-black pt-1">Exam In-charge / CEO</div>
                </div>
                <div>
                  <div className="sig-line border-t border-black pt-1">Principal</div>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Modal Footer */}
        <div className="flex items-center justify-between border-t border-gray-200 px-6 py-3 dark:border-gray-800">
          <div className="text-xs text-gray-500">
            Bill status: <b className="text-emerald-600">{claim.status}</b> • Reference:{" "}
            {claim.savedBillNo || claim.token}
          </div>
          <button
            onClick={onClose}
            className="rounded-lg border border-gray-300 bg-white px-4 py-1.5 text-xs font-semibold text-gray-700 hover:bg-gray-50 dark:border-gray-700 dark:bg-gray-800 dark:text-gray-300"
          >
            Close
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
}

