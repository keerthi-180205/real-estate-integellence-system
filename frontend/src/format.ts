export const titleCase = (text: string) => text.replace(/\b[a-z]/g, (letter) => letter.toUpperCase());

export const crore = (value: number) => `₹${value.toFixed(2)} Cr`;

export const whole = (value: number) => Math.round(value).toLocaleString("en-IN");
