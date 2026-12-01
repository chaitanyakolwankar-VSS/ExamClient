import Client from "../api/Client.ts";

// A generic interface for the standard API response structure
export interface ApiResponse<T> {
    success: boolean;
    message: string;
    data?: T;
}

export interface PatternData {
    patternId?: string;
    patternName: string;
    description: string;
}

export interface RuleSetData {
    ruleSetId?: string;
    name: string;
    examType?: string;
    isActive: boolean;
    patternId: string;
    gradeMasterId?: string;
}

export interface GradeThreshold {
    thresholdId?: string;
    grade: string;
    gradePoint: number;
    minPercentage: number;
    maxPercentage: number;
    performanceRemark: string;
}

export interface GradeMaster {
    gradeMasterId?: string;
    name: string;
    description: string;
    thresholds: GradeThreshold[];
}

export interface RuleCondition {
    conditionId?: string;
    ruleId?: string;
    factName: string;
    operator: string;
    value: string;
}

export interface RuleAction {
    actionId?: string;
    ruleId?: string;
    actionType: string;
    calculationMode: string;
    param1Type: string;
    // These four are nullable decimal/int columns on RuleAction, so the API really can
    // return null (e.g. a "None" param, or a rule with no cap). Typing them as plain
    // numbers hid that from the compiler and blanked the rule editor on .toString().
    param1Value: number | null;
    param2Type: string;
    param2Value: number | null;
    maxLimit: number | null;
    expression?: string;
    maxTargetCount: number | null;
    target: string;
    /** AddGrace: grace is given only if every failing head/subject then passes. */
    allOrNothing?: boolean;
    /** AddGrace: JSON text of rows [{"upTo":50,"marks":2},...,{"upTo":null,"marks":10}] (upTo null = "above"). */
    graceChart?: string | null;
}

export interface Rule {
    ruleId?: string;
    ruleSetId: string;
    name: string;
    priority: number;
    isEnabled: boolean;
    stopOnSuccess: boolean;
    ordinanceSymbol?: string;
    conditions: RuleCondition[];
    actions: RuleAction[];
}

