<script setup lang="ts">
import { onMounted, ref } from "vue";
import {
    BookOpen,
    Clock,
    BookCheck,
    AlertCircle,
    Check,
    X,
    TrendingUp,
    ArrowUpRight,
} from "@lucide/vue";

// Shadcn-vue components
import {
    Card,
    CardContent,
    CardDescription,
    CardFooter,
    CardHeader,
    CardTitle,
} from "@/components/ui/card";
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import {
    type KPICard,
    type BookStockpile,
    type ThongTinSach,
    TinhTrangMuonSach,
    type TheoDoiMuonSach,
    type Pagination,
} from "@/types";
import { muonSachAPI, thongKeAPI } from "@/services/api";
import { getCoverUrl } from "@/lib/utils";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import PaginationBar from "@/components/common/PaginationBar.vue";

// --- INTERFACES ---

// --- MOCK DATA (Thay thế bằng API call từ backend của bạn) ---
const isLoading = ref(false);
const period = ref(30);
const pagination = ref<Pagination>({ page: 1, limit: 10, total: 0, totalPages: 1 });
const kpiStats = ref<KPICard>();
const stockpile = ref<BookStockpile[]>([]);
const pendingRequests = ref<TheoDoiMuonSach[]>([]);

const topBooks = ref<ThongTinSach[]>([]);

// --- HANDLERS ---
const fetchPending = async () => {
    const res = await muonSachAPI.getAll({
        page: 1,
        limit: 5,
        tinhtrang: TinhTrangMuonSach.DangChoDuyet,
    });
    pendingRequests.value = res.data;
};
const fetchStockpile = async (page = 1) => {
    const res = await thongKeAPI.getThongKeStockpile({
        page,
        limit: pagination.value.limit,
        // keyword: keyword.value.trim() || undefined,
    });
    stockpile.value = res.data || [];
    if (res.pagination) pagination.value = res.pagination;
};
const handleApprove = async (MADG: string, MASACH: string) => {
    await muonSachAPI.approve(MADG, MASACH);
    fetchPending();
    // Gọi API PUT /api/theodoimuonsach/approve/:id
};

const handleReject = async (MADG: string, MASACH: string) => {
    await muonSachAPI.reject(MADG, MASACH);
    fetchPending();
};
async function fetchDashboard() {
    isLoading.value = true;
    try {
        const [kpiStatsResponse, pendingRequestResponse, topBooksResponse, stockpileResponse] =
            await Promise.all([
                thongKeAPI.getThongKeKPI(),
                muonSachAPI.getAll({
                    page: 1,
                    limit: 5,
                    tinhtrang: TinhTrangMuonSach.DangChoDuyet,
                }),
                thongKeAPI.getThongKeTop5MuonTraSach(period.value),
                thongKeAPI.getThongKeStockpile({
                    page: pagination.value.page,
                    limit: pagination.value.limit,
                }),
            ]);
        kpiStats.value = kpiStatsResponse.data;
        topBooks.value = topBooksResponse.data;
        stockpile.value = stockpileResponse.data;
        if (stockpileResponse.pagination) pagination.value = stockpileResponse.pagination;
        pendingRequests.value = pendingRequestResponse.data;
    } catch (error) {
        console.error("Lỗi khi tải dữ liệu Dashboard:", error);
    } finally {
        isLoading.value = false;
    }
}
onMounted(() => {
    fetchDashboard();
});
</script>

