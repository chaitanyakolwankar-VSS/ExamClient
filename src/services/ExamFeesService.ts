import axios from "axios";
import apiClient from "../api/Client";

export type ExamFeeKind = "ATKT" | "REEXAM" | "REVAL";

export interface ExamFeeExamDto {
  examId: string;
  examName: string;
  kind: ExamFeeKind;
  kindLabel: string;
  hasSetup: boolean;
  opensAt: string | null;
  closesAt: string | null;
  perSubjectFee: number | null;
  applications: number;
  paid: number;
}

export interface ExamFeeCategoryRate {
  category: string;
  isExempt: boolean;
  perSubjectFee: number | null;
  fixedFee: number | null;
}

export interface ExamFeeView {
  examId: string;
  examName: string;
  kind: ExamFeeKind;
  kindLabel: string;
  exists: boolean;
  opensAt: string | null;
  closesAt: string | null;
  perSubjectFee: number | null;
  maxSubjectFee: number | null;
  fixedFee: number;
  fixedFeeLabel: string | null;
  lateFeeFrom: string | null;
  lateFee: number;
  notes: string | null;
  categoryRates: ExamFeeCategoryRate[];
  amountsLocked: boolean;
  applications: number;
  paid: number;
  knownCategories: string[];
}

export interface ExamFeeInput {
  opensAt?: string | null;
  closesAt: string;
  perSubjectFee: number;
  maxSubjectFee?: number | null;
  fixedFee: number;
  fixedFeeLabel?: string | null;
  lateFeeFrom?: string | null;
  lateFee: number;
  notes?: string | null;
  categoryRates: ExamFeeCategoryRate[];
}

export interface ExamFeePreviewRow {
  category: string | null;
  isExempt: boolean;
  examples: { subjects: number; onTime: number; late: number | null }[];
}

export interface FormWordingView {
  declaration: string;
  note: string | null;
  declarationIsDefault: boolean;
  noteIsDefault: boolean;
  defaultDeclaration: string;
  defaultNote: string;
}

export interface FormWordingInput {
  declaration?: string;
  note?: string;
  noNote: boolean;
}

/** The API answers errors with { message }; this pulls the text out. */
export const examFeesErrorMessage = (err: unknown, fallback = "Something went wrong. Please try again."): string => {
  if (axios.isAxiosError(err)) {
    const data = err.response?.data as { message?: string } | undefined;
    if (data?.message) return data.message;
  }
  return fallback;
};

export const ExamFeesService = {
  async formWording(): Promise<FormWordingView> {
    const res = await apiClient.get<FormWordingView>("/ExamFees/form-wording");
    return res.data;
  },
  async saveFormWording(input: FormWordingInput): Promise<FormWordingView> {
    const res = await apiClient.put<FormWordingView>("/ExamFees/form-wording", input);
    return res.data;
  },
  async exams(courseId: string, ayid: string): Promise<ExamFeeExamDto[]> {
    const res = await apiClient.get<ExamFeeExamDto[]>("/ExamFees/exams", { params: { courseId, ayid } });
    return res.data;
  },
  async get(examId: string): Promise<ExamFeeView> {
    const res = await apiClient.get<ExamFeeView>(`/ExamFees/${examId}`);
    return res.data;
  },
  async save(examId: string, input: ExamFeeInput): Promise<ExamFeeView> {
    const res = await apiClient.put<ExamFeeView>(`/ExamFees/${examId}`, input);
    return res.data;
  },
  async remove(examId: string): Promise<void> {
    await apiClient.delete(`/ExamFees/${examId}`);
  },
  async preview(examId: string, input: ExamFeeInput): Promise<ExamFeePreviewRow[]> {
    const res = await apiClient.post<ExamFeePreviewRow[]>(`/ExamFees/${examId}/preview`, input);
    return res.data;
  },
};
