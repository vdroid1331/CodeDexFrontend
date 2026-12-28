import { defaultUrlTransform } from "react-markdown";

import { PROBLEM_SERVICE_URL } from "../api/config";

/** Saved images are on the problem service, with addresses like /images/two-sum-1.png */
export default function toImageUrl(url: string) {
  return url.startsWith("/images/") ? PROBLEM_SERVICE_URL + url : defaultUrlTransform(url);
}