<template>
    <div class="space-y-6 px-6">
        <!-- Header -->
        <div class="flex items-center justify-between">
            <div>
                <h1 class="text-2xl font-semibold tracking-tight">Tổng quan hệ thống</h1>
                <p class="text-sm text-muted-foreground">
                    Theo dõi tình hình mượn trả sách và xử lý các yêu cầu mới nhất.
                </p>
            </div>
        </div>

        <!-- HÀNG 1: 4 THẺ KPI -->
        <div class="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
            <!-- KPI 1: Tổng đầu sách -->
            <Card>
                <CardHeader class="flex flex-row items-center justify-between space-y-0">
                    <CardTitle class="text-sm font-medium">Tổng số đầu sách</CardTitle>
                    <BookOpen class="h-4 w-4 text-muted-foreground" />
                </CardHeader>
                <CardContent>
                    <div class="text-2xl font-bold">
                        {{ kpiStats?.TongSoDauSach.toLocaleString() }}
                    </div>
                    <p class="text-xs text-muted-foreground">
                        Còn
                        <span class="font-medium text-foreground">{{
                            kpiStats?.TongSoSachSanCo
                        }}</span>
                        bản sẵn sàng đăng ký mượn
                    </p>
                </CardContent>
                <CardFooter>
                    <Button size="xs" variant="outline">
                        <router-link to="/staff/books" class="gap-1"> Xem tất cả </router-link>
                        <ArrowUpRight class="h-3.5 w-3.5" />
                    </Button>
                </CardFooter>
            </Card>

            <!-- KPI 2: Chờ duyệt -->
            <Card>
                <CardHeader class="flex flex-row items-center justify-between space-y-0">
                    <CardTitle class="text-sm font-medium">Yêu cầu chờ duyệt</CardTitle>
                    <Clock class="h-4 w-4 text-amber-500" />
                </CardHeader>
                <CardContent>
                    <div class="text-2xl font-bold text-amber-600">
                        {{ kpiStats?.SoYeuCauChoDuyet }}
                    </div>
                    <p class="text-xs text-muted-foreground">Duyệt cho mượn sách</p>
                </CardContent>
                <CardFooter>
                    <Button size="xs" variant="outline">
                        <router-link to="/staff/borrows?TinhTrang=DangChoDuyet" class="gap-1">
                            Xem tất cả
                        </router-link>
                        <ArrowUpRight class="h-3.5 w-3.5" />
                    </Button>
                </CardFooter>
            </Card>

            <!-- KPI 3: Đang chờ nhận -->
            <Card>
                <CardHeader class="flex flex-row items-center justify-between space-y-0">
                    <CardTitle class="text-sm font-medium">Sách đang chờ nhận</CardTitle>
                    <BookCheck class="h-4 w-4 text-blue-500" />
                </CardHeader>
                <CardContent>
                    <div class="text-2xl font-bold">{{ kpiStats?.SoSachDangChoNhan }}</div>
                    <p class="text-xs text-muted-foreground">
                        Tự động huỷ nếu khách không đến nhận sách trong vòng 24h
                    </p>
                </CardContent>
                <CardFooter>
                    <Button size="xs" variant="outline">
                        <router-link to="/staff/borrows?TinhTrang=ChoNhanSach" class="gap-1">
                            Xem tất cả
                        </router-link>
                        <ArrowUpRight class="h-3.5 w-3.5" />
                    </Button>
                </CardFooter>
            </Card>

            <!-- KPI 3: Đang được mượn -->
            <Card>
                <CardHeader class="flex flex-row items-center justify-between space-y-0">
                    <CardTitle class="text-sm font-medium">Sách đang mượn</CardTitle>
                    <BookCheck class="h-4 w-4 text-blue-500" />
                </CardHeader>
                <CardContent>
                    <div class="text-2xl font-bold">{{ kpiStats?.SoSachDangChoMuon }}</div>
                    <p class="text-xs text-muted-foreground">Phiếu mượn đang trong thời hạn</p>
                </CardContent>
                <CardFooter>
                    <Button size="xs" variant="outline">
                        <router-link to="/staff/borrows?TinhTrang=DangMuon" class="gap-1">
                            Xem tất cả
                        </router-link>
                        <ArrowUpRight class="h-3.5 w-3.5" />
                    </Button>
                </CardFooter>
            </Card>

            <!-- KPI 4: Quá hạn trả -->
            <Card>
                <CardHeader class="flex flex-row items-center justify-between space-y-0">
                    <CardTitle class="text-sm font-medium">Sách quá hạn trả</CardTitle>
                    <AlertCircle class="h-4 w-4 text-destructive" />
                </CardHeader>
                <CardContent>
                    <div class="text-2xl font-bold text-destructive">
                        {{ kpiStats?.SoSachQuaHanTra }}
                    </div>
                    <p class="text-xs text-muted-foreground">Cần liên hệ đọc giả để thu hồi</p>
                </CardContent>
                <CardFooter>
                    <Button size="xs" variant="outline">
                        <router-link to="/staff/borrows?TinhTrang=DangMuonQuaThoiHan" class="gap-1">
                            Xem tất cả
                        </router-link>
                        <ArrowUpRight class="h-3.5 w-3.5" />
                    </Button>
                </CardFooter>
            </Card>
        </div>

        <!-- HÀNG 2: 2 CỘT (TOP 5 CHỜ DUYỆT & TOP 5 SÁCH MƯỢN NHIỀU) -->
        <div class="grid gap-6 lg:grid-cols-12">
            <!-- Cột trái (7 phần): Top 5 yêu cầu mượn đang chờ duyệt -->
            <Card class="lg:col-span-7">
                <CardHeader class="flex flex-row items-center justify-between">
                    <div>
                        <CardTitle>Yêu cầu mượn chờ duyệt</CardTitle>
                        <CardDescription>
                            5 phiếu đăng ký mượn sách mới nhất cần xác nhận
                        </CardDescription>
                    </div>
                    <Button variant="outline" size="sm" as-child>
                        <router-link to="/staff/borrows?TinhTrang=DangChoDuyet" class="gap-1">
                            Xem tất cả
                            <ArrowUpRight class="h-3.5 w-3.5" />
                        </router-link>
                    </Button>
                </CardHeader>
                <CardContent>
                    <Table>
                        <TableHeader>
                            <TableRow>
                                <TableHead>Đọc giả</TableHead>
                                <TableHead>Tên sách</TableHead>
                                <TableHead class="text-right">Thao tác</TableHead>
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            <TableRow v-for="req in pendingRequests" :key="req.MADOCGIA">
                                <TableCell>
                                    <div class="font-medium">{{ req.TENDOCGIA }}</div>
                                    <div class="text-xs text-muted-foreground">
                                        {{ req.MADOCGIA }} • {{ req.NGAYTAOYEUCAU }}
                                    </div>
                                </TableCell>
                                <TableCell
                                    class="max-w-50 truncate font-medium"
                                    :title="req.TENSACH"
                                >
                                    {{ req.TENSACH }}
                                </TableCell>
                                <TableCell class="text-right">
                                    <div class="flex justify-end gap-1.5">
                                        <Button
                                            size="icon"
                                            variant="outline"
                                            class="h-8 w-8 text-emerald-600 hover:bg-emerald-50 hover:text-emerald-700"
                                            title="Duyệt yêu cầu"
                                            @click="handleApprove(req.MADOCGIA, req.MASACH)"
                                        >
                                            <Check class="h-4 w-4" />
                                        </Button>
                                        <Button
                                            size="icon"
                                            variant="outline"
                                            class="h-8 w-8 text-destructive hover:bg-destructive/10"
                                            title="Từ chối"
                                            @click="handleReject(req.MADOCGIA, req.MASACH)"
                                        >
                                            <X class="h-4 w-4" />
                                        </Button>
                                    </div>
                                </TableCell>
                            </TableRow>

                            <TableRow v-if="pendingRequests.length === 0">
                                <TableCell
                                    colspan="4"
                                    class="h-24 text-center text-muted-foreground"
                                >
                                    Không có yêu cầu nào đang chờ duyệt.
                                </TableCell>
                            </TableRow>
                        </TableBody>
                    </Table>
                </CardContent>
            </Card>

            <!-- Cột phải (5 phần): Top 5 sách có nhu cầu mượn nhiều nhất -->
            <Card class="lg:col-span-5">
                <CardHeader class="flex flex-row items-center justify-between">
                    <div>
                        <CardTitle class="flex items-center gap-2">
                            Top sách mượn nhiều nhất
                            <TrendingUp class="h-4 w-4 text-primary" />
                        </CardTitle>
                        <CardDescription> Xếp hạng dựa trên tổng số lượt mượn/trả </CardDescription>
                    </div>
                    <Button variant="outline" size="sm" as-child>
                        <router-link to="/admin/books"
                            >Kho sách
                            <ArrowUpRight class="h-3.5 w-3.5" />
                        </router-link>
                    </Button>
                </CardHeader>
                <CardContent>
                    <div class="space-y-5">
                        <div
                            v-for="(book, index) in topBooks"
                            :key="book.MASACH"
                            class="flex items-center justify-between gap-4"
                        >
                            <div class="flex items-center gap-3 min-w-0">
                                <!-- Huy hiệu thứ hạng 1-5 -->
                                <div
                                    class="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-bold"
                                    :class="[
                                        index === 0
                                            ? 'bg-amber-100 text-amber-700'
                                            : index === 1
                                              ? 'bg-slate-200 text-slate-700'
                                              : index === 2
                                                ? 'bg-orange-100 text-orange-700'
                                                : 'bg-muted text-muted-foreground',
                                    ]"
                                >
                                    #{{ index + 1 }}
                                </div>

                                <!-- Ảnh bìa thu nhỏ -->
                                <Avatar class="h-10 w-8 rounded-sm border">
                                    <AvatarImage
                                        :src="getCoverUrl(book.BIASACH)"
                                        :alt="book.TENSACH"
                                        class="object-cover"
                                    />
                                    <AvatarFallback class="rounded-sm text-[10px]"
                                        >BOOK</AvatarFallback
                                    >
                                </Avatar>

                                <!-- Tên sách & Tác giả -->
                                <div class="min-w-0">
                                    <p
                                        class="truncate text-sm font-medium leading-none"
                                        :title="book.TENSACH"
                                    >
                                        {{ book.TENSACH }}
                                    </p>
                                </div>
                            </div>

                            <!-- Số lượt mượn & Trạng thái kho -->
                            <div class="shrink-0 text-right">
                                <div class="text-sm font-semibold">{{ book.SOLUOTMUON }} lượt</div>
                                <div class="mt-0.5">
                                    <span
                                        v-if="book.SOQUYEN > 0"
                                        class="text-[11px] text-emerald-600 font-medium"
                                    >
                                        Còn {{ book.SOQUYEN }} cuốn
                                    </span>
                                    <span v-else class="text-[11px] text-destructive font-medium">
                                        Hết sách
                                    </span>
                                </div>
                            </div>
                        </div>
                    </div>
                </CardContent>
            </Card>
        </div>

        <div class="space-y-6">
            <div>
                <h1 class="text-2xl font-semibold tracking-tight">Xem tồn kho</h1>
                <p class="text-sm text-muted-foreground">
                    Xem tồn kho của từng đầu sách, số lượt cho mượn, số sách còn đang ở trên kệ
                </p>
            </div>
            <div class="rounded-lg border border-border bg-card">
                <Table>
                    <TableHeader>
                        <TableRow>
                            <TableHead>Mã sách</TableHead>
                            <TableHead>Tên sách</TableHead>
                            <TableHead class="text-right">Trên kệ</TableHead>
                            <TableHead class="text-right">Đang mượn</TableHead>
                            <TableHead class="text-right">Tổng hiện có</TableHead>
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        <TableRow v-if="stockpile.length === 0">
                            <TableCell colspan="5" class="text-center text-muted-foreground py-6">
                                Không có dữ liệu tồn kho sách
                            </TableCell>
                        </TableRow>
                        <TableRow v-for="item in stockpile" :key="item.MASACH">
                            <TableCell class="font-medium">{{ item.MASACH }}</TableCell>
                            <TableCell>{{ item.TENSACH }}</TableCell>
                            <TableCell class="text-right">{{ item.SOQUYENTRENKE }}</TableCell>
                            <TableCell class="text-right">{{ item.SOLUONGDANGMUON }}</TableCell>
                            <TableCell class="text-right font-semibold">{{
                                item.TONGSACHHIENCO
                            }}</TableCell>
                        </TableRow>
                    </TableBody>
                </Table>
            </div>
            <PaginationBar :pagination="pagination" @change="fetchStockpile" />
        </div>
    </div>
</template>
