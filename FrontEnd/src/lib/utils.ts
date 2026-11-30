export { cn } from "cn";

export function formatCurrency(value: number | undefined | null): string {
    if (value === undefined || value === null || Number.isNaN(value)) return "0 ₫";
    return new Intl.NumberFormat("vi-VN", {
        style: "currency",
        currency: "VND",
    }).format(value);
}

export function formatDate(value: string | Date | undefined | null): string {
    if (!value) return "—";
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return "—";
    return new Intl.DateTimeFormat("vi-VN", {
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
    }).format(date);
}
export const SERVER_URL = (import.meta.env.VITE_API_URL || "http://localhost:5000/api").replace(
    /\/api$/,
    "",
);
export function getCoverUrl(path?: string) {
    if (!path) return "";
    if (path.startsWith("http://") || path.startsWith("https://")) return path;
    return `${SERVER_URL}${path.startsWith("/") ? path : `/${path}`}`;
}
