import { useRef } from "react";
import { Download, Printer, X, CheckCircle, ShieldCheck } from "lucide-react";
import type { StaffClaimResponse } from "../../../services/BillingService";

interface Props {
  claim: StaffClaimResponse;
  collegeInfo?: {
    name?: string;
    trustName?: string;
    address?: string;
  };
  onClose: () => void;
}

export default function BillingClaimPdfModal({ claim, collegeInfo, onClose }: Props) {
  const printContentRef = useRef<HTMLDivElement>(null);

  const trustName = collegeInfo?.trustName || "Vishnu Waman Thakur Charitable Trust's";
  const collegeName = collegeInfo?.name || "VIVA Institute of Technology";
  const address = collegeInfo?.address || "Shirgaon, Kumbharpada, Virar (East), Dist. Palghar - 401305";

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
            .header { text-align: center; border-bottom: 2px solid #000; padding-bottom: 6px; margin-bottom: 8px; }
            .trust { font-size: 13px; font-weight: 500; }
            .college { font-size: 20px; font-weight: bold; text-transform: uppercase; margin: 3px 0; }
            .address { font-size: 12px; color: #222; }
            .title { text-align: center; font-size: 15px; font-weight: bold; text-transform: uppercase; padding: 4px 0; border-bottom: 1px dashed #444; margin-bottom: 8px; }
            .meta { display: grid; grid-template-columns: 1fr 1fr; row-gap: 4px; column-gap: 14px; font-size: 13px; margin-bottom: 8px; }
            .meta .right { text-align: right; }
            .val { border-bottom: 1.5px solid #000; font-weight: 600; padding: 0 4px; }
            table { width: 100%; border-collapse: collapse; font-size: 12.5px; margin-top: 6px; margin-bottom: 8px; page-break-inside: auto; break-inside: auto; }
            thead { display: table-header-group; }
            tr { page-break-inside: avoid; break-inside: avoid; }
            th, td { border: 1px solid #000; padding: 4px 6px; }
            th { background: #f2f2f2; font-weight: bold; }
            .text-center { text-align: center; }
            .text-right { text-align: right; }
            .font-bold { font-weight: bold; }
            .grand-row td { border-top: 2px solid #000; font-size: 14px; font-weight: bold; background: #f9f9f9; }
            .box { border: 1px solid #666; background: #fafafa; padding: 6px 8px; font-size: 12.5px; margin-top: 6px; margin-bottom: 6px; page-break-inside: avoid; break-inside: avoid; }
            .approval-badge { border: 1.5px solid #059669; background: #ecfdf5; color: #065f46; padding: 4px 10px; border-radius: 4px; font-size: 12px; font-weight: bold; display: inline-block; margin-top: 4px; }
            .signatures { margin-top: 36px; display: grid; grid-template-columns: repeat(4, 1fr); gap: 16px; text-align: center; font-size: 12.5px; font-weight: bold; page-break-inside: avoid; break-inside: avoid; }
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

  const renderModeratorRows = () => (
    <>
      {/* 1. Moderation of Papers */}
      <tr className="bg-gray-50 font-bold">
        <td colSpan={3} className="border border-black px-2 py-1">1. MODERATION OF PAPERS</td>
        <td className="border border-black px-2 py-1 text-right">₹ {paperTotal.toFixed(2)}</td>
      </tr>
      {claim.paperItems && claim.paperItems.length > 0 ? (
        claim.paperItems
          .filter((it) => (Number(it.theoryCount ?? it.count) || 0) > 0 || it.subject)
          .map((item, idx) => {
            const cnt = Number(item.theoryCount ?? item.count) || 0;
            const r = Number(item.theoryRate ?? item.rate) || claim.paperRate || 16;
            return (
              <tr key={"mod-" + (item.id || idx)}>
                <td className="border border-black px-2 py-1 text-center">{idx + 1}</td>
                <td className="border border-black px-2 py-1 pl-4">
                  {item.subject || "Moderation Work"} ({item.semester || "Sem-3"})
                </td>
                <td className="border border-black px-2 py-1 text-center">
                  ₹{r} / paper
                </td>
                <td className="border border-black px-2 py-1 text-right font-medium">
                  {(cnt * r).toFixed(2)}
                </td>
              </tr>
            );
          })
      ) : (
        <tr>
          <td className="border border-black px-2 py-1 text-center">1</td>
          <td className="border border-black px-2 py-1 pl-4">
            {claim.paperSubject || "Moderation Work"} ({claim.paperSemester || "Sem-3"})
          </td>
          <td className="border border-black px-2 py-1 text-center">
            ₹{claim.paperRate || 16} / paper
          </td>
          <td className="border border-black px-2 py-1 text-right font-medium">
            {paperTotal.toFixed(2)}
          </td>
        </tr>
      )}

      {/* 2. Travel Allowance */}
      <tr className="bg-gray-50 font-bold">
        <td colSpan={3} className="border border-black px-2 py-1">2. TRAVEL ALLOWANCE (T.A.)</td>
        <td className="border border-black px-2 py-1 text-right">₹ {travelTotal.toFixed(2)}</td>
      </tr>
      {(claim.travelDays ?? 0) > 0 ? (
        <tr>
          <td className="border border-black px-2 py-1 text-center">1</td>
          <td className="border border-black px-2 py-1 pl-4">
            Travel Allowance (Conveyance) {claim.travelDates ? `(${claim.travelDates})` : ""}
          </td>
          <td className="border border-black px-2 py-1 text-center">
            ₹{claim.travelRate || 200} / day
          </td>
          <td className="border border-black px-2 py-1 text-right font-medium">
            {travelTotal.toFixed(2)}
          </td>
        </tr>
      ) : (
        <tr>
          <td className="border border-black px-2 py-1 text-center">-</td>
          <td colSpan={2} className="border border-black px-2 py-1 pl-4 text-gray-500">No travel allowance</td>
          <td className="border border-black px-2 py-1 text-right font-medium">0.00</td>
        </tr>
      )}

      {/* 3. CAP Allowance */}
      <tr className="bg-gray-50 font-bold">
        <td colSpan={3} className="border border-black px-2 py-1">3. CENTRAL ASSESSMENT PROGRAM (CAP) ALLOWANCE</td>
        <td className="border border-black px-2 py-1 text-right">₹ {capTotal.toFixed(2)}</td>
      </tr>
      {(claim.capDays ?? 0) > 0 ? (
        <tr>
          <td className="border border-black px-2 py-1 text-center">1</td>
          <td className="border border-black px-2 py-1 pl-4">
            Central Assessment Program (CAP) Allowance
          </td>
          <td className="border border-black px-2 py-1 text-center">
            ₹{claim.capRate || 175} / day
          </td>
          <td className="border border-black px-2 py-1 text-right font-medium">
            {capTotal.toFixed(2)}
          </td>
        </tr>
      ) : (
        <tr>
          <td className="border border-black px-2 py-1 text-center">-</td>
          <td colSpan={2} className="border border-black px-2 py-1 pl-4 text-gray-500">No CAP allowance</td>
          <td className="border border-black px-2 py-1 text-right font-medium">0.00</td>
        </tr>
      )}

      {/* 4. Other Charges */}
      {claim.otherAmount > 0 && (
        <>
          <tr className="bg-gray-50 font-bold">
            <td colSpan={3} className="border border-black px-2 py-1">4. OTHER CHARGES</td>
            <td className="border border-black px-2 py-1 text-right">₹ {claim.otherAmount.toFixed(2)}</td>
          </tr>
          <tr>
            <td className="border border-black px-2 py-1 text-center">1</td>
            <td className="border border-black px-2 py-1 pl-4">
              {claim.otherDescription || "Other Allowances"}
            </td>
            <td className="border border-black px-2 py-1 text-center">
              ₹{claim.otherAmount}
            </td>
            <td className="border border-black px-2 py-1 text-right font-medium">
              {claim.otherAmount.toFixed(2)}
            </td>
          </tr>
        </>
      )}
    </>
  );

  const renderFacultyRows = () => (
    <>
      <tr>
        <td className="border border-black px-2 py-1 text-center">1</td>
        <td className="border border-black px-2 py-1">
          <b>Senior Supervision Duties</b>
          {claim.assignedSeniorSupDates && (
            <span className="block text-[11px] text-gray-700">
              Dates: {claim.assignedSeniorSupDates}
            </span>
          )}
        </td>
        <td className="border border-black px-2 py-1 text-center">
          {claim.attendedSeniorSupDays || 0} Days × ₹{claim.seniorSupRate || 250}/day
        </td>
        <td className="border border-black px-2 py-1 text-right font-medium">
          {srTotal.toFixed(2)}
        </td>
      </tr>

      <tr>
        <td className="border border-black px-2 py-1 text-center">2</td>
        <td className="border border-black px-2 py-1">
          <b>Junior Supervision / Invigilation Duties</b>
          {claim.assignedJuniorSupDates && (
            <span className="block text-[11px] text-gray-700">
              Sessions: {claim.assignedJuniorSupDates}
            </span>
          )}
        </td>
        <td className="border border-black px-2 py-1 text-center">
          {claim.attendedJuniorSupDays || 0} Sessions × ₹{claim.juniorSupRate || 150}/sess
        </td>
        <td className="border border-black px-2 py-1 text-right font-medium">
          {jrTotal.toFixed(2)}
        </td>
      </tr>

      {/* 3. Theory Assessment Items */}
      {claim.paperItems && claim.paperItems.length > 0 ? (
        claim.paperItems
          .filter((it) => (it.theoryCount !== undefined ? it.theoryCount : (it.count || 0)) > 0)
          .map((item, idx) => {
            const cnt = item.theoryCount !== undefined ? item.theoryCount : (item.count || 0);
            const r = item.theoryRate || item.rate || claim.paperRate || 16;
            return (
              <tr key={"th-" + (item.id || idx)}>
                <td className="border border-black px-2 py-1 text-center">{idx === 0 ? "3" : ""}</td>
                <td className="border border-black px-2 py-1">
                  <b>Theory Assessment: {item.subject || "Theory Paper"}</b>
                  <span className="block text-[11px] text-gray-700">
                    Semester: {item.semester || "Sem-3"}
                  </span>
                </td>
                <td className="border border-black px-2 py-1 text-center">
                  {cnt} Books × ₹{r}/book
                </td>
                <td className="border border-black px-2 py-1 text-right font-medium">
                  {(cnt * r).toFixed(2)}
                </td>
              </tr>
            );
          })
      ) : claim.paperCount > 0 ? (
        <tr>
          <td className="border border-black px-2 py-1 text-center">3</td>
          <td className="border border-black px-2 py-1">
            <b>Theory Assessment / Moderation</b>
            <span className="block text-[11px] text-gray-700">
              Subject: {claim.paperSubject || "Theory Paper"} ({claim.paperSemester || "Sem-3"})
            </span>
          </td>
          <td className="border border-black px-2 py-1 text-center">
            {claim.paperCount} Books × ₹{claim.paperRate}/book
          </td>
          <td className="border border-black px-2 py-1 text-right font-medium">
            {paperTotal.toFixed(2)}
          </td>
        </tr>
      ) : null}

      {/* 4. Term Work (TW) Items */}
      {claim.paperItems && claim.paperItems.length > 0 ? (
        claim.paperItems
          .filter((it) => (it.twCount || 0) > 0)
          .map((item, idx) => {
            const tw = item.twCount || 0;
            const twR = item.twRate || claim.twRate || 6;
            return (
              <tr key={"tw-" + (item.id || idx)}>
                <td className="border border-black px-2 py-1 text-center">{idx === 0 ? "4" : ""}</td>
                <td className="border border-black px-2 py-1">
                  <b>Term Work (TW): {item.subject || "Term Work"}</b>
                  <span className="block text-[11px] text-gray-700">
                    Semester: {item.semester || "Sem-3"}
                  </span>
                </td>
                <td className="border border-black px-2 py-1 text-center">
                  {tw} Students × ₹{twR}/student
                </td>
                <td className="border border-black px-2 py-1 text-right font-medium">
                  {(tw * twR).toFixed(2)}
                </td>
              </tr>
            );
          })
      ) : claim.twCount > 0 ? (
        <tr>
          <td className="border border-black px-2 py-1 text-center">4</td>
          <td className="border border-black px-2 py-1">
            <b>Term Work (TW)</b>
            <span className="block text-[11px] text-gray-700">
              Subject: {claim.twSubject || "Term Work"}
            </span>
          </td>
          <td className="border border-black px-2 py-1 text-center">
            {claim.twCount} Students × ₹{claim.twRate}/student
          </td>
          <td className="border border-black px-2 py-1 text-right font-medium">
            {(claim.twCount * claim.twRate).toFixed(2)}
          </td>
        </tr>
      ) : null}

      {/* 5. Practical Examination Items */}
      {claim.paperItems && claim.paperItems.length > 0 ? (
        claim.paperItems
          .filter((it) => (it.practicalCount !== undefined ? it.practicalCount : (it.owpCount || 0)) > 0)
          .map((item, idx) => {
            const cnt = item.practicalCount !== undefined ? item.practicalCount : (item.owpCount || 0);
            const r = item.practicalRate || item.owpRate || claim.owpRate || 10;
            return (
              <tr key={"pr-" + (item.id || idx)}>
                <td className="border border-black px-2 py-1 text-center">{idx === 0 ? "5" : ""}</td>
                <td className="border border-black px-2 py-1">
                  <b>Practical Examination: {item.subject || "Practical Exam"}</b>
                  <span className="block text-[11px] text-gray-700">
                    Semester: {item.semester || "Sem-3"}
                  </span>
                </td>
                <td className="border border-black px-2 py-1 text-center">
                  {cnt} Students × ₹{r}/student
                </td>
                <td className="border border-black px-2 py-1 text-right font-medium">
                  {(cnt * r).toFixed(2)}
                </td>
              </tr>
            );
          })
      ) : ((claim.practicalCount || claim.owpCount || 0) > 0) ? (
        <tr>
          <td className="border border-black px-2 py-1 text-center">5</td>
          <td className="border border-black px-2 py-1">
            <b>Practical Examination</b>
            <span className="block text-[11px] text-gray-700">
              Subject: {claim.owpSubject || "Practical Exam"}
            </span>
          </td>
          <td className="border border-black px-2 py-1 text-center">
            {claim.practicalCount || claim.owpCount} Students × ₹{claim.practicalRate || claim.owpRate || 10}/student
          </td>
          <td className="border border-black px-2 py-1 text-right font-medium">
            {(((claim.practicalCount || claim.owpCount) || 0) * (claim.practicalRate || claim.owpRate || 10)).toFixed(2)}
          </td>
        </tr>
      ) : null}

      {/* 6. Oral Examination Items */}
      {claim.paperItems && claim.paperItems.length > 0 ? (
        claim.paperItems
          .filter((it) => (it.oralCount || 0) > 0)
          .map((item, idx) => {
            const cnt = item.oralCount || 0;
            const r = item.oralRate || claim.owpRate || 10;
            return (
              <tr key={"oral-" + (item.id || idx)}>
                <td className="border border-black px-2 py-1 text-center">{idx === 0 ? "6" : ""}</td>
                <td className="border border-black px-2 py-1">
                  <b>Oral Examination: {item.subject || "Oral Exam"}</b>
                  <span className="block text-[11px] text-gray-700">
                    Semester: {item.semester || "Sem-3"}
                  </span>
                </td>
                <td className="border border-black px-2 py-1 text-center">
                  {cnt} Students × ₹{r}/student
                </td>
                <td className="border border-black px-2 py-1 text-right font-medium">
                  {(cnt * r).toFixed(2)}
                </td>
              </tr>
            );
          })
      ) : (claim.oralCount && claim.oralCount > 0) ? (
        <tr>
          <td className="border border-black px-2 py-1 text-center">6</td>
          <td className="border border-black px-2 py-1">
            <b>Oral Examination</b>
          </td>
          <td className="border border-black px-2 py-1 text-center">
            {claim.oralCount} Students × ₹{claim.oralRate || 10}/student
          </td>
          <td className="border border-black px-2 py-1 text-right font-medium">
            {(claim.oralCount * (claim.oralRate || 10)).toFixed(2)}
          </td>
        </tr>
      ) : null}

      {/* 7. Project Oral Examination Items */}
      {claim.paperItems && claim.paperItems.length > 0 ? (
        claim.paperItems
          .filter((it) => (it.projectOralCount || 0) > 0)
          .map((item, idx) => {
            const cnt = item.projectOralCount || 0;
            const r = item.projectOralRate || claim.projectOralRate || 25;
            return (
              <tr key={"proj-oral-" + (item.id || idx)}>
                <td className="border border-black px-2 py-1 text-center">{idx === 0 ? "7" : ""}</td>
                <td className="border border-black px-2 py-1">
                  <b>Project Oral Examination: {item.subject || "Project Viva"}</b>
                  <span className="block text-[11px] text-gray-700">
                    Semester: {item.semester || "Sem-7/8"}
                  </span>
                </td>
                <td className="border border-black px-2 py-1 text-center">
                  {cnt} Students × ₹{r}/student
                </td>
                <td className="border border-black px-2 py-1 text-right font-medium">
                  {(cnt * r).toFixed(2)}
                </td>
              </tr>
            );
          })
      ) : (claim.projectOralCount && claim.projectOralCount > 0) ? (
        <tr>
          <td className="border border-black px-2 py-1 text-center">7</td>
          <td className="border border-black px-2 py-1">
            <b>Project Oral Examination</b>
          </td>
          <td className="border border-black px-2 py-1 text-center">
            {claim.projectOralCount} Students × ₹{claim.projectOralRate || 25}/student
          </td>
          <td className="border border-black px-2 py-1 text-right font-medium">
            {(claim.projectOralCount * (claim.projectOralRate || 25)).toFixed(2)}
          </td>
        </tr>
      ) : null}

      {/* 8. Remuneration for M.E. Items */}
      {claim.paperItems && claim.paperItems.length > 0 ? (
        claim.paperItems
          .filter((it) => (it.meCount || 0) > 0)
          .map((item, idx) => {
            const cnt = item.meCount || 0;
            const r = item.meRate || claim.meRate || 100;
            return (
              <tr key={"me-" + (item.id || idx)}>
                <td className="border border-black px-2 py-1 text-center">{idx === 0 ? "8" : ""}</td>
                <td className="border border-black px-2 py-1">
                  <b>Remuneration for M.E. / M.Pharm: {item.subject || "Dissertation / Viva"}</b>
                  <span className="block text-[11px] text-gray-700">
                    Semester: {item.semester || "M.E."}
                  </span>
                </td>
                <td className="border border-black px-2 py-1 text-center">
                  {cnt} Candidates × ₹{r}/candidate
                </td>
                <td className="border border-black px-2 py-1 text-right font-medium">
                  {(cnt * r).toFixed(2)}
                </td>
              </tr>
            );
          })
      ) : (claim.meCount && claim.meCount > 0) ? (
        <tr>
          <td className="border border-black px-2 py-1 text-center">8</td>
          <td className="border border-black px-2 py-1">
            <b>Remuneration for M.E. / M.Pharm Dissertation / Viva</b>
          </td>
          <td className="border border-black px-2 py-1 text-center">
            {claim.meCount} Candidates × ₹{claim.meRate || 100}/candidate
          </td>
          <td className="border border-black px-2 py-1 text-right font-medium">
            {(claim.meCount * (claim.meRate || 100)).toFixed(2)}
          </td>
        </tr>
      ) : null}

      {/* 9. Internal Assessment Test Items */}
      {claim.paperItems && claim.paperItems.length > 0 ? (
        claim.paperItems
          .filter((it) => (it.ttCount || 0) > 0)
          .map((item, idx) => {
            const tt = item.ttCount || 0;
            const ttR = item.ttRate || claim.ttRate || 4;
            return (
              <tr key={"tt-" + (item.id || idx)}>
                <td className="border border-black px-2 py-1 text-center">{idx === 0 ? "9" : ""}</td>
                <td className="border border-black px-2 py-1">
                  <b>Term Test (IA): {item.subject || "Internal Test"}</b>
                  <span className="block text-[11px] text-gray-700">
                    Semester: {item.semester || "Sem-3"}
                  </span>
                </td>
                <td className="border border-black px-2 py-1 text-center">
                  {tt} Test Papers × ₹{ttR}/paper
                </td>
                <td className="border border-black px-2 py-1 text-right font-medium">
                  {(tt * ttR).toFixed(2)}
                </td>
              </tr>
            );
          })
      ) : claim.ttCount > 0 ? (
        <tr>
          <td className="border border-black px-2 py-1 text-center">9</td>
          <td className="border border-black px-2 py-1">
            <b>Internal Assessment Term Test (IA)</b>
          </td>
          <td className="border border-black px-2 py-1 text-center">
            {claim.ttCount} Papers × ₹{claim.ttRate}/paper
          </td>
          <td className="border border-black px-2 py-1 text-right font-medium">
            {(claim.ttCount * claim.ttRate).toFixed(2)}
          </td>
        </tr>
      ) : null}

      {claim.otherAmount > 0 && (
        <tr>
          <td className="border border-black px-2 py-1 text-center">10</td>
          <td className="border border-black px-2 py-1">
            <b>Conveyance / Other Official Allowances</b>
            <span className="block text-[11px] text-gray-700">
              {claim.otherDescription || "Authorized exam expenses"}
            </span>
          </td>
          <td className="border border-black px-2 py-1 text-center">Lump Sum</td>
          <td className="border border-black px-2 py-1 text-right font-medium">
            {claim.otherAmount.toFixed(2)}
          </td>
        </tr>
      )}
    </>
  );

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/60 p-4 sm:p-6 pt-3 sm:pt-6">
      <div className="relative flex max-h-[95vh] w-full max-w-4xl flex-col rounded-2xl bg-white shadow-2xl dark:bg-gray-900">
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
            {/* College Header */}
            <div className="header text-center border-b-2 border-black pb-1.5 mb-2">
              <div className="trust text-xs tracking-wider">{trustName}</div>
              <div className="college text-xl font-bold uppercase tracking-wide my-1">
                {collegeName}
              </div>
              <div className="address text-[11px] text-gray-800">{address}</div>
            </div>

            {/* Bill Title */}
            <div className="title text-center text-sm font-bold uppercase tracking-wider py-1 border-b border-dashed border-gray-600 mb-2">
              {isModerator ? "MODERATION BILL" : "REMUNERATION BILL FOR EXAM SUPERVISION & EVALUATION"}
            </div>

            {/* Metadata Grid */}
            <div className="meta grid grid-cols-2 gap-y-1 gap-x-4 text-xs mb-2">
              <div>
                <span>{isModerator ? "Moderator Name: " : "Faculty Name: "}</span>
                <span className="val border-b border-black font-semibold px-1">
                  {claim.staffName}
                </span>
                {isModerator && (
                  <span className="text-[11px] text-gray-600 ml-1">
                    ({claim.isExternal || claim.roleType === "external" ? "External" : "Internal"})
                  </span>
                )}
              </div>
              <div className="text-right">
                <span>Bill No: </span>
                <span className="val border-b border-black font-semibold px-1">
                  {claim.savedBillNo || "PROVISIONAL"}
                </span>
              </div>
              <div>
                <span>{isModerator ? "College Name: " : "Department: "}</span>
                <span className="val border-b border-black font-semibold px-1">
                  {isModerator
                    ? (claim.visitingCollegeName || claim.collegeName || "Self College") + (claim.city ? ` (${claim.city})` : "")
                    : (claim.department || "-") + (claim.employeeCode ? ` (Emp Code: ${claim.employeeCode})` : "")}
                </span>
              </div>
              <div className="text-right">
                <span>Date: </span>
                <span className="val border-b border-black font-semibold px-1">
                  {claim.approvedAt
                    ? new Date(claim.approvedAt).toLocaleDateString()
                    : new Date().toLocaleDateString()}
                </span>
              </div>
              <div>
                <span>{isModerator ? "Branch / Exam: " : "Supervision Session: "}</span>
                <span className="val border-b border-black font-semibold px-1">
                  {claim.department || claim.sessionName || "Pharmacy"}
                </span>
              </div>
              <div className="text-right">
                <span>{isModerator ? "Prepared By: " : "Approved By: "}</span>
                <span className="val border-b border-black font-semibold px-1">
                  {claim.approvedBy || "Admin"}
                </span>
              </div>
              <div className="col-span-2">
                <span>Bank Account No: </span>
                <span className="val border-b border-black font-semibold px-1">
                  {claim.bankAccNo || "-"}
                </span>
                {claim.bankName && (
                  <>
                    <span className="ml-3">Bank Name & Branch: </span>
                    <span className="val border-b border-black font-semibold px-1">
                      {claim.bankName}
                    </span>
                  </>
                )}
                {claim.ifscCode && (
                  <>
                    <span className="ml-3">IFSC: </span>
                    <span className="val border-b border-black font-semibold px-1">
                      {claim.ifscCode}
                    </span>
                  </>
                )}
              </div>
            </div>

            {/* Work Breakdown Table */}
            <table className="w-full border-collapse text-xs my-2">
              <thead>
                <tr className="bg-gray-100">
                  <th className="border border-black px-2 py-1 text-center w-8">Sr</th>
                  <th className="border border-black px-2 py-1 text-left">
                    {isModerator ? "Particulars of Moderation Work" : "Particulars of Exam Work"}
                  </th>
                  <th className="border border-black px-2 py-1 text-center w-36">Calculation / Rate</th>
                  <th className="border border-black px-2 py-1 text-right w-24">Amount (₹)</th>
                </tr>
              </thead>
              <tbody>
                {isModerator ? renderModeratorRows() : renderFacultyRows()}

                <tr className="bg-gray-100 font-bold border-t-2 border-black">
                  <td colSpan={3} className="border border-black px-3 py-1.5 text-right uppercase">
                    TOTAL BILL AMOUNT (₹):
                  </td>
                  <td className="border border-black px-3 py-1.5 text-right text-sm">
                    ₹ {claim.grandTotal.toFixed(2)}
                  </td>
                </tr>
              </tbody>
            </table>

            {/* Amount in words */}
            <div className="box border border-gray-400 bg-gray-50 p-1.5 text-xs my-1.5">
              <b>Amount in Words: </b>
              <span className="font-semibold italic">{claim.amountInWords}</span>
            </div>

            {/* Approval Badge / Verification Status */}
            <div className="mt-2 flex items-center justify-between">
              <div className="approval-badge inline-flex items-center gap-1.5 border border-emerald-600 bg-emerald-50 px-3 py-1 text-xs font-bold text-emerald-800">
                <CheckCircle className="size-3.5 text-emerald-600" />
                <span>
                  APPROVED BY EXAM OFFICE • {claim.approvedBy || "Admin"} •{" "}
                  {claim.approvedAt
                    ? new Date(claim.approvedAt).toLocaleDateString()
                    : new Date().toLocaleDateString()}
                </span>
              </div>
              <div className="text-[11px] text-gray-600 italic">
                Verified against Official Exam Supervision Ledger
              </div>
            </div>

            {/* Signature Block */}
            {isModerator ? (
              <div className="signatures mt-8 grid grid-cols-3 gap-4 text-center text-xs font-bold">
                <div>
                  <div className="sig-line border-t border-black pt-1">Signature of Moderator</div>
                  <div className="text-[10px] font-normal text-gray-600">({claim.staffName})</div>
                </div>
                <div>
                  <div className="sig-line border-t border-black pt-1">CAP Officer / Exam Section</div>
                  <div className="text-[10px] font-normal text-gray-600">Verification & Sanction</div>
                </div>
                <div>
                  <div className="sig-line border-t border-black pt-1">Principal / Director</div>
                  <div className="text-[10px] font-normal text-gray-600">{collegeName}</div>
                </div>
              </div>
            ) : (
              <div className="signatures mt-8 grid grid-cols-4 gap-4 text-center text-xs font-bold">
                <div>
                  <div className="sig-line border-t border-black pt-1">Signature of Claimant</div>
                  <div className="text-[10px] font-normal text-gray-600">({claim.staffName})</div>
                </div>
                <div>
                  <div className="sig-line border-t border-black pt-1">Senior Supervisor</div>
                  <div className="text-[10px] font-normal text-gray-600">Exam Center</div>
                </div>
                <div>
                  <div className="sig-line border-t border-black pt-1">Exam Cell In-Charge</div>
                  <div className="text-[10px] font-normal text-gray-600">Verification & Sanction</div>
                </div>
                <div>
                  <div className="sig-line border-t border-black pt-1">Principal / Director</div>
                  <div className="text-[10px] font-normal text-gray-600">{collegeName}</div>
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
    </div>
  );
}

