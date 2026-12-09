/** Next revision label: null→A, B→C, Z→AA, AZ→BA (base-26 over A–Z). */
export function nextRevLabel(label: string | null): string {
  if (!label) return 'A';
  const chars = label.split('');
  let i = chars.length - 1;
  while (i >= 0 && chars[i] === 'Z') { chars[i] = 'A'; i--; }
  if (i < 0) return 'A' + chars.join('');
  chars[i] = String.fromCharCode(chars[i].charCodeAt(0) + 1);
  return chars.join('');
}
