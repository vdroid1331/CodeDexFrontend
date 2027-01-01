import type { InterviewResult, PostKind, PostSummary, PostTopic } from "codedex-shared/contracts";

import type { IconName } from "../components/Icon";

type Topic = { name: string; icon: IconName; text: string; template: string };

/** What general posts are about. `template` is what a new one starts with. */
export const TOPICS: Record<PostTopic, Topic> = {
  interview: {
    name: "Interview",
    icon: "briefcase",
    text: "How it went, and what they asked",
    template: "## Before\n\nHow you applied, and how long it took.\n\n## Rounds\n\n1. **Online test:** \n2. **Technical:** \n\n## What I would do differently\n\n",
  },
  compensation: {
    name: "Compensation",
    icon: "money",
    text: "Offers and packages",
    template: "## About me\n\nEducation, and what I did before.\n\n## The offer\n\nBenefits, joining bonus, and how the stock is paid out.\n\n## Negotiation\n\n",
  },
  career: { name: "Career", icon: "compass", text: "Jobs, resumes and decisions", template: "" },
  study: { name: "Study", icon: "editorial", text: "Plans and what helped you learn", template: "" },
  project: { name: "Projects", icon: "code", text: "What others have built", template: "## What it does\n\n\n\n## What was hard\n\n\n\n## What I would do differently\n\n" },
  general: { name: "General", icon: "comment", text: "Everything else", template: "" },
  feedback: { name: "Feedback", icon: "megaphone", text: "What CodeDex could do better", template: "" },
};

export const KIND_NAMES: Record<PostKind, string> = { general: "General", question: "Question", solution: "Solution" };

export const RESULT_NAMES: Record<InterviewResult, string> = { offer: "Got an offer", rejected: "Rejected", waiting: "No answer yet" };

export const sectionOf = ({ kind, topic = "general" }: Pick<PostSummary, "kind" | "topic">) => (kind === "general" ? TOPICS[topic].name : kind === "thread" ? "Discussion" : KIND_NAMES[kind]);
