import { useRef, useEffect, useMemo } from "react";
import { createPortal } from "react-dom";
import { Download, Printer, X, CheckCircle, ShieldCheck } from "lucide-react";
import {
  BillingService,
  getAllRoleDefinitions,
  parsePdfRules,
  parseAdditionalDuties,
  parseAdditionalDutySlots,
  resolveRoleRateFromRules,
  numberToWords,
  type StaffClaimResponse,
} from "../../../services/BillingService";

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

  const effectiveSrDays = claim.attendedSeniorSupDays || claim.assignedSeniorSupDays || 0;
  const effectiveJrDays = claim.attendedJuniorSupDays || claim.assignedJuniorSupDays || 0;
  const srTotal = effectiveSrDays * (claim.seniorSupRate || 250);
  const jrTotal = effectiveJrDays * (claim.juniorSupRate || 150);
  const travelTotal = (claim.travelDays || 0) * (claim.travelRate || 200);
  const capTotal = (claim.capDays || 0) * (claim.capRate || 175);
  const otherTotal = Number(claim.otherAmount) || 0;

  const calcPaperSum = claim.paperItems?.reduce(
    (acc, it) => acc + (Number(it.theoryCount ?? it.count) || 0) * (it.theoryRate || it.rate || claim.paperRate || (isModerator ? 20 : 16)),
    0
  ) || 0;
  const paperTotal = calcPaperSum > 0 ? calcPaperSum : (claim.paperCount || 0) * (claim.paperRate || (isModerator ? 20 : 16));

  const calcOwpSum = claim.paperItems?.reduce(
    (acc, it) =>
      acc +
      (Number(it.practicalCount !== undefined ? it.practicalCount : (it.owpCount || 0))) *
        (it.practicalRate || it.owpRate || claim.practicalRate || claim.owpRate || 10),
    0
  ) || 0;
  const owpTotal = calcOwpSum > 0 ? calcOwpSum : (claim.practicalCount || claim.owpCount || 0) * (claim.practicalRate || claim.owpRate || 10);

  const calcTwSum = claim.paperItems?.reduce(
    (acc, it) => acc + (Number(it.twCount) || 0) * (it.twRate || claim.twRate || 6),
    0
  ) || 0;
  const twTotal = calcTwSum > 0 ? calcTwSum : (claim.twCount || 0) * (claim.twRate || 6);

  const calcOralSum = claim.paperItems?.reduce(
    (acc, it) => acc + (Number(it.oralCount) || 0) * (it.oralRate || claim.oralRate || 10),
    0
  ) || 0;
  const oralTotal = calcOralSum > 0 ? calcOralSum : (claim.oralCount || 0) * (claim.oralRate || 10);

  const calcProjSum = claim.paperItems?.reduce(
    (acc, it) => acc + (Number(it.projectOralCount) || 0) * (it.projectOralRate || claim.projectOralRate || 25),
    0
  ) || 0;
  const projectOralTotal = calcProjSum > 0 ? calcProjSum : (claim.projectOralCount || 0) * (claim.projectOralRate || 25);

  const calcMeSum = claim.paperItems?.reduce(
    (acc, it) => acc + (Number(it.meCount) || 0) * (it.meRate || claim.meRate || 100),
    0
  ) || 0;
  const meTotal = calcMeSum > 0 ? calcMeSum : (claim.meCount || 0) * (claim.meRate || 100);

  const calcTtSum = claim.paperItems?.reduce(
    (acc, it) => acc + (Number(it.ttCount) || 0) * (it.ttRate || claim.ttRate || 4),
    0
  ) || 0;
  const ttTotal = calcTtSum > 0 ? calcTtSum : (claim.ttCount || 0) * (claim.ttRate || 4);

  const additionalDutyEntries = useMemo(() => {
    const map = parseAdditionalDuties(claim.additionalDutiesJson);
    const slotMap = parseAdditionalDutySlots(claim.additionalDutiesJson);
    const sets = BillingService.getPriceSets(claim.collegeId);
    const matchedSet =
      sets.find((s) => s.id === claim.priceSetId) ||
      sets.find((s) => s.isDefault) ||
      sets[0];
    const rules = parsePdfRules(matchedSet?.rulesJson);
    const defs = getAllRoleDefinitions(rules);
    const allKeys = Array.from(new Set([...Object.keys(map), ...Object.keys(slotMap)]));
    const entries: Array<{
      roleKey: string;
      label: string;
      unit: string;
      pdfRef: string;
      count: number;
      rate: number;
      total: number;
    }> = [];

    for (const roleKey of allKeys) {
      const def = defs.find((d) => d.key === roleKey);
      const slots = slotMap[roleKey];
      if (slots && slots.length > 0) {
        for (const slot of slots) {
          const cnt = Number(slot.count) || 0;
          if (cnt <= 0) continue;
          const slotCurr = slot.curriculum || claim.curriculumType || "Non-NEP";
          const slotLvl = slot.level || claim.programLevel || "UG";
          const slotHrs = slot.hours || claim.examHours || "3h";
          const rate = resolveRoleRateFromRules(rules, roleKey, {
            curriculumType: slotCurr,
            programLevel: slotLvl,
            examHours: slotHrs,
            creditTier: claim.creditTier || "over2",
            isExternal: claim.isExternal,
          });
          entries.push({
            roleKey,
            label: def?.label || roleKey,
            unit: def?.unit || "day",
            pdfRef: `${slotCurr} · ${slotLvl} · ${slotHrs}`,
            count: cnt,
            rate,
            total: cnt * rate,
          });
        }
      } else {
        const count = Number(map[roleKey]) || 0;
        if (count <= 0) continue;
        const rate = resolveRoleRateFromRules(rules, roleKey, {
          curriculumType: claim.curriculumType || "Non-NEP",
          programLevel: claim.programLevel || "UG",
          examHours: claim.examHours || "3h",
          creditTier: claim.creditTier || "over2",
          isExternal: claim.isExternal,
        });
        entries.push({
          roleKey,
          label: def?.label || roleKey,
          unit: def?.unit || "day",
          pdfRef: "",
          count,
          rate,
          total: count * rate,
        });
      }
    }
    return entries;
  }, [claim]);

  const additionalDutiesTotal = useMemo(
    () => additionalDutyEntries.reduce((s, e) => s + e.total, 0),
    [additionalDutyEntries]
  );

  const computedGrandTotal = useMemo(() => {
    const rowSum = isModerator
      ? paperTotal + travelTotal + capTotal + additionalDutiesTotal + otherTotal
      : srTotal + jrTotal + paperTotal + twTotal + owpTotal + oralTotal + projectOralTotal + meTotal + ttTotal + additionalDutiesTotal + otherTotal;
    if (claim.status === "APPROVED" && claim.grandTotal && claim.grandTotal > 0 && Math.abs(claim.grandTotal - rowSum) <= 1) {
      return claim.grandTotal;
    }
    return rowSum > 0 ? rowSum : (claim.grandTotal || 0);
  }, [claim.status, claim.grandTotal, isModerator, paperTotal, travelTotal, capTotal, additionalDutiesTotal, otherTotal, srTotal, jrTotal, twTotal, owpTotal, oralTotal, projectOralTotal, meTotal, ttTotal]);

  const computedAmountInWords = useMemo(() => {
    if (claim.amountInWords && claim.amountInWords.trim() && (claim.grandTotal || 0) > 0) {
      return claim.amountInWords;
    }
    return numberToWords(Math.round(computedGrandTotal));
  }, [claim.amountInWords, claim.grandTotal, computedGrandTotal]);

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
          <title>Bill_${claim.savedBillNo || "Preview"}_${claim.staffName}</title>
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
    let modItems =
      claim.paperItems && claim.paperItems.length > 0
        ? claim.paperItems
            .filter((it) => (Number(it.theoryCount ?? it.count) || 0) > 0 || (it.subject && (Number(it.theoryCount ?? it.count) || 0) > 0))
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
        : [];

    if (modItems.length === 0 && (claim.paperCount || 0) > 0) {
      modItems = [
        {
          id: "mod-fallback",
          subject: claim.paperSubject || "Paper Moderation",
          semester: claim.paperSemester || "Sem-3",
          count: claim.paperCount,
          rate: claim.paperRate || 20,
          total: claim.paperCount * (claim.paperRate || 20),
        },
      ];
    }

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

    // 9. Additional & Non-Teaching Duties
    additionalDutyEntries.forEach((entry, idx) => {
      rows.push(
        <tr key={`add-${entry.roleKey}-${idx}`}>
          <td className="border border-black px-2 py-1 text-center font-bold">{sr++}</td>
          <td className="border border-black px-2 py-1">
            <b>{entry.label}</b>
            {entry.pdfRef && (
              <span className="block text-[11px] text-gray-700">
                {entry.pdfRef}
              </span>
            )}
          </td>
          <td className="border border-black px-2 py-1 text-center">
            ₹{entry.rate} × {entry.count} {entry.unit}(s)
          </td>
          <td className="border border-black px-2 py-1 text-right font-bold">
            {entry.total.toFixed(2)}
          </td>
        </tr>
      );
    });

    if (rows.length === 0 && computedGrandTotal > 0) {
      rows.push(
        <tr key="mod-fallback-sanctioned">
          <td className="border border-black px-2 py-1 text-center font-bold">1</td>
          <td className="border border-black px-2 py-1 font-bold">
            Sanctioned Moderation Remuneration
            {claim.adminRemarks && (
              <span className="block text-[11px] font-normal text-gray-700 italic">
                Note: {claim.adminRemarks}
              </span>
            )}
          </td>
          <td className="border border-black px-2 py-1 text-center font-medium">Approved Remuneration</td>
          <td className="border border-black px-2 py-1 text-right font-bold">
            {computedGrandTotal.toFixed(2)}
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
    let theoryItems =
      claim.paperItems && claim.paperItems.length > 0
        ? claim.paperItems
            .filter((it) => (Number(it.theoryCount ?? it.count) || 0) > 0)
            .map((it) => {
              const cnt = Number(it.theoryCount ?? it.count) || 0;
              const r = it.theoryRate || it.rate || claim.paperRate || 16;
              return {
                id: it.id,
                subject: it.subject || claim.paperSubject || "",
                semester: it.semester || claim.paperSemester || "",
                count: cnt,
                rate: r,
                total: cnt * r,
              };
            })
        : [];

    if (theoryItems.length === 0 && (claim.paperCount || 0) > 0) {
      theoryItems = [
        {
          id: "th-fallback",
          subject: claim.paperSubject || "",
          semester: claim.paperSemester || "",
          count: claim.paperCount,
          rate: claim.paperRate || 16,
          total: claim.paperCount * (claim.paperRate || 16),
        },
      ];
    }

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
    let owpItems =
      claim.paperItems && claim.paperItems.length > 0
        ? claim.paperItems
            .filter((it) => (Number(it.practicalCount !== undefined ? it.practicalCount : (it.owpCount || 0))) > 0)
            .map((it) => {
              const cnt = Number(it.practicalCount !== undefined ? it.practicalCount : (it.owpCount || 0));
              const r = it.practicalRate || it.owpRate || claim.practicalRate || claim.owpRate || 10;
              return {
                id: it.id,
                subject: it.subject || claim.owpSubject || "",
                semester: it.semester || claim.owpSemester || claim.paperSemester || "",
                count: cnt,
                rate: r,
                total: cnt * r,
              };
            })
        : [];

    if (owpItems.length === 0 && (claim.practicalCount || claim.owpCount || 0) > 0) {
      const cnt = claim.practicalCount || claim.owpCount || 0;
      const r = claim.practicalRate || claim.owpRate || 10;
      owpItems = [
        {
          id: "owp-fallback",
          subject: claim.owpSubject || "",
          semester: claim.owpSemester || claim.paperSemester || "",
          count: cnt,
          rate: r,
          total: cnt * r,
        },
      ];
    }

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
              {it.subject} {it.semester ? `(${it.semester})` : ""}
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
    let twItems =
      claim.paperItems && claim.paperItems.length > 0
        ? claim.paperItems
            .filter((it) => (Number(it.twCount) || 0) > 0)
            .map((it) => {
              const cnt = Number(it.twCount) || 0;
              const r = it.twRate || claim.twRate || 6;
              return {
                id: it.id,
                subject: it.subject || claim.twSubject || "",
                semester: it.semester || claim.paperSemester || "",
                count: cnt,
                rate: r,
                total: cnt * r,
              };
            })
        : [];

    if (twItems.length === 0 && (claim.twCount || 0) > 0) {
      twItems = [
        {
          id: "tw-fallback",
          subject: claim.twSubject || "",
          semester: claim.paperSemester || "",
          count: claim.twCount,
          rate: claim.twRate || 6,
          total: claim.twCount * (claim.twRate || 6),
        },
      ];
    }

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
    let oralItems =
      claim.paperItems && claim.paperItems.length > 0
        ? claim.paperItems
            .filter((it) => (Number(it.oralCount) || 0) > 0)
            .map((it) => {
              const cnt = Number(it.oralCount) || 0;
              const r = it.oralRate || claim.oralRate || 10;
              return {
                id: it.id,
                subject: it.subject || "Oral Exam",
                semester: it.semester || claim.paperSemester || "",
                count: cnt,
                rate: r,
                total: cnt * r,
              };
            })
        : [];

    if (oralItems.length === 0 && (claim.oralCount || 0) > 0) {
      const cnt = claim.oralCount || 0;
      const r = claim.oralRate || 10;
      oralItems = [
        {
          id: "oral-fallback",
          subject: "Oral Exam",
          semester: claim.paperSemester || "",
          count: cnt,
          rate: r,
          total: cnt * r,
        },
      ];
    }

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
    let projOralItems =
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
        : [];

    if (projOralItems.length === 0 && (claim.projectOralCount || 0) > 0) {
      const cnt = claim.projectOralCount || 0;
      const r = claim.projectOralRate || 25;
      projOralItems = [
        {
          id: "proj-fallback",
          subject: "Project Viva",
          semester: "Sem-7/8",
          count: cnt,
          rate: r,
          total: cnt * r,
        },
      ];
    }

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
    let meItems =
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
        : [];

    if (meItems.length === 0 && (claim.meCount || 0) > 0) {
      const cnt = claim.meCount || 0;
      const r = claim.meRate || 100;
      meItems = [
        {
          id: "me-fallback",
          subject: "Dissertation / Viva",
          semester: "M.E.",
          count: cnt,
          rate: r,
          total: cnt * r,
        },
      ];
    }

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
    let ttItems =
      claim.paperItems && claim.paperItems.length > 0
        ? claim.paperItems
            .filter((it) => (Number(it.ttCount) || 0) > 0)
            .map((it) => {
              const cnt = Number(it.ttCount) || 0;
              const r = it.ttRate || claim.ttRate || 4;
              return {
                id: it.id,
                subject: it.subject || "Internal Test",
                semester: it.semester || claim.paperSemester || "",
                count: cnt,
                rate: r,
                total: cnt * r,
              };
            })
        : [];

    if (ttItems.length === 0 && (claim.ttCount || 0) > 0) {
      ttItems = [
        {
          id: "tt-fallback",
          subject: "Internal Test",
          semester: claim.paperSemester || "",
          count: claim.ttCount,
          rate: claim.ttRate || 4,
          total: claim.ttCount * (claim.ttRate || 4),
        },
      ];
    }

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

    // 9. Additional & Non-Teaching Duties
    additionalDutyEntries.forEach((entry, idx) => {
      rows.push(
        <tr key={`add-${entry.roleKey}-${idx}`}>
          <td className="border border-black px-2 py-1 text-center font-bold">{sr++}</td>
          <td className="border border-black px-2 py-1">
            <b>{entry.label}</b>
            {entry.pdfRef && (
              <span className="block text-[11px] text-gray-700">
                {entry.pdfRef}
              </span>
            )}
          </td>
          <td className="border border-black px-2 py-1 text-center">
            ₹{entry.rate} × {entry.count} {entry.unit}(s)
          </td>
          <td className="border border-black px-2 py-1 text-right font-bold">
            {entry.total.toFixed(2)}
          </td>
        </tr>
      );
    });

    if (rows.length === 0 && computedGrandTotal > 0) {
      rows.push(
        <tr key="stf-fallback-sanctioned">
          <td className="border border-black px-2 py-1 text-center font-bold">1</td>
          <td className="border border-black px-2 py-1 font-bold">
            Sanctioned Examination Remuneration
            {claim.adminRemarks && (
              <span className="block text-[11px] font-normal text-gray-700 italic">
                Note: {claim.adminRemarks}
              </span>
            )}
          </td>
          <td className="border border-black px-2 py-1 text-center font-medium">Approved Remuneration</td>
          <td className="border border-black px-2 py-1 text-right font-bold">
            {computedGrandTotal.toFixed(2)}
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
        zIndex: 99999,
        backgroundColor: "rgba(15, 23, 42, 0.75)",
        backdropFilter: "blur(4px)",
        WebkitBackdropFilter: "blur(4px)",
        overflow: "hidden",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: "1rem",
        boxSizing: "border-box",
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className="relative z-10 flex max-h-[90vh] w-full max-w-4xl flex-col rounded-2xl bg-white shadow-2xl ring-1 ring-black/10 dark:bg-gray-900"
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
                {claim.savedBillNo
                  ? `Official Bill (${claim.savedBillNo}) • Approved & Sanctioned`
                  : "Preview Bill • Approval Pending"}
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
              BILL FORM{claim.sessionName || claim.examTitle ? ` · ${claim.sessionName || claim.examTitle}` : ""}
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
                <span className="val border-b border-black font-semibold px-1 min-w-[70px] inline-block">
                  {claim.status === "APPROVED" && claim.savedBillNo
                    ? claim.savedBillNo
                    : "\u00A0\u00A0\u00A0\u00A0\u00A0\u00A0\u00A0\u00A0\u00A0\u00A0\u00A0\u00A0"}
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
                    ₹{computedGrandTotal.toFixed(2)}
                  </td>
                </tr>
              </tbody>
            </table>

            {/* Amount in words */}
            <div className="box border border-black bg-white p-1.5 text-xs my-2">
              <b>Amount in Words: </b>
              <span className="italic">{computedAmountInWords}</span>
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