export const OrdinanceService = {
    // === Pattern Methods ===
    getPatterns: async (): Promise<PatternData[]> => {
        try {
            const response = await Client.get<ApiResponse<PatternData[]>>("/Ordinance/Patterns");
            if (response.data.success && response.data.data) {
                return response.data.data;
            }
            throw new Error(response.data.message || "Failed to fetch patterns.");
        } catch (error) {
            console.error("Error fetching patterns:", error);
            throw error;
        }
    },
    savePattern: async (pattern: PatternData): Promise<ApiResponse<PatternData>> => {
        try {
            const response = await Client.post<ApiResponse<PatternData>>("/Ordinance/Patterns", pattern);
            return response.data;
        } catch (error) {
            console.error("Error saving pattern:", error);
            throw error;
        }
    },
    updatePattern: async (pattern: PatternData): Promise<ApiResponse<object>> => {
        try {
            const response = await Client.put<ApiResponse<object>>(`/Ordinance/Patterns/${pattern.patternId}`, pattern);
            return response.data;
        } catch (error) {
            console.error("Error updating pattern:", error);
            throw error;
        }
    },
    deletePattern: async (patternId: string): Promise<ApiResponse<object>> => {
        try {
            const response = await Client.delete<ApiResponse<object>>(`/Ordinance/Patterns/${patternId}`);
            return response.data;
        } catch (error) {
            console.error("Error deleting pattern:", error);
            throw error;
        }
    },

    // === RuleSet Methods ===
    getRuleSets: async (patternId: string): Promise<RuleSetData[]> => {
        try {
            const response = await Client.get<ApiResponse<RuleSetData[]>>(`/Ordinance/RuleSets/ByPattern/${patternId}`);
            if (response.data.success && response.data.data) {
                return response.data.data;
            }
            throw new Error(response.data.message || "Failed to fetch rule sets.");
        } catch (error) {
            console.error("Error fetching rule sets:", error);
            throw error;
        }
    },
    saveRuleSet: async (ruleSet: RuleSetData): Promise<ApiResponse<RuleSetData>> => {
        try {
            const response = await Client.post<ApiResponse<RuleSetData>>("/Ordinance/RuleSets", ruleSet);
            return response.data;
        } catch (error) {
            console.error("Error saving rule set:", error);
            throw error;
        }
    },
    updateRuleSet: async (ruleSet: RuleSetData): Promise<ApiResponse<object>> => {
        try {
            const response = await Client.put<ApiResponse<object>>(`/Ordinance/RuleSets/${ruleSet.ruleSetId}`, ruleSet);
            return response.data;
        } catch (error) {
            console.error("Error updating rule set:", error);
            throw error;
        }
    },
    deleteRuleSet: async (ruleSetId: string): Promise<ApiResponse<object>> => {
        try {
            const response = await Client.delete<ApiResponse<object>>(`/Ordinance/RuleSets/${ruleSetId}`);
            return response.data;
        } catch (error) {
            console.error("Error deleting rule set:", error);
            throw error;
        }
    },

    // === Grade Master Methods ===
    getGradeMasters: async (): Promise<GradeMaster[]> => {
        try {
            const response = await Client.get<ApiResponse<GradeMaster[]>>("/Ordinance/GradeMasters");
            if (response.data.success && response.data.data) {
                return response.data.data;
            }
            throw new Error(response.data.message || "Failed to fetch grade masters.");
        } catch (error) {
            console.error("Error fetching grade masters:", error);
            throw error;
        }
    },
    saveGradeMaster: async (grade: GradeMaster): Promise<ApiResponse<GradeMaster>> => {
        try {
            const response = await Client.post<ApiResponse<GradeMaster>>("/Ordinance/GradeMasters", grade);
            return response.data;
        } catch (error) {
            console.error("Error saving grade master:", error);
            throw error;
        }
    },
    updateGradeMaster: async (grade: GradeMaster): Promise<ApiResponse<object>> => {
        try {
            const response = await Client.put<ApiResponse<object>>(`/Ordinance/GradeMasters/${grade.gradeMasterId}`, grade);
            return response.data;
        } catch (error) {
            console.error("Error updating grade master:", error);
            throw error;
        }
    },
    deleteGradeMaster: async (gradeMasterId: string): Promise<ApiResponse<object>> => {
        try {
            const response = await Client.delete<ApiResponse<object>>(`/Ordinance/GradeMasters/${gradeMasterId}`);
            return response.data;
        } catch (error) {
            console.error("Error deleting grade master:", error);
            throw error;
        }
    },

    // === Rule Methods ===
    getRules: async (ruleSetId: string): Promise<Rule[]> => {
        try {
            const response = await Client.get<ApiResponse<Rule[]>>(`/Ordinance/Rules/ByRuleSet/${ruleSetId}`);
            if (response.data.success && response.data.data) {
                return response.data.data;
            }
            throw new Error(response.data.message || "Failed to fetch rules.");
        } catch (error) {
            console.error("Error fetching rules:", error);
            throw error;
        }
    },
    saveRule: async (rule: Rule): Promise<ApiResponse<Rule>> => {
        try {
            const response = await Client.post<ApiResponse<Rule>>("/Ordinance/Rules", rule);
            return response.data;
        } catch (error) {
            console.error("Error saving rule:", error);
            throw error;
        }
    },
    updateRule: async (rule: Rule): Promise<ApiResponse<object>> => {
        try {
            const response = await Client.put<ApiResponse<object>>(`/Ordinance/Rules/${rule.ruleId}`, rule);
            return response.data;
        } catch (error) {
            console.error("Error updating rule:", error);
            throw error;
        }
    },
    deleteRule: async (ruleId: string): Promise<ApiResponse<object>> => {
        try {
            const response = await Client.delete<ApiResponse<object>>(`/Ordinance/Rules/${ruleId}`);
            return response.data;
        } catch (error) {
            console.error("Error deleting rule:", error);
            throw error;
        }
    },

    // === Metadata Methods ===
    getEngineMetadata: async (): Promise<EngineMetadata> => {
        try {
            const response = await Client.get<ApiResponse<EngineMetadata>>("/Ordinance/Metadata");
            if (response.data.success && response.data.data) {
                return response.data.data;
            }
            throw new Error(response.data.message || "Failed to fetch metadata.");
        } catch (error) {
            console.error("Error fetching metadata:", error);
            throw error;
        }
    }
};

export type FactValueKind = "count" | "marks" | "percent" | "yesno" | "number";

export interface FactDetail {
    name: string;
    label: string;
    description?: string;
    valueKind?: FactValueKind;
}

export interface ActionDetail {
    name: string;
    label: string;
    description?: string;
}

export interface EngineMetadata {
    facts: string[];
    actions: string[];
    operators: string[];
    factDetails?: FactDetail[];
    actionDetails?: ActionDetail[];
    subjectScopes?: string[];
    headTypes?: string[];
}

// === Test on a student (preview, nothing is saved) ===
export interface PreviewHead {
    head: string;
    label: string;
    outOf: number;
    pass: number;
    marksBefore: number | null;
    marksAfter: number | null;
    absent: boolean;
    grace: number;
}

export interface PreviewSubject {
    code: string;
    name: string;
    passingStrategy: "HeadWise" | "Combined";
    passedBefore: boolean;
    passedAfter: boolean;
    graceSymbol: string | null;
    heads: PreviewHead[];
}

export interface PreviewCondition {
    label: string;
    valueKind?: "count" | "marks" | "percent" | "yesno" | "number";
    operator: string;
    value: string;
    actual: string | number;
    met: boolean;
}

export interface PreviewRule {
    ruleId: string;
    name: string;
    priority: number;
    symbol: string | null;
    enabled: boolean;
    applied: boolean;
    conditions: PreviewCondition[];
    effect: string | null;
}

export interface PreviewResult {
    seatNo: string;
    studentName: string;
    examName: string;
    ruleSetName: string;
    resultBefore: string;
    resultAfter: string;
    sgpiAfter: number | null;
    subjects: PreviewSubject[];
    rules: PreviewRule[];
}

export const previewRules = async (request: { examId: string; seatNo: string }): Promise<PreviewResult> => {
    const response = await Client.post<ApiResponse<PreviewResult>>("/Ordinance/Preview", request);
    if (response.data.success && response.data.data) {
        return response.data.data;
    }
    throw new Error(response.data.message || "Could not check this seat number.");
};
