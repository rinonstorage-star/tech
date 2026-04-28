export function formatNumber(value: number): string {
    return new Intl.NumberFormat("id-ID").format(value);
}

export function formatCurrency(value: number): string {
    return `Rp${new Intl.NumberFormat("id-ID").format(value)}`;
}

export function formatDate(value: Date | null | undefined): string {
    if (!value) {
        return "-";
    }

    return new Intl.DateTimeFormat("id-ID", {
        day: "2-digit",
        month: "long",
        year: "numeric",
    }).format(value);
}

export function asInt(value: bigint | number | null | undefined): number {
    if (typeof value === "bigint") {
        return Number(value);
    }
    return Number(value ?? 0);
}
