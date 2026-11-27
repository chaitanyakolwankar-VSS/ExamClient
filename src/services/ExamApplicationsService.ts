import apiClient from "../api/Client";
import type { ExamFeeKind } from "./ExamFeesService";

export type ApplicationStatus = "Draft" | "Paid" | "Assigned" | "AssignFailed" | "Cancelled" | "Refunded";
export type ApplicationLinkState = "Not sent" | "Queued" | "Sent" | "Opened" | "Stopped";
export type PaidVia = "Online" | "Office" | "Waived";

/** One class and exam, as chosen on the Exam Applications screen. */
export interface ExamApplicationSelection {
  ayid: string;
  courseId: string;
  semester: string;
  pattern: string;
  examId: string;
}

export interface ExamApplicationSendBody extends ExamApplicationSelection {
  student?: string;
  onlyNotPaid: boolean;
}

export interface ExamApplicationSendPreview {
  students: number;
  sendable: number;
  noEmail: number;
  flagged: number;
  inactive: number;
  paid: number;
  emailed: number;
  lastSentAt: string | null;
  feesSet: boolean;
  closesAt: string | null;
}

export interface ExamApplicationSendResult {
  queued: number;
  noEmail: number;
  flagged: number;
  inactive: number;
  replaced: number;
  goTomorrow: number;
  message: string;
}

export interface ExamApplicationRow {
  stdMstId: string;
  studentId: string;
  name: string;
  email: string | null;
  category: string | null;
  linkState: ApplicationLinkState;
  linkSentAt: string | null;
  applicationId: string | null;
  status: ApplicationStatus | null;
  subjects: number;
  amount: number | null;
  receiptNo: string | null;
  paidAt: string | null;
  paidVia: PaidVia | null;
  paymentReference: string | null;
  lastPaymentStatus: string | null;
  assignError: string | null;
  paidTwice: boolean;
  note: string | null;
  inExam: boolean;
  /** In the exam with no fee recorded (registered on the ATKT/Reval Exam screen). */
  registeredByStaff: boolean;
  /** Paid and was registered, but removed on the ATKT/Reval Exam screen. */
  notInExam: boolean;
}

export interface ExamApplicationExam {
  examName: string;
  kind: ExamFeeKind;
  kindLabel: string;
  feesSet: boolean;
  closesAt: string | null;
  onlinePaymentReady: boolean;
  linksSent: number;
  applied: number;
  paid: number;
  assigned: number;
  registeredByStaff: number;
  needAttention: number;
  collected: number;
  rows: ExamApplicationRow[];
}

/** Fee status of one student for an exam, shown on the ATKT/Reval Exam screen. */
export interface ExamFeeStatus {
  stdMstId: string;
  status: "Draft" | "Paid" | "Assigned" | "AssignFailed" | "Refunded";
  paidVia: PaidVia | null;
  receiptNo: string | null;
  amount: number;
  paidAt: string | null;
}

export interface FeeReportRow {
  receiptNo: string | null;
  paidAt: string | null;
  studentId: string;
  name: string;
  exam: string;
  kindLabel: string;
  semester: string | null;
  subjects: number;
  amount: number;
  paidVia: PaidVia | null;
  reference: string | null;
  gatewayTxnId: string | null;
  status: string;
}

export interface FeeReport {
  rows: FeeReportRow[];
  total: number;
  online: number;
  office: number;
  waived: number;
}

export interface FeeReportQuery {
  from?: string;
  to?: string;
  kind?: ExamFeeKind | "";
  examId?: string;
}

const FILE_NAME = /filename\*?=(?:UTF-8'')?"?([^";]+)"?/i;

