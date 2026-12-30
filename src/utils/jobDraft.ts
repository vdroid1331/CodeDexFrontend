import type { InterviewResult, Job, Pay, PostTopic } from "codedex-shared/contracts";

/** As it is written. Numbers become numbers when it is sent. */
export type JobDraft = Record<"company" | "role" | "location" | "experience" | "result" | "currency" | "base" | "bonus" | "stock", string>;

export const toDraft = (job?: Job): JobDraft => ({
  company: job?.company ?? "",
  role: job?.role ?? "",
  location: job?.location ?? "",
  experience: job?.experience?.toString() ?? "",
  result: job?.result ?? "",
  currency: job?.pay?.currency ?? "INR",
  base: job?.pay?.base.toString() ?? "",
  bonus: job?.pay?.bonus.toString() ?? "",
  stock: job?.pay?.stock.toString() ?? "",
});

export function toJob(topic: PostTopic, draft: JobDraft): Job {
  const { company, role, location, experience, result, currency, base, bonus, stock } = draft;
  return {
    company,
    role,
    ...(location.trim() && { location }),
    ...(experience && { experience: Number(experience) }),
    ...(topic === "interview" && result && { result: result as InterviewResult }),
    ...(topic === "compensation" && { pay: { currency: currency as Pay["currency"], base: Number(base), bonus: Number(bonus), stock: Number(stock) } }),
  };
}
