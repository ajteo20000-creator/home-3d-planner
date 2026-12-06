// 내부 단위는 m, 화면 표시는 cm 정수
export const mToCm = (m: number): number => Math.round(m * 100);
export const cmToM = (cm: number): number => cm / 100;
export const fmtCm = (m: number): string => `${mToCm(m)}`;
