/** "53. Maximum Subarray", or only the title of problems without a number. */
const problemName = ({ number, title }: { number?: number; title: string }): string => (number ? `${number}. ${title}` : title);

export default problemName;
