/** Where a problem is. Older ones have no slug. */
const problemPath = ({ _id, slug }: { _id: string; slug?: string }): string => `/problems/${slug ?? _id}`;

export default problemPath;
