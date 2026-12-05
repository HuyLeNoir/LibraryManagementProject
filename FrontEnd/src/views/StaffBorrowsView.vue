<script setup lang="ts">
import { computed, onMounted, ref } from "vue";

import { AlertCircle, ClipboardList, Search, Trash2 } from "@lucide/vue";
import { muonSachAPI } from "@/services/api";
import { formatCurrency, formatDate } from "@/lib/utils";
import {
    TinhTrangMuonSach,
    type BorrowConfig,
    type Pagination,
    type TheoDoiMuonSach,
} from "@/types";
import StatusBadge from "@/components/common/StatusBadge.vue";
import ConfirmDialog from "@/components/common/ConfirmDialog.vue";
import PaginationBar from "@/components/common/PaginationBar.vue";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Alert, AlertDescription } from "@/components/ui/alert";
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/components/ui/select";
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from "@/components/ui/table";
import { useRoute } from "vue-router";

const borrows = ref<TheoDoiMuonSach[]>([]);
const pagination = ref<Pagination>({ page: 1, limit: 10, total: 0, totalPages: 1 });
const keyword = ref("");
const isLoading = ref(false);
const errorMessage = ref("");

type TinhTrangKey = keyof typeof TinhTrangMuonSach;

const route = useRoute();
function parseTinhTrangFromQuery(queryValue: unknown): string {
    if (typeof queryValue === "string" && queryValue in TinhTrangMuonSach) {
        return TinhTrangMuonSach[queryValue as TinhTrangKey]; // Trả về 'đang chờ duyệt'
    }
    return "ALL";
}
const queryTinhTrang = (route.query.tinhTrang ?? route.query.TinhTrang) as string | undefined;
const selectedStatus = ref<string>(parseTinhTrangFromQuery(queryTinhTrang));

const statusOptions = Object.values(TinhTrangMuonSach);

// Delete dialog
const deleteDialogOpen = ref(false);
const deletingItem = ref<TheoDoiMuonSach | null>(null);
const isDeleting = ref(false);

async function fetchBorrows(page = 1) {
    isLoading.value = true;
    errorMessage.value = "";
    try {
        const res = await muonSachAPI.getAll({
            page,
            limit: pagination.value.limit,
            keyword: keyword.value.trim() || undefined,
            tinhtrang: selectedStatus.value === "ALL" ? undefined : selectedStatus.value,
        });
        borrows.value = res.data || [];
        if (res.pagination) pagination.value = res.pagination;
    } catch (error) {
        errorMessage.value =
            error instanceof Error ? error.message : "Không thể tải danh sách mượn";
    } finally {
        isLoading.value = false;
    }
}
async function fetchBorrowConfig() {
    isBorrowConfigLoading.value = true;
    borrowConfigError.value = "";
    try {
        const res = await muonSachAPI.getBorrowConfig();
        borrowConfig.value = res.data;
    } catch (error) {
        borrowConfigError.value =
            error instanceof Error ? error.message : "Không thể tải cấu hình phí phạt";
    } finally {
        isBorrowConfigLoading.value = false;
    }
}
function toDateInput(value?: string | null): string {
    if (!value) return "";
    const d = new Date(value);
    if (Number.isNaN(d.getTime())) return "";

    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");

    return `${year}-${month}-${day}`;
}
const detailDialogOpen = ref(false);

const selectedBorrow = ref<TheoDoiMuonSach | null>(null);
const borrowConfig = ref<BorrowConfig | null>(null);
const isBorrowConfigLoading = ref(false);
const borrowConfigError = ref("");
const returnDialogOpen = ref(false);
const returningBorrow = ref<TheoDoiMuonSach | null>(null);
const returnCondition = ref("false");
const returnDialogDate = ref(new Date());
const isReturning = ref(false);
const returnErrorMessage = ref("");

const invoiceDialogOpen = ref(false);
const invoiceBorrow = ref<TheoDoiMuonSach | null>(null);
const daysOverdue = computed((): number | null => {
    const MS_PER_DAY = 24 * 60 * 60 * 1000;
    const borrow = invoiceBorrow.value;
    if (!borrow?.NGAYDUKIENTRA || !borrow?.NGAYTRA) {
        return null;
    }

    const dueMs = new Date(borrow.NGAYDUKIENTRA).getTime();
    const returnMs = new Date(borrow.NGAYTRA).getTime();

    if (Number.isNaN(dueMs) || Number.isNaN(returnMs)) {
        return null;
    }

    if (returnMs <= dueMs) {
        return 0;
    }

    return Math.ceil((returnMs - dueMs) / MS_PER_DAY);
});