/** A file response; when the API answers with an error the blob holds its JSON, so the reason is read out of it. */
async function getBlob(url: string, params: Record<string, string | undefined>, fallbackName: string): Promise<{ blob: Blob; fileName: string }> {
  try {
    const res = await apiClient.get<Blob>(url, { params, responseType: "blob" });
    const match = FILE_NAME.exec(String(res.headers["content-disposition"] ?? ""));
    return { blob: res.data, fileName: match ? decodeURIComponent(match[1]) : fallbackName };
  } catch (err) {
    const data = (err as { response?: { data?: unknown } })?.response?.data;
    if (data instanceof Blob) {
      let message = "";
      try {
        const parsed: unknown = JSON.parse(await data.text());
        message = typeof parsed === "string" ? parsed : ((parsed as { message?: string })?.message ?? "");
      } catch {
        /* not JSON: the fallback wording is used */
      }
      throw { response: { data: { message } } };
    }
    throw err;
  }
}

/** Saves a downloaded file under this name. */
export function saveBlob(blob: Blob, fileName: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** The student site as this browser sees it; the API only accepts an address it already trusts. */
const appUrl = () => `${window.location.origin}${import.meta.env.BASE_URL}`.replace(/\/+$/, "");

/** Conduct Exam > Exam Applications (api/ExamApplications and api/StudentLinks/examapplications). */
export const ExamApplicationsService = {
  async preview(p: ExamApplicationSendBody): Promise<ExamApplicationSendPreview> {
    const res = await apiClient.post<ExamApplicationSendPreview>("/StudentLinks/examapplications/preview", {
      ...p,
      student: p.student?.trim() || null,
      appUrl: appUrl(),
    });
    return res.data;
  },
  async sendLinks(p: ExamApplicationSendBody): Promise<ExamApplicationSendResult> {
    const res = await apiClient.post<ExamApplicationSendResult>("/StudentLinks/examapplications", {
      ...p,
      student: p.student?.trim() || null,
      appUrl: appUrl(),
    });
    return res.data;
  },
  async exam(examId: string): Promise<ExamApplicationExam> {
    return (await apiClient.get<ExamApplicationExam>(`/ExamApplications/exam/${examId}`)).data;
  },
  async feeStatus(examId: string): Promise<ExamFeeStatus[]> {
    return (await apiClient.get<ExamFeeStatus[]>(`/ExamApplications/exam/${examId}/fee-status`)).data;
  },
  async recordOfficeFee(examId: string, stdMstId: string, text: string): Promise<ExamApplicationRow> {
    return (await apiClient.post<ExamApplicationRow>(`/ExamApplications/exam/${examId}/student/${stdMstId}/office`, { text })).data;
  },
  async markPaidAtOffice(applicationId: string, text: string): Promise<ExamApplicationRow> {
    return (await apiClient.post<ExamApplicationRow>(`/ExamApplications/${applicationId}/office`, { text })).data;
  },
  async cancel(applicationId: string, text: string): Promise<ExamApplicationRow> {
    return (await apiClient.post<ExamApplicationRow>(`/ExamApplications/${applicationId}/cancel`, { text })).data;
  },
  async assign(applicationId: string): Promise<ExamApplicationRow> {
    return (await apiClient.post<ExamApplicationRow>(`/ExamApplications/${applicationId}/assign`)).data;
  },
  async refundDone(applicationId: string, text: string): Promise<ExamApplicationRow> {
    return (await apiClient.post<ExamApplicationRow>(`/ExamApplications/${applicationId}/refund-done`, { text })).data;
  },
  receipt(applicationId: string) {
    return getBlob(`/ExamApplications/${applicationId}/receipt`, {}, "Application-and-receipt.pdf");
  },
  async report(q: FeeReportQuery): Promise<FeeReport> {
    const res = await apiClient.get<FeeReport>("/ExamApplications/report", {
      params: { from: q.from || undefined, to: q.to || undefined, kind: q.kind || undefined, examId: q.examId || undefined },
    });
    return res.data;
  },
  reportExcel(q: FeeReportQuery) {
    return getBlob(
      "/ExamApplications/report/excel",
      { from: q.from || undefined, to: q.to || undefined, kind: q.kind || undefined, examId: q.examId || undefined },
      "Exam-fee-report.xlsx",
    );
  },
};