const lateFeeAmount = computed(() => {
    if (!borrowConfig.value || daysOverdue.value === null) return null;
    return daysOverdue.value * borrowConfig.value.LATE_FEE_PER_DAY;
});

const damageCompensation = computed(() => {
    if (!invoiceBorrow.value) return null;
    if (invoiceBorrow.value.TINHTRANG !== TinhTrangMuonSach.SachHuHongHoacMat) return 0;
    return invoiceBorrow.value.DONGIA ?? null;
});

const calculatedPenalty = computed(() => {
    if (lateFeeAmount.value === null || damageCompensation.value === null) return null;
    return lateFeeAmount.value + damageCompensation.value;
});

const hasPenaltyBreakdownMismatch = computed(() => {
    const recordedPenalty = invoiceBorrow.value?.TIENPHAT;
    return (
        calculatedPenalty.value !== null &&
        recordedPenalty != null &&
        calculatedPenalty.value !== recordedPenalty
    );
});
function openDetailDialog(item: TheoDoiMuonSach) {
    selectedBorrow.value = item;
    detailDialogOpen.value = true;
}

function openReturnDialog(item: TheoDoiMuonSach) {
    returningBorrow.value = item;
    returnCondition.value = "false";
    returnDialogDate.value = new Date();
    returnErrorMessage.value = "";
    returnDialogOpen.value = true;
}

async function confirmReturn() {
    if (!returningBorrow.value) return;
    isReturning.value = true;
    returnErrorMessage.value = "";
    try {
        await muonSachAPI.return(
            returningBorrow.value.MADOCGIA,
            returningBorrow.value.MASACH,
            returnCondition.value === "true",
        );
        returnDialogOpen.value = false;
        await fetchBorrows(pagination.value.page);
    } catch (error) {
        returnErrorMessage.value =
            error instanceof Error ? error.message : "Xác nhận trả sách thất bại";
    } finally {
        isReturning.value = false;
    }
}

function openInvoiceDialog(item: TheoDoiMuonSach) {
    invoiceBorrow.value = item;
    invoiceDialogOpen.value = true;
}

function openDeleteDialog(item: TheoDoiMuonSach) {
    deletingItem.value = item;
    deleteDialogOpen.value = true;
}

async function confirmDelete() {
    if (!deletingItem.value) return;
    isDeleting.value = true;
    try {
        await muonSachAPI.delete(deletingItem.value.MADOCGIA, deletingItem.value.MASACH);
        deleteDialogOpen.value = false;
        await fetchBorrows(pagination.value.page);
    } catch (error) {
        errorMessage.value = error instanceof Error ? error.message : "Xóa phiếu mượn thất bại";
    } finally {
        isDeleting.value = false;
    }
}

onMounted(() => {
    fetchBorrows(1);
    fetchBorrowConfig();
});
</script>

<template>
    <div class="space-y-6 px-6">
        <div class="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <div>
                <h1 class="text-2xl font-semibold tracking-tight">Theo dõi mượn sách</h1>
                <p class="text-sm text-muted-foreground">
                    Quản lý và cập nhật trạng thái mượn/trả sách
                </p>
            </div>

            <div class="flex flex-col gap-2 sm:flex-row sm:items-center">
                <form class="flex gap-2" @submit.prevent="fetchBorrows(1)">
                    <div class="relative w-full sm:w-56">
                        <Search class="absolute top-2.5 left-2.5 h-4 w-4 text-muted-foreground" />
                        <Input
                            v-model="keyword"
                            placeholder="Tìm mã, tên sách, đọc giả..."
                            class="pl-8"
                        />
                    </div>
                    <Button type="submit" variant="outline">Tìm</Button>
                </form>

                <div class="w-full sm:w-52">
                    <Select v-model="selectedStatus" @update:model-value="fetchBorrows(1)">
                        <SelectTrigger class="w-full">
                            <SelectValue placeholder="Lọc trạng thái" />
                        </SelectTrigger>
                        <SelectContent>
                            <SelectItem value="ALL">Tất cả trạng thái</SelectItem>
                            <SelectItem
                                v-for="status in statusOptions"
                                :key="status"
                                :value="status"
                            >
                                {{ status }}
                            </SelectItem>
                        </SelectContent>
                    </Select>
                </div>
            </div>
        </div>

        <Alert v-if="errorMessage" variant="destructive">
            <AlertCircle class="h-4 w-4" />
            <AlertDescription>{{ errorMessage }}</AlertDescription>
        </Alert>

        <div v-if="isLoading" class="space-y-2 rounded-lg border border-border bg-card p-4">
            <Skeleton v-for="i in 5" :key="i" class="h-10 w-full" />
        </div>

        <div
            v-else-if="borrows.length === 0"
            class="flex flex-col items-center justify-center rounded-lg border border-dashed border-border bg-card py-14 text-center"
        >
            <ClipboardList class="mb-3 h-10 w-10 text-muted-foreground" />
            <p class="text-base font-medium">Không có phiếu mượn nào</p>
        </div>

        <div v-else class="rounded-lg border border-border bg-card">
            <Table>
                <TableHeader>
                    <TableRow>
                        <TableHead>Đọc giả</TableHead>
                        <TableHead>Sách</TableHead>
                        <TableHead>Ngày mượn</TableHead>
                        <TableHead>Ngày trả dự kiến</TableHead>
                        <TableHead>Trạng thái</TableHead>
                        <TableHead>Chi tiết</TableHead>
                        <TableHead class="text-right">Thao tác</TableHead>
                    </TableRow>
                </TableHeader>
                <TableBody>
                    <TableRow
                        class="cursor-pointerr"
                        v-for="item in borrows"
                        :key="`${item.MADOCGIA}-${item.MASACH}`"
                    >
                        <TableCell>
                            <div class="font-medium">{{ item.MADOCGIA }}</div>
                            <div class="text-xs text-muted-foreground">
                                {{ item.TENDOCGIA || "—" }}
                            </div>
                        </TableCell>
                        <TableCell>
                            <div class="font-medium">{{ item.MASACH }}</div>
                            <div class="text-xs text-muted-foreground">
                                {{ item.TENSACH || "—" }}
                            </div>
                        </TableCell>
                        <TableCell>{{ formatDate(item.NGAYMUON) }}</TableCell>
                        <TableCell>{{ formatDate(item.NGAYDUKIENTRA) }}</TableCell>
                        <TableCell>
                            <StatusBadge :status="item.TINHTRANG" />
                        </TableCell>
                        <TableCell>
                            <div class="flex flex-wrap gap-1">
                                <Button
                                    v-if="
                                        item.TINHTRANG !== TinhTrangMuonSach.DaTra &&
                                        item.TINHTRANG !== TinhTrangMuonSach.TraQuaThoiHan &&
                                        item.TINHTRANG !== TinhTrangMuonSach.SachHuHongHoacMat
                                    "
                                    variant="outline"
                                    size="xs"
                                    @click="openDetailDialog(item)"
                                >
                                    Xem chi tiết
                                </Button>
                                <Button
                                    v-else
                                    variant="outline"
                                    size="xs"
                                    @click="openInvoiceDialog(item)"
                                >
                                    Hóa đơn
                                </Button>
                            </div>
                        </TableCell>
                        <TableCell class="text-right">
                            <div class="flex justify-end items-center gap-1">
                                <div
                                    v-if="item.TINHTRANG == TinhTrangMuonSach.DangChoDuyet"
                                    class="flex gap-1"
                                >
                                    <Button
                                        variant="outline"
                                        size="xs"
                                        class="cursor-pointer"
                                        @click="
                                            () => {
                                                muonSachAPI.approve(item.MADOCGIA, item.MASACH);
                                                fetchBorrows(1);
                                            }
                                        "
                                    >
                                        Duyệt
                                    </Button>
                                    <Button
                                        variant="destructive"
                                        size="xs"
                                        class="cursor-pointer"
                                        @click="
                                            () => {
                                                muonSachAPI.reject(item.MADOCGIA, item.MASACH);
                                                fetchBorrows(1);
                                            }
                                        "
                                    >
                                        Từ chối
                                    </Button>
                                </div>
                                <Button
                                    v-if="item.TINHTRANG == TinhTrangMuonSach.ChoNhanSach"
                                    class="cursor-pointer"
                                    variant="outline"
                                    @click="
                                        () => {
                                            muonSachAPI.receive(item.MADOCGIA, item.MASACH);
                                            fetchBorrows(1);
                                        }
                                    "
                                    size="xs"
                                >
                                    Xác nhận đã giao sách
                                </Button>
                                <Button
                                    class="cursor-pointer"
                                    v-else-if="
                                        item.TINHTRANG == TinhTrangMuonSach.DangMuon ||
                                        item.TINHTRANG == TinhTrangMuonSach.DangMuonQuaThoiHan
                                    "
                                    variant="outline"
                                    @click="openReturnDialog(item)"
                                    size="xs"
                                >
                                    Xác nhận đã trả sách
                                </Button>
                                <!-- <Button
                                    class="cursor-pointer"
                                    variant="ghost"
                                    size="icon-sm"
                                    @click="openDeleteDialog(item)"
                                >
                                    <Trash2 class="h-4 w-4 text-destructive" />
                                </Button> -->
                            </div>
                        </TableCell>
                    </TableRow>
                </TableBody>
            </Table>
        </div>

        <PaginationBar :pagination="pagination" @change="fetchBorrows" />
    </div>

    <Dialog v-model:open="detailDialogOpen">
        <DialogContent class="sm:max-w-lg">
            <DialogHeader>
                <DialogTitle>
                    Chi tiết phiếu mượn ({{ selectedBorrow?.MADOCGIA }} -
                    {{ selectedBorrow?.MASACH }})
                </DialogTitle>
                <DialogDescription>
                    Thông tin trạng thái, ngày mượn/trả và tiền phạt.
                </DialogDescription>
            </DialogHeader>

            <div v-if="selectedBorrow" class="space-y-4">
                <div class="space-y-2">
                    <Label>Trạng thái</Label>
                    <Input
                        readonly
                        class="bg-muted/50 focus-visible:ring-0"
                        :model-value="selectedBorrow.TINHTRANG"
                    />
                </div>

                <div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div class="space-y-2">
                        <Label>Ngày mượn</Label>
                        <Input
                            type="date"
                            readonly
                            class="pointer-events-none bg-muted/50 focus-visible:ring-0"
                            :model-value="toDateInput(selectedBorrow.NGAYMUON)"
                        />
                    </div>

                    <div class="space-y-2">
                        <Label>Ngày dự kiến trả</Label>
                        <Input
                            type="date"
                            readonly
                            class="pointer-events-none bg-muted/50 focus-visible:ring-0"
                            :model-value="toDateInput(selectedBorrow.NGAYDUKIENTRA)"
                        />
                    </div>
                </div>

                <div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div class="space-y-2">
                        <Label>Ngày trả thực tế</Label>
                        <Input
                            type="date"
                            readonly
                            class="pointer-events-none bg-muted/50 focus-visible:ring-0"
                            :model-value="toDateInput(selectedBorrow.NGAYTRA)"
                        />
                    </div>

                    <div class="space-y-2">
                        <Label>Tiền phạt (VND)</Label>
                        <Input
                            readonly
                            class="bg-muted/50 focus-visible:ring-0"
                            :model-value="formatCurrency(selectedBorrow.TIENPHAT || 0)"
                        />
                    </div>
                </div>
            </div>

            <DialogFooter>
                <Button type="button" variant="outline" @click="detailDialogOpen = false">
                    Đóng
                </Button>
            </DialogFooter>
        </DialogContent>
    </Dialog>
    <Dialog v-model:open="returnDialogOpen">
        <DialogContent class="sm:max-w-lg">
            <DialogHeader>
                <DialogTitle>Xác nhận trả sách</DialogTitle>
                <DialogDescription>
                    Kiểm tra thông tin mượn và tình trạng sách trước khi xác nhận.
                </DialogDescription>
            </DialogHeader>

            <div v-if="returningBorrow" class="space-y-4">
                <div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div class="space-y-2">
                        <Label>Ngày mượn</Label>
                        <Input
                            type="date"
                            readonly
                            class="pointer-events-none bg-muted/50 focus-visible:ring-0"
                            :model-value="toDateInput(returningBorrow.NGAYMUON)"
                        />
                    </div>
                    <div class="space-y-2">
                        <Label>Ngày dự kiến trả</Label>
                        <Input
                            type="date"
                            readonly
                            class="pointer-events-none bg-muted/50 focus-visible:ring-0"
                            :model-value="toDateInput(returningBorrow.NGAYDUKIENTRA)"
                        />
                    </div>
                </div>

                <div class="space-y-2">
                    <Label>Ngày trả</Label>
                    <p class="rounded-md border bg-muted/50 px-3 py-2 text-sm">
                        {{ formatDate(returnDialogDate) }}
                    </p>
                </div>

                <div class="space-y-2">
                    <Label>Tình trạng sách</Label>
                    <Select v-model="returnCondition">
                        <SelectTrigger>
                            <SelectValue placeholder="Chọn tình trạng sách" />
                        </SelectTrigger>
                        <SelectContent>
                            <SelectItem value="false">Sách toàn vẹn</SelectItem>
                            <SelectItem value="true">Hư hỏng, mất</SelectItem>
                        </SelectContent>
                    </Select>
                </div>

                <Alert v-if="returnErrorMessage" variant="destructive">
                    <AlertCircle class="h-4 w-4" />
                    <AlertDescription>{{ returnErrorMessage }}</AlertDescription>
                </Alert>
            </div>

            <DialogFooter>
                <Button
                    type="button"
                    variant="outline"
                    :disabled="isReturning"
                    @click="returnDialogOpen = false"
                >
                    Hủy
                </Button>
                <Button type="button" :disabled="isReturning" @click="confirmReturn">
                    {{ isReturning ? "Đang xác nhận..." : "Xác nhận" }}
                </Button>
            </DialogFooter>
        </DialogContent>
    </Dialog>
    <!-- <Dialog v-model:open="invoiceDialogOpen">
        <DialogContent class="sm:max-w-lg">
            <DialogHeader>
                <DialogTitle>
                    Chi tiết hóa đơn
                    <span v-if="invoiceBorrow">
                        ({{ invoiceBorrow.MADOCGIA }} - {{ invoiceBorrow.MASACH }})
                    </span>
                </DialogTitle>
                <DialogDescription
                    >Thông tin ngày mượn, ngày trả và các khoản phí.</DialogDescription
                >
            </DialogHeader>

            <div v-if="invoiceBorrow" class="space-y-4">
                <div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div class="space-y-1">
                        <Label>Ngày mượn</Label>
                        <p class="rounded-md border bg-muted/50 px-3 py-2 text-sm">
                            {{ formatDate(invoiceBorrow.NGAYMUON) }}
                        </p>
                    </div>
                    <div class="space-y-1">
                        <Label>Ngày trả</Label>
                        <p class="rounded-md border bg-muted/50 px-3 py-2 text-sm">
                            {{ formatDate(invoiceBorrow.NGAYTRA) }}
                        </p>
                    </div>
                </div>
                <div class="divide-y rounded-md border">
                    <div class="flex justify-between gap-4 px-3 py-2 text-sm">
                        <span class="text-muted-foreground">Phí mượn</span>
                        <span class="font-medium">
                            {{ formatCurrency(invoiceBorrow.PHIMUON) }}
                        </span>
                    </div>
                    <div class="flex justify-between gap-4 px-3 py-2 text-sm">
                        <span class="text-muted-foreground">Tiền phạt</span>
                        <span class="font-medium">
                            {{ formatCurrency(invoiceBorrow.TIENPHAT || 0) }}
                        </span>
                    </div>
                    <div class="flex justify-between gap-4 px-3 py-2 text-sm font-semibold">
                        <span>Tổng</span>
                        <span>{{ formatCurrency(invoiceBorrow.TONGTIEN || 0) }}</span>
                    </div>
                </div>
            </div>

            <DialogFooter>
                <Button type="button" variant="outline" @click="invoiceDialogOpen = false">
                    Đóng
                </Button>
            </DialogFooter>
        </DialogContent>
    </Dialog> -->
    <Dialog v-model:open="invoiceDialogOpen">
        <DialogContent class="sm:max-w-lg">
            <DialogHeader>
                <DialogTitle>
                    Chi tiết hóa đơn
                    <span v-if="invoiceBorrow">
                        ({{ invoiceBorrow.MASACH
                        }}<template v-if="invoiceBorrow.TENSACH">
                            — {{ invoiceBorrow.TENSACH }} </template
                        >)
                    </span>
                </DialogTitle>
                <DialogDescription
                    >Ngày mượn trả và các khoản phí của phiếu mượn.</DialogDescription
                >
            </DialogHeader>

            <div v-if="invoiceBorrow" class="space-y-4">
                <div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div class="space-y-2">
                        <Label>Ngày mượn</Label>
                        <p class="rounded-md border bg-muted/50 px-3 py-2 text-sm">
                            {{ formatDate(invoiceBorrow.NGAYMUON) }}
                        </p>
                    </div>
                    <div class="space-y-2">
                        <Label>Ngày trả</Label>
                        <p class="rounded-md border bg-muted/50 px-3 py-2 text-sm">
                            {{ formatDate(invoiceBorrow.NGAYTRA) }}
                        </p>
                    </div>
                </div>
                <Alert v-if="borrowConfigError" variant="destructive">
                    <AlertCircle class="h-4 w-4" />
                    <AlertDescription>
                        Không thể tính chi tiết phí phạt: {{ borrowConfigError }}
                    </AlertDescription>
                </Alert>
                <div
                    v-else-if="isBorrowConfigLoading"
                    class="rounded-md border bg-muted/50 px-3 py-2 text-sm text-muted-foreground"
                >
                    Đang tải cấu hình phí phạt...
                </div>
                <div v-else-if="borrowConfig" class="space-y-2 rounded-md border bg-muted/50 p-3">
                    <p class="text-sm text-muted-foreground">
                        Tiền phạt = số ngày trễ ×
                        {{ formatCurrency(borrowConfig.LATE_FEE_PER_DAY) }}/ngày
                        <template
                            v-if="invoiceBorrow.TINHTRANG === TinhTrangMuonSach.SachHuHongHoacMat"
                        >
                            + đơn giá sách nếu hư hỏng/mất.
                        </template>
                    </p>
                    <div class="flex justify-between gap-4 text-sm">
                        <div>
                            <span>Phạt trả trễ</span>
                            <p class="text-xs text-muted-foreground">
                                {{ daysOverdue ?? "—" }} ngày ×
                                {{ formatCurrency(borrowConfig.LATE_FEE_PER_DAY) }}/ngày
                            </p>
                        </div>
                        <span class="font-medium">
                            {{ lateFeeAmount === null ? "—" : formatCurrency(lateFeeAmount) }}
                        </span>
                    </div>
                    <div class="flex justify-between gap-4 text-sm">
                        <span>
                            Đền sách hư hỏng/mất
                            <template
                                v-if="
                                    invoiceBorrow.TINHTRANG === TinhTrangMuonSach.SachHuHongHoacMat
                                "
                            >
                            </template>
                        </span>
                        <span class="font-medium">
                            {{
                                damageCompensation === null
                                    ? "—"
                                    : damageCompensation === 0
                                      ? "Không phát sinh"
                                      : formatCurrency(damageCompensation)
                            }}
                        </span>
                    </div>
                </div>
                <div class="divide-y rounded-md border">
                    <div class="flex justify-between gap-4 px-3 py-2 text-sm">
                        <span class="text-muted-foreground">Phí mượn</span>
                        <span class="font-medium">
                            {{
                                invoiceBorrow.PHIMUON == null
                                    ? "—"
                                    : formatCurrency(invoiceBorrow.PHIMUON)
                            }}
                        </span>
                    </div>
                    <div class="flex justify-between gap-4 px-3 py-2 text-sm">
                        <span class="text-muted-foreground">Tổng tiền phạt</span>
                        <span class="font-medium">
                            {{
                                invoiceBorrow.TIENPHAT == null
                                    ? "—"
                                    : formatCurrency(invoiceBorrow.TIENPHAT)
                            }}
                        </span>
                    </div>
                    <div class="flex justify-between gap-4 px-3 py-2 text-sm font-semibold">
                        <span>Tổng</span>
                        <span>
                            {{
                                invoiceBorrow.TONGTIEN == null
                                    ? "—"
                                    : formatCurrency(invoiceBorrow.TONGTIEN)
                            }}
                        </span>
                    </div>
                </div>
                <Alert v-if="hasPenaltyBreakdownMismatch" variant="destructive">
                    <AlertCircle class="h-4 w-4" />
                    <AlertDescription>
                        Chi tiết tiền phạt không khớp với số tiền đã ghi nhận trên phiếu. Vui lòng
                        liên hệ thủ thư để xác minh.
                    </AlertDescription>
                </Alert>
            </div>

            <DialogFooter>
                <Button type="button" variant="outline" @click="invoiceDialogOpen = false">
                    Đóng
                </Button>
            </DialogFooter>
        </DialogContent>
    </Dialog>
    <ConfirmDialog
        v-model:open="deleteDialogOpen"
        title="Xác nhận xóa phiếu mượn"
        :description="`Bạn có chắc chắn muốn xóa phiếu mượn (${deletingItem?.MADOCGIA || ''} - ${deletingItem?.MASACH || ''})?`"
        confirm-text="Xóa"
        :destructive="true"
        :loading="isDeleting"
        @confirm="confirmDelete"
    />
</template>
